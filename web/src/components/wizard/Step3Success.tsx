"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useCallback, useMemo, useRef, useEffect, type ReactNode } from "react";
import type { WizardData, WizardActionResult, RecipientLevel, SchoolRecipientPayload } from "@/lib/types/wizard";
import type { BundeslandKey } from "@/lib/campaigns/schema";
import { describeSchoolRecipient } from "@/lib/schule/schoolRecipientView";
import type {
  Recipient,
  RecipientSelection,
  MdbRecipient,
  MdlRecipient,
  RathausRecipient,
} from "@/lib/lookup/rathausRecipient";
import type { Politician } from "@/lib/types/politician";
import type { LandesministerRecipient } from "@/lib/lookup/landesministerRecipient";
import type { LandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import type { BundeskanzlerRecipient } from "@/lib/lookup/bundeskanzlerRecipient";
import type { CampaignFixedRecipientRecipient } from "@/lib/lookup/campaignFixedRecipient";
import { selectPoliticianAction } from "@/lib/actions/selectPolitician";
import { resendLetterAction } from "@/lib/actions/resendLetter";
import { reportErrorAction } from "@/lib/actions/reportError";
import { useUiCopy } from "@/components/i18n/LocaleProvider";
import { classifyClientError, type ClientErrorKind } from "@/lib/clientErrorKind";
import { WEBMAIL_PROVIDERS } from "@/lib/email/emailProviders";
import { installClientLogBuffer, getClientLogs } from "@/lib/clientLogBuffer";
import { formatPartyShort } from "@/lib/formatParty";
import { formatSourceStand } from "@/lib/formatSourceStand";
import { rathausSearchUrl } from "@/lib/lookup/recipientEnvelope";
import { RathausCandidateList, RathausSearchButton } from "./RathausHinweise";
import { AdoptiveRecipientHint } from "./AdoptiveRecipientHint";
import {
  FOUNDER_EMAIL,
  FOUNDER_FEEDBACK_URL,
} from "@/lib/config";
import { SUPPORT_CONTENT, SUPPORT_EMAIL_COPY } from "@/lib/support-content";
import { DonationCard } from "@/components/support/DonationCard";
import {
  filterCampaignRecipients,
  initialPoliticianId,
  visibleLocalCampaignRecipients,
} from "@/lib/campaign-recipient-picker";
import { track } from "@vercel/analytics";
import type { FunnelReporter } from "@/lib/analytics/wizardFunnel";
import {
  browserStorage,
  setMarker,
  shouldRecordRepeatLetterMarker,
} from "@/lib/repeatLetterHint";
import { isYouthWizard, showYouthDraft, youthBriefEvent } from "./youthMode";
import { YouthLetterDraft } from "./YouthLetterDraft";
import { WizardForwardIcon } from "./WizardForwardIcon";
import { LetterSignalCard } from "./LetterSignalCard";
import { allowsAlternativeRecipients } from "@/lib/lookup/alternativeRecipients";
import { AlternativeRecipientPicker } from "./AlternativeRecipientPicker";
import type { RecipientSearchCard } from "@/lib/lookup/recipientSearch";

/** Fills `{token}` markers of a catalog template; unknown tokens stay as they are. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

function maskEmail(email: string, fallback: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return fallback;
  const visible = local.length <= 2 ? local[0] ?? "" : local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(1, Math.min(5, local.length - visible.length)))}@${domain}`;
}

function LoadingDots({ value }: { value: string }) {
  return (
    <span className="inline-grid grid-cols-1" aria-hidden="true">
      <span className="invisible col-start-1 row-start-1">...</span>
      <span className="col-start-1 row-start-1">{value}</span>
    </span>
  );
}

// Phased loading copy. Rotates while the politician-pick spinner runs. This is
// the user's final click - they sit here waiting for the letter to be drafted,
// so a single static spinner feels longer than chunked progress. Timings sum
// to the LETTER_GEN_MIN_DISPLAY_MS budget below.
const LETTER_GEN_PHASES: ReadonlyArray<{ at: number; key: "checkingRecipients" | "preparingDetails" | "draftingLetter" }> = [
  { at: 0, key: "checkingRecipients" },
  { at: 1300, key: "preparingDetails" },
  { at: 2600, key: "draftingLetter" },
];
const LETTER_GEN_MIN_DISPLAY_MS = 4000;
// After this long without a letter, the waiting hint explains the delay
// (Mistral backs off on 429 when many write at once, e.g. a school class).
const LONG_WAIT_HINT_MS = 20_000;

// Webmail-Provider → öffentliche Inbox-URL. Used by the mobile-only
// "Mail-App öffnen" button to deep-link users back to where the letter lands.
// We only render the button when wizardData.email's domain matches one of
// these entries - better no button than a broken one for custom domains.
// Universal Links on iOS/Android usually route these to the installed app.
function resolveWebmail(email: string | undefined): { label: string; url: string } | null {
  if (!email) return null;
  const domain = email.split("@")[1]?.toLowerCase().trim();
  if (!domain) return null;
  return WEBMAIL_PROVIDERS[domain] ?? null;
}

function detectIOS(): boolean {
  if (typeof navigator === "undefined" || typeof document === "undefined") {
    return false;
  }

  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
}

interface FixedRecipientCardProps {
  recipient: CampaignFixedRecipientRecipient;
  selected: boolean;
  badge: string;
  note?: string;
  onSelect: () => void;
}

// Klickbare Radio-Karte; gemeinsame Hülle für feste Empfänger und Zusatz-Länder.
function RecipientRadioCard({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="radio"
      aria-checked={selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={`w-full cursor-pointer rounded-lg border-2 p-4 text-left ${
        selected ? "border-waldgruen bg-waldgruen/10" : "border-waldgruen/20 bg-creme"
      }`}
    >
      {children}
    </div>
  );
}

// Karte für feste Empfänger: Fixed-Kampagnen und der Ersatz-Empfänger einer Partei-Regel.
function FixedRecipientCard({ recipient, selected, badge, note, onSelect }: FixedRecipientCardProps) {
  return (
    <RecipientRadioCard selected={selected} onSelect={onSelect}>
      <span className="inline-block rounded bg-waldgruen/15 px-2 py-0.5 font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark">{badge}</span>
      {recipient.organizationName && <p className="mt-2 font-body text-base font-semibold text-warmgrau">{recipient.organizationName}</p>}
      {recipient.personName && <p className="font-body text-sm text-warmgrau">{recipient.personName}</p>}
      <p className="mt-1 font-body text-sm leading-relaxed text-warmgrau">
        {recipient.address.street} {recipient.address.houseNumber}<br />
        {recipient.address.postalCode} {recipient.address.city}
      </p>
      {note && <p className="mt-2 font-body text-xs text-warmgrau/65">{note}</p>}
    </RecipientRadioCard>
  );
}

// Karte für ein Land einer Landeskampagne (eigenes Land oder Zusatz-Land).
function LandRecipientCard({
  recipient,
  badge,
  selected,
  onSelect,
}: {
  recipient: LandesregierungRecipient;
  badge: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const view = describeSchoolRecipient(recipient);
  return (
    <RecipientRadioCard selected={selected} onSelect={onSelect}>
      <span className="inline-block rounded bg-waldgruen/15 px-2 py-0.5 font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark">{badge}</span>
      <p className="mt-2 font-body text-base font-semibold text-warmgrau">{view.name}</p>
      {view.office && <p className="font-body text-sm text-warmgrau">{view.office}</p>}
      <p className="mt-1 font-body text-sm leading-relaxed text-warmgrau">
        {view.addressLines.map((line, index) => (
          <span key={line}>
            {index > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
    </RecipientRadioCard>
  );
}

interface Step3SuccessProps {
  result: WizardActionResult | null;
  wizardData: WizardData;
  /** Empfänger der gewählten Ebene: MdB/MdL-Karten oder ein Rathaus-Empfänger */
  recipients: Recipient[];
  /** Optionale MdLs; erst nach bewusstem Wechsel in den Personenpfad sichtbar. */
  optionalLandRecipients?: MdlRecipient[];
  /** Gewählte Ebene (nur gesetzt, wenn der Ebene-Auswahl-Step aktiv war) */
  selectedLevel?: RecipientLevel;
  /** Signierter Routing-Token — wird an /api/generate-letter durchgereicht */
  routingToken?: string | null;
  onChangePlz?: () => void;
  /** Zurück zum Ebene-Auswahl-Step (Override bleibt jederzeit leicht) */
  onChangeLevel?: () => void;
  /** Klassenlink "PDF statt E-Mail": keine E-Mail-Adresse, kein Versand. Steuert nur die Anzeige. */
  pdfDelivery?: boolean;
  /** Schulmodus: der Server hat den Empfänger gewählt. Keine Ebenen- oder Personenwahl. */
  schoolRecipient?: SchoolRecipientPayload;
  /** Anonymer Wizard-Trichter, nur feste Werte. */
  onFunnel?: FunnelReporter;
}

export function Step3Success({
  result,
  wizardData,
  recipients,
  optionalLandRecipients = [],
  selectedLevel,
  routingToken,
  onChangePlz,
  onChangeLevel,
  pdfDelivery = false,
  schoolRecipient,
  onFunnel,
}: Step3SuccessProps) {
  const uiCopy = useUiCopy();
  const youthCopy = uiCopy.youth;
  const wizardCopy = uiCopy.wizard;
  const pc = wizardCopy.picker;
  const [copySubtitleBefore, copySubtitleAfter] = youthCopy.success.copySubtitle.split("{email}");
  const [readySubtitleBefore, readySubtitleAfter] = wizardCopy.success.readySubtitle.split("{email}");
  // Abgeordneten-Karten (mdb/mdl) und der synthetische Rathaus-Empfänger
  // teilen sich den Step; Kommune zeigt genau eine Verwaltungs-Karte.
  // Sachsen-Anhalt hat seit 08.12.2026 einen AfD-Ministerpräsidenten. Kampagnen
  // starten dort bei den Landtagsabgeordneten statt bei der Regierungsspitze.
  const campaignLandRecipient =
    result && "disambiguationNeeded" in result && result.disambiguationNeeded
      ? result.levelRouting?.campaignLandRecipient
      : undefined;
  const campaignExtraLandRecipients = useMemo(
    () =>
      result && "disambiguationNeeded" in result && result.disambiguationNeeded
        ? (result.levelRouting?.campaignExtraLandRecipients ?? [])
        : [],
    [result]
  );
  const [extraLandKey, setExtraLandKey] = useState<BundeslandKey | null>(null);
  const [showOtherStates, setShowOtherStates] = useState(false);
  const ownLandExcluded = !campaignLandRecipient && campaignExtraLandRecipients.length > 0;
  const selectedExtraLand = useMemo(
    () =>
      campaignExtraLandRecipients.find((extra) => extra.selection.bundeslandKey === extraLandKey) ?? null,
    [campaignExtraLandRecipients, extraLandKey]
  );
  const landtagFirst =
    Boolean(wizardData.campaign) &&
    optionalLandRecipients.length > 0 &&
    recipients.some((r) => r.kind === "landesregierung" && r.bundeslandKey === "ST");
  const [showLandPersonPicker, setShowLandPersonPicker] = useState(landtagFirst);
  const politicians = useMemo(() => {
    const standard = recipients.filter(
      (r): r is MdbRecipient | MdlRecipient => r.kind === "mdb" || r.kind === "mdl"
    );
    return showLandPersonPicker ? [...standard, ...optionalLandRecipients] : standard;
  }, [recipients, optionalLandRecipients, showLandPersonPicker]);
  const [alternativePolitician, setAlternativePolitician] = useState<
    MdbRecipient | MdlRecipient | null
  >(null);
  const [showAlternativePicker, setShowAlternativePicker] = useState(
    () =>
      selectedLevel === "Bund" &&
      !recipients.some((recipient) => recipient.kind === "mdb") &&
      !recipients.some((recipient) => recipient.kind === "bundeskanzler") &&
      !(
        result &&
        "disambiguationNeeded" in result &&
        result.disambiguationNeeded &&
        result.campaignRestricted
      )
  );
  const [mdbLaterSelected, setMdbLaterSelected] = useState(false);
  const rathaus = useMemo(
    () => recipients.find((r): r is RathausRecipient => r.kind === "rathaus") ?? null,
    [recipients]
  );
  const landesregierung = useMemo(
    () =>
      recipients.find(
        (r): r is LandesregierungRecipient => r.kind === "landesregierung"
      ) ?? null,
    [recipients]
  );
  const governmentHead = useMemo(
    () =>
      landesregierung && !wizardData.campaign?.targetState && !landtagFirst
        ? getLandesregierungRecipient(landesregierung.bundeslandKey, "head")
        : null,
    [landesregierung, wizardData.campaign?.targetState, landtagFirst]
  );
  const headPreselected = Boolean(governmentHead && wizardData.campaign);
  const bundeskanzler = useMemo(
    () =>
      recipients.find(
        (r): r is BundeskanzlerRecipient => r.kind === "bundeskanzler"
      ) ?? null,
    [recipients]
  );
  const campaignFixedRecipient = useMemo(
    () =>
      recipients.find(
        (recipient): recipient is CampaignFixedRecipientRecipient =>
          recipient.kind === "campaign_fixed"
      ) ?? null,
    [recipients]
  );
  const landWahlkreisCount = useMemo(
    () => new Set(politicians.map((p) => p.wahlkreisId)).size,
    [politicians]
  );
  const isAmbiguousLand =
    selectedLevel === "Land" && showLandPersonPicker && landWahlkreisCount > 1;
  const isAmbiguousKommune =
    selectedLevel === "Kommune" &&
    rathaus?.ambiguous === true;
  const campaignSlug = wizardData.campaign?.slug;
  const bundAlternativeAllowed = allowsAlternativeRecipients(
    campaignSlug,
    recipients.filter((recipient) => recipient.kind === "mdb").length
  );
  const landAlternativeAllowed = allowsAlternativeRecipients(
    campaignSlug,
    optionalLandRecipients.length
  );
  const campaignRestricted = Boolean(
    result &&
      "disambiguationNeeded" in result &&
      result.disambiguationNeeded &&
      result.campaignRestricted
  );
  const campaignRestrictedNoLocalMatch = Boolean(
    result &&
      "disambiguationNeeded" in result &&
      result.disambiguationNeeded &&
      result.campaignRestrictedNoLocalMatch
  );
  const multipleConstituencies = Boolean(
    selectedLevel !== "Land" &&
      result &&
      "disambiguationNeeded" in result &&
      result.disambiguationNeeded &&
      result.multipleConstituencies
  );
  const campaignBackupRecipient =
    result && "disambiguationNeeded" in result && result.disambiguationNeeded
      ? result.campaignBackupRecipient ?? null
      : null;
  const campaignTargetCount =
    result && "disambiguationNeeded" in result && result.disambiguationNeeded
      ? result.campaignTargetCount ?? politicians.length
      : politicians.length;

  // Adoptiv-MdB (nur normaler Flow, nie bei Kampagnen)
  const adoptiveSuggestion =
    result && "disambiguationNeeded" in result && result.disambiguationNeeded && !campaignSlug
      ? result.adoptiveBundestag ?? null
      : null;

  const hasNoLocalMdb =
    selectedLevel === "Bund" && politicians.length === 0 && !bundeskanzler;

  const [selectedPoliticianId, setSelectedPoliticianId] = useState<number | null>(
    () =>
      bundeskanzler
        ? null
        : initialPoliticianId(politicians, {
            ambiguousLand: isAmbiguousLand,
            campaignRestricted,
            campaignRestrictedNoLocalMatch,
            multipleConstituencies,
          })
  );
  const [campaignSearch, setCampaignSearch] = useState("");
  const [campaignPartyFilters, setCampaignPartyFilters] = useState<string[]>([]);
  const [showMoreCampaignPoliticians, setShowMoreCampaignPoliticians] = useState(false);
  // Kommune: die einzige Rathaus-Karte ist vorausgewählt (ein Klick weniger)
  const [rathausSelected, setRathausSelected] = useState<boolean>(() => Boolean(rathaus));
  const landMinisters = useMemo(
    () => recipients.filter((r): r is LandesministerRecipient => r.kind === "landesminister"),
    [recipients]
  );
  const youthMinister = result && "disambiguationNeeded" in result && result.disambiguationNeeded
    ? result.levelRouting?.youthMinister
    : undefined;
  const [selectedRessort, setSelectedRessort] = useState<LandesministerRecipient["ressort"] | null>(
    () => youthMinister?.ressort ?? null
  );
  const landesminister = landMinisters.find((minister) => minister.ressort === selectedRessort);
  const [landesregierungSelected, setLandesregierungSelected] = useState<boolean>(
    () => Boolean(landesregierung) && !youthMinister && !landtagFirst
  );
  const [landAddressee, setLandAddressee] = useState<"institution" | "head">(
    () => (headPreselected ? "head" : "institution")
  );
  const [bundeskanzlerSelected, setBundeskanzlerSelected] = useState<boolean>(
    () => Boolean(bundeskanzler)
  );
  const [campaignFixedSelected, setCampaignFixedSelected] = useState<boolean>(
    () => Boolean(campaignFixedRecipient)
  );
  const [campaignBackupSelected, setCampaignBackupSelected] = useState<boolean>(
    () => Boolean(campaignBackupRecipient)
  );
  const [showBackupAlternatives, setShowBackupAlternatives] = useState(false);
  const hideBackupAlternatives = Boolean(campaignBackupRecipient) && !showBackupAlternatives;
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationComplete, setGenerationComplete] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [resendOpen, setResendOpen] = useState(false);
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent" | "error" | "limited">("idle");
  const [resendLimitMessage, setResendLimitMessage] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState(wizardData.email);
  const [letterText, setLetterText] = useState<string>(() => {
    if (result && "success" in result && result.success) return result.letterText;
    return "";
  });
  // Die bestätigte Auswahl + der serverseitig aufgelöste Empfänger nach dem
  // Pre-Check. Treibt den /api/generate-letter-Fetch und den Resend-Pfad.
  const [generatedSelection, setGeneratedSelection] = useState<RecipientSelection | null>(() => {
    if (result && "success" in result && result.success) {
      return { kind: "mdb", selectedPoliticianId: result.politician.id };
    }
    return null;
  });
  const [generatedRecipient, setGeneratedRecipient] = useState<Recipient | null>(() => {
    if (result && "success" in result && result.success) {
      return { ...result.politician, kind: "mdb" };
    }
    return null;
  });
  // letterReady gates the "Keine E-Mail erhalten?" section - true once the
  // async /api/generate-letter fetch resolves (or immediately if letterText
  // was already available from the synchronous success path).
  const [letterReady, setLetterReady] = useState<boolean>(() => {
    if (result && "success" in result && result.success) return true;
    return false;
  });
  const [generationFetchError, setGenerationFetchError] = useState<string | null>(null);
  const [generationMayHaveSucceeded, setGenerationMayHaveSucceeded] = useState(false);
  // Antwort von /api/generate-letter ging unterwegs verloren (kein HTTP-Status).
  // Die Mail ist dann so gut wie immer unterwegs, die Seite zeigt den Erfolgsfall.
  const [connectionLost, setConnectionLost] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  // "Fehler melden"-Frühwarnsystem: Kontext des letzten Generierungsfehlers
  // (HTTP-Status, Server-Detail, Client-Fehler) wird hier festgehalten und beim
  // Klick zusammen mit den Console-Logs an Thomas gemailt.
  const lastErrorRef = useRef<{
    httpStatus: number | null;
    serverMessage: string | null;
    errorId: string | null;
    detail?: unknown;
    clientError: string | null;
    clientErrorKind?: ClientErrorKind;
    elapsedMs?: number;
    wasHidden?: boolean;
  } | null>(null);
  // Verhindert gleichzeitige Requests an /api/generate-letter. Ohne diesen Guard
  // kann ein Re-render mit neuer wizardData-Referenz oder ein vorzeitiger Abort
  // einen zweiten Request starten, während der erste den Server schon erreicht hat
  // (after()-E-Mail wurde bereits eingereiht → Doppel-Send).
  const fetchInFlightRef = useRef(false);
  const [reportState, setReportState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [loadingDots, setLoadingDots] = useState(".");
  const [longWait, setLongWait] = useState(false);
  // "So geht es weiter" is collapsed by default - the same content lives in
  // the email, so we save vertical space and let the rating teaser breathe.
  const [stepsOpen, setStepsOpen] = useState(false);
  // Index into LETTER_GEN_PHASES - advances on a setTimeout chain while
  // isGenerating is true, resets when it ends. Drives the phased button copy
  // during the final letter-generation wait.
  const [genPhase, setGenPhase] = useState(0);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);
  const isYouth = isYouthWizard(wizardData);
  const youthDraft = showYouthDraft(wizardData, letterReady, letterText);
  const youthEventSentRef = useRef(false);
  const [letterSignalContext, setLetterSignalContext] = useState<string | null>(() =>
    result && "letterSignalContext" in result && typeof result.letterSignalContext === "string"
      ? result.letterSignalContext
      : null,
  );
  const [generationProof, setGenerationProof] = useState<string | null>(() =>
    result && "generationProof" in result && typeof result.generationProof === "string"
      ? result.generationProof
      : null,
  );

  useEffect(() => {
    if (!isGenerating) return;
    const timers = LETTER_GEN_PHASES.slice(1).map((phase, idx) =>
      setTimeout(() => setGenPhase(idx + 1), phase.at)
    );
    return () => timers.forEach(clearTimeout);
  }, [isGenerating]);

  // Console-Ringpuffer einmalig installieren, damit "Fehler melden" die letzten
  // Client-Logs an die Report-Mail anhängen kann.
  useEffect(() => {
    installClientLogBuffer();
  }, []);

  // After picking a politician the user lands mid-page (the submit button was
  // scrolled into view). When the success state renders, jump back to the top
  // so the "Brief ist fertig!" headline is the first thing they see.
  useEffect(() => {
    if (!generationComplete) return;
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, [generationComplete]);

  const webmail = resolveWebmail(wizardData.email);
  // iOS: message:// opens Apple Mail's inbox directly, no domain sniffing
  // needed. Android has no equivalent universal scheme, so we fall back to
  // the provider-specific webmail URL.
  const [isIOS] = useState(detectIOS);
  const mailAppHref = isIOS ? "message://" : webmail?.url ?? null;

  // Smooth-scroll the submit button into view after a card is picked, so users
  // on long lists don't have to hunt for the next step. Honor
  // prefers-reduced-motion (vestibular-disorder safety, WCAG 2.3.3).
  const handleCardSelect = useCallback((politicianId: number) => {
    setSelectedPoliticianId(politicianId);
    setCampaignBackupSelected(false);
    setMdbLaterSelected(false);
    setRathausSelected(false);
    setLandesregierungSelected(false);
    setSelectedRessort(null);
    setBundeskanzlerSelected(false);
    requestAnimationFrame(() => {
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const isMobile =
        typeof window !== "undefined" &&
        window.matchMedia?.("(max-width: 639px)").matches;
      if (isMobile) return;
      submitButtonRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "center",
      });
    });
  }, []);

  // Viele lokale MdLs (PLZ über mehrere Landtagswahlkreise): Chips + Suche
  // filtern die Karten direkt, Logik wie bei Kampagnen ohne lokalen Treffer.
  const landPersonFilterActive =
    selectedLevel === "Land" &&
    showLandPersonPicker &&
    !campaignRestricted &&
    politicians.length >= 7;

  const displayedPoliticians = useMemo(() => {
    if (campaignRestrictedNoLocalMatch) {
      return filterCampaignRecipients(
        politicians,
        campaignSearch,
        campaignPartyFilters
      );
    }
    if (landPersonFilterActive) {
      return filterCampaignRecipients(
        politicians,
        campaignSearch,
        campaignPartyFilters
      );
    }
    if (campaignRestricted) {
      return visibleLocalCampaignRecipients(
        politicians,
        selectedPoliticianId,
        showMoreCampaignPoliticians
      );
    }
    return politicians;
  }, [
    campaignRestricted,
    campaignRestrictedNoLocalMatch,
    campaignPartyFilters,
    campaignSearch,
    landPersonFilterActive,
    politicians,
    selectedPoliticianId,
    showMoreCampaignPoliticians,
  ]);

  const campaignPartyOptions = useMemo(
    () =>
      [...new Set(politicians.map((politician) => politician.party))].sort(
        new Intl.Collator("de-DE").compare
      ),
    [politicians]
  );

  const toggleCampaignParty = useCallback((party: string) => {
    setCampaignPartyFilters((current) =>
      current.includes(party)
        ? current.filter((value) => value !== party)
        : [...current, party]
    );
    setSelectedPoliticianId(null);
  }, []);

  // Direktmandate first, then list/Nachrücker (stable within each group)
  const sortedPoliticians = useMemo(() => {
    return [...displayedPoliticians].sort(
      (a, b) => Number(b.isDirect) - Number(a.isDirect)
    );
  }, [displayedPoliticians]);

  const selectedPolitician = useMemo(
    () =>
      politicians.find((p) => p.id === selectedPoliticianId) ??
      (alternativePolitician?.id === selectedPoliticianId
        ? alternativePolitician
        : null),
    [alternativePolitician, politicians, selectedPoliticianId]
  );

  const handleAlternativeSelect = useCallback(
    (politician: RecipientSearchCard) => {
      const recipient = {
        ...politician,
        kind: politician.level === "Land" ? "mdl" : "mdb",
      } as MdbRecipient | MdlRecipient;
      setAlternativePolitician(recipient);
      handleCardSelect(recipient.id);
    },
    [handleCardSelect]
  );

  const handleAdoptiveSelect = useCallback(
    (politician: Politician) => {
      setAlternativePolitician({ ...politician, kind: "mdb" } as MdbRecipient);
      handleCardSelect(politician.id);
    },
    [handleCardSelect]
  );

  // Diskriminierte Auswahl für die Server-Seite: rathaus trägt bewusst keine
  // ID (LOCK-5), Abgeordnete gehen mit kind + Abgeordnetenwatch-ID raus.
  const currentSelection = useMemo<RecipientSelection | null>(() => {
    // Schulmodus: feste Auswahl vom Server; der Server leitet sie bei der Prüfung ohnehin selbst ab.
    if (selectedExtraLand) return selectedExtraLand.selection;
    if (campaignLandRecipient) return campaignLandRecipient.selection;
    if (schoolRecipient) return schoolRecipient.selection;
    if (campaignFixedRecipient && campaignFixedSelected) return { kind: "campaign_fixed" };
    if (campaignBackupRecipient && campaignBackupSelected) return { kind: "campaign_fixed" };
    if (landesminister) {
      return { kind: "landesminister", ressort: landesminister.ressort };
    }
    if (bundeskanzler && bundeskanzlerSelected) return { kind: "bundeskanzler" };
    if (landesregierung && landesregierungSelected) {
      return landAddressee === "head" && governmentHead
        ? { kind: "landesregierung", addressee: "head" }
        : { kind: "landesregierung" };
    }
    if (rathaus && rathausSelected) return { kind: "rathaus" };
    if (mdbLaterSelected) return { kind: "mdb_later" };
    if (selectedPolitician) {
      return { kind: selectedPolitician.kind, selectedPoliticianId: selectedPolitician.id };
    }
    return null;
  }, [bundeskanzler, bundeskanzlerSelected, campaignBackupRecipient, campaignBackupSelected, campaignFixedRecipient, campaignFixedSelected, campaignLandRecipient, governmentHead, landAddressee, landesminister, landesregierung, landesregierungSelected, mdbLaterSelected, rathaus, rathausSelected, schoolRecipient, selectedExtraLand, selectedPolitician]);

  // Group the disambiguation cards by Wahlkreis. sortedPoliticians is already
  // Direkt-first, so insertion order puts the group holding the pre-selected
  // Direktmandat at the top. Each card carries a precomputed flat index matching
  // its DOM order (groups render in order), so the existing arrow-key radio
  // navigation in handleCardKeyDown keeps working across groups. The index is
  // assigned here in the memo rather than via a render-time counter, so the JSX
  // below stays a plain map (no IIFE that reads refs during render).
  const wahlkreisGroups = useMemo(() => {
    const groups: {
      wahlkreisId: number;
      wahlkreisName: string;
      politicians: (MdbRecipient | MdlRecipient)[];
    }[] = [];
    const indexById = new Map<number, number>();
    for (const p of sortedPoliticians) {
      if (campaignRestrictedNoLocalMatch) {
        if (groups.length === 0) {
          groups.push({
            wahlkreisId: -1,
            wahlkreisName: "Kampagnenauswahl",
            politicians: [],
          });
        }
        groups[0].politicians.push(p);
        continue;
      }
      let gi = indexById.get(p.wahlkreisId);
      if (gi === undefined) {
        gi = groups.length;
        indexById.set(p.wahlkreisId, gi);
        groups.push({
          wahlkreisId: p.wahlkreisId,
          wahlkreisName: p.wahlkreisName,
          politicians: [],
        });
      }
      groups[gi].politicians.push(p);
    }
    let flatIndex = 0;
    return groups.map((group) => ({
      wahlkreisId: group.wahlkreisId,
      wahlkreisName: group.wahlkreisName,
      cards: group.politicians.map((politician) => ({
        politician,
        flatIndex: flatIndex++,
      })),
    }));
  }, [campaignRestrictedNoLocalMatch, sortedPoliticians]);

  const handleSelectPolitician = useCallback(
    async () => {
      if (currentSelection === null) return;

      // Reset phase so a second attempt starts at "Wahlkreis prüfen..." again,
      // not at whatever phase the last attempt ended on.
      setGenPhase(0);
      setIsGenerating(true);
      setGenerationError(null);

      // Minimum spinner duration - starts in parallel with the pre-check so the
      // button shows phased progress for the full LETTER_GEN_MIN_DISPLAY_MS
      // window before navigating. This is the user's final click; padding it
      // here is the main perceived-wait reduction tool.
      const minDisplayTimer = new Promise<void>((resolve) =>
        setTimeout(resolve, LETTER_GEN_MIN_DISPLAY_MS)
      );

      try {
        // NOTE: we deliberately never pass recipient objects here - the server
        // re-derives everything from PLZ to prevent tampering. Only the
        // discriminated selection (kind + optional numeric ID) is user input.
        const selectResult = await selectPoliticianAction(
          wizardData,
          currentSelection,
          routingToken ?? undefined,
        );

        if ("letterSignalContext" in selectResult && typeof selectResult.letterSignalContext === "string") {
          setLetterSignalContext(selectResult.letterSignalContext);
        }
        if ("generationProof" in selectResult && typeof selectResult.generationProof === "string") {
          setGenerationProof(selectResult.generationProof);
        }

        if ("error" in selectResult) {
          onFunnel?.({ event: "wizard_ergebnis", ergebnis: "fehler_pruefung" });
          setGenerationError(selectResult.message);
          setIsGenerating(false);
          return;
        }

        if ("preCheckOk" in selectResult && selectResult.preCheckOk) {
          onFunnel?.({ event: "wizard_erzeugen" });
          await minDisplayTimer;
          setGenerationComplete(true);
          setGeneratedSelection(currentSelection);
          setGeneratedRecipient(selectResult.recipient);
          // letterText arrives async via /api/generate-letter (see useEffect below)
        }
      } catch {
        onFunnel?.({ event: "wizard_ergebnis", ergebnis: "fehler_pruefung" });
        setGenerationError(wizardCopy.success.genericError);
      } finally {
        setIsGenerating(false);
      }
    },
    [currentSelection, wizardData, routingToken, wizardCopy.success.genericError, onFunnel]
  );

  // Klassenlink: Der Server hat den Empfänger gewählt, es gibt nichts zu bestätigen.
  // Nach "Weiter" im Ton-Schritt startet die Erstellung direkt (Auswahl, dann Generierung).
  const schoolAutoStartedRef = useRef(false);
  const schoolReadyToStart = Boolean(
    schoolRecipient && result && "disambiguationNeeded" in result && result.disambiguationNeeded
  );
  useEffect(() => {
    if (!schoolReadyToStart || currentSelection === null || schoolAutoStartedRef.current) return;
    schoolAutoStartedRef.current = true;
    void handleSelectPolitician();
  }, [schoolReadyToStart, currentSelection, handleSelectPolitician]);

  // Animate ". .. ..." while letter is still being generated.
  useEffect(() => {
    if (letterReady || connectionLost) return;
    const interval = setInterval(() => {
      setLoadingDots((d) => (d.length >= 3 ? "." : d + "."));
    }, 500);
    return () => clearInterval(interval);
  }, [letterReady, connectionLost]);

  // The timer starts with the generation request, not while the user still picks a recipient.
  useEffect(() => {
    if (!generationComplete || letterReady || connectionLost || generationFetchError) return;
    const timeout = setTimeout(() => setLongWait(true), LONG_WAIT_HINT_MS);
    return () => clearTimeout(timeout);
  }, [generationComplete, letterReady, connectionLost, generationFetchError]);

  // Fetch the generated letter from the server once pre-checks pass.
  // Ein manueller Retry bleibt nach einem eindeutig fehlgeschlagenen Server-Request möglich.
  // Bei einem Client-/Netzwerkfehler kann der Server die E-Mail bereits
  // eingereiht haben; dann bieten wir keinen zweiten Versand an.
  //
  // fetchInFlightRef verhindert, dass ein laufender Request durch einen
  // Re-render (z.B. neue wizardData-Referenz) abgebrochen und sofort neu
  // gestartet wird — der Server hat after() bereits eingereiht, eine zweite
  // Anfrage würde eine zweite Mail auslösen. wizardData ist bewusst nicht in
  // den Deps: es ändert sich nach generationComplete nicht mehr, und als
  // Closure-Variable ist der Wert zum Zeitpunkt des Fires korrekt.
  useEffect(() => {
    if (!generationComplete || letterReady || generatedSelection === null) return;
    if (fetchInFlightRef.current) return;
    fetchInFlightRef.current = true;

    const controller = new AbortController();
    const startedAt = Date.now();
    let wasHidden = document.visibilityState === "hidden";
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") wasHidden = true;
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    fetch("/api/generate-letter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wizardData,
          selection: generatedSelection,
          ...(letterSignalContext ? { letterSignalContext } : {}),
        ...(routingToken ? { routingToken } : {}),
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          // Body lesen, bevor wir werfen - hier steckt die echte Server-Meldung
          // + errorId + detail, die wir für die "Fehler melden"-Mail brauchen.
          let serverMessage: string | null = null;
          let errorId: string | null = null;
          let detail: unknown;
          try {
            const errBody = (await res.json()) as {
              error?: string;
              errorId?: string;
              detail?: unknown;
              retrySafe?: boolean;
            };
            serverMessage = errBody?.error ?? null;
            errorId = errBody?.errorId ?? null;
            detail = errBody?.detail;
            const retryIsSafe = res.status < 500 || errBody?.retrySafe === true;
            setGenerationMayHaveSucceeded(!pdfDelivery && !retryIsSafe);
          } catch {
            // Body nicht lesbar (z.B. HTML-Errorpage) - Status reicht.
            // 504 = Vercel hat die Funktion bei maxDuration gestoppt; die Brief-Mail geht erst
            // in after() nach der Antwort raus, also wurde nichts verschickt und Retry ist sicher.
            setGenerationMayHaveSucceeded(!pdfDelivery && res.status >= 500 && res.status !== 504);
          }
          lastErrorRef.current = {
            httpStatus: res.status,
            serverMessage,
            errorId,
            detail,
            clientError: null,
            elapsedMs: Date.now() - startedAt,
            wasHidden,
          };
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<{
          letterText?: string;
          letterNumber?: number;
          letterId?: string;
          letterSignalContext?: string;
          generationProof?: string;
        }>;
      })
      .then((data) => {
        if (data.letterSignalContext) setLetterSignalContext(data.letterSignalContext);
        if (data.generationProof) setGenerationProof(data.generationProof);
        if (data.letterText) {
          setLetterText(data.letterText);
          setLetterReady(true);
          onFunnel?.({ event: "wizard_ergebnis", ergebnis: "ok" });
          // Nur ein Zeitstempel, nie Inhalt: Basis für den Wiederholer-Hinweis im Wizard.
          if (
            shouldRecordRepeatLetterMarker({
              isYouth: isYouthWizard(wizardData),
              hasCampaign: Boolean(wizardData.campaign),
              isPdfDelivery: pdfDelivery,
            })
          ) {
            setMarker(browserStorage("local"), Date.now());
          }
          const youthEvent = youthBriefEvent(wizardData);
          if (youthEvent && !youthEventSentRef.current) {
            youthEventSentRef.current = true;
            track("jung_brief", youthEvent);
          }
        } else {
          throw new Error("No letterText");
        }
      })
      .finally(() => {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      })
      .catch((err: Error) => {
        // Ref freigeben, damit ein Retry nach einem eindeutig fehlgeschlagenen
        // Server-Request einen neuen Request starten darf.
        fetchInFlightRef.current = false;
        if (err.name === "AbortError") return;
        // Client-/Netzwerkfehler (kein HTTP-Status erfasst) festhalten.
        if (!err.message.startsWith("HTTP ")) {
          const clientErrorKind = classifyClientError(err);
          const elapsedMs = Date.now() - startedAt;
          lastErrorRef.current = {
            httpStatus: null,
            serverMessage: null,
            errorId: null,
            detail: undefined,
            clientError: err.message,
            clientErrorKind,
            elapsedMs,
            wasHidden,
          };
          // Meist hat iOS den Fetch im Hintergrund gekappt, der Server läuft
          // weiter und verschickt die Mail. Kein Fehler, nur keine Bestätigung.
          // Ein schneller Netzfehler bei sichtbarer Seite (offline, Adblocker)
          // hat den Server dagegen wohl nie erreicht und bleibt ein Fehler.
          const isNetworkError =
            clientErrorKind === "load_failed" ||
            clientErrorKind === "failed_to_fetch" ||
            clientErrorKind === "network_error";
          if (!pdfDelivery && isNetworkError && (wasHidden || elapsedMs >= 3000)) {
            onFunnel?.({ event: "wizard_ergebnis", ergebnis: "unbestaetigt" });
            setConnectionLost(true);
            return;
          }
          setGenerationMayHaveSucceeded(!pdfDelivery);
        }
        onFunnel?.({ event: "wizard_ergebnis", ergebnis: "fehler_erzeugung" });
        // Ohne Mail gibt es keinen zweiten Weg zum Brief: Text bleibt, neuer Versuch per Klick.
        setGenerationFetchError(
          pdfDelivery
            ? wizardCopy.success.fetchErrorPdf
            : wizardCopy.success.fetchErrorMail
        );
      });

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generationComplete, letterReady, retryCount, generatedSelection, letterSignalContext]);

  // Ein-Klick-Fehlerreport: übergibt den Fehlerstatus; die Server-Action verwirft
  // Freitext und versendet ausschließlich erlaubte technische Metadaten.
  const handleReportError = useCallback(async () => {
    setReportState("sending");
    const e = lastErrorRef.current;
    const result = await reportErrorAction({
      httpStatus: e?.httpStatus ?? null,
      serverMessage: e?.serverMessage ?? null,
      errorId: e?.errorId ?? null,
      detail: e?.detail,
      clientError: e?.clientError ?? null,
      consoleLogs: getClientLogs(),
      context: {
        plz: wizardData.plz ?? null,
        email: wizardData.email || null,
        politicianId:
          generatedSelection &&
          (generatedSelection.kind === "mdb" || generatedSelection.kind === "mdl")
            ? generatedSelection.selectedPoliticianId
            : null,
        retryCount,
      },
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      pageUrl: typeof window !== "undefined" ? window.location.href : null,
      clientErrorKind: e?.clientErrorKind,
      elapsedMs: e?.elapsedMs,
      wasHidden: e?.wasHidden,
      campaignSlug: wizardData.campaign?.slug,
      letterLength: wizardData.letterLength,
    }).catch(() => ({ success: false }));
    setReportState(result.success ? "sent" : "failed");
  }, [wizardData, generatedSelection, retryCount]);

  const handleGenerationRetry = useCallback(() => {
    setGenerationFetchError(null);
    setGenerationMayHaveSucceeded(false);
    setReportState("idle");
    setRetryCount((count) => count + 1);
  }, []);

  // Keyboard navigation for politician cards
  const handleCardKeyDown = (
    e: React.KeyboardEvent,
    index: number,
    politicianId: number
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCardSelect(politicianId);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const cards = document.querySelectorAll<HTMLElement>('[role="radio"]');
      const nextIndex =
        e.key === "ArrowDown"
          ? (index + 1) % cards.length
          : (index - 1 + cards.length) % cards.length;
      cards[nextIndex]?.focus();
    }
  };

  const handleResend = useCallback(async () => {
    if (resendState === "sending" || resendState === "sent" || resendState === "limited") return;
    if (!letterText || generatedSelection === null) return;
    setResendState("sending");
    try {
      const res = await resendLetterAction({ ...wizardData, email: resendEmail }, generatedSelection, letterText, generationProof ?? undefined);
      if ("success" in res) {
        setResendState("sent");
      } else if (res.error === "rate_limited") {
        setResendLimitMessage(res.message);
        setResendState("limited");
      } else {
        setResendState("error");
      }
    } catch {
      setResendState("error");
    }
  }, [resendState, letterText, generatedSelection, wizardData, resendEmail, generationProof]);

  const founderFeedbackUrl = wizardData.email
    ? `${FOUNDER_FEEDBACK_URL}?email=${encodeURIComponent(wizardData.email)}`
    : FOUNDER_FEEDBACK_URL;
  const effectiveLevel: RecipientLevel =
    selectedLevel ??
    generatedRecipient?.level ??
    (result && "success" in result && result.success ? result.politicalLevel : "Bund");
  const handwrittenImpactCopy = effectiveLevel === "Bund"
    ? wizardCopy.success.impactBund
    : effectiveLevel === "Land"
      ? wizardCopy.success.impactLand
      : effectiveLevel === "Fixed"
        ? wizardCopy.success.impactFixed
        : wizardCopy.success.impactKommune;
  const addressInstruction = effectiveLevel === "Kommune"
    ? wizardCopy.success.addressKommune
    : isYouth
      ? wizardCopy.success.addressYouth
      : wizardCopy.success.addressAdult;
  const isSchreibMerzCampaign = wizardData.campaign?.slug === "schreib-merz";
  if (!result) return null;

  // Sub-state C: Level data missing (D-07)
  if ("error" in result && result.error === "level_data_missing") {
    return (
      <div>
        <h1 className="font-typewriter text-[28px] font-semibold leading-[1.2] text-waldgruen-dark">
          {wizardCopy.success.levelDataMissing}
        </h1>
        <p className="font-body text-base text-warmgrau leading-relaxed mt-6">
          {result.message}
        </p>
        {"fallbackUrl" in result && (
          <a
            href={result.fallbackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-4 text-waldgruen underline hover:text-waldgruen-dark font-body text-base"
          >
            {result.fallbackUrl}
          </a>
        )}
      </div>
    );
  }

  // Sub-state A: Processing / Success (single Wahlkreis or after disambiguation)
  if (
    ("success" in result && result.success) ||
    generationComplete
  ) {
    return (
      <div className="grid gap-x-8 gap-y-7 md:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.95fr)] lg:grid-cols-[minmax(0,1.08fr)_minmax(20rem,0.92fr)] lg:gap-x-12">
        <section className="min-w-0 md:col-start-1 md:row-start-1">
        {/* Header: envelope + headline side by side */}
        <div className="mb-3 flex items-center gap-3">
          <svg width="44" height="44" viewBox="0 0 48 48" fill="none" className="text-waldgruen flex-shrink-0" aria-hidden="true">
            <rect x="4" y="10" width="40" height="28" rx="3" stroke="currentColor" strokeWidth="2.5" fill="none" />
            <path d="M4 13 L24 28 L44 13" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
          </svg>
          <h1 className="font-typewriter text-[28px] font-semibold leading-[1.2] text-waldgruen-dark m-0">
            {isYouth ? youthCopy.success.headline : uiCopy.status.letterReady}
          </h1>
        </div>
        <p className="font-body text-base text-warmgrau leading-relaxed mt-3">
          {youthDraft ? (
            pdfDelivery ? (
              <>{youthCopy.success.pdfSubtitle}</>
            ) : (
              <>{copySubtitleBefore}<strong>{maskEmail(wizardData.email, wizardCopy.success.emailFallback)}</strong>{copySubtitleAfter}</>
            )
          ) : letterReady || connectionLost ? (
            <>{readySubtitleBefore}<strong>{maskEmail(wizardData.email, wizardCopy.success.emailFallback)}</strong>{readySubtitleAfter}</>
          ) : (
            <>
              {isYouth ? (
                <>{youthCopy.success.loadingLead}<span className="whitespace-nowrap">{youthCopy.success.loadingLast}<LoadingDots value={loadingDots} /></span></>
              ) : (
                <>{wizardCopy.success.loadingLead}<span className="whitespace-nowrap">{wizardCopy.success.loadingLast}<LoadingDots value={loadingDots} /></span></>
              )}
              {!generationFetchError && (
                <span className="block mt-1 text-sm">
                  {longWait
                    ? isYouth
                      ? youthCopy.success.waitLong
                      : wizardCopy.success.waitLong
                    : isYouth
                      ? youthCopy.success.waitShort
                      : wizardCopy.success.waitShort}
                </span>
              )}
            </>
          )}
        </p>

        {schoolRecipient && (
          <div className="mt-5 rounded-lg border-2 border-waldgruen bg-waldgruen/10 p-4">
            <p className="font-body text-base font-semibold text-warmgrau">
              {youthCopy.success.recipientLead.replace("{name}", () => describeSchoolRecipient(schoolRecipient.recipient).name)}
            </p>
            <p className="mt-3 font-body text-sm font-semibold text-waldgruen-dark">{youthCopy.success.whyHeading}</p>
            <p className="mt-0.5 font-body text-sm leading-relaxed text-warmgrau/80">{schoolRecipient.reason}</p>
          </div>
        )}

        {/* Recognized providers get a direct inbox link on every device;
            unknown domains keep the neutral manual instruction. */}
        <div className={letterReady || connectionLost ? "block" : "hidden"}>
          {connectionLost && (
            <div
              role="status"
              className="mt-5 bg-waldgruen/10 border-l-4 border-waldgruen p-4 rounded-r-lg font-body text-sm text-waldgruen/80"
            >
              <p>
                {wizardCopy.success.connectionLost}
              </p>
              <p className="mt-2">
                {wizardCopy.success.connectionLostLead}{" "}
                <a href={`mailto:${FOUNDER_EMAIL}`} className="underline">{FOUNDER_EMAIL}</a>.
              </p>
            </div>
          )}
          {!youthDraft && (
          <div className="mt-5">
            {mailAppHref ? (
              <a
                href={mailAppHref}
                target={isIOS ? undefined : "_blank"}
                rel={isIOS ? undefined : "noopener noreferrer"}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-waldgruen px-4 py-3 font-body text-sm font-semibold text-creme transition-[background-color,transform] duration-200 hover:bg-waldgruen-dark active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen"
              >
                {wizardCopy.success.mailAppButton} <span aria-hidden="true">→</span>
              </a>
            ) : (
              <p className="rounded-lg border border-waldgruen/20 bg-waldgruen/5 px-4 py-3 text-center font-body text-sm leading-relaxed text-waldgruen-dark">
                {wizardCopy.success.inboxHint}
              </p>
            )}
          </div>
          )}
          {/* Jugendmodus: Entwurf vor der Link-Zeile, damit deren Panels direkt darunter aufgehen. */}
          {youthDraft && (
            <YouthLetterDraft
              key={letterText}
              letterText={letterText}
              recipient={generatedRecipient}
              pdfDelivery={pdfDelivery}
              classToken={wizardData.classToken}
            />
          )}
          <div className="mt-3 flex items-center justify-center divide-x divide-warmgrau/20">
            {/* Erneut senden braucht den Brieftext, den es nur mit letterReady gibt. */}
            {letterReady && !pdfDelivery && (
              <button
                type="button"
                onClick={() => {
                  setResendOpen((open) => !open);
                  setStepsOpen(false);
                }}
                aria-expanded={resendOpen}
                className="cursor-pointer px-3 font-body text-sm text-warmgrau/55 underline underline-offset-2 transition-colors hover:text-warmgrau/75"
              >
                {wizardCopy.success.resendToggle}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setStepsOpen((open) => !open);
                setResendOpen(false);
              }}
              aria-expanded={stepsOpen}
              className="inline-flex cursor-pointer items-center gap-1.5 px-3 font-body text-sm text-warmgrau/55 transition-colors hover:text-warmgrau/75"
            >
              <span className="underline underline-offset-2">{wizardCopy.success.stepsToggle}</span>
              <span
                aria-hidden="true"
                className={`text-[9px] transition-transform duration-300 ${stepsOpen ? "rotate-180" : ""}`}
              >
                ▾
              </span>
            </button>
          </div>
        </div>
        {resendOpen && letterReady && (
          <div className="mt-3 p-4 bg-warmgrau/5 rounded-lg space-y-3">
              <p className="font-body text-sm text-warmgrau leading-relaxed">
                {wizardCopy.success.resendHint}
              </p>
              {resendState !== "sent" && resendState !== "limited" && (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <div className="min-w-0">
                    <label htmlFor="resend-email" className="font-body text-xs text-warmgrau/60 mb-1 block">
                      {wizardCopy.success.resendEmailLabel}
                    </label>
                    <input
                      id="resend-email"
                      type="email"
                      value={resendEmail}
                      onChange={(e) => { setResendEmail(e.target.value); setResendState("idle"); }}
                      className="w-full font-body text-sm text-warmgrau bg-surface border border-warmgrau/25 rounded-lg px-3 py-2 focus:outline-none focus:border-waldgruen transition-colors"
                      disabled={resendState === "sending"}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendState === "sending" || !resendEmail.trim()}
                    className={[
                      "w-full justify-self-start whitespace-nowrap font-body text-sm font-semibold text-waldgruen border border-waldgruen/30 px-4 py-2 rounded-lg transition-colors sm:w-auto sm:justify-self-auto",
                      resendState === "sending" || !resendEmail.trim() ? "opacity-60 cursor-not-allowed" : "hover:bg-waldgruen/8 cursor-pointer",
                    ].join(" ")}
                  >
                    {resendState === "sending" ? (
                      <span className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                        {uiCopy.status.sending}
                      </span>
                    ) : (
                      uiCopy.status.resend
                    )}
                  </button>
                </div>
              )}
              <div>
                {resendState === "sent" ? (
                  <p className="font-body text-sm text-waldgruen font-semibold flex items-center gap-1.5">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
                    {uiCopy.status.resendSent}
                  </p>
                ) : resendState === "limited" ? (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-2.5 rounded-lg bg-waldgruen/5 border border-waldgruen/20 p-3">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-waldgruen flex-shrink-0 mt-0.5">
                      <circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>
                    </svg>
                    <div className="space-y-1.5">
                      <p className="font-body text-sm font-semibold text-waldgruen-dark">{wizardCopy.success.resendLimitedTitle}</p>
                      <p className="font-body text-sm text-warmgrau leading-relaxed">
                        {resendLimitMessage ?? wizardCopy.success.resendLimitedFallback}
                      </p>
                      <a
                        href={founderFeedbackUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block font-body text-sm font-semibold text-waldgruen underline underline-offset-2 hover:text-waldgruen-dark"
                      >
                        {wizardCopy.success.resendHelp}
                      </a>
                    </div>
                  </div>
                ) : resendState === "error" ? (
                  <div className="space-y-2">
                    <p className="font-body text-sm text-airmail-rot">
                      {wizardCopy.success.resendFailed}
                    </p>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="font-body text-sm text-waldgruen font-semibold underline underline-offset-2 hover:text-waldgruen-dark transition-colors cursor-pointer"
                      >
                        {wizardCopy.success.reload}
                      </button>
                      <button
                        type="button"
                        onClick={handleResend}
                        className="font-body text-sm text-warmgrau/70 underline underline-offset-2 hover:text-warmgrau transition-colors cursor-pointer"
                      >
                        {uiCopy.status.retry}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}

        {/* Generation error banner - shown if /api/generate-letter fails.
            The report sends only server-sanitized technical metadata. */}
        {generationFetchError && (
          reportState === "sent" ? (
            <div
              role="status"
              className="mt-6 bg-waldgruen/10 border-l-4 border-waldgruen p-4 rounded-r-lg font-body text-sm"
            >
              <p className="flex items-center gap-2 font-semibold text-waldgruen mb-1">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
                {wizardCopy.success.reportThanks}
              </p>
              <p className="text-waldgruen/80">
                {generationMayHaveSucceeded
                  ? wizardCopy.success.reportThanksMail
                  : wizardCopy.success.reportThanksError}
              </p>
            </div>
          ) : (
            <div
              role="alert"
              className="mt-6 bg-airmail-rot/10 border-l-4 border-airmail-rot p-4 rounded-r-lg font-body text-sm"
            >
              <p className="font-semibold text-airmail-rot mb-1">
                {generationMayHaveSucceeded
                  ? wizardCopy.success.reportHeadingLost
                  : wizardCopy.success.reportHeadingFailed}
              </p>
              <p className="text-airmail-rot/80 mb-3">
                {generationMayHaveSucceeded
                  ? wizardCopy.success.reportExplainLost
                  : generationFetchError}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleReportError}
                  disabled={reportState === "sending"}
                  className={[
                    "inline-flex items-center gap-2 font-body text-sm font-semibold text-creme bg-airmail-rot px-4 py-2 rounded-lg transition-colors",
                    reportState === "sending"
                      ? "opacity-60 cursor-not-allowed"
                      : "hover:bg-airmail-rot/90 cursor-pointer",
                  ].join(" ")}
                >
                  {reportState === "sending" ? (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                      {wizardCopy.success.reportSending}
                    </>
                  ) : (
                    uiCopy.status.reportError
                  )}
                </button>
                {!generationMayHaveSucceeded && (
                  <button
                    type="button"
                    onClick={handleGenerationRetry}
                    className="font-semibold text-airmail-rot underline underline-offset-2 hover:text-airmail-rot/80 transition-colors cursor-pointer"
                  >
                    {uiCopy.status.retry}
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-airmail-rot/70">
                {reportState === "failed" ? (
                  <>
                    {wizardCopy.success.reportFailedLead}{" "}
                    <a href={`mailto:${FOUNDER_EMAIL}`} className="underline">{FOUNDER_EMAIL}</a>.
                  </>
                ) : (
                  wizardCopy.success.reportHint
                )}
              </p>
            </div>
          )
        )}

        {/* The trigger lives beside the resend action to keep the default
            success state compact. Details expand in place only on demand. */}
        <div className={stepsOpen ? "mt-3" : undefined}>
          <div
            className={`grid transition-all duration-300 ease-out ${
              stepsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className={`overflow-hidden ${stepsOpen ? "rounded-lg bg-warmgrau/5 p-4" : ""}`}>
              {letterReady && (
                <div className="mb-4 border-l-2 border-waldgruen/35 pl-4">
                  <p className="font-body text-sm font-semibold text-waldgruen-dark">
                    {wizardCopy.success.reviewTitle}
                  </p>
                  <p className="mt-1 font-body text-sm leading-relaxed text-warmgrau/75">
                    {wizardCopy.success.reviewBody.replace("{draft}", isYouth ? wizardCopy.success.draftYouth : wizardCopy.success.draftMail)}
                  </p>
                </div>
              )}
              <ol className="space-y-3 pt-1">
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-waldgruen/15 text-waldgruen font-body text-xs font-bold flex items-center justify-center mt-0.5">1</span>
                  <p className="font-body text-sm text-warmgrau leading-relaxed">
                    <strong>{wizardCopy.success.stepWriteTitle}</strong> {isYouth ? wizardCopy.success.stepWriteYouth : wizardCopy.success.stepWriteAdult} {handwrittenImpactCopy}
                  </p>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-waldgruen/15 text-waldgruen font-body text-xs font-bold flex items-center justify-center mt-0.5">2</span>
                  <p className="font-body text-sm text-warmgrau leading-relaxed">
                    <strong>{wizardCopy.success.stepAddressTitle}</strong> {addressInstruction}
                  </p>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-waldgruen/15 text-waldgruen font-body text-xs font-bold flex items-center justify-center mt-0.5">3</span>
                  <p className="font-body text-sm text-warmgrau leading-relaxed">
                    <strong>{wizardCopy.success.stepShareTitle}</strong> {wizardCopy.success.stepShareBody}
                  </p>
                </li>
              </ol>
            </div>
          </div>
        </div>
        </section>

        <aside className="min-w-0 border-t border-warmgrau/15 pt-6 md:-mt-1 md:col-start-2 md:row-span-2 md:row-start-1 md:border-l md:border-t-0 md:pl-8 md:pt-12">
          {isSchreibMerzCampaign && (
            <figure className="mb-7 overflow-hidden rounded-xl border border-waldgruen/15 bg-creme/70 shadow-[0_18px_50px_-38px_rgba(24,70,51,0.75)]">
              <div className="relative aspect-[4/5] overflow-hidden bg-warmgrau/10">
                <Image
                  src="/images/schreib-merz-success.webp"
                  alt="KI-generierte Illustration: Friedrich Merz hält einen beispielhaft beschriebenen Brief in die Kamera"
                  fill
                  sizes="(max-width: 767px) 100vw, 34vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="border-t border-waldgruen/10 px-4 py-3 font-body text-xs leading-relaxed text-warmgrau/65">
                <span className="font-semibold text-waldgruen-dark">KI-generierte Illustration.</span>{" "}
                Beispielhafte Darstellung eines Briefs.
              </figcaption>
            </figure>
          )}
          {letterSignalContext && !isYouth && (
            <LetterSignalCard
              contextToken={letterSignalContext}
              generationProof={generationProof}
              email={wizardData.email}
              {...(wizardData.campaign
                ? {
                    hasPersonalNote: Boolean(wizardData.personalNote?.trim()),
                    campaignTextEdited: !wizardData.campaign.textUnchanged,
                  }
                : {})}
            />
          )}
        </aside>

        {!isYouth && (
        <DonationCard
          titleId="success-support-title"
          title={SUPPORT_CONTENT.headline}
          body={SUPPORT_EMAIL_COPY.de.body}
          className="md:col-start-1 md:row-start-2"
        />
        )}
      </div>
    );
  }

  // Sub-state B: Disambiguation
  if ("disambiguationNeeded" in result && result.disambiguationNeeded) {
    const selectedPoliticianParty = selectedPolitician
      ? formatPartyShort(selectedPolitician.party).replace(/^Die Linke$/, "die Linke")
      : "";
    if (schoolRecipient) {
      return (
        <div className="mx-auto max-w-xl">
          <h1 className="font-typewriter text-[28px] font-semibold leading-[1.2] text-waldgruen-dark">
            {generationError ? wizardCopy.success.generatingFailedTitle : wizardCopy.success.generatingTitle}
          </h1>
          {generationError ? (
            <>
              <div
                role="alert"
                className="bg-airmail-rot/10 border-l-4 border-airmail-rot text-airmail-rot p-4 rounded-r-lg text-sm font-body mt-4"
              >
                {generationError}
              </div>
              <button
                type="button"
                onClick={() => void handleSelectPolitician()}
                disabled={isGenerating}
                className="mt-5 w-full cursor-pointer rounded-xl bg-waldgruen px-8 py-4 font-body text-base font-semibold text-creme transition-colors hover:bg-waldgruen-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {wizardCopy.success.generatingRetry}
              </button>
            </>
          ) : (
            <div role="status" className="mt-4 flex items-center gap-3 font-body text-base text-warmgrau">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-spin text-waldgruen"
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
              <span key={genPhase} className="animate-feedback-in">
                {uiCopy.status[LETTER_GEN_PHASES[genPhase].key]}
              </span>
            </div>
          )}
        </div>
      );
    }
    const campaignLandView = campaignLandRecipient
      ? describeSchoolRecipient(campaignLandRecipient.recipient)
      : null;
    const chosenLandView = selectedExtraLand
      ? describeSchoolRecipient(selectedExtraLand.recipient)
      : campaignLandView;
    const hasExtraLands = campaignExtraLandRecipients.length > 0;
    const selectedPoliticianLabel =
      chosenLandView
        ? chosenLandView.name
        : mdbLaterSelected
        ? pc.later
        : campaignFixedRecipient && campaignFixedSelected
        ? campaignFixedRecipient.label
        : campaignBackupRecipient && campaignBackupSelected
        ? campaignBackupRecipient.personName ?? campaignBackupRecipient.label
        : landesminister
        ? landesminister.label
        : bundeskanzler && bundeskanzlerSelected
        ? bundeskanzler.label
        : landesregierung && landesregierungSelected
        ? landAddressee === "head" && governmentHead
          ? governmentHead.label
          : landesregierung.label
        : rathaus && rathausSelected
        ? rathaus.label
        : selectedPolitician
            ? `${selectedPolitician.firstName} ${selectedPolitician.lastName}${selectedPoliticianParty ? ` (${selectedPoliticianParty})` : ""}`
            : null;
    const campaignAttribution = wizardData.campaign?.creatorName?.trim()
      ? fill(pc.campaignOf, { name: wizardData.campaign.creatorName.trim() })
      : pc.campaignThis;
    const campaignTargetLabel =
      campaignTargetCount === 1
        ? pc.targetOne
        : fill(pc.targetMany, { count: campaignTargetCount });
    const isKommune = selectedLevel === "Kommune" && rathaus !== null;
    const isLand = selectedLevel === "Land";
    const isFixed = selectedLevel === "Fixed" && campaignFixedRecipient !== null;
    const selectionTitle = ownLandExcluded && !selectedExtraLand
      ? pc.otherStatesTitle
      : chosenLandView
      ? fill(pc.fixedTitle, { name: chosenLandView.name })
      : isFixed
      ? fill(pc.fixedTitle, { name: campaignFixedRecipient.label })
      : campaignBackupRecipient && campaignBackupSelected
      ? fill(pc.toTitle, { name: campaignBackupRecipient.personName ?? campaignBackupRecipient.label })
      : bundeskanzler
      ? pc.chooseTitle
      : isKommune
      ? pc.administrationTitle
      : isLand
        ? showLandPersonPicker
          ? pc.chooseTitle
          : landesminister
          ? fill(pc.toTitle, { name: landesminister.label })
          : landesregierung
            ? landAddressee === "head" && governmentHead
              ? fill(pc.toTitle, { name: governmentHead.label })
              : fill(pc.toInstitutionTitle, { article: landesregierung.article, name: landesregierung.label })
            : pc.landesregierungTitle
        : campaignRestricted
          ? pc.chooseMdbTitle
        : !hasNoLocalMdb && sortedPoliticians.length > 1
          ? fill(pc.manyTitle, { count: sortedPoliticians.length, plz: wizardData.plz })
          : pc.whoTitle;
    const introCopy = ownLandExcluded && !selectedExtraLand
      ? pc.otherStatesIntro
      : campaignLandRecipient || isFixed
      ? pc.introFixed
      : campaignBackupRecipient
      ? pc.campaignBackupHint
      : bundeskanzler
      ? pc.introChancellor
      : isKommune
      ? pc.introKommune
      : isLand
        ? showLandPersonPicker
          ? fill(pc.introLandPick, { institution: landesregierung?.institutionKind === "senat" ? pc.institutionSenatChoose : pc.institutionRegierungChoose })
          : landesminister
            ? pc.introMinister
          : headPreselected
            ? pc.introHead
            : governmentHead
              ? fill(pc.introGovernment, { institution: landesregierung?.institutionKind === "senat" ? pc.institutionSenatPreselected : pc.institutionRegierungPreselected })
              : pc.introInstitution
        : campaignRestricted
          ? campaignRestrictedNoLocalMatch
            ? pc.introCampaignSearch
            : selectedPolitician
              ? pc.introPersonPreselected
              : pc.introChoosePerson
        : hasNoLocalMdb
          ? campaignSlug
            ? fill(pc.introNoLocalCampaign, { plz: wizardData.plz })
            : fill(pc.introNoLocal, { plz: wizardData.plz })
          : wahlkreisGroups.length === 1 && !multipleConstituencies
            ? pc.introOneConstituency
            : pc.introBorder;

    const landInstitutionBackLabel =
      landesregierung?.institutionKind === "senat"
        ? pc.backToSenat
        : pc.backToRegierung;
    const closeLandPersonPicker = () => {
      setShowLandPersonPicker(false);
      setShowAlternativePicker(false);
      setAlternativePolitician(null);
      setSelectedPoliticianId(null);
      setMdbLaterSelected(false);
      setCampaignSearch("");
      setCampaignPartyFilters([]);
      setLandesregierungSelected(!youthMinister);
      setSelectedRessort(youthMinister?.ressort ?? null);
      setLandAddressee(headPreselected ? "head" : "institution");
    };

    return (
      <div className={currentSelection !== null ? "pb-40 sm:pb-0" : undefined}>
        {(onChangePlz || onChangeLevel) && (
          <div className="mb-6 flex items-center gap-4">
            {onChangeLevel && (
              <button
                type="button"
                onClick={onChangeLevel}
                className="font-body text-sm text-warmgrau/60 hover:text-warmgrau transition-colors cursor-pointer flex items-center gap-1"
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
                {pc.changeLevel}
              </button>
            )}
            {onChangePlz && (
              <button
                type="button"
                onClick={onChangePlz}
                className="font-body text-sm text-warmgrau/60 hover:text-warmgrau transition-colors cursor-pointer flex items-center gap-1"
              >
                {!onChangeLevel && (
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
                )}
                {pc.changePostalCode}
              </button>
            )}
          </div>
        )}
        <h1 className="font-typewriter text-[28px] font-semibold leading-[1.2] text-waldgruen-dark">
          {selectionTitle}
        </h1>
        <p className="font-body text-base text-warmgrau mt-2">
          {introCopy}
        </p>

        {campaignRestricted && (
          <div
            role="note"
            className="mt-4 rounded-xl border border-waldgruen/25 bg-waldgruen/8 p-4 font-body text-sm leading-relaxed text-warmgrau"
          >
            <p className="font-semibold text-waldgruen-dark">
              {fill(pc.campaignSentence, { attribution: campaignAttribution, target: campaignTargetLabel })}
            </p>
            {!campaignBackupRecipient && (
            <p className="mt-1">
              {campaignRestrictedNoLocalMatch
                ? pc.campaignNoMatch
                : selectedPolitician
                  ? politicians.length === 1
                    ? fill(pc.campaignOneMatch, { name: `${selectedPolitician.firstName} ${selectedPolitician.lastName}` })
                    : fill(pc.campaignPreselected, { name: `${selectedPolitician.firstName} ${selectedPolitician.lastName}` })
                  : fill(pc.campaignMany, { count: politicians.length })}
            </p>
            )}
          </div>
        )}

        {isAmbiguousKommune && (
          <div role="note" className="mt-4 rounded-xl border border-waldgruen/25 bg-waldgruen/8 p-4 font-body text-sm text-warmgrau leading-relaxed">
            <p className="font-semibold text-waldgruen-dark">{pc.assignmentTitle}</p>
            {rathaus?.candidates && rathaus.candidates.length > 0 ? (
              <RathausCandidateList candidates={rathaus.candidates} />
            ) : (
              <>
                <p className="mt-1">
                  {pc.berlinDistrictHint} {wizardCopy.rathaus.noAddress}
                </p>
                {rathaus && <RathausSearchButton href={rathausSearchUrl(rathaus)} className="mt-2" />}
              </>
            )}
          </div>
        )}

        {/* Error banner */}
        {generationError && (
          <div
            role="alert"
            className="bg-airmail-rot/10 border-l-4 border-airmail-rot text-airmail-rot p-4 rounded-r-lg text-sm font-body mt-4"
          >
            {generationError}
          </div>
        )}

        <>
        {/* Politician cards - grouped by Wahlkreis. Each group gets a header
            ("Wahlkreis 21 · Hamburg-Nord") and its cards are labelled
            Direktmandat vs Landesliste. On long lists (PLZs straddling
            several Wahlkreise) each group switches to a 2-col grid so the
            disambiguation step doesn't turn into an endless scroll. All cards
            stay one logical radiogroup; a flat index keeps arrow-key nav working
            across groups. */}
        {hasExtraLands && (
          <div role="radiogroup" aria-label={pc.chooseRecipientAria} className="mt-6 space-y-3">
            {campaignLandRecipient && campaignLandRecipient.recipient.kind === "landesregierung" && (
              <LandRecipientCard
                recipient={campaignLandRecipient.recipient}
                badge={pc.ownStateBadge}
                selected={!selectedExtraLand}
                onSelect={() => setExtraLandKey(null)}
              />
            )}
            {campaignLandRecipient && (
              <button
                type="button"
                onClick={() => {
                  if (showOtherStates) setExtraLandKey(null);
                  setShowOtherStates((current) => !current);
                }}
                aria-expanded={showOtherStates}
                className="font-body text-sm font-semibold text-waldgruen underline decoration-waldgruen/35 underline-offset-4 hover:text-waldgruen-dark"
              >
                {pc.otherStatesToggle}
              </button>
            )}
            {(showOtherStates || ownLandExcluded) &&
              campaignExtraLandRecipients.map((extra) => (
                <LandRecipientCard
                  key={extra.selection.bundeslandKey}
                  recipient={extra.recipient}
                  badge={extra.recipient.bundeslandName}
                  selected={extra.selection.bundeslandKey === extraLandKey}
                  onSelect={() => setExtraLandKey(extra.selection.bundeslandKey ?? null)}
                />
              ))}
          </div>
        )}
        {campaignLandView && !hasExtraLands && (
          <div className="mt-6 rounded-lg border-2 border-waldgruen bg-waldgruen/10 p-4">
            <p className="font-body text-xs font-semibold uppercase text-waldgruen-dark">{pc.fixedBadge}</p>
            <address className="mt-2 font-body text-sm not-italic text-warmgrau">
              {campaignLandView.office && (
                <span className="block">{campaignLandView.office}</span>
              )}
              {campaignLandView.addressLines.map((line) => (
                <span key={line} className="block">{line}</span>
              ))}
            </address>
          </div>
        )}
        {isFixed && campaignFixedRecipient && (
          <div role="radiogroup" aria-label={pc.chooseRecipientAria} className="mt-6">
            <FixedRecipientCard
              recipient={campaignFixedRecipient}
              selected={campaignFixedSelected}
              badge={pc.fixedBadge}
              note={pc.fixedNote}
              onSelect={() => setCampaignFixedSelected(true)}
            />
          </div>
        )}
        {campaignBackupRecipient && (
          <>
            <div role="radiogroup" aria-label={pc.chooseRecipientAria} className="mt-6">
              <FixedRecipientCard
                recipient={campaignBackupRecipient}
                selected={campaignBackupSelected}
                badge={pc.backupBadge}
                onSelect={() => {
                  setCampaignBackupSelected(true);
                  setSelectedPoliticianId(null);
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (showBackupAlternatives) {
                  setCampaignBackupSelected(true);
                  setSelectedPoliticianId(null);
                }
                setShowBackupAlternatives((current) => !current);
              }}
              aria-expanded={showBackupAlternatives}
              className="mt-4 font-body text-sm font-semibold text-waldgruen underline decoration-waldgruen/35 underline-offset-4 hover:text-waldgruen-dark"
            >
              {showBackupAlternatives ? pc.backupHideMdbs : pc.backupShowMdbs}
            </button>
          </>
        )}
        {/* Kommune: eine einzige Verwaltungs-Karte statt Abgeordneten-Gruppen */}
        {isKommune && rathaus && (
          <div role="radiogroup" aria-label={pc.chooseRecipientAria} className="mt-6">
            <div
              role="radio"
              aria-checked={rathausSelected}
              tabIndex={0}
              onClick={() => setRathausSelected(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setRathausSelected(true);
                }
              }}
              className={[
                "w-full text-left p-4 rounded-lg border-2 transition-colors cursor-pointer",
                rathausSelected
                  ? "border-waldgruen bg-waldgruen/10"
                  : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
              ].join(" ")}
            >
              <span className="inline-block font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark bg-waldgruen/15 px-2 py-0.5 rounded mb-1.5">
                {rathaus.recipientKind === "bezirksamt" ? pc.badgeBezirksamt : pc.badgeBuergermeisteramt}
              </span>
              <p className="font-body text-base font-semibold text-warmgrau">{rathaus.label}</p>
              {rathaus.address.source === "official" ? (
                <>
                  <p className="font-body text-sm text-warmgrau mt-1 leading-relaxed">
                    {rathaus.address.streetAddress && (
                      <>
                        {rathaus.address.streetAddress}
                        <br />
                      </>
                    )}
                    {rathaus.address.postalCode} {rathaus.address.city}
                  </p>
                  <p className="font-body text-xs text-warmgrau/70 mt-2 leading-relaxed">
                    {pc.officialAddressFrom}{" "}
                    <a
                      href={rathaus.address.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={rathaus.address.sourceTitle}
                      className="font-semibold text-waldgruen-dark underline underline-offset-2"
                    >
                      {rathaus.address.sourceName}
                    </a>
                    {fill(pc.standSuffix, { date: formatSourceStand(rathaus.address.sourceStand) })}
                  </p>
                </>
              ) : rathaus.ambiguous ? null : (
                <>
                  <p className="font-body text-xs text-warmgrau/70 mt-2 leading-relaxed">
                    {wizardCopy.rathaus.noAddress}
                  </p>
                  <RathausSearchButton href={rathausSearchUrl(rathaus)} className="mt-2" />
                </>
              )}
            </div>
          </div>
        )}

        {isLand && landMinisters.length > 0 && (
          <div role="radiogroup" aria-label={pc.chooseMinisterAria} className="mt-6 grid gap-3">
            {landMinisters.map((minister) => {
              const view = describeSchoolRecipient(minister);
              const selected = selectedRessort === minister.ressort;
              return (
                <button
                  key={minister.ressort}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setSelectedRessort(minister.ressort);
                    setLandesregierungSelected(false);
                    setSelectedPoliticianId(null);
                    setMdbLaterSelected(false);
                  }}
                  className={`w-full rounded-lg border-2 p-4 text-left transition-colors ${
                    selected ? "border-waldgruen bg-waldgruen/10" : "border-waldgruen/20 bg-creme hover:border-waldgruen/40"
                  }`}
                >
                  {view.badge && (
                    <span className="mb-1.5 inline-block rounded bg-waldgruen/15 px-2 py-0.5 font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark">
                      {view.badge}
                    </span>
                  )}
                  <span className="block font-body text-base font-semibold text-warmgrau">{minister.label}</span>
                  <span className="mt-1 block font-body text-sm leading-relaxed text-warmgrau">
                    {minister.officeName}
                    {view.addressLines.filter((line) => line !== minister.officeName).map((line) => (
                      <span key={line} className="block">{line}</span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {isLand && landesregierung && (
          <div role="radiogroup" aria-label={pc.chooseRecipientAria} className="mt-6">
            <div
              role="radio"
              aria-checked={landesregierungSelected && landAddressee === "institution"}
              tabIndex={0}
              onClick={() => {
                setLandesregierungSelected(true);
                setSelectedRessort(null);
                setLandAddressee("institution");
                setSelectedPoliticianId(null);
                setMdbLaterSelected(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setLandesregierungSelected(true);
                setSelectedRessort(null);
                  setLandAddressee("institution");
                  setSelectedPoliticianId(null);
                  setMdbLaterSelected(false);
                }
              }}
              className={[
                "w-full text-left p-4 rounded-lg border-2 transition-colors cursor-pointer",
                landesregierungSelected && landAddressee === "institution"
                  ? "border-waldgruen bg-waldgruen/10"
                  : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
              ].join(" ")}
            >
              <span className="inline-block font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark bg-waldgruen/15 px-2 py-0.5 rounded mb-1.5">
                {landesregierung.institutionKind === "senat"
                  ? pc.badgeSenat
                  : pc.badgeRegierung}
              </span>
              <p className="font-body text-base font-semibold text-warmgrau">
                {landesregierung.label}
              </p>
              <p className="font-body text-sm text-warmgrau mt-1 leading-relaxed">
                {landesregierung.officeName !== landesregierung.label && (
                  <>{landesregierung.officeName}<br /></>
                )}
                {landesregierung.address.addressLines.map((line) => (
                  <span key={line} className="block">{line}</span>
                ))}
              </p>
              <p className="font-body text-sm text-warmgrau/80 mt-3 leading-relaxed">
                {landesregierung.institutionKind === "senat"
                  ? fill(pc.senatText, { name: landesregierung.label })
                  : fill(pc.regierungText, { state: landesregierung.bundeslandName })}
              </p>
              <p className="font-body text-xs text-warmgrau/70 mt-2 leading-relaxed">
                {pc.officialAddress} {" "}
                <a
                  href={landesregierung.address.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={landesregierung.address.sourceTitle}
                  className="font-semibold text-waldgruen-dark underline underline-offset-2"
                >
                  {pc.sourceLink}
                </a>
                {fill(pc.checkedOn, { date: formatSourceStand(landesregierung.address.sourceStand) })}
              </p>
            </div>
            {governmentHead && (
              <div
                role="radio"
                aria-checked={landesregierungSelected && landAddressee === "head"}
                tabIndex={0}
                onClick={() => {
                  setLandesregierungSelected(true);
                setSelectedRessort(null);
                  setLandAddressee("head");
                  setSelectedPoliticianId(null);
                  setMdbLaterSelected(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setLandesregierungSelected(true);
                setSelectedRessort(null);
                    setLandAddressee("head");
                    setSelectedPoliticianId(null);
                    setMdbLaterSelected(false);
                  }
                }}
                className={[
                  "mt-3 w-full text-left p-4 rounded-lg border-2 transition-colors cursor-pointer",
                  landesregierungSelected && landAddressee === "head"
                    ? "border-waldgruen bg-waldgruen/10"
                    : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
                ].join(" ")}
              >
                <span className="inline-block font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark bg-waldgruen/15 px-2 py-0.5 rounded mb-1.5">
                  {pc.headBadge}
                </span>
                <p className="font-body text-base font-semibold text-warmgrau">{governmentHead.label}</p>
                <p className="font-body text-sm text-warmgrau mt-1 leading-relaxed">
                  {governmentHead.address.addressLines.slice(1).map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </p>
                <p className="font-body text-xs text-warmgrau/70 mt-2 leading-relaxed">
                  {pc.officialAddress} <a href={governmentHead.address.sourceUrl} target="_blank" rel="noopener noreferrer" title={governmentHead.address.sourceTitle} className="font-semibold text-waldgruen-dark underline underline-offset-2">{pc.sourceLink}</a>{fill(pc.checkedOn, { date: formatSourceStand(governmentHead.address.sourceStand) })}
                </p>
              </div>
            )}
            {!wizardData.campaign?.targetState && (
              <button
                type="button"
                aria-expanded={showLandPersonPicker}
                aria-controls={showLandPersonPicker ? "land-person-picker" : undefined}
                onClick={() => {
                  if (showLandPersonPicker) {
                    closeLandPersonPicker();
                    return;
                  }
                  setShowLandPersonPicker(true);
                  setShowAlternativePicker(true);
                  setLandesregierungSelected(false);
                  setSelectedRessort(null);
                  setSelectedPoliticianId(null);
                  setMdbLaterSelected(false);
                }}
                className="mt-4 inline-flex items-center gap-1.5 font-body text-sm font-semibold text-waldgruen underline underline-offset-4 hover:text-waldgruen-dark"
              >
                {pc.landtagToggle}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={[
                    "flex-shrink-0 transition-transform motion-reduce:transition-none",
                    showLandPersonPicker ? "rotate-180" : "",
                  ].join(" ")}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            )}
          </div>
        )}

        {bundeskanzler && (
          <div role="radiogroup" aria-label={pc.chooseInstitutionAria} className="mt-6">
            <div
              role="radio"
              aria-checked={bundeskanzlerSelected}
              tabIndex={0}
              onClick={() => {
                setBundeskanzlerSelected(true);
                setSelectedPoliticianId(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setBundeskanzlerSelected(true);
                  setSelectedPoliticianId(null);
                }
              }}
              className={[
                "w-full cursor-pointer rounded-lg border-2 p-4 text-left transition-colors",
                bundeskanzlerSelected
                  ? "border-waldgruen bg-waldgruen/10"
                  : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
              ].join(" ")}
            >
              <span className="mb-1.5 inline-block rounded bg-waldgruen/15 px-2 py-0.5 font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark">
                {pc.chancellorBadge}
              </span>
              <p className="font-body text-base font-semibold text-warmgrau">
                Friedrich Merz
              </p>
              <p className="mt-1 font-body text-sm leading-relaxed text-warmgrau">
                {bundeskanzler.officeName}
                <br />
                {bundeskanzler.address.addressLines.slice(3).map((line) => (
                  <span key={line} className="block">{line}</span>
                ))}
              </p>
              <p className="mt-3 font-body text-sm leading-relaxed text-warmgrau/80">
                {pc.chancellorRole}
              </p>
              <p className="mt-2 font-body text-xs leading-relaxed text-warmgrau/70">
                {pc.officialAddress} {" "}
                <a
                  href={bundeskanzler.address.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={bundeskanzler.address.sourceTitle}
                  onClick={(event) => event.stopPropagation()}
                  className="font-semibold text-waldgruen-dark underline underline-offset-2"
                >
                  Bundeskanzler.de
                </a>
                {fill(pc.checkedOn, { date: formatSourceStand(bundeskanzler.address.sourceStand) })}
              </p>
            </div>
          </div>
        )}

        {!isKommune &&
          !hideBackupAlternatives &&
          (!isLand || showLandPersonPicker) &&
          (politicians.length > 0 || campaignRestricted) && (
        <div className="mt-6" id={isLand ? "land-person-picker" : undefined}>
          {isAmbiguousLand && (
            <div role="note" className="mb-5 rounded-xl border border-waldgruen/25 bg-waldgruen/8 p-4 font-body text-sm text-warmgrau leading-relaxed">
              <p className="font-semibold text-waldgruen-dark">{pc.assignmentTitle}</p>
              <p className="mt-1">
                {pc.landConstituencyHint}
              </p>
            </div>
          )}
          {bundeskanzler && (
            <p className="mb-3 font-body text-sm font-semibold text-waldgruen-dark">
              {pc.orBundestagMember}
            </p>
          )}
          {!isLand && !campaignRestrictedNoLocalMatch && (multipleConstituencies || wahlkreisGroups.length > 1) && (
            <p className="mb-5 font-body text-sm">
              <a
                href="https://www.bundestag.de/abgeordnete/wahlkreise"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-waldgruen underline underline-offset-2 hover:text-waldgruen-dark"
              >
                {pc.constituencySearch}
              </a>
            </p>
          )}
          {(campaignRestrictedNoLocalMatch || landPersonFilterActive) && (
            <div className="mb-6 grid gap-5">
              <div className="grid gap-2">
                <p className="font-body text-sm font-semibold text-waldgruen-dark">
                  {pc.filterParties}
                </p>
                <div className="flex flex-wrap gap-2" aria-label={pc.filterParties}>
                  {campaignPartyOptions.map((party) => {
                    const active = campaignPartyFilters.includes(party);
                    return (
                      <button
                        key={party}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCampaignParty(party)}
                        className={[
                          "rounded-full border px-3 py-1.5 font-body text-sm font-semibold transition-colors active:scale-[0.98]",
                          active
                            ? "border-waldgruen bg-waldgruen text-creme"
                            : "border-warmgrau/25 bg-creme text-waldgruen-dark hover:border-waldgruen/50",
                        ].join(" ")}
                      >
                        {formatPartyShort(party)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="grid gap-1.5" htmlFor="campaign-recipient-search">
                <span className="font-body text-sm font-semibold text-waldgruen-dark">
                  {landPersonFilterActive ? pc.searchMdl : pc.searchMdb}
                </span>
                <input
                  id="campaign-recipient-search"
                  type="search"
                  value={campaignSearch}
                  onChange={(event) => {
                    setCampaignSearch(event.target.value);
                    setSelectedPoliticianId(null);
                  }}
                  placeholder={
                    landPersonFilterActive
                      ? pc.placeholderLand
                      : pc.placeholderBund
                  }
                  className="rounded-lg border border-warmgrau/30 bg-creme px-4 py-3 font-body text-base text-warmgrau outline-none focus:border-waldgruen focus:ring-2 focus:ring-waldgruen"
                />
                <span className="font-body text-sm text-warmgrau/60" aria-live="polite">
                  {fill(pc.countOf, { shown: displayedPoliticians.length, total: landPersonFilterActive ? politicians.length : campaignTargetCount })}
                </span>
              </label>
            </div>
          )}

          {campaignRestricted &&
            !campaignRestrictedNoLocalMatch &&
            politicians.length > 1 &&
            selectedPoliticianId !== null && (
              <button
                type="button"
                onClick={() => setShowMoreCampaignPoliticians((current) => !current)}
                aria-expanded={showMoreCampaignPoliticians}
                className="mb-5 font-body text-sm font-semibold text-waldgruen underline decoration-waldgruen/35 underline-offset-4 hover:text-waldgruen-dark"
              >
                {showMoreCampaignPoliticians
                  ? pc.hideMore
                  : fill(pc.showMore, { count: politicians.length - 1 })}
              </button>
            )}

          {displayedPoliticians.length === 0 ? (
            <p className="rounded-lg border border-warmgrau/20 bg-creme px-4 py-5 font-body text-sm text-warmgrau/70">
              {pc.noResult}
            </p>
          ) : (
          <div
            role="radiogroup"
            aria-label={pc.chooseMembersAria}
            className="space-y-6"
          >
            {wahlkreisGroups.map((group) => (
            <div key={group.wahlkreisId}>
              {!campaignRestrictedNoLocalMatch && (
                <p className="font-body text-xs font-semibold uppercase tracking-wide text-warmgrau/55 mb-2 flex items-center gap-2">
                  <span className="h-px flex-shrink-0 w-3 bg-warmgrau/25" aria-hidden="true" />
                  {`${isLand && isAmbiguousLand ? pc.landConstituencyPossible : isLand ? pc.landConstituencyPrefix : pc.constituencyPrefix} ${group.wahlkreisId} · ${group.wahlkreisName}`}
                </p>
              )}
              <div
                className="grid grid-cols-1 gap-3 md:grid-cols-2"
              >
                {group.cards.map(({ politician: p, flatIndex }) => (
                  <div
                    key={p.id}
                    role="radio"
                    aria-checked={selectedPoliticianId === p.id}
                    tabIndex={0}
                    onClick={() => handleCardSelect(p.id)}
                    onKeyDown={(e) => handleCardKeyDown(e, flatIndex, p.id)}
                    className={[
                      "h-full w-full text-left p-4 rounded-lg border-2 transition-colors cursor-pointer",
                      selectedPoliticianId === p.id
                        ? "border-waldgruen bg-waldgruen/10"
                        : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
                    ].join(" ")}
                  >
                    <>
                        {p.isDirect ? (
                          <span className="inline-block font-body text-[11px] font-semibold uppercase tracking-wide text-waldgruen-dark bg-waldgruen/15 px-2 py-0.5 rounded mb-1.5">
                            {pc.directMandate}
                          </span>
                        ) : (
                          <span className="inline-block font-body text-[11px] font-medium uppercase tracking-wide text-warmgrau/55 bg-warmgrau/10 px-2 py-0.5 rounded mb-1.5">
                            {pc.stateList}
                          </span>
                        )}
                        <p className="font-body text-base font-semibold text-warmgrau">
                          {p.title ? p.title + " " : ""}
                          {p.firstName} {p.lastName}
                        </p>
                        <p className="font-body text-sm text-warmgrau mt-0.5">
                          {formatPartyShort(p.party)}
                        </p>
                        {campaignRestrictedNoLocalMatch && (
                          <p className="mt-2 font-body text-xs leading-relaxed text-warmgrau/65">
                            {fill(pc.constituencyLine, { id: p.wahlkreisId, name: p.wahlkreisName })}
                          </p>
                        )}
                        {campaignRestricted && p.committees?.length ? (
                          <div className="mt-3 border-t border-warmgrau/15 pt-3">
                            <p className="font-body text-[11px] font-semibold uppercase tracking-wide text-warmgrau/55">
                              {pc.committees}
                            </p>
                            <p className="mt-1 font-body text-xs leading-relaxed text-warmgrau/70">
                              {p.committees.join(" · ")}
                            </p>
                          </div>
                        ) : null}
                        {p.abgeordnetenwatchUrl && (
                          <a
                            href={p.abgeordnetenwatchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-body text-xs text-waldgruen hover:text-waldgruen-dark underline underline-offset-2 mt-2"
                          >
                            {pc.profileLink}
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                              <polyline points="15 3 21 3 21 9" />
                              <line x1="10" y1="14" x2="21" y2="3" />
                            </svg>
                          </a>
                        )}
                    </>
                  </div>
                ))}
              </div>
            </div>
            ))}
          </div>
          )}
        </div>
        )}

        {!campaignRestricted &&
          bundAlternativeAllowed &&
          !bundeskanzler &&
          selectedLevel === "Bund" && (
            <div className={politicians.length > 0 ? "mt-5" : "mt-6"}>
              {adoptiveSuggestion && (
                <AdoptiveRecipientHint
                  reason={adoptiveSuggestion.reason}
                  politicians={adoptiveSuggestion.politicians}
                  selectedId={alternativePolitician?.kind === "mdb" ? selectedPoliticianId : null}
                  onSelect={handleAdoptiveSelect}
                />
              )}
              {politicians.length > 0 && (
                <button
                  type="button"
                  aria-expanded={showAlternativePicker}
                  onClick={() => setShowAlternativePicker((current) => !current)}
                  className="font-body text-sm font-semibold text-waldgruen underline underline-offset-4 hover:text-waldgruen-dark"
                >
                  {pc.bundestagToggle}
                </button>
              )}
              {showAlternativePicker && (
                <AlternativeRecipientPicker
                  level="Bund"
                  plz={wizardData.plz}
                  selectedId={alternativePolitician?.kind === "mdb" ? selectedPoliticianId : null}
                  onSelect={handleAlternativeSelect}
                />
              )}
              {hasNoLocalMdb && !campaignSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setMdbLaterSelected(true);
                    setSelectedPoliticianId(null);
                    setAlternativePolitician(null);
                    setRathausSelected(false);
                    setLandesregierungSelected(false);
    setSelectedRessort(null);
                    setBundeskanzlerSelected(false);
                  }}
                  className={[
                    "mt-4 w-full rounded-lg border px-4 py-3 text-left font-body text-sm font-semibold transition-colors",
                    mdbLaterSelected
                      ? "border-waldgruen bg-waldgruen/10 text-waldgruen-dark"
                      : "border-warmgrau/25 bg-creme text-warmgrau hover:border-waldgruen/45",
                  ].join(" ")}
                >
                  {pc.continueWithout}
                  <span className="mt-1 block text-xs font-normal leading-relaxed text-warmgrau/65">
                    {pc.continueHint}
                  </span>
                </button>
              )}
            </div>
          )}

        {!campaignRestricted && landAlternativeAllowed && isLand && showLandPersonPicker && (
          <div className="mt-5">
            {optionalLandRecipients.length > 0 && (
              <button
                type="button"
                aria-expanded={showAlternativePicker}
                onClick={() => setShowAlternativePicker((current) => !current)}
                className="font-body text-sm font-semibold text-waldgruen underline underline-offset-4 hover:text-waldgruen-dark"
              >
                {pc.landSearchAll}
              </button>
            )}
            {showAlternativePicker && (
              <AlternativeRecipientPicker
                level="Land"
                plz={wizardData.plz}
                selectedId={alternativePolitician?.kind === "mdl" ? selectedPoliticianId : null}
                onSelect={handleAlternativeSelect}
              />
            )}
          </div>
        )}

        {isLand && showLandPersonPicker && (
          <button
            type="button"
            onClick={closeLandPersonPicker}
            className="mt-5 font-body text-sm font-semibold text-waldgruen underline underline-offset-4 hover:text-waldgruen-dark"
          >
            {landInstitutionBackLabel}
          </button>
        )}

        </>

        {/* Submit after selection - full width to match cards */}
        {currentSelection !== null && (
          <div className="mt-8 hidden sm:block">
            <button
              ref={submitButtonRef}
              type="button"
              onClick={handleSelectPolitician}
              disabled={isGenerating}
              className={[
                "relative w-full bg-waldgruen text-creme font-semibold text-base px-8 pr-14 py-4 rounded-xl whitespace-nowrap",
                "hover:bg-waldgruen-dark transition-colors min-h-[44px]",
                isGenerating ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
              ].join(" ")}
            >
              {isGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-spin"
                    aria-hidden="true"
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span key={genPhase} className="animate-feedback-in">
                    {uiCopy.status[LETTER_GEN_PHASES[genPhase].key]}
                  </span>
                </span>
              ) : (
                <>
                  {pc.createLetter}
                  <WizardForwardIcon className="absolute right-5 top-1/2 -translate-y-1/2" />
                </>
              )}
            </button>
            <p className="text-xs text-warmgrau/60 mt-3 text-center">
              {pc.termsLead}{" "}
              <Link href="/nutzungsbedingungen" prefetch={false} className="underline hover:text-warmgrau">
                {pc.termsLink}
              </Link>
              .
            </p>
          </div>
        )}

        {currentSelection !== null && (
          <div
            className="fixed inset-x-0 bottom-0 z-40 sm:hidden border-t border-warmgrau/15 bg-transparent px-4 pt-3"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.75rem)" }}
          >
            {selectedPoliticianLabel && (
              <p className="mb-2 truncate text-center font-body text-xs text-warmgrau/65">
                {fill(pc.selectedLine, { name: selectedPoliticianLabel })}
              </p>
            )}
            <button
              type="button"
              onClick={handleSelectPolitician}
              disabled={isGenerating}
              className={[
                "relative w-full bg-waldgruen text-creme font-semibold text-base px-8 pr-14 py-4 rounded-xl whitespace-nowrap",
                "hover:bg-waldgruen-dark transition-colors min-h-[44px]",
                isGenerating ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
              ].join(" ")}
            >
              {isGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-spin"
                    aria-hidden="true"
                  >
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                  <span key={genPhase} className="animate-feedback-in">
                    {uiCopy.status[LETTER_GEN_PHASES[genPhase].key]}
                  </span>
                </span>
              ) : (
                <>
                  {pc.createLetter}
                  <WizardForwardIcon className="absolute right-5 top-1/2 -translate-y-1/2" />
                </>
              )}
            </button>
            <p className="mt-2 text-center font-body text-xs text-warmgrau/60">
              {pc.termsLeadMobile}{" "}
              <Link href="/nutzungsbedingungen" prefetch={false} className="underline hover:text-warmgrau">
                {pc.termsLink}
              </Link>
              .
            </p>
          </div>
        )}
      </div>
    );
  }

  return null;
}
