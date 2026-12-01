---
phase: quick-261201-wrx
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/src/lib/internalStats/csvExport.ts
  - web/src/components/internalStats/CsvExportLink.tsx
  - web/src/app/stats/export/route.ts
  - web/src/components/internalStats/PressStatsDashboard.tsx
  - web/src/app/stats/intern/export/route.ts
  - web/src/app/stats/intern/page.tsx
  - web/src/__tests__/statsCsvExport.test.ts
  - web/src/app/(site)/datenschutz/page.tsx
autonomous: true
requirements: [QUICK-261201-wrx]
quick_id: 261201-wrx
mode: quick

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "On /stats/intern (owner cookie) the blocks Verlauf (Briefe), Feedback (Bewertungen), Nach dem Brief (Rückmeldungen) and Themen (Themensignale) each show an 'Export (CSV)' link; it downloads a CSV for exactly that block with the active filters (Zeitraum, Quelle/Kampagne, Bundesland); every exported group of 10 or more has the same count as the page (Rückmeldungen are unfiltered, exactly like the page)."
    - "On /stats (press cookie) one 'Export (CSV)' link downloads the press figures with the page's filters: Kernzahlen (always unfiltered), Themen, Bundesländer, Versandangabe, Entwürfe pro Woche, Nachbefragung; no per-campaign rows and no campaign titles."
    - "GET /stats/export without a valid press cookie and GET /stats/intern/export without a valid owner cookie answer 401 before any data read; the press cookie alone does not open /stats/intern/export; /stats/export with quelle=campaign answers 400; /stats/intern/export with an unknown teil answers 400."
    - "Every file starts with the UTF-8 BOM, uses ';' and CRLF, line 1 carries 'Stand <TT.MM.JJJJ>' and the active filters, the header row is exactly Bereich;Kennzahl;Gruppe;Anzahl;Basis;Anteil (%);Wert, and the footer names the source and the minimum-group rule."
    - "No export ever contains an email address, email hash, letter id, IP hash, free text, name, politician id, PLZ, topic keyword (topic_labels) or exact timestamp; every Anzahl and Basis cell is empty or at least 10; smaller groups are merged into 'Weitere (zusammengefasst)' when the merged sum reaches 10, otherwise dropped; percentages appear only from 30 answers (SHARE_PERCENT_MIN_BASE), same rule as the pages."
    - "Datenschutz section 17 carries two new sentences (ich-form, Sie-form for the reader, no long dash): summarised anonymous numbers from Bewertungen, Rückmeldungen and Themensignale may go to press and research, nothing traceable to individuals. No new section."
    - "No new dependency, service, Supabase query or migration; no push; web/src/components/campaigns/CampaignLogo.tsx, web/scripts/send-review-outreach.ts and .planning/quick/261201-09k-* stay untouched and uncommitted."
  artifacts:
    - path: "web/src/lib/internalStats/csvExport.ts"
      provides: "CSV_COLUMNS, INTERNAL_EXPORT_PARTS, isInternalExportPart, buildPressStatsCsv, buildInternalStatsCsv, csvExportHref, csvResponse, exportTextResponse"
    - path: "web/src/app/stats/export/route.ts"
      provides: "GET press export behind INTERNAL_STATS_COOKIE"
    - path: "web/src/app/stats/intern/export/route.ts"
      provides: "GET owner export behind INTERNAL_STATS_OWNER_COOKIE, ?teil=briefe|bewertungen|rueckmeldungen|themen"
    - path: "web/src/components/internalStats/CsvExportLink.tsx"
      provides: "Plain download link styled like CopyButton"
    - path: "web/src/__tests__/statsCsvExport.test.ts"
      provides: "Format, forbidden-content, small-group, same-numbers, escaping and 401/400 route tests"
  key_links:
    - from: "web/src/app/stats/export/route.ts"
      to: "getPressStats + getWeeklyDrafts (web/src/lib/internalStats/getInternalStats.ts, getWeeklyDrafts.ts)"
      via: "same calls and same parseStatsFilter as web/src/app/stats/page.tsx, so numbers match by construction"
    - from: "web/src/app/stats/intern/export/route.ts"
      to: "getInternalStatsWithBaseline (web/src/lib/internalStats/getInternalStats.ts)"
      via: "same call as web/src/app/stats/intern/page.tsx; only stats and outcomes are used"
    - from: "owner cookie path /stats/intern, press cookie path /stats"
      to: "route locations /stats/intern/export and /stats/export"
      via: "each route sits under the path of the cookie it checks, so the browser sends it"
---

<objective>
CSV export of aggregates only for /stats/intern (one link per block) and /stats (press, password cookie), plus a two-sentence privacy note in Datenschutz section 17.

Purpose: Thomas can hand anonymised numbers to journalists and political analysts and analyse them himself, without any personal data leaving the database.
Output: one pure builder module, two GET route handlers, one link component, links on both pages, one Jest suite, one Datenschutz paragraph, three local commits.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@web/AGENTS.md
@.planning/todos/pending/2026-12-01-daten-export-stats-intern-und-presse.md
@web/node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md
@web/src/app/stats/page.tsx
@web/src/app/stats/unlock/route.ts
@web/src/lib/internalStats/access.ts
@web/src/lib/internalStats/getInternalStats.ts
@web/src/lib/internalStats/keyFigures.ts
@web/src/components/internalStats/PressStatsDashboard.tsx
@web/src/components/internalStats/CopyButton.tsx
@web/src/__tests__/internalStatsUnlock.test.ts

Locked decisions (owner, from the quick-task prompt; cited as L-xx below):
- L-01 Only aggregates. Never: email, email hash, letter id, IP hash, free text, name, politician id, exact timestamps. Groups under 10 answers are merged or omitted.
- L-02 Export on both pages; the press export (/stats) only after the password cookie check, same filters as the page; 401 without cookie.
- L-03 Datenschutz: 1-2 short sentences in an EXISTING section, no new section; German, first person singular, no long dash, no plural first person.
- L-04 No new services or SDKs. CSV: UTF-8 with BOM, German column names, first line with Stand and active filters.
- L-05 Jest, `*.test.ts` only. Tests: no forbidden column, small groups suppressed, press route rejects without cookie.
- L-06 Constraints: no push, no Supabase read or write by an agent, no migration; stage only this plan's files with explicit paths (never `git add -A` or `git add .`); CampaignLogo.tsx, send-review-outreach.ts and .planning/quick/261201-09k-* stay untouched.

Planner choices (Claude's discretion, documented):
- C-01 Story item "Aggregation in SQL": the export reuses the page's existing aggregation (getPressStats, getInternalStatsWithBaseline). Numbers match the page by construction, no SQL is duplicated, no migration is needed. Cost per click equals one page view (same rows loaded). Flag this to Thomas in the summary.
- C-02 Long ("tidy") table with fixed columns Bereich;Kennzahl;Gruppe;Anzahl;Basis;Anteil (%);Wert. Delimiter `;` because German Excel splits on it; CRLF line ends; integers without thousands separator; Anteil and Wert as German decimals ("62,5").
- C-03 Minimum group = CREATOR_STATS_MIN_RESPONSES (10) from web/src/lib/campaigns/creatorStatsView.ts, the existing creator rule the story names. Zero rows are dropped too, so the file invariant is simply "every Anzahl and Basis cell is empty or >= 10". The pages show some groups of 5 to 9; the export is stricter on purpose (L-01 wins).
- C-04 Topic keywords (labelCounts, labelsByCategory), PLZ prefixes (plzPrefixCounts), feedback tags, free texts and featured quotes are never exported. Topic keywords come from the user's own words and count as free text.
- C-05 Press export with quelle=campaign answers 400 (the press page redirects such filters to /stats/intern).

Baseline at HEAD (6603ab6, recorded 2026-12-01):
- `cd web && npx jest src/__tests__/internalStatsPage.test.ts src/__tests__/internalStatsUnlock.test.ts src/__tests__/internalStatsAccess.test.ts src/__tests__/statsKeyFigures.test.ts src/__tests__/internalStatsView.test.ts src/__tests__/youthLegalPages.test.ts src/__tests__/privacyEmail.test.ts src/__tests__/datenloeschenPage.test.ts`: 8 suites, 72 tests pass. `npx tsc --noEmit` exit 0. eslint clean on PressStatsDashboard.tsx, stats/intern/page.tsx, datenschutz/page.tsx.
- web/src/app/stats/export/ and web/src/app/stats/intern/export/ do not exist. "Export (CSV)" occurs 0 times in stats/intern/page.tsx and PressStatsDashboard.tsx. "CsvExportLink" occurs nowhere.
- web/src/app/(site)/datenschutz/page.tsx: "an Presse und Forschung" 0 times; long dash (U+2014) exactly 1 time; plural first person words 0 times.
- Known pre-existing Jest failures outside this plan: campaignList.test.ts, campaignManagerLayout.test.ts (tied to the uncommitted CampaignLogo.tsx change). Ignore them.

Interfaces the executor builds on (all exist at HEAD):
- access.ts: INTERNAL_STATS_COOKIE ("bnb_stats_access", cookie path /stats), INTERNAL_STATS_OWNER_COOKIE ("bnb_stats_owner_access", cookie path /stats/intern), isInternalStatsCookieValid(cookieValue, process.env.INTERNAL_STATS_PASSWORD), isInternalStatsOwnerCookieValid(cookieValue, process.env.INTERNAL_STATS_OWNER_PASSWORD, process.env.INTERNAL_STATS_PASSWORD), createInternalStatsCookieValue(password).
- view.ts: parseStatsFilter(params) -> { filter, mode }; statsQueryFromFilter(filter, mode); buildStatsHref(query, patch, pathname); activeFilterChips(query, campaignLabels, pathname) -> chips with label; bundeslandName(key); shareParts(count, base).shareText; SHARE_PERCENT_MIN_BASE (30); granularityForTimeRange, daySpan, timeRangeFromDay, bucketCounterTimeline (points with key, label, count, partial, counterEnd).
- getInternalStats.ts (server-guarded): getPressStats(filter) -> { stats, outcomes, regions, topicSignalCount, keyFigures }; getInternalStatsWithBaseline(filter) -> { stats, baseline, outcomes }.
- getWeeklyDrafts.ts (server-guarded): getWeeklyDrafts(timeRange, withoutCampaigns) -> WeeklyDraftsResult { status: "ready" | "collecting" | "unavailable", points: ColumnPoint[] } (point.key = week start ISO date, point.label = "KW n").
- keyFigures.ts: KeyFigures { letterCount, firstTimers, efficacy, writeAgain (+ roundLabel), rating { average | null, count }, fetchedAt }; KeyShare.percent is an integer or null below 30.
- aggregate.ts: InternalStats (reviewCount, averageRating, ratingDistribution, sentCount, notSentCount, knownSendCount, politicalActivation, ageGroups, letterHistory, letterSignals { signalCount, categoryCounts, bundeslandCounts, sourceCounts { free, unknown, campaign } }, letterCounterDayRange, oldestReviewAt, newestReviewAt, fetchedAt, letterCount, campaignLabels); topicCategoryLabel(code); campaignSourceTotal; aggregateInternalStats(rows, letterCount, fetchedAt, signalRows, filter, campaignLabels).
- outcomes.ts: OutcomeRoundStats (label, path { delivered, responded, sent, replied }, writeAgainCounts, writeAgainBase, efficacyByReply { withReply, withoutReply: { positive, base } }), OUTCOME_LABELS.writeAgain; aggregateOutcomes(rows, reviewRows, round, fetchedAt).
- Label maps: POLITICAL_SELF_EFFICACY_VALUES/_LABELS and POLITICAL_POWERLESSNESS_FREQUENCY_VALUES/_LABELS (web/src/lib/feedback/politicalActivation.ts), AGE_GROUP_VALUES/_LABELS (ageGroup.ts), LETTER_HISTORY_VALUES/_LABELS (letterHistory.ts), WRITE_AGAIN_VALUES (web/src/lib/rueckmeldung/schema.ts), SEND_SIGNAL_LABEL (web/src/lib/internalStats/pressCopy.ts), berlinDateKey(date) (web/src/lib/campaigns/endDate.ts), CREATOR_STATS_MIN_RESPONSES (web/src/lib/campaigns/creatorStatsView.ts).
- Next.js 16.4.6: GET route handlers are not cached by default (docs file above); no segment config needed. Read cookies via request.cookies.get(name)?.value and params via request.nextUrl.searchParams (NextRequest), like the unlock route. Do not use next/link for the download links; a plain anchor with the download attribute.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Press export end to end (link on /stats, GET /stats/export, builder core)</name>
  <files>web/src/lib/internalStats/csvExport.ts, web/src/app/stats/export/route.ts, web/src/components/internalStats/CsvExportLink.tsx, web/src/components/internalStats/PressStatsDashboard.tsx, web/src/__tests__/statsCsvExport.test.ts</files>
  <behavior>
    - buildPressStatsCsv output starts with the BOM character U+FEFF; line 1 contains "Stand " plus the date of stats.fetchedAt in Europe/Berlin as TT.MM.JJJJ and the active filter labels (or the no-filter text); line 3 equals the seven column names joined by ";"; lines end with CRLF.
    - Every data row's Anzahl and Basis cell is empty or an integer >= 10, also for a fixture with ratings, categories and regions of 3, 5 and 6 answers.
    - Categories with counts 6 and 5 (fixture) are not listed individually; they appear as one "Weitere (zusammengefasst)" row with 11. A distribution whose base is below 10 yields no rows at all.
    - A category count of 40 shows Anzahl 40 and Anteil equal to shareParts(40, base).shareText when the base is >= 30, and an empty Anteil when the base is below 30.
    - Planted values never appear in the press CSV: a campaign title from campaignLabels, a topic label, the letter id, an outcome free text, an outcome display name, an email address and a 5-digit PLZ placed in debug_payload.
    - GET /stats/export without cookie: 401, getPressStats not called. With a cookie made by createInternalStatsCookieValue of the test press password: 200, Content-Type text/csv with charset utf-8, Content-Disposition attachment with a .csv filename, Cache-Control no-store, and the first three body bytes are EF BB BF. With quelle=campaign and valid cookie: 400.
  </behavior>
  <action>
Build the thinnest complete path: press link, route, builder, existing aggregation. Per L-02, L-04, L-05, C-02, C-03, C-05.

1. RED: create web/src/__tests__/statsCsvExport.test.ts. Mock "@/lib/internalStats/getInternalStats" (getPressStats, getInternalStatsWithBaseline as jest.fn) and "@/lib/internalStats/getWeeklyDrafts" (getWeeklyDrafts as jest.fn). Set INTERNAL_STATS_PASSWORD="press-pw" and INTERNAL_STATS_OWNER_PASSWORD="owner-pw" in beforeAll and restore both in afterAll (pattern: internalStatsUnlock.test.ts). Build fixtures with the real aggregateInternalStats, aggregateOutcomes (round from sentOutcomeRounds()[0]) and buildKeyFigures using Array.from loops, so the bases are realistic. Plant the forbidden values from the behavior list in the input rows (letter_id, topic_labels, plz_prefix, debug_payload with an email and a 5-digit PLZ, outcome body and display_name with consent true, a campaign slug with a title in campaignLabels and at least 12 signals). Build requests as NextRequest with a "cookie" header. Read the body with arrayBuffer for the BOM check (Response.text() strips a leading BOM). Write all behavior tests; run them; they fail because the modules do not exist.

2. GREEN, web/src/lib/internalStats/csvExport.ts (pure module: no import of the server guard package, no next/server import; from getInternalStats.ts and getWeeklyDrafts.ts only `import type`):
   - Export CSV_COLUMNS = Bereich, Kennzahl, Gruppe, Anzahl, Basis, Anteil (%), Wert. A row type with those seven fields (Anzahl and Basis number or null, the rest strings).
   - Minimum group: import CREATOR_STATS_MIN_RESPONSES (C-03). A distribution helper takes Bereich, Kennzahl, ordered entries of label and count, and a base: no rows when the base is below the minimum; one row per entry with count >= minimum; all smaller entries (including zero) summed into one "Weitere (zusammengefasst)" row when that sum reaches the minimum, else dropped; Anteil = shareParts(count, base).shareText only when base >= SHARE_PERCENT_MIN_BASE. A final pass over all rows drops any row whose Anzahl or Basis is a number below the minimum, so the invariant holds for every section.
   - Serialiser: BOM, then line 1 (title; "Stand TT.MM.JJJJ" via Intl.DateTimeFormat de-DE with timeZone Europe/Berlin; "Filter: " plus activeFilterChips labels joined by " · ", or "Filter: keine (Gesamtzeitraum, alle Quellen, bundesweit)"), empty line, header, data rows, empty line, footer lines. Separator ";", line end CRLF. String cells starting with =, +, -, @, tab or CR get a leading apostrophe (formula injection); cells containing ";", a double quote, CR or LF are wrapped in double quotes with inner quotes doubled. Numbers are written as plain integers.
   - Footer lines: "Quelle: Brief-nach-Berlin, brief-nach-berlin.de. Nur zusammengefasste Zahlen aus freiwilligen Angaben." and "Gruppen unter 10 Antworten sind zusammengefasst (Weitere) oder weggelassen. Anteile erst ab 30 Antworten." plus section notes passed by the builder. No long dash anywhere in strings.
   - buildPressStatsCsv({ press, weekly, filter }) where press has the shape returned by getPressStats (declare the structural type locally; KeyFigures, InternalStats, OutcomeRoundStats as type imports). Title "Brief-nach-Berlin, Zahlen für Presse und Partner". Sections, in this order:
     a. Bereich "Kernzahlen (immer ungefiltert)": letterCount as Anzahl (Kennzahl "Briefentwürfe insgesamt, einschließlich Kampagnen"); firstTimers, efficacy and writeAgain each as Anzahl positive, Basis base, Anteil String(percent) when percent is not null (Gruppe for writeAgain = roundLabel or empty); rating as Basis count and Wert formatDecimal(average), row only when average is not null.
     b. Bereich "Themen": Kennzahl "Freiwillige Themenfreigaben" with Anzahl topicSignalCount; distribution "Oberkategorie (mehrere je Brief möglich)" over stats.letterSignals.categoryCounts, labels via topicCategoryLabel, sorted by count descending then label, base topicSignalCount.
     c. Bereich "Bundesländer": distribution "Themenfreigaben nach Bundesland (ohne Bundesland-Filter)" over press.regions, labels via bundeslandName, base = sum of the region counts.
     d. Bereich "Versand": one row Kennzahl SEND_SIGNAL_LABEL, Anzahl stats.sentCount, Basis stats.knownSendCount.
     e. Bereich "Entwürfe pro Woche": only when weekly.status is "ready"; per point Kennzahl "Briefentwürfe je Kalenderwoche (bundesweit, mit Kampagnen)" or "(bundesweit, ohne Kampagnen)" for quelle=free, Gruppe "<label> (ab <key>)", Anzahl count.
     f. Per outcome round, latest first: Bereich "Nachbefragung: <round.label>"; two rows "Eher politisch handlungsfähig, ohne politische Antwort" and "..., mit politischer Antwort" from efficacyByReply (Anteil only when BOTH bases >= 30, same rule as the press page); two rows "Bereits erneut geschrieben" (writeAgainCounts.already_did) and "Würde wieder schreiben" (writeAgainCounts.yes) with Basis writeAgainBase.
     Footer notes: "Kernzahlen gelten immer für alle Briefe. Nachbefragungen gelten bundesweit und unabhängig vom Filter."
     Read only the fields named here. Never read freeTexts, labelCounts, labelsByCategory, plzPrefixCounts, feedbackTagStats, campaignLabels or sourceCounts.campaign (C-04).
   - csvExportHref(query, pathname, part?) = buildStatsHref(query, { ansicht: null }, pathname) plus "teil=<part>" appended with "?" or "&".
   - csvResponse(csv, filename): standard Response with Content-Type "text/csv; charset=utf-8", Content-Disposition attachment with the filename in quotes, Cache-Control no-store, Referrer-Policy no-referrer, X-Robots-Tag "noindex, nofollow". exportTextResponse(status, message): text/plain utf-8, Cache-Control no-store, Referrer-Policy no-referrer.

3. web/src/app/stats/export/route.ts: export async function GET(request: NextRequest). First check isInternalStatsCookieValid(request.cookies.get(INTERNAL_STATS_COOKIE)?.value, process.env.INTERNAL_STATS_PASSWORD); invalid -> exportTextResponse(401, "Bitte zuerst auf /stats anmelden."). Parse the filter with parseStatsFilter(Object.fromEntries(request.nextUrl.searchParams)); source kind campaign -> 400 "Kampagnen-Filter gibt es nur in der internen Auswertung." Then Promise.all of getPressStats(filter) and getWeeklyDrafts(filter.timeRange, filter.source.kind === "free"), exactly like web/src/app/stats/page.tsx. A thrown read -> console.error("[press-stats-export] read failed", error) and 503 "Statistik gerade nicht erreichbar.". Success -> csvResponse with filename "brief-nach-berlin-zahlen-<berlinDateKey(new Date())>.csv". Only GET is exported (Next answers 405 for other methods).

4. web/src/components/internalStats/CsvExportLink.tsx: server component (no "use client"), props href and optional label. Renders an anchor with the download attribute, rel nofollow, visible text "Export (CSV)", aria-label "Export (CSV): <label>" when a label is given, and the CopyButton class list plus inline-flex items-center (min-h-11 touch target, focus ring). Per Thomas' rule frontend edits go through the frontend-design skill: load it before this step and apply it only to placement and spacing; reuse the existing look, no new visual language.

5. PressStatsDashboard.tsx: directly below the PressStatsFilters element add a row (flex, wrap, small gap, mt-3) with the CsvExportLink pointing to csvExportHref(query, "/stats/export") and a short body-class note "Dieselben Zahlen als Tabelle. Gruppen unter 10 Antworten sind zusammengefasst." No other change.

6. GREEN run, then commit only these five files with explicit `git add <paths>`: "feat(quick-261201-wrx): CSV-Export der Pressezahlen auf /stats", short body, trailer "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/statsCsvExport.test.ts src/__tests__/internalStatsUnlock.test.ts src/__tests__/internalStatsAccess.test.ts src/__tests__/statsKeyFigures.test.ts && npx tsc --noEmit && npx eslint src/lib/internalStats/csvExport.ts src/app/stats/export/route.ts src/components/internalStats/CsvExportLink.tsx src/components/internalStats/PressStatsDashboard.tsx src/__tests__/statsCsvExport.test.ts && cd .. && test -f web/src/app/stats/export/route.ts && test "$(grep -c 'Export (CSV)' web/src/components/internalStats/CsvExportLink.tsx)" -ge 1 && test "$(grep -c 'CsvExportLink' web/src/components/internalStats/PressStatsDashboard.tsx)" -ge 2 && test "$(grep -v '^ *//' web/src/lib/internalStats/csvExport.ts | grep -c 'server-only')" = 0</automated>
  </verify>
  <done>Logged-in press users get a working "Export (CSV)" link on /stats; GET /stats/export returns the BOM-prefixed CSV with the press sections and the page filters, 401 without cookie, 400 for quelle=campaign; the new suite proves the header, the >= 10 invariant, the merged "Weitere" row, the planted-value absence and the route statuses; tsc and eslint clean; one local commit with exactly the five files.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Owner export per block on /stats/intern (GET /stats/intern/export?teil=...)</name>
  <files>web/src/lib/internalStats/csvExport.ts, web/src/app/stats/intern/export/route.ts, web/src/app/stats/intern/page.tsx, web/src/__tests__/statsCsvExport.test.ts</files>
  <behavior>
    - buildInternalStatsCsv with part "themen" contains only rows with Bereich "Themensignale"; part null contains all four sections in the order Briefe, Bewertungen, Rückmeldungen, Themensignale.
    - Ratings fixture 40 x 5 stars, 12 x 4 stars, 6 x 2 stars, 5 x 1 star, 3 x 3 stars: rows "5 Sterne" 40 and "4 Sterne" 12, one "Weitere (zusammengefasst)" row with 14, no row for 1, 2 or 3 stars; the "Bewertungen" total row equals stats.reviewCount.
    - Age groups with 7 answers in total produce no Altersgruppe row.
    - The intern CSV lists campaigns with >= 10 signals by title under "Quelle der Themensignale"; a campaign title starting with "=" is written with a leading apostrophe, a title containing ";" is quoted.
    - Planted letter id, topic label, outcome free text, display name, email address and 5-digit PLZ never appear in the intern CSV (all parts), and the text "PLZ" does not appear at all.
    - GET /stats/intern/export: 401 without cookie; 401 with only the press cookie; 400 for teil=unsinn with valid owner cookie (getInternalStatsWithBaseline not called); 200 with owner cookie, filename containing the part, BOM bytes EF BB BF.
  </behavior>
  <action>
Per L-01, L-02, L-04, L-05, C-03, C-04. Extend the module from Task 1; do not create a second helper set.

1. RED: add the behavior tests to web/src/__tests__/statsCsvExport.test.ts (reuse the Task 1 fixtures and helpers; owner cookie via createInternalStatsCookieValue("owner-pw") under INTERNAL_STATS_OWNER_COOKIE). Run; they fail.

2. GREEN, csvExport.ts additions:
   - INTERNAL_EXPORT_PARTS = briefe, bewertungen, rueckmeldungen, themen (as const), type InternalExportPart, isInternalExportPart(value).
   - buildInternalStatsCsv({ stats, outcomes, filter, part }) with part null meaning all sections. Title "Brief-nach-Berlin, interne Auswertung"; filter labels via activeFilterChips(statsQueryFromFilter(filter, "prozentual"), stats.campaignLabels, "/stats/intern").
   - Bereich "Briefe": Kennzahl "Briefe insgesamt (Zähler, ungefiltert)" Anzahl stats.letterCount. Timeline exactly like the page: granularity = granularityForTimeRange(filter.timeRange, daySpan(stats.oldestReviewAt, stats.newestReviewAt)), fromDay = timeRangeFromDay(stats.fetchedAt, filter.timeRange), points = bucketCounterTimeline(stats.letterCounterDayRange, granularity, fromDay); one row per point, Kennzahl "Briefe je Zeitabschnitt (Zähler, alle Quellen, bundesweit)", Gruppe = label plus " (unvollständig)" when partial, Anzahl count. counterEnd is not exported.
   - Bereich "Bewertungen" (filtered): total row reviewCount; "Durchschnittliche Sterne" with Basis reviewCount and Wert formatDecimal(averageRating); distribution "Sterne" over ratingDistribution 5 to 1 ("5 Sterne" ... "1 Stern"), base reviewCount; "Brief verschickt (Selbstauskunft)" with Ja = sentCount and Nein = notSentCount, base knownSendCount; "Politische Handlungsfähigkeit nach dem Brief" over selfEfficacyDistribution in POLITICAL_SELF_EFFICACY_VALUES order with its labels, base selfEfficacyAnswerCount; "Erlebte politische Ohnmacht" over powerlessnessDistribution, base powerlessnessAnswerCount; "Altersgruppe" over ageGroups.distribution, base ageGroups.answerCount; "Schreiberfahrung vor dem Brief" over letterHistory.distribution, base letterHistory.answerCount. Missing keys count as 0.
   - Bereich "Rückmeldungen: <round.label>" per round, latest first: "Zugestellte Mails" (path.delivered); "Haben geantwortet" (path.responded of path.delivered); "Brief abgeschickt" (path.sent of path.responded); "Reaktion aus der Politik erhalten" (path.replied of path.responded); distribution "Würde wieder schreiben" over writeAgainCounts in WRITE_AGAIN_VALUES order with OUTCOME_LABELS.writeAgain, base writeAgainBase; the two efficacyByReply rows from Task 1 (reuse that helper). Footer note when this section is included: "Rückmeldungen gelten bundesweit und unabhängig vom Filter."
   - Bereich "Themensignale" (filtered): total signalCount; same category distribution helper as the press export; "Bundesland" over letterSignals.bundeslandCounts, base signalCount; "Quelle der Themensignale" with "Freie Anliegen" (sourceCounts.free) followed by one entry per campaign slug labelled campaignLabels[slug] or the slug, sorted by count, base signalCount. Footer note: "Oberkategorien: mehrere je Brief möglich."
   - Same exclusions as Task 1 (C-04): never read freeTexts, labelCounts, labelsByCategory, plzPrefixCounts, feedbackTagStats, levelCounts or the baseline.

3. web/src/app/stats/intern/export/route.ts: GET(request: NextRequest). First isInternalStatsOwnerCookieValid(request.cookies.get(INTERNAL_STATS_OWNER_COOKIE)?.value, process.env.INTERNAL_STATS_OWNER_PASSWORD, process.env.INTERNAL_STATS_PASSWORD); invalid -> 401 "Bitte zuerst auf /stats/intern anmelden." (the press cookie is also sent to this path and must not open it). Then teil: absent -> null, present but not isInternalExportPart -> 400 "Unbekannter Teil.". Filter via parseStatsFilter(Object.fromEntries(request.nextUrl.searchParams)); read with getInternalStatsWithBaseline(filter) (same call as the page), use only stats and outcomes; thrown read -> console.error("[internal-stats-export] read failed", error) and 503. Success -> csvResponse with filename "brief-nach-berlin-intern-<part or alle>-<berlinDateKey(new Date())>.csv".

4. web/src/app/stats/intern/page.tsx: import CsvExportLink and csvExportHref. Inside Section id "verlauf", "feedback", "nach-dem-brief" and "themen", directly after the closing of the SectionHeading element, add a div with mt-3 holding a CsvExportLink to csvExportHref(query, "/stats/intern/export", part) with part briefe, bewertungen, rueckmeldungen, themen and label Briefe, Bewertungen, Rückmeldungen, Themensignale. Exactly four CsvExportLink elements, nothing else on the page changes. Same frontend-design rule as Task 1 step 4.

5. GREEN run plus the existing page suite. Commit only these four files with explicit `git add <paths>`: "feat(quick-261201-wrx): CSV-Export je Block auf /stats/intern", short body, same Co-Authored-By trailer.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/statsCsvExport.test.ts src/__tests__/internalStatsPage.test.ts src/__tests__/internalStatsView.test.ts && npx tsc --noEmit && npx eslint src/lib/internalStats/csvExport.ts src/app/stats/intern/export/route.ts src/app/stats/intern/page.tsx src/__tests__/statsCsvExport.test.ts && cd .. && test -f web/src/app/stats/intern/export/route.ts && test "$(grep -o '<CsvExportLink' web/src/app/stats/intern/page.tsx | wc -l | tr -d ' ')" = 4 && test "$(grep -c 'INTERNAL_STATS_OWNER_COOKIE' web/src/app/stats/intern/export/route.ts)" -ge 1</automated>
  </verify>
  <done>The owner downloads one CSV per block from /stats/intern with the active filters; counts for groups >= 10 equal the page; GET /stats/intern/export answers 401 without owner cookie (also with the press cookie alone) and 400 for an unknown teil; the suite proves part filtering, star merging, age-group suppression, campaign escaping and planted-value absence; page suite, tsc and eslint pass; one local commit with exactly the four files.</done>
</task>

<task type="auto">
  <name>Task 3: Datenschutz section 17 sentence, full checks</name>
  <files>web/src/app/(site)/datenschutz/page.tsx</files>
  <action>
Per L-03. In section "17. Bewertungen und Feedback" add one new paragraph element with className "mb-3" directly after the paragraph that begins "Gehört Ihre Bewertung zu einer Kampagne" and before the paragraph with "Rechtsgrundlage:". Text, exactly two sentences, and keep the words "an Presse und Forschung" together on one source line:
"Zusammengefasste Zahlen aus Bewertungen, Rückmeldungen (Abschnitt 18) und Themensignalen (Abschnitt 19) kann ich an Presse und Forschung weitergeben. Diese Zahlen sind anonym, enthalten keine E-Mail-Adressen oder Freitexte und lassen keinen Rückschluss auf einzelne Personen zu."
First person singular only, Sie-form for the reader, no long dash (U+2014), no plural first person. Check the text against Thomas' signs-of-AI-writing checklist (memory feedback_avoid-ai-writing) before saving. No other change on the page; no new section, no new heading.

Then run the full checks from the verification section. If something outside the two known failures breaks, fix it inside this plan's files in a follow-up commit (no amend). Commit only this file with explicit `git add`: "docs(quick-261201-wrx): Datenschutz, Weitergabe anonymer Zahlen an Presse und Forschung", same Co-Authored-By trailer. Do not push.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/youthLegalPages.test.ts src/__tests__/privacyEmail.test.ts src/__tests__/datenloeschenPage.test.ts && npx eslint 'src/app/(site)/datenschutz/page.tsx' && cd .. && test "$(grep -c 'an Presse und Forschung' 'web/src/app/(site)/datenschutz/page.tsx')" -ge 1 && test "$(grep -o '—' 'web/src/app/(site)/datenschutz/page.tsx' | wc -l | tr -d ' ')" -le 1 && test "$(grep -ciE '\bwir\b|\buns\b' 'web/src/app/(site)/datenschutz/page.tsx')" = 0</automated>
  </verify>
  <done>Section 17 carries the two sentences (phrase count 0 at HEAD, now 1; long-dash count stays 1; plural first person stays 0); privacy page suites and eslint pass; one local commit with exactly this file.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser -> /stats/export, /stats/intern/export | untrusted request; only a valid HMAC-style cookie (sha256 digest of the configured password) unlocks data |
| route -> Supabase (service role, via existing getters) | full rows incl. private outcome fields are in memory; only whitelisted aggregates may leave |
| CSV file -> journalists, analysts, Excel | file leaves Thomas' control; content must be anonymous and inert in spreadsheet apps |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-wrx-01 | Information disclosure | GET /stats/export, GET /stats/intern/export | high | mitigate | Cookie check is the first statement, before any getter call; 401 text response; tests assert 401 and that the getter mock was not called. |
| T-wrx-02 | Elevation of privilege | press cookie (path /stats) also sent to /stats/intern/export | high | mitigate | Intern route checks only INTERNAL_STATS_OWNER_COOKIE with isInternalStatsOwnerCookieValid (which also rejects owner == press password); test: press cookie alone gives 401. |
| T-wrx-03 | Information disclosure | csvExport.ts builders | high | mitigate | Builders read a fixed whitelist of aggregate fields; never freeTexts, labelCounts, labelsByCategory, plzPrefixCounts, feedbackTagStats; final pass drops every row with Anzahl or Basis below 10; planted-value tests (letter id, keyword, free text, name, email, PLZ) on both builders. |
| T-wrx-04 | Information disclosure | differencing (Basis minus shown groups) | low | accept | A suppressed count can be derived by subtraction, but counts carry no identity and the same audience already sees these counts on the password pages. |
| T-wrx-05 | Tampering | creator-provided campaign titles in the intern CSV | medium | mitigate | Cells starting with =, +, -, @, tab or CR get a leading apostrophe; delimiter, quote and newline cells are quoted; test with "=" and ";" titles. |
| T-wrx-06 | Information disclosure | caching, indexing, referrer of the CSV | medium | mitigate | Cache-Control no-store, X-Robots-Tag noindex nofollow, Referrer-Policy no-referrer; GET route handlers are uncached by default in Next 16; error logs contain no row data. |
| T-wrx-07 | Denial of service | Supabase egress per export | low | accept | One export loads the same rows as one page view and is only reachable behind a password (C-01). |
| T-wrx-08 | Repudiation | passing numbers to press without notice | medium | mitigate | Datenschutz section 17 sentence (Task 3) lands in the same local batch; nothing is pushed by the agent. |
| T-wrx-SC | Tampering | npm/pip/cargo installs | low | accept | No package is installed in this plan. |
</threat_model>

<verification>
- `cd web && npx jest src/__tests__/statsCsvExport.test.ts src/__tests__/internalStatsPage.test.ts src/__tests__/internalStatsUnlock.test.ts src/__tests__/internalStatsAccess.test.ts src/__tests__/statsKeyFigures.test.ts src/__tests__/internalStatsView.test.ts src/__tests__/youthLegalPages.test.ts src/__tests__/privacyEmail.test.ts src/__tests__/datenloeschenPage.test.ts` passes (baseline 8 suites / 72 tests plus the new suite).
- `cd web && npx jest` shows no failures beyond campaignList.test.ts and campaignManagerLayout.test.ts.
- `cd web && npx tsc --noEmit` exit 0; `cd web && npm run build` succeeds (route handlers compile; no Supabase read happens at build because both routes read cookies).
- `git log --oneline -3` shows three new local commits; `git show --name-only HEAD~3..HEAD` lists only files from files_modified; `git status --porcelain web/src/components/campaigns/CampaignLogo.tsx web/scripts/send-review-outreach.ts .planning/quick/261201-09k-add-unit-tests-for-the-repeat-letter-hin/` still shows them modified or untracked and uncommitted; `git diff HEAD~3 --stat -- web/package.json web/package-lock.json web/supabase` is empty.
- Manual check for Thomas after his push (not by the agent): on /stats and /stats/intern click "Export (CSV)", open in Excel, compare two numbers with the page.
</verification>

<success_criteria>
- Both pages offer the CSV export; the files open correctly in German Excel (BOM, ";") and match the page for all groups of 10 or more.
- No personal field, free text, keyword, PLZ or exact timestamp in any export; groups under 10 merged or dropped; percentages from 30.
- Press route 401 without cookie, intern route 401 without owner cookie.
- Datenschutz section 17 explains the anonymous passing-on in two sentences.
- No new dependency, service, query or migration; three local commits, nothing pushed.
</success_criteria>

<output>
Create `.planning/quick/261201-wrx-csv-export-aggregate-fuer-stats-intern-u/261201-wrx-SUMMARY.md` when done. Mention C-01 (export reuses the page aggregation instead of new SQL) and C-03 (export stricter than the page for groups of 5 to 9) as points for Thomas.
</output>
