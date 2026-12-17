import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PublicPressData } from "@/lib/internalStats/publicTeaser";

// @react-pdf/renderer ist reines ESM und läuft nicht unter Jest (CommonJS). Der Test bündelt
// renderPressKitPdf mit esbuild und rendert in einem Node-Kindprozess; geprüft wird die echte Datei.
const ROOT = process.cwd();
const ASOF = "2026-12-13T08:00:00.000Z";

function figure(positive: number, base: number) {
  return {
    positive,
    base,
    percent: base >= 30 ? Math.round((positive / base) * 100) : null,
    reason: base >= 30 ? null : `Noch zu wenige Antworten (${base} von mindestens 30)`,
    period: "Feedback direkt nach dem Brief, bis Dezember 2026",
    source: "Freiwilliges Feedback direkt nach dem Brief",
    asOf: ASOF,
    selfReported: true,
  };
}

function weeks(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    key: new Date(Date.UTC(2026, 4, 25) + i * 7 * 86400000).toISOString().slice(0, 10),
    label: `KW ${i + 22}`,
    count: 100,
    cumulative: 300 + i * 150,
    detail: "",
  }));
}

function data(overrides: Partial<PublicPressData> = {}): PublicPressData {
  return {
    asOf: ASOF,
    leadQuote: figure(1234, 1530),
    firstLetter: figure(2200, 6100),
    letterDrafts: {
      count: 123456,
      period: "seit dem Start bis Dezember 2026",
      source: "Zähler der erzeugten Briefentwürfe, einschließlich Kampagnen",
      asOf: ASOF,
      selfReported: false,
      note: "Entwürfe",
    },
    weekly: { status: "ready", points: weeks(28) },
    ...overrides,
  };
}

let workDir = "";
let bundle = "";

beforeAll(() => {
  const cache = path.join(ROOT, "node_modules", ".cache");
  mkdirSync(cache, { recursive: true });
  workDir = mkdtempSync(path.join(cache, "presse-pdf-"));
  const entry = path.join(workDir, "entry.ts");
  writeFileSync(
    entry,
    `import { renderPressKitPdf } from ${JSON.stringify(path.join(ROOT, "src/lib/presse/pressKitPdf"))};
let input = "";
process.stdin.on("data", (c) => (input += c));
process.stdin.on("end", async () => {
  process.stdout.write(await renderPressKitPdf(JSON.parse(input)));
});
`,
  );
  bundle = path.join(workDir, "entry.mjs");
  execFileSync(
    path.join(ROOT, "node_modules", ".bin", "esbuild"),
    [entry, "--bundle", "--platform=node", "--format=esm", "--packages=external", `--tsconfig=${path.join(ROOT, "tsconfig.json")}`, `--outfile=${bundle}`, "--log-level=error"],
    { cwd: ROOT },
  );
}, 60000);

afterAll(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
});

function render(input: PublicPressData): Buffer {
  return execFileSync("node", [bundle], { cwd: ROOT, input: JSON.stringify(input), maxBuffer: 20 * 1024 * 1024 });
}

function pageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type \/Page(?![s\w])/g) ?? []).length;
}

describe("renderPressKitPdf", () => {
  it("erzeugt genau zwei Seiten mit großem Datensatz", () => {
    const pdf = render(data());
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pageCount(pdf)).toBe(2);
  }, 60000);

  it("erzeugt genau zwei Seiten ohne Leitquote und ohne Linie", () => {
    const pdf = render(data({ leadQuote: figure(10, 21), firstLetter: figure(5, 12), weekly: { status: "collecting", points: [] } }));
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pageCount(pdf)).toBe(2);
  }, 60000);
});
