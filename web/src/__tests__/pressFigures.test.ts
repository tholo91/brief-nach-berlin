import { aggregateInternalStats, type InternalReviewRow } from "@/lib/internalStats/aggregate";
import { aggregateOutcomes, type InternalOutcomeRow, type OutcomeRoundStats } from "@/lib/internalStats/outcomes";
import { buildPressFigures, toPublicPressFigures, type PressFigure } from "@/lib/internalStats/pressFigures";
import { pressFigureEntries, pressFigureLines } from "@/lib/internalStats/pressCopy";
import { buildPressStatsCsv } from "@/lib/internalStats/csvExport";
import { buildCumulativeWeeklyPoints } from "@/lib/internalStats/weeklyDrafts";
import { DEFAULT_STATS_FILTER } from "@/lib/internalStats/aggregate";
import { OUTCOME_ROUNDS, outcomePeriodLabel, pressRoundLabel, sentOutcomeRounds } from "@/lib/rueckmeldung/cohort";
import { buildKeyFigures } from "@/lib/internalStats/keyFigures";
import { figureBasisLine, publicFigureFallback } from "@/lib/presse/content";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));
jest.mock("@/lib/internalStats/getInternalStats", () => ({ getPressStats: jest.fn() }));
jest.mock("@/lib/internalStats/getWeeklyDrafts", () => ({ getCumulativeWeeklyDrafts: jest.fn() }));
jest.mock("@/lib/reviews/getPublicReviews", () => ({ getPublicReviews: jest.fn() }));

const FETCHED_AT = "2026-12-13T10:00:00.000Z";

type Eff = "clearly_yes" | "rather_yes" | "rather_no" | "no" | "unsure" | null;
type Pow = "often" | "sometimes" | "rarely" | "never" | null;
type Hist = "first" | "bnb_only" | "before" | null;

function review(eff: Eff, pow: Pow, history: Hist = null): InternalReviewRow {
  return {
    letter_id: null,
    created_at: "2026-10-01T10:00:00Z",
    rating: 5,
    letter_sent: true,
    full_feedback_submitted: true,
    feedback_tags: [],
    political_self_efficacy: eff,
    political_powerlessness_frequency: pow,
    letter_history: history,
    debug_payload: null,
  } as unknown as InternalReviewRow;
}

function many<T>(count: number, make: (index: number) => T): T[] {
  return Array.from({ length: count }, (_, index) => make(index));
}

function statsFrom(rows: InternalReviewRow[], letterCount = 4321) {
  return aggregateInternalStats(rows, letterCount, FETCHED_AT);
}

function outcomeRow(round: number, overrides: Partial<InternalOutcomeRow> = {}): InternalOutcomeRow {
  return {
    cohort: OUTCOME_ROUNDS[round].cohort,
    created_at: "2026-11-20T08:00:00.000Z",
    completed: true,
    completed_at: "2026-11-21T09:00:00.000Z",
    entry_choice: "yes",
    letter_sent: "handwritten",
    not_sent_reason: null,
    reply_channels: null,
    reply_addressed: null,
    reply_feeling: null,
    expectation: null,
    political_self_efficacy: null,
    write_again: null,
    body: null,
    consent: false,
    display_name: null,
    call_ok: false,
    ...overrides,
  };
}

function roundStats(round: number, rows: InternalOutcomeRow[]): OutcomeRoundStats {
  return aggregateOutcomes(rows, [], OUTCOME_ROUNDS[round], FETCHED_AT);
}

/** Antwortende mit Reaktion (Kanal E-Mail) und Efficacy: positive mal "rather_yes", Rest "unsure". */
function withReplyRows(round: number, base: number, positive: number): InternalOutcomeRow[] {
  return many(base, (index) =>
    outcomeRow(round, {
      reply_channels: ["email"],
      political_self_efficacy: index < positive ? "rather_yes" : "unsure",
    }),
  );
}

const EMPTY = statsFrom([]);

describe("öffentliche Presse-Stichproben", () => {
  const figure = (base: number, positive: number): PressFigure => ({
    positive,
    base,
    percent: base >= 30 ? Math.round((positive / base) * 100) : null,
    reason: base >= 30 ? null : `Noch zu wenige Antworten (${base} von mindestens 30)`,
    period: "Feedback direkt nach dem Brief, bis Dezember 2026",
    source: "Freiwilliges Feedback direkt nach dem Brief",
    asOf: FETCHED_AT,
    selfReported: true,
  });

  it("verbirgt Zähler und Nenner unter 30 Antworten", () => {
    const smallFigure = figure(29, 18);
    const publicText = `${figureBasisLine(smallFigure)} ${publicFigureFallback(smallFigure)}`;

    expect(publicText).not.toContain("18");
    expect(publicText).not.toContain("29");
    expect(publicText).toContain("Noch zu wenige Antworten für eine Prozentzahl.");
  });

  it("zeigt Zahlen ab 30 Antworten", () => {
    const eligibleFigure = figure(30, 18);

    expect(figureBasisLine(eligibleFigure)).toContain("18 von 30 Antworten");
  });
});

describe("leadQuote", () => {
  it("rechnet 410 von 467 = 88 %, unsure im Nenner, rarely/never und fehlende Efficacy draußen", () => {
    const rows = [
      ...many(200, () => review("clearly_yes", "often")),
      ...many(210, () => review("rather_yes", "sometimes")),
      ...many(30, () => review("unsure", "often")),
      ...many(17, () => review("no", "sometimes")),
      ...many(10, () => review("rather_no", "sometimes")),
      ...many(50, () => review("clearly_yes", "rarely")),
      ...many(50, () => review("clearly_yes", "never")),
      ...many(40, () => review(null, "often")),
      ...many(40, () => review("clearly_yes", null)),
    ];
    const { leadQuote } = buildPressFigures(statsFrom(rows), []);
    expect(leadQuote).toMatchObject({ positive: 410, base: 467, percent: 88, reason: null, selfReported: true });
    expect(leadQuote.note).toContain("zweite Frage erscheint nur bei angekündigtem oder erfolgtem Versand");
    expect(leadQuote.asOf).toBe(FETCHED_AT);
    expect(leadQuote.period).toContain("Dezember 2026");
    expect(leadQuote.source).toBeTruthy();
  });

  it("liefert bei Basis 29 percent null mit Erklärung, bei Basis 0 kein NaN", () => {
    const small = buildPressFigures(statsFrom(many(29, () => review("clearly_yes", "often"))), []).leadQuote;
    expect(small).toMatchObject({ positive: 29, base: 29, percent: null });
    expect(small.reason).toBe("Noch zu wenige Antworten (29 von mindestens 30)");
    const zero = buildPressFigures(EMPTY, []);
    for (const figure of [zero.leadQuote, zero.firstLetter, zero.handwritten, zero.sentAndResonance.sent, zero.efficacyByReply.withReply]) {
      expect(figure.percent).toBeNull();
      expect(figure.base).toBe(0);
      expect(Number.isNaN(figure.positive)).toBe(false);
      expect(figure.reason).toContain("von mindestens 30");
    }
  });
});

describe("firstLetter", () => {
  it("zählt nur first im Zähler, bnb_only getrennt in der breiteren Auswertung", () => {
    const rows = [
      ...many(20, () => review(null, null, "first")),
      ...many(15, () => review(null, null, "bnb_only")),
      ...many(20, () => review(null, null, "before")),
      ...many(9, () => review(null, null, null)),
    ];
    const figures = buildPressFigures(statsFrom(rows), []);
    expect(figures.firstLetter).toMatchObject({ positive: 20, base: 55, percent: 36 });
    expect(figures.firstLetterOrBnbOnly).toMatchObject({ positive: 35, base: 55, percent: 64 });
  });
});

describe("letterDrafts", () => {
  it("übernimmt den globalen Zähler ohne Personenaussage", () => {
    const { letterDrafts } = buildPressFigures(statsFrom([], 5000), []);
    expect(letterDrafts).toMatchObject({ count: 5000, selfReported: false, asOf: FETCHED_AT });
    expect(letterDrafts.note).toContain("keine Aussage über Personen");
  });
});

describe("Nachbefragungen", () => {
  it("summiert Zähler und Nenner zweier Befragungen statt Prozente zu mitteln", () => {
    const outcomes = [roundStats(0, withReplyRows(0, 20, 10)), roundStats(1, withReplyRows(1, 100, 90))];
    const { withReply } = buildPressFigures(EMPTY, outcomes).efficacyByReply;
    expect(withReply).toMatchObject({ positive: 100, base: 120, percent: 83 });
    expect(withReply.selfReported).toBe(true);
  });

  it("lässt eine Befragung ohne die Frage aus Nenner und Zeitraum", () => {
    const old = roundStats(0, many(60, () => outcomeRow(0)));
    const recent = roundStats(2, withReplyRows(2, 40, 30));
    const { withReply, withoutReply } = buildPressFigures(EMPTY, [old, recent]).efficacyByReply;
    expect(withReply).toMatchObject({ positive: 30, base: 40, percent: 75 });
    expect(withReply.period).toBe("Briefe aus Oktober 2026 · nachgefragt im Dezember 2026");
    expect(withoutReply).toMatchObject({ positive: 0, base: 0, percent: null });
  });

  it("trennt Absender:innen mit und ohne Antwort und lässt unklare Angaben weg", () => {
    const rows = [
      ...many(30, () => outcomeRow(2, { reply_channels: ["letter"], political_self_efficacy: "clearly_yes" })),
      ...many(40, (i) => outcomeRow(2, { reply_channels: ["none"], political_self_efficacy: i < 10 ? "rather_yes" : "no" })),
      ...many(5, () => outcomeRow(2, { reply_channels: ["letter", "none"], political_self_efficacy: "clearly_yes" })),
      ...many(5, () => outcomeRow(2, { reply_channels: ["email"], political_self_efficacy: null })),
    ];
    const { withReply, withoutReply } = buildPressFigures(EMPTY, [roundStats(2, rows)]).efficacyByReply;
    expect(withReply).toMatchObject({ positive: 30, base: 30, percent: 100 });
    expect(withoutReply).toMatchObject({ positive: 10, base: 40, percent: 25 });
  });

  it("weist unbekannte Versandart separat aus und zählt sie nicht in die Basis", () => {
    const rows = [
      ...many(30, () => outcomeRow(2, { letter_sent: "handwritten" })),
      ...many(10, () => outcomeRow(2, { letter_sent: "printed" })),
      ...many(8, () => outcomeRow(2, { completed: false, completed_at: null, letter_sent: null, entry_choice: "yes" })),
    ];
    const { handwritten } = buildPressFigures(EMPTY, [roundStats(2, rows)]);
    expect(handwritten).toMatchObject({ positive: 30, base: 40, percent: 75, unknownMethod: 8, sentTotal: 48 });
  });

  it("trennt Versand, Reaktion und Rücklauf", () => {
    const rows = [
      ...many(40, () => outcomeRow(2, { reply_channels: ["email"] })),
      ...many(30, () => outcomeRow(2, { reply_channels: ["none"] })),
      ...many(30, () => outcomeRow(2, { letter_sent: "not_sent", reply_channels: null })),
    ];
    const { sent, reaction, responseRate } = buildPressFigures(EMPTY, [roundStats(2, rows)]).sentAndResonance;
    expect(sent).toMatchObject({ positive: 70, base: 100, percent: 70 });
    expect(reaction).toMatchObject({ positive: 40, base: 70, percent: 57 });
    expect(responseRate).toMatchObject({ positive: 100, base: OUTCOME_ROUNDS[2].deliveredCount, percent: 12 });
    expect(responseRate.selfReported).toBe(false);
  });
});

describe("Zeitraum-Label", () => {
  it("datiert Briefe und Befragung getrennt mit Mittelpunkt und ohne Runde", () => {
    expect(outcomePeriodLabel([OUTCOME_ROUNDS[2]])).toBe("Briefe aus Oktober 2026 · nachgefragt im Dezember 2026");
    expect(outcomePeriodLabel([OUTCOME_ROUNDS[1]])).toBe("Briefe aus August bis September 2026 · nachgefragt im November 2026");
    expect(outcomePeriodLabel([OUTCOME_ROUNDS[0]])).toBe("Briefe aus April bis August 2026 · nachgefragt im Oktober 2026");
    expect(outcomePeriodLabel(sentOutcomeRounds())).toBe("Briefe aus April bis November 2026 · nachgefragt von Oktober 2026 bis Januar 2027");
    expect(outcomePeriodLabel([])).toBeNull();
    expect(pressRoundLabel("Runde Oktober 2026")).toBe("Nachbefragung Oktober 2026");
  });
});

describe("Kopiertext und CSV", () => {
  const rows = [
    ...many(200, () => review("clearly_yes", "often")),
    ...many(210, () => review("rather_yes", "sometimes")),
    ...many(57, () => review("unsure", "often")),
    ...many(40, () => review(null, null, "first")),
  ];
  const outcomeRowsAll = [
    ...many(35, () => outcomeRow(2, { reply_channels: ["email"], political_self_efficacy: "rather_yes" })),
    ...many(35, () => outcomeRow(2, { reply_channels: ["none"], political_self_efficacy: "no" })),
  ];
  const stats = statsFrom(rows);
  const outcomes = [roundStats(2, outcomeRowsAll)];
  const figures = buildPressFigures(stats, outcomes);

  it("Sätze stammen aus dem Objekt und enthalten kein Runde", () => {
    const lines = pressFigureLines(figures);
    expect(lines.join("\n")).toContain("88 %");
    expect(lines.join("\n")).toContain("410 von 467");
    expect(lines.join("\n")).toContain("4.321 Briefentwürfe");
    expect(lines.join("\n")).not.toMatch(/Runde/);
    const publicLines = pressFigureLines(toPublicPressFigures(figures));
    expect(publicLines).toHaveLength(3);
    expect(Object.keys(toPublicPressFigures(figures)).sort()).toEqual(["asOf", "firstLetter", "leadQuote", "letterDrafts"]);
  });

  it("CSV führt dieselben Zahlen wie das Objekt, ohne Runde", () => {
    const keyFigures = buildKeyFigures(stats, outcomes, { averageRating: 4.5, totalCount: 40 });
    const csv = buildPressStatsCsv({
      press: { stats, outcomes, regions: {}, topicSignalCount: 0, keyFigures, pressFigures: figures },
      weekly: { status: "collecting", points: [] },
      filter: DEFAULT_STATS_FILTER,
    });
    expect(csv).not.toMatch(/Runde/);
    // Der CSV-Serializer lässt Zeilen unter 10 Fällen bewusst weg (kleine Zellen).
    const shown = pressFigureEntries(figures).filter((entry) => entry.figure.positive >= 10 && entry.figure.base >= 10);
    expect(shown.length).toBeGreaterThanOrEqual(6);
    for (const entry of shown) {
      const needle = `${entry.title};${entry.figure.period};${entry.figure.positive};${entry.figure.base};${entry.figure.percent ?? ""};`;
      expect(csv).toContain(needle);
    }
    expect(csv).toContain("Briefentwürfe insgesamt, einschließlich Kampagnen;seit dem Start bis Dezember 2026;4321;");
  });
});

describe("kumulierte Wochenpunkte", () => {
  const rows = [
    { day: "2026-09-02", total: 5, campaign: 1 },
    { day: "2026-09-09", total: 10, campaign: 0 },
    { day: "2026-09-16", total: 0, campaign: 0 },
    { day: "2026-09-23", total: 7, campaign: 2 },
    { day: "2026-09-30", total: 3, campaign: 0 },
    { day: "2026-10-12", total: 4, campaign: 0 },
  ];

  it("steigt monoton, nur volle Wochen, ohne laufende und ohne Installationswoche", () => {
    const points = buildCumulativeWeeklyPoints(rows, "2026-10-14");
    expect(points.map((p) => p.key)).toEqual(["2026-09-07", "2026-09-14", "2026-09-21", "2026-09-28", "2026-10-05"]);
    expect(points.map((p) => p.cumulative)).toEqual([15, 15, 22, 25, 25]);
    for (let i = 1; i < points.length; i += 1) expect(points[i].cumulative).toBeGreaterThanOrEqual(points[i - 1].cumulative);
    expect(points.at(-1)?.key).not.toBe("2026-10-12");
  });

  it("liefert ohne Daten keine Punkte", () => {
    expect(buildCumulativeWeeklyPoints([], "2026-10-14")).toEqual([]);
  });
});

describe("getPublicPressFigures", () => {
  it("liefert nur Aggregate plus Wochenpunkte", async () => {
    const { getPressStats } = await import("@/lib/internalStats/getInternalStats");
    const { getCumulativeWeeklyDrafts } = await import("@/lib/internalStats/getWeeklyDrafts");
    const { getPublicPressFigures } = await import("@/lib/internalStats/publicTeaser");
    jest.mocked(getPressStats).mockResolvedValue({
      pressFigures: buildPressFigures(statsFrom(many(40, () => review("rather_yes", "often", "first"))), []),
    } as unknown as Awaited<ReturnType<typeof getPressStats>>);
    jest.mocked(getCumulativeWeeklyDrafts).mockResolvedValue({
      status: "ready",
      points: [{ key: "2026-10-05", label: "KW 41", count: 1, cumulative: 1, detail: "x" }],
    });
    const data = await getPublicPressFigures();
    expect(Object.keys(data ?? {}).sort()).toEqual(["asOf", "firstLetter", "leadQuote", "letterDrafts", "weekly"]);
    expect(data?.leadQuote.percent).toBe(100);
    expect(data?.weekly.points).toHaveLength(1);
  });
});
