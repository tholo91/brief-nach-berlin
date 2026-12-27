import type { Politician, PoliticalLevel } from "./politician";
import type {
  MdbLaterRecipient,
  RathausRecipient,
  Recipient,
  RecipientRelation,
  RecipientSelection,
} from "@/lib/lookup/rathausRecipient";
import type { LandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import type { LandesministerRecipient } from "@/lib/lookup/landesministerRecipient";
import type { BundeskanzlerRecipient } from "@/lib/lookup/bundeskanzlerRecipient";
import type { CampaignFixedRecipientRecipient } from "@/lib/lookup/campaignFixedRecipient";
import type { AdoptionReason, AdoptiveBundestagSuggestion } from "@/lib/lookup/adoptiveBundestag";
import type { LetterLength } from "@/lib/config";
import type { Locale } from "@/lib/i18n/locale";
import type { TopicSignal } from "@/lib/topics/topicTaxonomy";
import type { YouthLetterContext } from "@/lib/schule/youth";

export type WizardStep = 1 | 2 | "2b" | "level" | 3;
export type RecipientLevel = PoliticalLevel | "Fixed";

export interface WizardData {
  locale?: Locale;
  plz: string;
  email: string;
  party?: string;
  ngo?: string;
  issueText: string;
  letterLength?: LetterLength;
  toneLevel?: number;
  usedSpeechToText?: boolean;
  tipsOpened?: boolean;
  classToken?: string;
  /** Jugendmodus (/schule): der Brief kommt von einer Schülerin oder einem Schüler. */
  audience?: "jung";
  /** Klassenstufe im Jugendmodus (5 bis 13). */
  klasse?: number;
  campaign?: {
    slug: string;
    title: string;
    creatorName?: string;
    externalUrl?: string;
    logoPath?: string;
    targetLevel?: "Bund" | "Land" | "Fixed";
    targetState?: string | null;
    /** Kampagnentext (Haupttext oder Variante) wurde unverändert übernommen. */
    textUnchanged?: boolean;
    /** Aufhänger der Kampagne für den Kasten "Bist du selbst betroffen?". */
    personalHooks?: string[];
  };
  /** Optionaler Satz zur eigenen Betroffenheit (nur Kampagnenmodus, wird nicht gespeichert). */
  personalNote?: string;
}

export interface Step1bData {
  party?: string;
  ngo?: string;
  letterLength: LetterLength;
}

export interface MdbContext {
  committees: string[];
  recentRelevant: { date: string; title: string; snippet: string }[];
}

export type LetterConfidence = "high" | "medium" | "low";

/**
 * Ebenen-Routing-Kontext für den Ebene-Auswahl-Step (999.6).
 * `recommended` ist null, wenn das Routing fehlgeschlagen ist — die UI zeigt
 * dann keinen sichtbaren Fehler, sondern den "bitte wähle selbst"-Hinweis.
 */
export interface LevelRoutingContext {
  recommended: { level: PoliticalLevel; confidence: LetterConfidence } | null;
  reasoning: string | null;
  byLevel: {
    Bund: Politician[];
    Land: LandesregierungRecipient[];
    Kommune: RathausRecipient[];
  };
  optionalByLevel: {
    Land: Politician[];
  };
  coverage: {
    landSupported: boolean;
    kommuneSupported: boolean;
    stadtstaatEinheitsgemeinde: boolean;
    landAmbiguous: boolean;
    landWahlkreisIds: number[];
    kommuneAmbiguous: boolean;
    kommuneBezirke: string[];
  };
  bundeslandName: string | null;
  ortsname: string | null;
  fixedRecipient?: CampaignFixedRecipientRecipient;
  /** Nur Jugend ohne Klassenlink: Fachminister:in des Landes, wird in der Landesliste zuerst gezeigt und vorausgewählt. */
  youthMinister?: LandesministerRecipient;
  landMinisters?: LandesministerRecipient[];
  campaignLandRecipient?: {
    recipient: Recipient;
    selection: RecipientSelection;
  };
  /**
   * Serverseitig gebaute Zusatz-Länder einer Landeskampagne (Regierungsspitze oder
   * Landesregierung je Land). Das eigene Land und ausgeschlossene Länder sind nie enthalten.
   */
  campaignExtraLandRecipients?: Array<{
    recipient: LandesregierungRecipient;
    selection: Extract<RecipientSelection, { kind: "landesregierung" }>;
  }>;
  /** Ehrlicher Hinweis, wenn die empfohlene Ebene für die PLZ nicht abgedeckt ist */
  coverageHint: string | null;
}

export interface GenerateLetterInput {
  issueText: string;
  politicians: Politician[];
  name?: string;
  party?: string;
  ngo?: string;
  letterLength?: LetterLength;
  toneLevel?: number;
  mdbContext?: MdbContext;
  /** Ebene des Empfängers; default "Bund" (heutiges Verhalten) */
  level?: RecipientLevel;
  /** Kommune: synthetischer Verwaltungs-Empfänger statt politicians[] */
  rathaus?: RathausRecipient;
  /** Land: institutioneller Regierungs-/Senats-Empfänger statt politicians[] */
  landesregierung?: LandesregierungRecipient;
  /** Land, nur Schulmodus: serverseitig aufgelöste Fachminister:in statt politicians[]. */
  landesminister?: LandesministerRecipient;
  /** Nur bei einer Landesregierung außerhalb des PLZ-Landes: Name des Landes, in dem der Absender wohnt. */
  senderBundeslandName?: string;
  /** Schreib-Merz: serverseitig aufgelöster Bundeskanzler statt politicians[]. */
  bundeskanzler?: BundeskanzlerRecipient;
  /** Neutraler Bund-Entwurf, dessen konkrete Person später eingesetzt wird. */
  mdbLater?: MdbLaterRecipient;
  /** Anliegen stammt aus einem Kampagnentext (ggf. vom User angepasst). */
  fromCampaign?: boolean;
  /**
   * Eigener Satz zur Betroffenheit (nur Kampagne, Text unverändert; serverseitig geprüft).
   * Wird im Prompt genutzt und als Vorschau nur im Debug-Link mitgegeben, sonst nie gespeichert oder geloggt.
   */
  personalNote?: string;
  /** Kampagne: serverseitig geladener fester Empfänger. */
  campaignFixedRecipient?: CampaignFixedRecipientRecipient;
  /** Serverseitig abgeleitete Beziehung zwischen PLZ und Empfänger. */
  recipientRelation?: RecipientRelation;
  /** Serverseitig abgeleitet: Adoptiv-MdB aus Nachbarwahlkreis, Grund für den Erklärsatz im Brief. */
  recipientAdoption?: AdoptionReason;
  /**
   * Gesetzt, wenn der User bewusst eine andere Ebene als die empfohlene
   * gewählt hat — der Brief macht den Kompetenz-Mismatch transparent.
   */
  mismatchRecommendedLevel?: PoliticalLevel;
  /**
   * Kampagnen werden einmal beim Speichern klassifiziert. Dann muss die
   * Briefgeneration das gleiche Statistik-Signal nicht erneut erzeugen.
   */
  preclassifiedTopic?: TopicSignal | null;
  /** Jugendmodus: Absender ist Schüler:in, Länge nach youthLetterWords. */
  youth?: YouthLetterContext;
}

export interface GenerateLetterResult {
  letter: string;
  /** Optional, schema-validated topic signal used by the later opt-in flow. */
  topic: TopicSignal | null;
  /** Der aufgelöste Empfänger */
  selectedRecipient: Recipient;
  /** Für mdb/mdl der Politician; für institutionelle Empfänger null */
  selectedPolitician: Politician | null;
  politicalLevel: RecipientLevel;
  wordCount: number;
  wordCountInRange: boolean;
  fallbackUsed: boolean; // true when Mistral returned an unknown selected_politician_id
  mdbContextUsed: boolean;
  retried: boolean; // true when the corrective retry (length or invented gender) was fired
  model: string;
  temperature: number;
  generationMs: number;
}

/**
 * Schulmodus (Jugend-Audience mit gültigem Klassen-Token): der vom Server
 * gewählte Empfänger. Kinder wählen nichts; `reason` ist der Satz für "Warum diese Person?".
 */
export interface SchoolRecipientPayload {
  level: PoliticalLevel;
  recipient: Recipient;
  /** Gültige Auswahl für selectPoliticianAction (der Server leitet sie im Schulmodus ohnehin selbst ab). */
  selection: RecipientSelection;
  reason: string;
}

export type WizardActionResult =
  | { success: true; politician: Politician; politicalLevel: PoliticalLevel; letterText: string }
  | {
      preCheckOk: true;
      recipient: Recipient;
      letterId?: string;
      letterSignalContext?: string | null;
    }
  | {
      disambiguationNeeded: true;
      politicians: Politician[];
      /** Serverseitig aus PLZ und Anliegen abgeleitete Empfänger je Ebene. */
      levelRouting?: LevelRoutingContext;
      campaignRestricted?: boolean;
      campaignRestrictedNoLocalMatch?: boolean;
      /** Die PLZ gehört zu mehreren Bundestagswahlkreisen: kein Direktmandat vorauswählen. */
      multipleConstituencies?: boolean;
      campaignTargetCount?: number;
      /** Ersatz-Empfänger der Kampagne, nur gesetzt wenn die PLZ keinen lokalen Treffer der Regel hat. */
      campaignBackupRecipient?: CampaignFixedRecipientRecipient;
      featuredRecipient?: BundeskanzlerRecipient;
      /** Nur im Schulmodus: fester Empfänger statt Personenauswahl. */
      schoolRecipient?: SchoolRecipientPayload;
      /** Bund, nur normaler Flow: MdBs aus Nachbarwahlkreisen, wenn der eigene Wahlkreis nur AfD oder kein Mandat hat. */
      adoptiveBundestag?: AdoptiveBundestagSuggestion;
    }
  | { error: "generation_failed"; message: string }
  | { error: "plz_not_found"; message: string }
  | { error: "campaign_state_mismatch"; targetStateName: string; message: string }
  | { error: "level_data_missing"; level: PoliticalLevel; fallbackUrl: string; message: string }
  | { error: "rate_limited"; message: string; retryAfterSeconds?: number }
  | { error: "server_error"; message: string };
