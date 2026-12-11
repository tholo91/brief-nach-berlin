// Persönliche Rückfrage an Bewertende mit 1-3 Sternen, per Brevo, schlichte
// Textmail ohne Layout. Empfängerliste liegt gitignored in .planning/local/.
//
// Run:
//   cd web && npx tsx scripts/send-review-outreach.ts <list.json> [flags]
//
// Flags (ohne Flag: nur --preview, es wird nichts gesendet):
//   --preview[=N]  Schreibt N Beispiel-Mails (Default 2) als HTML nach .planning/local/
//   --dry-run      Schickt genau eine Test-Mail an Brief-nach-Berlin@posteo.de
//   --send         Echter Versand an alle in der Liste, mit Confirm-Prompt
//
// Liste: [{ "email": "...", "name": "Vorname|''", "note": "optionaler Satz|''" }]
// `note` nur setzen, wenn die Bewertung etwas Konkretes sagt. Den Empfänger
// des Briefs nie nennen (Datenschutz: offiziell speichern wir keinen Inhalt).

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { BRIEF_FEEDBACK_URL, APP_URL } from "../src/lib/config";

loadEnvLocal();

const TEST_RECIPIENT = "Brief-nach-Berlin@posteo.de";
const SUBJECT = "Dein Feedback zu Brief-nach-Berlin";
const THROTTLE_MS = 300;
const MAX_RECIPIENTS = 100;
const SUPPORT_URL = "https://www.we-aid.org/de/project-details/176/";

interface Entry {
  email: string;
  name?: string;
  note?: string;
}

export function buildReviewOutreach(e: Entry): { html: string; text: string } {
  const greeting = e.name ? `Moin ${e.name},` : "Moin,";
  const note = e.note ? `${e.note} ` : "";
  const p1 =
    `danke für dein Feedback zu deinem Brief. ${note}Was genau hat nicht gepasst? ` +
    `Auch ein Satz reicht, ich versuche, mein Tool so effektiv + schnell wie möglich zu machen. ` +
    `Falls es für dich einfacher ist, schick mir`;
  const p2 =
    "Ich hoffe, du hast deinen Brief trotzdem geschrieben und abgeschickt, das wäre bärenstark 🙏";
  const p3 = "Danke dir für dein Engagement und allerbeste Grüße aus Bremen";
  const links: Array<[string, string]> = [
    ["Brief-nach-Berlin", APP_URL],
    ["Projekt unterstützen", SUPPORT_URL],
    ["Briefkampagne für NGOs", `${APP_URL}/ngo-briefkampagne`],
  ];
  const html =
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222">` +
    `<p>${greeting}</p>` +
    `<p>${p1} <a href="${BRIEF_FEEDBACK_URL}">hier eine schnelle Sprachnachricht</a>.</p>` +
    `<p>${p2}</p><p>${p3}</p><p>Thomas<br>` +
    links.map(([t, u]) => `<a href="${u}">${t}</a>`).join(" · ") +
    `</p></div>`;
  const text =
    `${greeting}\n\n${p1} hier eine schnelle Sprachnachricht: ${BRIEF_FEEDBACK_URL}\n\n${p2}\n\n${p3}\n\nThomas\n` +
    links.map(([t, u]) => `${t}: ${u}`).join("\n");
  return { html, text };
}

async function send(to: string, html: string, text: string, apiKey: string) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Thomas von Brief-nach-Berlin", email: process.env.BREVO_SENDER_EMAIL || "brief@brief-nach-berlin.de" },
      to: [{ email: to }],
      replyTo: { email: TEST_RECIPIENT },
      subject: SUBJECT,
      htmlContent: html,
      textContent: text,
      tags: ["review-outreach-2026-12"],
    }),
  });
  return res.ok ? null : `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`;
}

async function main() {
  const argv = process.argv.slice(2);
  const listPath = argv.find((a) => !a.startsWith("--"));
  if (!listPath || !existsSync(listPath)) fail("Usage: send-review-outreach.ts <list.json> [--preview[=N]|--dry-run|--send]");
  const entries = (JSON.parse(readFileSync(listPath, "utf8")) as Entry[]).filter((e) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)
  );
  if (entries.length > MAX_RECIPIENTS) fail(`Mehr als ${MAX_RECIPIENTS} Empfänger.`);
  const dry = argv.includes("--dry-run");
  const real = argv.includes("--send");

  if (!dry && !real) {
    const n = Number(argv.find((a) => a.startsWith("--preview="))?.split("=")[1] ?? 2);
    const pick = [...entries.filter((e) => e.note).slice(0, Math.ceil(n / 2)), ...entries.filter((e) => !e.note)].slice(0, n);
    pick.forEach((e, i) => {
      const file = resolve(__dirname, "..", "..", ".planning", "local", `review-outreach-preview-${i + 1}.html`);
      writeFileSync(file, `<!doctype html><meta charset="utf-8"><title>Vorschau ${i + 1}</title><div style="max-width:620px;margin:24px auto">${buildReviewOutreach(e).html}</div>`);
      console.log(file);
    });
    return;
  }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) fail("BREVO_API_KEY fehlt in web/.env.local");
  const targets = dry ? [{ ...entries[0], email: TEST_RECIPIENT }] : entries;
  const rl = createInterface({ input, output });
  const ans = (await rl.question(`${dry ? "Test-Mail" : "ECHTER Versand"} an ${targets.length} Adresse(n)? [y/N] `)).trim().toLowerCase();
  rl.close();
  if (ans !== "y") return console.log("Abgebrochen.");
  let ok = 0;
  for (const e of targets) {
    const { html, text } = buildReviewOutreach(e);
    const err = await send(e.email, html, text, apiKey);
    console.log(err ? `✗ ${e.email}: ${err}` : `✓ ${e.email}`);
    if (!err) ok++;
    await new Promise((r) => setTimeout(r, THROTTLE_MS));
  }
  console.log(`Erfolg: ${ok}/${targets.length}`);
}

function fail(msg: string): never {
  console.error("FEHLER: " + msg);
  process.exit(1);
}

function loadEnvLocal() {
  const p = resolve(__dirname, "..", ".env.local");
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const t = line.trim();
    const eq = t.indexOf("=");
    if (!t || t.startsWith("#") || eq < 1) continue;
    let v = t.slice(eq + 1).trim();
    if (/^(".*"|'.*')$/.test(v)) v = v.slice(1, -1);
    const k = t.slice(0, eq).trim();
    if (process.env[k] === undefined) process.env[k] = v;
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
