import { NextRequest } from "next/server";
import {
  createInternalStatsCookieValue,
  INTERNAL_STATS_COOKIE,
  INTERNAL_STATS_OWNER_COOKIE,
} from "@/lib/internalStats/access";
import {
  aggregateInternalStats,
  DEFAULT_STATS_FILTER,
  type InternalLetterSignalRow,
  type InternalReviewRow,
  type StatsFilter,
} from "@/lib/internalStats/aggregate";
import { aggregateOutcomes, type InternalOutcomeRow } from "@/lib/internalStats/outcomes";
import { buildKeyFigures } from "@/lib/internalStats/keyFigures";
import { buildPressFigures } from "@/lib/internalStats/pressFigures";
import { getInternalStatsWithBaseline, getPressStats } from "@/lib/internalStats/getInternalStats";
import { getWeeklyDrafts, type WeeklyDraftsResult } from "@/lib/internalStats/getWeeklyDrafts";
import { LASTCALL_COHORT, LASTCALL_COHORT_2026_11, sentOutcomeRounds } from "@/lib/rueckmeldung/cohort";
import { shareParts } from "@/lib/internalStats/view";
import {
  buildInternalStatsCsv,
  buildPressStatsCsv,
  CSV_COLUMNS,
  csvExportHref,
} from "@/lib/internalStats/csvExport";

jest.mock("@/lib/internalStats/getInternalStats", () => ({
  getPressStats: jest.fn(),
  getInternalStatsWithBaseline: jest.fn(),
}));
jest.mock("@/lib/internalStats/getWeeklyDrafts", () => ({
  getWeeklyDrafts: jest.fn(),
}));

const FETCHED_AT = "2026-12-01T10:00:00.000Z";
const BOM = "﻿";
const CAMPAIGN_SLUG = "kampagne-zebra";
const CAMPAIGN_TITLE = "Zebra-Kampagne Geheimtitel";
const SECRET_LETTER_ID = "letter-secret-4711";
const SECRET_EMAIL = "geheim.person@example.org";
const SECRET_PLZ = "28195";
const SECRET_KEYWORD = "Pinguinsteuer";
const SECRET_FREE_TEXT = "Geheimer Freitext Pinguin";
const SECRET_NAME = "Erika Musterfrau";

const WEEKLY_READY: WeeklyDraftsResult = {
  status: "ready",
  points: [
    { key: "2026-10-26", label: "KW 44", count: 120 },
    { key: "2026-11-02", label: "KW 45", count: 98 },
    { key: "2026-11-09", label: "KW 46", count: 140 },
    { key: "2026-11-16", label: "KW 47", count: 110 },
  ],
};

function review(overrides: Partial<InternalReviewRow> = {}): InternalReviewRow {
  return {
    letter_id: null,
    created_at: "2026-11-10T10:00:00Z",
    rating: 5,
    letter_sent: true,
    full_feedback_submitted: true,
    feedback_tags: ["sofort_verschickbar"],
    political_self_efficacy: "rather_yes",
    political_powerlessness_frequency: "often",
    debug_payload: { politicalLevel: "Bund", userEmail: SECRET_EMAIL, plz: SECRET_PLZ },
    ...overrides,
  };
}

function ratingReviews(spec: Array<[number, number]>): InternalReviewRow[] {
  const rows: InternalReviewRow[] = [];
  for (const [rating, count] of spec) {
    for (let index = 0; index < count; index += 1) {
      rows.push(
        review({
          rating,
          letter_id: rows.length === 0 ? SECRET_LETTER_ID : null,
          letter_history: "first",
        }),
      );
    }
  }
  return rows;
}

function signal(index: number, overrides: Partial<InternalLetterSignalRow> = {}): InternalLetterSignalRow {
  return {
    letter_id: `letter-signal-${index}`,
    created_at: "2026-11-10T10:00:00Z",
    consented_at: "2026-11-10T10:00:00Z",
    generated_at: "2026-11-10T09:59:00Z",
    topic_categories: ["demokratie_staat"],
    topic_labels: [SECRET_KEYWORD],
    political_level: "Bund",
    bundesland_key: "HB",
    plz_prefix: "28",
    campaign_slug: null,
    letter_number: 1000 + index,
    ...overrides,
  };
}

/** categories: [Oberkategorie, Anzahl][], regions: [Bundesland, Anzahl][] (gleiche Summe). */
function signalRows(
  categories: Array<[string, number]>,
  regions: Array<[string, number]>,
  campaignCount = 0,
): InternalLetterSignalRow[] {
  const categoryList = categories.flatMap(([category, count]) => Array<string>(count).fill(category));
  const regionList = regions.flatMap(([region, count]) => Array<string>(count).fill(region));
  return categoryList.map((category, index) =>
    signal(index, {
      topic_categories: [category],
      bundesland_key: regionList[index] ?? null,
      campaign_slug: index < campaignCount ? CAMPAIGN_SLUG : null,
    }),
  );
}

function outcomeRows(): InternalOutcomeRow[] {
  const rows: InternalOutcomeRow[] = [];
  for (const cohort of [LASTCALL_COHORT, LASTCALL_COHORT_2026_11]) {
    for (let index = 0; index < 50; index += 1) {
      rows.push({
        id: `${cohort}-${index}`,
        cohort,
        created_at: "2026-11-20T08:00:00.000Z",
        completed: true,
        completed_at: "2026-11-21T09:00:00.000Z",
        entry_choice: "yes",
        letter_sent: "handwritten",
        not_sent_reason: null,
        reply_channels: index < 35 ? ["email"] : ["none"],
        reply_addressed: "concrete",
        reply_feeling: "positive_surprise",
        expectation: "answer",
        political_self_efficacy: "rather_yes",
        write_again: index < 20 ? "yes" : index < 32 ? "already_did" : "maybe",
        body: SECRET_FREE_TEXT,
        consent: true,
        display_name: SECRET_NAME,
        call_ok: true,
      });
    }
  }
  return rows;
}

type PressFixtureOptions = {
  reviews?: InternalReviewRow[];
  signals?: InternalLetterSignalRow[];
  filter?: StatsFilter;
};

function pressFixture({ reviews, signals, filter = DEFAULT_STATS_FILTER }: PressFixtureOptions = {}) {
  const reviewRows = reviews ?? ratingReviews([[5, 40], [4, 12], [2, 6], [1, 5], [3, 3]]);
  const signalList =
    signals ??
    signalRows(
      [["demokratie_staat", 40], ["bildung", 6], ["wohnen_bauen", 5]],
      [["HB", 28], ["BY", 12], ["NI", 6], ["HH", 5]],
      12,
    );
  const labels = { [CAMPAIGN_SLUG]: CAMPAIGN_TITLE };
  const stats = aggregateInternalStats(reviewRows, 5000, FETCHED_AT, signalList, filter, labels);
  const globalStats = aggregateInternalStats(reviewRows, 5000, FETCHED_AT, signalList, DEFAULT_STATS_FILTER, labels);
  const rows = outcomeRows();
  const outcomes = sentOutcomeRounds().map((round) => aggregateOutcomes(rows, reviewRows, round, FETCHED_AT));
  return {
    stats,
    outcomes,
    regions: stats.letterSignals.bundeslandCounts,
    topicSignalCount: stats.letterSignals.signalCount,
    keyFigures: buildKeyFigures(globalStats, outcomes, { averageRating: 4.6, totalCount: 66 }),
    pressFigures: buildPressFigures(globalStats, outcomes),
    reviewRows,
    signalList,
  };
}

function dataRows(csv: string): string[][] {
  const lines = csv.replace(BOM, "").split("\r\n");
  const headerIndex = lines.indexOf(CSV_COLUMNS.join(";"));
  const rows: string[][] = [];
  for (let index = headerIndex + 1; index < lines.length && lines[index] !== ""; index += 1) {
    rows.push(lines[index].split(";"));
  }
  return rows;
}

function pressRequest(query = "", cookie?: string) {
  return new NextRequest(`https://brief-nach-berlin.de/stats/export${query}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("press CSV builder", () => {
  it("starts with BOM, a Stand and filter line, an empty line and the fixed header; uses CRLF", () => {
    const { reviewRows, signalList, ...press } = pressFixture();
    void reviewRows;
    void signalList;
    const csv = buildPressStatsCsv({ press, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER });
    expect(csv.startsWith(BOM)).toBe(true);
    const lines = csv.replace(BOM, "").split("\r\n");
    expect(lines[0]).toContain("Stand 01.12.2026");
    expect(lines[0]).toContain("Filter: keine");
    expect(lines[1]).toBe("");
    expect(lines[2]).toBe("Bereich;Kennzahl;Gruppe;Anzahl;Basis;Anteil (%);Wert");
    expect(CSV_COLUMNS).toHaveLength(7);
    expect(csv.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(csv).toContain("Quelle: Brief-nach-Berlin");
    expect(csv).toContain("Gruppen unter 10 Antworten");
    expect(csv).not.toContain("—");
  });

  it("names the active filters on line 1", () => {
    const filter: StatsFilter = { timeRange: 30, source: { kind: "free" }, bundesland: "HB" };
    const { reviewRows, signalList, ...press } = pressFixture({ filter });
    void reviewRows;
    void signalList;
    const csv = buildPressStatsCsv({ press, weekly: WEEKLY_READY, filter });
    const first = csv.replace(BOM, "").split("\r\n")[0];
    expect(first).toContain("letzte 30 Tage");
    expect(first).toContain("freie Anliegen");
    expect(first).toContain("Bremen");
  });

  it("keeps every Anzahl and Basis cell empty or at least 10, also with small groups", () => {
    const { reviewRows, signalList, ...press } = pressFixture({
      signals: signalRows(
        [["demokratie_staat", 40], ["bildung", 6], ["wohnen_bauen", 5], ["kultur_sport", 3]],
        [["HB", 28], ["BY", 12], ["NI", 6], ["HH", 5], ["SN", 3]].slice(0, 5) as Array<[string, number]>,
      ),
    });
    void reviewRows;
    void signalList;
    const csv = buildPressStatsCsv({ press, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER });
    const rows = dataRows(csv);
    expect(rows.length).toBeGreaterThan(5);
    for (const row of rows) {
      expect(row).toHaveLength(7);
      for (const cell of [row[3], row[4]]) {
        if (cell === "") continue;
        expect(cell).toMatch(/^\d+$/);
        expect(Number(cell)).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("merges categories of 6 and 5 into one Weitere row with 11", () => {
    const { reviewRows, signalList, ...press } = pressFixture();
    void reviewRows;
    void signalList;
    const rows = dataRows(buildPressStatsCsv({ press, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER }));
    const themen = rows.filter((row) => row[0] === "Themen");
    const groups = themen.map((row) => row[2]);
    expect(groups).not.toContain("Bildung");
    expect(groups).not.toContain("Wohnen & Bauen");
    const merged = themen.filter((row) => row[2] === "Weitere (zusammengefasst)");
    expect(merged).toHaveLength(1);
    expect(merged[0][3]).toBe("11");
    const regions = rows.filter((row) => row[0] === "Bundesländer");
    const mergedRegion = regions.filter((row) => row[2] === "Weitere (zusammengefasst)");
    expect(mergedRegion).toHaveLength(1);
    expect(mergedRegion[0][3]).toBe("11");
  });

  it("drops merged groups that stay below 10 and writes no rows for a base below 10", () => {
    const { reviewRows, signalList, ...press } = pressFixture({
      signals: signalRows([["demokratie_staat", 6], ["bildung", 2]], [["HB", 8]]),
    });
    void reviewRows;
    void signalList;
    const rows = dataRows(buildPressStatsCsv({ press, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER }));
    expect(rows.filter((row) => row[0] === "Themen" && row[1].startsWith("Oberkategorie"))).toHaveLength(0);
    expect(rows.filter((row) => row[0] === "Bundesländer")).toHaveLength(0);
  });

  it("shows the share like the page from 30 answers and no share below", () => {
    const large = pressFixture();
    const largeRows = dataRows(
      buildPressStatsCsv({
        press: large,
        weekly: WEEKLY_READY,
        filter: DEFAULT_STATS_FILTER,
      }),
    );
    const top = largeRows.find((row) => row[0] === "Themen" && row[2] === "Demokratie & Staat");
    expect(top?.[3]).toBe("40");
    expect(top?.[5]).toBe(shareParts(40, large.topicSignalCount).shareText);

    const small = pressFixture({
      signals: signalRows([["demokratie_staat", 12], ["bildung", 13]], [["HB", 25]]),
    });
    const smallRows = dataRows(
      buildPressStatsCsv({ press: small, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER }),
    );
    const smallTop = smallRows.find((row) => row[0] === "Themen" && row[2] === "Bildung");
    expect(smallTop?.[3]).toBe("13");
    expect(smallTop?.[5]).toBe("");
  });

  it("writes the weekly drafts and omits them when not ready", () => {
    const fixture = pressFixture();
    const ready = dataRows(buildPressStatsCsv({ press: fixture, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER }));
    expect(ready.filter((row) => row[0] === "Entwürfe pro Woche")).toHaveLength(4);
    const missing = dataRows(
      buildPressStatsCsv({
        press: fixture,
        weekly: { status: "collecting", points: [] },
        filter: DEFAULT_STATS_FILTER,
      }),
    );
    expect(missing.filter((row) => row[0] === "Entwürfe pro Woche")).toHaveLength(0);
  });

  it("never contains planted identifying or free-text values", () => {
    const fixture = pressFixture();
    const csv = buildPressStatsCsv({ press: fixture, weekly: WEEKLY_READY, filter: DEFAULT_STATS_FILTER });
    for (const forbidden of [
      CAMPAIGN_TITLE,
      CAMPAIGN_SLUG,
      SECRET_KEYWORD,
      SECRET_LETTER_ID,
      "letter-signal",
      SECRET_FREE_TEXT,
      SECRET_NAME,
      SECRET_EMAIL,
      SECRET_PLZ,
      "@",
      "PLZ",
    ]) {
      expect(csv).not.toContain(forbidden);
    }
  });

  it("builds the export link from the page query", () => {
    const query = { zeitraum: "30", quelle: "free", kampagne: null, bundesland: "HB", ansicht: "absolut" };
    expect(csvExportHref(query, "/stats/export")).toBe("/stats/export?zeitraum=30&quelle=free&bundesland=HB");
    expect(csvExportHref({ ...query, zeitraum: null, quelle: null, bundesland: null }, "/stats/export")).toBe(
      "/stats/export",
    );
  });
});

describe("GET /stats/export", () => {
  const originalPress = process.env.INTERNAL_STATS_PASSWORD;
  const originalOwner = process.env.INTERNAL_STATS_OWNER_PASSWORD;
  let GET: typeof import("@/app/stats/export/route").GET;
  const pressCookie = () => `${INTERNAL_STATS_COOKIE}=${createInternalStatsCookieValue("press-pw")}`;

  beforeAll(async () => {
    process.env.INTERNAL_STATS_PASSWORD = "press-pw";
    process.env.INTERNAL_STATS_OWNER_PASSWORD = "owner-pw";
    ({ GET } = await import("@/app/stats/export/route"));
  });

  afterAll(() => {
    if (originalPress === undefined) delete process.env.INTERNAL_STATS_PASSWORD;
    else process.env.INTERNAL_STATS_PASSWORD = originalPress;
    if (originalOwner === undefined) delete process.env.INTERNAL_STATS_OWNER_PASSWORD;
    else process.env.INTERNAL_STATS_OWNER_PASSWORD = originalOwner;
  });

  beforeEach(() => {
    jest.mocked(getPressStats).mockReset();
    jest.mocked(getWeeklyDrafts).mockReset();
    const { reviewRows, signalList, ...press } = pressFixture();
    void reviewRows;
    void signalList;
    jest.mocked(getPressStats).mockResolvedValue(press);
    jest.mocked(getWeeklyDrafts).mockResolvedValue(WEEKLY_READY);
  });

  it("answers 401 before reading any data when the cookie is missing or wrong", async () => {
    const missing = await GET(pressRequest());
    expect(missing.status).toBe(401);
    const wrong = await GET(pressRequest("", `${INTERNAL_STATS_COOKIE}=nope`));
    expect(wrong.status).toBe(401);
    expect(getPressStats).not.toHaveBeenCalled();
    expect(getWeeklyDrafts).not.toHaveBeenCalled();
    expect(missing.headers.get("cache-control")).toBe("no-store");
  });

  it("returns the BOM-prefixed CSV with download headers for a valid press cookie", async () => {
    const response = await GET(pressRequest("?zeitraum=30&quelle=free", pressCookie()));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/csv; charset=utf-8/i);
    expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="[^"]+\.csv"$/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(jest.mocked(getPressStats)).toHaveBeenCalledWith({
      timeRange: 30,
      source: { kind: "free" },
      bundesland: null,
    });
    expect(jest.mocked(getWeeklyDrafts)).toHaveBeenCalledWith(30, true);
  });

  it("answers 400 for a campaign filter and does not read data", async () => {
    const response = await GET(pressRequest("?quelle=campaign", pressCookie()));
    expect(response.status).toBe(400);
    expect(getPressStats).not.toHaveBeenCalled();
  });

  it("keeps campaign internals out with manipulated filters and a press cookie", async () => {
    for (const query of [
      `?quelle=campaign&kampagne=${CAMPAIGN_SLUG}`,
      "?quelle=campaign&kampagne=../../etc",
      "?quelle=campaign&bundesland=XX&ansicht=absolut",
    ]) {
      const response = await GET(pressRequest(query, pressCookie()));
      expect(response.status).toBe(400);
      expect(await response.text()).not.toContain(CAMPAIGN_TITLE);
    }
    expect(getPressStats).not.toHaveBeenCalled();

    const manipulated = await GET(
      pressRequest(`?quelle=all&kampagne=${CAMPAIGN_SLUG}&bundesland=Nirgendwo&ansicht=absolut`, pressCookie()),
    );
    expect(manipulated.status).toBe(200);
    expect(jest.mocked(getPressStats)).toHaveBeenCalledWith({
      timeRange: "all",
      source: { kind: "all" },
      bundesland: null,
    });
    const body = await manipulated.text();
    for (const secret of [CAMPAIGN_TITLE, CAMPAIGN_SLUG, SECRET_LETTER_ID, SECRET_EMAIL, SECRET_PLZ, SECRET_KEYWORD, SECRET_FREE_TEXT, SECRET_NAME]) {
      expect(body).not.toContain(secret);
    }
    expect(body).not.toMatch(/Runde/);
  });

  it("answers 503 when the read fails", async () => {
    jest.mocked(getPressStats).mockRejectedValue(new Error("down"));
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await GET(pressRequest("", pressCookie()));
    spy.mockRestore();
    expect(response.status).toBe(503);
  });
});

function internalFixture(
  options: {
    reviews?: InternalReviewRow[];
    signals?: InternalLetterSignalRow[];
    labels?: Record<string, string>;
    filter?: StatsFilter;
  } = {},
) {
  const reviews = options.reviews ?? ratingReviews([[5, 40], [4, 12], [2, 6], [1, 5], [3, 3]]);
  const signals =
    options.signals ??
    signalRows(
      [["demokratie_staat", 40], ["bildung", 6], ["wohnen_bauen", 5]],
      [["HB", 28], ["BY", 12], ["NI", 6], ["HH", 5]],
      12,
    );
  const labels = options.labels ?? { [CAMPAIGN_SLUG]: CAMPAIGN_TITLE };
  const filter = options.filter ?? DEFAULT_STATS_FILTER;
  const stats = aggregateInternalStats(reviews, 5000, FETCHED_AT, signals, filter, labels);
  const rows = outcomeRows();
  const outcomes = sentOutcomeRounds().map((round) => aggregateOutcomes(rows, reviews, round, FETCHED_AT));
  return { stats, outcomes, filter };
}

function bereiche(rows: string[][]): string[] {
  return [...new Set(rows.map((row) => row[0].replace(/:.*$/, "")))];
}

describe("internal CSV builder", () => {
  it("exports only the requested part and all four parts in page order", () => {
    const { stats, outcomes, filter } = internalFixture();
    const themen = dataRows(buildInternalStatsCsv({ stats, outcomes, filter, part: "themen" }));
    expect(bereiche(themen)).toEqual(["Themensignale"]);
    const alle = dataRows(buildInternalStatsCsv({ stats, outcomes, filter, part: null }));
    expect(bereiche(alle)).toEqual(["Briefe", "Bewertungen", "Rückmeldungen", "Themensignale"]);
    const briefe = dataRows(buildInternalStatsCsv({ stats, outcomes, filter, part: "briefe" }));
    expect(bereiche(briefe)).toEqual(["Briefe"]);
    expect(briefe[0][3]).toBe("5000");
  });

  it("merges small star groups into Weitere and keeps the total equal to the page", () => {
    const { stats, outcomes, filter } = internalFixture();
    const rows = dataRows(buildInternalStatsCsv({ stats, outcomes, filter, part: "bewertungen" }));
    const stars = rows.filter((row) => row[1] === "Sterne");
    expect(stars.map((row) => [row[2], row[3]])).toEqual([
      ["5 Sterne", "40"],
      ["4 Sterne", "12"],
      ["Weitere (zusammengefasst)", "14"],
    ]);
    const total = rows.find((row) => row[1] === "Bewertungen insgesamt");
    expect(total?.[3]).toBe(String(stats.reviewCount));
    expect(stats.reviewCount).toBe(66);
    const average = rows.find((row) => row[1] === "Durchschnittliche Sterne");
    expect(average?.[6]).toMatch(/^\d,\d$/);
  });

  it("writes no Altersgruppe rows below 10 answers and rows from 10", () => {
    const base = ratingReviews([[5, 40], [4, 12], [2, 6], [1, 5], [3, 3]]);
    const few = base.map((row, index) => (index < 7 ? { ...row, age_group: "30_44" } : row));
    const small = internalFixture({ reviews: few });
    const smallRows = dataRows(
      buildInternalStatsCsv({ stats: small.stats, outcomes: small.outcomes, filter: small.filter, part: "bewertungen" }),
    );
    expect(smallRows.filter((row) => row[1] === "Altersgruppe")).toHaveLength(0);

    const many = base.map((row, index) => (index < 12 ? { ...row, age_group: "30_44" } : row));
    const large = internalFixture({ reviews: many });
    const largeRows = dataRows(
      buildInternalStatsCsv({ stats: large.stats, outcomes: large.outcomes, filter: large.filter, part: "bewertungen" }),
    );
    expect(largeRows.filter((row) => row[1] === "Altersgruppe").map((row) => row[3])).toEqual(["12"]);
  });

  it("lists campaigns from 10 signals by title and escapes spreadsheet formulas and delimiters", () => {
    const signals = [
      ...Array.from({ length: 12 }, (_, index) => signal(index, { campaign_slug: "kampagne-a" })),
      ...Array.from({ length: 11 }, (_, index) => signal(100 + index, { campaign_slug: "kampagne-b" })),
      ...Array.from({ length: 6 }, (_, index) => signal(200 + index, { campaign_slug: "kampagne-c" })),
      ...Array.from({ length: 20 }, (_, index) => signal(300 + index)),
    ];
    const { stats, outcomes, filter } = internalFixture({
      signals,
      labels: {
        "kampagne-a": '=HYPERLINK("x")',
        "kampagne-b": "Titel; mit Semikolon",
        "kampagne-c": "Kleine Kampagne",
      },
    });
    const csv = buildInternalStatsCsv({ stats, outcomes, filter, part: "themen" });
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Titel; mit Semikolon"');
    expect(csv).not.toContain("Kleine Kampagne");
    expect(csv).toContain("Freie Anliegen");
    const sourceRows = csv.split("\r\n").filter((line) => line.includes("Quelle der Themensignale"));
    expect(sourceRows.some((line) => line.includes(";Weitere (zusammengefasst);"))).toBe(false);
  });

  it("keeps every Anzahl and Basis cell empty or at least 10 for all parts", () => {
    const { stats, outcomes, filter } = internalFixture();
    const rows = dataRows(buildInternalStatsCsv({ stats, outcomes, filter, part: null }));
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      for (const value of [row[3], row[4]]) {
        if (value === "") continue;
        expect(Number(value)).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("never contains planted identifying or free-text values", () => {
    const { stats, outcomes, filter } = internalFixture();
    const csv = buildInternalStatsCsv({ stats, outcomes, filter, part: null });
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.replace(BOM, "").split("\r\n")[2]).toBe(CSV_COLUMNS.join(";"));
    for (const forbidden of [
      CAMPAIGN_SLUG,
      SECRET_KEYWORD,
      SECRET_LETTER_ID,
      "letter-signal",
      SECRET_FREE_TEXT,
      SECRET_NAME,
      SECRET_EMAIL,
      SECRET_PLZ,
      "@",
      "PLZ",
    ]) {
      expect(csv).not.toContain(forbidden);
    }
  });
});

describe("GET /stats/intern/export", () => {
  const originalPress = process.env.INTERNAL_STATS_PASSWORD;
  const originalOwner = process.env.INTERNAL_STATS_OWNER_PASSWORD;
  let GET: typeof import("@/app/stats/intern/export/route").GET;
  const ownerCookie = () => `${INTERNAL_STATS_OWNER_COOKIE}=${createInternalStatsCookieValue("owner-pw")}`;
  const pressCookie = () => `${INTERNAL_STATS_COOKIE}=${createInternalStatsCookieValue("press-pw")}`;
  const request = (query = "", cookie?: string) =>
    new NextRequest(`https://brief-nach-berlin.de/stats/intern/export${query}`, {
      headers: cookie ? { cookie } : {},
    });

  beforeAll(async () => {
    process.env.INTERNAL_STATS_PASSWORD = "press-pw";
    process.env.INTERNAL_STATS_OWNER_PASSWORD = "owner-pw";
    ({ GET } = await import("@/app/stats/intern/export/route"));
  });

  afterAll(() => {
    if (originalPress === undefined) delete process.env.INTERNAL_STATS_PASSWORD;
    else process.env.INTERNAL_STATS_PASSWORD = originalPress;
    if (originalOwner === undefined) delete process.env.INTERNAL_STATS_OWNER_PASSWORD;
    else process.env.INTERNAL_STATS_OWNER_PASSWORD = originalOwner;
  });

  beforeEach(() => {
    jest.mocked(getInternalStatsWithBaseline).mockReset();
    const { stats, outcomes } = internalFixture();
    jest.mocked(getInternalStatsWithBaseline).mockResolvedValue({ stats, baseline: null, outcomes });
  });

  it("answers 401 without a cookie and with the press cookie alone, before any read", async () => {
    expect((await GET(request("?teil=themen"))).status).toBe(401);
    expect((await GET(request("?teil=themen", pressCookie()))).status).toBe(401);
    expect(getInternalStatsWithBaseline).not.toHaveBeenCalled();
  });

  it("answers 400 for an unknown part and does not read data", async () => {
    const response = await GET(request("?teil=unsinn", ownerCookie()));
    expect(response.status).toBe(400);
    expect(getInternalStatsWithBaseline).not.toHaveBeenCalled();
  });

  it("returns the BOM-prefixed CSV with the part in the filename and passes the filters on", async () => {
    const response = await GET(request("?teil=bewertungen&zeitraum=90&quelle=free", ownerCookie()));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^text\/csv; charset=utf-8/i);
    expect(response.headers.get("content-disposition")).toMatch(/filename="brief-nach-berlin-intern-bewertungen-\d{4}-\d{2}-\d{2}\.csv"/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(jest.mocked(getInternalStatsWithBaseline)).toHaveBeenCalledWith({
      timeRange: 90,
      source: { kind: "free" },
      bundesland: null,
    });
  });

  it("exports all parts without teil", async () => {
    const response = await GET(request("", ownerCookie()));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("-alle-");
  });
});
