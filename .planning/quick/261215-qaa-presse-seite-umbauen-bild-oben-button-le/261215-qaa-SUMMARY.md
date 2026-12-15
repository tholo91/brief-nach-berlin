---
quick_id: 261215-qaa
status: complete
---
# Presse-Seite umbauen

- Kopf: Zeitungsbild unter H1, Kontaktzeile, Button-Leiste (Presseanfrage, Pressemappe PDF, Interview, Daten als Textlinks).
- Reihenfolge: Ricci → Medienleiste (6 sichtbar, Rest in details) → Live-Zahlen → Person → Themen → Daten → FAQ → Abschluss.
- Entfernt: Kontaktbox, doppelte Zahlenleiste, Pressemappe-Abschnitt, Über-Abschnitt, Ausprobieren-Box, Weiterlesen-Liste.
- PressContactButton hat jetzt `variant` (primary/secondary/link).
- Check: tsc, eslint, 40 Presse-Tests grün; lokal Desktop + Mobil geprüft; Seitenhöhe 7157 → 5180 px bei 1024 px Breite.
- Nicht committet, nicht live.

## Runde 2 und 3 (Feedback Thomas)
- Kopf nur Presseanfrage + Pressemappe (Download-Icon), Titel „Mama Ricci wird politisch“.
- Eine Schrift, drei Größen unterhalb des Kopfs; Medien grau, inline aufklappbar.
- Live-Zahlen: neues Wording, Kleingedrucktes mit Sternchen am Seitenende.
- Wer ich bin im Kästchen, mit Interview- und Gruppendaten-Link; Themen- und Daten-Abschnitt gestrichen.
