"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  CampaignRepositoryError,
  getCampaignById,
  publishCampaignEdits,
  saveAwaitingApprovalCampaignEdits,
} from "@/lib/campaigns/repository";
import { CAMPAIGN_LOGO_BUCKET } from "@/lib/campaigns/logo";
import { CAMPAIGN_ENDED_MESSAGE, isCampaignEnded } from "@/lib/campaigns/endDate";
import {
  campaignExternalUrlSchema,
  campaignFixedRecipientSchema,
  campaignTargetLevelSchema,
  campaignTargetPoliticianIdsSchema,
  campaignTargetStateSchema,
  campaignLandRecipientSchema,
  createCampaignSchema,
  isCampaignTargetLocked,
} from "@/lib/campaigns/schema";
import { getCampaignManagementSession } from "@/lib/campaigns/session";
import { validateCampaignVariantInput } from "@/lib/campaigns/issueVariants";
import { moderateText } from "@/lib/moderation/moderateText";
import { getServiceRoleClient } from "@/lib/supabase/server";
import { getBundestagPoliticiansByIds } from "@/lib/lookup/plzLookup";
import { classifyAndSaveCampaignTopic } from "@/lib/campaigns/classifyTopic";

const MAX_LOGO_BYTES = 524288;
const logoMimeTypes = new Map([
  ["image/png", "png"],
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
]);

const updateCampaignSchema = z.object({
  campaignId: z.string().uuid(),
  title: z.string().trim().min(3).max(120),
  issueText: z.string().trim().min(20).max(4000),
  description: z.string().trim().max(400).optional(),
  creatorName: z.string().trim().max(120).optional(),
  externalUrl: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined))
    .pipe(campaignExternalUrlSchema.optional()),
  targetPoliticianIds: campaignTargetPoliticianIdsSchema,
  targetLevel: campaignTargetLevelSchema.optional(),
  targetState: campaignTargetStateSchema.nullable().optional(),
  landRecipient: campaignLandRecipientSchema.nullable().optional(),
  targetRecipient: campaignFixedRecipientSchema.nullable().optional(),
  fixedAddressAccepted: z.string().optional(),
});

export type UpdateCampaignResult =
  | { ok: true; message: string }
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

function stringValues(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((raw): raw is string => typeof raw === "string");
}

function validationErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(
    error.issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message])
  );
}

async function moderatePublicText(
  issueText: string,
  description?: string,
  extraTexts: string[] = []
) {
  const checks = [await moderateText(issueText)];
  if (description) checks.push(await moderateText(description));
  for (const text of extraTexts) checks.push(await moderateText(text));
  const categories = [...new Set(checks.flatMap((check) => check.categories))];
  return { flagged: checks.some((check) => check.flagged), categories };
}

async function uploadCampaignLogo(
  formData: FormData,
  slug: string
): Promise<{ logoPath?: string; error?: string }> {
  const logo = formData.get("logo");
  if (!(logo instanceof File) || logo.size === 0) return {};

  const extension = logoMimeTypes.get(logo.type);
  if (!extension) {
    return { error: "Bitte lade ein PNG-, JPG- oder WebP-Bild hoch." };
  }
  if (logo.size > MAX_LOGO_BYTES) {
    return { error: "Das Bild ist zu groß. Bitte nutze maximal 512 KB." };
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
    console.error("[updateCampaignAction] logo upload failed:", error);
    return {
      error:
        "Das Bild konnte gerade nicht hochgeladen werden. Bitte versuch es später erneut.",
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
    console.error("[updateCampaignAction] logo cleanup failed:", error);
  }
}

export async function updateCampaignAction(
  formData: FormData
): Promise<UpdateCampaignResult> {
  const session = await getCampaignManagementSession();
  if (!session) {
    return {
      ok: false,
      message: "Der Verwaltungszugriff ist abgelaufen. Bitte öffne den Link aus der E-Mail erneut.",
    };
  }

  const rawTargetLevel = value(formData, "targetLevel");
  const parsed = updateCampaignSchema.safeParse({
    campaignId: value(formData, "campaignId"),
    title: value(formData, "title"),
    issueText: value(formData, "issueText"),
    description: value(formData, "description") || undefined,
    creatorName: value(formData, "creatorName") || undefined,
    externalUrl: value(formData, "externalUrl") || undefined,
    targetPoliticianIds: numberValues(formData, "targetPoliticianId"),
    targetLevel: rawTargetLevel || undefined,
    targetState: rawTargetLevel === "Land" ? value(formData, "targetState") || null : undefined,
    landRecipient: rawTargetLevel === "Land" ? value(formData, "landRecipient") || null : undefined,
    targetRecipient:
      rawTargetLevel === "Fixed"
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
        : rawTargetLevel
          ? null
          : undefined,
    fixedAddressAccepted: value(formData, "fixedAddressAccepted") || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Bitte prüfe die markierten Felder.",
      fieldErrors: validationErrors(parsed.error),
    };
  }

  const input = parsed.data;

  // Varianten und Satzanfänge: nur anfassen, wenn das Formular sie mitschickt.
  const variantsSubmitted = value(formData, "variantsSubmitted") === "1";
  const variantInput = validateCampaignVariantInput(
    stringValues(formData, "issueTextAlternative"),
    stringValues(formData, "personalHook"),
    input.issueText
  );
  if (
    variantsSubmitted &&
    (variantInput.errors.issueTextAlternatives || variantInput.errors.personalHooks)
  ) {
    return {
      ok: false,
      message: "Bitte prüfe die markierten Felder.",
      fieldErrors: variantInput.errors as Record<string, string>,
    };
  }

  if (input.campaignId !== session.campaignId) {
    return {
      ok: false,
      message: "Dieser Verwaltungslink gehört nicht zu dieser Kampagne.",
    };
  }

  let campaign: Awaited<ReturnType<typeof getCampaignById>>;
  try {
    campaign = await getCampaignById(input.campaignId);
  } catch (error) {
    console.error("[updateCampaignAction] campaign lookup failed:", error);
    return {
      ok: false,
      message:
        "Die Kampagne konnte gerade nicht geladen werden. Bitte versuch es noch einmal.",
    };
  }

  if (!campaign) {
    return {
      ok: false,
      message: "Diese Kampagne wurde nicht gefunden.",
    };
  }

  if (campaign.creatorEmail.toLowerCase() !== session.creatorEmail.toLowerCase()) {
    return {
      ok: false,
      message: "Dieser Verwaltungslink ist nicht mehr gültig.",
    };
  }

  if (isCampaignEnded(campaign, new Date())) {
    return { ok: false, message: CAMPAIGN_ENDED_MESSAGE };
  }

  const moderation = await moderatePublicText(
    input.issueText,
    input.description,
    variantsSubmitted ? [...variantInput.alternatives, ...variantInput.hooks] : []
  );
  if (moderation.flagged) {
    return {
      ok: false,
      message:
        "Diese Änderung wurde nicht veröffentlicht. Der bisherige öffentliche Text bleibt aktiv. Bitte überarbeite den Text und versuch es erneut.",
    };
  }

  const targetLevel = input.targetLevel ?? campaign.targetLevel;
  const targetState = input.targetLevel
    ? input.targetLevel === "Land"
      ? input.targetState ?? null
      : null
    : campaign.targetState;
  const landRecipient = targetLevel !== "Land"
    ? null
    : input.landRecipient !== undefined ? input.landRecipient : campaign.landRecipient ?? null;
  const targetRecipient = input.targetLevel
    ? input.targetLevel === "Fixed"
      ? input.targetRecipient ?? null
      : null
    : campaign.targetRecipient;
  const targetPoliticianIds =
    targetLevel === "Bund" ? input.targetPoliticianIds : [];
  const targetLocked = isCampaignTargetLocked(campaign);

  if (
    targetLocked &&
    input.targetLevel &&
    (targetLevel !== campaign.targetLevel ||
      targetState !== campaign.targetState ||
      landRecipient !== (campaign.landRecipient ?? null) ||
      JSON.stringify(targetRecipient) !== JSON.stringify(campaign.targetRecipient))
  ) {
    return {
      ok: false,
      message: "Der Kampagnenempfänger ist nach der ersten Aktivierung gesperrt.",
    };
  }

  if (!targetLocked && targetLevel === "Fixed" && input.fixedAddressAccepted !== "on") {
    return {
      ok: false,
      message: "Bitte bestätige den Hinweis zur Empfängeradresse.",
      fieldErrors: { fixedAddressAccepted: "Bitte bestätige den Hinweis zur Empfängeradresse." },
    };
  }

  const targetValidation = createCampaignSchema.safeParse({
    slug: campaign.slug,
    creatorEmail: campaign.creatorEmail,
    title: input.title,
    issueText: input.issueText,
    description: input.description,
    creatorName: input.creatorName,
    externalUrl: input.externalUrl,
    logoPath: campaign.logoPath,
    moderationStatus: campaign.moderationStatus,
    moderationCategories: campaign.moderationCategories,
    targetLevel,
    targetState,
    landRecipient,
    targetRecipient,
    targetPoliticianIds,
  });
  if (!targetValidation.success) {
    return {
      ok: false,
      message: "Bitte prüfe den Kampagnenempfänger.",
      fieldErrors: validationErrors(targetValidation.error),
    };
  }

  if (targetPoliticianIds.length > 0 && targetLevel !== "Bund") {
    return {
      ok: false,
      message: "Bestimmte MdBs können nur bei Bundestagskampagnen ausgewählt werden.",
      fieldErrors: { targetPoliticianIds: "Diese Kampagne richtet sich an die Landesregierung." },
    };
  }
  if (
    input.targetPoliticianIds.length > 0 &&
    getBundestagPoliticiansByIds(targetPoliticianIds).length !== targetPoliticianIds.length
  ) {
    return {
      ok: false,
      message: "Mindestens ein ausgewählter MdB ist nicht mehr im aktuellen Datensatz verfügbar.",
      fieldErrors: { targetPoliticianIds: "Bitte aktualisiere die MdB-Auswahl." },
    };
  }

  const uploadedLogo = await uploadCampaignLogo(formData, campaign.slug);
  if (uploadedLogo.error) {
    return {
      ok: false,
      message: uploadedLogo.error,
      fieldErrors: { logo: uploadedLogo.error },
    };
  }

  try {
    const updateInput = {
      title: input.title,
      issueText: input.issueText,
      description: input.description,
      creatorName: input.creatorName,
      externalUrl: input.externalUrl,
      targetPoliticianIds,
      ...(!targetLocked
        ? { targetLevel, targetState, targetRecipient,
            ...(input.landRecipient !== undefined || campaign.landRecipient ? { landRecipient } : {}) }
        : {}),
      logoPath: uploadedLogo.logoPath,
      ...(variantsSubmitted
        ? {
            issueTextAlternatives: variantInput.alternatives,
            personalHooks: variantInput.hooks,
          }
        : {}),
    };
    const updated = campaign.status === "awaiting_approval"
      ? await saveAwaitingApprovalCampaignEdits(input.campaignId, updateInput, moderation.categories)
      : await publishCampaignEdits(input.campaignId, updateInput, moderation.categories);
    if (uploadedLogo.logoPath && campaign.logoPath !== uploadedLogo.logoPath) {
      await deleteCampaignLogo(campaign.logoPath);
    }
    revalidatePath(`/kampagne/${updated.slug}`);
    revalidatePath("/kampagne/verwalten");
    if (updated.issueText !== campaign.issueText) {
      after(() => classifyAndSaveCampaignTopic(updated.id, updated.issueText));
    }

    return {
      ok: true,
      message:
        campaign.status === "awaiting_approval"
          ? "Änderungen gespeichert. Die Kampagne bleibt bis zur Freigabe privat."
          : "Änderungen veröffentlicht. Die öffentliche Kampagnenseite nutzt jetzt deine neuen Angaben.",
    };
  } catch (error) {
    await deleteCampaignLogo(uploadedLogo.logoPath ?? null);
    if (error instanceof CampaignRepositoryError) {
      return {
        ok: false,
        message:
          "Diese Kampagne kann in ihrem aktuellen Status nicht bearbeitet werden.",
      };
    }
    console.error("[updateCampaignAction] failed:", error);
    return {
      ok: false,
      message:
        "Die Änderungen konnten gerade nicht gespeichert werden. Bitte versuch es noch einmal.",
    };
  }
}
