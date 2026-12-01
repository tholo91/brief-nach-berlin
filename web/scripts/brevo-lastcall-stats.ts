// Zustellzahlen einer Rückmelde-Runde aus Brevo (Tag "followup-3m"), nur Summen, keine Adressen.
// Aufruf: npm exec -- tsx scripts/brevo-lastcall-stats.ts 2026-11-16 [2026-11-17]
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

loadEnvLocal();

async function main() {
  const [startDate, endDate = startDate] = process.argv.slice(2);
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    fail("Aufruf: tsx scripts/brevo-lastcall-stats.ts JJJJ-MM-TT [JJJJ-MM-TT]");
  }
  const key = process.env.BREVO_API_KEY;
  if (!key) fail("BREVO_API_KEY fehlt in web/.env.local");
  const params = new URLSearchParams({ startDate, endDate, tag: "followup-3m" });
  const res = await fetch(`https://api.brevo.com/v3/smtp/statistics/aggregatedReport?${params}`, {
    headers: { "api-key": key, accept: "application/json" },
  });
  if (!res.ok) fail(`Brevo antwortet mit Status ${res.status}`);
  const report = (await res.json()) as Record<string, unknown>;
  const fields = ["requests", "delivered", "hardBounces", "softBounces", "blocked", "invalid", "uniqueOpens", "uniqueClicks", "unsubscribed"];
  console.log(`Tag followup-3m, ${startDate} bis ${endDate}`);
  for (const field of fields) if (field in report) console.log(`${field}: ${report[field]}`);
}

function fail(message: string): never { console.error(message); process.exit(1); }

function loadEnvLocal() {
  const path = resolve(__dirname, "..", ".env.local");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim(); if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("="); if (eq < 1) continue;
    const name = trimmed.slice(0, eq).trim(); let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (process.env[name] === undefined) process.env[name] = value;
  }
}

main().catch(() => fail("Abfrage fehlgeschlagen."));
