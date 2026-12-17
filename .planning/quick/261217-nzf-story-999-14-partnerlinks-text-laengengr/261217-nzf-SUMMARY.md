---
phase: quick-261217-nzf
plan: 01
subsystem: wizard, seo-pages
tags: [partner-links, wizard, integrationen, story-999.14]
requires: []
provides:
  - "prefillIssueText / resolvePartnerLink helpers"
  - "web/data/partner-links.json partner allowlist"
  - "/integrationen docs page with sitemap entry"
affects: [WizardShell, andere-tools, sitemap]
key-files:
  created:
    - web/data/partner-links.json
    - web/src/lib/partner-links.ts
    - web/src/__tests__/partnerLinks.test.ts
    - web/src/app/(site)/integrationen/page.tsx
    - web/src/__tests__/integrationenPage.test.ts
  modified:
    - web/src/components/wizard/WizardShell.tsx
    - web/src/app/sitemap.ts
    - web/src/app/(site)/andere-tools/page.tsx
decisions:
  - "quelle is read once via lazy useState because writeDataToParams strips it from the URL after mount"
status: complete
commits: 3
plan_head_before: 1143ba2a48c687b123c6d12906a4ee6c7386d296
plan_head_after: 576ecff26ba83a9dd5474290ed6f9c6264419aae
actuals:
  tasks: 3
  commits: 3
completed: 2026-12-17
---

# Quick 261217-nzf: Partnerlinks (Story 999.14) Summary

`?text=` prefill capped at ISSUE_TEXT_MAX, JSON-based partner hint ("Du kommst von ...") in step 1, docs page `/integrationen`, and a subtle link from `/andere-tools`.

## Commits

- fc844bb feat(261217-nzf): Partnerlink-Hinweis und Längengrenze für text im Wizard
- b54189a feat(261217-nzf): Doku-Seite /integrationen für Themenlinks
- 576ecff feat(261217-nzf): Link von /andere-tools zu /integrationen

## Verification

- Full Jest: 228 suites, 3038 tests passed.
- `npx tsc --noEmit` clean; eslint clean on all touched files.
- `npm run build` succeeded, `/integrationen` prerendered static.
- `AnalyticsWrapper.tsx` unchanged since 8bc262d.
- Browser check left to the orchestrator (per plan).

## Deviations from Plan

None. Minor note: for Task 2 the page test was written before the page but its RED run was skipped (page and test were verified together green).

## Self-Check: PASSED
