---
phase: quick-261212-k3a
plan: 01
subsystem: letter-variant
status: complete
key-files:
  modified:
    - web/src/lib/generation/generateLetterVariant.ts
    - web/src/app/(site)/brief/anpassen/VariantForm.tsx
    - web/src/__tests__/generateLetterVariantPrompt.test.ts
---

# Summary

- `resolveTargetWindow` bündelt die Längenlogik für Prompt und Generierung. "kürzer/kürzen/knapper/zu lang" ohne gewählte Länge ergibt 60 bis 80 Prozent der Wortzahl.
- `preserveOriginalSalutation` ersetzt eine veränderte Anrede, statt eine zweite davorzusetzen, und findet die Anrede auch nach Ort/Datum.
- Formular sendet `letterLength` nur bei aktiver Auswahl; die Anzeige der Voreinstellung bleibt.
- Tests: 4 neue Regressionstests, volle Suite grün (2932). Live nicht geprüft.
