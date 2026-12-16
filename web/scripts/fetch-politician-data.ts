/**
 * fetch-politician-data.ts
 *
 * Fetches Bundestag mandates from Abgeordnetenwatch v2 and emits the cache
 * shape consumed by src/lib/lookup/plzLookup.ts.
 *
 * Scope: Bundestag only (21st Bundestag, 2025–2029). Landtag/Kommune not used
 * by v1 flow — re-enable later when wired through plzLookup.ts.
 *
 * Run:    npm run fetch:politicians
 * Output: web/data/politicians-cache.json
 * Source: https://www.abgeordnetenwatch.de/api/v2 (CC0, no auth)
 *
 * Note: neighbouring constituencies for Adoptiv-MdBs come from
 * web/data/wahlkreis-nachbarn.json (scripts/build-wahlkreis-nachbarn.ts). That
 * order is purely geometric: do NOT rebuild it after a politician refresh.
 * Eligibility (party, mandate) is decided at runtime from politicians-cache.json.
 */

import * as fs from "fs";
import * as path from "path";
import type { Politician, PoliticiansCache } from "../src/lib/types/politician";

const OUT_FILE = path.resolve(__dirname, "../data/politicians-cache.json");
const API_BASE = "https://www.abgeordnetenwatch.de/api/v2";
const REQUEST_DELAY_MS = 250;
const COMMITTEE_DELAY_MS = 600; // delay between committee requests to respect rate limit
const MAX_RETRIES = 3;

// 21st Bundestag (2025–2029) — parliament_period id. Verify via
//   /parliament-periods?parliament=5&type=legislature
// before re-running after an election.
const BUNDESTAG_PERIOD = 161;

// Bundestag postal address used on the letter envelope. Individual MdBs
// can be reached at Platz der Republik for official mail — simpler and
// more reliable than trying to parse per-mandate office_address fields.
const BUNDESTAG_ADDRESS = "Platz der Republik 1, 11011 Berlin";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, retries = MAX_RETRIES): Promise<unknown> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      // Back off more aggressively on 429 rate-limit responses
      const is429 = String(err).includes("429");
      const delay = is429 ? attempt * 2000 : attempt * 500;
      console.warn(`  Retry ${attempt}/${retries} — waiting ${delay}ms: ${String(err)}`);
      await sleep(delay);
    }
  }
}

async function fetchAllPages(endpoint: string): Promise<unknown[]> {
  // Abgeordnetenwatch v2: range_start is the offset, range_end is the page size
  // (not an end index). Stable sort by id so pages don't shift between requests.
  const pageSize = 100;
  const seen = new Map<number, unknown>();
  let total = Infinity;
  let start = 0;

  while (start < total) {
    const url = `${API_BASE}/${endpoint}&sort_by=id&sort_direction=asc&range_start=${start}&range_end=${pageSize}`;
    console.log(`  GET ${url}`);
    const data = (await fetchWithRetry(url)) as {
      data?: Array<{ id: number }>;
      meta?: { result?: { total?: number } };
    };
    const items = data?.data ?? [];
    total = data?.meta?.result?.total ?? total;
    for (const item of items) {
      if (item?.id != null) seen.set(item.id, item);
    }
    if (items.length === 0) break;
    start += pageSize;
    await sleep(REQUEST_DELAY_MS);
  }

  console.log(`  Collected ${seen.size} unique mandates (total reported: ${total})`);
  if (seen.size !== total) {
    throw new Error(`Incomplete pagination for ${endpoint}: ${seen.size} of ${total} mandates`);
  }
  return [...seen.values()];
}

/**
 * Split "Dr. Jane Maria Müller" → { title: "Dr.", firstName: "Jane Maria", lastName: "Müller" }.
 * Last whitespace-separated token is the lastName; recognised academic titles
 * at the start move to `title`. Imperfect for compound surnames ("van der X")
 * but acceptable for v1.
 */
const TITLE_PATTERN =
  /^((?:Prof\.|Dr\.|Dipl\.-[A-Za-zäöüÄÖÜ]+|Dipl\.|h\.c\.|mult\.|Prof)(?:\s|$))+/i;

function splitName(label: string): { title: string | null; firstName: string; lastName: string } {
  let rest = (label ?? "").trim().replace(/\s+/g, " ");
  let title: string | null = null;
  const titleMatch = rest.match(TITLE_PATTERN);
  if (titleMatch) {
    title = titleMatch[0].trim();
    rest = rest.slice(titleMatch[0].length).trim();
  }
  const parts = rest.split(" ");
  if (parts.length === 1) return { title, firstName: "", lastName: parts[0] ?? "" };
  const lastName = parts[parts.length - 1];
  const firstName = parts.slice(0, -1).join(" ");
  return { title, firstName, lastName };
}

/** Parse "231 - Amberg (Bundestag 2025 - 2029)" → { nr: 231, name: "Amberg" } */
function parseConstituencyLabel(label: string): { nr: number | null; name: string } {
  const m = label?.match(/^(\d+)\s*-\s*(.+?)(?:\s*\(.*\))?$/);
  if (!m) return { nr: null, name: label ?? "" };
  return { nr: parseInt(m[1], 10), name: m[2].trim() };
}

/** Pull short party name from fraction_membership[0].fraction.label. */
function extractParty(mandate: Record<string, unknown>): string {
  const fm = mandate.fraction_membership as Array<{ fraction?: { label?: string } }> | undefined;
  const label = fm?.[0]?.fraction?.label ?? "";
  // Labels look like "SPD", "SPD seit 30.03.2026", or "SPD (Bundestag 2025 - 2029)".
  return label
    .replace(/\s*\(.*\)\s*$/, "")
    .replace(/\s+(seit|bis)\s+.+$/, "")
    .trim() || "parteilos";
}

/** Mandates without a fraction membership: use the person's party instead of a blanket "parteilos". */
async function fetchPoliticianParty(politicianId: number): Promise<string | null> {
  const data = (await fetchWithRetry(`${API_BASE}/politicians/${politicianId}`)) as {
    data?: { party?: { label?: string } | null };
  };
  return data?.data?.party?.label?.trim() || null;
}

function toPolitician(mandate: Record<string, unknown>): Politician | null {
  const politician = (mandate.politician ?? {}) as {
    id?: number;
    label?: string;
    abgeordnetenwatch_url?: string;
    sex?: "m" | "f" | "d" | null;
  };
  const electoralData = (mandate.electoral_data ?? {}) as {
    constituency?: { label?: string } | null;
    mandate_won?: string | null;
  };
  const constituencyLabel = electoralData.constituency?.label ?? "";
  const { nr: wahlkreisNr, name: wahlkreisName } = parseConstituencyLabel(constituencyLabel);

  // Politicians without a Wahlkreis assignment can't be mapped to a PLZ.
  // (Pure Landesliste candidates without constituency entry — rare.)
  if (wahlkreisNr == null || isNaN(wahlkreisNr)) return null;

  const { title, firstName, lastName } = splitName(politician.label ?? "");

  // mandate_won: "constituency" = Direktmandat, "list" = Listenmandat,
  // "moved_up" = Nachrücker (effectively always via list under Wahlrechtsreform 2025).
  const isDirect = electoralData.mandate_won === "constituency";

  return {
    id: (mandate.id as number) ?? 0,
    politicianId: politician.id ?? 0,
    firstName,
    lastName,
    title,
    party: extractParty(mandate),
    wahlkreisId: wahlkreisNr,
    wahlkreisName,
    level: "Bund",
    postalAddress: BUNDESTAG_ADDRESS,
    isDirect,
    abgeordnetenwatchUrl: politician.abgeordnetenwatch_url ?? null,
    sex: politician.sex ?? null,
  };
}

/** Fetch public sex values via the API's mandate filter, keyed by politician ID. */
async function fetchPoliticianSex(): Promise<Map<number, "m" | "f" | "d">> {
  const result = new Map<number, "m" | "f" | "d">();
  for (const sex of ["m", "f", "d"] as const) {
    const filter = new URLSearchParams({ "politician[entity.sex]": sex }).toString();
    const mandates = await fetchAllPages(
      `candidacies-mandates?parliament_period=${BUNDESTAG_PERIOD}&type=mandate&current_on=now&${filter}`
    );
    for (const item of mandates as Array<Record<string, unknown>>) {
      const politician = item.politician as { id?: number } | undefined;
      if (politician?.id != null) result.set(politician.id, sex);
    }
  }
  return result;
}

/**
 * Fetch committee memberships for a single mandate.
 * Returns deduplicated committee labels (e.g. ["Ausschuss für Verkehr"]).
 * Empty array on error — committee data is "nice to have", not blocking.
 */
async function fetchCommittees(mandateId: number): Promise<string[]> {
  try {
    await sleep(COMMITTEE_DELAY_MS);
    const url = `${API_BASE}/committee-memberships?candidacy_mandate=${mandateId}&range_start=0&range_end=99`;
    const data = (await fetchWithRetry(url)) as {
      data?: Array<{ committee?: { label?: string } }>;
    };
    const labels = (data?.data ?? [])
      .map((m) => m?.committee?.label)
      .filter((l): l is string => typeof l === "string" && l.length > 0);
    return [...new Set(labels)];
  } catch (err) {
    console.warn(`  committee fetch failed for mandate ${mandateId}: ${String(err)}`);
    return [];
  }
}

/**
 * Run an async map with bounded concurrency. Avoids hammering the API
 * while still being faster than fully sequential.
 */
async function mapWithConcurrency<T, U>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<U>
): Promise<U[]> {
  const results: U[] = new Array(items.length);
  let cursor = 0;
  async function next(): Promise<void> {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

async function main() {
  console.log(`\nFetching Bundestag mandates (parliament_period=${BUNDESTAG_PERIOD})...\n`);

  const mandates = await fetchAllPages(
    `candidacies-mandates?parliament_period=${BUNDESTAG_PERIOD}&type=mandate&current_on=now`
  );
  const sexByPoliticianId = await fetchPoliticianSex();
  for (const item of mandates as Array<Record<string, unknown>>) {
    const politician = item.politician as { id?: number; sex?: "m" | "f" | "d" | null } | undefined;
    if (politician?.id != null) politician.sex = sexByPoliticianId.get(politician.id) ?? null;
  }

  const bundestag: Politician[] = [];
  let skippedNoConstituency = 0;
  for (const m of mandates) {
    const p = toPolitician(m as Record<string, unknown>);
    if (p) bundestag.push(p);
    else skippedNoConstituency++;
  }

  for (const p of bundestag) {
    if (p.party !== "parteilos") continue;
    await sleep(REQUEST_DELAY_MS);
    p.party = (await fetchPoliticianParty(p.politicianId)) ?? p.party;
  }

  console.log(`\nFetching committee memberships for ${bundestag.length} mandates...`);
  const committeesByIndex = await mapWithConcurrency(bundestag, 1, async (p, i) => {
    if (i > 0 && i % 50 === 0) console.log(`  …${i}/${bundestag.length}`);
    return fetchCommittees(p.id);
  });
  for (let i = 0; i < bundestag.length; i++) {
    const c = committeesByIndex[i];
    if (c.length > 0) bundestag[i].committees = c;
  }
  const withCommittees = bundestag.filter((p) => p.committees && p.committees.length > 0).length;
  console.log(`  Committees attached:         ${withCommittees}/${bundestag.length}`);

  // landtag[] gehört fetch-landtag-data.ts, hier unverändert übernehmen
  const existingLandtag = fs.existsSync(OUT_FILE)
    ? (JSON.parse(fs.readFileSync(OUT_FILE, "utf8")) as PoliticiansCache).landtag ?? []
    : [];

  const cache: PoliticiansCache = {
    bundestag,
    landtag: existingLandtag,
    kommune: [],
    lastUpdated: new Date().toISOString(),
  };

  const outDir = path.dirname(OUT_FILE);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(cache, null, 2), "utf-8");

  console.log(`\n✓ ${mandates.length} mandates fetched`);
  console.log(`  Bundestag entries written:   ${bundestag.length}`);
  console.log(`  Skipped (no constituency):   ${skippedNoConstituency}`);
  console.log(`  Output: ${OUT_FILE}`);
  const directCount = bundestag.filter((p) => p.isDirect).length;
  console.log(`  Direktmandate:               ${directCount}`);
  console.log(`  Listen/Nachrücker:           ${bundestag.length - directCount}`);
  if (bundestag.length > 0) {
    const sample = bundestag[0];
    console.log(`  Sample: ${sample.title ?? ""} ${sample.firstName} ${sample.lastName} `
      + `(${sample.party}) — WK ${sample.wahlkreisId} ${sample.wahlkreisName}`
      + ` [${sample.isDirect ? "Direkt" : "Liste"}]`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
