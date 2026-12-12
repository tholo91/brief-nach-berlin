/**
 * build-wahlkreis-nachbarn.ts
 *
 * Builds web/data/wahlkreis-nachbarn.json: for every Bundestag constituency
 * (299) the 15 nearest OTHER constituencies by centroid distance. Used for
 * "Adoptiv-MdB" suggestions (constituency without a usable MdB).
 *
 * Source: Die Bundeswahlleiterin, WFS "Wahlkreise 2025" (BTW 2025, WGS84),
 * licence Datenlizenz Deutschland Namensnennung 2.0 (dl-de/by-2-0).
 * The WFS offers GML only (no GeoJSON), so the GML is read with plain Node
 * (regex). No new package. The raw geometry is held in memory only and is
 * never written to the repo; only the small derived JSON is.
 *
 * Usage:
 *   npx tsx scripts/build-wahlkreis-nachbarn.ts
 *   # or, with an already downloaded GML (offline rerun):
 *   npx tsx scripts/build-wahlkreis-nachbarn.ts /path/to/wahlkreise.gml
 *
 * NOT part of the regular build. Run again only after a constituency reform
 * or a new Bundestag election. The order is purely geometric and does not
 * change on a politician refresh.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WFS_BASE =
  "https://service.bundeswahlleiterin.de/gis/cgi-bin/mapserv?map=/home/fgs/gis/gisdocs/wahlkreise/wahlkreise2025wfs.map";
const WFS_QUERY =
  "&SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ms:Wahlkreise&SRSNAME=urn:ogc:def:crs:EPSG::4326";

const OUTPUT_PATH = join(import.meta.dirname, "../data/wahlkreis-nachbarn.json");
const NEIGHBOR_COUNT = 15;
const EXPECTED_COUNT = 299;

const ATTRIBUTION =
  "© Die Bundeswahlleiterin, Statistisches Bundesamt, Wiesbaden 2024, Wahlkreiskarte für die Wahl zum 21. Deutschen Bundestag; Grundlage der Geoinformationen © Geobasis-DE / BKG 2024";

/** [lat, lon] pairs (urn EPSG::4326 axis order). */
type Ring = Array<[number, number]>;
interface PolygonRings {
  exterior: Ring;
  interiors: Ring[];
}

function fail(message: string): never {
  console.error(`FEHLER: ${message}`);
  process.exit(1);
}

function parsePosList(text: string): Ring {
  const nums = text.trim().split(/\s+/).map(Number);
  if (nums.length < 8 || nums.length % 2 !== 0 || nums.some((n) => !Number.isFinite(n))) {
    fail("Ungueltige gml:posList");
  }
  const ring: Ring = [];
  for (let i = 0; i < nums.length; i += 2) ring.push([nums[i], nums[i + 1]]);
  return ring;
}

function parsePolygons(featureXml: string): PolygonRings[] {
  const polygons: PolygonRings[] = [];
  const polyRe = /<gml:Polygon\b[\s\S]*?<\/gml:Polygon>/g;
  for (const polyMatch of featureXml.matchAll(polyRe)) {
    const polyXml = polyMatch[0];
    const ext = polyXml.match(
      /<gml:exterior>[\s\S]*?<gml:posList[^>]*>([\s\S]*?)<\/gml:posList>[\s\S]*?<\/gml:exterior>/
    );
    if (!ext) fail("Polygon ohne gml:exterior");
    const interiors: Ring[] = [];
    for (const m of polyXml.matchAll(
      /<gml:interior>[\s\S]*?<gml:posList[^>]*>([\s\S]*?)<\/gml:posList>[\s\S]*?<\/gml:interior>/g
    )) {
      interiors.push(parsePosList(m[1]));
    }
    polygons.push({ exterior: parsePosList(ext[1]), interiors });
  }
  return polygons;
}

/** Signed shoelace area and centroid sums of a ring in plate carree (x = lon*k, y = lat). */
function ringMoments(ring: Ring, k: number): { area: number; cx: number; cy: number } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const x0 = ring[i][1] * k;
    const y0 = ring[i][0];
    const x1 = ring[i + 1][1] * k;
    const y1 = ring[i + 1][0];
    const cross = x0 * y1 - x1 * y0;
    a += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  const area = a / 2;
  if (area === 0) return { area: 0, cx: 0, cy: 0 };
  return { area: Math.abs(area), cx: cx / (6 * area), cy: cy / (6 * area) };
}

function centroid(polygons: PolygonRings[]): { lat: number; lon: number } {
  const allLats = polygons.flatMap((p) => p.exterior.map(([lat]) => lat));
  const lat0 = allLats.reduce((s, v) => s + v, 0) / allLats.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  let totalArea = 0;
  let sx = 0;
  let sy = 0;
  for (const poly of polygons) {
    const ext = ringMoments(poly.exterior, k);
    totalArea += ext.area;
    sx += ext.cx * ext.area;
    sy += ext.cy * ext.area;
    for (const hole of poly.interiors) {
      const h = ringMoments(hole, k);
      totalArea -= h.area;
      sx -= h.cx * h.area;
      sy -= h.cy * h.area;
    }
  }
  if (totalArea <= 0) fail("Flaeche <= 0");
  return { lat: sy / totalArea, lon: sx / totalArea / k };
}

function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function loadGml(): Promise<string> {
  const arg = process.argv[2];
  if (arg) {
    console.log(`Lese GML aus ${arg}`);
    return readFileSync(arg, "utf8");
  }
  const url = WFS_BASE + WFS_QUERY;
  console.log("Lade GML vom WFS der Bundeswahlleiterin ...");
  const res = await fetch(url);
  if (!res.ok) fail(`WFS antwortet mit HTTP ${res.status}`);
  return res.text();
}

async function main(): Promise<void> {
  const gml = await loadGml();
  const members = gml.split("<wfs:member>").slice(1);
  if (members.length !== EXPECTED_COUNT) {
    fail(`Erwartet ${EXPECTED_COUNT} Features, gefunden ${members.length}`);
  }

  const centroids = new Map<number, { lat: number; lon: number }>();
  for (const member of members) {
    const nr = Number(member.match(/<ms:WKR_NR>\s*(\d+)\s*<\/ms:WKR_NR>/)?.[1]);
    if (!Number.isInteger(nr) || nr < 1 || nr > EXPECTED_COUNT) fail("WKR_NR ausserhalb 1..299");
    if (centroids.has(nr)) fail(`WKR_NR ${nr} doppelt`);
    const polygons = parsePolygons(member);
    if (polygons.length === 0) fail(`Wahlkreis ${nr} ohne Geometrie`);
    for (const poly of polygons) {
      for (const ring of [poly.exterior, ...poly.interiors]) {
        for (const [lat, lon] of ring) {
          if (lat < 47 || lat > 55.2 || lon < 5.5 || lon > 15.5) {
            fail(`Koordinate ausserhalb Deutschlands in Wahlkreis ${nr}: ${lat}, ${lon}`);
          }
        }
      }
    }
    centroids.set(nr, centroid(polygons));
  }
  if (centroids.size !== EXPECTED_COUNT) fail("Nicht alle 299 Wahlkreise gelesen");

  const neighbors: Record<string, Array<[number, number]>> = {};
  for (let nr = 1; nr <= EXPECTED_COUNT; nr++) {
    const from = centroids.get(nr);
    if (!from) fail(`Wahlkreis ${nr} fehlt`);
    const list: Array<[number, number]> = [];
    for (const [other, to] of centroids) {
      if (other === nr) continue;
      list.push([other, Math.round(haversineKm(from, to) * 10) / 10]);
    }
    list.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    neighbors[String(nr)] = list.slice(0, NEIGHBOR_COUNT);
  }

  const meta = {
    source: "Die Bundeswahlleiterin, WFS Wahlkreise 2025 (BTW 2025)",
    url: WFS_BASE,
    license: "dl-de/by-2-0",
    attribution: ATTRIBUTION,
    method: "Flächenschwerpunkt, Haversine-Distanz, Top 15",
  };
  const lines = Object.entries(neighbors).map(
    ([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`
  );
  const out = `{\n  "_meta": ${JSON.stringify(meta)},\n  "neighbors": {\n${lines.join(",\n")}\n  }\n}\n`;
  writeFileSync(OUTPUT_PATH, out);

  console.log(`Geschrieben: ${OUTPUT_PATH} (${Object.keys(neighbors).length} Wahlkreise)`);
  console.log("Nachbarn von 75:", JSON.stringify(neighbors["75"].slice(0, 5)));
  console.log("Nachbarn von 54:", JSON.stringify(neighbors["54"].slice(0, 5)));
}

main().catch((err) => fail(String(err)));
