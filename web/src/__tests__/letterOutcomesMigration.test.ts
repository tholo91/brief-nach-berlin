import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LASTCALL_ROUND_CONFIG, OUTCOME_COHORTS, OUTCOME_ROUNDS } from "@/lib/rueckmeldung/cohort";
import { POLITICAL_LEVELS } from "@/lib/internalStats/aggregate";
import { LETTER_SENT_VALUES } from "@/lib/rueckmeldung/schema";

describe("letter outcomes migration 040", () => {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/040_letter_outcomes_second_round.sql"), "utf8");

  it("guards on migration 035", () => {
    expect(sql).toContain("reply_feeling");
    expect(sql).toContain("migration 035");
  });
  it.each(LETTER_SENT_VALUES)("allows letter_sent %s", (value) => {
    expect(sql).toContain(`'${value}'`);
  });
  // 040 covers only the first two rounds; 046 widens it (see below).
  it.each(["lastcall_2026_10", "lastcall_2026_11"])("allows cohort %s", (cohort) => {
    expect(sql).toContain(`'${cohort}'`);
  });
  it("recreates the completed branch and the function allowlist", () => {
    expect(sql).toContain("letter_outcomes_completed_branch");
    expect(sql).toContain("letter_sent IN ('handwritten', 'typed', 'printed', 'email')");
    expect(sql).toContain("p_cohort NOT IN");
  });
  it("keeps the function locked to service_role", () => {
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.submit_letter_outcome");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.submit_letter_outcome");
  });
});

describe("letter outcomes migration 046", () => {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/046_letter_outcomes_third_round.sql"), "utf8");
  const code = sql.split("\n").filter((line) => !line.startsWith("--")).join("\n");
  const quotedValues = (list: string) => [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);

  it("guards on migration 040", () => {
    expect(sql).toContain("migration 040");
    expect(sql).toContain("letter_outcomes_cohort_allowed");
  });
  it("allows exactly the TypeScript cohorts in the CHECK and in the function", () => {
    const check = code.match(/\bcohort IN \(([^)]*)\)/);
    const allowlist = code.match(/p_cohort NOT IN \(([^)]*)\)/);
    expect(check).not.toBeNull();
    expect(allowlist).not.toBeNull();
    expect(quotedValues(check![1])).toEqual([...OUTCOME_COHORTS]);
    expect(quotedValues(allowlist![1])).toEqual([...OUTCOME_COHORTS]);
  });
  it("drops only the cohort constraint", () => {
    expect(code.match(/DROP CONSTRAINT/g)).toHaveLength(1);
    expect(code).toContain("DROP CONSTRAINT letter_outcomes_cohort_allowed");
  });
  it("keeps the function locked to service_role", () => {
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.submit_letter_outcome");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.submit_letter_outcome");
  });
  it("runs in one transaction", () => {
    expect(sql).toContain("BEGIN;");
    expect(sql).toContain("COMMIT;");
  });
});

describe("letter outcomes migration 047", () => {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/047_letter_outcomes_letter_levels.sql"), "utf8");
  const code = sql.split("\n").filter((line) => !line.trim().startsWith("--")).join("\n");

  it("guards on migration 046", () => {
    expect(sql).toContain("migration 046");
    expect(code).toContain("letter_outcomes_cohort_allowed");
  });
  it("adds the column and a CHECK with exactly the political levels", () => {
    expect(code).toContain("ADD COLUMN letter_levels text[]");
    const check = code.match(/letter_levels <@ ARRAY\[([^\]]*)\]/);
    expect(check).not.toBeNull();
    expect([...check![1].matchAll(/'([^']+)'/g)].map((match) => match[1])).toEqual([...POLITICAL_LEVELS]);
  });
  it("mirrors LASTCALL_ROUND_CONFIG exactly for the outcome cohorts", () => {
    const rows = code
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("('lastcall_"))
      .map((line) => {
        const match = line.match(/^\('([^']+)', (NULL(?:::timestamptz)?|'[^']+'(?:::timestamptz)?), '([^']+)'(?:::timestamptz)?\)/);
        expect(match).not.toBeNull();
        return {
          cohort: match![1],
          from: match![2].startsWith("NULL") ? null : match![2].match(/'([^']+)'/)![1],
          before: match![3],
        };
      });
    expect(rows.map((row) => row.cohort)).toEqual([...OUTCOME_COHORTS]);
    for (const row of rows) {
      const config = LASTCALL_ROUND_CONFIG[row.cohort as keyof typeof LASTCALL_ROUND_CONFIG];
      expect(row.from).toBe(config.reviewsFromUtc);
      expect(row.before).toBe(config.reviewsBeforeUtc);
    }
  });
  it("prefers representativeLevel, then selectedLevel, then politicalLevel", () => {
    const body = code.slice(code.indexOf("CREATE FUNCTION public.letter_outcome_levels"));
    const a = body.indexOf("representativeLevel");
    const b = body.indexOf("selectedLevel");
    const c = body.indexOf("politicalLevel");
    expect(a).toBeGreaterThan(-1);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
  });
  it("fills the column in a guarded BEFORE INSERT trigger", () => {
    expect(code).toContain("BEFORE INSERT ON public.letter_outcomes");
    expect(code).toContain("EXCEPTION WHEN OTHERS");
    const fn = code.slice(code.indexOf("CREATE FUNCTION public.letter_outcomes_fill_levels"));
    expect(fn).toMatch(/SECURITY DEFINER\s+SET search_path = public, pg_temp/);
  });
  it("keeps both functions away from anon and authenticated", () => {
    expect(code).toContain("REVOKE ALL ON FUNCTION public.letter_outcome_levels(text,text) FROM PUBLIC, anon, authenticated;");
    expect(code).toContain("REVOKE ALL ON FUNCTION public.letter_outcomes_fill_levels() FROM PUBLIC, anon, authenticated;");
    const helper = code.slice(code.indexOf("CREATE FUNCTION public.letter_outcome_levels"), code.indexOf("REVOKE ALL ON FUNCTION public.letter_outcome_levels"));
    expect(helper).not.toContain("SECURITY DEFINER");
  });
  it("backfills only rows without levels", () => {
    expect(code).toMatch(/UPDATE public\.letter_outcomes\s+SET letter_levels = public\.letter_outcome_levels\(email, cohort\)\s+WHERE letter_levels IS NULL;/);
  });
  it("runs in one transaction, drops nothing and leaves the writer RPC alone", () => {
    expect(code).toContain("BEGIN;");
    expect(code).toContain("COMMIT;");
    expect(code).not.toMatch(/\bDROP\b/);
    expect(code).not.toContain("submit_letter_outcome");
  });
});

describe("outcome rounds", () => {
  it("has exactly one round per cohort, in the same order", () => {
    expect(OUTCOME_ROUNDS.map((round) => round.cohort)).toEqual([...OUTCOME_COHORTS]);
  });
});
