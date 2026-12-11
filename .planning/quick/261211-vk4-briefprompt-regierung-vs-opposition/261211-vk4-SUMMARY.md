---
quick_id: 261211-vk4
status: complete
commit: a5676f5
---

# Summary: Briefprompt Regierungsfraktion vs. Opposition

- Neue feste Koalitionsliste in `web/src/lib/lookup/bundestagRolle.ts` (CDU/CSU, SPD). Nach Wahl/Koalitionswechsel anpassen.
- Bund-MdBs bekommen `rolle` im `<empfaenger>`-JSON; Block "ROLLE IM BUNDESTAG" nur im normalen Bund-Pfad (nicht Land, Kommune, Kanzler, Kampagnen-Festempfänger, MdB-später). Fraktionslos: keine Rolle.
- Tests: neue Suite bundestagRolle.test.ts, Snapshot Adult-Regression bewusst aktualisiert. Volle Jest-Suite grün (2903).
- Nicht geprüft: echte Briefe mit Mistral (bewusst kein Live-Aufruf), Produktion.
