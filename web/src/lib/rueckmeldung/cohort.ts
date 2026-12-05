export const LASTCALL_COHORT = "lastcall_2026_10";
export const LASTCALL_COHORT_2026_11 = "lastcall_2026_11";
export const LASTCALL_COHORT_2026_12 = "lastcall_2026_12";
export const OUTCOME_COHORTS = [
  LASTCALL_COHORT,
  LASTCALL_COHORT_2026_11,
  LASTCALL_COHORT_2026_12,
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

// Checkliste für eine weitere Runde (z. B. lastcall_2027_01):
// 1. Eintrag in OUTCOME_COHORTS und OUTCOME_ROUNDS, dazu ein Eintrag in LASTCALL_ROUND_CONFIG
//    (excludeJournalFiles listet die Journale aller früheren Runden) und ACTIVE_LASTCALL_COHORT umstellen.
// 2. Migration mit der nächsten freien Nummer, die den Cohort-CHECK und die Allowlist in
//    submit_letter_outcome erweitert (Funktionskörper aus der Migration der Vorrunde kopieren).
//    Dieselbe Migration ersetzt auch public.letter_outcome_levels (aus der neuesten Migration kopieren,
//    die sie definiert, derzeit 047) um eine Fensterzeile für die neue Runde, gleich ihrem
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
};

/** Einziger Schalter für Export und Versand: welche Runde gerade vorbereitet wird. */
export const ACTIVE_LASTCALL_COHORT: OutcomeCohort = LASTCALL_COHORT_2026_12;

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
