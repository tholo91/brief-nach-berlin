# HTTP 429 beim Brief erstellen: Diagnose und Umgang

Stand: 2026-12-10. Gilt für `/api/generate-letter` und die Fehler-Mail „[BnB Fehler] HTTP 429".

## Zwei Quellen, ein Statuscode

| | Eigenes Limit | Mistral |
|---|---|---|
| Wo | `web/src/lib/rateLimit.ts`, Route `generate-letter` | Mistral-API, Retry in `web/src/lib/mistral.ts` |
| Antwort an Client | 429 | 502 (Brief-Route wandelt Mistral-429 um) |
| Fehler-Mail, Zeile „Ursache (429)" | `eigenes Limit: IP / E-Mail / Klassenlink` | `Mistral` |
| `detail` in der Mail | `name: RateLimit`, `cause` | `name: MistralStageError`, `stage`, `upstream` |
| Wartezeit (s) | unter 1 s (0,1 typisch) | 6 s und mehr (Retry läuft vorher) |
| Error-ID | fehlt (`-`) | gesetzt |

Merkregel: **Wartezeit ca. 0,1 s, keine Error-ID, keine `stage`** = eigenes Limit. Mails vor dem 10.12.2026 haben keine Zeile „Ursache", dort gilt diese Merkregel.

## Eigene Limits (in-memory, je Vercel-Instanz)

- Brief pro E-Mail: 3 in 24 h
- Brief pro IP: 10 pro Stunde. Die Routing-Vorprüfung nutzt denselben Bucket, ein Brief zählt bis zu zweimal.
- Klassenlink: 80 pro Stunde und Klasse
- Mobilfunk teilt IPs (CGNAT). Fremde Nutzer:innen können das IP-Limit füllen. Eine Person wird dann blockiert, obwohl sie nur einen Brief schreibt.
- Buckets leben je Instanz und gehen beim Deploy verloren. Gleiche Person kann deshalb mal durchkommen, mal nicht.

## Diagnose in 3 Schritten

1. **Mail lesen:** Zeile „Ursache (429)", Wartezeit, Error-ID.
2. **Vercel-Log (Production) durchsuchen:** `[generate-letter] 429 own limit` zeigt `cause=ip|email|class` und `retryAfter`. Ohne IP und E-Mail. Mistral-Fehler stehen als `[generate-letter] error [<id>]` mit `cause: 'mistral'`.
3. **Häufigkeit zählen:** viele `cause=ip` zur selben Zeit = geteilte IP oder Kampagnenspitze. `cause=email` = Person hat 3 Briefe in 24 h erreicht.

## Umgang

- **Eigenes Limit, Einzelfall:** kurze Mail an die Person. Vermutlich Sicherheitsbremse, in etwa einer Stunde erneut versuchen. Limits nicht ändern.
- **Eigenes Limit, mehrfach:** erst Log-Zahlen sammeln (mindestens 1 bis 2 Wochen). Dann entscheiden: Doppelzählung entfernen, IP-Limit anheben oder Zähler auf Supabase umstellen (nur nach Rückfrage, Free-Tarif).
- **Mistral:** Large 3 hat 15 Anfragen pro Minute für die ganze Organisation. Befund, Optionen und Kosten: `.planning/research/2026-10-19-mistral-rate-limit.md` (lokal). Keine Tests gegen `generateLetter` während Kampagnen.
- Nutzerdaten (E-Mail, PLZ) aus Fehler-Mails nicht in dieses Repo schreiben.

## Nächster Check

- Ab 2026-12-24 Vercel-Logs nach `429 own limit` auswerten (Anteil ip, email, class). Erst dann über Limits entscheiden.
