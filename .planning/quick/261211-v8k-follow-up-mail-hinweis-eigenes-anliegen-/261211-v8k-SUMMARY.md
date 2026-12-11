---
quick_id: 261211-v8k
status: complete
---

# Summary: Follow-up-Mail, Hinweis "eigenes Anliegen" bei Kampagnenbriefen

- 3-Tage-Mail nach einem Kampagnenbrief zeigt als ersten Punkt unter den Tipps: "✍️ Was beschäftigt dich noch? Aus deinem eigenen Anliegen wird in 3 Minuten ein Brief. Eigenen Brief schreiben" (de/en/tr).
- Link: Startseite `/?utm_source=followup&utm_medium=email&utm_campaign=eigenes-anliegen#anliegen`, in Vercel Analytics über utm_campaign zählbar.
- `fromCampaign` fließt von generate-letter (laufende Kampagne) über sendFollowupEmail nach buildFollowupHtml. Ohne Kampagne und in der Brief-Mail unverändert.
- Vorschau lokal: `/api/email-preview?type=followup&campaign=1&mdb=1`.
- Tests: `src/__tests__/followupOwnLetterHint.test.ts` (3), Follow-up-Suiten grün, tsc ohne Fehler.
- Wirkt erst für Briefe nach dem Deploy (Follow-up wird beim Briefversand terminiert).
- Offen aus dem Todo: Hinweis auf Kampagnenseite/Briefentwurf als zweiter Schritt.
