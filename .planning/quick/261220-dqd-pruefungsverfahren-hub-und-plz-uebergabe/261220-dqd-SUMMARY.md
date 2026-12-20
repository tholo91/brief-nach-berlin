---
phase: quick-261220-dqd
plan: 01
subsystem: campaigns
tags: [plz, wizard-handoff, seo-subpage, routing]
requires: []
provides:
  - parsePlzParam (shared strict 5-digit PLZ parser)
  - "/kampagne/[slug]?plz= prefill through the wizard handoff"
  - "/pruefungsverfahren hub page with PLZ routing"
affects: [campaigns, sitemap]
key-files:
  created:
    - web/src/lib/campaigns/pruefungsverfahren.ts
    - web/src/app/(site)/pruefungsverfahren/page.tsx
    - web/src/__tests__/pruefungsverfahren.test.ts
  modified:
    - web/src/lib/lookup/mdbContactQuery.ts
    - web/src/app/(site)/kampagne/[slug]/page.tsx
    - web/src/components/campaigns/CampaignHero.tsx
    - web/src/components/campaigns/CampaignIssueStarter.tsx
    - web/src/app/sitemap.ts
    - web/src/__tests__/MdbLookupCard.test.ts
    - web/src/__tests__/campaignPage.test.ts
    - web/src/__tests__/campaignHero.test.ts
decisions:
  - "?plz= is only read on the server page and handed down as initialPlz; the existing handoff and WizardShell hydration are unchanged"
  - "Canonical of /kampagne/<slug> stays without query, so ?plz= URLs are not indexed as duplicates"
metrics:
  tasks: 3
  files: 11
completed: 2026-12-20
status: complete
commits: 3
plan_head_before: a8cdf55
plan_head_after: 1f290280bfc12613412cf927f7fec9fbece458ee
actuals:
  tokens: 30000
  tasks: 3
  commits: 3
---

# Phase quick-261220-dqd Plan 01: Prüfungsverfahren Hub und PLZ-Übergabe Summary

`/kampagne/<slug>?plz=XXXXX` prefills the PLZ in the wizard via the existing handoff, and `/pruefungsverfahren` routes a PLZ to the Bundesinnenminister and Landesregierung campaigns (Sachsen-Anhalt: only the first).

## Tasks

| Task | Commit | Result |
| ---- | ------ | ------ |
| 1 (tracer) ?plz= to wizard handoff | 15fb689 | parsePlzParam, initialPlz page to Hero to Starter, redirect keeps valid plz |
| 2 routing helper | 601ce9d | resolvePruefungsverfahren (empty, invalid, unknown, ok), ST exclusion |
| 3 hub page + sitemap | 1f29028 | server page with GET form, result links, FAQPage and Article JSON-LD |

## Verification

- `npx jest campaignPage campaignHero MdbLookupCard wizardHandoff pruefungsverfahren seoSubpagesCopy`: all green
- `npx tsc --noEmit`: clean
- `npm run lint`: 0 errors, 10 warnings (same as baseline, none in touched files)
- `wizard-handoff.ts` and `WizardShell.tsx` untouched; page does not import the campaign repository

## F5 (§ 43 BVerfGG)

Confirmed and kept. The statute text on gesetze-im-internet.de says the application can be filed by Bundestag, Bundesrat or Bundesregierung. A Landesregierung only against a party limited to its own Land. The page and FAQ use the first sentence only.

## Deviations from Plan

- RED-before-GREEN was not kept strictly for Task 1: tests and implementation were written in one pass, then run together (all green). Test coverage matches the plan's behavior list.
- Bundesrat voting detail on the page is limited to F2 (twelve Länder in favour) and F6 (Sachsen-Anhalt against). Bayern, Hessen and Sachsen are not named, to stay within F1-F6.
- Plan task 1 said "commit on main"; commits are on the worktree branch as instructed by the orchestrator, no push.
- Commit prefixes `feat(kampagne)` / `feat(pruefungsverfahren)` per orchestrator instead of the plan's `feat(261220-dqd)`.
- The route slug `pruefungsverfahren-dobrindt` is fixed by the plan and appears in hrefs and tests. No other third-party name appears in code.

## Known Stubs

None. The two campaign targets (`pruefungsverfahren-dobrindt`, `pruefungsverfahren-bundesrat`) do not exist in the database yet, so result links 404 until Thomas creates them. Expected per the plan.

## Threat Flags

None. `?plz=` is validated with `/^\d{5}$/` before use; only validated digits reach hrefs and the redirect.

## Self-Check: PASSED

Files and the three commits exist on branch `worktree-agent-acd561fe374369a25`.
