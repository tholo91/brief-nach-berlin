---
phase: quick-261201-kop
plan: 01
subsystem: rueckmeldung
tags: [lastcall, cohort, migration, stats]
requires: [040_letter_outcomes_second_round]
provides: [lastcall_2026_12 answer path, December export/send config, November round on /stats]
affects: [web/src/lib/rueckmeldung/cohort.ts, /stats, /stats/intern]
key-files:
  created:
    - web/supabase/migrations/046_letter_outcomes_third_round.sql
  modified:
    - web/src/lib/rueckmeldung/cohort.ts
    - web/supabase/MIGRATION_STATUS.md
    - web/src/__tests__/letterOutcomesMigration.test.ts
    - web/src/__tests__/rueckmeldungToken.test.ts
    - web/src/__tests__/outcomeAction.test.ts
    - web/src/__tests__/lastcallCohortExport.test.ts
    - web/src/__tests__/lastcallSender.test.ts
    - web/src/__tests__/internalStatsOutcomes.test.ts
    - web/src/__tests__/internalStatsPage.test.ts
decisions:
  - "Migration numbered 046 (not 041): 041 to 045 already exist"
  - "November marked sent with deliveredCount 184 as placeholder until the Brevo report"
metrics:
  completed: 2026-12-01
  tasks: 3
status: complete
actuals:
  tokens: 30000
  tasks: 3
  commits: 3
plan_head_before: 25823839f897b57a71580931afd1e16adb3d403a
plan_head_after: 8d24deed702dde40d3c55cbafa151dab84175d11
---

# Quick 261201-kop: Dritte Rückmelde-Welle (lastcall_2026_12) Summary

Cohort `lastcall_2026_12` end to end (token, action, migration 046 unapplied, export/send switched to December window 01.10. to 31.10.2026) and the November round (184 sent) shown on /stats.

## Commits

- `5a1b99e` Task 1: cohort, December round + config, migration 046 (not applied), MIGRATION_STATUS row, drift test, token/action tests
- `d1a2986` Task 2: `ACTIVE_LASTCALL_COHORT` = December; window, chain and sender-refusal tests
- `8d24dee` Task 3: November sentAt 2026-11-16T16:53:00Z, sentCount 184, deliveredCount 184 (placeholder); stats tests

## Deviations from Plan

- **Migration number:** 046 instead of 041 as in the brief (041 to 045 exist). Content as specified. Documented in the plan.
- **Guard in 046:** counts both constraints (`letter_outcomes_cohort_allowed`, `letter_outcomes_letter_sent_allowed`) via pg_constraint; none otherwise.
- **.gitignore:** no edit needed, existing wildcard patterns already ignore all December files (check-ignore exit 0 for csv, tmp, journal, lock, preflight).
- No other deviations.

## /stats consequences

- November is now the latest round: press dashboard shows it, October moves under "Frühere Runden".
- Key figure "würde wieder schreiben" cites "Runde November 2026" and is hidden while November has fewer than 30 such answers (existing rule).
- /stats/intern shows 184 delivered as a fixed value until corrected from the Brevo report.
- December stays hidden (sentCount 0).

## Verification

- `cd web && npx tsc --noEmit`: exit 0
- Full jest: 211 of 213 suites pass; 2838 of 2840 tests pass.
- Failing, pre-existing and untouched: `campaignList.test.ts`, `campaignManagerLayout.test.ts` (CampaignLogo.tsx, uncommitted change not part of this plan).
- Nothing sent, pushed, migrated or called against Mistral/Supabase. CampaignLogo.tsx and `.planning/quick/261201-09k-*` untouched.

## Known Stubs

None. December `sentAt`/`sentCount`/`deliveredCount` are intentionally empty until after the send (checklist comment in cohort.ts).

## Nächste Schritte für Thomas

1. Apply `046_letter_outcomes_third_round.sql` in the Supabase SQL Editor.
2. Push.
3. `cd web && npx tsx scripts/export-lastcall-cohort.ts` and check the counts.
4. `--preview`, `--check-token`, `--dry-run`, then the real send, passing `.lastcall-cohort-2026-12.csv` explicitly (the send-lastcall-batch skill may still name older file names).
5. Correct the November `deliveredCount` from the Brevo report.
6. After the December send, fill `sentAt`, `sentCount`, `deliveredCount` of the December entry in cohort.ts and deploy.

## Self-Check: PASSED

046 file exists; commits 5a1b99e, d1a2986, 8d24dee are on main.
