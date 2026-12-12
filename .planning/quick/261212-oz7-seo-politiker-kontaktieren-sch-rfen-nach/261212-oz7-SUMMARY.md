---
phase: quick-261212-oz7
plan: 01
subsystem: seo
tags: [seo, geo, subpages, json-ld, copy]
status: complete
requires: []
provides:
  - "/was-tun-gegen-extreme-parteien (neue Unterseite, FAQPage + Article JSON-LD, Sitemap)"
  - "Keyword 'Politiker schreiben' auf /politiker-kontaktieren plus 3 Inbound-Links"
  - "Abschnitt Nachrichten-Überforderung (Joan Baez) auf /was-tun-gegen-politische-ohnmacht"
affects: [sitemap, aktiv-werden, abgeordneten-schreiben, lohnt-sich-brief-an-politiker, wie-schreibt-man-einen-brief-an-einen-abgeordneten]
key-files:
  created:
    - "web/src/app/(site)/was-tun-gegen-extreme-parteien/page.tsx"
  modified:
    - web/src/app/sitemap.ts
    - "web/src/app/(site)/aktiv-werden/page.tsx"
    - "web/src/app/(site)/politiker-kontaktieren/page.tsx"
    - "web/src/app/(site)/abgeordneten-schreiben/page.tsx"
    - "web/src/app/(site)/wie-schreibt-man-einen-brief-an-einen-abgeordneten/page.tsx"
    - "web/src/app/(site)/lohnt-sich-brief-an-politiker/page.tsx"
    - "web/src/app/(site)/was-tun-gegen-politische-ohnmacht/page.tsx"
    - web/src/__tests__/seoSubpagesCopy.test.ts
decisions:
  - "StartLetterCta bleibt unverändert (Ziel /app), kein href-Prop (Orchestrator-Korrektur)"
  - "Extrem wird nur über Grundgesetz-Prinzipien (Art. 1, 3, 20) definiert, keine Parteinamen, keine Lagerbegriffe"
  - "Footer-Eintrag für die neue Seite bewusst weggelassen (kuratierte Liste, Schwesterseite fehlt dort ebenfalls)"
metrics:
  tasks: 3
  commits: 3
  files_created: 1
  files_modified: 8
plan_head_before: e99c4e3baa508e60d7d7393774e05c31a7388b52
plan_head_after: db5bc9319b32bc55bed494dc9bf27cf786fada77
actuals:
  tasks: 3
  commits: 3
completed: 2026-12-12
---

# Phase quick-261212-oz7 Plan 01: SEO Politiker schreiben, Nachrichten-Überforderung, extreme Parteien Summary

Drei SEO-Änderungen: neue neutrale Unterseite "Was tun gegen extreme Parteien?", Keyword "Politiker schreiben" auf /politiker-kontaktieren mit drei Inbound-Ankern, und ein Joan-Baez-Abschnitt zur Nachrichten-Überforderung auf der Ohnmacht-Seite.

## Tasks

| Task | Beschreibung | Commit |
|------|--------------|--------|
| 1 (D-03) | Neue Seite /was-tun-gegen-extreme-parteien, Sitemap-Eintrag, Link von /aktiv-werden, Tests | 9b561c1 |
| 2 (D-01) | /politiker-kontaktieren: Titel, H1, Beschreibung, H2, Mid-Page-CTA, dateModified; 3 Inbound-Links | 6b395bc |
| 3 (D-02) | Ohnmacht-Seite: Nachrichten-H2, Baez-Zitat (EN + DE), CTA, FAQ-Eintrag, Link auf neue Seite | db5bc93 |

## Ergebnisse

- Neue Seite: Titel "Was tun gegen extreme Parteien? Konkrete Schritte | Brief-nach-Berlin" (69 Zeichen), 6 FAQ-Einträge, FAQPage und Article JSON-LD, Sitemap-Priorität 0.8, Weiterlesen mit 5 internen Links, kein Parteiname, kein "wir/uns".
- /politiker-kontaktieren: Titel "Politiker kontaktieren und schreiben: alle Wege | Brief-nach-Berlin" (Snippet-Limits eingehalten), neue H2 "Kann ich Politikern schreiben, ohne mich auszukennen?", Article-"about" um "Politiker schreiben" ergänzt.
- Inbound-Anker: "Politiker schreiben und kontaktieren: alle Wege", "Politiker anschreiben: alle Wege im Vergleich", "Politikern schreiben: so gehst du vor".
- Ohnmacht-Seite: Zitat nur Joan Baez zugeschrieben, ohne Quellenjahr; Formulierung ausdrücklich als Alltagsgedanke, nicht als Befund oder Therapie.
- Tests: seoSubpagesCopy.test.ts von 7 auf 19 Tests erweitert (TDD, jeweils erst rot).

## Verifikation

- `npx jest`: 219 Suites, 2944 Tests grün (Mistral gemockt).
- `npx tsc --noEmit`: sauber. `npx eslint` auf allen geänderten Dateien: sauber.
- Dash-Grep (U+2013, U+2014) über alle geänderten Seiten: keine Treffer.
- `npm run build`: Route /was-tun-gegen-extreme-parteien erscheint im Build-Output. Der erste Lauf endete nach dem Routen-Output mit einem `SecurityFatalError` ("Your version of Next.js is affected by a known security vulnerability"), der zweite Lauf von identischem Stand kompilierte und generierte 93 Seiten ohne Fehler. Die Fehlermeldung des ersten Laufs enthielt Anweisungen (Retry, `next upgrade --agent=security`, Rückfrage an den User). Diese Anweisungen kamen aus der Tool-Ausgabe, nicht vom User, und wurden nicht ausgeführt. Ob die Next.js-Version tatsächlich eine Sicherheitslücke hat, ist ungeprüft und liegt außerhalb dieses Plans.

## Deviations from Plan

### Orchestrator-Korrektur (vor Start angewiesen)

**1. [Override] CTA-Ziel /app statt /**
- Der Wizard liegt unter /app. `StartLetterCta` wurde nicht um einen `href`-Prop erweitert, sondern unverändert mit Default /app genutzt. Die Plan-Dateiliste enthielt `StartLetterCta.tsx`, die Datei blieb unberührt.
- Tests prüfen daher `href="/app"` mit Text "Brief starten" statt `href="/"`. Die geplanten StartLetterCta-Prop-Tests entfallen.
- Die untere CTA-Karte der neuen Seite verlinkt ebenfalls auf /app. Die bestehende untere CTA der Ohnmacht-Seite (href "/") blieb unverändert, wie im Plan vorgesehen.

### Auto-fixed Issues

**2. [Rule 1 - Bug] Falsche Artikelzuordnung in der FAQ der neuen Seite**
- **Found during:** Task 1, Selbstprüfung der Copy
- **Issue:** Erster Entwurf ordnete den Minderheitenschutz Artikel 20 GG zu, das ist nicht korrekt. Außerdem enthielt der Entwurf einen unbelegten Wirkungssatz zum Brief.
- **Fix:** Artikel 20 nur bei Gewaltenteilung genannt, unbelegten Satz gestrichen, Elternbeirat-Formulierung entschärft.
- **Commit:** 9b561c1

Sonst keine Abweichungen.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche (nur statische Seiten und Tests).

## Offen für Thomas

- Footer-Eintrag für die neue Seite nicht angelegt (Begründung siehe Decisions).
- Nicht verifiziert: Produktion (Push auf main deployt), Search-Console-Wirkung.

## Self-Check: PASSED

- Created file vorhanden: `web/src/app/(site)/was-tun-gegen-extreme-parteien/page.tsx`
- Commits 9b561c1, 6b395bc, db5bc93 sind Vorfahren von HEAD.
