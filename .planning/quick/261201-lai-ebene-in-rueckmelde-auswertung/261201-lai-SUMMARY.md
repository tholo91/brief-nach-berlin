---
phase: quick-261201-lai
plan: 01
subsystem: stats
tags: [supabase, migration, stats, datenschutz]
status: complete
requires: [046_letter_outcomes_third_round]
provides: [letter_outcomes.letter_levels, byLevel in OutcomeRoundStats, Tabelle "Nach Ebene des Briefs"]
affects: [/stats/intern, Datenschutz Abschnitt 18]
key-files:
  created:
    - web/supabase/migrations/047_letter_outcomes_letter_levels.sql
  modified:
    - web/supabase/MIGRATION_STATUS.md
    - web/src/lib/rueckmeldung/cohort.ts
    - web/src/lib/internalStats/outcomes.ts
    - web/src/app/stats/intern/page.tsx
    - web/src/app/(site)/datenschutz/page.tsx
    - web/src/__tests__/letterOutcomesMigration.test.ts
    - web/src/__tests__/internalStatsOutcomes.test.ts
    - web/src/__tests__/internalStatsPage.test.ts
decisions:
  - "Option 3: Spalte + Insert-Trigger + Backfill in der Migration; Writer-RPC und submitOutcome.ts unverändert"
metrics:
  completed: 2026-12-01
actuals:
  tokens: 14000
  tasks: 2
  commits: 2
plan_head_before: e308724191ce8bbc921a0373dc9fab433a589ba7
plan_head_after: a3ab7e1ddc4e3a6186b457b72d420af82657d4fa
commits: 2
---

# Quick 261201-lai: Ebene in der Rückmelde-Auswertung

Rückmeldungen nach Ebene des Briefs (Bund, Land, Kommune, mehrere, unbekannt) auf /stats/intern. Die Ebene kommt per reinem SQL aus den eigenen Bewertungen der Person (Migration 047, nicht angewendet).

## Commits
- 147bd8a: Migration 047, Status-Zeile, cohort.ts-Checkliste, byLevel-Aggregation, Tests
- a3ab7e1: Tabelle auf /stats/intern, ein Satz in Datenschutz Abschnitt 18, Seitentests

## Gewählte Option
Option 3 (Spalte `letter_levels`, `BEFORE INSERT`-Trigger, Backfill in derselben Transaktion). Writer-RPC, `submitOutcome.ts` und `getInternalStats.ts` unverändert.

## Abweichungen
D-A bis D-G wie im Plan umgesetzt (Fenster beidseitig, Vorrang representativeLevel vor selectedLevel vor politicalLevel, NULL = nicht ermittelt, Lookup nur beim ersten Insert je (email, cohort), Mindest-n über formatShare, cohort.ts-Checkliste, "Fixed" zählt als Unbekannt). Keine weiteren Abweichungen. Kleine Absicherungen: `array_position(..., NULL::text)` und `NULL::text[]` mit expliziten Typen, weil kein lokales Postgres zum Testen existiert.

## Abdeckung (Schätzung aus Code und Datum, nicht aus der DB)
- November und Dezember: nahe 100 %, Lücken nur bei Briefen an feste Kampagnenadressen oder Payloads ohne Ebenenfelder.
- Oktober: fast nur Bund; wer nur auf der Mai-Liste war und keine Backlog-Bewertung hat, bleibt Unbekannt.

## Frontend-Hinweis
Nur eine Owner-Tabelle auf /stats/intern im bestehenden Tabellenstil (ColumnChart) mit SubHeading, BasisBadge, EmptyState. Kein neues visuelles Muster, daher kein /frontend-design.

## Nebenbefund (nicht behoben)
`readPoliticalLevel` in aggregate.ts liest selectedLevel, dann politicalLevel. Briefe vor dem Land/Kommune-Rollout können dort unter der Klassifikator-Schätzung statt unter Bund laufen.

## Prüfung
- `npx tsc --noEmit`: Exit 0
- Jest gesamt: 211 von 213 Suites grün, 2853 von 2855 Tests; die zwei Fehler sind die bekannten campaignList.test.ts und campaignManagerLayout.test.ts (hängen an der uncommitteten CampaignLogo.tsx)
- ESLint auf outcomes.ts, stats/intern/page.tsx, datenschutz/page.tsx: keine Meldungen
- Kein Push, keine Migration ausgeführt, kein Supabase- oder Mistral-Zugriff

## Nächste Schritte für Thomas
1. 047 im SQL Editor anwenden (046 ist live) und die Zähltabelle am Ende ansehen.
2. Pushen.
3. /stats/intern öffnen und die Ebenen-Tabelle je Runde prüfen; Oktober ist überwiegend Bund.

## Self-Check: PASSED
Dateien vorhanden, Commits 147bd8a und a3ab7e1 in HEAD, CampaignLogo.tsx und 261201-09k-* unberührt.
