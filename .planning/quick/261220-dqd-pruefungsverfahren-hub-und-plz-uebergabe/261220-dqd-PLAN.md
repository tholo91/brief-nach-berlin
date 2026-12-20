---
phase: quick-261220-dqd
plan: 01
quick_id: 261220-dqd
mode: quick
type: execute
wave: 1
depends_on: []
files_modified:
  - web/src/lib/lookup/mdbContactQuery.ts
  - web/src/app/(site)/kampagne/[slug]/page.tsx
  - web/src/components/campaigns/CampaignHero.tsx
  - web/src/components/campaigns/CampaignIssueStarter.tsx
  - web/src/__tests__/MdbLookupCard.test.ts
  - web/src/__tests__/campaignPage.test.ts
  - web/src/__tests__/campaignHero.test.ts
  - web/src/lib/campaigns/pruefungsverfahren.ts
  - web/src/__tests__/pruefungsverfahren.test.ts
  - web/src/app/(site)/pruefungsverfahren/page.tsx
  - web/src/app/sitemap.ts
autonomous: true
requirements:
  - PKG-4-plz-handoff
  - PKG-5-pruefungsverfahren-hub

estimate:
  tokens: 70000
  raw_tokens: 70000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "Opening /kampagne/<slug>?plz=10115 and pressing Weiter opens the wizard contact step with PLZ 10115 prefilled, for Bund, Land and Fixed campaigns alike"
    - "A ?plz= value that is not exactly 5 digits (or a repeated plz param) is ignored: the campaign page renders normally and the wizard starts with an empty PLZ"
    - "/pruefungsverfahren states the 18.12.2026 Bundesrat decision factually, uses only review-procedure wording, and offers an accessible 5-digit PLZ input"
    - "A valid non-ST PLZ shows two links: /kampagne/pruefungsverfahren-dobrindt?plz=XXXXX and /kampagne/pruefungsverfahren-bundesrat?plz=XXXXX"
    - "A Sachsen-Anhalt PLZ shows only the Bundesinnenminister link plus a short factual note; an unknown PLZ shows a friendly error; a malformed PLZ shows a format error"
    - "/pruefungsverfahren renders without any campaign existing in the database and is listed in the sitemap with FAQPage and Article JSON-LD"
  artifacts:
    - path: web/src/lib/lookup/mdbContactQuery.ts
      provides: "parsePlzParam(value) shared strict 5-digit PLZ parser, reused by resolveMdbContactQuery"
      exports: ["parsePlzParam", "resolveMdbContactQuery"]
    - path: web/src/app/(site)/kampagne/[slug]/page.tsx
      provides: "Reads optional searchParams.plz, passes initialPlz to CampaignHero, keeps plz on slug redirect"
    - path: web/src/components/campaigns/CampaignIssueStarter.tsx
      provides: "Writes plz into the wizard handoff when initialPlz is set"
    - path: web/src/lib/campaigns/pruefungsverfahren.ts
      provides: "resolvePruefungsverfahren(rawPlz) routing helper with ST exclusion"
      exports: ["resolvePruefungsverfahren", "PRUEFUNGSVERFAHREN_SLUGS"]
    - path: web/src/app/(site)/pruefungsverfahren/page.tsx
      provides: "Hub page with facts, PLZ GET form and result links"
      min_lines: 120
    - path: web/src/__tests__/pruefungsverfahren.test.ts
      provides: "Helper routing tests and page render/copy tests"
  key_links:
    - from: "web/src/app/(site)/kampagne/[slug]/page.tsx"
      to: "web/src/components/campaigns/CampaignHero.tsx"
      via: "initialPlz prop"
      pattern: "initialPlz"
    - from: web/src/components/campaigns/CampaignHero.tsx
      to: web/src/components/campaigns/CampaignIssueStarter.tsx
      via: "initialPlz prop"
      pattern: "initialPlz=\\{initialPlz\\}"
    - from: web/src/components/campaigns/CampaignIssueStarter.tsx
      to: web/src/lib/wizard-handoff.ts
      via: "saveHandoff({ ..., plz })"
      pattern: "plz: initialPlz"
    - from: "web/src/app/(site)/pruefungsverfahren/page.tsx"
      to: web/src/lib/campaigns/pruefungsverfahren.ts
      via: "resolvePruefungsverfahren(searchParams.plz)"
      pattern: "resolvePruefungsverfahren"
    - from: web/src/lib/campaigns/pruefungsverfahren.ts
      to: web/src/lib/lookup/plzLookup.ts
      via: "lookupPLZWithLevel(plz).bundeslandKey"
      pattern: "lookupPLZWithLevel"
---

<objective>
Build the two code packages for the "Prüfungsverfahren" letter campaign hub:

1. Package 4 (Task 1, tracer): `/kampagne/[slug]?plz=XXXXX` prefills the PLZ in the wizard through the existing sessionStorage handoff, for all campaign target levels.
2. Package 5 (Tasks 2+3): a new server-rendered page `/pruefungsverfahren`. It gives the facts, takes a PLZ and links to the two campaigns with `?plz=` attached. Sachsen-Anhalt gets only the Bundesinnenminister route.

Purpose: one shareable link that takes a reader from the news to the right handwritten letter in two taps.

Output: a shared PLZ param parser, the handoff wiring, a routing helper with tests, the hub page and a sitemap entry. Each task gets its own local commit on `main`. Nothing gets pushed.

Spec constraints (from the orchestrator brief; IDs for traceability):
- C-01: `?plz=` accepted only as exactly 5 digits; anything else silently ignored.
- C-02: Extend existing mechanisms (wizard-handoff `plz` field, WizardShell handoff hydration, `?plz=` parsing in mdbContactQuery), no second copy.
- C-03: Must work for Fixed, Land and Bund campaigns.
- C-04: Hub must not depend on the campaigns existing in the DB (they do not exist yet).
- C-05: Copy: German, "ich" never "wir/uns", no em/en dashes, brand spelled "Brief-nach-Berlin", always "Prüfung durch das Bundesverfassungsgericht" / "Prüfungsverfahren", never the German word for a party ban, no party rhetoric, neutral (gemeinnützig).
- C-06: Sachsen-Anhalt (bundeslandKey `ST`) gets only the Bundesinnenminister route plus a factual note.
- C-07: No third-party names (no campaign creator, no organisation, no logo) anywhere in code, tests or commits.
- C-08: Commit locally on `main`, no push, no SQL, no sending.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@web/AGENTS.md
@.claude/skills/add-subpage/SKILL.md
@.planning/brand-identity.md

Code facts verified by the planner on 2026-12-20 (HEAD a8cdf55):
- `web/src/lib/wizard-handoff.ts`: `WizardHandoff.plz?: string` already exists; `peekHandoff()` keeps it only when it matches 5 digits, for any `source` (including `"campaign"`). `entryStepForHandoff` returns 2 for campaign handoffs, so the contact step (with the PLZ field) still shows. No change needed there.
- `web/src/components/wizard/WizardShell.tsx` around line 249: `...(handoff.plz && !current.plz ? { plz: handoff.plz } : {})`. It already prefills the PLZ from the handoff. No change needed.
- `web/src/components/campaigns/CampaignIssueStarter.tsx` `continueToWizard` calls `saveHandoff({...})` (around line 118) and then `router.push(WIZARD_PATH)`. This is the only place where the campaign handoff gets written.
- `web/src/lib/lookup/mdbContactQuery.ts` holds the existing `?plz=` parse (inline regex inside `resolveMdbContactQuery`), tested in `web/src/__tests__/MdbLookupCard.test.ts`.
- `lookupPLZWithLevel` (`web/src/lib/lookup/plzLookup.ts`) imports several MB of static JSON. It must only ever run server-side: never import it, or a module that imports it, from a `"use client"` file.
- Static data: 39104 and 06108 map to `ST`, 10115 to `BE`, 28195 to `HB`, 80331 to `BY`; 00000, 99999 and 01001 have no bundeslandKey (use them as "unknown").
- Async-searchParams page pattern in this repo: `web/src/app/(site)/schule/page.tsx` (around lines 105-109), `searchParams: Promise<{ [key: string]: string | string[] | undefined }>`.
- Comparable subpage (layout, tone, neutrality FAQ wording, gemeinnützig line): `web/src/app/(site)/was-tun-gegen-extreme-parteien/page.tsx`.
- Snippet-limit and dash checks to mirror: `web/src/__tests__/seoSubpagesCopy.test.ts` (`expectSnippetLimits`, `DASHES`).
- Jest runs only `web/src/__tests__/**/*.test.ts` in a node environment (no DOM). Render pages with `renderToStaticMarkup`; await async page components first.
- Baselines at HEAD: `npx tsc --noEmit` clean; `npm run lint` 0 errors / 10 warnings; `npx jest campaignPage campaignHero MdbLookupCard seoSubpagesCopy` 52 passing; `web/src/app/(site)/pruefungsverfahren/` does not exist; the sitemap has no `pruefungsverfahren` entry.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1 (Package 4, tracer): ?plz= on /kampagne/[slug] flows into the wizard handoff</name>
  <files>web/src/lib/lookup/mdbContactQuery.ts, web/src/app/(site)/kampagne/[slug]/page.tsx, web/src/components/campaigns/CampaignHero.tsx, web/src/components/campaigns/CampaignIssueStarter.tsx, web/src/__tests__/MdbLookupCard.test.ts, web/src/__tests__/campaignPage.test.ts, web/src/__tests__/campaignHero.test.ts</files>
  <read_first>
    - web/src/lib/lookup/mdbContactQuery.ts (whole file, 21 lines)
    - web/src/app/(site)/kampagne/[slug]/page.tsx (whole file)
    - web/src/components/campaigns/CampaignHero.tsx (props type and the CampaignIssueStarter call around line 214)
    - web/src/components/campaigns/CampaignIssueStarter.tsx (lines 37-150: props, continueToWizard, saveHandoff)
    - web/src/__tests__/campaignPage.test.ts (mocks at top, compact-slug redirect test around line 101)
    - web/src/__tests__/campaignHero.test.ts (mock of CampaignIssueStarter at lines 17-19)
    - web/src/__tests__/MdbLookupCard.test.ts (resolveMdbContactQuery describe block)
  </read_first>
  <behavior>
    - parsePlzParam("10115") returns "10115"; parsePlzParam of "1011", "101155", "1011a", " 10115", "", null, undefined, and an array ["10115","28195"] all return undefined (per C-01)
    - resolveMdbContactQuery keeps all its existing test results unchanged after switching to parsePlzParam (per C-02)
    - CampaignPage with searchParams { plz: "10115" } renders CampaignHero with initialPlz "10115"
    - CampaignPage with searchParams { plz: "1011a" }, with a repeated plz array, or without any searchParams renders CampaignHero with initialPlz undefined (existing tests that pass only params keep passing)
    - CampaignPage for the compact slug "duisburgretten" with searchParams { plz: "10115" } redirects to "/kampagne/duisburg-retten?plz=10115"; without plz it still redirects to "/kampagne/duisburg-retten"
    - CampaignHero forwards initialPlz unchanged to CampaignIssueStarter
  </behavior>
  <action>
    Write the new test cases first (RED), then implement (GREEN). Per C-02, extend the existing pieces. Do not create a new parser module or a new handoff field.

    1. In `web/src/lib/lookup/mdbContactQuery.ts`, add and export `parsePlzParam(value: string | string[] | null | undefined): string | undefined`. It returns the value only if it is a string matching exactly five ASCII digits (`/^\d{5}$/`), otherwise undefined. No trimming, and arrays are rejected (per C-01). Make `resolveMdbContactQuery` call it instead of its inline regex. Behaviour must stay identical.
    2. In `web/src/app/(site)/kampagne/[slug]/page.tsx`, extend `CampaignPageProps` with an optional `searchParams?: Promise<{ [key: string]: string | string[] | undefined }>` (same shape as `schule/page.tsx`). In `CampaignPage`, await it (`(await searchParams)?.plz`) and compute `initialPlz` via `parsePlzParam`. Leave `generateMetadata` untouched; the canonical stays `/kampagne/<slug>` without the query, so `?plz=` URLs are not indexed as duplicates. When `resolved.shouldRedirect` is true, append `?plz=<initialPlz>` to the `permanentRedirect` target if `initialPlz` is set. Leave the special-campaign redirect and the ended-campaign branch unchanged. Pass `initialPlz` to `<CampaignHero campaign={campaign} initialPlz={initialPlz} />`.
    3. In `web/src/components/campaigns/CampaignHero.tsx`, add an optional `initialPlz?: string` prop and forward it as `initialPlz={initialPlz}` to `CampaignIssueStarter`. Make no visual change.
    4. In `web/src/components/campaigns/CampaignIssueStarter.tsx`, add an optional `initialPlz?: string` prop. Inside `continueToWizard`'s `saveHandoff({...})`, add a conditional spread that sets `plz: initialPlz` when present. Add `initialPlz` to the `useCallback` dependency array. Nothing else changes. WizardShell already hydrates `plz` from the handoff and the contact step stays visible for campaigns, so prefill works for Fixed, Land and Bund campaigns without touching wizard code (per C-03). Do not edit `wizard-handoff.ts` or `WizardShell.tsx`.
    5. Tests:
       - `MdbLookupCard.test.ts`: add a `describe("parsePlzParam")` with the cases from `<behavior>`.
       - `campaignPage.test.ts`: change the `CampaignHero` mock so the rendered markup exposes the received `initialPlz` (for example a `data-plz` attribute, empty when undefined). Add the searchParams and redirect cases from `<behavior>`, reusing the existing compact-slug mock setup.
       - `campaignHero.test.ts`: turn the `CampaignIssueStarter` mock into a jest.fn whose variable name starts with `mock` (jest hoisting rule) and that records its props. Assert that `initialPlz` "10115" arrives, and that it is undefined when the prop is not passed.
    6. Commit only these files: `feat(261220-dqd): ?plz= von der Kampagnenseite an den Wizard übergeben`. If `next dev` re-added a block to `web/AGENTS.md`, leave it out of the commit. Do not push (per C-08).
  </action>
  <verify>
    <automated>npm --prefix web test -- campaignPage campaignHero MdbLookupCard wizardHandoff && (cd web && npx tsc --noEmit) && grep -n "plz: initialPlz" web/src/components/campaigns/CampaignIssueStarter.tsx && grep -n "initialPlz={initialPlz}" web/src/components/campaigns/CampaignHero.tsx</automated>
  </verify>
  <acceptance_criteria>
    - `npm --prefix web test -- campaignPage campaignHero MdbLookupCard wizardHandoff` passes, including the new cases
    - `(cd web && npx tsc --noEmit)` exits 0
    - `grep -c "parsePlzParam" web/src/lib/lookup/mdbContactQuery.ts` is at least 2 (definition and use in resolveMdbContactQuery)
    - `grep -c "plz: initialPlz" web/src/components/campaigns/CampaignIssueStarter.tsx` is 1 (baseline 0)
    - `git diff --stat a8cdf55 -- web/src/lib/wizard-handoff.ts web/src/components/wizard/WizardShell.tsx` is empty after the commit (a8cdf55 = planning-time HEAD; no wizard edits)
  </acceptance_criteria>
  <done>A visitor on `/kampagne/<slug>?plz=10115` who presses Weiter lands on the wizard contact step with 10115 prefilled. An invalid `?plz=` is ignored. A compact-slug redirect keeps a valid plz. Committed locally, not pushed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2 (Package 5, logic): resolvePruefungsverfahren routing helper with Sachsen-Anhalt exclusion</name>
  <files>web/src/lib/campaigns/pruefungsverfahren.ts, web/src/__tests__/pruefungsverfahren.test.ts</files>
  <read_first>
    - web/src/lib/lookup/mdbContactQuery.ts (parsePlzParam from Task 1)
    - web/src/lib/lookup/plzLookup.ts (lines 120-160: PlzLookupResult and lookupPLZWithLevel signature)
    - web/src/lib/campaigns/schema.ts (BUNDESLAND_NAMES around line 82)
    - web/src/__tests__/lookupPLZWithLevel.test.ts (how tests use the real static PLZ data)
  </read_first>
  <behavior>
    - resolvePruefungsverfahren(undefined) and resolvePruefungsverfahren("") return { status: "empty" } (form not submitted yet, so no error shows)
    - "1234", "abcde", "101155" and the array ["10115","28195"] return { status: "invalid" }
    - " 10115 " (surrounding spaces) is trimmed and resolves like "10115"
    - "99999" and "00000" return { status: "unknown", plz }
    - "10115" returns status "ok", bundeslandKey "BE", bundeslandName "Berlin", bundesratExcluded false, and routes in this order: innenminister with href "/kampagne/pruefungsverfahren-dobrindt?plz=10115", then bundesrat with href "/kampagne/pruefungsverfahren-bundesrat?plz=10115"
    - "28195" (HB) also returns both routes
    - "39104" and "06108" (ST) return status "ok", bundesratExcluded true and exactly one route, the innenminister one with the plz attached (per C-06)
  </behavior>
  <action>
    Write `web/src/__tests__/pruefungsverfahren.test.ts` with the `<behavior>` cases first (RED). Add `jest.mock("@/lib/mistral", () => ({}))` at the top as a guard. Use the real static PLZ data, no lookup mock. Then implement `web/src/lib/campaigns/pruefungsverfahren.ts` (GREEN):

    - Export `PRUEFUNGSVERFAHREN_SLUGS = { innenminister: "pruefungsverfahren-dobrindt", bundesrat: "pruefungsverfahren-bundesrat" } as const`. These are the slugs fixed in the brief. Add no person or organisation names beyond them (per C-07).
    - Export the types `PruefungsverfahrenRouteKey = "innenminister" | "bundesrat"`, `PruefungsverfahrenRoute = { key; href }` and a discriminated union `PruefungsverfahrenResult` with statuses `empty` | `invalid` | `unknown` (with plz) | `ok` (with plz, bundeslandKey, bundeslandName, routes, bundesratExcluded).
    - Export `resolvePruefungsverfahren(raw: string | string[] | undefined)`:
      - undefined or an empty or whitespace-only string returns empty.
      - Otherwise trim strings and validate with `parsePlzParam` from Task 1, so the 5-digit rule lives in one place (per C-02). Arrays and failures return invalid.
      - Look up `lookupPLZWithLevel(plz).bundeslandKey`; null returns unknown.
      - Build hrefs as `/kampagne/${slug}?plz=${plz}`. Only the validated 5 digits are ever interpolated.
      - The bundesrat route is omitted when the key equals a named constant for Sachsen-Anhalt (`"ST"`), and then bundesratExcluded is true.
      - bundeslandName comes from `BUNDESLAND_NAMES`.
    - This module runs server-side only because of the static data import. Do not mark it `"use client"` and do not import it from client components.
    - It reads no database and makes no network call (per C-04).
    - Commit: `feat(261220-dqd): Routing-Helfer für /pruefungsverfahren`. No push.
  </action>
  <verify>
    <automated>npm --prefix web test -- pruefungsverfahren && (cd web && npx tsc --noEmit)</automated>
  </verify>
  <acceptance_criteria>
    - `npm --prefix web test -- pruefungsverfahren` passes with all `<behavior>` cases
    - `grep -c "parsePlzParam" web/src/lib/campaigns/pruefungsverfahren.ts` is at least 1 (reuse, no second regex)
    - `(cd web && npx tsc --noEmit)` exits 0
  </acceptance_criteria>
  <done>The helper deterministically maps any raw `plz` value to empty, invalid, unknown or ok, with the correct routes. Sachsen-Anhalt gets only the Bundesinnenminister route. Tested and committed locally.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3 (Package 5, page): /pruefungsverfahren hub with facts, PLZ form, result links, JSON-LD and sitemap</name>
  <files>web/src/app/(site)/pruefungsverfahren/page.tsx, web/src/app/sitemap.ts, web/src/__tests__/pruefungsverfahren.test.ts</files>
  <read_first>
    - .claude/skills/add-subpage/SKILL.md (page skeleton, JSON-LD, voice checklist, sitemap step)
    - web/src/app/(site)/was-tun-gegen-extreme-parteien/page.tsx (layout classes, h2/link class constants, neutrality FAQ wording with WE AID gGmbH)
    - web/src/app/(site)/schule/page.tsx (lines 100-115: async searchParams page signature)
    - web/src/components/campaigns/CampaignIssueStarter.tsx (lines 150-200: card styling to echo for the PLZ card)
    - web/src/__tests__/seoSubpagesCopy.test.ts (lines 1-50: expectSnippetLimits, DASHES)
    - web/src/app/sitemap.ts (entry for was-tun-gegen-extreme-parteien around line 113)
    - .planning/brand-identity.md (sections 4 and 6)
  </read_first>
  <behavior>
    - Page({ searchParams: Promise.resolve({}) }) renders the facts and the PLZ form, but no result links and no error
    - plz "10115" renders both hrefs "/kampagne/pruefungsverfahren-dobrindt?plz=10115" and "/kampagne/pruefungsverfahren-bundesrat?plz=10115", plus the Bundesland name "Berlin"
    - plz "39104" renders only the dobrindt href, no bundesrat href, and a note that mentions "Sachsen-Anhalt"
    - plz "99999" renders a friendly not-found message (role="alert") and no result links
    - plz "1234" renders the format error "Bitte gib eine gültige 5-stellige Postleitzahl ein." and no result links
    - The PLZ input has a visible associated label, name="plz", inputMode numeric, pattern for 5 digits, maxLength 5, required, autoComplete postal-code. After a submission its defaultValue is the submitted value, and when there is an error it sets aria-invalid and aria-describedby pointing to the error
    - Copy gates on rendered HTML for every state: no U+2013/U+2014; no match for /verbot/i; no match for /\b(wir|uns|unser\w*)\b/i; no "Brief nach Berlin" with spaces; no match for /\b(CDU|CSU|SPD|FDP|BSW)\b|Grünen|Linke/; contains "Prüfung durch das Bundesverfassungsgericht"; contains "18. Dezember 2026"
    - metadata: keyword title (before " | ") at most 50 chars, full title at most 70, description at most 155, no dashes, canonical ends with "/pruefungsverfahren"
    - Both JSON-LD scripts (FAQPage with 4-5 questions, Article) are present in the HTML
    - sitemap() contains an entry whose url ends with "/pruefungsverfahren"
  </behavior>
  <action>
    Before writing markup, invoke the frontend design guidance (Skill `frontend-design:frontend-design`), and follow `.claude/skills/add-subpage/SKILL.md` for structure, JSON-LD and the voice checklist. Two deliberate deviations from the skill, both per the brief:
    - the brand is spelled "Brief-nach-Berlin" everywhere (C-05), including the JSON-LD author and publisher names;
    - the bottom CTA points to the PLZ form anchor instead of `/`.

    First extend `web/src/__tests__/pruefungsverfahren.test.ts` with the `<behavior>` cases (RED). Render with `renderToStaticMarkup(await Page({ searchParams: Promise.resolve({...}) }))`. Then build the page (GREEN).

    Page file `web/src/app/(site)/pruefungsverfahren/page.tsx`:
    - Async server component, default export. Signature: `{ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }`. Call `resolvePruefungsverfahren((await searchParams).plz)` from Task 2.
    - Static `export const metadata` with canonical `${APP_URL}/pruefungsverfahren`, `DEFAULT_OG_IMAGES`, type article, locale de_DE. Snippet limits as in `<behavior>`.
    - It must not import the campaign DB repository module or any database client. The links are plain internal hrefs, so the page works before the campaigns exist (per C-04). Give the two result `Link`s `prefetch={false}` so that, until then, no prefetch requests hit pages that 404.
    - Layout: mirror `was-tun-gegen-extreme-parteien` (bg-creme page, `max-w-2xl mx-auto`, typewriter eyebrow, `font-body` H1, lead paragraph). Mobile-first: on phones, input and submit button go full width and stacked; side by side from `sm:` up. Tap targets at least 44px high, visible focus rings. Reuse the paper-card look of the campaign starter card (border waldgruen/20, bg-surface, soft shadow). Use no party colours (per web/AGENTS.md).
    - Order: eyebrow, H1 (contains "Prüfungsverfahren" or "Prüfung"), lead of 40-60 words, the PLZ card (form and result) wrapped in a section with an id anchor and scroll margin, then a short facts section with question-style H2s, then "Wem kann ich schreiben?" explaining the two routes, cross links, FAQ, and a bottom CTA linking to the form anchor.
    - The form is a plain HTML GET form (`method="get"`, `action="/pruefungsverfahren#<anchor>"`), so it works without client JS and the result scrolls into view. Input attributes as in `<behavior>`. Also show a one-line privacy note: "Deine Postleitzahl brauche ich nur, um dein Bundesland zu finden." Make no storage claim beyond that.
    - Result states:
      - ok: show "Dein Bundesland: {bundeslandName}" and one big link per route. Innenminister label: "Brief an den Bundesinnenminister". Bundesrat label: "Brief an deine Landesregierung", with the sub-line "Die Regierungsspitze von {bundeslandName} stimmt im Bundesrat ab." For ST, show only the first link plus the C-06 note (fact F6).
      - unknown: "Diese Postleitzahl finde ich nicht. Prüf sie bitte noch einmal."
      - invalid: "Bitte gib eine gültige 5-stellige Postleitzahl ein." (the same wording as `wizardSchemas.ts`).
      - Errors use `role="alert"` and an id that the input references.
    - Facts: use only F1-F6 below, wording may be smoothed but the content must not change. Add no other facts, numbers, names or quotes. Refer to the minister only by office, never by name or party (C-05, C-07):
      - F1: Am 18. Dezember 2026 hat der Bundesrat die Bundesregierung gebeten, eine Arbeitsgruppe von Bund und Ländern zum Umgang mit der AfD einzurichten.
      - F2: Zwölf Länder haben dafür gestimmt.
      - F3: Die Arbeitsgruppe soll ergebnisoffen arbeiten. Dazu gehört die Frage, ob ein Prüfungsverfahren vor dem Bundesverfassungsgericht eingeleitet werden soll.
      - F4: Laut Medienberichten lehnt der Bundesinnenminister den Vorschlag ab.
      - F5: Einen solchen Antrag beim Bundesverfassungsgericht können nur Bundestag, Bundesrat oder Bundesregierung stellen (§ 43 Bundesverfassungsgerichtsgesetz). This one is planner-added and statutory. Before using it, confirm it via WebFetch of https://www.gesetze-im-internet.de/bverfgg/__43.html. If the page is unreachable or differs, drop F5 and the FAQ item built on it.
      - F6: Die Landesregierung von Sachsen-Anhalt hat im Bundesrat gegen den Beschluss gestimmt. Deshalb biete ich für Sachsen-Anhalt hier nur den Brief an den Bundesinnenminister an.
    - Voice (C-05): address the reader with du; the project speaks as ich. No wir/uns/unser. No em or en dashes. Use the wording "Prüfung durch das Bundesverfassungsgericht" or "Prüfungsverfahren", never the ban word or its compounds. No judging adjectives about any party. No urgency or outrage tone ("Ermutigung, nicht Empörung", brand-identity section 4). Run the full skill voice checklist (forbidden words and constructions, sentence-case headings).
    - FAQ (4-5 items, FAQPage JSON-LD):
      - what the Bundesrat decided (F1-F3);
      - who can request a review procedure (F5, only if confirmed);
      - why write to my Landesregierung (it votes in the Bundesrat);
      - why Sachsen-Anhalt only gets one letter (F6);
      - is Brief-nach-Berlin neutral: reuse the gemeinnützig/WE AID gGmbH wording from `was-tun-gegen-extreme-parteien`, adapted to hyphenated brand spelling and to this letter (you edit the text yourself before writing it by hand).
    - At least 2 cross links: `/was-tun-gegen-extreme-parteien`, `/kampagnen-grundsaetze`, `/handschriftliche-briefe-wirkung`.
    - No creator name, organisation name or logo anywhere (C-07).

    In `web/src/app/sitemap.ts`, add a `/pruefungsverfahren` entry (changeFrequency monthly, priority 0.8) next to the `was-tun-gegen-extreme-parteien` entry.

    Run `npm --prefix web run lint` and fix any new errors in the touched files. Commit only the three files: `feat(261220-dqd): Seite /pruefungsverfahren mit PLZ-Weiche`. No push (C-08).
  </action>
  <verify>
    <automated>npm --prefix web test -- pruefungsverfahren seoSubpagesCopy campaignPage && (cd web && npx tsc --noEmit) && npm --prefix web run lint && test "$(grep -c 'campaigns/repository' 'web/src/app/(site)/pruefungsverfahren/page.tsx')" = "0"</automated>
  </verify>
  <acceptance_criteria>
    - `npm --prefix web test -- pruefungsverfahren seoSubpagesCopy campaignPage` passes, including every page `<behavior>` case
    - `npm --prefix web run lint` reports 0 errors (baseline: 0 errors, 10 warnings; no new warnings in the touched files)
    - `(cd web && npx tsc --noEmit)` exits 0
    - `grep -c 'campaigns/repository' 'web/src/app/(site)/pruefungsverfahren/page.tsx'` is 0 (the file is new, so there is no baseline)
    - `grep -c 'pruefungsverfahren' web/src/app/sitemap.ts` is 1 (baseline 0)
    - The SUMMARY records whether F5 was confirmed and kept or dropped
  </acceptance_criteria>
  <done>`/pruefungsverfahren` renders the facts and the PLZ form. Valid PLZ: two prefilled campaign links. ST: one link plus a note. Unknown or malformed PLZ: friendly errors. All copy gates pass, the page is in the sitemap, and it is committed locally, not pushed.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| URL query, server page | `?plz=` on `/kampagne/[slug]` and `/pruefungsverfahren` is untrusted visitor input |
| Server page, browser sessionStorage | the validated PLZ is written into the wizard handoff on the client |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-dqd-01 | Tampering | parsePlzParam / resolvePruefungsverfahren | medium | mitigate | Strict `/^\d{5}$/` check before any use. Only the validated digits are interpolated into hrefs and the redirect target. Arrays are rejected. |
| T-dqd-02 | Spoofing (open redirect) | campaign slug redirect with plz, hub result links | low | mitigate | Redirect and link targets are fixed internal paths (`/kampagne/<known slug>`). The query only ever carries validated digits. |
| T-dqd-03 | Information disclosure | PLZ in URL and request logs | low | accept | A PLZ is coarse location data. It is already carried in the URL by `/app` (PARAM_KEYS) and `/aktiv-werden?plz=`. No new persistence, analytics event or log line gets added. |
| T-dqd-04 | Tampering (handoff) | sessionStorage plz | low | mitigate | `peekHandoff()` already re-validates plz as 5 digits on read. The wizard server action validates the PLZ again. |
| T-dqd-05 | Denial of service / bundle bloat | lookupPLZWithLevel static JSON | low | mitigate | The lookup runs only in the server page and helper. It is never imported into a client component. |
| T-dqd-SC | Tampering | npm/pip/cargo installs | high | accept | This plan installs no packages, so there is nothing to audit. |
</threat_model>

<verification>
Automated (repo root):
- `npm --prefix web test -- campaignPage campaignHero MdbLookupCard wizardHandoff pruefungsverfahren seoSubpagesCopy`
- `(cd web && npx tsc --noEmit)`
- `npm --prefix web run lint` (0 errors)
- `git log --oneline -3` shows the three local commits; `git status` is clean except unrelated files; `git log origin/main..main` lists only these commits, and nothing is pushed.

<human-check>
Thomas, locally (`cd web && npm run dev`):
1. `http://localhost:3000/pruefungsverfahren` at about 375px width:
   - 10115 shows two buttons;
   - 39104 shows one button plus the Sachsen-Anhalt note;
   - 99999 shows the not-found message;
   - the URL `?plz=1234` shows the format error.
   The campaign links 404 until the two campaigns exist in the DB; that is expected.
2. With any existing active campaign: open `/kampagne/<slug>?plz=10115`, press Weiter, and the contact step shows PLZ 10115. With `?plz=abc` the PLZ field is empty.
</human-check>
</verification>

<success_criteria>
- `?plz=` prefill works through the existing handoff for Fixed, Land and Bund campaigns without wizard code changes
- `/pruefungsverfahren` exists, needs no DB, routes ST to one letter only, and passes all copy gates
- All three tasks are committed atomically on local `main`; nothing is pushed, no SQL run, nothing sent
</success_criteria>

<output>
Create `.planning/quick/261220-dqd-pruefungsverfahren-hub-und-plz-uebergabe/261220-dqd-SUMMARY.md` when done
</output>
