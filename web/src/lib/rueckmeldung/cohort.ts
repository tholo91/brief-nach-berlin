export const LASTCALL_COHORT = "lastcall_2026_10";
export const LASTCALL_COHORT_2026_11 = "lastcall_2026_11";
export const LASTCALL_COHORT_2026_12 = "lastcall_2026_12";
export const LASTCALL_COHORT_2027_01 = "lastcall_2027_01";
export const OUTCOME_COHORTS = [
  LASTCALL_COHORT,
  LASTCALL_COHORT_2026_11,
  LASTCALL_COHORT_2026_12,
  LASTCALL_COHORT_2027_01,
] as const;
export type OutcomeCohort = (typeof OUTCOME_COHORTS)[number];
// 13 Aug 2026 00:00 in Europe/Berlin, expressed as UTC for Supabase filtering.
export const LASTCALL_CUTOFF_UTC = "2026-08-12T22:00:00.000Z";

export const LASTCALL_TEST_EMAILS = new Set([
  "brief-nach-berlin@posteo.de",
  "tholorenz@posteo.de",
  "thomas-lorenz@posteo.de",
  "thomas_lorenz@posteo.de",
]);

// Last-Call-Mail vom 14.10.2026, 09:07 Europe/Berlin (07:07 UTC).
export const LASTCALL_SENT_AT = "2026-10-14T07:07:00.000Z";
export const LASTCALL_SENT_COUNT = 335;
// Aus dem Brevo-Bericht (scripts/brevo-lastcall-stats.ts, Stand 01.12.2026), nicht aus der Datenbank gelesen.
export const LASTCALL_DELIVERED_COUNT = 330;
export const LASTCALL_LETTER_WINDOW_LABEL = "April bis 12.08.2026";

export type OutcomeRound = {
  cohort: string;
  label: string;
  sentAt: string;
  sentCount: number;
  deliveredCount: number;
  letterWindowLabel: string;
};

// Checkliste für eine weitere Runde (z. B. lastcall_2027_02):
// 1. Eintrag in OUTCOME_COHORTS und OUTCOME_ROUNDS, dazu ein Eintrag in LASTCALL_ROUND_CONFIG
//    (excludeJournalFiles listet die Journale aller früheren Runden) und ACTIVE_LASTCALL_COHORT umstellen.
// 2. Migration mit der nächsten freien Nummer, die den Cohort-CHECK und die Allowlist in
//    submit_letter_outcome erweitert (Funktionskörper aus der Migration der Vorrunde kopieren).
//    Dieselbe Migration ersetzt auch public.letter_outcome_levels (aus der neuesten Migration kopieren,
//    die sie definiert, derzeit 050) um eine Fensterzeile für die neue Runde, gleich ihrem
//    LASTCALL_ROUND_CONFIG-Eintrag.
// 3. Nach dem Versand sentAt (ISO), sentCount und deliveredCount der Runde eintragen
//    (deliveredCount per `npm exec -- tsx scripts/brevo-lastcall-stats.ts JJJJ-MM-TT`), erst dann zeigt /stats sie.
export const OUTCOME_ROUNDS: readonly OutcomeRound[] = [
  {
    cohort: LASTCALL_COHORT,
    label: "Runde Oktober 2026",
    sentAt: LASTCALL_SENT_AT,
    sentCount: LASTCALL_SENT_COUNT,
    deliveredCount: LASTCALL_DELIVERED_COUNT,
    letterWindowLabel: LASTCALL_LETTER_WINDOW_LABEL,
  },
  {
    cohort: LASTCALL_COHORT_2026_11,
    label: "Runde November 2026",
    // Versendet am 16.11.2026, 17:53 Europe/Berlin (16:53 UTC).
    sentAt: "2026-11-16T16:53:00.000Z",
    sentCount: 184,
    deliveredCount: 184, // laut Brevo-Bericht (scripts/brevo-lastcall-stats.ts), 0 Bounces
    letterWindowLabel: "13.08. bis 30.09.2026",
  },
  {
    cohort: LASTCALL_COHORT_2026_12,
    label: "Runde Dezember 2026",
    // Versendet am 05.12.2026, ca. 10:32 Europe/Berlin (09:32 UTC).
    sentAt: "2026-12-05T09:32:00.000Z",
    sentCount: 850,
    deliveredCount: 836, // laut Brevo-Bericht am Versandtag: 13 blockiert, 1 Soft Bounce
    letterWindowLabel: "01.10. bis 31.10.2026",
  },
  {
    cohort: LASTCALL_COHORT_2027_01,
    label: "Runde Januar 2027",
    // Versendet am 02.01.2027, 10:22 Europe/Berlin (09:22 UTC).
    sentAt: "2027-01-02T09:22:00.000Z",
    sentCount: 50,
    deliveredCount: 47, // laut Brevo-Bericht kurz nach dem Versand, 0 Bounces
    letterWindowLabel: "01.11. bis 30.11.2026",
  },
];

/** Die einzigen Runden, die /stats zeigt: bereits versendet (sentCount > 0). */
export function sentOutcomeRounds(): OutcomeRound[] {
  return OUTCOME_ROUNDS.filter((round) => round.sentCount > 0);
}

/** PostgREST-In-Liste ("a","b") aller Testadressen für `.not("email", "in", ...)`. */
export function testEmailExclusionList(): string {
  const quoted = [...LASTCALL_TEST_EMAILS].sort().map((email) => `"${email}"`);
  return `(${quoted.join(",")})`;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export type LastcallRoundConfig = {
  csvFile: string;
  journalFile: string;
  /** Inklusive Untergrenze (UTC) für reviews.created_at; null = keine. */
  reviewsFromUtc: string | null;
  /** Exklusive Obergrenze (UTC) für reviews.created_at. */
  reviewsBeforeUtc: string;
  includeMayList: boolean;
  /** Versandjournale früherer Runden: deren Adressen werden nicht erneut angeschrieben. */
  excludeJournalFiles: readonly string[];
};

export const LASTCALL_ROUND_CONFIG: Record<OutcomeCohort, LastcallRoundConfig> = {
  [LASTCALL_COHORT]: {
    csvFile: ".lastcall-cohort.csv",
    journalFile: ".lastcall-send-journal.json",
    reviewsFromUtc: null,
    reviewsBeforeUtc: LASTCALL_CUTOFF_UTC,
    includeMayList: true,
    excludeJournalFiles: [],
  },
  [LASTCALL_COHORT_2026_11]: {
    csvFile: ".lastcall-cohort-2026-11.csv",
    journalFile: ".lastcall-send-journal-2026-11.json",
    // 13.08.2026 00:00 bis 30.09.2026 24:00 Europe/Berlin (Sommerzeit, UTC+2).
    reviewsFromUtc: LASTCALL_CUTOFF_UTC,
    reviewsBeforeUtc: "2026-09-30T22:00:00.000Z",
    includeMayList: false,
    excludeJournalFiles: [".lastcall-send-journal.json"],
  },
  [LASTCALL_COHORT_2026_12]: {
    csvFile: ".lastcall-cohort-2026-12.csv",
    journalFile: ".lastcall-send-journal-2026-12.json",
    // 01.10.2026 00:00 bis 31.10.2026 24:00 Europe/Berlin (Sommerzeit bis 25.10., danach Winterzeit UTC+1)
    reviewsFromUtc: "2026-09-30T22:00:00.000Z",
    reviewsBeforeUtc: "2026-10-31T23:00:00.000Z",
    includeMayList: false,
    excludeJournalFiles: [".lastcall-send-journal.json", ".lastcall-send-journal-2026-11.json"],
  },
  [LASTCALL_COHORT_2027_01]: {
    csvFile: ".lastcall-cohort-2027-01.csv",
    journalFile: ".lastcall-send-journal-2027-01.json",
    // 01.11.2026 00:00 bis 30.11.2026 24:00 Europe/Berlin (Winterzeit, UTC+1).
    reviewsFromUtc: "2026-10-31T23:00:00.000Z",
    reviewsBeforeUtc: "2026-11-30T23:00:00.000Z",
    includeMayList: false,
    excludeJournalFiles: [
      ".lastcall-send-journal.json",
      ".lastcall-send-journal-2026-11.json",
      ".lastcall-send-journal-2026-12.json",
    ],
  },
};

/** Einziger Schalter für Export und Versand: welche Runde gerade vorbereitet wird. */
export const ACTIVE_LASTCALL_COHORT: OutcomeCohort = LASTCALL_COHORT_2027_01;

export function buildLastcallCohort(
  reviewEmails: string[],
  mayEmails: string[] = [],
  alreadyMailed: Iterable<string> = [],
): {
  emails: string[];
  reviewCount: number;
  mayCount: number;
  duplicateCount: number;
  invalidCount: number;
  testExcludedCount: number;
  alreadyMailedCount: number;
} {
  const mailed = new Set<string>();
  for (const value of alreadyMailed) {
    const email = normalizeEmail(value);
    if (email) mailed.add(email);
  }
  const emails = new Set<string>();
  const mailedDropped = new Set<string>();
  let reviewCount = 0;
  let mayCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;
  let testExcludedCount = 0;
  for (const [source, values] of [["review", reviewEmails], ["may", mayEmails]] as const) {
    const sourceSeen = new Set<string>();
    for (const value of values) {
      const email = normalizeEmail(value);
      if (!email) { invalidCount++; continue; }
      if (LASTCALL_TEST_EMAILS.has(email)) { testExcludedCount++; continue; }
      if (sourceSeen.has(email)) { duplicateCount++; continue; }
      sourceSeen.add(email);
      if (mailed.has(email)) { mailedDropped.add(email); continue; }
      if (emails.has(email)) { duplicateCount++; continue; }
      emails.add(email);
      if (source === "review") reviewCount++;
      else mayCount++;
    }
  }
  return {
    emails: [...emails].sort(),
    reviewCount,
    mayCount,
    duplicateCount,
    invalidCount,
    testExcludedCount,
    alreadyMailedCount: mailedDropped.size,
  };
}

const MONTH_NAMES = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
] as const;

const BERLIN_MONTH_PARTS = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "numeric",
});

type YearMonth = { year: number; month: number };

function monthIndex(value: YearMonth): number {
  return value.year * 12 + (value.month - 1);
}

function berlinYearMonth(iso: string): YearMonth | null {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return null;
  const parts = BERLIN_MONTH_PARTS.formatToParts(new Date(time));
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  return Number.isFinite(year) && Number.isFinite(month) ? { year, month } : null;
}

/** "Oktober 2026" für einen ISO-Zeitpunkt (Europe/Berlin). */
export function monthYearLabel(iso: string): string | null {
  const value = berlinYearMonth(iso);
  return value ? `${MONTH_NAMES[value.month - 1]} ${value.year}` : null;
}

function spanLabel(from: YearMonth, to: YearMonth): string {
  const start = monthIndex(from) <= monthIndex(to) ? from : to;
  const end = monthIndex(from) <= monthIndex(to) ? to : from;
  if (monthIndex(start) === monthIndex(end)) return `${MONTH_NAMES[end.month - 1]} ${end.year}`;
  if (start.year === end.year) return `${MONTH_NAMES[start.month - 1]} bis ${MONTH_NAMES[end.month - 1]} ${end.year}`;
  return `${MONTH_NAMES[start.month - 1]} ${start.year} bis ${MONTH_NAMES[end.month - 1]} ${end.year}`;
}

/** Monat des Briefzeitraums aus letterWindowLabel ("April bis 12.08.2026", "01.10. bis 31.10.2026"). */
function letterWindowSpan(windowLabel: string): { from: YearMonth; to: YearMonth } | null {
  const end = windowLabel.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/);
  if (!end) return null;
  const to = { year: Number(end[3]), month: Number(end[2]) };
  const startName = MONTH_NAMES.findIndex((name) => windowLabel.startsWith(name));
  const startNumeric = windowLabel.match(/^(\d{1,2})\.(\d{1,2})\./);
  const startMonth = startName >= 0 ? startName + 1 : startNumeric ? Number(startNumeric[2]) : to.month;
  return { from: { year: to.year, month: startMonth }, to };
}

/**
 * Datiert Briefzeitraum und Befragungsmonat getrennt, z. B.
 * "Briefe aus Oktober 2026 · nachgefragt im Dezember 2026". Mehrere Befragungen
 * ergeben eine Spanne ("Briefe aus April bis Oktober 2026 · nachgefragt von Oktober bis Dezember 2026").
 */
export function outcomePeriodLabel(
  rounds: ReadonlyArray<Pick<OutcomeRound, "sentAt" | "letterWindowLabel">>,
): string | null {
  const letterSpans = rounds.map((round) => letterWindowSpan(round.letterWindowLabel));
  const surveyMonths = rounds.map((round) => berlinYearMonth(round.sentAt));
  if (letterSpans.some((span) => !span) || surveyMonths.some((month) => !month) || rounds.length === 0) return null;
  const spans = letterSpans as { from: YearMonth; to: YearMonth }[];
  const months = surveyMonths as YearMonth[];
  const byIndex = (a: YearMonth, b: YearMonth) => monthIndex(a) - monthIndex(b);
  const letterFrom = spans.map((span) => span.from).sort(byIndex)[0];
  const letterTo = spans.map((span) => span.to).sort(byIndex).reverse()[0];
  const sortedMonths = [...months].sort(byIndex);
  const surveyFrom = sortedMonths[0];
  const surveyTo = sortedMonths[sortedMonths.length - 1];
  const surveyText = monthIndex(surveyFrom) === monthIndex(surveyTo)
    ? `nachgefragt im ${spanLabel(surveyFrom, surveyTo)}`
    : `nachgefragt von ${spanLabel(surveyFrom, surveyTo)}`;
  return `Briefe aus ${spanLabel(letterFrom, letterTo)} · ${surveyText}`;
}

/** Presse-Fassung eines Befragungsnamens ohne das Wort "Runde": "Runde Oktober 2026" -> "Nachbefragung Oktober 2026". */
export function pressRoundLabel(label: string): string {
  return label.replace(/^Runde\s+/, "Nachbefragung ");
}
