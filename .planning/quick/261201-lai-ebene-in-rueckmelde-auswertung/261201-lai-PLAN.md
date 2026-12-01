---
phase: quick-261201-lai
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/supabase/migrations/047_letter_outcomes_letter_levels.sql
  - web/supabase/MIGRATION_STATUS.md
  - web/src/lib/rueckmeldung/cohort.ts
  - web/src/__tests__/letterOutcomesMigration.test.ts
  - web/src/lib/internalStats/outcomes.ts
  - web/src/__tests__/internalStatsOutcomes.test.ts
  - web/src/app/stats/intern/page.tsx
  - web/src/__tests__/internalStatsPage.test.ts
  - web/src/app/(site)/datenschutz/page.tsx
autonomous: true
requirements: [QUICK-261201-lai]
quick_id: 261201-lai
mode: quick
user_setup:
  - service: supabase
    why: "Migration 047 adds letter_outcomes.letter_levels, a trigger that fills it from the person's own reviews on insert, and a one-shot backfill of existing rows. Project rule: Thomas applies migrations by hand in the SQL Editor."
    dashboard_config:
      - task: "Run 047_letter_outcomes_letter_levels.sql in the SQL Editor BEFORE the push (046 is live; the guard aborts otherwise). The last statement returns counts per cohort and level, no addresses. Without 047 the new /stats/intern code fails on the outcome read; Rückmeldung saves are not affected either way."
        location: "Supabase Dashboard -> SQL Editor"

estimate:
  tokens: 60000
  raw_tokens: 60000
  tasks: 2
  confidence: low

must_haves:
  truths:
    - "After 047 every new letter_outcomes row gets letter_levels from the same person's reviews (reviews.email matched case- and space-insensitively) created inside the round's review window from LASTCALL_ROUND_CONFIG; per review the level is representativeLevel, else selectedLevel, else politicalLevel from debug_payload, only Bund, Land or Kommune count; result is the distinct levels in the order Bund, Land, Kommune, an empty array when no review has a level, NULL for a cohort without a window."
    - "A failing level lookup never blocks a Rückmeldung save: the trigger catches every error and leaves letter_levels NULL; the writer RPC, submitOutcome.ts and all app write code stay unchanged."
    - "047 backfills every existing row whose letter_levels is NULL inside the same transaction and ends with a read-only SELECT of counts per cohort and level group; no email address is ever returned or raised."
    - "The level helper function cannot be called by anon or authenticated (REVOKE plus SECURITY INVOKER), and the migration asserts this, the column, the CHECK, the trigger and the helper's results for a synthetic address and an unknown cohort before COMMIT."
    - "The SQL review windows equal LASTCALL_ROUND_CONFIG for exactly the cohorts in OUTCOME_COHORTS (drift test), so the next round cannot silently get NULL levels."
    - "/stats/intern shows per sent round a table 'Nach Ebene des Briefs' with rows Bund, Land, Kommune, Mehrere Ebenen, Unbekannt (zero rows hidden) and columns Rückmeldungen, Reaktion erhalten, Wieder schreiben, Handlungsfähigkeit eher ja, using formatShare (absolute below 30, percent with n from 30) and the 'kleine Basis' badge; group sums equal the round totals; public /stats and PRESS_OUTCOME_ROW_COLUMNS unchanged; stats code still never reads the email."
    - "Datenschutz section 18 has one new sentence: the answers are linked automatically to the political level of the own letters from the own reviews (Abschnitt 17) for anonymous aggregate statistics; German, Sie-form, ich-form, no em dash. Section 19 is not changed."
    - "No push, no migration run, no Supabase read or write by an agent; CampaignLogo.tsx and .planning/quick/261201-09k-* untouched and uncommitted."
  artifacts:
    - path: "web/supabase/migrations/047_letter_outcomes_letter_levels.sql"
      provides: "letter_levels column + CHECK, level helper, insert trigger, in-transaction backfill, assertions, count query (not applied)"
    - path: "web/src/lib/internalStats/outcomes.ts"
      provides: "OUTCOME_LEVEL_GROUPS, letterLevelGroup, byLevel in OutcomeRoundStats, letter_levels in the private select"
    - path: "web/src/app/stats/intern/page.tsx"
      provides: "LevelBreakdown table inside OutcomeRoundBlock"
  key_links:
    - from: "submit_letter_outcome RPC (046, unchanged)"
      to: "trigger letter_outcomes_fill_levels on public.letter_outcomes"
      via: "BEFORE INSERT fires on the RPC's INSERT ... ON CONFLICT DO NOTHING"
    - from: "public.letter_outcome_levels(text,text)"
      to: "public.reviews.debug_payload and reviews.created_at"
      via: "email match + cohort window VALUES list mirrored from LASTCALL_ROUND_CONFIG"
    - from: "web/src/lib/internalStats/getInternalStats.ts"
      to: "letter_outcomes.letter_levels"
      via: "OUTCOME_ROW_COLUMNS (private view only), no code change in getInternalStats.ts"
    - from: "web/src/lib/internalStats/outcomes.ts aggregateOutcomes"
      to: "LevelBreakdown on /stats/intern"
      via: "round.byLevel"
---

<objective>
Break the Rückmeldung results (letter_outcomes) down by political level (Bund, Land, Kommune) without asking anyone a new question. The level comes from the person's own reviews: every last-call recipient was exported from public.reviews, and reviews.debug_payload holds the signed feedback-token payload with the letter's level. Pure SQL in migration 047 fills a new column on insert and backfills existing rows; the app write path does not change. Nothing is pushed, no migration runs.

Purpose: Thomas can see whether replies, "wieder schreiben" and Handlungsfähigkeit differ between letters to the Bund, the Land and the Kommune.
Output: migration 047 (unapplied) + status row, per-level aggregation and table on /stats/intern, one Datenschutz sentence, tests, two atomic local commits.

Chosen design: Option 3 from the coordinator (column + insert trigger + in-migration backfill). Why it holds up: email is stored normalized in both tables (letter_outcomes via lower(trim()) in the RPC, reviews via payload.userEmail.toLowerCase() in submitReview.ts), reviews has an email index and no retention job, the writer RPC and submitOutcome.ts stay untouched (no signature change, no deploy-order risk for saves), and the backfill runs atomically with the schema change instead of a separate script. Option 2 would need an app change, an RPC signature swap with DROP FUNCTION and a script; Option 1 (compute at stats time) would force stats code to read emails or a second view query.

Locked decisions (coordinator brief and revision):
- L-01 Keep column letter_levels on letter_outcomes; derive the level from reviews by plain email, no HMAC, no letter_signals.
- L-02 Option 3: SQL function + trigger in 047 that fills letter_levels on insert, plus the one-shot backfill UPDATE inside the migration; no script, no change to submitOutcome.ts or the RPC signature.
- L-03 Levels within the round's review window from LASTCALL_ROUND_CONFIG.
- L-04 /stats/intern: reply received, write_again and political_self_efficacy by Bund / Land / Kommune / mehrere / unbekannt with the existing minimum-n rule. Public /stats unchanged.
- L-05 Datenschutz: exactly one short sentence in section 18; the Themensignale (section 19) sentence is dropped.
- L-06 Constraints: no push, no migration run, no Supabase writes; do not touch or commit web/src/components/campaigns/CampaignLogo.tsx or .planning/quick/261201-09k-*; commands from web/; Jest only runs `*.test.ts`; Supabase and Mistral always mocked.

Planner findings (verified in code on 2026-12-01; no DB access, read-only Supabase returns 403):
- Payload fields: `buildDebugPayload` (web/src/lib/email/buildDebugPayload.ts) always sets `politicalLevel: result.politicalLevel` and `representativeLevel: recipient.level ?? "—"`, and `selectedLevel` only when routing telemetry exists. Types: `RecipientLevel = "Bund" | "Land" | "Kommune" | "Fixed"`. `recipient.level` per kind: mdb, mdb_later, bundeskanzler -> Bund; mdl, landesregierung, landesminister -> Land; rathaus -> Kommune; campaign_fixed -> Fixed. So no kind-string mapping is needed: the level fields are already Bund/Land/Kommune, and "Fixed" (letter to a fixed campaign address) has no political level and counts as unknown, exactly like the existing `readPoliticalLevel` in aggregate.ts.
- Today `politicalLevel = selectedRecipient.level` (generateLetter.ts line 1010). Before the Land/Kommune rollout it was the classifier's guess: ROADMAP.md (around line 633) and .planning/feedback/TODOS-2026-05-27.md document a May 2026 review with `politicalLevel: "Kommune"` but `representativeLevel: "Bund"` (letter went to an MdB). Hence the precedence representativeLevel, then selectedLevel, then politicalLevel.
- submitReview.ts stores `email: payload.userEmail.toLowerCase()` and `debug_payload: payload` (plain decoded JSON; the 261022-qg2 compression only affects the token). Youth reviews store email NULL and never match. The May backlog tokens (scripts/send-backlog-followup.ts lines 308-318) carry synthetic `representativeLevel: "Bund"`, `politicalLevel: "Bund"`, which is correct for May 2026 (all letters went to MdBs then).
- Since when: git history starts 2026-09-04 (fresh public history), so `git log -S` cannot date the fields. Planning docs prove politicalLevel and representativeLevel were in stored payloads by 27.05.2026; reviews.debug_payload exists since migration 002. Inference: every cohort window is covered by payloads with these fields.
- Cohort windows (LASTCALL_ROUND_CONFIG): lastcall_2026_10 [none, 2026-08-12T22:00:00.000Z) plus the May list; lastcall_2026_11 [2026-08-12T22:00:00.000Z, 2026-09-30T22:00:00.000Z); lastcall_2026_12 [2026-09-30T22:00:00.000Z, 2026-10-31T23:00:00.000Z).
- letter_outcomes has FORCE RLS without policies; the existing SECURITY DEFINER writer works in production, so a SECURITY DEFINER trigger function owned by the same role reads it too. reviews has RLS (not forced), index reviews_email_idx, no cleanup job; the data deletion path deletes reviews and outcomes together.
- No local Postgres exists (no psql, postgres, docker), so the SQL can only be tested statically; the migration therefore self-checks at apply time inside the transaction.
- `internalStatsOutcomes.test.ts` asserts the private outcome select has exactly 18 columns; it becomes 19. No code outside outcomes.ts builds an `OutcomeRoundStats` literal.
- Baseline at HEAD: `cd web && npx tsc --noEmit` exit 0; the three outcome suites pass (66 tests); `letter_levels` occurs nowhere in web/src, web/scripts, web/supabase; "Ebene Ihrer Briefe", "Nach Ebene des Briefs" and "byLevel" occur 0 times in their target files; the Datenschutz page already contains exactly 1 em dash. Known pre-existing Jest failures: campaignList.test.ts, campaignManagerLayout.test.ts (tied to the uncommitted CampaignLogo.tsx change).

Coverage estimate per cohort (from code and dates, not from the database; label: inference):
- lastcall_2026_11 and lastcall_2026_12: every recipient was exported from a review with email inside the window, so close to 100 % of respondents get a level. Gaps only for letters to a fixed campaign address ("Fixed") and reviews whose debug_payload lacks the fields (not expected for these dates).
- lastcall_2026_10: respondents who came from a review get a level, almost always Bund (Land and Kommune routing came later). Respondents who were only on the May list get Bund if they left a backlog review, otherwise Unbekannt. Their share is unknown without a DB read.

DEVIATIONS (each with reason):
- D-A Window: both bounds of the round's review window (reviewsFromUtc inclusive, NULL = no lower bound; reviewsBeforeUtc exclusive), mirrored as a VALUES list in SQL, as the coordinator asked. Reason it is safe: anyone with an earlier review was in an earlier cohort and excluded from the later one.
- D-B Precedence representativeLevel, selectedLevel, politicalLevel (the existing review stats use selectedLevel, politicalLevel). Reason: representativeLevel is the actual recipient's level in every era; politicalLevel was a classifier guess before the rollout.
- D-C NULL = not determined (unknown cohort or caught error), empty array = no review with a level. Both show as Unbekannt.
- D-D The trigger only computes when no row for (email, cohort) exists yet, because the RPC runs INSERT ... ON CONFLICT DO NOTHING on every progress save (up to 120 per hour per IP) and BEFORE INSERT triggers fire before the conflict check.
- D-E Minimum-n: the existing page rule (formatShare plus "kleine Basis" below SHARE_PERCENT_MIN_BASE = 30) instead of hiding cells; that is the existing rule and the page is owner-only.
- D-F cohort.ts checklist step 2: a new round's migration must also replace public.letter_outcome_levels with the new window row (the drift test fails otherwise).
- D-G "Fixed" (fixed campaign address) is not its own group; it counts as Unbekannt, consistent with readPoliticalLevel.

Second issue, not fixed here (one line for Thomas): the existing review "Ebene" counts on /stats/intern (`readPoliticalLevel` in aggregate.ts) read selectedLevel then politicalLevel, so letters from before the Land/Kommune rollout may be counted under the classifier's guess instead of Bund.

Frontend note (project rule): the only UI change is an owner-only table on /stats/intern that reuses the table style of `web/src/components/internalStats/ColumnChart.tsx` (lines 140-165) and the page primitives SubHeading, BasisBadge, EmptyState. No new visual pattern, so /frontend-design is not invoked; say so in the SUMMARY.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@web/AGENTS.md
@web/supabase/migrations/046_letter_outcomes_third_round.sql
@web/src/lib/rueckmeldung/cohort.ts
@web/src/lib/internalStats/outcomes.ts
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Level from reviews end to end: migration 047 fills letter_levels, stats read and aggregate it</name>
  <files>web/supabase/migrations/047_letter_outcomes_letter_levels.sql, web/supabase/MIGRATION_STATUS.md, web/src/lib/rueckmeldung/cohort.ts, web/src/__tests__/letterOutcomesMigration.test.ts, web/src/lib/internalStats/outcomes.ts, web/src/__tests__/internalStatsOutcomes.test.ts</files>
  <read_first>web/supabase/migrations/046_letter_outcomes_third_round.sql, web/supabase/migrations/033_letter_outcomes.sql (lines 1-62), web/src/lib/internalStats/aggregate.ts (lines 1-16 and 573-585 readPoliticalLevel), web/src/lib/rueckmeldung/cohort.ts (checklist comment and LASTCALL_ROUND_CONFIG), web/src/__tests__/letterOutcomesMigration.test.ts, web/src/lib/internalStats/outcomes.ts (lines 1-82 and 150-525), web/src/__tests__/internalStatsOutcomes.test.ts (lines 20-130 and 378-480), web/supabase/MIGRATION_STATUS.md (last 6 rows)</read_first>
  <reversibility rating="costly">047 adds a column, a trigger and backfills production rows; Thomas applies it by hand. Settled by the coordinator (L-02), so no checkpoint. Rollback: drop trigger, trigger function, helper and column; no other object changes.</reversibility>
  <behavior>
    - migration test: guard names migration 046; ADD COLUMN letter_levels text[]; CHECK values inside `letter_levels <@ ARRAY[...]` equal [...POLITICAL_LEVELS]
    - migration test: the window VALUES rows map exactly OUTCOME_COHORTS to LASTCALL_ROUND_CONFIG (NULL ↔ reviewsFromUtc null, otherwise equal ISO strings, before = reviewsBeforeUtc)
    - migration test: in the helper body representativeLevel appears before selectedLevel, which appears before politicalLevel
    - migration test: BEFORE INSERT ON public.letter_outcomes trigger, EXCEPTION WHEN OTHERS in the trigger function, SECURITY DEFINER with SET search_path, REVOKE ALL on both functions FROM PUBLIC, anon, authenticated; backfill UPDATE with WHERE letter_levels IS NULL; BEGIN and COMMIT; after stripping lines whose trimmed text starts with --, no DROP and no reference to submit_letter_outcome
    - aggregation: rows with letter_levels ["Bund"], ["Kommune"], ["Bund","Land"], null, [], ["Fixed"] land in Bund, Kommune, mehrere, unbekannt, unbekannt, unbekannt; other cohorts ignored
    - aggregation: per group respondents, sent and replied follow effectiveState like the Briefweg (click-only "yes" = sent and replied); writeAgainPositive = already_did or yes where writeAgainBase counts; efficacyPositive = clearly_yes or rather_yes where selfEfficacy.outcomesBase counts
    - aggregation: sums over the five groups equal respondentCount, path.sent, path.replied, writeAgainBase and selfEfficacy.outcomesBase
    - query: private select has 19 columns including letter_levels; press select has no letter_levels
  </behavior>
  <action>
Wire ONE path through every data layer: review payload -> SQL helper -> trigger and backfill -> column -> stats select -> byLevel. Per L-01 to L-04, L-06 and D-A to D-D, D-F, D-G. The writer RPC, submitOutcome.ts and getInternalStats.ts are not edited.

1. Create web/supabase/migrations/047_letter_outcomes_letter_levels.sql, wrapped in BEGIN/COMMIT, header comment in the style of 046: Quick 261201-lai; level source and precedence (D-B, with the May 2026 classifier reason); NULL vs empty array (D-C); windows mirror LASTCALL_ROUND_CONFIG and a new round must replace the helper (D-F); the writer RPC is untouched, the trigger fires on its INSERT; depends on 046; apply BEFORE the push because /stats/intern selects letter_levels; applying early is safe; not run by any agent. Body in this order:
   - Guard DO block: raise an exception mentioning "migration 046" unless the cohort CHECK `letter_outcomes_cohort_allowed` on public.letter_outcomes contains 'lastcall_2026_12' (pg_get_constraintdef).
   - `ALTER TABLE public.letter_outcomes ADD COLUMN letter_levels text[];` and `ADD CONSTRAINT letter_outcomes_letter_levels_allowed CHECK (letter_levels IS NULL OR (letter_levels <@ ARRAY['Bund', 'Land', 'Kommune']::text[] AND array_position(letter_levels, NULL) IS NULL))`, the `letter_levels <@ ARRAY[...]` part on one line.
   - Helper `CREATE FUNCTION public.letter_outcome_levels(p_email text, p_cohort text) RETURNS text[]`, LANGUAGE sql, STABLE, SECURITY INVOKER (default), `SET search_path = public, pg_temp`. Windows as a CTE `windows(cohort, from_utc, before_utc) AS (VALUES ...)` with exactly one row per cohort, each row on its own line in the form `('lastcall_2026_10', NULL::timestamptz, '2026-08-12T22:00:00.000Z'::timestamptz),` then `('lastcall_2026_11', '2026-08-12T22:00:00.000Z', '2026-09-30T22:00:00.000Z'),` then `('lastcall_2026_12', '2026-09-30T22:00:00.000Z', '2026-10-31T23:00:00.000Z')`. Per review of public.reviews where `lower(btrim(email)) = lower(btrim(p_email))`, created_at at or after from_utc (when not NULL) and before before_utc: level = a CASE that returns `debug_payload->>'representativeLevel'` if it is Bund, Land or Kommune, else the same check for `selectedLevel`, else for `politicalLevel`, else NULL. Return NULL when p_cohort has no window row; otherwise the distinct non-NULL levels aggregated in the order Bund, Land, Kommune (array_position on the canonical array), or `'{}'::text[]` when none.
   - `REVOKE ALL ON FUNCTION public.letter_outcome_levels(text,text) FROM PUBLIC, anon, authenticated;` (only migration and trigger use it; never exposed through PostgREST).
   - Trigger function `CREATE FUNCTION public.letter_outcomes_fill_levels() RETURNS trigger`, plpgsql, SECURITY DEFINER, `SET search_path = public, pg_temp`: when NEW.letter_levels IS NULL and no row with the same email and cohort exists yet (D-D), set NEW.letter_levels from the helper inside a `BEGIN ... EXCEPTION WHEN OTHERS THEN NEW.letter_levels := NULL; END` block; always RETURN NEW. Then the same REVOKE line for `public.letter_outcomes_fill_levels()`.
   - `CREATE TRIGGER letter_outcomes_fill_levels BEFORE INSERT ON public.letter_outcomes FOR EACH ROW EXECUTE FUNCTION public.letter_outcomes_fill_levels();`
   - Backfill: `UPDATE public.letter_outcomes SET letter_levels = public.letter_outcome_levels(email, cohort) WHERE letter_levels IS NULL;` (no exception swallowing here, so a broken helper fails the whole migration).
   - Assertion DO block: column and constraint exist; trigger letter_outcomes_fill_levels exists on public.letter_outcomes (pg_trigger); `has_function_privilege` is false for anon and for authenticated on both functions; the helper returns `'{}'::text[]` for 'nobody@example.invalid' with 'lastcall_2026_12' and NULL for cohort 'lastcall_1999_01'.
   - After COMMIT: `NOTIFY pgrst, 'reload schema';` and one read-only SELECT that returns, per cohort, total rows and the counts for exactly one level Bund, Land, Kommune, more than one level ("mehrere"), and NULL or empty ("unbekannt"). Counts only, no email column.
   Do NOT run it anywhere.
2. MIGRATION_STATUS.md: one row after the 046 row: file `047_letter_outcomes_letter_levels.sql`, status "Pending, Thomas applies before push", evidence column: depends on 046 (guard aborts otherwise; 046 is live); adds letter_levels with CHECK, helper letter_outcome_levels (no API grant) and insert trigger, backfills existing rows in the same transaction, last SELECT shows counts per cohort; writer RPC unchanged; the new /stats/intern code fails on the outcome read until it is applied; not run by any agent. Edit no other row.
3. cohort.ts: only the checklist comment above OUTCOME_ROUNDS. Step 2 additionally says: the migration also replaces public.letter_outcome_levels (copy it from the newest migration that defines it, currently 047) with one more window row for the new cohort, equal to its LASTCALL_ROUND_CONFIG entry.
4. outcomes.ts:
   - Export `OUTCOME_LEVEL_GROUPS` = the three POLITICAL_LEVELS (value import from ./aggregate) followed by "mehrere" and "unbekannt", as const, type `OutcomeLevelGroup`, and `letterLevelGroup(levels: readonly string[] | null | undefined): OutcomeLevelGroup` (distinct valid levels: 0 -> "unbekannt", 1 -> that level, 2 or more -> "mehrere").
   - InternalOutcomeRow gets an optional `letter_levels?: string[] | null` (comment: migration 047, NULL = not determined). Optional so the press mapping in getInternalStats.ts and existing fixtures need no change.
   - Add "letter_levels" to OUTCOME_ROW_COLUMNS only; PRESS_OUTCOME_ROW_COLUMNS stays as it is.
   - New exported type `OutcomeLevelBreakdown` with numeric fields respondents, sent, replied, writeAgainBase, writeAgainPositive, efficacyBase, efficacyPositive; OutcomeRoundStats gets `byLevel: Record<OutcomeLevelGroup, OutcomeLevelBreakdown>`, zero-filled for all groups in emptyOutcomeRoundStats.
   - aggregateOutcomes: in the first loop, after effectiveState, count the row into `byLevel[letterLevelGroup(row.letter_levels)]`; in the completed loop, count write_again where writeAgainBase is counted and efficacy exactly where selfEfficacy.outcomesBase is counted. The email is still never read.
5. Tests: letterOutcomesMigration.test.ts gets a describe for 047 covering the migration bullets (read the file like the 046 describe, strip lines whose trimmed text starts with `--` for the code checks, parse the window rows with a regex over lines starting with `('lastcall_`, compare with LASTCALL_ROUND_CONFIG and OUTCOME_COHORTS). internalStatsOutcomes.test.ts gets a describe "aggregateOutcomes by letter level" for the aggregation bullets (existing `outcome()` / `completedForm()` fixtures with letter_levels overrides); the column-count test changes from 18 to 19 plus `toContain("letter_levels")`; add a press-select assertion that letter_levels is absent.
6. Commit only these six files with explicit `git add <paths>` (never -A or .): `feat(quick-261201-lai): Ebene aus den eigenen Bewertungen an Rückmeldungen, Migration 047 (nicht angewendet)`, short body, Co-Authored-By trailer from the session.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/letterOutcomesMigration.test.ts src/__tests__/internalStatsOutcomes.test.ts src/__tests__/internalStats.test.ts src/__tests__/statsKeyFigures.test.ts && npx tsc --noEmit && cd .. && test "$(grep -v '^ *--' web/supabase/migrations/047_letter_outcomes_letter_levels.sql | grep -c 'submit_letter_outcome')" = 0 && test "$(grep -c 'BEFORE INSERT ON public.letter_outcomes' web/supabase/migrations/047_letter_outcomes_letter_levels.sql)" -ge 1 && test "$(grep -c '^ *(.lastcall_20' web/supabase/migrations/047_letter_outcomes_letter_levels.sql)" -ge 3 && test "$(grep -c 'byLevel' web/src/lib/internalStats/outcomes.ts)" -ge 2 && grep -q '047_letter_outcomes_letter_levels.sql' web/supabase/MIGRATION_STATUS.md && test -z "$(git diff --name-only 8307f19 -- web/src/lib/actions/submitOutcome.ts)"</automated>
  </verify>
  <done>047 exists (absent at HEAD), unapplied, with guard, CHECK, invoker helper without API grants, defined-and-guarded insert trigger, in-transaction backfill, assertions and a counts-only SELECT; the window drift test ties SQL to LASTCALL_ROUND_CONFIG; aggregateOutcomes returns byLevel with sums equal to the round totals; private select reads letter_levels, press select does not; submitOutcome.ts unchanged; listed suites and tsc pass; one local commit with exactly these six files.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Level table on /stats/intern and the Datenschutz sentence</name>
  <files>web/src/app/stats/intern/page.tsx, web/src/__tests__/internalStatsPage.test.ts, web/src/app/(site)/datenschutz/page.tsx</files>
  <read_first>web/src/app/stats/intern/page.tsx (lines 137-170 and 2028-2230), web/src/components/internalStats/ColumnChart.tsx (lines 140-165), web/src/lib/internalStats/view.ts (lines 160-186 formatShare, line 414 isSmallBasis), web/src/__tests__/internalStatsPage.test.ts (lines 1-130), web/src/app/(site)/datenschutz/page.tsx (lines 600-725), /Users/thomas/Developer/signs-of-ai-writing.md</read_first>
  <behavior>
    - a round with known levels renders "Nach Ebene des Briefs" with "Kommune" and "Mehrere Ebenen" rows, hides groups with zero respondents, and contains no NaN
    - a round where every respondent is unknown renders "Für diese Runde ist noch keine Ebene bekannt." instead of the table
  </behavior>
  <action>
Expand from the proven data path to the screen and the privacy text. Per L-04, L-05, L-06 and D-E.

1. page.tsx: add a local component `LevelBreakdown({ round })` and render it in OutcomeRoundBlock directly after the Briefweg block. Labels: Bund, Land, Kommune, "Mehrere Ebenen", "Unbekannt". If no respondent has a known group (all in unbekannt, or none at all), render `<EmptyState>` with "Für diese Runde ist noch keine Ebene bekannt." Otherwise: SubHeading "Nach Ebene des Briefs" with BasisBadge when the known respondents are below SHARE_PERCENT_MIN_BASE (isSmallBasis); a table in an `overflow-x-auto` wrapper with the ColumnChart.tsx table classes; columns Ebene, Rückmeldungen (formatNumber), Reaktion erhalten (formatShare(replied, sent)), Wieder schreiben (formatShare(writeAgainPositive, writeAgainBase)), Handlungsfähigkeit eher ja (formatShare(efficacyPositive, efficacyBase)); rows with zero respondents are skipped. Below it one `font-body text-xs text-warmgrau/70` note: level from the person's own reviews in the round's letter window (Empfänger-Ebene), "Mehrere Ebenen" means letters to different levels, letters to a fixed campaign address and people without a review count as "Unbekannt", Reaktion counts among senders like the Briefweg, the other two columns only from finished forms. Reuse imports already on the page; no new component file.
2. internalStatsPage.test.ts: one test per behavior bullet, built like the existing November render test (aggregateOutcomes over fixture rows with letter_levels, mocked getInternalStatsWithBaseline).
3. Datenschutz page, section 18 "Rückmeldung zur letzten E-Mail", first paragraph, directly before the sentence "Die E-Mail-Adresse wird für die Zuordnung und Löschung benötigt.": exactly one sentence containing the phrase "Ebene Ihrer Briefe". Sie-form for the reader, ich-form for Thomas, no em dash, plain words, checked against signs-of-ai-writing.md. Wording to adapt: "Für zusammengefasste, anonyme Auswertungen ordne ich Ihren Antworten automatisch die politische Ebene Ihrer Briefe (Bund, Land oder Kommune) aus Ihren Bewertungen zu (Abschnitt 17)." Do not change section 19 or the "Stand" line (already 1. Dezember 2026).
4. Commit only these three files: `feat(quick-261201-lai): Rückmeldungen nach Ebene auf /stats/intern, Hinweis in der Datenschutzerklärung`, Co-Authored-By trailer. Then run the full checks from the verification section; if anything outside the two known failures breaks, fix it within this plan's files in a follow-up commit (no amend).
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/internalStatsPage.test.ts src/__tests__/internalStatsOutcomes.test.ts src/__tests__/youthLegalPages.test.ts src/__tests__/privacyEmail.test.ts src/__tests__/datenloeschenPage.test.ts && npx tsc --noEmit && cd .. && test "$(grep -c 'Nach Ebene des Briefs' web/src/app/stats/intern/page.tsx)" -ge 1 && test "$(grep -c 'Ebene Ihrer Briefe' 'web/src/app/(site)/datenschutz/page.tsx')" -ge 1 && test "$(grep -c '—' 'web/src/app/(site)/datenschutz/page.tsx')" -le 1</automated>
  </verify>
  <done>/stats/intern renders the level table or the empty state per sent round with the formatShare rule; public /stats untouched; the Datenschutz page carries the one new section 18 sentence (phrase count 0 at HEAD, now 1; em dash count stays 1); listed suites and tsc pass; one local commit with exactly these three files.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| PostgREST (anon/authenticated) -> public schema | any function in public is callable through /rest/v1/rpc unless EXECUTE is revoked |
| writer RPC -> letter_outcomes trigger | the trigger runs inside every Rückmeldung insert |
| SQL Editor (Thomas) -> production data | 047 changes schema and backfills rows in one transaction |
| owner page -> browser | /stats/intern renders aggregates behind the owner cookie |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-lai-01 | Information disclosure | public.letter_outcome_levels(text,text) | high | mitigate | Functions get EXECUTE for PUBLIC by default, which would let anyone probe whether an address has reviews and which levels: REVOKE ALL FROM PUBLIC, anon, authenticated, SECURITY INVOKER (anon has no reviews access anyway), assertion block checks has_function_privilege, migration test checks the REVOKE lines. |
| T-lai-02 | Denial of service | trigger letter_outcomes_fill_levels | high | mitigate | EXCEPTION WHEN OTHERS leaves letter_levels NULL so a save never fails; lookup only for the first insert per (email, cohort); helper self-test and the non-swallowing backfill fail the migration at apply time instead of at save time. |
| T-lai-03 | Denial of service | push before 047 | medium | mitigate | user_setup and MIGRATION_STATUS say "before push"; only the owner page's outcome read is affected; Rückmeldung saves work with and without 047; applying early is safe. |
| T-lai-04 | Tampering | 047 half-applied or wrong backfill | medium | mitigate | Single BEGIN/COMMIT, guard for 046, assertion block, backfill only WHERE letter_levels IS NULL, no DROP and no change to the writer RPC (gate and test). |
| T-lai-05 | Information disclosure | linking reviews to Rückmeldungen (DSGVO transparency) | medium | mitigate | Section 18 sentence names the linkage and its purpose; only aggregates on the owner-only page; public /stats and the press select stay without levels; stats code never reads the email. |
| T-lai-06 | Information disclosure | migration output in the SQL Editor | low | mitigate | Final SELECT and assertions return counts only, no email or payload values. |
| T-lai-SC | Tampering | npm/pip/cargo installs | low | accept | No package is installed in this plan. |
</threat_model>

<verification>
- `cd web && npx tsc --noEmit` exits 0.
- `cd web && npx jest` is green except the known campaignList.test.ts and campaignManagerLayout.test.ts failures.
- `cd web && npx eslint src/lib/internalStats/outcomes.ts src/app/stats/intern/page.tsx "src/app/(site)/datenschutz/page.tsx"` reports no errors.
- `git log --oneline -2` shows two new local commits; `git show --name-only HEAD~1..HEAD` lists only files from files_modified; `git status --porcelain web/src/components/campaigns/CampaignLogo.tsx .planning/quick/261201-09k-add-unit-tests-for-the-repeat-letter-hin/` still shows them modified/untracked and uncommitted.
- No push, no migration run, no Supabase or Mistral call happened.
</verification>

<success_criteria>
After Thomas applies 047, every Rückmeldung (old and new) carries the political level of the person's own reviewed letters without any app write change or new question; /stats/intern breaks reply, write-again and Handlungsfähigkeit down by Bund, Land, Kommune, mehrere and unbekannt; the Datenschutzerklärung explains the linkage in one sentence.
</success_criteria>

<output>
Create `.planning/quick/261201-lai-ebene-in-rueckmelde-auswertung/261201-lai-SUMMARY.md` when done. Record the chosen option, deviations D-A to D-G, the coverage estimate, the frontend note and the readPoliticalLevel side note. End with an ordered "Nächste Schritte für Thomas": (1) apply 047 in the SQL Editor (046 is live) and look at the count table it returns, (2) push, (3) open /stats/intern and check the level table per round; October will be mostly Bund.
</output>
