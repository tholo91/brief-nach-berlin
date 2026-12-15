import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LiveFigures, LiveFiguresNotes } from "@/components/presse/LiveFigures";
import { GrowthLine } from "@/components/internalStats/GrowthLine";
import { LeadQuoteRing } from "@/components/internalStats/LeadQuoteRing";
import { pressGrowthPoints } from "@/lib/presse/growth";
import { RICCI_TEXT, TOPICS, WHO_I_AM } from "@/lib/presse/content";
import type { PublicPressData } from "@/lib/internalStats/publicTeaser";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ unstable_cache: (fn: (...args: unknown[]) => unknown) => fn }));
jest.mock("@/lib/mistral", () => ({}));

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
    leadQuote: figure(34, 42),
    firstLetter: figure(2200, 6100),
    letterDrafts: {
      count: 12345,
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

const html = (d: PublicPressData | null) =>
  renderToStaticMarkup(createElement(LiveFigures, { data: d })) +
  renderToStaticMarkup(createElement(LiveFiguresNotes, { data: d }));

describe("LiveFigures", () => {
  it("zeigt drei Zahlen mit Basis, Stand und Selbstauskunft", () => {
    const out = html(data());
    expect(out).toContain("12.345");
    expect(out).toContain("Briefentwürfe, gezählt seit Mitte Mai 2026");
    expect(out).toContain("81 %");
    expect(out).toContain("34 von 42 Antworten");
    expect(out).toContain("2.200 von 6.100 Antworten");
    expect(out).toContain("36 %");
    expect(out).toContain("Selbstauskunft");
    expect(out).toContain("Stand 13.12.2026");
    expect(out).toContain('href="/stats"');
    expect(out).toContain("Pressepasswort");
  });

  it("Ringzahl entspricht dem markierten Segment", () => {
    const out = renderToStaticMarkup(
      createElement(LeadQuoteRing, { percent: 81, fallback: "x", ariaLabel: "81 Prozent" }),
    );
    expect(out).toContain("81 %");
    const circumference = 2 * Math.PI * 52;
    expect(out).toContain(`stroke-dasharray="${(0.81 * circumference)} ${circumference}"`);
  });

  it("percent null: Ersatzzeile statt Ring", () => {
    const out = html(data({ leadQuote: figure(10, 21) }));
    expect(out).toContain("Noch zu wenige Antworten für eine Prozentzahl.");
    expect(out).not.toContain("10 von 21 Antworten");
    expect(out).not.toContain("21 von mindestens 30");
    expect(out).not.toContain("stroke-dasharray");
    expect(out).not.toContain("81 %");
  });

  it("Linie: mit genug Punkten Endwert und Monate, sonst ruhiger Hinweis", () => {
    const full = html(data());
    expect(full).toContain("<path");
    expect(full).toContain("Von 8.295 im Mai 2026 auf 12.345 im November 2026");
    const collecting = html(data({ weekly: { status: "collecting", points: [] } }));
    expect(collecting).not.toContain("<path");
    expect(collecting).toContain("Der Verlauf erscheint, sobald genug Wochen gezählt sind.");
    const few = renderToStaticMarkup(createElement(GrowthLine, { points: [{ key: "2026-05-25", value: 1 }] }));
    expect(few).toContain("Der Verlauf erscheint");
  });

  it("null: kurze Zeile, kein Fehler", () => {
    const out = html(null);
    expect(out).toContain("gerade nicht erreichbar");
    expect(out).not.toContain("<svg");
  });

  it("keine internen Feldnamen oder E-Mail-Adressen im HTML", () => {
    const out = html(data());
    expect(out).not.toMatch(/debug_payload|letter_id|service_role|@[a-z0-9-]+\.(de|com)/i);
  });
});

describe("pressGrowthPoints", () => {
  it("verschiebt die Linie um den Bestand vor der Tageszählung, Ende = Gesamtzähler", () => {
    const points = pressGrowthPoints(data());
    expect(points[points.length - 1].value).toBe(12345);
    expect(points[0].value).toBe(8295);
    expect(points).toHaveLength(28);
  });
  it("liefert unter vier Wochen nichts", () => {
    expect(pressGrowthPoints(data({ weekly: { status: "ready", points: weeks(3) } }))).toEqual([]);
  });
});

describe("Texte", () => {
  it("bleiben wörtlich und ohne Gedankenstriche", () => {
    expect(WHO_I_AM.startsWith("Moin, ich bin Thomas aus Bremen.")).toBe(true);
    expect(RICCI_TEXT).toContain("„Da kommt ja meine Brieffreundin.“");
    expect(TOPICS).toHaveLength(3);
    for (const text of [WHO_I_AM, RICCI_TEXT, ...TOPICS.map((t) => t.title + t.text)]) {
      expect(text).not.toMatch(/[—–]/);
    }
  });
});
