import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OUTCOME_COHORTS, OUTCOME_ROUNDS } from "@/lib/rueckmeldung/cohort";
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

describe("outcome rounds", () => {
  it("has exactly one round per cohort, in the same order", () => {
    expect(OUTCOME_ROUNDS.map((round) => round.cohort)).toEqual([...OUTCOME_COHORTS]);
  });
});
