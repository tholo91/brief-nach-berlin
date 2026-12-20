import { z } from "zod";
import {
  campaignIssueAlternativesSchema,
  campaignPersonalHooksSchema,
} from "./issueVariants";
import {
  TopicSignalWithMetadataSchema,
  type TopicSignal,
} from "@/lib/topics/topicTaxonomy";

export const CAMPAIGN_STATUSES = [
  "draft",
  "awaiting_email_verification",
  "awaiting_approval",
  "active",
  "paused",
  "archived",
  "blocked",
] as const;

export const MODERATION_STATUSES = ["pending", "approved", "rejected"] as const;

export const CAMPAIGN_TOKEN_KINDS = ["verify_email", "manage", "transfer"] as const;

export const REVISION_REASONS = [
  "created",
  "published",
  "edited",
  "activated",
] as const;

export const CAMPAIGN_TARGET_LEVELS = ["Bund", "Land", "Fixed"] as const;

export type CampaignTargetLevel = (typeof CAMPAIGN_TARGET_LEVELS)[number];

// Single Source für Bundesland-Dropdown und Hero-Copy.
// Keys entsprechen bundeslandKey aus lookupPLZWithLevel.
export const BUNDESLAND_KEYS = [
  "BW",
  "BY",
  "BE",
  "BB",
  "HB",
  "HH",
  "HE",
  "MV",
  "NI",
  "NW",
  "RP",
  "SL",
  "SN",
  "ST",
  "SH",
  "TH",
] as const;

export type BundeslandKey = (typeof BUNDESLAND_KEYS)[number];

export const campaignFixedRecipientSchema = z.object({
  organizationName: z.string().trim().max(200).nullable().default(null),
  personName: z.string().trim().max(200).nullable().default(null),
  salutation: z.string().trim().min(3).max(200),
  street: z.string().trim().min(2).max(120),
  houseNumber: z.string().trim().min(1).max(20),
  postalCode: z.string().regex(/^\d{5}$/, "Bitte gib eine gültige 5-stellige Postleitzahl ein."),
  city: z.string().trim().min(2).max(120),
  countryCode: z.literal("DE"),
  /** Nur für Ersatz-Empfänger: Funktion der Person, z. B. "Bundesministerin für ...". */
  role: z.string().trim().min(2).max(200).optional(),
}).superRefine((value, ctx) => {
  if (!value.organizationName && !value.personName) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["organizationName"],
      message: "Bitte gib eine Organisation oder eine Person ein.",
    });
  }
});

export type CampaignFixedRecipient = z.infer<typeof campaignFixedRecipientSchema>;

export const BUNDESLAND_NAMES: Record<BundeslandKey, string> = {
  BW: "Baden-Württemberg",
  BY: "Bayern",
  BE: "Berlin",
  BB: "Brandenburg",
  HB: "Bremen",
  HH: "Hamburg",
  HE: "Hessen",
  MV: "Mecklenburg-Vorpommern",
  NI: "Niedersachsen",
  NW: "Nordrhein-Westfalen",
  RP: "Rheinland-Pfalz",
  SL: "Saarland",
  SN: "Sachsen",
  ST: "Sachsen-Anhalt",
  SH: "Schleswig-Holstein",
  TH: "Thüringen",
};

// Default-Handling für Altdaten: Kampagnen ohne target_level gelten als Bund.
// Wird von mapCampaign im Repository genutzt und ist hier pur testbar.
export function resolveCampaignTarget(row: {
  target_level?: string | null;
  target_state?: string | null;
  target_recipient?: unknown;
}): {
  targetLevel: CampaignTargetLevel;
  targetState: BundeslandKey | null;
  targetRecipient: CampaignFixedRecipient | null;
} {
  const target = campaignTargetSchema.parse({
    targetLevel: row.target_level ?? "Bund",
    targetState: row.target_state ?? null,
  });
  const targetRecipient = row.target_recipient == null
    ? null
    : campaignFixedRecipientSchema.parse(row.target_recipient);
  if (target.targetLevel === "Fixed" && !targetRecipient) {
    throw new Error("Ein fester Kampagnenempfänger benötigt eine Adresse.");
  }
  if (target.targetLevel !== "Fixed" && targetRecipient) {
    throw new Error("Eine feste Adresse ist nur für feste Kampagnenempfänger erlaubt.");
  }
  return { ...target, targetRecipient };
}

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export type CampaignModerationStatus = (typeof MODERATION_STATUSES)[number];
export type CampaignTokenKind = (typeof CAMPAIGN_TOKEN_KINDS)[number];
export type CampaignRevisionReason = (typeof REVISION_REASONS)[number];

const slugPattern = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;
const reservedCampaignSlugs = new Set(["starten", "verifizieren", "verwalten"]);

export function normalizeCampaignSlug(input: string): string {
  return input
    .trim()
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function compactCampaignSlug(input: string): string {
  return normalizeCampaignSlug(input).replaceAll("-", "");
}

export function isValidCampaignSlug(slug: string): boolean {
  return slugPattern.test(slug);
}

export function isReservedCampaignSlug(slug: string): boolean {
  return reservedCampaignSlugs.has(slug);
}

export const campaignStatusSchema = z.enum(CAMPAIGN_STATUSES);
export const campaignTargetLevelSchema = z.enum(CAMPAIGN_TARGET_LEVELS);
export const campaignTargetStateSchema = z.enum(BUNDESLAND_KEYS);
export const campaignLandRecipientSchema = z.enum(["institution", "head", "inneres", "bildung"]);
export type CampaignLandRecipient = z.infer<typeof campaignLandRecipientSchema>;

export const CAMPAIGN_LAND_RECIPIENT_LABELS: Record<CampaignLandRecipient, string> = {
  institution: "Landesregierung oder Senat",
  head: "Regierungschef:in",
  inneres: "Innenminister:in",
  bildung: "Bildungsminister:in",
};
export const campaignTargetPoliticianIdsSchema = z
  .array(z.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, "Eine Person darf nur einmal ausgewählt werden.")
  .default([]);
export const campaignTargetSchema = z
  .object({
    targetLevel: campaignTargetLevelSchema,
    targetState: campaignTargetStateSchema.nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.targetLevel !== "Land" && value.targetState !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetState"],
        message: "Ein Bundesland ist nur bei Landeskampagnen erlaubt.",
      });
    }
  });
export const campaignModerationStatusSchema = z.enum(MODERATION_STATUSES);
export const campaignTokenKindSchema = z.enum(CAMPAIGN_TOKEN_KINDS);
export const campaignRevisionReasonSchema = z.enum(REVISION_REASONS);

export const campaignSlugSchema = z
  .string()
  .trim()
  .transform(normalizeCampaignSlug)
  .refine(isValidCampaignSlug, "Ungültiger Kampagnen-Slug.")
  .refine((slug) => !isReservedCampaignSlug(slug), "Reservierter Kampagnen-Slug.");

export const campaignExternalUrlSchema = z
  .string()
  .trim()
  .url("Bitte gib eine gültige Adresse ein.")
  .max(500)
  .refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  }, "Bitte gib eine http(s)-Adresse ein.");

export const campaignPublicFieldsSchema = z.object({
  title: z.string().trim().min(3).max(120),
  issueText: z.string().trim().min(20).max(4000),
  description: z.string().trim().max(400).optional().nullable(),
  creatorName: z.string().trim().max(120).optional().nullable(),
  externalUrl: campaignExternalUrlSchema.optional().nullable(),
  logoPath: z.string().trim().max(500).optional().nullable(),
});

export const createCampaignSchema = campaignPublicFieldsSchema
  .extend({
    slug: campaignSlugSchema,
    creatorEmail: z.string().trim().toLowerCase().email().max(200),
    moderationStatus: campaignModerationStatusSchema.default("pending"),
    moderationCategories: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
    targetLevel: campaignTargetLevelSchema.default("Bund"),
    targetState: campaignTargetStateSchema.nullable().default(null),
    landRecipient: campaignLandRecipientSchema.nullable().default(null),
    targetRecipient: campaignFixedRecipientSchema.nullable().default(null),
    targetPoliticianIds: campaignTargetPoliticianIdsSchema,
    endsAt: z.string().datetime().nullable().default(null),
    milestoneMailsEnabled: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.targetLevel !== "Land" && value.targetState !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetState"],
        message: "Ein Bundesland ist nur bei Landeskampagnen erlaubt.",
      });
    }
    if (value.landRecipient && value.targetLevel !== "Land") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["landRecipient"],
        message: "Diese Empfängerauswahl ist nur bei Landeskampagnen erlaubt.",
      });
    }
    if (value.targetPoliticianIds.length > 0 && value.targetLevel !== "Bund") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetPoliticianIds"],
        message: "Bestimmte MdBs können nur bei Bundestagskampagnen ausgewählt werden.",
      });
    }
    if (value.targetLevel === "Fixed" && !value.targetRecipient) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetRecipient"],
        message: "Bitte gib den festen Empfänger vollständig ein.",
      });
    }
    if (value.targetLevel !== "Fixed" && value.targetRecipient) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetRecipient"],
        message: "Eine feste Adresse ist nur für feste Kampagnenempfänger erlaubt.",
      });
    }
  });

export const updateCampaignTargetSchema = campaignTargetPoliticianIdsSchema.optional();

export const updateCampaignPublicFieldsSchema = campaignPublicFieldsSchema
  .extend({
    targetLevel: campaignTargetLevelSchema.optional(),
    targetState: campaignTargetStateSchema.nullable().optional(),
    landRecipient: campaignLandRecipientSchema.nullable().optional(),
    targetRecipient: campaignFixedRecipientSchema.nullable().optional(),
    targetPoliticianIds: campaignTargetPoliticianIdsSchema.optional(),
    issueTextAlternatives: campaignIssueAlternativesSchema.optional(),
    personalHooks: campaignPersonalHooksSchema.optional(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Keine Änderungen übergeben.");

export type CampaignPublicFieldsInput = z.input<typeof campaignPublicFieldsSchema>;
export type CreateCampaignInput = z.input<typeof createCampaignSchema>;
export type UpdateCampaignPublicFieldsInput = z.input<
  typeof updateCampaignPublicFieldsSchema
>;

export type Campaign = {
  id: string;
  slug: string;
  creatorEmail: string;
  title: string;
  issueText: string;
  issueTextAlternatives?: string[];
  issueTextAlternativesBase?: string | null;
  /** Bis zu 3 Aufhänger für "Bist du selbst betroffen?". Fehlt oder leer: allgemeine Vorschläge. */
  personalHooks?: string[];
  description: string | null;
  creatorName: string | null;
  externalUrl: string | null;
  logoPath: string | null;
  status: CampaignStatus;
  moderationStatus: CampaignModerationStatus;
  moderationCategories: string[];
  targetLevel: CampaignTargetLevel;
  targetState: BundeslandKey | null;
  landRecipient?: CampaignLandRecipient | null;
  /** Nur Land mit land_recipient institution/head: weitere Länder, die zusätzlich zum eigenen Land wählbar sind. */
  extraStates?: BundeslandKey[];
  /** Nur Land mit land_recipient institution/head: Länder, deren eigene Landesregierung nicht angeboten wird. */
  excludedStates?: BundeslandKey[];
  targetRecipient: CampaignFixedRecipient | null;
  targetPoliticianIds: number[];
  /** Nur Bund: Parteien, deren MdBs infrage kommen (exakte Politician.party-Strings). */
  targetParties?: string[];
  /** Nur Bund: fester Empfänger, wenn die PLZ keinen lokalen MdB aus der Regel hat. */
  backupRecipient?: CampaignFixedRecipient | null;
  /** Internes, beim Speichern der Kampagne ermitteltes Statistik-Signal. */
  topic?: TopicSignal | null;
  /** Optionales Kampagnenende (ISO). Fehlt oder null: läuft ohne festes Ende. */
  endsAt?: string | null;
  /** Briefstufen für Meilenstein-Mails an den Ersteller. Fehlt: Standardstufen. */
  milestones?: number[];
  /** Schalter des Erstellers für Meilenstein-Mails. Fehlt: an. */
  milestoneMailsEnabled?: boolean;
  emailVerifiedAt: string | null;
  activatedAt: string | null;
  pausedAt: string | null;
  archivedAt: string | null;
  lastPublishedRevisionId: string | null;
  letterCount: number;
  createdAt: string;
  updatedAt: string;
};

export function isCampaignTargetLocked(
  campaign: Pick<Campaign, "activatedAt">
): boolean {
  return campaign.activatedAt !== null;
}

// Liest Partei-Regel und Ersatz-Empfänger aus der Zeile. Ein Tippfehler im SQL darf
// die Kampagnenseite nicht lahmlegen: ungültiger Ersatz-Empfänger wird zu null.
export function parseCampaignPartyRule(row: {
  target_level?: string | null;
  target_parties?: unknown;
  backup_recipient?: unknown;
}): { targetParties: string[]; backupRecipient: CampaignFixedRecipient | null } {
  if ((row.target_level ?? "Bund") !== "Bund") {
    return { targetParties: [], backupRecipient: null };
  }
  const targetParties = Array.isArray(row.target_parties)
    ? row.target_parties
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : [];
  let backupRecipient: CampaignFixedRecipient | null = null;
  if (row.backup_recipient != null) {
    const parsed = campaignFixedRecipientSchema.safeParse(row.backup_recipient);
    if (parsed.success) {
      backupRecipient = parsed.data;
    } else {
      console.error("Ersatz-Empfänger der Kampagne ist ungültig und wird ignoriert.");
    }
  }
  return { targetParties, backupRecipient };
}

// Liest Zusatz-Länder und ausgeschlossene Länder aus der Zeile. Ein Tippfehler im SQL
// darf die Kampagnenseite nicht lahmlegen: ungültige und doppelte Keys fallen weg,
// ein Key in beiden Listen zählt nur als ausgeschlossen.
export function parseCampaignLandStates(row: {
  target_level?: string | null;
  extra_states?: unknown;
  excluded_states?: unknown;
}): { extraStates: BundeslandKey[]; excludedStates: BundeslandKey[] } {
  if (row.target_level !== "Land") return { extraStates: [], excludedStates: [] };
  const parseKeys = (value: unknown): BundeslandKey[] => {
    if (!Array.isArray(value)) return [];
    const keys: BundeslandKey[] = [];
    for (const item of value) {
      const parsed = campaignTargetStateSchema.safeParse(item);
      if (parsed.success && !keys.includes(parsed.data)) keys.push(parsed.data);
    }
    return keys;
  };
  const excludedStates = parseKeys(row.excluded_states);
  const extraStates = parseKeys(row.extra_states).filter((key) => !excludedStates.includes(key));
  return { extraStates, excludedStates };
}

export function parseCampaignTopic(row: {
  topic_categories?: unknown;
  topic_labels?: unknown;
  topic_taxonomy_version?: unknown;
  topic_model?: unknown;
}): TopicSignal | null {
  const parsed = TopicSignalWithMetadataSchema.safeParse({
    topicCategories: row.topic_categories,
    topicLabels: row.topic_labels,
    topicTaxonomyVersion: row.topic_taxonomy_version,
    topicSource: "campaign",
    topicModel: row.topic_model,
  });
  return parsed.success ? parsed.data : null;
}

export type CampaignRevision = {
  id: string;
  campaignId: string;
  snapshotReason: CampaignRevisionReason;
  title: string;
  issueText: string;
  issueTextAlternatives?: string[];
  issueTextAlternativesBase?: string | null;
  description: string | null;
  creatorName: string | null;
  externalUrl: string | null;
  moderationStatus: CampaignModerationStatus;
  moderationCategories: string[];
  targetLevel: CampaignTargetLevel;
  targetState: BundeslandKey | null;
  landRecipient?: CampaignLandRecipient | null;
  targetRecipient: CampaignFixedRecipient | null;
  targetPoliticianIds: number[];
  createdAt: string;
};

export type CampaignTokenRecord = {
  id: string;
  campaignId: string;
  kind: CampaignTokenKind;
  tokenHash: string;
  recipientEmail: string | null;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
};
