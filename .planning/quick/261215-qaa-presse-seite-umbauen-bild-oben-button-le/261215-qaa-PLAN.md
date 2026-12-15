---
quick_id: 261215-qaa
mode: quick
---
# Presse-Seite umbauen

Entscheidungen aus Grilling-Runde mit Thomas (15.12.2026), Leser: Journalist:innen.

## Task 1: PressContactButton um Variante erweitern
- files: web/src/components/PressContactButton.tsx
- action: optionale Prop `variant` ("primary" Standard, "secondary" Rahmen, "link" Textlink). Bestehende Aufrufe unverändert.
- done: Stats-Seiten unverändert, neue Varianten nutzbar.

## Task 2: /presse neu ordnen und kürzen
- files: web/src/app/(site)/presse/page.tsx
- action: Kopf = Label, H1, Zeitungsbild breit, kurzer Intro, Kontaktzeile, Button-Leiste (Presseanfrage primär + Pressemappe PDF; Interview + Daten sekundär). Reihenfolge: Ricci-Geschichte → Medienleiste (6 Namen sichtbar, Rest per details) → Live-Zahlen → Wer ich bin → Themen → Daten → FAQ → Abschluss (Brief schreiben + /warum, /handschriftliche-briefe-wirkung, /ngo-briefkampagne). Entfernen: Kontaktbox, zweite Zahlenleiste, Pressemappe-Abschnitt, Über-Abschnitt (FAQ deckt ihn ab), Ausprobieren-Box, Weiterlesen-Liste.
- verify: cd web && npx tsc --noEmit && npx jest presse; Screenshot lokal Desktop + Mobil.
