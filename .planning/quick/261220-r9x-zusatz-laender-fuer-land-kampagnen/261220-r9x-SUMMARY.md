---
phase: quick-261220-r9x
plan: 01
subsystem: campaigns
tags: [land-campaigns, recipient-guard, wizard, migration, prompt]
requires:
  - quick-261220-dqd (Prüfungsverfahren-Hub)
  - migration 048 (land_recipient)
provides:
  - "campaigns.extra_states / excluded_states (Migration 049, nicht angewendet)"
  - "parseCampaignLandStates, erweiterter resolveRecipientSelection"
  - "Wizard-Auswahl 'An andere Länder schreiben'"
affects:
  - generate-letter route, selectPolitician, resendLetter, submitWizard
  - CampaignHero, /pruefungsverfahren PlzWeiche
tech-stack:
  added: []
  patterns: ["Guard als einzige Quelle der Wahrheit für erlaubte Empfänger", "tolerante Zeilen-Parser wie parseCampaignPartyRule"]
key-files:
  created:
    - web/supabase/migrations/049_campaign_extra_states.sql
    - web/src/__tests__/step3CampaignExtraStates.test.ts
    - .planning/local/2026-12-20-zusatz-laender-pruefungsverfahren.sql (gitignored, nicht ausgeführt)
  modified:
    - web/supabase/MIGRATION_STATUS.md
    - web/src/lib/campaigns/schema.ts
    - web/src/lib/campaigns/repository.ts
    - web/src/lib/lookup/resolveRecipient.ts
    - web/src/lib/lookup/rathausRecipient.ts
    - web/src/lib/validation/wizardSchemas.ts
    - web/src/app/api/generate-letter/route.ts
    - web/src/lib/generation/generateLetter.ts
    - web/src/lib/types/wizard.ts
    - web/src/lib/actions/submitWizard.ts
    - web/src/components/wizard/WizardShell.tsx
    - web/src/components/wizard/Step3Success.tsx
    - web/src/lib/i18n/wizardCopy.ts
    - web/src/components/campaigns/CampaignHero.tsx
    - web/src/lib/campaigns/pruefungsverfahren.ts
    - web/src/lib/actions/pruefungsverfahren.ts
    - web/src/app/(site)/pruefungsverfahren/PlzWeiche.tsx
decisions:
  - "Ausschluss über zweite Spalte excluded_states (konfigurierbar, wiederverwendbar), nicht über Slug- oder ST-Sonderfälle"
  - "Guard lehnt einen Land-Key bei freien Briefen, Bund-, Fixed- und Minister-Kampagnen ab"
  - "Zusatz-Länder in submitWizard laufen durch resolveRecipientSelection, damit UI-Optionen und Serverannahme identisch sind"
status: complete
commits: 4
plan_head_before: 672114667717207a37059c9c29d45152a8b139c6
plan_head_after: 54afd67b7c564b63dc5118605bac973574e205e8
actuals:
  tokens: 60000
  tasks: 3
  commits: 4
completed: 2026-12-20
---

# Phase quick-261220-r9x Plan 01: Zusatz-Länder für Land-Kampagnen Summary

Landeskampagnen mit `land_recipient` institution/head können pro Kampagne zusätzliche Länder anbieten (`extra_states`) und das eigene Land ausschließen (`excluded_states`); der gemeinsame Server-Guard entscheidet, der Wizard zeigt das eigene Land vorausgewählt plus eine eingeklappte Liste "An andere Länder schreiben".

## Commits

| Task | Commit | Inhalt |
| --- | --- | --- |
| 1 (tracer) | 84280ba | Migration 049, Schema/Parser, Guard, zod-Schema, Prompt-Kontextsatz, Tests |
| 2 | 1abde6d | submitWizard-Extras, WizardShell, Step3Success-Picker, Copy (de/en/tr), Tests |
| 3 | d4abbbd | Kampagnenseiten-Hinweis, Hub für Sachsen-Anhalt (`ownStateExcluded`), Tests |
| Fix | 54afd67 | Alter Test an die neue Regel angepasst (Land-Key ohne Kampagne wird abgelehnt) |

Lokal, nichts gepusht. `page.tsx` von Thomas blieb unberührt (weiter nur uncommitted modifiziert). Das lokale SQL liegt gitignored unter `.planning/local/2026-12-20-zusatz-laender-pruefungsverfahren.sql`, nicht ausgeführt.

## Verification

- Jest, alle 17 Plan-Suites: 288 Tests grün. Gesamte Suite: 230 Suites, 3127 Tests grün (nach dem Fix).
- `npx tsc --noEmit`: Exit 0.
- `npm run lint`: 0 Fehler, 12 Warnings (Baseline 0/12, keine neuen).
- Akzeptanz-Greps: `senderBundeslandName` in route.ts 2x, `otherStatesToggle` 4x, `bundesratExcluded` 0 Treffer, `selectPolitician.ts`/`resendLetter.ts`/`wizard-handoff.ts`/`CampaignIssueStarter.tsx` ohne Diff.
- Mistral wurde nirgends real aufgerufen (Tests mocken `@/lib/mistral` bzw. `generateLetter`). Migration und SQL nicht ausgeführt.

## Deviations from Plan

**1. [Rule 1 - Bug/Test] Bestehende Tests kodierten die alte Regel**
- `landesregierungHeads.test.ts` und `generateLetterRouteHardening.test.ts`: der Fall `bundeslandKey: "BY"` galt als ungültig, ist jetzt schema-gültig (der Guard entscheidet). Auf `"XX"` umgestellt.
- `landesregierungRecipient.test.ts`: erwartete, dass ein Client-Key bei freiem Brief ignoriert wird. Der Guard lehnt ihn jetzt ab (strenger, laut Plan: freie Briefe lehnen den Key ab). Test angepasst, eigener Commit 54afd67.

**2. [Ablauf] Task 2 und 3: Tests nicht strikt vor dem Code grün/rot belegt**
- Task 1 und der Step3-/Hero-/Hub-Teil liefen RED dann GREEN. Die submitWizard-Tests in `campaignRolloutSafety.test.ts` wurden erst nach der Implementierung geschrieben (liefen sofort grün).

**3. [Git] Commits auf `main`**
- Der Plan und der Orchestrator sehen lokale Commits auf `main` vor (trunk-based, Vorgänger-Commits ebenfalls auf main). Der Protected-Branch-Guard wurde daher nicht als Abbruch gewertet; kein `update-ref`, kein Push.

Sonst: Plan wie geschrieben umgesetzt.

## Auth Gates

Keine.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche außerhalb des Threat Models (T-r9x-01 bis -05 abgedeckt: Guard, zod-Enum, CHECK-Constraints, Prompt-Block).

## Follow-ups für Thomas

- **Anwenden:** Migration 049 im SQL Editor, danach das lokale UPDATE (`.planning/local/2026-12-20-zusatz-laender-pruefungsverfahren.sql`). Vorher zeigt die Kampagne keine Zusatz-Länder, nichts bricht.
- **FAQ in `web/src/app/(site)/pruefungsverfahren/page.tsx`** (ca. Zeilen 60-61, auch im FAQPage-JSON-LD) sagt noch, Sachsen-Anhalt bekomme nur den Brief an den Bundesinnenminister. Das stimmt nach diesem Umbau nicht mehr. Datei war tabu (uncommitted Änderungen).
- **`web/supabase/MIGRATION_STATUS.md` hat keine Zeile für 048** (`048_campaign_land_recipient.sql`). Hier nicht behoben.
- **Manuelle Prüfung** (Human-Check aus dem Plan): `/kampagne/pruefungsverfahren-bundesrat?plz=10115` und `?plz=39104`, danach `/pruefungsverfahren` mit 39104.
- D-09 (Haltung je Land im Brief) bleibt Backlog.

## Self-Check: PASSED

- Dateien vorhanden: Migration 049, `step3CampaignExtraStates.test.ts`, lokales SQL (gitignored, `git ls-files` leer).
- Commits 84280ba, 1abde6d, d4abbbd, 54afd67 liegen im Verlauf von HEAD.
