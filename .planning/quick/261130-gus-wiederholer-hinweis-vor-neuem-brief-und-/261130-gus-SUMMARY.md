---
phase: quick-261130-gus
plan: 01
subsystem: wizard, email, brief-verbessern
tags: [repeat-hint, localStorage, dialog, email-cta, brief-anpassen]
status: complete
requirements: [QUICK-261130-gus]
key-files:
  created:
    - web/src/lib/repeatLetterHint.ts
    - web/src/components/wizard/RepeatLetterHintDialog.tsx
    - web/src/__tests__/repeatLetterHint.test.ts
    - web/src/__tests__/briefVerbessernPage.test.ts
  modified:
    - web/src/components/wizard/WizardShell.tsx
    - web/src/components/wizard/Step3Success.tsx
    - web/src/lib/email/buildEmailHtml.ts
    - web/src/__tests__/emailVariantCta.test.ts
    - web/src/__tests__/__snapshots__/letterEmailAdultSnapshot.test.ts.snap
    - web/src/app/(site)/brief-verbessern/page.tsx
    - web/src/lib/improve/feedbackHints.ts
decisions:
  - "Dialog hooks into the PLZ/E-Mail step Weiter (handleStep2Complete), German locale only"
  - "Marker stores only a ms timestamp in localStorage; once-per-tab flag in sessionStorage"
actuals:
  tasks: 3
  commits: 3
plan_head_before: f879d7d64d3552763117acb86bf406aab1b45e56
plan_head_after: c95c005
---

# Quick 261130-gus: Wiederholer-Hinweis vor neuem Brief und Verbessern-Seite

Repeat writers within 48 hours get offered /brief/anpassen once per tab before a second letter is generated; the letter mail has an outlined "Brief anpassen" button and /brief-verbessern leads with the in-app path.

## Commits
- 391bf8a feat(wizard): Hinweis auf Brief anpassen für Wiederholer:innen
- fb89205 feat(email): Brief-anpassen-Button statt Textlink in der Brief-Mail
- c95c005 fix(brief-verbessern): Anpassen-Weg zuerst, Prompt-Regeln und Hinweise ohne Widerspruch

## Verification
- 11 targeted Jest suites: 116 tests, 30 snapshots passed (Mistral never called)
- `npx tsc --noEmit`: clean
- `npm run lint`: 0 errors, 9 pre-existing warnings (none in touched files)
- Letter snapshot diff: exactly 3 hunks, all CTA rows
- Manual browser smoke: not run

## Deviations from Plan
None. Task 2 test and template edit were made in one pass, so the red state of the new email assertions was not observed separately.

## Known Stubs
None.

## Threat Flags
None. Marker holds a timestamp only; track events carry no properties.

## Self-Check: PASSED
