---
phase: quick-261217-nzf
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/data/partner-links.json
  - web/src/lib/partner-links.ts
  - web/src/__tests__/partnerLinks.test.ts
  - web/src/components/wizard/WizardShell.tsx
  - web/src/app/(site)/integrationen/page.tsx
  - web/src/app/sitemap.ts
  - web/src/__tests__/integrationenPage.test.ts
  - web/src/app/(site)/andere-tools/page.tsx
autonomous: true
requirements:
  - 999.14-partnerlinks

estimate:
  tokens: 45000
  raw_tokens: 45000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "/app?text=Ich%20will%20mehr%20Klimaschutz opens step 1 with the impulse in the Anliegen field, editable, and Weiter follows the existing flow"
    - "A text param longer than ISSUE_TEXT_MAX (5000) is cut to exactly ISSUE_TEXT_MAX characters; empty or whitespace-only text shows the standard empty form"
    - "quelle=bundestag-im-o-ton shows the small line 'Du kommst von Bundestag im O-Ton' above the step-1 form, the name links to https://www.bundestag-im-o-ton.de/ in a new tab with rel noopener noreferrer"
    - "Unknown, missing or prototype-like quelle values (e.g. constructor, __proto__) show no hint"
    - "A new partner needs only a new entry in web/data/partner-links.json, no code change"
    - "The partner hint sets no campaign context, is not stored in wizardData, payload, sessionStorage or logs, and web/src/components/AnalyticsWrapper.tsx stays unchanged"
    - "/integrationen explains the text and quelle building blocks, shows a copyable Bundestag-im-O-Ton example URL, explains listing via mail to Brief-nach-Berlin@posteo.de, advises against personal concerns and contact data in links, and is in the sitemap"
    - "The Bundestag im O-Ton entry on /andere-tools carries a subtle link to /integrationen"
  artifacts:
    - path: web/data/partner-links.json
      provides: "Partner allowlist keyed by quelle value"
      contains: "bundestag-im-o-ton"
    - path: web/src/lib/partner-links.ts
      provides: "prefillIssueText(raw) and resolvePartnerLink(quelle) pure helpers"
      exports: ["prefillIssueText", "resolvePartnerLink", "PartnerLink"]
    - path: web/src/__tests__/partnerLinks.test.ts
      provides: "Unit tests for truncation and partner resolution"
    - path: web/src/app/(site)/integrationen/page.tsx
      provides: "Public docs page for partner theme links"
    - path: web/src/__tests__/integrationenPage.test.ts
      provides: "Copy, example-URL and sitemap checks for /integrationen"
  key_links:
    - from: web/src/components/wizard/WizardShell.tsx
      to: web/src/lib/partner-links.ts
      via: "prefillIssueText(searchParams.get('text')) in the wizardData lazy init; resolvePartnerLink(searchParams.get('quelle')) in a one-time lazy useState"
      pattern: "resolvePartnerLink\\(searchParams\\.get\\(\"quelle\"\\)\\)"
    - from: web/src/lib/partner-links.ts
      to: web/data/partner-links.json
      via: "static JSON import (resolveJsonModule is on), same style as src/lib/lookup/landesministerRecipient.ts"
      pattern: "partner-links.json"
    - from: web/src/app/(site)/andere-tools/page.tsx
      to: web/src/app/(site)/integrationen/page.tsx
      via: "next/link href /integrationen on the Bundestag im O-Ton tool entry"
      pattern: "/integrationen"
---

<objective>
Implement story 999.14 Partnerlinks exactly as specified in `.planning/phases/999.14-petition-per-url-shareable-anliegen-links/999.14-partnerlinks-STORY.md`.

Locked story decisions (17.12.2026, do not revisit): keep the existing `?text=` query param as the only read path (no URL-fragment variant), no dialog to choose between an own draft and the impulse, no recipient-level preselection. A same-tab landing handoff from sessionStorage keeps overriding `text` (existing behavior, unchanged).

Purpose: external civic projects (first: Bundestag im O-Ton) can link readers straight into step 1 of Brief-nach-Berlin with an editable public impulse, and see their own name as a small origin hint.

Output: length-capped `text` prefill, JSON partner allowlist plus resolver, partner hint in the wizard, docs page `/integrationen` with sitemap entry, link from `/andere-tools`, Jest tests.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@web/AGENTS.md
@.planning/phases/999.14-petition-per-url-shareable-anliegen-links/999.14-partnerlinks-STORY.md
@.claude/skills/add-subpage/SKILL.md

Facts verified while planning (HEAD 8bc262d):
- `web/src/lib/validation/wizardSchemas.ts` line 7: `export const ISSUE_TEXT_MAX = 5000;`
- `web/src/components/wizard/WizardShell.tsx` lines 144-156: `wizardData` lazy `useState` init reads `searchParams.get("text")` and assigns it unchanged to `data.issueText`.
- `WizardShell.tsx` lines 62-72 and 283-286: `writeDataToParams` rewrites the URL to only `plz`, `letterLength`, `lang`, `step` as soon as `handoffPending` is false. So `text` and `quelle` vanish from the URL after mount; anything read from them must be captured once in a lazy initializer.
- `WizardShell.tsx` lines 665-714: campaign banner (`campaignContext && step !== 3`), visual reference: `rounded-lg border border-waldgruen/15 bg-waldgruen/5`, link class `font-semibold text-waldgruen underline decoration-waldgruen/30 underline-offset-4`, `target="_blank" rel="noopener noreferrer"`. Step content starts at the `{/* Step content */}` comment right after it; step 1 renders `Step2Issue` with `defaultValue={wizardData.issueText}`.
- `web/src/components/AnalyticsWrapper.tsx` already drops every query param except `utm_source`, `utm_medium`, `utm_campaign`. So `text` and `quelle` never reach Vercel Analytics. Do not touch this file.
- `web/src/lib/config.ts`: `APP_URL = "https://www.brief-nach-berlin.de"`.
- `web/src/components/CopyTextButton.tsx`: existing client component `CopyTextButton({ text, label?, copiedLabel? })`. Reuse it for the copyable example, do not build a new copy button.
- `web/src/app/(site)/andere-tools/page.tsx`: `type Tool` at line 52 (`name, url, what, good, different, extra?`), Bundestag im O-Ton entry at lines 131-138, tool rendering loop at lines 297-345, `Link` from `next/link` already imported, JSON-LD author/publisher name is `"Brief-nach-Berlin"`.
- `web/src/__tests__/seoSubpagesCopy.test.ts`: pattern for page tests (`renderToStaticMarkup(createElement(mod.default))`, `jest.mock("@/lib/mistral", () => ({}))`, snippet limits: keyword title at most 50 chars, full title at most 70, description at most 155, no U+2013/U+2014).
- `web/src/__tests__/successPageExperience.test.ts` asserts literal source strings in `WizardShell.tsx` (e.g. `step === 3 || showWideCampaignPicker ? "max-w-5xl"`); keep those lines untouched.
- Jest only runs `*.test.ts` (never `.tsx`). `cd web && npx tsc --noEmit` and eslint on the touched files are clean at HEAD.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: End-to-end partner link path (JSON, helpers, tests, wizard prefill and hint)</name>
  <files>web/data/partner-links.json, web/src/lib/partner-links.ts, web/src/__tests__/partnerLinks.test.ts, web/src/components/wizard/WizardShell.tsx</files>
  <read_first>web/src/components/wizard/WizardShell.tsx (lines 1-50 imports, 114-170 state init, 600-735 render), web/src/lib/validation/wizardSchemas.ts (lines 1-10), web/src/lib/lookup/landesministerRecipient.ts (line 1, JSON import style), web/src/__tests__/campaignSlug.test.ts (test style)</read_first>
  <behavior>
    - prefillIssueText(null), prefillIssueText(""), prefillIssueText("   \n ") all return undefined
    - prefillIssueText("Ich will mehr Klimaschutz") returns "Ich will mehr Klimaschutz"; surrounding whitespace is trimmed
    - A value decoded by `new URLSearchParams("text=F%C3%BCr%20B%C3%BCrger%20%26%20%23Klima").get("text")` passes through as "Für Bürger & #Klima" (umlauts, ampersand, hash preserved)
    - A string of ISSUE_TEXT_MAX + 1000 chars returns a string of exactly ISSUE_TEXT_MAX chars; a string of exactly ISSUE_TEXT_MAX chars is returned unchanged
    - resolvePartnerLink("bundestag-im-o-ton") returns { name: "Bundestag im O-Ton", url: "https://www.bundestag-im-o-ton.de/" }; " Bundestag-im-O-Ton " resolves to the same (trim plus lowercase)
    - resolvePartnerLink returns null for null, "", "unbekannt", "bündestag-im-o-ton", "constructor", "__proto__", "toString"
    - Every entry in web/data/partner-links.json has a non-empty string name and a url starting with "https://" (guards the href once more partners are added without code change)
  </behavior>
  <action>
RED first: create `web/src/__tests__/partnerLinks.test.ts` with the cases from `<behavior>`, importing `prefillIssueText` and `resolvePartnerLink` from `@/lib/partner-links`, `ISSUE_TEXT_MAX` from `@/lib/validation/wizardSchemas`, and the raw JSON for the all-entries check. No Mistral import is needed; do not call any network. Run it and confirm it fails.

Then create `web/data/partner-links.json` exactly as the story specifies: one object keyed by the `quelle` value, with the single entry `"bundestag-im-o-ton": { "name": "Bundestag im O-Ton", "url": "https://www.bundestag-im-o-ton.de/" }`.

Create `web/src/lib/partner-links.ts` (pure, no React, safe for client bundles):
- `export type PartnerLink = { name: string; url: string }`.
- Import the JSON via relative path `../../data/partner-links.json` (same style as `src/lib/lookup/landesministerRecipient.ts`).
- `export function prefillIssueText(raw: string | null | undefined): string | undefined`: trim; empty after trim returns undefined; otherwise return `trimmed.slice(0, ISSUE_TEXT_MAX)` with `ISSUE_TEXT_MAX` imported from `@/lib/validation/wizardSchemas` (single source of the limit, do not hard-code 5000). Plain code-unit slice is enough (lean: no grapheme handling for a 5000-char URL edge case).
- `export function resolvePartnerLink(quelle: string | null | undefined): PartnerLink | null`: return null for empty input; normalize with trim plus toLowerCase; look up only own keys via `Object.prototype.hasOwnProperty.call(partners, key)` so `constructor`/`__proto__` resolve to null; return null unless the entry has a non-empty string `name` and a `url` string starting with `https://`; return a fresh `{ name, url }` object.

Wire into `web/src/components/wizard/WizardShell.tsx` (follow frontend-design taste: small, quiet, existing tokens only, no new colors or animation):
1. Import both helpers from `@/lib/partner-links`.
2. In the `wizardData` lazy init (lines 146-149) replace the direct `textParam` assignment with `prefillIssueText(searchParams.get("text"))`; assign `data.issueText` only when the result is defined. Leave the `isSuccessPreview` block and the later sessionStorage handoff override untouched (story: handoff keeps winning).
3. Directly after the `wizardData` state, add `const [partnerLink] = useState(() => resolvePartnerLink(searchParams.get("quelle")));`. It must be a one-time lazy initializer because `writeDataToParams` strips `quelle` from the URL right after mount; reading `searchParams` per render would make the hint disappear.
4. Render the hint between the campaign banner block and the `{/* Step content */}` comment, only when `partnerLink && !campaignContext && !handoffPending && step === 1`. Markup: a single `<p>` with `mb-4 font-body text-sm text-warmgrau/70` reading "Du kommst von " followed by an `<a href={partnerLink.url} target="_blank" rel="noopener noreferrer">` showing `partnerLink.name`, link class `font-semibold text-waldgruen underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen`. No box, no logo, no eyebrow: visibly lighter than the campaign banner. German text hard-coded like the campaign banner.
5. Do not put the partner into `wizardData`, the submit payload, `wizard-handoff`, sessionStorage, console logs, or any analytics call. Do not edit `AnalyticsWrapper.tsx`. Do not add any level preselection or draft-choice UI (locked story decisions).
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/partnerLinks.test.ts src/__tests__/successPageExperience.test.ts && npx tsc --noEmit && npx eslint src/lib/partner-links.ts src/components/wizard/WizardShell.tsx src/__tests__/partnerLinks.test.ts && grep -q 'resolvePartnerLink(searchParams.get("quelle"))' src/components/wizard/WizardShell.tsx && grep -q 'prefillIssueText(searchParams.get("text"))' src/components/wizard/WizardShell.tsx</automated>
  </verify>
  <done>partnerLinks tests green (RED seen first), successPageExperience still green, tsc and eslint clean, WizardShell reads `text` through `prefillIssueText` and captures `quelle` once via `resolvePartnerLink`; the hint renders only on step 1 without campaign. Commit as one atomic commit.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Docs page /integrationen with sitemap entry (add-subpage)</name>
  <files>web/src/app/(site)/integrationen/page.tsx, web/src/app/sitemap.ts, web/src/__tests__/integrationenPage.test.ts</files>
  <read_first>.claude/skills/add-subpage/SKILL.md (skeleton, geo-rules, voice-checklist), web/src/app/(site)/andere-tools/page.tsx (lines 1-50 metadata and JSON-LD naming), web/src/__tests__/seoSubpagesCopy.test.ts (lines 1-60 test pattern), web/src/components/CopyTextButton.tsx, web/src/app/sitemap.ts (lines 185-200)</read_first>
  <behavior>
    - metadata: keyword title (part before " | ") at most 50 chars, full title at most 70, description at most 155, none contain U+2013 or U+2014
    - Rendered HTML contains `text=Ich%20will%20mehr%20Klimaschutz` and `quelle=bundestag-im-o-ton`
    - Rendered HTML contains `Brief-nach-Berlin@posteo.de` and links to `/andere-tools`
    - Rendered HTML contains no U+2013/U+2014 and no first-person plural pronouns as whole words (regex `/\b(wir|uns|unser\w*)\b/i` on the markup)
    - `sitemap()` URLs include `${APP_URL}/integrationen`
  </behavior>
  <action>
Follow the project skill `add-subpage` process (FAQ first, then lead, then the rest, then voice checklist, then sitemap). Overrides for this repo, taken from CLAUDE.md, the orchestrator brief and the existing `/andere-tools` page: brand spelled "Brief-nach-Berlin" (with hyphens) in title suffix, body and JSON-LD author/publisher; title format `${TITLE} | Brief-nach-Berlin`; description at most 155 chars (stricter than the skill, matches the existing snippet test). First-person singular only (ich, mir, mein): this is a solo project, never first-person plural. No long dashes anywhere, including JSX comments: do not copy the skeleton's JSX comments. German UI copy. Apply frontend-design taste: reuse the skeleton's typography and tokens (`font-typewriter` eyebrows, `text-waldgruen-dark`, `text-warmgrau`, `bg-creme`), no new visual system.

Test first: create `web/src/__tests__/integrationenPage.test.ts` with the `<behavior>` cases, modeled on `seoSubpagesCopy.test.ts` (same `jest.mock("@/lib/mistral", () => ({}))`, `renderToStaticMarkup(createElement(mod.default))`, import `* as IntegrationenPage from "@/app/(site)/integrationen/page"`, `sitemap` from `@/app/sitemap`, `APP_URL` from `@/lib/config`). Confirm it fails.

Then create `web/src/app/(site)/integrationen/page.tsx` (server component, only default export plus `metadata`; Next.js rejects extra named exports from page files, so keep the example constants module-private):
- Constants: `URL_PATH = "/integrationen"`, `PUBLISHED = "2026-12-17"`, `EXAMPLE_TEXT = "Ich will mehr Klimaschutz"`, `EXAMPLE_PATH` built as `/app?text=` plus `encodeURIComponent(EXAMPLE_TEXT)` plus `&quelle=bundestag-im-o-ton` (encodeURIComponent gives `%20`, which reads cleaner than `+`), `EXAMPLE_URL = APP_URL + EXAMPLE_PATH`. Recommended keyword title: "Themenlinks: Brief-nach-Berlin verlinken" (adjust only within the limits).
- Metadata plus FAQPage and Article JSON-LD exactly per skill skeleton, names as above.
- Eyebrow "Für Projekte und Redaktionen", H1, lead of 40 to 60 words that fully answers: a link to `/app` with `text` puts a public impulse into the Anliegen field; the reader edits it, enters a postal code and writes their own handwritten letter.
- H2 as a question, e.g. "Wie baue ich einen Themenlink zu Brief-nach-Berlin?": the building blocks as a definition list (`dl` with `code` terms, not bold-label bullets). Base `${APP_URL}/app`. `text`: public impulse, URL-encoded, at most `ISSUE_TEXT_MAX` characters (import the constant, render it as "5.000" via `toLocaleString("de-DE")`), longer text gets cut. `quelle`: key from the partner list, e.g. `bundestag-im-o-ton`; unknown keys are ignored and the form looks as usual.
- Example block "Beispiel für Bundestag im O-Ton": `EXAMPLE_URL` in a `code` element with `break-all select-all`, a `CopyTextButton` with `text={EXAMPLE_URL}` and `label="Link kopieren"`, and a `next/link` to `EXAMPLE_PATH` labelled "Beispiel öffnen".
- H2 "Was passiert nach dem Klick?": impulse stands editable in the Anliegen field; "Weiter" continues the normal flow; the postal code decides the recipients like any normal visit, there is no level or party preselection (targeted asks stay with campaigns, link `/ngo-briefkampagne`); a listed `quelle` shows one small line "Du kommst von ..." with the partner name; it starts no campaign. True privacy facts only: I do not store `quelle`, and my reach measurement drops link parameters like `text` and `quelle`.
- H2 "Was gehört nicht in einen Themenlink?": only general public impulses; no personal stories, names, addresses, email addresses, phone numbers or health details, because links land in browser histories, server logs, screenshots and shares.
- H2 "Wie kommt mein Projekt in die Partnerliste?": mail to `Brief-nach-Berlin@posteo.de` (mailto link, same class pattern as `rueckmeldung/page.tsx`) with project name, website and a short description; I add the entry, after that the line "Du kommst von ..." shows the project name.
- Querlinks (at least 2): `/andere-tools`, `/ngo-briefkampagne`, `/guide`.
- FAQ with 4 to 5 standalone answers, e.g.: do I need an account or key (no; `text` works for everyone, `quelle` after listing), can I prescribe a finished letter (no, a short impulse; same demand to many recipients fits `/kampagne-starten`), can I choose the recipient (no, postal code decides), how long may the text be (5.000 characters, longer is cut), does it cost anything (no).
- CTA block per skeleton.
- Run the skill's voice checklist top to bottom (forbidden words, no "nicht nur ... sondern auch", sentence case headings, no emojis).

Add the sitemap entry in `web/src/app/sitemap.ts` directly after the `/andere-tools` entry: `${BASE_URL}/integrationen`, `lastModified`, `changeFrequency: "monthly"`, `priority: 0.6` (help page, same as `/andere-tools`).
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/integrationenPage.test.ts src/__tests__/schoolRoutes.test.ts && npx tsc --noEmit && npx eslint "src/app/(site)/integrationen/page.tsx" src/app/sitemap.ts src/__tests__/integrationenPage.test.ts && ! grep -qE "–|—" "src/app/(site)/integrationen/page.tsx" && grep -q "/integrationen" src/app/sitemap.ts</automated>
  </verify>
  <done>/integrationen exists with metadata, both JSON-LD blocks, building blocks, copyable O-Ton example, listing-by-mail section, privacy advice, FAQ, querlinks; page test and sitemap test green; tsc and eslint clean; no long dashes in the source. Commit as one atomic commit.</done>
</task>

<task type="auto">
  <name>Task 3: Subtle link from /andere-tools to /integrationen, full regression run</name>
  <files>web/src/app/(site)/andere-tools/page.tsx</files>
  <read_first>web/src/app/(site)/andere-tools/page.tsx (lines 52-66 Tool type, 125-140 O-Ton entry, 295-345 tool rendering)</read_first>
  <action>
Extend, do not copy: add an optional field `link?: { href: string; label: string }` to `type Tool`. Set it only on the Bundestag im O-Ton entry: `href: "/integrationen"`, label in German without long dashes, addressed to projects, e.g. "Für Projekte: Themen per Link zu Brief-nach-Berlin schicken". Render it inside the tool loop after the "Was Brief-nach-Berlin anders macht" block and before the optional `extra` box, only when `tool.link` is set: a `<p className="font-body text-sm text-warmgrau/70">` wrapping a `next/link` (`Link` is already imported) with class `text-waldgruen underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen`. Same tab (internal link). Subtle: no box, no eyebrow (frontend-design taste: quieter than the `extra` callout). Leave all other entries and copy unchanged.

Then run the full Jest suite once to catch regressions from the WizardShell change. Then run `cd web && npm run build` once (add-subpage step 8): `/integrationen` must appear in the route list. If the build fails only for a reason outside this change (network, missing env), report it as blocked with the error line and rely on tsc, eslint and Jest; do not change unrelated config.
  </action>
  <verify>
    <automated>cd web && grep -q 'href: "/integrationen"' "src/app/(site)/andere-tools/page.tsx" && npx eslint "src/app/(site)/andere-tools/page.tsx" && npx tsc --noEmit && npx jest</automated>
  </verify>
  <done>O-Ton entry on /andere-tools shows a small link to /integrationen; full Jest suite green; tsc and eslint clean; build result reported (route `/integrationen` listed, or blocked with reason). Commit as one atomic commit.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| external site to /app query string | `text` and `quelle` are attacker-controllable URL input from any third-party page |
| partner JSON to rendered href | partner `url` becomes a clickable link in the wizard |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-nzf-01 | Spoofing | resolvePartnerLink / hint | medium | mitigate | Only keys in web/data/partner-links.json resolve; own-key lookup via hasOwnProperty, so arbitrary or prototype-like `quelle` values show nothing; tested |
| T-nzf-02 | Tampering | partner url href | medium | mitigate | Resolver returns null unless url starts with `https://`; test asserts every JSON entry is https; link uses rel noopener noreferrer |
| T-nzf-03 | Tampering | `text` prefill into Step2Issue | low | accept | Value only flows into React-controlled textarea state (escaped by React, no dangerouslySetInnerHTML); user reviews and edits before submit; letter pipeline already accepts free user text (existing blast-radius decision) |
| T-nzf-04 | Denial of Service | `text` length | low | mitigate | prefillIssueText cuts to ISSUE_TEXT_MAX; schema max stays the server-side guard |
| T-nzf-05 | Information Disclosure | personal data in shared links | medium | mitigate | /integrationen explicitly advises against personal concerns and contact data in links; AnalyticsWrapper already strips `text`/`quelle`; no new persistence or logging of `quelle` |
| T-nzf-SC | Tampering | npm/pip/cargo installs | high | accept | No package installs in this plan; any new dependency is out of scope and needs Thomas' approval per CLAUDE.md |
</threat_model>

<verification>
- `cd web && npx jest` full suite green.
- `cd web && npx tsc --noEmit` clean.
- `cd web && npx eslint src/lib/partner-links.ts src/components/wizard/WizardShell.tsx "src/app/(site)/integrationen/page.tsx" "src/app/(site)/andere-tools/page.tsx" src/app/sitemap.ts` clean.
- Regression guard: `git diff --quiet 8bc262d -- web/src/components/AnalyticsWrapper.tsx` exits 0 (file unchanged since planning HEAD).
- Browser check (done by the orchestrator, not the executor): `/app` with and without `text`, `text` with `%C3%BC`, `%26`, `%23`, edit text and Weiter, `quelle=bundestag-im-o-ton` hint and unknown `quelle`, example link on `/integrationen`, link on `/andere-tools`.
</verification>

<success_criteria>
- All 8 must_haves truths hold.
- Every story acceptance criterion maps to a task: text prefill and cap (Task 1), quelle hint via JSON list, unknown/missing no hint, no campaign/tracking (Task 1), /integrationen content and sitemap via add-subpage (Task 2), /andere-tools link (Task 3), Jest test for truncation and quelle (Task 1).
- Nothing from "Bewusst nicht drin" is built: no fragment read path, no draft-choice dialog, no level preselection, no auto share links, no API, no embed.
- 3 atomic commits; nothing pushed.
</success_criteria>

<output>
Create `.planning/quick/261217-nzf-story-999-14-partnerlinks-text-laengengr/261217-nzf-SUMMARY.md` when done
</output>
