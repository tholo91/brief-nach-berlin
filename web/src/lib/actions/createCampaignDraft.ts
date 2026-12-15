"use server";

import { after } from "next/server";
import { z } from "zod";
import {
  CampaignRepositoryError,
  createCampaign,
  deleteCampaign,
  markPaid,
} from "@/lib/campaigns/repository";
import { parseCampaignEndDateInput } from "@/lib/campaigns/endDate";
import { createCampaignToken } from "@/lib/campaigns/tokens";
import {
  campaignExternalUrlSchema,
  campaignFixedRecipientSchema,
  campaignTargetPoliticianIdsSchema,
  campaignTargetLevelSchema,
  campaignTargetStateSchema,
  campaignLandRecipientSchema,
  isReservedCampaignSlug,
  isValidCampaignSlug,
  normalizeCampaignSlug,
} from "@/lib/campaigns/schema";
import { getBundestagPoliticiansByIds } from "@/lib/lookup/plzLookup";
import { moderateText } from "@/lib/moderation/moderateText";
import { sendCampaignCreatorEmail } from "@/lib/email/sendCampaignCreatorEmail";
import { getServiceRoleClient } from "@/lib/supabase/server";
import { CAMPAIGN_LOGO_BUCKET } from "@/lib/campaigns/logo";
import { classifyAndSaveCampaignTopic } from "@/lib/campaigns/classifyTopic";
import { checkRateLimit, getClientIp, hashIdentifier, LIMITS } from "@/lib/rateLimit";

const MAX_LOGO_BYTES = 524288;
const logoMimeTypes = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
]);

const createCampaignDraftSchema = z.object({
  creatorEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Bitte gib eine gültige E-Mail-Adresse ein.")
    .max(200, "Die E-Mail-Adresse ist zu lang."),
  title: z
    .string()
    .trim()
    .min(3, "Bitte gib einen Kampagnentitel ein.")
    .max(120, "Der Titel ist zu lang."),
  issueText: z
    .string()
    .trim()
    .min(100, "Bitte beschreibe das Anliegen mit mindestens 100 Zeichen.")
    .max(4000, "Das Anliegen ist zu lang."),
  creatorName: z
    .string()
    .trim()
    .min(2, "Bitte gib einen sichtbaren Absender ein.")
    .max(120, "Der Absender ist zu lang."),
  description: z
    .string()
    .trim()
    .max(400, "Die Beschreibung ist zu lang.")
    .optional(),
  externalUrl: z
    .string()
    .trim()
    .optional()
    .transform((value) => {
      if (!value) return undefined;
      return /^https?:\/\//i.test(value) ? value : `https://${value}`;
    })
    .pipe(campaignExternalUrlSchema.optional()),
  slug: z
    .string()
    .trim()
    .min(3, "Bitte wähle eine Kurzadresse.")
    .max(80, "Die Kurzadresse ist zu lang.")
    .transform(normalizeCampaignSlug)
    .refine(
      isValidCampaignSlug,
      "Bitte nutze 3-80 Zeichen: Kleinbuchstaben, Zahlen und Bindestriche."
    )
    .refine(
      (value) => !isReservedCampaignSlug(value),
      "Diese Kurzadresse ist reserviert. Bitte wähle eine andere."
    ),
  targetLevel: campaignTargetLevelSchema.default("Bund"),
  targetState: campaignTargetStateSchema.optional(),
  landRecipient: campaignLandRecipientSchema.optional(),
  targetMode: z.enum(["default", "specific"]).default("default"),
  targetPoliticianIds: campaignTargetPoliticianIdsSchema,
  targetRecipient: campaignFixedRecipientSchema.nullable(),
  fixedAddressAccepted: z.string().optional(),
  responsibilityAccepted: z
    .string()
    .optional()
    .refine((value) => value === "on", "Bitte bestätige die Verantwortung für die Kampagneninhalte."),
  creationConfirmed: z
    .string()
    .optional()
    .refine((value) => value === "yes", "Bitte bestätige die Kampagnendaten vor dem Anlegen."),
})
  .superRefine((data, ctx) => {
    if (data.targetLevel !== "Land" && data.targetState !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetState"],
        message: "Ein Bundesland ist nur bei Landeskampagnen erlaubt.",
      });
    }
    if (data.targetMode === "specific" && data.targetPoliticianIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetPoliticianIds"],
        message: "Wähle mindestens einen MdB aus.",
      });
    }
    if (data.targetMode === "default" && data.targetPoliticianIds.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetPoliticianIds"],
        message: "Die MdB-Auswahl gehört zur Option „Bestimmte MdBs“.",
      });
    }
    if (data.targetPoliticianIds.length > 0 && data.targetLevel !== "Bund") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetPoliticianIds"],
        message: "Bestimmte MdBs können nur bei Bundestagskampagnen ausgewählt werden.",
      });
    }
    if (data.targetLevel === "Fixed" && !data.targetRecipient) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetRecipient"],
        message: "Bitte gib den festen Empfänger vollständig ein.",
      });
    }
    if (data.targetLevel !== "Fixed" && data.targetRecipient) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetRecipient"],
        message: "Eine feste Adresse ist nur für feste Kampagnenempfänger erlaubt.",
      });
    }
    if (data.targetLevel === "Fixed" && data.fixedAddressAccepted !== "on") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fixedAddressAccepted"],
        message: "Bitte bestätige den Hinweis zur Empfängeradresse.",
      });
    }
  })
  .transform((data) => ({
    ...data,
    targetState: data.targetLevel === "Land" ? data.targetState ?? null : null,
    targetRecipient: data.targetLevel === "Fixed" ? data.targetRecipient : null,
  }));

export type CreateCampaignDraftResult =
  | { ok: true; slug: string; message: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

function value(formData: FormData, key: string): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw : "";
}

function numberValues(formData: FormData, key: string): number[] {
  return formData
    .getAll(key)
    .filter((raw): raw is string => typeof raw === "string" && raw.trim() !== "")
    .map(Number);
}

function validationErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    error.issues.map((issue) => [
      String(issue.path[0] ?? "form"),
      issue.message,
    ])
  );
}

async function moderatePublicText(issueText: string, description?: string) {
  const checks = [await moderateText(issueText)];
  if (description) checks.push(await moderateText(description));
  const categories = [...new Set(checks.flatMap((check) => check.categories))];
  return { flagged: checks.some((check) => check.flagged), categories };
}

async function uploadCampaignLogo(
  formData: FormData,
  slug: string
): Promise<{ logoPath: string | null; error?: string }> {
  const logo = formData.get("logo");
  if (!(logo instanceof File) || logo.size === 0) return { logoPath: null };

  const extension = logoMimeTypes.get(logo.type);
  if (!extension) {
    return { logoPath: null, error: "Bitte lade ein PNG-, JPG- oder WebP-Bild hoch." };
  }
  if (logo.size > MAX_LOGO_BYTES) {
    return { logoPath: null, error: "Das Logo ist zu groß. Bitte nutze maximal 512 KB." };
  }

  const path = `${slug}/${crypto.randomUUID()}.${extension}`;
  const { error } = await getServiceRoleClient()
    .storage
    .from(CAMPAIGN_LOGO_BUCKET)
    .upload(path, Buffer.from(await logo.arrayBuffer()), {
      contentType: logo.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    console.error("[createCampaignDraftAction] logo upload failed:", error);
    return {
      logoPath: null,
      error: "Das Logo konnte gerade nicht hochgeladen werden. Bitte versuch es ohne Logo oder später erneut.",
    };
  }

  return { logoPath: path };
}

async function deleteCampaignLogo(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await getServiceRoleClient()
    .storage
    .from(CAMPAIGN_LOGO_BUCKET)
    .remove([path]);
  if (error) {
    console.error("[createCampaignDraftAction] logo cleanup failed:", error);
  }
}

export async function createCampaignDraftAction(
  formData: FormData
): Promise<CreateCampaignDraftResult> {
  const targetLevel = value(formData, "targetLevel") || "Bund";
  const parsed = createCampaignDraftSchema.safeParse({
    creatorEmail: value(formData, "creatorEmail"),
    title: value(formData, "title"),
    issueText: value(formData, "issueText"),
    creatorName: value(formData, "creatorName"),
    description: value(formData, "description") || undefined,
    externalUrl: value(formData, "externalUrl") || undefined,
    slug: value(formData, "slug"),
    targetLevel,
    targetState: value(formData, "targetState") || undefined,
    landRecipient: targetLevel === "Land" ? value(formData, "landRecipient") || undefined : undefined,
    targetMode: value(formData, "targetMode") || "default",
    targetPoliticianIds: numberValues(formData, "targetPoliticianId"),
    targetRecipient:
      targetLevel === "Fixed"
        ? {
            organizationName: value(formData, "fixedOrganizationName") || null,
            personName: value(formData, "fixedPersonName") || null,
            salutation: value(formData, "fixedSalutation"),
            street: value(formData, "fixedStreet"),
            houseNumber: value(formData, "fixedHouseNumber"),
            postalCode: value(formData, "fixedPostalCode"),
            city: value(formData, "fixedCity"),
            countryCode: "DE",
          }
        : null,
    fixedAddressAccepted: value(formData, "fixedAddressAccepted"),
    responsibilityAccepted: value(formData, "responsibilityAccepted"),
    creationConfirmed: value(formData, "creationConfirmed"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Bitte prüfe die markierten Felder.",
      fieldErrors: validationErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const endDate = parseCampaignEndDateInput(value(formData, "endDate"), new Date());
  if (!endDate.ok) {
    return {
      ok: false,
      message: "Bitte prüfe die markierten Felder.",
      fieldErrors: { endDate: endDate.message },
    };
  }
  if (
    input.targetPoliticianIds.length > 0 &&
    getBundestagPoliticiansByIds(input.targetPoliticianIds).length !== input.targetPoliticianIds.length
  ) {
    return {
      ok: false,
      message: "Mindestens ein ausgewählter MdB ist nicht mehr im aktuellen Datensatz verfügbar.",
      fieldErrors: { targetPoliticianIds: "Bitte aktualisiere die MdB-Auswahl." },
    };
  }
  // Limit nach der Validierung (Formfehler verbrauchen nichts), vor Logo, Moderation, DB und Mail.
  const ipLimit = checkRateLimit(
    `campaign-draft:ip:${hashIdentifier(await getClientIp())}`,
    LIMITS.CAMPAIGN_DRAFTS.max,
    LIMITS.CAMPAIGN_DRAFTS.windowMs
  );
  const emailLimit = ipLimit.allowed
    ? checkRateLimit(
        `campaign-draft:email:${hashIdentifier(input.creatorEmail)}`,
        LIMITS.CAMPAIGN_DRAFTS.max,
        LIMITS.CAMPAIGN_DRAFTS.windowMs
      )
    : ipLimit;
  if (!ipLimit.allowed || !emailLimit.allowed) {
    return {
      ok: false,
      message:
        "Du hast in kurzer Zeit mehrere Kampagnen angelegt. Bitte versuch es in einer Stunde noch einmal.",
    };
  }

  const uploadedLogo = await uploadCampaignLogo(formData, input.slug);
  if (uploadedLogo.error) {
    return {
      ok: false,
      message: uploadedLogo.error,
      fieldErrors: { logo: uploadedLogo.error },
    };
  }

  const moderation = await moderatePublicText(input.issueText, input.description);
  if (moderation.flagged) {
    await deleteCampaignLogo(uploadedLogo.logoPath);
    return {
      ok: false,
      message:
        "Dieser Kampagnentext kann so nicht veröffentlicht werden. Bitte entferne beleidigende, gefährliche oder personenbezogen problematische Inhalte.",
    };
  }

  let campaignId: string | null = null;
  try {
    const campaign = await createCampaign({
      ...input,
      endsAt: endDate.endsAt,
      milestoneMailsEnabled: value(formData, "milestoneMails") !== "off",
      logoPath: uploadedLogo.logoPath,
      moderationStatus: "pending",
      moderationCategories: moderation.categories,
    });
    campaignId = campaign.id;
    const awaitingCampaign = await markPaid(campaign.id);
    const { token } = await createCampaignToken(awaitingCampaign.id, "verify_email");

    const sent = await sendCampaignCreatorEmail({
      kind: "verify_email",
      recipientEmail: awaitingCampaign.creatorEmail,
      campaignTitle: awaitingCampaign.title,
      slug: awaitingCampaign.slug,
      token,
      creatorName: awaitingCampaign.creatorName,
    });

    if (!sent.success) {
      await deleteCampaign(campaign.id);
      await deleteCampaignLogo(uploadedLogo.logoPath);
      return {
        ok: false,
        message:
          "Die Bestätigungs-E-Mail konnte gerade nicht verschickt werden. Bitte versuch es später noch einmal.",
      };
    }

    // Internal stats only. This deliberately runs after the response so a
    // creator never waits for classification and never sees its result.
    after(() => classifyAndSaveCampaignTopic(campaign.id, campaign.issueText));

    return {
      ok: true,
      slug: awaitingCampaign.slug,
      message:
        "Fast fertig: Du hast eine E-Mail bekommen. Bitte bestätige den Link darin, dann prüfe ich deine Kampagne für die Freigabe.",
    };
  } catch (error) {
    if (campaignId) {
      try {
        await deleteCampaign(campaignId);
      } catch (cleanupError) {
        console.error("[createCampaignDraftAction] campaign cleanup failed:", cleanupError);
      }
    }
    await deleteCampaignLogo(uploadedLogo.logoPath);
    if (
      error instanceof CampaignRepositoryError &&
      error.message.toLowerCase().includes("duplicate")
    ) {
      return {
        ok: false,
        message: "Diese Kurzadresse ist schon vergeben. Bitte wähle eine andere.",
        fieldErrors: { slug: "Schon vergeben." },
      };
    }
    console.error("[createCampaignDraftAction] failed:", error);
    return {
      ok: false,
      message:
        "Die Kampagne konnte gerade nicht gespeichert werden. Bitte versuch es noch einmal.",
    };
  }
}
