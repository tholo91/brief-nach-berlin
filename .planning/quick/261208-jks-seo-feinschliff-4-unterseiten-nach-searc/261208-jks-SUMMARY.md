---
phase: quick-261208-jks
plan: 01
subsystem: seo
tags: [seo, metadata, faq-jsonld, copy, subpages]
requires: []
provides:
  - Keyword-first titles and descriptions on three subpages
  - Anrede section (#anrede) on /abgeordneten-schreiben
  - Kanzler section (#bundeskanzler) on /wer-darf-mdb-schreiben
  - Guard test seoSubpagesCopy.test.ts
affects: [/abgeordneten-schreiben, /wer-darf-mdb-schreiben, /bundestag-besuch-kostenlos, /lohnt-sich-brief-an-politiker]
tech-stack:
  added: []
  patterns: [renderToStaticMarkup page tests with stubbed next/image and client components]
key-files:
  created:
    - web/src/__tests__/seoSubpagesCopy.test.ts
  modified:
    - web/src/app/(site)/abgeordneten-schreiben/page.tsx
    - web/src/app/(site)/wer-darf-mdb-schreiben/page.tsx
    - web/src/app/(site)/bundestag-besuch-kostenlos/page.tsx
    - web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx
decisions:
  - "Commits made directly on main (trunk-based workflow from the user's global rules); the protected-branch guard reported main as protected, so this is flagged here."
metrics:
  completed: 2026-12-08
status: complete
commits: 3
plan_head_before: e7027e8c0ac5dec60de559c1a55b87399f87772a
plan_head_after: da6cd6421e12be7303b99b1db7dcd68caa47bad3
actuals:
  tokens: 14000
  tasks: 3
  commits: 3
---

# Phase quick-261208-jks Plan 01: SEO-Feinschliff 4 Unterseiten Summary

Keyword-first snippets, one short new section and extra FAQ items on four existing subpages, guarded by a new Jest suite (7 tests, 4 describes).

## Titles and descriptions

| Page | Old title | New title |
|------|-----------|-----------|
| /abgeordneten-schreiben | Brief an Abgeordneten schreiben: So geht's | Brief an Abgeordnete: Anrede für MdB und MdL |
| /wer-darf-mdb-schreiben | Wer darf einem MdB schreiben? Brief an Abgeordnete, Kanzler & Co. | Wer darf dem Bundeskanzler oder MdB schreiben? |
| /bundestag-besuch-kostenlos | Kostenlos in den Bundestag: BPA-Fahrt anfragen | BPA-Fahrt nach Berlin: kostenlos in den Bundestag |
| /lohnt-sich-brief-an-politiker | unchanged (out of scope) | unchanged |

New descriptions:

- /abgeordneten-schreiben: Anrede im Brief an MdB, MdL oder Stadtrat: „Sehr geehrte Frau Nachname“ reicht, das Kürzel gehört in die Anschrift. Dazu Aufbau und Länge.
- /wer-darf-mdb-schreiben: Ja, du darfst dem Bundeskanzler und jedem MdB schreiben, ohne Mindestalter und ohne deutschen Pass. Und muss der Kanzler selbst MdB sein? Nein.
- /bundestag-besuch-kostenlos: BPA-Fahrt nach Berlin: Dein MdB kann dich einladen, das Bundespresseamt zahlt Fahrt und Hotel. So fragst du an, und so geht es auch ohne MdB.

All pages append " | Brief-nach-Berlin" to the title as before. H1s, layout and sitemap are unchanged.

## New anchors, links, FAQ items

- /abgeordneten-schreiben: section `#anrede` (H2 "Welche Anrede gilt für MdB, MdL und Stadtrat?"), in-page link from list item "1. Anrede", FAQ "Wie lautet die Anrede für einen MdB oder MdL?", link to /kampagne-starten, dateModified 2026-12-08.
- /wer-darf-mdb-schreiben: section `#bundeskanzler` (H2 plus H3 "Muss der Bundeskanzler MdB sein?"), link to /schreib-merz, card links to the section, FAQ renamed to "Kann man dem Bundeskanzler einen Brief schreiben?" plus new FAQ "Muss der Bundeskanzler Mitglied des Bundestags sein?", source Art. 63 GG, six en dashes replaced by colons, dateModified 2026-12-08.
- /bundestag-besuch-kostenlos: "Berlinfahrt" in the FAQ answer "Was bedeutet BPA-Fahrt?", teacher note linking /unterricht and /schule, dateModified 2026-12-08 (visible "Stand: Oktober 2026" kept).
- /lohnt-sich-brief-an-politiker: link to /stats ("Brief-nach-Berlin in Zahlen") in "Was es dir selbst bringt", no numbers, dateModified 2026-12-08.

## Verification

- New suite: 7 tests green (seen RED before each page edit).
- Full Jest: 215 suites, 2886 tests green.
- `tsc --noEmit`: clean.
- En/em dash count in the four page files: 0 each.
- Nothing pushed. The two unrelated untracked files and everything under .planning/local/ stay unstaged.

## Deviations from Plan

None in scope. Process note: the pre-commit guard reported `main` as protected. Commits went to main on purpose (the user's global trunk-based rule, and the orchestrator's instruction), no push, no config change.

## Notes for Thomas

- Check the effect in Search Console in about 4 weeks (CTR on the three pages).
- /lohnt-sich-brief-an-politiker still has an 86-char title and a long description. Both were out of scope for this run.
- /wer-darf-mdb-schreiben still contains an old generic "wir" in the Europaabgeordnete list item ("was wir für nationale Politik halten"). It is not project voice and was left untouched.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

- Commits 9141b85, 2541def, da6cd64 exist on main.
- All five touched files exist.
