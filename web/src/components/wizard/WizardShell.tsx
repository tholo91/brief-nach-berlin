"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { track } from "@vercel/analytics";
import type {
  WizardStep,
  WizardData,
  WizardActionResult,
  LevelRoutingContext,
  RecipientLevel,
  SchoolRecipientPayload,
} from "@/lib/types/wizard";
import type { Politician } from "@/lib/types/politician";
import type { Recipient } from "@/lib/lookup/rathausRecipient";
import type { Step1Data } from "@/lib/validation/wizardSchemas";
import { submitWizardAction } from "@/lib/actions/submitWizard";
import { prefetchRoutingAction } from "@/lib/actions/prefetchRouting";
import {
  peekHandoff,
  clearHandoff,
  entryStepForHandoff,
  saveHandoff,
  schoolFieldsFromStoredLink,
} from "@/lib/wizard-handoff";
import { readClassLink } from "@/lib/schule/classLinkStorage";
import { clearLandingDraft } from "@/lib/landing-draft";
import {
  browserStorage,
  canShowRepeatLetterHint,
  hintAlreadyAsked,
  markHintAsked,
  shouldShowHint,
} from "@/lib/repeatLetterHint";
import { bundRecipientsForCampaign } from "@/lib/campaign-recipient-picker";
import { prefillIssueText, resolvePartnerLink } from "@/lib/partner-links";
import { CampaignLogo } from "@/components/campaigns/CampaignLogo";
import { Step1Form } from "./Step1Form";
import { StepPreferences, type StepPreferencesData } from "./StepPreferences";
import { Step2Issue } from "./Step2Issue";
import { StepLevelSelect } from "./StepLevelSelect";
import { Step3Success } from "./Step3Success";
import { RepeatLetterHintDialog } from "./RepeatLetterHintDialog";
import { isYouthWizard } from "./youthMode";
import { createFunnelReporter } from "@/lib/analytics/wizardFunnel";
import FadeFooterImage from "../FadeFooterImage";
import { useLocale, useUiCopy } from "@/components/i18n/LocaleProvider";
import {
  wizardStepDirection,
  type WizardStepDirection,
} from "@/lib/wizard-navigation";

const PARAM_KEYS = ["plz", "letterLength"] as const;

function readParamsToData(searchParams: URLSearchParams): Partial<WizardData> {
  const data: Record<string, string> = {};
  for (const key of PARAM_KEYS) {
    const val = searchParams.get(key);
    if (val) data[key] = val;
  }
  return data;
}

function writeDataToParams(router: ReturnType<typeof useRouter>, data: Partial<WizardData>, step: WizardStep) {
  const params = new URLSearchParams();
  for (const key of PARAM_KEYS) {
    const val = data[key as keyof WizardData];
    if (val) params.set(key, String(val));
  }
  const language = new URLSearchParams(window.location.search).get("lang");
  if (language) params.set("lang", language);
  params.set("step", String(step));
  router.replace(`?${params.toString()}`, { scroll: false });
}

// Map internal steps to the 3 progress dots
function stepToProgress(step: WizardStep): number {
  if (step === 1) return 1; // Anliegen
  if (step === 2) return 2; // Kontaktdaten
  return 3; // Präferenzen und Ebenenwahl
}

/**
 * Empfänger-Liste für die gewählte Ebene. Ohne Routing-Kontext (Flag aus)
 * bleibt der heutige Bund-Pfad: die flache Politikerliste, als mdb getaggt.
 */
function recipientsForLevel(
  politicians: Politician[],
  levelRouting: LevelRoutingContext | null,
  level: RecipientLevel | null,
  campaignRestricted: boolean
): Recipient[] {
  if (!levelRouting || !level) {
    return politicians.map((p) => ({ ...p, kind: p.level === "Land" ? "mdl" : "mdb" }));
  }
  if (level === "Fixed") {
    return levelRouting.fixedRecipient ? [levelRouting.fixedRecipient] : [];
  }
  if (level === "Kommune") return levelRouting.byLevel.Kommune;
  if (level === "Land") {
    if (levelRouting.campaignLandRecipient || levelRouting.campaignExtraLandRecipients?.length) return [];
    const youthMinister = levelRouting.youthMinister;
    return [
      ...(youthMinister ? [youthMinister] : []),
      ...levelRouting.byLevel.Land,
      ...(levelRouting.landMinisters ?? []).filter((minister) => minister.ressort !== youthMinister?.ressort),
    ];
  }
  return bundRecipientsForCampaign(
    politicians,
    levelRouting.byLevel.Bund,
    campaignRestricted
  ).map((p) => ({ ...p, kind: "mdb" as const }));
}

export function WizardShell() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { locale } = useLocale();
  const copy = useUiCopy();
  const isSuccessPreview =
    process.env.NODE_ENV === "development" &&
    searchParams.get("preview") === "success";
  const previewPolitician: Politician = {
    id: 1,
    politicianId: 1,
    firstName: "Anna",
    lastName: "Beispiel",
    title: null,
    party: "Partei",
    wahlkreisId: 1,
    wahlkreisName: "Berlin-Mitte",
    level: "Bund",
    postalAddress: "Platz der Republik 1, 11011 Berlin",
    isDirect: true,
    abgeordnetenwatchUrl: null,
  };
  const previewResult = {
    success: true,
    politician: previewPolitician,
    politicalLevel: "Bund",
    letterText: "Vorschau",
    letterSignalContext: "preview-token",
  } as WizardActionResult;

  const [wizardData, setWizardData] = useState<Partial<WizardData>>(() => {
    const data = readParamsToData(searchParams);
    const textParam = prefillIssueText(searchParams.get("text"));
    if (textParam) {
      data.issueText = textParam;
    }
    if (isSuccessPreview) {
      data.plz = "47167";
      data.email = "vorschau@posteo.de";
      data.issueText = "Eine sichere und lebendige Nachbarschaft in unserem Viertel.";
    }
    return data;
  });
  // Einmalig lesen: writeDataToParams entfernt `quelle` direkt nach dem Mount aus der URL.
  const [partnerLink] = useState(() => resolvePartnerLink(searchParams.get("quelle")));

  // Direct visits start on the issue step. Landing and campaign handoffs have
  // already collected the issue and continue with contact details.
  const [step, setStep] = useState<WizardStep>(isSuccessPreview ? 3 : 1);
  const [stepDirection, setStepDirection] = useState<WizardStepDirection>("none");
  const [entrySource, setEntrySource] = useState<"direct" | "landing" | "campaign">("direct");
  const [handoffPending, setHandoffPending] = useState(true);
  // Nur Anzeige-Hinweis aus dem Handoff; ob ohne E-Mail erlaubt ist, entscheidet allein der Server per Token.
  const [classDeliveryPdf, setClassDeliveryPdf] = useState(false);
  const [politicians, setPoliticians] = useState<Politician[]>(
    isSuccessPreview ? [previewPolitician] : []
  );
  const [actionResult, setActionResult] = useState<WizardActionResult | null>(
    isSuccessPreview ? previewResult : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [plzError, setPlzError] = useState<string | null>(null);
  // Kampagne mit fester Bundesland-Bindung, aber Besucher-PLZ liegt woanders:
  // freundliches Panel statt hartem Fehler, mit Angebot für einen freien Brief.
  const [campaignMismatch, setCampaignMismatch] = useState<{ message: string } | null>(null);
  // Wiederholer-Hinweis: hält die eingegebenen Kontaktdaten, solange der Dialog offen ist.
  const [repeatHintData, setRepeatHintData] = useState<Step1Data | null>(null);
  const hasMountedRef = useRef(false);
  // 999.6 Ebenen-Routing: Kontext aus submitWizardAction, gewählte Ebene und
  // der signierte Prefetch-Token (LOCK-10). Der Prefetch läuft spätestens
  // parallel zu Ton- und Längenauswahl.
  const [levelRouting, setLevelRouting] = useState<LevelRoutingContext | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<RecipientLevel | null>(null);
  const [routingToken, setRoutingToken] = useState<string | null>(null);
  // Schulmodus: der Server legt den Empfänger fest, Kinder wählen nichts.
  const [schoolRecipient, setSchoolRecipient] = useState<SchoolRecipientPayload | null>(null);
  const routingPrefetchRef = useRef<{
    issueText: string;
    promise: Promise<{ token: string } | null>;
  } | null>(null);

  const [funnel] = useState(createFunnelReporter);

  const navigateToStep = useCallback(
    (nextStep: WizardStep) => {
      setStepDirection(wizardStepDirection(step, nextStep));
      setStep(nextStep);
    },
    [step],
  );

  const setStepWithoutAnimation = useCallback((nextStep: WizardStep) => {
    setStepDirection("none");
    setStep(nextStep);
  }, []);

  // Landing -> wizard handoff (sessionStorage): hydrate the issue without
  // rendering another issue field. Read after mount so sessionStorage never
  // affects the server render.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const storedHandoff = peekHandoff();
      const schoolFields = schoolFieldsFromStoredLink(storedHandoff, readClassLink());
      if (!storedHandoff) {
        // Neuladen oder Remount im Klassenlink: Schulmodus aus dem Tab-Speicher holen.
        if (schoolFields?.klasse != null) {
          setClassDeliveryPdf(schoolFields.classDelivery === "pdf");
          setWizardData((current) => ({
            ...current,
            audience: "jung" as const,
            klasse: schoolFields.klasse,
            ...(schoolFields.classToken ? { classToken: schoolFields.classToken } : {}),
            ...(schoolFields.plz ? { plz: schoolFields.plz } : {}),
          }));
        }
        setHandoffPending(false);
        return;
      }
      const handoff = schoolFields ? { ...storedHandoff, ...schoolFields } : storedHandoff;

      setEntrySource(handoff.source ?? "landing");
      setClassDeliveryPdf(handoff.classDelivery === "pdf");
      setWizardData((current) => ({
        ...current,
        issueText: handoff.issueText,
        ...(handoff.toneLevel != null ? { toneLevel: handoff.toneLevel } : {}),
        ...(handoff.tipsOpened ? { tipsOpened: true } : {}),
        ...(handoff.usedSpeechToText ? { usedSpeechToText: true } : {}),
        ...(handoff.audience === "jung" && handoff.klasse != null
          ? {
              audience: "jung" as const,
              klasse: handoff.klasse,
              ...(handoff.classToken ? { classToken: handoff.classToken } : {}),
            }
          : {}),
        ...(handoff.plz && !current.plz ? { plz: handoff.plz } : {}),
        ...(handoff.source === "campaign" && handoff.campaignSlug
          ? {
              campaign: {
                slug: handoff.campaignSlug,
                title: handoff.campaignTitle ?? "Kampagne",
                creatorName: handoff.campaignCreatorName,
                externalUrl: handoff.campaignExternalUrl,
                logoPath: handoff.campaignLogoPath,
                targetLevel: handoff.campaignTargetLevel ?? "Bund",
                targetState: handoff.campaignTargetState ?? null,
                ...(handoff.campaignTextUnchanged ? { textUnchanged: true } : {}),
                ...(handoff.campaignPersonalHooks?.length
                  ? { personalHooks: handoff.campaignPersonalHooks }
                  : {}),
              },
            }
          : {}),
      }));
      setStepWithoutAnimation(entryStepForHandoff(handoff));
      setHandoffPending(false);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [setStepWithoutAnimation]);

  // Trichter: start zählt nur beim ersten Aufruf, die Art bleibt für den Durchlauf fest.
  useEffect(() => {
    if (handoffPending || isSuccessPreview) return;
    funnel.start(
      isYouthWizard(wizardData) ? "jugend" : wizardData.campaign ? "kampagne" : "frei",
      step === 2 ? "kontakt" : step === "2b" ? "ton" : "anliegen",
    );
    if (step === "level" || step === 3) funnel.report({ event: "wizard_auswahl" });
  }, [funnel, handoffPending, isSuccessPreview, step, wizardData]);

  // Sobald die Empfängerauswahl bereitsteht, ist der Landing-Handoff verbraucht.
  // Ein späterer neuer Start im selben Tab darf deshalb keinen alten Entwurf laden.
  useEffect(() => {
    if (step === 3) {
      clearLandingDraft(wizardData.campaign?.slug);
      clearHandoff();
    }
  }, [step, wizardData.campaign?.slug]);

  // Sync URL params when step/data change
  useEffect(() => {
    if (!handoffPending && step !== 3) {
      writeDataToParams(router, wizardData, step);
    }
  }, [handoffPending, step, wizardData, router]);

  const classToken = wizardData.classToken;
  const pdfDelivery =
    classDeliveryPdf && isYouthWizard(wizardData) && Boolean(wizardData.classToken);
  // PLZ kommt aus dem Klassenlink (der Server nimmt ohnehin die Token-PLZ). Beim PDF-Link
  // entfällt der Kontakt-Schritt ganz, beim Mail-Link bleibt er mit gesperrter PLZ.
  const plzFromClassLink =
    isYouthWizard(wizardData) && Boolean(wizardData.classToken) && /^\d{5}$/.test(wizardData.plz ?? "");
  const contactStepSkipped = pdfDelivery && plzFromClassLink;
  const ensureRoutingPrefetch = useCallback(
    (issueText: string) => {
      if (!issueText || routingPrefetchRef.current?.issueText === issueText) return;
      routingPrefetchRef.current = {
        issueText,
        promise: prefetchRoutingAction(issueText, classToken).catch(() => null),
      };
    },
    [classToken]
  );

  // Der Kontakt-Schritt entfällt: Routing wie sonst beim Verlassen von Schritt 2 vorbereiten.
  const prefetchIssueText = step === "2b" ? wizardData.issueText : undefined;
  useEffect(() => {
    if (prefetchIssueText) ensureRoutingPrefetch(prefetchIssueText);
  }, [ensureRoutingPrefetch, prefetchIssueText]);

  // Step 1: Anliegen — stores state and advances. This step is reached on a
  // direct visit or when a landing visitor explicitly goes back to edit.
  const handleStep1Complete = useCallback(
    (issueText: string, usedSpeechToText: boolean, tipsOpened: boolean) => {
      // OR the step-1 open into any open that already happened on the landing
      // (seeded from the handoff), so "tips ever opened" survives both places.
      setWizardData((prev) => ({
        ...prev,
        issueText,
        toneLevel: prev.toneLevel ?? 3,
        // OR mit einem evtl. von der Landing uebernommenen Voice-Flag, damit er
        // ueberlebt, wenn im Wizard nicht erneut aufgenommen wird (gleiche
        // Logik wie bei tipsOpened darunter).
        usedSpeechToText: prev.usedSpeechToText || usedSpeechToText,
        tipsOpened: prev.tipsOpened || tipsOpened,
      }));
      const handoff = peekHandoff();
      if (handoff?.source !== "campaign") {
        saveHandoff({
          ...handoff,
          issueText,
          source: "landing",
          usedSpeechToText: Boolean(handoff?.usedSpeechToText || usedSpeechToText),
          tipsOpened: Boolean(handoff?.tipsOpened || tipsOpened),
        });
      }
      ensureRoutingPrefetch(issueText);
      funnel.report({ event: "wizard_anliegen" });
      navigateToStep(contactStepSkipped ? "2b" : 2);
    },
    [contactStepSkipped, ensureRoutingPrefetch, funnel, navigateToStep]
  );

  // Step 2: start routing while the visitor chooses tone and length. This also
  // covers landing/campaign entries that intentionally skipped the issue step.
  const continueFromContact = useCallback(
    (data: Step1Data) => {
      setWizardData((prev) => ({ ...prev, ...data }));
      ensureRoutingPrefetch(wizardData.issueText ?? "");
      setPlzError(null);
      funnel.report({ event: "wizard_kontakt" });
      navigateToStep("2b");
    },
    [ensureRoutingPrefetch, funnel, navigateToStep, wizardData.issueText]
  );

  // Wiederholer:innen, die gerade einen normalen Brief geschrieben haben, bekommen
  // einmal pro Tab den Weg zu /brief/anpassen angeboten, bevor ein zweiter Brief
  // entsteht. /brief/anpassen ist nur deutsch. Storage wird nur hier im Klick
  // gelesen, nie beim Rendern (kein Hydration-Mismatch).
  const handleStep2Complete = useCallback(
    (data: Step1Data) => {
      const shouldAsk = canShowRepeatLetterHint({
        locale,
        hasCampaign: Boolean(wizardData.campaign),
        isYouth: isYouthWizard(wizardData),
        wasAlreadyAsked: hintAlreadyAsked(browserStorage("session")),
        hasRecentLetter: shouldShowHint(browserStorage("local"), Date.now()),
      });
      if (shouldAsk) {
        markHintAsked(browserStorage("session"));
        track("repeat_hint_shown");
        setRepeatHintData(data);
        return;
      }
      continueFromContact(data);
    },
    [continueFromContact, locale, wizardData]
  );

  const handlePreferencesChange = useCallback((data: StepPreferencesData) => {
    setWizardData((prev) => ({
      ...prev,
      party: data.party,
      ngo: data.ngo,
      letterLength: data.letterLength,
      toneLevel: data.toneLevel,
      personalNote: data.personalNote,
    }));
  }, []);

  const handleBack = useCallback(() => {
    setCampaignMismatch(null);
    if (step === 2) {
      if (entrySource === "campaign") {
        router.back();
      } else {
        navigateToStep(1);
      }
    }
    else if (step === "2b") navigateToStep(contactStepSkipped ? 1 : 2);
    else if (step === "level") navigateToStep("2b");
  }, [contactStepSkipped, entrySource, navigateToStep, router, step]);

  // Step 3: Preferences — this is where we actually submit to the backend.
  // The advanced fields remain optional and may stay empty.
  const submitWizard = useCallback(
    async (optionalData: Partial<StepPreferencesData>) => {
      setIsSubmitting(true);
      setErrorMessage(null);

      const fullData: WizardData = {
        locale,
        plz: wizardData.plz ?? "",
        email: wizardData.email ?? "",
        party: optionalData.party,
        ngo: optionalData.ngo,
        letterLength: optionalData.letterLength ?? wizardData.letterLength,
        toneLevel: optionalData.toneLevel ?? wizardData.toneLevel ?? 3,
        issueText: wizardData.issueText ?? "",
        usedSpeechToText: wizardData.usedSpeechToText,
        tipsOpened: wizardData.tipsOpened,
        campaign: wizardData.campaign,
        ...(isYouthWizard(wizardData)
          ? {
              audience: wizardData.audience,
              klasse: wizardData.klasse,
              ...(wizardData.classToken ? { classToken: wizardData.classToken } : {}),
            }
          : {}),
      };

      // Step1b is the PLZ-lookup step, not the final letter-generation click —
      // the real wait happens after the user picks a politician in Step3Success.
      // Keep a short min-display only to smooth out flickering on very fast
      // server responses. Errors fall through immediately.
      const minDisplayTimer = new Promise<void>((resolve) =>
        setTimeout(resolve, 1500)
      );

      try {
        console.log("[wizard] submitting", {
          issueTextLength: fullData.issueText.length,
          plz: fullData.plz,
        });
        // Prefetch-Token einsammeln, wenn er zum finalen Anliegen-Text passt.
        // Die Server-Action bricht spätestens nach 3.5s selbst ab, das await
        // hier blockiert also nie länger als der Foreground-Fallback würde.
        let prefetchedToken: string | null = null;
        const prefetch = routingPrefetchRef.current;
        if (prefetch && prefetch.issueText === fullData.issueText) {
          prefetchedToken = (await prefetch.promise)?.token ?? null;
        }
        const result = await submitWizardAction(fullData, prefetchedToken);

        if ("error" in result) {
          console.warn("[wizard] server returned error", result);
          funnel.report({ event: "wizard_ergebnis", ergebnis: "fehler_eingabe" });
          if (result.error === "plz_not_found") {
            setPlzError(result.message);
            setIsSubmitting(false);
            setStepWithoutAnimation(2);
            return;
          }
          if (result.error === "campaign_state_mismatch") {
            setCampaignMismatch({ message: result.message });
            setIsSubmitting(false);
            return;
          }
          if (result.error === "level_data_missing" && wizardData.campaign?.slug) {
            setCampaignMismatch({ message: result.message });
            setIsSubmitting(false);
            return;
          }
          if (result.error === "rate_limited" && result.retryAfterSeconds != null) {
            const secs = result.retryAfterSeconds;
            const timeHint =
              secs >= 90
                ? `Bitte warte noch etwa ${Math.ceil(secs / 60)} Minuten.`
                : `Bitte warte noch etwa ${secs} Sekunden.`;
            setErrorMessage(`${result.message} ${timeHint}`);
          } else {
            setErrorMessage(result.message);
          }
          setIsSubmitting(false);
          return;
        }

        await minDisplayTimer;
        setRoutingToken(result.routingToken ?? prefetchedToken);

        // Persist the optional data into wizardData so Step3Success has the full payload
        setWizardData((prev) => ({
          ...prev,
          party: optionalData.party,
          ngo: optionalData.ngo,
          letterLength: optionalData.letterLength ?? prev.letterLength,
          toneLevel: optionalData.toneLevel ?? prev.toneLevel ?? 3,
          personalNote: optionalData.personalNote,
        }));

        if ("disambiguationNeeded" in result && result.disambiguationNeeded) {
          setPoliticians(result.politicians);
          setActionResult(result);
          // Beendete Kampagne: wie ein freier Brief weiterlaufen, ohne Kampagnenkontext.
          const campaignEnded = "campaignEnded" in result && result.campaignEnded === true;
          if (campaignEnded) {
            setWizardData((prev) => ({ ...prev, campaign: undefined, personalNote: undefined }));
          }
          const activeCampaignContext = campaignEnded ? undefined : wizardData.campaign;
          // Schulmodus: kein Ebenen-Schritt, keine Personenliste. Der Server hat den Empfänger gewählt.
          const school = !activeCampaignContext ? result.schoolRecipient ?? null : null;
          setSchoolRecipient(school);
          if (school) {
            setLevelRouting(result.levelRouting ?? null);
            setSelectedLevel(null);
            navigateToStep(3);
          } else if (activeCampaignContext) {
            // Kampagne: die Ebene hat der Creator festgelegt. Den Ebene-Step
            // überspringen und den Empfänger an das serverseitig neu geladene
            // Kampagnenziel binden. Session-Werte sind nur Darstellungskontext.
            // levelRouting bleibt gesetzt, damit recipientsForLevel für Land
            // byLevel.Land nutzt; die Auto-Empfehlung lenkt nie um.
            if (!result.campaignTargetLevel) {
              setErrorMessage(
                "Die Kampagne konnte nicht sicher geladen werden. Bitte versuche es erneut."
              );
              return;
            }
            setLevelRouting(result.levelRouting ?? null);
            setSelectedLevel(result.campaignTargetLevel);
            navigateToStep(3);
          } else if (result.levelRouting) {
            // Ebenen-Routing aktiv: erst der eigene Ebene-Auswahl-Step,
            // danach die konkrete Empfängerwahl.
            setLevelRouting(result.levelRouting);
            setSelectedLevel(null);
            navigateToStep("level");
          } else {
            setLevelRouting(null);
            setSelectedLevel(null);
            navigateToStep(3);
          }
        } else if ("success" in result && result.success) {
          setActionResult(result);
          navigateToStep(3);
        }
      } catch (error) {
        console.error("[wizard] submit threw", error);
        funnel.report({ event: "wizard_ergebnis", ergebnis: "fehler_eingabe" });
        setErrorMessage(copy.wizard.success.genericError);
      } finally {
        setIsSubmitting(false);
      }
    },
    [funnel, locale, navigateToStep, setStepWithoutAnimation, wizardData, copy.wizard.success.genericError]
  );

  const handleStep2bComplete = useCallback(
    (data: StepPreferencesData) => {
      void submitWizard(data);
    },
    [submitWizard]
  );

  const handleErrorDismiss = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const progress = contactStepSkipped ? (step === 1 ? 1 : 2) : stepToProgress(step);
  const { issue, contact, preferences } = copy.progress;
  const { tone, postalCode } = copy.youth.steps;
  const stepLabels = contactStepSkipped
    ? [issue, tone]
    : pdfDelivery
      ? [issue, postalCode, tone]
      : isYouthWizard(wizardData)
        ? [issue, contact, tone]
        : [issue, contact, preferences];
  const showIndicator = step !== 3;
  const showBack = !handoffPending && (step === 2 || step === "2b" || step === "level");
  const campaignContext = wizardData.campaign;
  const campaignRestricted = Boolean(
    actionResult &&
      "disambiguationNeeded" in actionResult &&
      actionResult.disambiguationNeeded &&
      actionResult.campaignRestricted
  );
  const showWideCampaignPicker = Boolean(
    step === 3 &&
      actionResult &&
      "disambiguationNeeded" in actionResult &&
      actionResult.disambiguationNeeded &&
      actionResult.campaignRestrictedNoLocalMatch
  );

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, [step]);

  return (
    <div className={step === 3 ? "relative isolate flex flex-1 flex-col overflow-hidden" : "flex flex-1 flex-col"}>
      <div
        className={`${step === 3 || showWideCampaignPicker ? "max-w-5xl" : "max-w-xl"} relative z-[1] mx-auto w-full px-4 ${step === 3 ? "pb-10 pt-7 sm:px-8 sm:py-8 lg:py-4" : "pb-16 pt-8 sm:px-8 sm:py-16"}`}
      >
      {(showIndicator || showBack) && (
        <div className="mb-8 flex items-center justify-between sm:mb-12">
          <div className="w-20">
            {showBack && (
              <button
                type="button"
                onClick={handleBack}
                className="flex items-center gap-1 font-body text-sm text-warmgrau/60 transition-colors hover:text-warmgrau"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
                {copy.progress.back}
              </button>
            )}
          </div>
          {showIndicator && (
            <div className="flex items-center gap-6" aria-label={copy.progress.stepOf.replace("{current}", String(progress)).replace("{total}", String(stepLabels.length))}>
              {stepLabels.map((label, i) => {
                const dotNum = i + 1;
                const isActive = dotNum === progress;
                const isDone = dotNum < progress;
                return (
                  <div key={label} className="group relative flex items-center gap-2">
                    <div
                      className={`h-2.5 w-2.5 rounded-full transition-colors duration-150 ${
                        isActive
                          ? "bg-waldgruen"
                          : isDone
                            ? "bg-waldgruen/40"
                            : "bg-warmgrau/30"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{label}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="w-20" aria-hidden="true" />
        </div>
      )}

      {campaignContext && step !== 3 && (
        <div className="mb-6 flex items-center gap-3 rounded-lg border border-waldgruen/15 bg-waldgruen/5 px-4 py-3 font-body text-sm leading-relaxed text-warmgrau/75">
          <CampaignLogo
            logoPath={campaignContext.logoPath ?? null}
            name={campaignContext.creatorName || campaignContext.title || "Kampagne"}
            size="wizard"
          />
          <div className="min-w-0">
            <p className="font-typewriter text-[11px] font-bold uppercase tracking-widest text-waldgruen/60">
              Kampagne
            </p>
            <p className="mt-0.5 truncate font-body text-sm font-semibold text-waldgruen-dark">
              {campaignContext.title}
            </p>
            <p className="mt-0.5 font-body text-sm text-warmgrau/75">
              {campaignContext.creatorName && (
                <>
                  von{" "}
                  {campaignContext.externalUrl ? (
                    <a
                      href={campaignContext.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-waldgruen underline decoration-waldgruen/30 underline-offset-4"
                    >
                      {campaignContext.creatorName}
                    </a>
                  ) : (
                    <span className="font-semibold text-waldgruen-dark">
                      {campaignContext.creatorName}
                    </span>
                  )}
                  {" "}
                  <span aria-hidden="true" className="text-warmgrau/35">
                    ·
                  </span>{" "}
                </>
              )}
              <a
                href={`/kampagne/${campaignContext.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-waldgruen underline decoration-waldgruen/30 underline-offset-4"
              >
                Zur Kampagne
              </a>
            </p>
          </div>
        </div>
      )}

      {partnerLink && !campaignContext && !handoffPending && step === 1 && (
        <p className="mb-4 font-body text-sm text-warmgrau/70">
          Du kommst von{" "}
          <a
            href={partnerLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-waldgruen underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen"
          >
            {partnerLink.name}
          </a>
        </p>
      )}

      {/* Step content */}
      <div className="wizard-step-stage">
        <div
          className={`wizard-step-content wizard-step-content-${stepDirection}`}
          key={step}
        >
        {handoffPending && (
          <div className="py-16 text-center" role="status" aria-live="polite">
            <p className="font-body text-sm text-warmgrau/70">Dein Anliegen wird übernommen …</p>
          </div>
        )}
        {!handoffPending && step === 1 && (
          <Step2Issue
            autoFocus
            onSubmit={handleStep1Complete}
            defaultValue={wizardData.issueText}
            isCampaign={Boolean(campaignContext)}
            classToken={wizardData.classToken}
          />
        )}
        {!handoffPending && step === 2 && (
          <Step1Form
            onNext={handleStep2Complete}
            defaultValues={{ plz: wizardData.plz, email: wizardData.email }}
            plzError={plzError}
            onPlzErrorDismiss={() => setPlzError(null)}
            isYouth={isYouthWizard(wizardData)}
            pdfDelivery={pdfDelivery}
            plzLocked={plzFromClassLink}
          />
        )}
        {step === "2b" && campaignMismatch && (
          <div className="rounded-lg border border-waldgruen/20 bg-waldgruen/5 px-5 py-5">
            <p className="font-typewriter text-xs font-bold uppercase tracking-widest text-waldgruen/60">
              Hinweis zur Kampagne
            </p>
            <p className="mt-2 font-body text-base leading-relaxed text-waldgruen-dark">
              {campaignMismatch.message}
            </p>
            <p className="mt-2 font-body text-sm leading-relaxed text-warmgrau/70">
              Du kannst stattdessen einen freien Brief zu deinem Thema schreiben. Wir finden dann über deine Postleitzahl die passende politische Ebene.
            </p>
            <button
              type="button"
              onClick={() => {
                setWizardData((prev) => ({ ...prev, campaign: undefined, personalNote: undefined }));
                setCampaignMismatch(null);
                setStepWithoutAnimation("2b");
              }}
              className="mt-4 rounded-md bg-waldgruen px-5 py-3 font-body text-base font-semibold text-creme transition-colors hover:bg-waldgruen-dark"
            >
              Stattdessen einen freien Brief schreiben
            </button>
          </div>
        )}
        {!handoffPending && step === "2b" && !campaignMismatch && (
          <StepPreferences
            onNext={handleStep2bComplete}
            onChange={handlePreferencesChange}
            isSubmitting={isSubmitting}
            errorMessage={errorMessage}
            onErrorDismiss={handleErrorDismiss}
            isCampaign={Boolean(campaignContext)}
            isYouth={isYouthWizard(wizardData)}
            isSchoolClass={isYouthWizard(wizardData) && Boolean(wizardData.classToken)}
            showPersonalNote={Boolean(campaignContext?.textUnchanged)}
            personalHooks={campaignContext?.personalHooks}
            defaultValues={{
              party: wizardData.party,
              ngo: wizardData.ngo,
              letterLength: wizardData.letterLength,
              toneLevel: wizardData.toneLevel,
              personalNote: wizardData.personalNote,
            }}
          />
        )}
        {step === "level" && levelRouting && (
          <StepLevelSelect
            routing={levelRouting}
            initialLevel={selectedLevel === "Fixed" ? null : selectedLevel}
            onContinue={(level) => {
              setSelectedLevel(level);
              navigateToStep(3);
            }}
          />
        )}
        {step === 3 && (
          <Step3Success
            key={selectedLevel ?? "flat"}
            pdfDelivery={pdfDelivery}
            result={actionResult}
            wizardData={wizardData as WizardData}
            recipients={recipientsForLevel(
              politicians,
              levelRouting,
              selectedLevel,
              campaignRestricted
            ).concat(
              actionResult &&
                "disambiguationNeeded" in actionResult &&
                actionResult.disambiguationNeeded &&
                actionResult.featuredRecipient
                ? [actionResult.featuredRecipient]
                : []
            )}
            optionalLandRecipients={
              selectedLevel === "Land" &&
              !levelRouting?.campaignLandRecipient &&
              !levelRouting?.campaignExtraLandRecipients?.length
                ? (levelRouting?.optionalByLevel.Land ?? []).map((p) => ({
                    ...p,
                    kind: "mdl" as const,
                  }))
                : []
            }
            selectedLevel={selectedLevel ?? undefined}
            routingToken={routingToken}
            schoolRecipient={schoolRecipient ?? undefined}
            onFunnel={funnel.report}
            onChangePlz={
              !schoolRecipient && actionResult && "disambiguationNeeded" in actionResult && actionResult.disambiguationNeeded
                ? () => {
                    setActionResult(null);
                    setPoliticians([]);
                    setLevelRouting(null);
                    setSelectedLevel(null);
                    setSchoolRecipient(null);
                    navigateToStep(2);
                  }
                : undefined
            }
            onChangeLevel={
              !wizardData.campaign &&
              !schoolRecipient &&
              levelRouting &&
              actionResult &&
              "disambiguationNeeded" in actionResult &&
              actionResult.disambiguationNeeded
                ? () => navigateToStep("level")
                : undefined
            }
          />
        )}
        </div>
      </div>
      {repeatHintData && (
        <RepeatLetterHintDialog
          onAdapt={() => track("repeat_hint_anpassen")}
          onContinue={() => {
            const data = repeatHintData;
            track("repeat_hint_weiter");
            setRepeatHintData(null);
            continueFromContact(data);
          }}
          onDismiss={() => setRepeatHintData(null)}
        />
      )}
      </div>
      <FadeFooterImage
        variant={step === "level" ? "level" : step === 3 ? "success" : "wizard"}
        successBackground={step === 3}
      />
    </div>
  );
}
