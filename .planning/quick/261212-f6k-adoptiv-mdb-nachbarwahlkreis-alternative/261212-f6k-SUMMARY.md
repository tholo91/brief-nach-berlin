---
phase: quick-261212-f6k
plan: 01
subsystem: wizard-recipient-selection
tags: [bundestag, adoptiv-mdb, wahlkreis, wfs, prompt]
status: complete
requires: []
provides:
  - web/data/wahlkreis-nachbarn.json (15 nearest constituencies per Wahlkreis)
  - findAdoptiveBundestag(plz) server-side selection
  - AdoptiveRecipientHint wizard component
affects: [Step3Success, resolveRecipient, generateLetter, submitWizard]
tech-stack:
  added: []
  patterns: [server-derived prompt flag, static derived geodata]
key-files:
  created:
    - web/scripts/build-wahlkreis-nachbarn.ts
    - web/data/wahlkreis-nachbarn.json
    - web/src/lib/lookup/adoptiveBundestag.ts
    - web/src/components/wizard/AdoptiveRecipientHint.tsx
    - web/src/__tests__/adoptiveBundestag.test.ts
  modified:
    - web/scripts/fetch-politician-data.ts
    - web/src/app/(site)/datenschutz/page.tsx
    - web/src/lib/lookup/resolveRecipient.ts
    - web/src/lib/actions/submitWizard.ts
    - web/src/lib/types/wizard.ts
    - web/src/lib/generation/generateLetter.ts
    - web/src/app/api/generate-letter/route.ts
    - web/src/components/wizard/Step3Success.tsx
    - web/src/lib/i18n/wizardCopy.ts
    - web/src/__tests__/step3AlternativeRecipients.test.ts
decisions:
  - "Fall-B-Satz geschlechtsneutral (Orchestrator-Vorgabe): 'Mein Wahlkreis hat derzeit kein eigenes Mandat im Bundestag, deshalb wende ich mich an Sie als Vertretung aus dem Nachbarwahlkreis.'"
  - "GML per WFS mit Node-Regex gelesen, kein neues Paket, Rohgeometrie nur im Speicher"
metrics:
  tasks: 3
  completed: 2026-12-12
commits: 0
plan_head_before: 46c3a029817fff4feab885ef6d374ea643b5ac8c
plan_head_after: 46c3a029817fff4feab885ef6d374ea643b5ac8c
actuals:
  tasks: 3
  commits: 0
---

# Phase quick-261212-f6k Plan 01: Adoptiv-MdB aus Nachbarwahlkreis Summary

Wahlkreise nur mit AfD-Vertretung (Fall A) oder ohne MdB (Fall B) bekommen im Bund-Picker bis zu 3 MdBs aus den nächstgelegenen Wahlkreisen angeboten; der Brief nennt serverseitig abgeleitet einen sachlichen Erklärsatz.

## Ergebnis

- **Daten:** `build-wahlkreis-nachbarn.ts` lädt GML vom WFS der Bundeswahlleiterin (299 Features, Plausibilitätsprüfung auf WKR_NR und Koordinaten), berechnet Flächenschwerpunkte und schreibt die 15 nächsten Nachbarn je Wahlkreis nach `web/data/wahlkreis-nachbarn.json`. Sanity: Nachbarn von 75 sind 85, 74, 82 (Berlin).
- **Auswahl:** `findAdoptiveBundestag(plz)` liefert `afd_only` oder `no_mdb` plus 3 Politiker (Distanzreihenfolge, Direktmandat zuerst, nur Nicht-AfD bei Fall A).
- **Flag:** `resolveRecipientSelection` setzt `adoption` nur, wenn kein Kampagnenkontext, die Person nicht lokal ist und ihre ID in den Vorschlägen steht. `route.ts` reicht `recipientAdoption` an `buildSystemPrompt`; ohne Flag bleibt der Prompt byte-gleich.
- **UI:** `AdoptiveRecipientHint` im Bund-Block von `Step3Success`: Fall A zugeklappt mit neutralem Toggle (inert, Chevron, Reduced-Motion), Fall B offen über der bundesweiten Suche. Copy in de/en/tr.
- **Quelle:** Namensnennung mit dl-de/by-2-0-Link in der Datenschutzseite; Hinweis zur Nachbardatei in `fetch-politician-data.ts`.

## Verifikation

- `cd web && npx jest`: 219 Suites, 2928 Tests grün, 43 Snapshots unverändert.
- `npx tsc --noEmit -p .`: fehlerfrei.
- `npx eslint` auf allen geänderten Dateien (inkl. Skript und Tests): ohne Befund.
- Keine Änderung an `package.json` / `package-lock.json`, keine Rohgeometrie im Working Tree.

## Deviations from Plan

### Orchestrator-Vorgaben (übersteuern den Plan)

**1. [Vorgabe] Geschlechtsneutraler Fall-B-Satz**
- Plan sah zwei Formen "als Abgeordneter/Abgeordnetem aus der Nachbarschaft" vor. Umgesetzt wurde stattdessen: "Mein Wahlkreis hat derzeit kein eigenes Mandat im Bundestag, deshalb wende ich mich an Sie als Vertretung aus dem Nachbarwahlkreis." Der Prompt braucht dadurch keine Anrede-Fallunterscheidung; Test prüft, dass keine alte Form vorkommt.

**2. [Vorgabe] Kein Commit**
- Alle Änderungen liegen uncommittet im Working Tree, deshalb `commits: 0`. STATE.md und ROADMAP.md wurden nicht angefasst.

### Auto-fixed

**3. [Rule 3 - Blocking] JSON-Typ-Cast**
- `neighborsJson as { neighbors: ... }` scheiterte an tsc (Tupeltyp); Cast läuft über `unknown`. Dateien: `adoptiveBundestag.ts`, Test.

**4. [Test-Anpassung]** Der Kampagnen-Test nutzt `allowedPoliticianIds`, weil ein Kampagnenaufruf ohne diese Liste bei lokalem AfD-MdB ohnehin `not_found` liefert.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche. T-f6k-01: Flag wird nur serverseitig aus PLZ + ID abgeleitet (getestet). T-f6k-02: harte Plausibilitätsprüfung im Skript. Kein Analytics, keine Logs, keine neuen Pakete.

## Nicht verifiziert

- Kein Browser-Check (Aufklapp-Animation, Fokus, Mobilbreite); nur SSR-Markup-Tests.
- Kein Mistral-Aufruf; die Wirkung des Satzes auf den echten Brieftext ist ungeprüft.
- Schwerpunkt-Distanz nur stichprobenartig geprüft (Berlin 75, Bremen 54).

## Self-Check: PASSED

Alle erstellten Dateien existieren, Suite und tsc grün.
