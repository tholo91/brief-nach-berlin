---
phase: quick-261208-jks
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/src/__tests__/seoSubpagesCopy.test.ts
  - web/src/app/(site)/abgeordneten-schreiben/page.tsx
  - web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx
  - web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx
  - web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx
autonomous: true
requirements: [QUICK-261208-jks]
quick_id: 261208-jks
mode: quick

estimate:
  tokens: 45000
  raw_tokens: 45000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "/abgeordneten-schreiben has the title 'Brief an Abgeordnete: Anrede für MdB und MdL | Brief-nach-Berlin' and a description that starts with 'Anrede im Brief an MdB, MdL oder Stadtrat'. A section with id=\"anrede\" gives the address line (Anschrift) and the salutation (Briefanrede) for Bundestag, Landtag (including MdA, MdHB, MdBB for Berlin, Hamburg, Bremen), Stadtrat or Gemeinderat, and the Rathaus with no named person. A new FAQ item 'Wie lautet die Anrede für einen MdB oder MdL?' is in the FAQPage JSON-LD. A link to /kampagne-starten exists. dateModified is 2026-12-08."
    - "/wer-darf-mdb-schreiben has the title 'Wer darf dem Bundeskanzler oder MdB schreiben? | Brief-nach-Berlin' and a description that answers both questions: yes, you may write to the chancellor; no, the chancellor does not have to be an MdB. A section with id=\"bundeskanzler\" has the H2 'Kann man dem Bundeskanzler einen Brief schreiben?' (Bürgerreferat, Willy-Brandt-Straße 1, 10557 Berlin, link to /schreib-merz) and the H3 'Muss der Bundeskanzler MdB sein?' (Art. 63 GG, Kiesinger 1966 to 1969). The FAQ JSON-LD has 'Kann man dem Bundeskanzler einen Brief schreiben?' and 'Muss der Bundeskanzler Mitglied des Bundestags sein?'. Art. 63 GG is in the sources list. The file has zero en dashes and zero em dashes."
    - "/bundestag-besuch-kostenlos has the title 'BPA-Fahrt nach Berlin: kostenlos in den Bundestag | Brief-nach-Berlin' and a description that starts with 'BPA-Fahrt nach Berlin'. The word 'Berlinfahrt' appears in the FAQ answer 'Was bedeutet BPA-Fahrt?'. A short teacher note links /unterricht (for teachers) and /schule (for students)."
    - "/lohnt-sich-brief-an-politiker links /stats in the section 'Was es dir selbst bringt'. The link has no numbers next to it, because the figures on /stats are live."
    - "For the three pages with new metadata: the keyword part of the title (before ' | ') is at most 50 characters, the full title at most 70, the description at most 155. No title, no description and no rendered HTML of the four pages contains an en dash (U+2013) or an em dash (U+2014)."
    - "New copy states only the facts listed in this plan. It is German, uses ich and never wir for the project, spells the brand 'Brief-nach-Berlin', and passes the add-subpage voice checklist. H1s, layout and sitemap stay unchanged."
    - "Jest (new suite plus the full suite) and tsc --noEmit are green. Nothing is pushed. No Search Console numbers appear in any committed file or commit message."
  artifacts:
    - path: "web/src/__tests__/seoSubpagesCopy.test.ts"
      provides: "Render and metadata guard for the four pages: snippet lengths, keywords, new anchors and links, no dashes"
      min_lines: 60
    - path: "web/src/app/(site)/abgeordneten-schreiben/page.tsx"
      provides: "Anrede metadata, Anrede section id=anrede, new FAQ item, Kampagnen link"
      contains: "id=\"anrede\""
    - path: "web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx"
      provides: "Kanzler metadata, Kanzler section id=bundeskanzler, two FAQ items, Art. 63 source"
      contains: "id=\"bundeskanzler\""
    - path: "web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx"
      provides: "BPA-Fahrt Berlin metadata, Berlinfahrt wording, links to /unterricht and /schule"
      contains: "Berlinfahrt"
    - path: "web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx"
      provides: "Link to /stats as evidence"
      contains: "href=\"/stats\""
  key_links:
    - from: "faqs array in each page"
      to: "faqJsonLd mainEntity"
      via: "the existing faqs.map(...) builds the FAQPage JSON-LD, so a new item in faqs reaches the JSON-LD automatically"
      pattern: "mainEntity: faqs.map"
    - from: "TITLE and DESCRIPTION constants"
      to: "metadata.title, openGraph, twitter, articleJsonLd.headline/description"
      via: "the existing constants feed every meta field, so change only the constants"
      pattern: "const TITLE ="
    - from: "list item '1. Anrede' on /abgeordneten-schreiben and the Kanzler card on /wer-darf-mdb-schreiben"
      to: "#anrede and #bundeskanzler sections"
      via: "plain in-page anchor links (a href=\"#anrede\", a href=\"#bundeskanzler\")"
      pattern: "href=\"#(anrede|bundeskanzler)\""
---

<objective>
Search snippet and copy polish on four existing subpages of brief-nach-berlin.de. Each page gets a better answer to search queries it already ranks for. Allowed changes per page: title, meta description, at most one short section (H2 plus 2 to 5 sentences or a small list), FAQ items in the existing FAQ JSON-LD, and in-page cross-links. No new pages, no redesign, no H1 changes, no sitemap change.

Targets (from a local Search Console review, kept in a gitignored file under .planning/local/; do NOT copy any numbers from it into this repo):
1. /abgeordneten-schreiben ranks for queries about the salutation in a letter (anrede mdb, anrede bundestagsabgeordnete, anrede mdb brief, anrede mdl, anrede stadtrat, anrede landtagsabgeordneter). The snippet should promise the Anrede. A compact Anrede and Anschrift section should cover MdB, MdL and Stadtrat. Add a cross-link to letter campaigns.
2. /wer-darf-mdb-schreiben ranks for "kann man dem bundeskanzler einen brief schreiben" and "muss der bundeskanzler mdb sein". Title, description and one section answer both questions directly. Add the FAQ items.
3. /bundestag-besuch-kostenlos ranks for "bpa fahrt berlin", "bpa fahrt" and "bundespresseamt berlinfahrt". Work "BPA-Fahrt nach Berlin" and "Berlinfahrt" in naturally. Add a cross-link for teachers and classes.
4. /lohnt-sich-brief-an-politiker gets a quiet cross-link to /stats as evidence.

Purpose: more clicks from searches these pages already show up for. The work is copy-only on existing patterns.
Output: four edited page files, one new Jest suite.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.claude/skills/add-subpage/SKILL.md
@web/src/app/(site)/abgeordneten-schreiben/page.tsx
@web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx
@web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx
@web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx
@web/src/__tests__/youthLegalPages.test.ts
@web/src/__tests__/datenloeschenPage.test.ts

<repo_facts>
Checked during planning. Do not re-derive these.
- No page has a title template. Each page appends " | Brief-nach-Berlin" itself (`${TITLE} | Brief-nach-Berlin`). Exception: lohnt-sich has the full string in TITLE. Its metadata stays untouched.
- On every page, TITLE and DESCRIPTION feed metadata, openGraph, twitter and the articleJsonLd. Change only the constants.
- Sitemap (web/src/app/sitemap.ts) sets lastModified = new Date() for every URL. All four URLs are already in it. No sitemap change.
- /kampagne only redirects to the app form /kampagne/starten. No public campaign list page exists; running campaigns show only as pills on the homepage. The fitting SEO route for "Briefkampagne" is /kampagne-starten ("Briefkampagne starten: Alternative zur Petition").
- /schreib-merz exists ("Schreib Merz: Dein Brief an den Kanzler"). It is the product flow for a letter to the chancellor and is in the sitemap.
- /schule targets students ("Brief an die Politik für Schüler:innen"). /unterricht targets teachers ("Briefe an Abgeordnete im Unterricht").
- /stats is public. Without a password it shows "Brief-nach-Berlin in Zahlen": live key figures (number of letter drafts; shares of first-time writers, of people who feel more politically capable, of people who would write again) and quotes. It is noindex/nofollow by design. The link is for readers, not for link equity; that is accepted.
- Site-wide address facts already in the repo (politiker-kontaktieren, guide): Deutscher Bundestag, Platz der Republik 1, 11011 Berlin; address line "Vorname Nachname MdB" with no comma; take a doctor title into the salutation; no special official salutation for members of parliament. The app's Kommune and Landesregierung letters use exactly "Sehr geehrte Damen und Herren,".
- Verified facts allowed in new copy: Art. 63 Abs. 1 GG (the Bundespräsident proposes, the Bundestag elects the Bundeskanzler without debate; the Grundgesetz does not require Bundestag membership). Kurt Georg Kiesinger was Bundeskanzler from 1966 to 1969 without a Bundestag seat, and he is the only one so far (de.wikipedia, checked 2026-12-08). Kanzleramt: Bundeskanzleramt, Willy-Brandt-Straße 1, 10557 Berlin. Stadtstaaten: Berlin uses MdA (Abgeordnetenhaus), Hamburg MdHB, Bremen MdBB. DIN 5008: the address line says "Herrn", and after the comma of the salutation the first sentence starts with a lowercase letter unless the first word is a noun.
- Baseline at HEAD (2026-12-08): tsc --noEmit is clean. The full Jest suite is green (214 suites, about 7 s). The four pages render in Jest with renderToStaticMarkup when next/image, MdbLookupCard, BpaCallScript and MdbContactProvider are stubbed (probed). Rendered en/em dash count: abgeordneten 0, wer-darf 6, bundestag-besuch 0, lohnt-sich 0. The six in wer-darf are in link texts and source labels (lines 248, 269, 305, 382, 409, 418).
- Jest only picks up *.test.ts (never .tsx), see testMatch in web/jest.config.js. Page tests use createElement and renderToStaticMarkup, like youthLegalPages.test.ts.
- Worktree has two untracked files that are not part of this task: docs/sql/2026-12-07-demokratiearbeit-finanzieren-texte.sql and web/scripts/send-review-outreach.ts. Never stage them. Never stage anything under .planning/local/.
</repo_facts>

<copy_rules>
These apply to every new or changed string (Bauprinzipien, add-subpage voice checklist, memory rules):
- German. Use "du" as the existing pages do. Use ich, never wir/uns, for the project voice. The brand is spelled "Brief-nach-Berlin".
- No en dash (U+2013) and no em dash (U+2014). Use a colon, comma or full stop.
- Banned: "nicht nur ... sondern auch", piles of three adjectives, "dient als"/"fungiert als", summary sentences such as "Zusammenfassend", and list items in the bold-label-colon format. Write list items as full sentences.
- Mix sentence lengths. Use concrete facts and no adjectives of grandeur.
- Use only the facts in repo_facts or already on the page. Invent nothing about school trips, BPA rules for 2027, or numbers from /stats.
- German quotes in JSX text use &bdquo; and &ldquo; like the surrounding code. Plain „ and “ are fine inside JS string constants (faqs, DESCRIPTION).
- No visual change: reuse the exact heading and list classes already in each file. No /frontend-design run is needed because no layout or style changes (stated per the project's UI-skill rule).
- This is Next.js 16, but the work changes only string constants and JSX text in existing metadata exports and components. No new Next.js API, so no docs lookup is needed.
</copy_rules>
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Tracer for /abgeordneten-schreiben: Anrede snippet, Anrede section, FAQ item, campaign link, plus the guard test</name>
  <files>web/src/__tests__/seoSubpagesCopy.test.ts, web/src/app/(site)/abgeordneten-schreiben/page.tsx</files>
  <read_first>web/src/app/(site)/abgeordneten-schreiben/page.tsx, web/src/__tests__/datenloeschenPage.test.ts (next/image mock pattern), web/src/__tests__/youthLegalPages.test.ts (render pattern)</read_first>
  <behavior>
    - metadata title split at " | " gives keyword part "Brief an Abgeordnete: Anrede für MdB und MdL" (contains "Anrede" and "MdB"); keyword part at most 50 chars, full title at most 70, description at most 155 and contains "Anrede"
    - title and description contain no U+2013/U+2014
    - rendered HTML contains id="anrede", "Herrn Vorname Nachname MdB", "Sehr geehrte Damen und Herren", "MdHB", "Wie lautet die Anrede für einen MdB oder MdL?", href="/kampagne-starten", href="#anrede"
    - rendered HTML contains no U+2013/U+2014
    - At HEAD every one of these fails except the dash checks, so the suite starts RED
  </behavior>
  <action>
RED first. Create web/src/__tests__/seoSubpagesCopy.test.ts (must be .test.ts). Top of the file, in this order:
- jest.mock("@/lib/mistral", () => ({})) per project rule.
- jest.mock("next/image", ...) stub copied from datenloeschenPage.test.ts that renders a plain img with src and alt.
- jest.mock("@/components/MdbLookupCard", () => ({ MdbLookupCard: () => null })).
- jest.mock("@/components/BpaCallScript", () => ({ BpaCallScript: () => null })).
- jest.mock("@/components/MdbContactContext", ...) whose MdbContactProvider returns its children unchanged.

Then import createElement from react and renderToStaticMarkup from react-dom/server. Add three small helpers:
- render(mod), which returns renderToStaticMarkup(createElement(mod.default)).
- keywordTitle(metadata), which is String(metadata.title).split(" | ")[0].
- expectSnippetLimits(metadata), which asserts: keyword title length at most 50, full title at most 70, description at most 155, and neither title nor description matches the character class of U+2013 and U+2014.

Add a dash matcher constant built from the JS unicode escapes for U+2013 and U+2014 (backslash-u-2013, backslash-u-2014) so the test source stays readable. Add describe("/abgeordneten-schreiben") with the assertions from the behavior block. Import the page as a namespace (import * as AbgeordnetenPage) to reach both default and metadata. Run the suite and confirm it fails.

GREEN. Edit web/src/app/(site)/abgeordneten-schreiben/page.tsx:
1. TITLE becomes "Brief an Abgeordnete: Anrede für MdB und MdL" (44 chars). DESCRIPTION becomes "Anrede im Brief an MdB, MdL oder Stadtrat: „Sehr geehrte Frau Nachname“ reicht, das Kürzel gehört in die Anschrift. Dazu Aufbau und Länge." (138 chars). Leave the H1 text unchanged.
2. articleJsonLd.dateModified becomes "2026-12-08".
3. Structure list item "1. Anrede": keep the first sentence with the two salutations. Replace the sentence about the academic title with one sentence: a doctor title goes into the salutation, e.g. &bdquo;Sehr geehrte Frau Dr. [Nachname]&ldquo;. Add one short sentence with an in-page link (plain a element, href="#anrede", class "text-waldgruen hover:underline") that points to the details for MdB, MdL and Stadtrat further down. This extends the existing item and does not duplicate it.
4. New section directly after the existing H2 "Wem schreibe ich eigentlich?" block (after its last paragraph about the PLZ), before "Wie lang sollte der Brief sein?". Use the same h2 className as the neighbouring H2s and add id="anrede" plus scroll-mt-24. Heading text: "Welche Anrede gilt für MdB, MdL und Stadtrat?". Body:
   - One intro sentence: the salutation contains only the name; the abbreviation MdB or MdL belongs in the address line.
   - Then a ul with className "space-y-2 pl-5 list-disc" holding four items. Write each as a full sentence, with no bold label:
     a. Bundestag: address line &bdquo;Frau Vorname Nachname MdB&ldquo; or &bdquo;Herrn Vorname Nachname MdB&ldquo;, then Deutscher Bundestag, Platz der Republik 1, 11011 Berlin. Salutation &bdquo;Sehr geehrte Frau Nachname,&ldquo; or &bdquo;Sehr geehrter Herr Nachname,&ldquo;.
     b. Landtag: same salutation; in the address line MdL goes after the name, plus the address of the Landtag from its website. Berlin writes MdA, Hamburg MdHB, Bremen MdBB.
     c. Stadtrat or Gemeinderat: same salutation with the name. The postal address is usually in the Ratsinformationssystem or on the city's website.
     d. Rathaus or administration without a named person: &bdquo;Sehr geehrte Damen und Herren,&ldquo;.
   - One closing sentence: after the comma of the salutation, the first sentence starts lowercase.
   Keep the whole section within about 5 sentences of prose plus the list.
5. faqs: insert a new second item. q: "Wie lautet die Anrede für einen MdB oder MdL?" a: "„Sehr geehrte Frau Nachname“ oder „Sehr geehrter Herr Nachname“, mit Doktortitel „Sehr geehrte Frau Dr. Nachname“. Das Kürzel MdB oder MdL steht nur in der Anschrift hinter dem Namen, zum Beispiel „Herrn Vorname Nachname MdB, Deutscher Bundestag, Platz der Republik 1, 11011 Berlin“." The existing faqs.map builds the JSON-LD, so nothing else changes.
6. Bottom link block (div with the three p links): add a fourth p in the same style. Text: "Wenn mehrere Menschen zum selben Anliegen schreiben sollen:", then a Link to /kampagne-starten with text "Briefkampagne starten", then a full stop. Use /kampagne-starten, not /kampagne, because /kampagne only redirects to the app form.

Run the voice checklist from copy_rules against all new strings. Then run the suite (GREEN) and tsc. Commit locally with a message like "feat(seo): Anrede-Abschnitt und Snippet für /abgeordneten-schreiben". Stage only the two files. No numbers in the message.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/seoSubpagesCopy.test.ts && npx tsc --noEmit && test "$(grep -c '[–—]' 'src/app/(site)/abgeordneten-schreiben/page.tsx')" = 0</automated>
  </verify>
  <done>The suite was seen failing before the page edit and passes after it. /abgeordneten-schreiben renders the Anrede section with id="anrede", the four level items, the new FAQ item (also in the JSON-LD) and the /kampagne-starten link. The title and description meet the limits. tsc is clean. One local commit exists, nothing is pushed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: /wer-darf-mdb-schreiben: Kanzler snippet, Kanzler section with Art. 63 GG, FAQ items, /schreib-merz link, dash cleanup</name>
  <files>web/src/__tests__/seoSubpagesCopy.test.ts, web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx</files>
  <read_first>web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx</read_first>
  <behavior>
    - keyword title is "Wer darf dem Bundeskanzler oder MdB schreiben?" (contains "Bundeskanzler" and "MdB"); snippet limits hold; description contains "Bundeskanzler" and "MdB sein"
    - rendered HTML contains id="bundeskanzler", "Kann man dem Bundeskanzler einen Brief schreiben?", "Muss der Bundeskanzler MdB sein?", "Muss der Bundeskanzler Mitglied des Bundestags sein?", "Art. 63", "Kiesinger", "Willy-Brandt-Straße 1, 10557 Berlin", href="/schreib-merz", href="#bundeskanzler", href="https://www.gesetze-im-internet.de/gg/art_63.html"
    - rendered HTML contains no U+2013/U+2014 (6 at HEAD, so RED)
  </behavior>
  <action>
RED: add describe("/wer-darf-mdb-schreiben") to web/src/__tests__/seoSubpagesCopy.test.ts with the behavior assertions. Reuse the helpers from Task 1. Run it and confirm it fails.

GREEN. Edit web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx:
1. TITLE becomes "Wer darf dem Bundeskanzler oder MdB schreiben?" (46 chars). DESCRIPTION becomes "Ja, du darfst dem Bundeskanzler und jedem MdB schreiben, ohne Mindestalter und ohne deutschen Pass. Und muss der Kanzler selbst MdB sein? Nein." (143 chars). The H1 "Wer darf einem MdB schreiben?" stays.
2. articleJsonLd.dateModified becomes "2026-12-08" (literal string, PUBLISHED stays 2026-05-26).
3. New section directly after the closing div of the four "Das darfst du ..." cards, before the H2 "Wen darfst du anschreiben?". Use the existing h2 className plus id="bundeskanzler" and scroll-mt-24. H2 text: "Kann man dem Bundeskanzler einen Brief schreiben?". The paragraph says:
   - Yes, Art. 17 GG applies here too.
   - Letters go to the Bürgerreferat im Bundeskanzleramt, Willy-Brandt-Straße 1, 10557 Berlin.
   - They are read, forwarded to the responsible department and usually answered.
   - The last sentence offers a draft with a Link to /schreib-merz (text "Schreib Merz", class "text-waldgruen hover:underline").
   Then an h3 (className "font-body text-xl font-bold text-waldgruen-dark pt-2") with text "Muss der Bundeskanzler MdB sein?". Its paragraph says:
   - No. Art. 63 GG lets the Bundestag elect the chancellor on the Bundespräsident's proposal, and it does not require Bundestag membership.
   - Kurt Georg Kiesinger was chancellor from 1966 to 1969 without a Bundestag seat; so far he is the only one.
   Total about 5 to 7 sentences across both paragraphs.
4. Extend instead of duplicating. The card "Du willst direkt dem Bundeskanzler schreiben" keeps its label. Shorten its body to one sentence: "Erlaubt." plus a pointer to the section, with a plain a element href="#bundeskanzler", class "text-waldgruen hover:underline". The address now lives in the new section and in the FAQ.
5. faqs: rename the existing question "Darf ich den Bundeskanzler persönlich anschreiben?" to "Kann man dem Bundeskanzler einen Brief schreiben?" and keep its answer. Insert after it a new item. q: "Muss der Bundeskanzler Mitglied des Bundestags sein?" a: "Nein. Nach Art. 63 GG wählt der Bundestag den Bundeskanzler auf Vorschlag des Bundespräsidenten. Eine Mitgliedschaft im Bundestag schreibt das Grundgesetz nicht vor. Kurt Georg Kiesinger war von 1966 bis 1969 Kanzler, ohne dem Bundestag anzugehören."
6. Quellen list: add one li in the same pattern as the Art. 17 entry. Link https://www.gesetze-im-internet.de/gg/art_63.html, label "Art. 63 Grundgesetz: Wahl des Bundeskanzlers", suffix "(gesetze-im-internet.de)". Place it directly after the Art. 17 entry.
7. Dash cleanup in this file (six spots, link texts and source labels). Replace each en dash with a colon so the text reads like "Kommune, Land, Bund, EU: wer ist wofür zuständig?", "Brief an Abgeordnete schreiben: So geht&apos;s", "Art. 17 Grundgesetz: Wortlaut", "Freies Mandat, Art. 38 GG: Glossar". The file must end with zero en/em dash characters.

Voice checklist on all new strings. Then suite GREEN and tsc. Commit locally, staging only the two files, with a message like "feat(seo): Kanzler-Fragen auf /wer-darf-mdb-schreiben beantworten".
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/seoSubpagesCopy.test.ts && npx tsc --noEmit && test "$(grep -c '[–—]' 'src/app/(site)/wer-darf-mdb-schreiben/page.tsx')" = 0</automated>
  </verify>
  <done>/wer-darf-mdb-schreiben answers both chancellor questions in the snippet, in the section id="bundeskanzler" and in the FAQ JSON-LD. It links /schreib-merz and cites Art. 63 GG. The file has zero en/em dashes (6 before). The suite and tsc pass. One local commit, nothing pushed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: /bundestag-besuch-kostenlos BPA-Fahrt Berlin wording plus teacher links, /lohnt-sich-brief-an-politiker /stats link, full checks</name>
  <files>web/src/__tests__/seoSubpagesCopy.test.ts, web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx, web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx</files>
  <read_first>web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx, web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx</read_first>
  <behavior>
    - /bundestag-besuch-kostenlos: keyword title "BPA-Fahrt nach Berlin: kostenlos in den Bundestag" (contains "BPA-Fahrt" and "Berlin" in the keyword part); snippet limits hold; description contains "BPA-Fahrt"; rendered HTML contains "Berlinfahrt", href="/unterricht", href="/schule"; no U+2013/U+2014
    - /lohnt-sich-brief-an-politiker: rendered HTML contains href="/stats"; no U+2013/U+2014 (its metadata is out of scope, no snippet-limit assertion)
  </behavior>
  <action>
RED: add describe("/bundestag-besuch-kostenlos") and describe("/lohnt-sich-brief-an-politiker") to web/src/__tests__/seoSubpagesCopy.test.ts with the behavior assertions. Run them and confirm they fail.

GREEN, web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx:
1. TITLE becomes "BPA-Fahrt nach Berlin: kostenlos in den Bundestag" (49 chars; the brand suffix may get cut in search results, the keywords stay visible). DESCRIPTION becomes "BPA-Fahrt nach Berlin: Dein MdB kann dich einladen, das Bundespresseamt zahlt Fahrt und Hotel. So fragst du an, und so geht es auch ohne MdB." (141 chars). The H1 stays.
2. FAQ "Was bedeutet BPA-Fahrt?": keep the answer. After the sentence about the Informationsfahrten nach Berlin, add one sentence saying many offices call them BPA-Fahrt or Berlinfahrt.
3. Teacher note. In the bottom info div (the one with "Stand: Oktober 2026"), add a new p between the Stand paragraph and the "Mehr dazu" paragraph, in the same style:
   - One or two sentences addressed to teachers (Lehrkraft).
   - Content: your class can write to its members of parliament itself, before or after a visit.
   - A Link to /unterricht ("Material für den Unterricht") and a Link to /schule ("Version für Schüler:innen"). Use the class "text-waldgruen hover:underline".
   Do NOT add claims about school-class trips, subsidies or BPA rules beyond what the page already says.
4. articleJsonLd.dateModified becomes "2026-12-08". The visible "Stand: Oktober 2026" stays, because the fact basis did not change.

GREEN, web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx:
5. Section "Was es dir selbst bringt": after its existing paragraph, add one short p. It says the anonymous figures show how writers experience their letter afterwards, with a Link to /stats and the link text "Brief-nach-Berlin in Zahlen". Use the class "text-waldgruen-dark underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen". Quote no numbers, because /stats is live. TITLE and DESCRIPTION stay unchanged (out of scope).
6. articleJsonLd.dateModified becomes "2026-12-08" (literal, PUBLISHED stays).

Voice checklist on all new strings. Then run the suite, the FULL Jest suite and tsc. Commit locally, staging only the three files, with a message like "feat(seo): BPA-Fahrt-Begriffe und Querverweise auf Besuch- und Lohnt-sich-Seite". Do not push.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/seoSubpagesCopy.test.ts && npx jest && npx tsc --noEmit && test "$(grep -c '[–—]' 'src/app/(site)/bundestag-besuch-kostenlos/page.tsx' 'src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx' | awk -F: '{s+=$2} END {print s}')" = 0</automated>
  </verify>
  <done>The BPA page has keyword-first "BPA-Fahrt nach Berlin" metadata, "Berlinfahrt" in the FAQ JSON-LD, and links to /unterricht and /schule. The lohnt-sich page links /stats in "Was es dir selbst bringt". The new suite has 4 describes, all green. The full Jest suite and tsc are green. Three local commits in total, nothing pushed, the untracked files are untouched.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| repo -> public GitHub | The repo is open source. Everything committed (code, PLAN, SUMMARY, commit messages) is public forever. |
| page copy -> readers and search engines | Legal and political facts on the pages are read as guidance by citizens and cited by AI search. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-jks-01 | Information disclosure | commits, 261208-jks-SUMMARY.md | medium | mitigate | No Search Console numbers (clicks, impressions, CTR, positions) in any committed file or commit message. Each task stages only its named files, never .planning/local/ and never the two unrelated untracked files. |
| T-jks-02 | Tampering (information integrity) | new legal and political facts in copy | medium | mitigate | Only the facts listed in repo_facts may appear (Art. 63 GG, Kiesinger checked against de.wikipedia, addresses already in the repo, Stadtstaaten abbreviations, DIN 5008). Art. 63 links to its primary source. Nothing about school trips, 2027 BPA rules or live /stats numbers. |
| T-jks-03 | Tampering | JSON-LD via dangerouslySetInnerHTML | low | accept | The data is static string constants written in the repo, with no user input. This is the existing pattern on all subpages. |
| T-jks-SC | Tampering | npm/pip/cargo installs | low | accept | This plan installs no packages. If a step seems to need one, stop and ask Thomas (no new SDKs without asking). |
</threat_model>

<verification>
Run from the repo root:
- cd web && npx jest src/__tests__/seoSubpagesCopy.test.ts (4 describes, green)
- cd web && npx jest (full suite green, baseline 214 suites)
- cd web && npx tsc --noEmit (clean)
- grep -c on the four page files for U+2013/U+2014 gives 0 each
- git status: only the five files changed or added by this plan are committed. The docs/sql file and web/scripts/send-review-outreach.ts are still untracked. Nothing under .planning/local/ is staged. No push.
- Manual read of each new paragraph against the copy_rules voice checklist (ich not wir, no dashes, no triads, no invented facts)
</verification>

<success_criteria>
- Three pages have new keyword-first titles: keyword part at most 50 chars, full title at most 70, descriptions at most 155. Each title answers the search intent behind it (Anrede MdB/MdL, Bundeskanzler schreiben and MdB-Pflicht, BPA-Fahrt Berlin).
- Each of these pages gets at most one short new section and FAQ items flowing into the existing FAQPage JSON-LD. Plus the cross-links /kampagne-starten, /schreib-merz, /unterricht and /schule, and /stats.
- No new pages, no H1 change, no layout change, no sitemap change. Copy follows the project voice rules.
- Tests and typecheck green. Local commits only.
</success_criteria>

<output>
Create `.planning/quick/261208-jks-seo-feinschliff-4-unterseiten-nach-searc/261208-jks-SUMMARY.md` when done. List the old and new title and description per page, the new anchors and links, and the test results. Include no Search Console numbers. Note for Thomas: check the effect in Search Console in about 4 weeks (CTR on the three pages). Note also that lohnt-sich still has an 86-char title and a long description, which were out of scope for this run.
</output>
