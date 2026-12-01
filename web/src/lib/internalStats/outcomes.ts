import type { OutcomeRound } from "@/lib/rueckmeldung/cohort";
import {
  POLITICAL_SELF_EFFICACY_VALUES,
  type PoliticalSelfEfficacy,
} from "@/lib/feedback/politicalActivation";
import {
  EXPECTATION_VALUES,
  LETTER_SENT_VALUES,
  NOT_SENT_REASON_VALUES,
  OUTCOME_ENTRY_CHOICES,
  REPLY_ADDRESSED_VALUES,
  REPLY_CHANNEL_VALUES,
  REPLY_FEELING_VALUES,
  SENT_METHOD_VALUES,
  WRITE_AGAIN_VALUES,
  type SentMethod,
} from "@/lib/rueckmeldung/schema";
import { POLITICAL_LEVELS, type InternalReviewRow } from "./aggregate";

type LetterSent = (typeof LETTER_SENT_VALUES)[number];
type NotSentReason = (typeof NOT_SENT_REASON_VALUES)[number];
type ReplyChannel = (typeof REPLY_CHANNEL_VALUES)[number];
type ReplyAddressed = (typeof REPLY_ADDRESSED_VALUES)[number];
type ReplyFeeling = (typeof REPLY_FEELING_VALUES)[number];
type Expectation = (typeof EXPECTATION_VALUES)[number];
type WriteAgain = (typeof WRITE_AGAIN_VALUES)[number];

/** Spalten aus letter_outcomes. Die E-Mail-Adresse wird bewusst nie gelesen. */
export type InternalOutcomeRow = {
  id?: string | number | null;
  cohort: string | null;
  created_at: string | null;
  completed: boolean | null;
  completed_at: string | null;
  entry_choice: string | null;
  letter_sent: string | null;
  not_sent_reason: string | null;
  reply_channels: string[] | null;
  reply_addressed: string | null;
  reply_feeling: string | null;
  expectation: string | null;
  political_self_efficacy: string | null;
  write_again: string | null;
  body: string | null;
  consent: boolean | null;
  display_name: string | null;
  call_ok: boolean | null;
  /** Migration 047: Ebenen der eigenen Briefe aus den Bewertungen; NULL = nicht ermittelt. */
  letter_levels?: string[] | null;
};

export const OUTCOME_ROW_COLUMNS = [
  "id",
  "cohort",
  "created_at",
  "completed",
  "completed_at",
  "entry_choice",
  "letter_sent",
  "not_sent_reason",
  "reply_channels",
  "reply_addressed",
  "reply_feeling",
  "expectation",
  "political_self_efficacy",
  "write_again",
  "body",
  "consent",
  "display_name",
  "call_ok",
  "letter_levels",
] as const;

/** Aggregate inputs for the press view. Never includes free text or identity fields. */
export const PRESS_OUTCOME_ROW_COLUMNS = [
  "cohort",
  "created_at",
  "completed",
  "entry_choice",
  "letter_sent",
  "reply_channels",
  "political_self_efficacy",
  "write_again",
] as const;

export const OUTCOME_LABELS: {
  letterSent: Record<LetterSent, string>;
  notSentReason: Record<NotSentReason, string>;
  replyChannel: Record<ReplyChannel, string>;
  replyAddressed: Record<ReplyAddressed, string>;
  replyFeeling: Record<ReplyFeeling, string>;
  expectation: Record<Expectation, string>;
  writeAgain: Record<WriteAgain, string>;
} = {
  letterSent: {
    handwritten: "Von Hand geschrieben",
    typed: "Getippt oder ausgedruckt (alter Wert)",
    printed: "Getippt und ausgedruckt",
    email: "Per E-Mail",
    not_sent: "Nein",
  },
  notSentReason: {
    no_time: "Keine Zeit",
    postage_or_address: "Briefmarke oder Adresse",
    doubt: "Zweifel, ob es was bringt",
    forgot: "Vergessen",
    other: "Anderes",
  },
  replyChannel: {
    letter: "Brief",
    email: "E-Mail",
    phone: "Anruf",
    callback: "Bitte um Rückruf",
    meeting: "Termin oder Einladung",
    acknowledgement: "Nur Eingangsbestätigung",
    none: "Noch nichts",
  },
  replyAddressed: {
    concrete: "Ja, konkret",
    partly: "Teilweise",
    generic: "Eher allgemein",
  },
  replyFeeling: {
    positive_surprise: "Positiv überrascht",
    glad_someone_answered: "Hatte mehr erwartet, finde es aber gut, dass sich jemand gemeldet hat",
    as_expected: "Ungefähr so, wie ich es erwartet hatte",
    disappointing: "Eher enttäuschend",
  },
  expectation: {
    answer: "Eine Antwort",
    read: "Dass es gelesen wird",
    said_it: "Es einmal gesagt zu haben",
    nothing_specific: "Nichts Bestimmtes",
  },
  writeAgain: {
    already_did: "Hab ich schon",
    yes: "Ja, gern",
    maybe: "Vielleicht",
    rather_not: "Eher nicht",
  },
};

/**
 * Von Thomas ausgewählte Zitate (Zeilen-IDs aus letter_outcomes, freigegeben am
 * 03.11.2026); nur Zeilen mit Freigabe und Text werden je angezeigt.
 */
export const FEATURED_OUTCOME_QUOTES: readonly string[] = [
  "733ec28b-09f2-444a-aae8-b61cf7b40588",
  "9571490f-76ae-425a-860a-e7638b78fa87",
  "c7f6053a-555b-44b1-9625-dc290652c43d",
];

export type OutcomeFreeText = {
  id?: string;
  text: string;
  consent: boolean;
  displayName: string | null;
  day: string | null;
};

export const OUTCOME_LEVEL_GROUPS = [...POLITICAL_LEVELS, "mehrere", "unbekannt"] as const;
export type OutcomeLevelGroup = (typeof OUTCOME_LEVEL_GROUPS)[number];

/** Eine Ebene, mehrere Ebenen oder unbekannt (NULL, leer, nur ungültige Werte). */
export function letterLevelGroup(
  levels: readonly string[] | null | undefined,
): OutcomeLevelGroup {
  const known = POLITICAL_LEVELS.filter((level) => levels?.includes(level));
  if (known.length === 0) return "unbekannt";
  if (known.length === 1) return known[0];
  return "mehrere";
}

export type OutcomeLevelBreakdown = {
  respondents: number;
  sent: number;
  replied: number;
  writeAgainBase: number;
  writeAgainPositive: number;
  efficacyBase: number;
  efficacyPositive: number;
};

export type OutcomeRoundStats = {
  cohort: string;
  label: string;
  sentAt: string;
  sentCount: number;
  deliveredCount: number;
  letterWindowLabel: string;
  respondentCount: number;
  completedCount: number;
  path: {
    delivered: number;
    responded: number;
    sent: number;
    sentHandwritten: number;
    sentTyped: number;
    sentPrinted: number;
    sentEmail: number;
    sentMethodUnknown: number;
    notSent: number;
    replied: number;
    concrete: number;
    addressedBase: number;
  };
  returnDayCounts: Record<string, number>;
  replyRateByMethod: Record<SentMethod, { sent: number; replied: number }>;
  channelCounts: Record<ReplyChannel, number>;
  channelBase: number;
  addressedCounts: Record<ReplyAddressed, number>;
  addressedBase: number;
  replyFeelingCounts: Record<ReplyFeeling, number>;
  replyFeelingBase: number;
  feelingByAddressed: Record<ReplyAddressed, { total: number; counts: Record<ReplyFeeling, number> }>;
  notSentReasonCounts: Record<NotSentReason, number>;
  notSentReasonBase: number;
  expectationVsResult: Record<Expectation, { total: number; replied: number }>;
  expectationBase: number;
  writeAgainCounts: Record<WriteAgain, number>;
  writeAgainBase: number;
  selfEfficacy: {
    outcomes: Record<PoliticalSelfEfficacy, number>;
    outcomesBase: number;
    reviews: Record<PoliticalSelfEfficacy, number>;
    reviewsBase: number;
    reviewsSince: string | null;
  };
  efficacyByReply: {
    withReply: { positive: number; base: number };
    withoutReply: { positive: number; base: number };
  };
  freeTexts: OutcomeFreeText[];
  callOkCount: number;
  byLevel: Record<OutcomeLevelGroup, OutcomeLevelBreakdown>;
};

const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function isOneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

function zeroRecord<T extends string>(values: readonly T[]): Record<T, number> {
  return Object.fromEntries(values.map((value) => [value, 0])) as Record<T, number>;
}

function emptyExpectationVsResult(): Record<
  Expectation,
  { total: number; replied: number }
> {
  return Object.fromEntries(
    EXPECTATION_VALUES.map((value) => [value, { total: 0, replied: 0 }]),
  ) as Record<Expectation, { total: number; replied: number }>;
}

function emptyFeelingByAddressed(): Record<
  ReplyAddressed,
  { total: number; counts: Record<ReplyFeeling, number> }
> {
  return Object.fromEntries(
    REPLY_ADDRESSED_VALUES.map((value) => [
      value,
      { total: 0, counts: zeroRecord(REPLY_FEELING_VALUES) },
    ]),
  ) as Record<ReplyAddressed, { total: number; counts: Record<ReplyFeeling, number> }>;
}

function emptyOutcomeRoundStats(
  round: OutcomeRound,
  returnDayCounts: Record<string, number>,
): OutcomeRoundStats {
  return {
    cohort: round.cohort,
    label: round.label,
    sentAt: round.sentAt,
    sentCount: round.sentCount,
    deliveredCount: round.deliveredCount,
    letterWindowLabel: round.letterWindowLabel,
    respondentCount: 0,
    completedCount: 0,
    path: {
      delivered: round.deliveredCount,
      responded: 0,
      sent: 0,
      sentHandwritten: 0,
      sentTyped: 0,
      sentPrinted: 0,
      sentEmail: 0,
      sentMethodUnknown: 0,
      notSent: 0,
      replied: 0,
      concrete: 0,
      addressedBase: 0,
    },
    returnDayCounts,
    replyRateByMethod: Object.fromEntries(
      SENT_METHOD_VALUES.map((value) => [value, { sent: 0, replied: 0 }]),
    ) as Record<SentMethod, { sent: number; replied: number }>,
    channelCounts: zeroRecord(REPLY_CHANNEL_VALUES),
    channelBase: 0,
    addressedCounts: zeroRecord(REPLY_ADDRESSED_VALUES),
    addressedBase: 0,
    replyFeelingCounts: zeroRecord(REPLY_FEELING_VALUES),
    replyFeelingBase: 0,
    feelingByAddressed: emptyFeelingByAddressed(),
    notSentReasonCounts: zeroRecord(NOT_SENT_REASON_VALUES),
    notSentReasonBase: 0,
    expectationVsResult: emptyExpectationVsResult(),
    expectationBase: 0,
    writeAgainCounts: zeroRecord(WRITE_AGAIN_VALUES),
    writeAgainBase: 0,
    selfEfficacy: {
      outcomes: zeroRecord(POLITICAL_SELF_EFFICACY_VALUES),
      outcomesBase: 0,
      reviews: zeroRecord(POLITICAL_SELF_EFFICACY_VALUES),
      reviewsBase: 0,
      reviewsSince: null,
    },
    efficacyByReply: {
      withReply: { positive: 0, base: 0 },
      withoutReply: { positive: 0, base: 0 },
    },
    freeTexts: [],
    callOkCount: 0,
    byLevel: Object.fromEntries(
      OUTCOME_LEVEL_GROUPS.map((group) => [
        group,
        {
          respondents: 0,
          sent: 0,
          replied: 0,
          writeAgainBase: 0,
          writeAgainPositive: 0,
          efficacyBase: 0,
          efficacyPositive: 0,
        },
      ]),
    ) as Record<OutcomeLevelGroup, OutcomeLevelBreakdown>,
  };
}

function zeroFilledDays(fromIso: string, toIso: string): Record<string, number> {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  const result: Record<string, number> = {};
  if (!Number.isFinite(from) || !Number.isFinite(to)) return result;
  const start = Math.floor(from / DAY_MS) * DAY_MS;
  const end = Math.floor(to / DAY_MS) * DAY_MS;
  for (let time = start; time <= end; time += DAY_MS) {
    result[new Date(time).toISOString().slice(0, 10)] = 0;
  }
  return result;
}

function validChannels(row: InternalOutcomeRow): ReplyChannel[] {
  const channels = (row.reply_channels ?? []).filter((value): value is ReplyChannel =>
    isOneOf(REPLY_CHANNEL_VALUES, value),
  );
  return [...new Set(channels)];
}

function trimmedOrNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

function timeOf(row: InternalOutcomeRow): number {
  const parsed = Date.parse(row.completed_at ?? row.created_at ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Zählt die Rückmeldungen einer Runde. Der Klick in der Mail entscheidet die
 * Hauptfrage, ein fertiges Formular geht vor. Alle Details kommen nur aus
 * fertigen Formularen. Outcomes und Reviews werden nie über Personen verknüpft.
 */
export function aggregateOutcomes(
  rows: InternalOutcomeRow[],
  reviewRows: InternalReviewRow[],
  round: OutcomeRound,
  fetchedAt: string,
): OutcomeRoundStats {
  const stats = emptyOutcomeRoundStats(
    round,
    zeroFilledDays(round.sentAt, fetchedAt),
  );
  const completedRows: InternalOutcomeRow[] = [];

  for (const row of rows) {
    if (row.cohort !== round.cohort) continue;
    const completed = row.completed === true;
    const formSent = completed && isOneOf(LETTER_SENT_VALUES, row.letter_sent);
    const click = isOneOf(OUTCOME_ENTRY_CHOICES, row.entry_choice)
      ? row.entry_choice
      : null;
    if (!formSent && !click) continue;

    stats.respondentCount += 1;
    const day = row.created_at?.slice(0, 10);
    if (day && DAY_KEY_PATTERN.test(day)) {
      stats.returnDayCounts[day] = (stats.returnDayCounts[day] ?? 0) + 1;
    }
    if (completed) {
      completedRows.push(row);
      stats.completedCount += 1;
    }

    const state = effectiveState(row, formSent, click);
    if (state.notSent) stats.path.notSent += 1;
    if (state.sent) stats.path.sent += 1;
    if (state.replied) stats.path.replied += 1;
    const levelBucket = stats.byLevel[letterLevelGroup(row.letter_levels)];
    levelBucket.respondents += 1;
    if (state.sent) levelBucket.sent += 1;
    if (state.replied) levelBucket.replied += 1;
    if (state.method === "handwritten") stats.path.sentHandwritten += 1;
    if (state.method === "typed") stats.path.sentTyped += 1;
    if (state.method === "printed") stats.path.sentPrinted += 1;
    if (state.method === "email") stats.path.sentEmail += 1;
  }
  stats.path.responded = stats.respondentCount;
  stats.path.sentMethodUnknown =
    stats.path.sent -
    stats.path.sentHandwritten -
    stats.path.sentTyped -
    stats.path.sentPrinted -
    stats.path.sentEmail;

  for (const row of completedRows) {
    const formSent = isOneOf(LETTER_SENT_VALUES, row.letter_sent);
    const click = isOneOf(OUTCOME_ENTRY_CHOICES, row.entry_choice)
      ? row.entry_choice
      : null;
    const state = effectiveState(row, formSent, click);
    const levelBucket = stats.byLevel[letterLevelGroup(row.letter_levels)];

    if (isOneOf(SENT_METHOD_VALUES, row.letter_sent)) {
      const bucket = stats.replyRateByMethod[row.letter_sent];
      bucket.sent += 1;
      if (state.replied) bucket.replied += 1;

      const channels = validChannels(row);
      if (channels.length > 0) {
        stats.channelBase += 1;
        for (const channel of channels) stats.channelCounts[channel] += 1;
      }
      // Nur wer den Brief abgeschickt hat: so ist der Wert mit den Reviews vergleichbar.
      if (isOneOf(POLITICAL_SELF_EFFICACY_VALUES, row.political_self_efficacy)) {
        stats.selfEfficacy.outcomesBase += 1;
        stats.selfEfficacy.outcomes[row.political_self_efficacy] += 1;
        levelBucket.efficacyBase += 1;
        if (
          row.political_self_efficacy === "clearly_yes" ||
          row.political_self_efficacy === "rather_yes"
        ) {
          levelBucket.efficacyPositive += 1;
        }

        const channels = validChannels(row);
        const hasNoReply = channels.includes("none");
        const hasReply = channels.some((channel) => channel !== "none");
        const efficacyGroup =
          hasNoReply === hasReply
            ? null
            : hasReply
              ? stats.efficacyByReply.withReply
              : stats.efficacyByReply.withoutReply;
        if (efficacyGroup) {
          efficacyGroup.base += 1;
          if (
            row.political_self_efficacy === "clearly_yes" ||
            row.political_self_efficacy === "rather_yes"
          ) {
            efficacyGroup.positive += 1;
          }
        }
      }
      if (isOneOf(REPLY_ADDRESSED_VALUES, row.reply_addressed)) {
        stats.addressedBase += 1;
        stats.addressedCounts[row.reply_addressed] += 1;
      }
      if (state.replied && isOneOf(REPLY_FEELING_VALUES, row.reply_feeling)) {
        stats.replyFeelingBase += 1;
        stats.replyFeelingCounts[row.reply_feeling] += 1;
        if (isOneOf(REPLY_ADDRESSED_VALUES, row.reply_addressed)) {
          const cell = stats.feelingByAddressed[row.reply_addressed];
          cell.total += 1;
          cell.counts[row.reply_feeling] += 1;
        }
      }
    }

    if (row.letter_sent === "not_sent" && isOneOf(NOT_SENT_REASON_VALUES, row.not_sent_reason)) {
      stats.notSentReasonBase += 1;
      stats.notSentReasonCounts[row.not_sent_reason] += 1;
    }

    if (isOneOf(EXPECTATION_VALUES, row.expectation)) {
      stats.expectationBase += 1;
      const entry = stats.expectationVsResult[row.expectation];
      entry.total += 1;
      if (state.replied) entry.replied += 1;
    }

    if (isOneOf(WRITE_AGAIN_VALUES, row.write_again)) {
      stats.writeAgainBase += 1;
      stats.writeAgainCounts[row.write_again] += 1;
      levelBucket.writeAgainBase += 1;
      if (row.write_again === "already_did" || row.write_again === "yes") {
        levelBucket.writeAgainPositive += 1;
      }
    }

    if (row.call_ok === true) stats.callOkCount += 1;
  }
  stats.path.addressedBase = stats.addressedBase;
  stats.path.concrete = stats.addressedCounts.concrete;

  // The reviews only ask this question since 06.09.2026, so the comparison uses every answered review.
  let earliestReview = Number.POSITIVE_INFINITY;
  for (const review of reviewRows) {
    if (!isOneOf(POLITICAL_SELF_EFFICACY_VALUES, review.political_self_efficacy)) continue;
    stats.selfEfficacy.reviewsBase += 1;
    stats.selfEfficacy.reviews[review.political_self_efficacy] += 1;
    const createdAt = Date.parse(review.created_at ?? "");
    if (Number.isFinite(createdAt) && createdAt < earliestReview) earliestReview = createdAt;
  }
  if (Number.isFinite(earliestReview)) stats.selfEfficacy.reviewsSince = new Date(earliestReview).toISOString();

  stats.freeTexts = completedRows
    .filter((row) => trimmedOrNull(row.body) !== null)
    .sort((a, b) => timeOf(b) - timeOf(a))
    .map((row) => {
      const consent = row.consent === true;
      const timestamp = row.completed_at ?? row.created_at;
      const day = timestamp?.slice(0, 10) ?? null;
      return {
        ...(row.id !== null && row.id !== undefined ? { id: String(row.id) } : {}),
        text: trimmedOrNull(row.body) as string,
        consent,
        displayName: consent ? trimmedOrNull(row.display_name) : null,
        day: day && DAY_KEY_PATTERN.test(day) ? day : null,
      };
    });

  return stats;
}

type EffectiveState = {
  sent: boolean;
  notSent: boolean;
  replied: boolean;
  method: SentMethod | null;
};

function effectiveState(
  row: InternalOutcomeRow,
  formSent: boolean,
  click: (typeof OUTCOME_ENTRY_CHOICES)[number] | null,
): EffectiveState {
  if (formSent) {
    if (row.letter_sent === "not_sent") {
      return { sent: false, notSent: true, replied: false, method: null };
    }
    const replied = validChannels(row).some((channel) => channel !== "none");
    return {
      sent: true,
      notSent: false,
      replied,
      method: isOneOf(SENT_METHOD_VALUES, row.letter_sent) ? row.letter_sent : null,
    };
  }
  if (click === "yes") return { sent: true, notSent: false, replied: true, method: null };
  if (click === "no") return { sent: true, notSent: false, replied: false, method: null };
  return { sent: false, notSent: click === "not_sent", replied: false, method: null };
}

export type FeaturedQuote = { id: string; text: string; name: string };

/** Nur freigegebene Texte mit Inhalt aus der Auswahlliste; ohne Anzeigename "anonym". */
export function featuredQuotes(
  rounds: readonly OutcomeRoundStats[],
  ids: readonly string[] = FEATURED_OUTCOME_QUOTES,
): FeaturedQuote[] {
  if (ids.length === 0) return [];
  const quotes: FeaturedQuote[] = [];
  for (const round of rounds) {
    for (const entry of round.freeTexts) {
      if (!entry.id || !ids.includes(entry.id)) continue;
      if (!entry.consent || entry.text.trim() === "") continue;
      quotes.push({ id: entry.id, text: entry.text, name: entry.displayName ?? "anonym" });
    }
  }
  return quotes.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
