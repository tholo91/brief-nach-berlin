---
phase: quick-261201-kop
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/src/lib/rueckmeldung/cohort.ts
  - web/supabase/migrations/046_letter_outcomes_third_round.sql
  - web/supabase/MIGRATION_STATUS.md
  - web/src/__tests__/letterOutcomesMigration.test.ts
  - web/src/__tests__/rueckmeldungToken.test.ts
  - web/src/__tests__/outcomeAction.test.ts
  - web/src/__tests__/lastcallCohortExport.test.ts
  - web/src/__tests__/lastcallSender.test.ts
  - web/src/__tests__/internalStatsOutcomes.test.ts
  - web/src/__tests__/internalStatsPage.test.ts
autonomous: true
requirements: [QUICK-261201-kop]
quick_id: 261201-kop
mode: quick
user_setup:
  - service: supabase
    why: "Migration 046 widens the letter_outcomes cohort CHECK and the submit_letter_outcome allowlist by lastcall_2026_12. Project rule: Thomas applies migrations by hand in the SQL editor."
    dashboard_config:
      - task: "Run 046_letter_outcomes_third_round.sql in the SQL Editor BEFORE the push (040 is live; the guard aborts if it is not)"
        location: "Supabase Dashboard -> SQL Editor"

estimate:
  tokens: 110000
  raw_tokens: 110000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "A signed rueckmeldung token for lastcall_2026_12 is verified, accepted by submitOutcomeAction and passed to the RPC with p_cohort lastcall_2026_12; October and November tokens keep their own cohort; a correctly signed token with a never-existing cohort is still rejected as invalid_token."
    - "Migration 046 is a pure superset of 040: it only widens the cohort CHECK and the submit_letter_outcome allowlist to exactly OUTCOME_COHORTS, aborts if 040 is missing, asserts the result, and is NOT executed; MIGRATION_STATUS.md has a pending row."
    - "Export and sender run the December round through the single switch ACTIVE_LASTCALL_COHORT: window [2026-09-30T22:00Z, 2026-10-31T23:00Z) (01.10. 00:00 to 01.11. 00:00 Berlin), no May list, October and November journals excluded, own CSV and journal names, all private siblings gitignored."
    - "/stats (press dashboard, key figures) and /stats/intern show the November round as sent (16.11.2026, 184 sent, 184 delivered as placeholder) and do not show the December round while its sentCount is 0."
    - "No send, no push, no migration run, no Mistral call; CampaignLogo.tsx and .planning/quick/261201-09k-* stay untouched and uncommitted."
  artifacts:
    - path: "web/supabase/migrations/046_letter_outcomes_third_round.sql"
      provides: "cohort CHECK and writer allowlist for lastcall_2026_12 (not applied)"
    - path: "web/src/lib/rueckmeldung/cohort.ts"
      provides: "LASTCALL_COHORT_2026_12, December round and config, ACTIVE switch, November marked sent"
    - path: "web/src/__tests__/letterOutcomesMigration.test.ts"
      provides: "drift guard: newest cohort migration allows exactly OUTCOME_COHORTS"
  key_links:
    - from: "web/src/lib/rueckmeldung/token.ts"
      to: "web/src/lib/rueckmeldung/cohort.ts"
      via: "z.enum(OUTCOME_COHORTS), no code change needed"
    - from: "web/src/lib/actions/submitOutcome.ts"
      to: "submit_letter_outcome RPC (046)"
      via: "p_cohort = token.cohort"
    - from: "web/scripts/export-lastcall-cohort.ts and web/scripts/send-lastcall-followup.ts"
      to: "LASTCALL_ROUND_CONFIG[ACTIVE_LASTCALL_COHORT]"
      via: "csvFile, journalFile, window, excludeJournalFiles"
    - from: "web/src/lib/internalStats/getInternalStats.ts"
      to: "sentOutcomeRounds()"
      via: "rounds with sentCount > 0 only (query IN-filter and aggregation)"
---

<objective>
Prepare the third "Rückmeldung" wave (cohort `lastcall_2026_12`, letters from October 2026) so Thomas can export, preview and send it, and make the already-sent November round visible on /stats. Nothing is sent, no migration is executed, nothing is pushed.

Purpose: reach the October letter writers with the same last-call mail, collect answers in the same table, and show the November answers that are already coming in.
Output: cohort.ts changes, migration 046 (unapplied), MIGRATION_STATUS row, updated tests, three atomic local commits.

Locked decisions (from Thomas, quick-task brief):
- L-01 New cohort `LASTCALL_COHORT_2026_12 = "lastcall_2026_12"` in OUTCOME_COHORTS and OUTCOME_ROUNDS (label "Runde Dezember 2026", letterWindowLabel "01.10. bis 31.10.2026", sentAt "", sentCount 0, deliveredCount 0).
- L-02 LASTCALL_ROUND_CONFIG entry: csvFile ".lastcall-cohort-2026-12.csv", journalFile ".lastcall-send-journal-2026-12.json", reviewsFromUtc "2026-09-30T22:00:00.000Z", reviewsBeforeUtc "2026-10-31T23:00:00.000Z" (winter time from 25.10.), includeMayList false, excludeJournalFiles [".lastcall-send-journal.json", ".lastcall-send-journal-2026-11.json"]. ACTIVE_LASTCALL_COHORT becomes the new cohort.
- L-03 Prefer deriving from OUTCOME_COHORTS over another hardcoded list.
- L-04 Migration: pure superset of 040 (cohort CHECK and submit_letter_outcome allowlist add lastcall_2026_12), guard that 040 is applied, assertions like 040; MIGRATION_STATUS row "Pending, Thomas applies in SQL Editor before push"; NOT applied; migration test like letterOutcomesMigration.test.ts.
- L-05 November marked sent: sentAt "2026-11-16T16:53:00.000Z", sentCount 184, deliveredCount 184 with the comment "bis Brevo-Bericht vorliegt, dann korrigieren". Tests that asserted November is hidden now assert it is shown, and that December (sentCount 0) is hidden.
- L-06 web/.gitignore must ignore the new CSV, journal, lock, tmp and preflight files.
- L-07 Constraints: no send, no push, no migration run, Mistral always mocked, Jest only runs *.test.ts, commands from web/, do not touch or commit web/src/components/campaigns/CampaignLogo.tsx or .planning/quick/261201-09k-*.

Planner findings (verified in the repo on 2026-12-01, not taken from the brief):
- DEVIATION from the brief: the file name `041_letter_outcomes_third_round.sql` is taken in spirit only. Numbers 041 to 045 already exist (`041_campaign_personal_hooks.sql` ... `045_campaign_party_rule_backup.sql`); a second 041 would break the apply order and the MIGRATION_STATUS table. The migration is `046_letter_outcomes_third_round.sql`. Content is exactly what the brief asked for.
- token.ts (`z.enum(OUTCOME_COHORTS)`), submitOutcome.ts (`p_cohort: token.cohort`), schema.ts, RueckmeldungForm.tsx, getInternalStats.ts (`sentOutcomeRounds()` for query and aggregation), PressStatsDashboard (latest round + "Frühere Runden"), keyFigures and buildImpactSummary (latest round) and both scripts (`LASTCALL_ROUND_CONFIG[ACTIVE_LASTCALL_COHORT]`) already derive from cohort.ts since 261116-c14. No production code outside cohort.ts needs to change. The only hardcoded cohort lists left are SQL (unavoidable) and tests.
- Tests that break once lastcall_2026_12 is a valid cohort: `rueckmeldungToken.test.ts` and `outcomeAction.test.ts` forge "lastcall_2026_12" as the unknown cohort; `letterOutcomesMigration.test.ts` runs `it.each(OUTCOME_COHORTS)` against 040; `lastcallCohortExport.test.ts` asserts the active cohort is November; `internalStatsOutcomes.test.ts` asserts November is absent.
- The `Record<OutcomeCohort, LastcallRoundConfig>` type forces the December config entry in the same change that adds the cohort, otherwise tsc fails.
- `.gitignore` patterns `.lastcall-cohort-*.csv*` and `.lastcall-send-journal-*.json*` (from 261116-c14) already match every December file: `git check-ignore` exits 0 at HEAD for `.csv`, `.csv.tmp`, `.csv.preflight`, `.json`, `.json.lock`, `.json.tmp`, `.json.preflight`. L-06 is already satisfied; web/.gitignore needs no edit and the check stays as a regression gate.
- November facts: local journal `web/.lastcall-send-journal-2026-11.json` has campaign lastcall_2026_11, 184 `sentEmails`, `pendingEmail` null, last write 16.11.2026 17:53 Berlin (= 16:53Z). Matches the brief (checked by count only, no address printed).
- Consequence of L-05 (existing logic, no code change): November becomes the latest round. On /stats the press dashboard shows November with the "Erste Werte" badge and moves October under "Frühere Runden"; the key figure "würde wieder schreiben" switches its source to "Runde November 2026" and is hidden while November has fewer than 30 write-again answers. /stats/intern shows "184 zugestellt laut Brevo, fester Wert" until deliveredCount is corrected. Live November answer counts are unverified (read-only Supabase query returned 403).
- Mail template `web/src/lib/email/buildLastcallHtml.ts` has no dates, counts or round names ("Vor einer Weile", "letzte automatische Mail"); unchanged, as in 261116-c14.
- Baseline at HEAD with the current dirty worktree: `cd web && npx tsc --noEmit` exit 0; `npx jest`: 213 suites, 211 passed, 2 failed (`campaignList.test.ts`, `campaignManagerLayout.test.ts`, both about CampaignLogo; inference: caused by the uncommitted CampaignLogo.tsx change, which must stay untouched). 2825 tests pass.

Frontend note (project rule): no UI file changes. /stats rendering already handles several rounds; /frontend-design is not invoked.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@.planning/quick/261116-c14-zweite-rueckmelde-welle-lastcall-2026-11/261116-c14-PLAN.md
@web/src/lib/rueckmeldung/cohort.ts
@web/supabase/migrations/040_letter_outcomes_second_round.sql
@web/supabase/MIGRATION_STATUS.md
@web/src/__tests__/letterOutcomesMigration.test.ts
@web/src/__tests__/lastcallCohortExport.test.ts
@web/src/__tests__/lastcallSender.test.ts
</context>

<tasks>

<task type="tracer">
  <name>Task 1: December answer path end to end (cohort, round, config, migration 046, token and action tests)</name>
  <files>web/src/lib/rueckmeldung/cohort.ts, web/supabase/migrations/046_letter_outcomes_third_round.sql, web/supabase/MIGRATION_STATUS.md, web/src/__tests__/letterOutcomesMigration.test.ts, web/src/__tests__/rueckmeldungToken.test.ts, web/src/__tests__/outcomeAction.test.ts</files>
  <read_first>web/src/lib/rueckmeldung/cohort.ts, web/supabase/migrations/040_letter_outcomes_second_round.sql, web/src/__tests__/letterOutcomesMigration.test.ts, web/src/__tests__/rueckmeldungToken.test.ts (lines 25-40), web/src/__tests__/outcomeAction.test.ts (lines 50-70)</read_first>
  <reversibility rating="costly">Migration 046 changes a production constraint and the writer function; Thomas applies it by hand. It only widens what is allowed, so applying early is safe; rollback is only clean while no lastcall_2026_12 row exists.</reversibility>
  <action>
Wire ONE path through every layer: a lastcall_2026_12 token reaches submitOutcomeAction, which calls the RPC with p_cohort lastcall_2026_12, and the SQL file that allows it exists. Per L-01, L-02 (config entry only), L-03, L-04. ACTIVE_LASTCALL_COHORT stays November in this task (switched in Task 2).

1. cohort.ts: add `export const LASTCALL_COHORT_2026_12 = "lastcall_2026_12";` next to the November const and append it to `OUTCOME_COHORTS` (order Oct, Nov, Dec). Append the December entry to `OUTCOME_ROUNDS` per L-01 with the same "Noch nicht versendet" comment the November entry has today. Add the December entry to `LASTCALL_ROUND_CONFIG` per L-02 with a comment "01.10.2026 00:00 bis 31.10.2026 24:00 Europe/Berlin (Sommerzeit bis 25.10., danach Winterzeit UTC+1)". Extend the checklist comment above `OUTCOME_ROUNDS`: step 1 also names the `LASTCALL_ROUND_CONFIG` entry (excludeJournalFiles lists every earlier journal) and switching `ACTIVE_LASTCALL_COHORT`; step 2 says the new migration takes the next free number and copies the function body of the previous cohort migration. Change nothing else in this task (November values follow in Task 3).
2. Create web/supabase/migrations/046_letter_outcomes_third_round.sql, modelled on 040, wrapped in BEGIN/COMMIT. Header comment: Quick 261201-kop, third wave lastcall_2026_12, pure superset of 040 (only the cohort CHECK and the submit_letter_outcome allowlist change; letter_sent and completed_branch from 040 stay as they are), depends on 040 (guard), pg_cron cleanup job has no cohort reference and is unchanged, apply before the push. Body in this order:
   - Guard DO block: raise an exception naming migration 040 unless both constraints `letter_outcomes_cohort_allowed` and `letter_outcomes_letter_sent_allowed` exist on `public.letter_outcomes` (pg_constraint by conname and conrelid). Reason: the function body below is the 040 body.
   - Drop `letter_outcomes_cohort_allowed` and re-add it with the same name as `CHECK (cohort IN ('lastcall_2026_10', 'lastcall_2026_11', 'lastcall_2026_12'))`, written on one line in exactly this form so the test can parse it. This is the only DROP CONSTRAINT statement in the file.
   - `CREATE OR REPLACE FUNCTION public.submit_letter_outcome(...)`: copy signature and body from 040 verbatim; change only the allowlist line to `OR p_cohort NOT IN ('lastcall_2026_10', 'lastcall_2026_11', 'lastcall_2026_12')`. Repeat the REVOKE and GRANT lines from 040 unchanged.
   - Assertion DO block (rollback if it raises): exactly one CHECK (`contype = 'c'`) on the table mentions `cohort`, and its `pg_get_constraintdef` contains all three cohort literals; `letter_outcomes_letter_sent_allowed` and `letter_outcomes_completed_branch` still exist; `pg_get_functiondef('public.submit_letter_outcome(text,text,text,text,jsonb,boolean,text,text,boolean,text,boolean,text)'::regprocedure)` contains 'lastcall_2026_12'.
   Do NOT run it anywhere.
3. MIGRATION_STATUS.md: add a row after the 045 row: file `046_letter_outcomes_third_round.sql`, status "Pending: Thomas applies it in the SQL Editor before the push. Not run by any agent.", evidence column "Depends on 040 (guard aborts otherwise; 040 is live, row above). Widens the cohort CHECK and the submit_letter_outcome allowlist by lastcall_2026_12; letter_sent and completed_branch unchanged." Do not edit other rows.
4. Tests (Jest `*.test.ts`, no Mistral involved):
   - letterOutcomesMigration.test.ts: keep the 040 describe, but its cohort `it.each` uses the literal pair lastcall_2026_10 and lastcall_2026_11 (040 covers only the first two rounds). Add a describe for 046 reading `join(process.cwd(), "supabase/migrations/046_letter_outcomes_third_round.sql")`: guard names migration 040 and `letter_outcomes_cohort_allowed`; parse the quoted values inside the `cohort IN (...)` CHECK (regex anchored on a word boundary before `cohort IN (`) and inside `p_cohort NOT IN (...)`, and assert each equals `[...OUTCOME_COHORTS]` exactly (drift guard: newest migration allows exactly the TypeScript cohorts); after removing lines that start with `--`, `DROP CONSTRAINT` occurs exactly once; REVOKE and GRANT lines present; `BEGIN;` and `COMMIT;` present. Add one invariant test: `OUTCOME_ROUNDS.map(r => r.cohort)` equals `[...OUTCOME_COHORTS]` (one round per cohort, same order).
   - rueckmeldungToken.test.ts and outcomeAction.test.ts: the forged unknown cohort becomes "lastcall_1999_01" (a value that will never be a real round); the `it.each(OUTCOME_COHORTS)` round-trip now covers December automatically. In outcomeAction.test.ts add one case: a token created with `LASTCALL_COHORT_2026_12` produces an RPC call with `p_cohort: "lastcall_2026_12"`.
5. Commit only the six files of this task with `git add <paths>` (never `git add -A` or `git add .`): `feat(quick-261201-kop): dritte Rückmelde-Runde lastcall_2026_12, Migration 046 (nicht angewendet)` plus body lines and the Co-Authored-By trailer from the session.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/letterOutcomesMigration.test.ts src/__tests__/rueckmeldungToken.test.ts src/__tests__/outcomeAction.test.ts src/__tests__/rueckmeldungSchema.test.ts src/__tests__/rueckmeldungPage.test.ts src/__tests__/lastcallCohortExport.test.ts && npx tsc --noEmit && cd .. && test "$(grep -v '^--' web/supabase/migrations/046_letter_outcomes_third_round.sql | grep -c 'DROP CONSTRAINT')" = 1 && test "$(grep -v '^--' web/supabase/migrations/046_letter_outcomes_third_round.sql | grep -c "'lastcall_2026_12'")" -ge 2</automated>
  </verify>
  <done>A December-signed token is verified and reaches the RPC with p_cohort lastcall_2026_12; October and November tokens unchanged; a never-existing cohort is rejected; 046 exists (baseline: file absent at HEAD), widens only the cohort CHECK and the allowlist, has guard and assertions, and is not applied; MIGRATION_STATUS has the pending 046 row; the drift test ties OUTCOME_COHORTS to 046; listed suites and tsc pass; one local commit with exactly these six files.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Switch export and send tooling to the December round</name>
  <files>web/src/lib/rueckmeldung/cohort.ts, web/src/__tests__/lastcallCohortExport.test.ts, web/src/__tests__/lastcallSender.test.ts</files>
  <read_first>web/src/__tests__/lastcallCohortExport.test.ts (describe "round config invariants"), web/src/__tests__/lastcallSender.test.ts (lines 120-145)</read_first>
  <behavior>
    - Test 1: December window is exactly [2026-09-30T22:00:00.000Z, 2026-10-31T23:00:00.000Z); rendered in Europe/Berlin the bounds are "01.10.2026, 00:00" and "01.11.2026, 00:00".
    - Test 2 (derived from OUTCOME_COHORTS, so the next round needs no new invariant test): for every cohort after the first, `reviewsFromUtc` equals the previous cohort's `reviewsBeforeUtc` (no gap, no overlap) and `excludeJournalFiles` contains the `journalFile` of every earlier cohort; csvFile and journalFile are unique across all cohorts.
    - Test 3: December has includeMayList false, csvFile ".lastcall-cohort-2026-12.csv", journalFile ".lastcall-send-journal-2026-12.json"; `ACTIVE_LASTCALL_COHORT` is lastcall_2026_12.
    - Test 4: November invariants (13.08. to 30.09.2026 window, October journal excluded, own file names) still hold; October config unchanged.
    - Test 5: the sender refuses a journal whose campaign is any cohort other than the active one (it.each over `OUTCOME_COHORTS` without `ACTIVE_LASTCALL_COHORT`, i.e. October and November) with the "anderen Kampagne" error and sends nothing; journaled recipients are still skipped; the dry run shows "Kohorte: lastcall_2026_12" and its tokens verify with the December cohort.
  </behavior>
  <action>
Per L-02, L-03, L-06, L-07. The scripts already read `LASTCALL_ROUND_CONFIG[ACTIVE_LASTCALL_COHORT]`; do not edit web/scripts/export-lastcall-cohort.ts, web/scripts/send-lastcall-followup.ts, web/src/lib/rueckmeldung/cohortExport.ts or the mail template.

1. cohort.ts: set `ACTIVE_LASTCALL_COHORT` to `LASTCALL_COHORT_2026_12`. Nothing else.
2. lastcallCohortExport.test.ts: in "round config invariants" drop the November-is-active assertion, keep the other November checks, add a December block (Tests 1 and 3) and the derived chain test (Test 2) iterating `OUTCOME_COHORTS` in order. Rename the gitignore test to cover the per-round files of every cohort; it keeps checking for the two wildcard patterns. Same helpers as today (Intl Berlin formatter), no network, example.org only.
3. lastcallSender.test.ts: turn the "refuses the October journal" case into `it.each` over the non-active cohorts (Test 5); the other cases already use `ACTIVE_LASTCALL_COHORT` and must pass unchanged.
4. web/.gitignore: no edit; the existing wildcard patterns already ignore every December private file (baseline check-ignore exit 0). Only if the verify step's check-ignore fails, add the missing pattern under the existing last-call block.
5. Commit only cohort.ts and the two test files: `feat(quick-261201-kop): Export und Versand auf Runde Dezember umgestellt` plus the Co-Authored-By trailer.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/lastcallCohortExport.test.ts src/__tests__/lastcallSender.test.ts src/__tests__/lastcallCohort.test.ts src/__tests__/lastcallEmail.test.ts && npx tsc --noEmit && cd .. && git check-ignore -q web/.lastcall-cohort-2026-12.csv web/.lastcall-cohort-2026-12.csv.tmp web/.lastcall-send-journal-2026-12.json web/.lastcall-send-journal-2026-12.json.lock web/.lastcall-send-journal-2026-12.json.tmp web/.lastcall-send-journal-2026-12.json.preflight</automated>
  </verify>
  <done>ACTIVE_LASTCALL_COHORT is lastcall_2026_12; the December window, exclusions and file names are pinned by tests, plus a derived chain test for all cohorts; the sender refuses October and November journals; all December private files are gitignored (check-ignore exit 0, already 0 at HEAD, regression gate); mail template and scripts untouched; one local commit with exactly these three files.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Mark the November round as sent so /stats shows it; December stays hidden</name>
  <files>web/src/lib/rueckmeldung/cohort.ts, web/src/__tests__/internalStatsOutcomes.test.ts, web/src/__tests__/internalStatsPage.test.ts</files>
  <read_first>web/src/__tests__/internalStatsOutcomes.test.ts (lines 435-475), web/src/__tests__/internalStatsPage.test.ts (lines 40-130)</read_first>
  <behavior>
    - Test 1: `getInternalStatsWithBaseline` queries `.in("cohort", [lastcall_2026_10, lastcall_2026_11])` (literal list via the cohort constants, no December) and returns outcomes for exactly these two cohorts in this order.
    - Test 2: `getPressStats` returns outcomes for October and November; `keyFigures.writeAgain.roundLabel` is "Runde November 2026".
    - Test 3: `sentOutcomeRounds()` contains November with sentAt "2026-11-16T16:53:00.000Z", sentCount 184, deliveredCount 184, and does not contain December.
    - Test 4: the /stats/intern render with October and November rows (November rows printed/email, October row typed) uses `sentOutcomeRounds()` directly (no hand-built November round), shows "Runde November 2026", does not show "Runde Dezember 2026", and contains neither "NaN" nor "Invalid Date".
  </behavior>
  <action>
Per L-05. No production code besides cohort.ts.

1. cohort.ts November entry in `OUTCOME_ROUNDS`: replace the "Noch nicht versendet" comment with "Versendet am 16.11.2026, 17:53 Europe/Berlin (16:53 UTC)" and set sentAt "2026-11-16T16:53:00.000Z", sentCount 184, deliveredCount 184 with the line comment "bis Brevo-Bericht vorliegt, dann korrigieren" (wording from the brief). Keep label and letterWindowLabel.
2. internalStatsOutcomes.test.ts: the assertions that November is absent become Test 1 and Test 3; add Test 2 to the existing press-aggregates case. Import `LASTCALL_COHORT_2026_11` and `LASTCALL_COHORT_2026_12` instead of string literals where the file allows it.
3. internalStatsPage.test.ts: rewrite the "sent November round" case as Test 4. `render()` now aggregates two rounds; if an existing assertion in this file relied on October being the latest round, give the fixture November rows (cohort `LASTCALL_COHORT_2026_11`) so the test reflects the real two-round state. Do not delete or loosen assertions to get green; if one cannot be kept, stop and report it.
4. Run the stats suites listed in verify, then the full suite (see verification).
5. Commit only cohort.ts and the two test files: `feat(quick-261201-kop): Runde November auf /stats sichtbar (184 versendet, Zustellung vorläufig)` plus the Co-Authored-By trailer.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/internalStatsOutcomes.test.ts src/__tests__/internalStatsPage.test.ts src/__tests__/internalStatsImpact.test.ts src/__tests__/statsKeyFigures.test.ts src/__tests__/statsQuotes.test.ts src/__tests__/letterOutcomesMigration.test.ts && npx tsc --noEmit</automated>
  </verify>
  <done>November is a sent round with the brief's values and the provisional-delivery comment; /stats data (press, key figures, intern) includes November and excludes December; no NaN or Invalid Date; listed suites and tsc pass; one local commit with exactly these three files.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| e-mail link -> /rueckmeldung and submitOutcomeAction | token from an untrusted link; only the HMAC-verified payload decides email and cohort |
| server -> Supabase RPC | `submit_letter_outcome` is the only writer; it must allow exactly the known cohorts |
| scripts -> local private files | December CSV and send journals contain real e-mail addresses |
| public repo | everything committed is public forever |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-kop-01 | Tampering | token cohort widening (token.ts via OUTCOME_COHORTS) | high | mitigate | Signing and MAC domain untouched; Task 1 keeps a forged, correctly signed never-existing cohort rejected in token and action tests; DB allowlist in 046 is the second barrier, drift test ties it to OUTCOME_COHORTS. |
| T-kop-02 | Information disclosure | December CSV, journal and siblings | high | mitigate | check-ignore gate in Task 2 for csv, tmp, journal, lock, preflight; scripts keep mode 0600 and aggregate-only output; tests use example.org; staging by explicit paths only. |
| T-kop-03 | Repudiation / Denial | double mailing of October or November recipients | high | mitigate | December config excludes both earlier journals (derived chain test over all cohorts); export aborts when an exclusion journal is unreadable (existing); sender refuses every non-active journal (Task 2 it.each). |
| T-kop-04 | Tampering | migration 046 half-applied or loosening the wrong constraint | medium | mitigate | Single BEGIN/COMMIT, guard for 040, assertion block (one cohort CHECK with all three cohorts, letter_sent and completed_branch still present, function contains the new cohort); exactly one DROP CONSTRAINT (gate). Not executed by any agent. |
| T-kop-05 | Denial of service | push before 046: December answers fail at the old allowlist | medium | mitigate | user_setup and MIGRATION_STATUS row say "before the push"; 046 is a superset, so early application is safe. |
| T-kop-06 | Information disclosure | November shown on public /stats with few answers | low | accept | Existing minimum-base rule (percent only from 30 answers) and test-address exclusion unchanged; e-mail column never selected. |
| T-kop-SC | Tampering | npm/pip/cargo installs | high | mitigate | No packages installed; package-legitimacy gate not triggered. |
</threat_model>

<verification>
Run from the repo root after all three tasks:
- `cd web && npx tsc --noEmit` (baseline exit 0)
- `cd web && npx jest 2>&1 | grep '^FAIL' | sort -u` lists only `src/__tests__/campaignList.test.ts` and `src/__tests__/campaignManagerLayout.test.ts` (baseline failures from the uncommitted CampaignLogo.tsx); everything else green (baseline 211 of 213 suites, 2825 tests passing; expect more tests, no new failing suite)
- `git check-ignore -q web/.lastcall-cohort-2026-12.csv web/.lastcall-send-journal-2026-12.json web/.lastcall-send-journal-2026-12.json.lock` exits 0
- `git status --short` still shows ` M web/src/components/campaigns/CampaignLogo.tsx` and `?? .planning/quick/261201-09k-.../`, no other unstaged change from this plan, no private file
- `git log --oneline -3` shows the three commits of this plan, each with only its listed files (`git show --stat HEAD~2 HEAD~1 HEAD`)
- Do NOT run the export or sender against real data, do NOT run the SQL, do NOT push.

Source coverage audit: GOAL (third wave prepared, November visible) -> Tasks 1 to 3; L-01 -> Task 1; L-02 -> Task 1 (config) and Task 2 (active switch); L-03 -> Tasks 1 and 2 (no new production list, derived tests); L-04 -> Task 1 (as 046, numbering deviation documented); L-05 -> Task 3; L-06 -> Task 2 (already satisfied, gated); L-07 -> all tasks and verification. No RESEARCH.md or CONTEXT.md for this quick task. No item unplanned.
</verification>

<success_criteria>
- Thomas can: apply 046, push, run the export (counts only), `--preview`, `--check-token`, `--dry-run`, then the real send from `.lastcall-cohort-2026-12.csv`, without further code changes.
- October and November links keep working; /stats shows October and November, December only after its sentAt, sentCount and deliveredCount are filled in.
- tsc clean, full jest green except the two pre-existing CampaignLogo suites, three atomic local commits, nothing pushed.
</success_criteria>

<output>
Create `.planning/quick/261201-kop-dritte-rueckmelde-welle-lastcall-2026-12/261201-kop-SUMMARY.md` when done. Note the migration number deviation (046 instead of 041) and the /stats consequences (November is the latest round, key figure "würde wieder schreiben" now cites November and hides below 30 answers). End with an ordered "Nächste Schritte für Thomas": (1) apply 046 in the SQL Editor, (2) push, (3) `cd web && npx tsx scripts/export-lastcall-cohort.ts` and check the counts, (4) `--preview`, `--check-token`, `--dry-run`, then the real send passing `.lastcall-cohort-2026-12.csv` (the send-lastcall-batch skill may still name older file names: pass the CSV path explicitly), (5) correct November deliveredCount from the Brevo report, (6) after the December send, fill sentAt, sentCount and deliveredCount of the December entry in cohort.ts and deploy.
</output>
