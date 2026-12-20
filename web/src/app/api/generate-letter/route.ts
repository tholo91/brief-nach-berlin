import { NextRequest, NextResponse, after } from "next/server";
import { randomUUID } from "node:crypto";
import type { WizardData } from "@/lib/types/wizard";
import type { RecipientSelection } from "@/lib/lookup/rathausRecipient";
import {
  firstZodIssueMessage,
  recipientSelectionSchema,
  step1bSchema,
  step2Schema,
  localeSchema,
  personalNoteSchema,
} from "@/lib/validation/wizardSchemas";
import { resolveRecipientSelection } from "@/lib/lookup/resolveRecipient";
import { lookupPLZWithLevel } from "@/lib/lookup/plzLookup";
import { verifyRoutingToken } from "@/lib/lookup/routingToken";
import { generateLetter } from "@/lib/generation/generateLetter";
import { fetchMdbContext } from "@/lib/enrichment/fetchMdbContext";
import { sendLetterEmail, prepareLetterEmail } from "@/lib/email/sendLetterEmail";
import { sendFollowupEmail } from "@/lib/email/sendFollowupEmail";
import { computeFollowupSlot } from "@/lib/email/computeFollowupSlot";
import { buildDebugPayload, ISSUE_TEXT_PREVIEW_MAX, type LetterRoutingInfo } from "@/lib/email/buildDebugPayload";
import { checkOriginRateLimit, checkRateLimit, hashIdentifier, LIMITS } from "@/lib/rateLimit";
import { verifyClassToken } from "@/lib/schule/classToken";
import {
  lockWizardToClassToken,
  resolveSchoolRecipientForRequest,
  resolveYouthLetterContext,
  validateStep1,
} from "@/lib/schule/youthContext";
import { DEFAULT_LETTER_LENGTH } from "@/lib/config";
import {
  MistralProviderUnavailableError,
  MistralStageError,
  type MistralStage,
} from "@/lib/mistral";
import { incrementLetterCounters } from "@/lib/counter";
import { runningCampaign } from "@/lib/campaigns/endDate";
import { claimAndSendCampaignMilestone } from "@/lib/campaigns/milestoneNotification";
import { claimAndSendGlobalLetterMilestone } from "@/lib/campaigns/globalLetterMilestoneNotification";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";
import { findPersonalHookIndexes, getCampaignIssueTexts } from "@/lib/campaigns/issueVariants";
import { UI_CATALOG } from "@/lib/i18n/uiCatalog";
import { buildLetterSignalContext, doesLetterSignalContextMatch } from "@/lib/letterSignals/context";
import { createGenerationProof, verifyLetterSignalContext } from "@/lib/letterSignals/token";
import { markLetterSignalGeneratedAction } from "@/lib/actions/letterSignals";
import { isBundeskanzlerCampaignTarget } from "@/lib/lookup/bundeskanzlerRecipient";
import { getCampaignFixedRecipient } from "@/lib/lookup/campaignFixedRecipient";
import {
  campaignSelectionAllowed,
  resolveCampaignRecipientRule,
} from "@/lib/lookup/campaignRecipientRule";

// Client-Auswahl: diskriminierte Union (999.6). Institutionelle Empfänger
// tragen bewusst KEINE ID; der Server leitet sie aus der PLZ ab (LOCK-5).
export const maxDuration = 60;

const RATE_LIMIT_MESSAGE =
  "Du hast in kurzer Zeit viele Briefe erstellt. Bitte versuche es später erneut.";

// Eigenes Limit (nicht Mistral): Ursache im Vercel-Log und im Fehler-Report
// unterscheidbar machen. Keine IP und keine E-Mail im Log.
type OwnLimitCause = "ip" | "email" | "class";
function rateLimitedResponse(cause: OwnLimitCause, retryAfterSeconds: number | undefined) {
  const retryAfter = retryAfterSeconds ?? 60;
  console.warn(`[generate-letter] 429 own limit cause=${cause} retryAfter=${retryAfter}s`);
  return NextResponse.json(
    { error: RATE_LIMIT_MESSAGE, detail: { name: "RateLimit", status: 429, cause } },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

function ipFromRequest(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}

// Zieht aus einem geworfenen Fehler die für die "Fehler melden"-Mail nützlichen
// Felder. Provider-Bodies und Ursachen werden bewusst nicht an den Client
// zurückgegeben: Sie könnten den Anliegen-Text oder Promptbestandteile spiegeln.
// Ausnahme: Bei 429/5xx beschreibt Mistral nur Limits oder Ausfälle, daraus
// kommen einzelne, gekürzte Felder als `upstream` mit (eigenes Rate-Limit vs.
// Mistral-Kapazität unterscheidbar). Stack wird auf die ersten Zeilen gekürzt.
interface UpstreamDetail {
  type?: string;
  code?: string;
  message?: string;
  retryAfter?: string;
}

interface ErrorDetail {
  name: string;
  message: string;
  stack?: string;
  status?: number;
  stage?: MistralStage;
  cause?: "mistral";
  upstream?: UpstreamDetail;
}

function extractUpstreamDetail(source: unknown, status: number | undefined): UpstreamDetail | undefined {
  if (status === undefined || (status !== 429 && status < 500)) return undefined;
  const raw = source instanceof MistralProviderUnavailableError ? source.cause : source;
  if (!raw || typeof raw !== "object") return undefined;
  const e = raw as { body?: unknown; headers?: unknown };

  let parsed: Record<string, unknown> = {};
  if (typeof e.body === "string") {
    try {
      const json: unknown = JSON.parse(e.body);
      if (json && typeof json === "object") parsed = json as Record<string, unknown>;
    } catch {
      // Kein JSON: dann nur Header-Infos.
    }
  }
  const pick = (value: unknown) =>
    typeof value === "string" || typeof value === "number" ? String(value).slice(0, 120) : undefined;

  const upstream: UpstreamDetail = {
    type: pick(parsed.type),
    code: pick(parsed.code),
    message: pick(parsed.message ?? parsed.detail),
    retryAfter: e.headers instanceof Headers ? e.headers.get("retry-after") ?? undefined : undefined,
  };
  return Object.values(upstream).some((value) => value !== undefined) ? upstream : undefined;
}

function extractErrorDetail(error: unknown): ErrorDetail {
  if (!(error instanceof Error)) {
    return { name: "NonError", message: "Briefgenerierung fehlgeschlagen." };
  }

  const stageError = error instanceof MistralStageError ? error : null;
  const source = stageError?.cause ?? error;
  const e = source as Error & {
    statusCode?: number;
    status?: number;
    body?: unknown;
    cause?: unknown;
  };
  const status =
    typeof e.statusCode === "number"
      ? e.statusCode
      : typeof e.status === "number"
        ? e.status
        : undefined;
  const upstream = stageError ? extractUpstreamDetail(source, status) : undefined;

  return {
    name: stageError?.name ?? e.name,
    message: "Briefgenerierung fehlgeschlagen.",
    stack: !stageError && error.stack
      ? error.stack.split("\n").filter((line) => line.trimStart().startsWith("at ")).slice(0, 7).join("\n")
      : undefined,
    status,
    ...(status === 429 && stageError ? { cause: "mistral" as const } : {}),
    ...(stageError ? { stage: stageError.stage } : {}),
    ...(upstream ? { upstream } : {}),
  };
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const body = await req.json() as {
      wizardData?: WizardData;
      selection?: unknown;
      selectedPoliticianId?: unknown;
      routingToken?: unknown;
      letterSignalContext?: unknown;
    };
    const { wizardData: data } = body;

    // Auswahl normalisieren: neues selection-Objekt bevorzugt, nackte Zahl
    // bleibt als Legacy-Pfad (Bund/mdb) akzeptiert.
    let selection: RecipientSelection | null = null;
    if (body.selection !== undefined) {
      const parsedSelection = recipientSelectionSchema.safeParse(body.selection);
      if (parsedSelection.success) selection = parsedSelection.data;
    } else if (typeof body.selectedPoliticianId === "number") {
      selection = { kind: "mdb", selectedPoliticianId: body.selectedPoliticianId };
    }

    if (!data || !selection) {
      return NextResponse.json({ error: "Ungültige Anfrage." }, { status: 400 });
    }
    data.locale = localeSchema.safeParse(data.locale).success ? data.locale : "de";
    // Klassen-Link: PLZ und Klasse kommen aus dem Token, nicht vom Client.
    lockWizardToClassToken(data);
    // Re-validate (defense in depth — client could call this endpoint directly)
    const step1Result = validateStep1(data);
    if (!step1Result.success) {
      return NextResponse.json({ error: "Ungültige Eingabe." }, { status: 400 });
    }
    const pdfDelivery = step1Result.pdfDelivery;
    if (pdfDelivery) data.email = "";
    if (!step1bSchema.safeParse(data).success) {
      data.letterLength = DEFAULT_LETTER_LENGTH;
    }
    const step2Result = step2Schema.safeParse({ issueText: data.issueText, toneLevel: data.toneLevel });
    if (!step2Result.success) {
      return NextResponse.json(
        { error: firstZodIssueMessage(step2Result.error, "Bitte beschreibe dein Anliegen.") },
        { status: 400 },
      );
    }

    // Rate limit (shares buckets with selectPoliticianAction).
    // IP and email are salted-hashed before use as bucket keys (DSGVO M7).
    const ipHash = hashIdentifier(ipFromRequest(req));
    const classBucketId = verifyClassToken(data.classToken)?.bucketId;
    const ipLimit = checkOriginRateLimit("letter", ipHash, classBucketId);
    if (!ipLimit.allowed) {
      return rateLimitedResponse(classBucketId ? "class" : "ip", ipLimit.retryAfterSeconds);
    }
    // Im PDF-Modus gibt es keine Adresse: ein leerer Hash würde sich einen Bucket teilen.
    const emailLimit = pdfDelivery
      ? { allowed: true as const, retryAfterSeconds: 0 }
      : checkRateLimit(
          `letter:email:${hashIdentifier(data.email.toLowerCase())}`,
          LIMITS.LETTERS_PER_EMAIL.max,
          LIMITS.LETTERS_PER_EMAIL.windowMs
        );
    if (!emailLimit.allowed) {
      return rateLimitedResponse("email", emailLimit.retryAfterSeconds);
    }

    const loadedCampaign = data.campaign?.slug
      ? await getPublicCampaignBySlug(data.campaign.slug)
      : null;
    if (data.campaign?.slug && !loadedCampaign) {
      return NextResponse.json({ error: "Diese Kampagne ist aktuell nicht aktiv." }, { status: 400 });
    }
    const campaign = runningCampaign(loadedCampaign, new Date());
    // Der Satz zur Betroffenheit zählt nur, wenn die Kampagne geladen ist und der
    // Text unverändert (Haupttext oder Variante) übernommen wurde. Sonst ignorieren.
    const parsedPersonalNote = personalNoteSchema.safeParse(data.personalNote);
    const trimmedIssueText = data.issueText.trim();
    const personalNote =
      campaign &&
      parsedPersonalNote.success &&
      parsedPersonalNote.data &&
      getCampaignIssueTexts(campaign).some((text) => text.trim() === trimmedIssueText)
        ? parsedPersonalNote.data
        : undefined;
    const campaignRule = resolveCampaignRecipientRule(campaign, data.plz);
    const campaignFixedRecipient = campaign
      ? getCampaignFixedRecipient(campaign)
      : null;
    if (
      selection.kind === "bundeskanzler" &&
      !isBundeskanzlerCampaignTarget(campaign)
    ) {
      return NextResponse.json({ error: "Empfänger nicht gefunden." }, { status: 400 });
    }
    if (!campaignSelectionAllowed(campaignRule, selection.kind)) {
      return NextResponse.json({ error: "Empfänger nicht gefunden." }, { status: 400 });
    }
    if (campaignFixedRecipient && selection.kind !== "campaign_fixed") {
      return NextResponse.json({ error: "Empfänger nicht gefunden." }, { status: 400 });
    }

    // Re-derive recipient server-side — never trust client-supplied data.
    // mdb/mdl: ID muss in der PLZ-abgeleiteten Ebenen-Liste stehen.
    // Institutionelle Empfänger kommen aus der PLZ oder dem serverseitig
    // geladenen festen Kampagnenziel (LOCK-5).
    // Schulmodus (Jugend + gültiger Klassen-Token): Der Server wählt den Empfänger
    // aus Token-PLZ, Token-Ebene und signiertem Routing. Die Client-Auswahl zählt nicht.
    const verifiedRouting =
      typeof body.routingToken === "string"
        ? verifyRoutingToken(body.routingToken, data.issueText)
        : null;
    const school = campaign?.landRecipient ? null : resolveSchoolRecipientForRequest(data, verifiedRouting);
    const resolved = resolveRecipientSelection(data.plz, school?.selection ?? selection, {
      allowedPoliticianIds: campaignRule.allowedPoliticianIds,
      campaignSlug: campaign?.slug ?? null,
      ...(campaign?.landRecipient ? { campaignLandTarget: campaign } : {}),
      campaignFixedRecipient: campaignFixedRecipient ?? campaignRule.backupRecipient,
    });
    if (!resolved.ok) {
      return NextResponse.json({ error: "Empfänger nicht gefunden." }, { status: 400 });
    }
    const recipient = resolved.recipient;
    // Brief an die Regierung eines anderen Landes (Zusatz-Länder einer Landeskampagne):
    // der Prompt bekommt das Land des Absenders für einen Kontextsatz.
    const senderState = lookupPLZWithLevel(data.plz);
    const senderBundeslandName =
      recipient.kind === "landesregierung" &&
      senderState.bundeslandKey &&
      senderState.bundeslandKey !== recipient.bundeslandKey
        ? senderState.bundeslandName ?? undefined
        : undefined;

    // Jugendmodus: kein Signal-Kontext, keine Folge-Mail, Briefkopie ohne Spendenbitte.
    const youth = resolveYouthLetterContext(data);

    let letterId: string = randomUUID();
    let verifiedSignalContext: ReturnType<typeof verifyLetterSignalContext> = null;
    let suppliedSignalToken: string | null = null;
    if (!youth && body.letterSignalContext !== undefined) {
      if (typeof body.letterSignalContext !== "string") {
        return NextResponse.json({ error: "Ungültiger Signal-Kontext." }, { status: 400 });
      }
      const context = verifyLetterSignalContext(body.letterSignalContext);
      if (!context || !doesLetterSignalContextMatch({
        context,
        data,
        recipient,
        campaignSlug: campaign?.slug ?? null,
      })) {
        return NextResponse.json({ error: "Ungültiger Signal-Kontext." }, { status: 400 });
      }
      letterId = context.letterId;
      verifiedSignalContext = context;
      suppliedSignalToken = body.letterSignalContext;
    }

    // Routing-Kontext: NUR über den signierten Prefetch-Token (LOCK-10).
    // Daraus leiten sich Kompetenz-Mismatch-Framing und Debug-Telemetrie ab —
    // beides serverseitig, ohne dem Client zu vertrauen.
    let routingInfo: LetterRoutingInfo | null = null;
    {
      const routing = verifiedRouting;
      if (routing) {
        const routedLevelAvailable =
          lookupPLZWithLevel(data.plz).byLevel[routing.primary.level].length > 0;
        routingInfo = {
          routedPrimaryLevel: routing.primary.level,
          routedPrimaryConfidence: routing.primary.confidence,
          wasOverridden:
            routing.primary.confidence !== "low" &&
            routedLevelAvailable &&
            routing.primary.level !== recipient.level,
          selectedLevel: recipient.level,
        };
      }
    }
    // Kampagnenbriefe bleiben auf der Forderung der Kampagne: kein Zuständigkeits-Hinweis.
    const mismatchRecommendedLevel =
      !campaign && !school && routingInfo?.wasOverridden && routingInfo.routedPrimaryLevel
        ? routingInfo.routedPrimaryLevel
        : undefined;

    // Enrich with MdB context (silent failure: letter still ships if slow/unreachable).
    // Nur für den Bund-Pfad — MdL/Rathaus haben keine gecachten Ausschussdaten;
    // der leere <mdb_kontext>-Block verhindert Halluzinationen.
    const mdbContext =
      recipient.kind === "mdb"
        ? await fetchMdbContext(recipient.id, data.issueText, recipient.committees)
        : undefined;

    console.log("[generate-letter] recipient resolved", {
      kind: recipient.kind,
      level: recipient.level,
      politicianId:
        recipient.kind === "mdb" || recipient.kind === "mdl" ? recipient.id : null,
      mismatch: Boolean(mismatchRecommendedLevel),
    });

    // Generate letter
    const result = await generateLetter({
      issueText: data.issueText,
      politicians:
        recipient.kind === "mdb" || recipient.kind === "mdl" ? [recipient] : [],
      party: data.party,
      ngo: data.ngo,
      letterLength: data.letterLength,
      toneLevel: data.toneLevel,
      mdbContext,
      level: recipient.level,
      rathaus: recipient.kind === "rathaus" ? recipient : undefined,
      landesregierung:
        recipient.kind === "landesregierung" ? recipient : undefined,
      landesminister:
        recipient.kind === "landesminister" ? recipient : undefined,
      ...(senderBundeslandName ? { senderBundeslandName } : {}),
      campaignFixedRecipient:
        recipient.kind === "campaign_fixed" ? recipient : undefined,
      bundeskanzler:
        recipient.kind === "bundeskanzler" ? recipient : undefined,
      mdbLater: recipient.kind === "mdb_later" ? recipient : undefined,
      recipientRelation: resolved.relation,
      recipientAdoption: resolved.adoption,
      mismatchRecommendedLevel,
      preclassifiedTopic: campaign?.topic,
      fromCampaign: !!campaign,
      ...(personalNote ? { personalNote } : {}),
      youth,
    });

    const resolvedSignal = youth
      ? null
      : verifiedSignalContext
      ? { context: verifiedSignalContext, token: suppliedSignalToken! }
      : buildLetterSignalContext({
          data,
          recipient: result.selectedRecipient,
          letterId,
          topic: campaign?.topic ?? result.topic,
          campaignSlug: campaign?.slug ?? null,
        });
    // Increment before responding so this user receives the current letter number.
    // The public aggregate refreshes through its hourly cache; invalidating it here
    // would fan out ISR rewrites across every route that renders the shared footer.
    let letterNumber: number | undefined;
    if (loadedCampaign?.status !== "paused") {
      try {
        letterNumber = await incrementLetterCounters(campaign?.slug);
      } catch (error) {
        console.error("[brief-nach-berlin][counter] increment failed", error);
      }
    }

    const generationProof = createGenerationProof({
      letterId,
      issueText: data.issueText,
      plz: data.plz,
      recipient: result.selectedRecipient,
      letterText: result.letter,
      campaignSlug: campaign?.slug ?? null,
      letterNumber: letterNumber ?? null,
    });

    // Send email and follow-up after the response
    after(async () => {
      // Generation is optional metadata. The voluntary map contribution was
      // already accepted independently and remains valid if mail delivery fails.
      if (!youth) {
        const finalized = await markLetterSignalGeneratedAction({ generationProof });
        if ("error" in finalized && finalized.error === "server_error") {
          console.error("[brief-nach-berlin][after][letter-signals] finalize failed");
        }
      }

      // PDF-Modus (Klassenlink): keine Adresse, also weder Brief-Mail noch Folge-Mail.
      if (!pdfDelivery) {
        const debugPayload = buildDebugPayload(
          data,
          result,
          resolved.availableCount,
          routingInfo ?? undefined,
          letterId,
        );
        const variantIndex = campaign
          ? getCampaignIssueTexts(campaign).findIndex((text) => text?.trim() === trimmedIssueText)
          : -1;
        if (variantIndex >= 0) {
          debugPayload.issueVariantIndex = variantIndex;
          delete debugPayload.issueTextPreview;
        }
        if (personalNote) {
          debugPayload.personalNotePreview = personalNote.slice(0, ISSUE_TEXT_PREVIEW_MAX);
          // Nur die Position des Satzanfangs, kein Text: landet auch in den Review-Metadaten.
          const campaignHooks = campaign?.personalHooks?.slice(0, 3) ?? [];
          debugPayload.personalHookIndexes = findPersonalHookIndexes(
            personalNote,
            campaignHooks.length > 0
              ? [campaignHooks]
              : Object.values(UI_CATALOG).map((copy) => copy.preferences.personalGenericHooks),
          );
        }
        const politicianFullName =
          result.selectedRecipient.kind === "rathaus" ||
          result.selectedRecipient.kind === "landesregierung" ||
          result.selectedRecipient.kind === "landesminister" ||
          result.selectedRecipient.kind === "campaign_fixed" ||
          result.selectedRecipient.kind === "bundeskanzler" ||
          result.selectedRecipient.kind === "mdb_later"
            ? result.selectedRecipient.label
            : `${result.selectedRecipient.firstName} ${result.selectedRecipient.lastName}`;
        const { params, feedbackToken } = prepareLetterEmail({
          locale: data.locale ?? "de",
          recipientEmail: data.email,
          recipient: result.selectedRecipient,
          letterText: result.letter,
          issueText: data.issueText,
          debug: debugPayload,
          // Das Logo kommt aus der DB: Der Client-Handoff schickt es nicht immer mit und ist manipulierbar.
          campaign: campaign && data.campaign
            ? { ...data.campaign, logoPath: campaign.logoPath ?? undefined }
            : undefined,
          // Kampagne wurde vor dem Hochzählen geladen, +1 schließt diesen Brief ein.
          campaignLetterCount: campaign && letterNumber !== undefined ? campaign.letterCount + 1 : undefined,
          letterNumber,
          letterId,
          audience: youth ? "jung" : undefined,
        });

        const letterResult = await sendLetterEmail(params);
        if (!letterResult.success) {
          console.error("[brief-nach-berlin][after][letter] returned success=false");
        }

        // Ziel: 9:45 Berlin-Zeit an Tag+3 (Frühstücks-Inbox statt nachts).
        // BREVO_FOLLOWUP_ENABLED erlaubt Notabschaltung ohne Deploy.
        // Dedup: max. 1 Followup pro Email in 24h. In-memory, also nicht
        // cross-instance-sicher, aber gut genug gegen ehrliche Mehrfach-Submissions.
        // Alle Empfänger-Ebenen bekommen den Followup (999.34): ohne ihn sind
        // Land-/Kommune-Reviews systematisch unterbewertet (2,3★ vs. Bund 3,3★).
        if (!youth && letterResult.success && process.env.BREVO_FOLLOWUP_ENABLED === "true") {
          const followupDedup = checkRateLimit(
            `followup:${hashIdentifier(data.email.toLowerCase())}`,
            1,
            24 * 60 * 60_000,
          );
          if (followupDedup.allowed) {
            const scheduledAt = computeFollowupSlot();
            const followupResult = await sendFollowupEmail({
              locale: data.locale ?? "de",
              recipientEmail: data.email,
              politicianName: politicianFullName,
              politicianTitle: params.politicianTitle,
              politicianId: params.politicianId,
              plz: data.plz,
              recipientKind: params.recipientKind,
              fromCampaign: Boolean(campaign),
              feedbackToken,
              scheduledAt,
            });
            if (!followupResult.success) {
              console.error("[brief-nach-berlin][after][followup] returned success=false");
            }
          }
        }
      }

      // Meilensteine zuletzt: ein Hänger bei Supabase oder Brevo soll die Brief-Mail nicht verzögern.
      await Promise.all([
        ...(campaign && letterNumber !== undefined
          ? [claimAndSendCampaignMilestone(campaign.slug)]
          : []),
        ...(letterNumber !== undefined
          ? [claimAndSendGlobalLetterMilestone(letterNumber)]
          : []),
      ]);
    });

    console.log("[generate-letter] done", {
      durationMs: Date.now() - startedAt,
      lengthKey: data.letterLength,
      campaignSlug: campaign?.slug ?? null,
    });

    return NextResponse.json({
      letterText: result.letter,
      politician: result.selectedPolitician,
      recipient: result.selectedRecipient,
      politicalLevel: result.politicalLevel,
      letterNumber,
      letterId,
      letterSignalContext: resolvedSignal?.token ?? null,
      generationProof,
    });
  } catch (error) {
    // errorId: billiger Live-Grep-Anker für Vercel-Logs im Moment des Fehlers.
    // detail: der eigentliche, selbst-enthaltende Fehlerkontext für die
    // "Fehler melden"-Mail. Wird im Client NIE gerendert, nur weitergereicht.
    const errorId = randomUUID().slice(0, 8);
    const detail = extractErrorDetail(error);
    console.error(`[generate-letter] error [${errorId}]:`, detail);
    const upstreamError = error instanceof MistralStageError ? error.cause : error;
    if (upstreamError instanceof MistralProviderUnavailableError) {
      return NextResponse.json(
        {
          error:
            "Der KI-Anbieter ist gerade kurz nicht erreichbar. Bitte versuche es in ein, zwei Minuten erneut.",
          errorId,
          detail,
          retrySafe: true,
        },
        { status: 503, headers: { "Retry-After": "60" } }
      );
    }
    if (error instanceof MistralStageError && detail.status !== undefined) {
      return NextResponse.json(
        {
          error:
            "Der KI-Dienst konnte den Brief gerade nicht verarbeiten. Bitte versuche es in ein, zwei Minuten erneut.",
          errorId,
          detail,
          retrySafe: true,
        },
        { status: 502 }
      );
    }
    // Die Brief-Mail wird erst nach erfolgreicher Erzeugung in after() eingereiht,
    // ein 500 folgt also nie auf einen versendeten Brief.
    return NextResponse.json(
      {
        error: "Es ist ein Fehler aufgetreten. Bitte versuche es erneut.",
        errorId,
        detail,
        retrySafe: true,
      },
      { status: 500 }
    );
  }
}
