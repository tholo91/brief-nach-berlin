---
quick_id: 261217-q0r
status: complete
---
# Pressemappe PDF und Presseseite

- PDF 2 Seiten: Kopfbild, Headline "Über 10.000 Briefe seit Mai 2026", Faktenbox, Ricci, Kurztext; S.2 Zahlen, Themen, Medien, Kontakt, Methodik. Fester Footer mit Kontaktleiste, Seitenzahl, Airmail.
- Zeilenabstand-Bug behoben (lineHeight ohne explizite fontSize lief doppelt).
- /presse: dynamische H1, "Fakten auf einen Blick", "Kurztext zum Übernehmen" mit Kopieren-Button. Texte zentral in content.ts.
- Verify: jest presse (28 grün), tsc ok, lokale Route liefert 2 Seiten, Browser-Screens Desktop und Mobil.
