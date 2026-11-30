---
phase: quick-261130-gus
plan: 01
subsystem: wizard, brief-verbessern
tags: [repeat-hint, localStorage, dialog, brief-anpassen]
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
    - web/src/app/(site)/brief-verbessern/page.tsx
    - web/src/lib/improve/feedbackHints.ts
decisions:
  - "Dialog hooks into the PLZ/E-Mail step Weiter (handleStep2Complete), German locale only"
  - "Marker stores only a ms timestamp in localStorage; once-per-tab flag in sessionStorage"
actuals:
  tasks: 3
  commits: 3
plan_head_before: f879d7d64d3552763117acb86bf406aab1b45e56
plan_head_after: 4d5f9f0
---

# Quick 261130-gus: Wiederholer-Hinweis vor neuem Brief und Verbessern-Seite

Repeat writers within 48 hours get offered /brief/anpassen once per tab before a second letter is generated; /brief-verbessern leads with the in-app path. The email CTA was added and then reverted; no mail CTA change ships in the current net diff.

## Commits
- e3009b7 docs(261130-gus): pre-dispatch artifacts for Wiederholer-Hinweis vor neuem Brief und Verbessern-Wege
- 455f11d feat(wizard): Hinweis auf Brief anpassen für Wiederholer:innen
- c692569 feat(email): Brief-anpassen-Button statt Textlink in der Brief-Mail (später zurückgenommen)
- 53ff0d8 fix(brief-verbessern): Anpassen-Weg zuerst, Prompt-Regeln und Hinweise ohne Widerspruch
- e04be48 docs(quick-261130-gus): Summary und Stand für Wiederholer-Hinweis
- 4d5f9f0 Revert "feat(email): Brief-anpassen-Button statt Textlink in der Brief-Mail"

## Verification
- Historical before the email CTA revert: 11 targeted Jest suites, 116 tests and 30 snapshots passed; Mistral was not called.
- Historical `npx tsc --noEmit`: clean; `npm run lint`: 0 errors, 9 pre-existing warnings.
- The historical email snapshot diff had three CTA hunks. The later revert removes them from the net diff.
- Final net diff: repeat-hint and brief-improvement code; no email template, email test or email snapshot changes.
- Manual browser smoke: not run

## Deviations from Plan
The email CTA was added in one commit and reverted in a later commit. Its final email-template effect is zero; the repeat-hint and /brief-verbessern changes remain.

## Known Stubs
None.

## Threat Flags
The marker stores a timestamp only; analytics events carry no additional properties. The §25 TDDDG status for browser storage remains unresolved; Thomas chose a provisional release and captured a minor review follow-up.

## Self-Check: PASSED
