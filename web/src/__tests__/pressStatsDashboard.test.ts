import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PressStatsDashboard } from "@/components/internalStats/PressStatsDashboard";
import {
  aggregateInternalStats,
  DEFAULT_STATS_FILTER,
  type InternalLetterSignalRow,
  type InternalReviewRow,
  type StatsFilter,
} from "@/lib/internalStats/aggregate";
import { aggregateOutcomes, type InternalOutcomeRow } from "@/lib/internalStats/outcomes";
import { buildKeyFigures } from "@/lib/internalStats/keyFigures";
import { buildPressFigures, type PressFigures } from "@/lib/internalStats/pressFigures";
import { statsQueryFromFilter } from "@/lib/internalStats/view";
import { LASTCALL_COHORT, LASTCALL_COHORT_2026_11, sentOutcomeRounds } from "@/lib/rueckmeldung/cohort";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/lib/internalStats/actions", () => ({ lockInternalStats: jest.fn() }));

const FETCHED_AT = "2026-12-13T10:00:00.000Z";

function review(index: number, overrides: Partial<InternalReviewRow> = {}): InternalReviewRow {
  return {
    letter_id: `letter-${index}`,
    created_at: "2026-11-10T10:00:00Z",
    rating: 5,
    letter_sent: true,
    full_feedback_submitted: true,
    feedback_tags: [],
    political_self_efficacy: index % 5 === 4 ? "unsure" : "rather_yes",
    political_powerlessness_frequency: "often",
    letter_history: "first",
    debug_payload: { politicalLevel: "Bund" },
    ...overrides,
  };
}

function signal(index: number, bundesland: string, category: string): InternalLetterSignalRow {
  return {
    letter_id: `sig-${index}`,
    created_at: "2026-11-10T10:00:00Z",
    consented_at: "2026-11-10T10:00:00Z",
    generated_at: "2026-11-10T09:59:00Z",
    topic_categories: [category],
    topic_labels: [],
    political_level: "Bund",
    bundesland_key: bundesland,
    plz_prefix: "28",
    campaign_slug: null,
    letter_number: 1000 + index,
  };
}

function outcomeRows(perCohort: number): InternalOutcomeRow[] {
  const rows: InternalOutcomeRow[] = [];
  for (const cohort of [LASTCALL_COHORT, LASTCALL_COHORT_2026_11]) {
    for (let index = 0; index < perCohort; index += 1) {
      rows.push({
        id: `${cohort}-${index}`,
        cohort,
        created_at: "2026-11-20T08:00:00.000Z",
        completed: true,
        completed_at: "2026-11-21T09:00:00.000Z",
        entry_choice: "yes",
        letter_sent: "handwritten",
        not_sent_reason: null,
        reply_channels: index < perCohort * 0.6 ? ["email"] : ["none"],
        reply_addressed: "concrete",
        reply_feeling: "positive_surprise",
        expectation: "answer",
        political_self_efficacy: "rather_yes",
        write_again: "yes",
        body: null,
        consent: false,
        display_name: null,
        call_ok: false,
      } as InternalOutcomeRow);
    }
  }
  return rows;
}

function build({ reviews = 50, outcomes = 100, filter = DEFAULT_STATS_FILTER }: { reviews?: number; outcomes?: number; filter?: StatsFilter } = {}) {
  const reviewRows = Array.from({ length: reviews }, (_, index) => review(index));
  const signals: InternalLetterSignalRow[] = [
    ...Array.from({ length: 28 }, (_, index) => signal(index, "HB", "verkehr_mobilitaet")),
    ...Array.from({ length: 12 }, (_, index) => signal(100 + index, "BY", "bildung")),
    ...Array.from({ length: 8 }, (_, index) => signal(200 + index, "NI", "wohnen_bauen")),
  ];
  const stats = aggregateInternalStats(reviewRows, 5000, FETCHED_AT, signals, filter, {});
  const globalStats = aggregateInternalStats(reviewRows, 5000, FETCHED_AT, signals, DEFAULT_STATS_FILTER, {});
  const regionStats = aggregateInternalStats(reviewRows, 5000, FETCHED_AT, signals, { ...filter, bundesland: null }, {});
  const rows = outcomeRows(outcomes);
  const rounds = sentOutcomeRounds().map((round) => aggregateOutcomes(rows, reviewRows, round, FETCHED_AT));
  return {
    stats,
    outcomes: rounds,
    regions: regionStats.letterSignals.bundeslandCounts,
    topicSignalCount: stats.letterSignals.signalCount,
    keyFigures: buildKeyFigures(globalStats, rounds, { averageRating: 4.6, totalCount: 66 }),
    pressFigures: buildPressFigures(globalStats, rounds),
  };
}

const GROWTH = [
  { key: "2026-10-05", value: 8000 },
  { key: "2026-11-02", value: 9800 },
  { key: "2026-11-23", value: 11000 },
  { key: "2026-12-07", value: 12000 },
];

function render(data = build(), filter: StatsFilter = DEFAULT_STATS_FILTER, growth = GROWTH) {
  return renderToStaticMarkup(
    createElement(PressStatsDashboard, {
      ...data,
      growth,
      weekly: { status: "collecting", points: [] },
      filter,
      query: statsQueryFromFilter(filter, "prozentual"),
    }),
  );
}

describe("PressStatsDashboard", () => {
  it("shows the sections in the agreed order", () => {
    const html = render();
    const order = [
      "Aus der Ohnmacht ins Handeln",
      "Woher kommen welche Anliegen?",
      "Zwei ergänzende Zahlen",
      "Wachstum",
      "Was nach dem Abschicken passiert",
      "Mitnehmen",
    ].map((heading) => html.indexOf(`>${heading}</h2>`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html.indexOf("So wurde gefragt")).toBeGreaterThan(order[0]);
    expect(html.indexOf("So wurde gefragt")).toBeLessThan(order[1]);
  });

  it("prints the ring number equal to leadQuote.percent with its basis", () => {
    const data = build();
    const { leadQuote } = data.pressFigures as PressFigures;
    expect(leadQuote.percent).not.toBeNull();
    const html = render(data);
    expect(html).toContain(`${leadQuote.percent} %</span>`);
    expect(html).toContain(`aria-label="${leadQuote.percent} Prozent, ${leadQuote.positive} von ${leadQuote.base} Antworten"`);
    expect(html).toContain(`${leadQuote.positive} von ${leadQuote.base} Antworten`);
    expect(html).toContain("bundesweit, gesamter Zeitraum");
  });

  it("states group and feeling in the lead and keeps causal claims out", () => {
    const html = render();
    expect(html).toContain("Schreibende, die oft oder manchmal keine Idee haben");
    expect(html).toContain("Die Zahl belegt nicht, dass die Handschrift das Gefühl verursacht");
    expect(html).not.toMatch(/Vorher-Nachher-Vergleich[^<]*(zeigt|belegt Wirkung)/);
  });

  it("falls back to a text line when the lead quote has too few answers", () => {
    const html = render(build({ reviews: 10 }));
    expect(html).not.toContain('role="img" aria-label="null');
    expect(html).toContain("Noch zu wenige Antworten (");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("null %");
  });

  it("marks the selected Bundesland and links back to the unfiltered view", () => {
    const filter: StatsFilter = { ...DEFAULT_STATS_FILTER, bundesland: "HB" };
    const html = render(build({ filter }), filter);
    expect(html).toContain('aria-label="Auswahl aufheben: Bremen"');
    expect(html).toContain(">Auswahl aufheben</a>");
    expect(html).toContain('href="/stats"');
    expect(html).toContain("Häufigste Themen · Bremen");
    const unfiltered = render();
    expect(unfiltered).not.toContain("Auswahl aufheben");
    expect(unfiltered).toContain("Häufigste Themen · bundesweit");
    expect(unfiltered).toContain('href="/stats?bundesland=HB"');
  });

  it("offers the Länder as a list with numbers and explains the topic basis", () => {
    const html = render();
    expect(html).toContain("Alle Länder als Liste mit Zahlen");
    expect(html).toContain("Bremen</span>");
    expect(html).toContain("Pro Beitrag sind bis zu drei Themen möglich");
    expect(html).toContain("freiwillige Freigaben");
  });

  it("never prints the word Runde and not the internal hypothesis", () => {
    const html = render();
    expect(html).not.toMatch(/Runde/i);
    expect(html).not.toMatch(/lokaler und konkreter/i);
    expect(html).not.toContain("Nachbefragung Oktober 2026");
    expect(html).not.toContain("Einzelne Nachbefragungen");
    expect(html).toContain("Briefe aus ");
  });

  it("draws exactly two labelled bars for acting capability with and without reply", () => {
    const html = render();
    expect(html).toContain("Mit politischer Antwort");
    expect(html).toContain("Ohne politische Antwort");
    const bars = html.match(/role="img" aria-label="(Mit|Ohne) politische[rn]? Antwort:/g) ?? [];
    expect(bars).toHaveLength(2);
    expect(html).toContain("belegt keine Lösung");
  });

  it("shows the growth line from the shared points and a quiet note without points", () => {
    const html = render();
    expect(html).toContain("Briefentwürfe insgesamt");
    expect(html).toContain("12.000");
    expect(html).toContain("<figure");
    expect(render(build(), DEFAULT_STATS_FILTER, [])).toContain("Der Verlauf erscheint, sobald genug Wochen gezählt sind.");
  });

  it("names unknown shipping method separately and keeps the take-away tools", () => {
    const html = render();
    expect(html).toContain("ohne bekannte Versandart sind nicht eingerechnet");
    expect(html).toContain("Alle Zahlen zitieren");
    expect(html).toContain("Diesen Wert zitieren");
    expect(html).toContain("/stats/export");
    expect(html).toContain("Gruppendaten für Recherche oder Forschung auf Anfrage");
    expect(html).toContain('href="/presse"');
    expect(html).not.toContain("—");
  });
});
