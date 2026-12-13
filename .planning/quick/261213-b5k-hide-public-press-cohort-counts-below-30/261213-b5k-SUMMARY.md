---
quick_id: 261213-b5k
slug: hide-public-press-cohort-counts-below-30
status: complete
date: 2026-12-13
---

# Public press figures and baseline lint

## Completed

- Public press page and PDF hide positive counts and bases below 30 responses.
- Internal press statistics retain their exact counts.
- The wizard's delayed letter hint passes the React lint rule and still hides after edits.

## Verification

- `npx tsc --noEmit`: passed.
- `npm run lint`: passed with 9 existing warnings.
- `npm run build`: passed.
- `npm test -- --runInBand`: 225 suites and 3,006 tests passed.

## Commits

- `08973f7` — `fix(wizard): avoid state update in effect`
- `d732e79` — `feat(stats): redesign dashboards and press page`
