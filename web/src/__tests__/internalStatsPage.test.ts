import { renderToStaticMarkup } from "react-dom/server";
import {
  createInternalStatsCookieValue,
  INTERNAL_STATS_OWNER_COOKIE,
} from "@/lib/internalStats/access";
import {
  aggregateInternalStats,
  type InternalReviewRow,
} from "@/lib/internalStats/aggregate";
import { aggregateOutcomes, type InternalOutcomeRow } from "@/lib/internalStats/outcomes";
import { getInternalStatsWithBaseline } from "@/lib/internalStats/getInternalStats";
import { LASTCALL_COHORT, LASTCALL_COHORT_2026_11, sentOutcomeRounds } from "@/lib/rueckmeldung/cohort";

jest.mock("@/lib/internalStats/getInternalStats", () => ({
  getInternalStatsWithBaseline: jest.fn(),
}));
jest.mock("@/lib/internalStats/getWeeklyDrafts", () => ({
  getDraftOverview: jest.fn(async () => ({
    cumulative: { status: "collecting", points: [] },
    growth: null,
    weekly: { status: "collecting", points: [] },
  })),
}));
let ownerCookie = true;
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      ownerCookie && name === INTERNAL_STATS_OWNER_COOKIE
        ? { value: createInternalStatsCookieValue("owner-pw") }
        : undefined,
  }),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn() }),
  redirect: jest.fn(),
}));

const FETCHED_AT = "2026-11-03T10:00:00.000Z";

function review(overrides: Partial<InternalReviewRow> = {}): InternalReviewRow {
  return {
    letter_id: null,
    created_at: "2026-10-01T10:00:00Z",
    rating: 5,
    letter_sent: true,
    full_feedback_submitted: true,
    feedback_tags: ["klingt_nicht_nach_mir", "sofort_verschickbar"],
    political_self_efficacy: "rather_yes",
    political_powerlessness_frequency: "often",
    debug_payload: { politicalLevel: "Bund" },
    ...overrides,
  };
}

function outcome(overrides: Partial<InternalOutcomeRow> = {}): InternalOutcomeRow {
  return {
    cohort: LASTCALL_COHORT,
    created_at: "2026-10-14T08:00:00.000Z",
    completed: true,
    completed_at: "2026-10-15T09:00:00.000Z",
    entry_choice: "yes",
    letter_sent: "handwritten",
    not_sent_reason: null,
    reply_channels: ["email"],
    reply_addressed: "concrete",
    reply_feeling: "positive_surprise",
    expectation: "answer",
    political_self_efficacy: "rather_yes",
    write_again: "yes",
    body: "Danke",
    consent: true,
    display_name: null,
    call_ok: false,
    ...overrides,
  };
}

describe("InternalStatsPage", () => {
  const originalPassword = process.env.INTERNAL_STATS_OWNER_PASSWORD;
  const originalPressPassword = process.env.INTERNAL_STATS_PASSWORD;
  beforeAll(() => {
    process.env.INTERNAL_STATS_OWNER_PASSWORD = "owner-pw";
    process.env.INTERNAL_STATS_PASSWORD = "press-pw";
  });
  afterAll(() => {
    if (originalPassword === undefined) delete process.env.INTERNAL_STATS_OWNER_PASSWORD;
    else process.env.INTERNAL_STATS_OWNER_PASSWORD = originalPassword;
    if (originalPressPassword === undefined) delete process.env.INTERNAL_STATS_PASSWORD;
    else process.env.INTERNAL_STATS_PASSWORD = originalPressPassword;
  });

  async function render(searchParams: Record<string, string> = {}) {
    const reviews = Array.from({ length: 40 }, () => review());
    const rows = Array.from({ length: 40 }, (_, index) => outcome({ id: index + 1 }));
    const stats = aggregateInternalStats(reviews, 500, FETCHED_AT);
    const outcomes = sentOutcomeRounds().map((round) => aggregateOutcomes(rows, reviews, round, FETCHED_AT));
    jest.mocked(getInternalStatsWithBaseline).mockResolvedValue({ stats, baseline: null, outcomes });
    const { default: Page } = await import("@/app/stats/intern/page");
    return renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve(searchParams) }),
    );
  }

  it("groups the page into five areas in the agreed order with a matching SectionNav", async () => {
    const html = await render();
    const order = ["ueberblick", "menschen", "wirkung", "nach-dem-brief", "produkt"];
    const positions = order.map((id) => html.indexOf(`<section id="${id}"`));
    expect(positions.every((pos) => pos >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const id of order) expect(html).toContain(`href="#${id}"`);
    for (const label of ["Überblick", "Menschen", "Wirkung", "Nach dem Brief", "Produkt"]) {
      expect(html).toContain(`>${label}</a>`);
    }
    // alte Sprungziele bleiben als Ankerziele erreichbar
    for (const id of ["themen", "verlauf", "alter", "erstschreiber", "feedback", "definitionen", "exporte"]) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it("keeps core figures visible and moves detail blocks into closed details", async () => {
    const html = await render();
    expect(html).toContain("Bei den Schreibenden");
    expect(html).toContain("In der Politik");
    expect(html).toContain("Frage zu Handlungsfähigkeit anzeigen");
    expect(html).toContain("Aus der Ohnmacht ins Handeln");
    expect(html).toContain("Bei Bedarf öffnen");
    expect(html).toContain("Briefentwürfe insgesamt");
    expect(html).toContain("bundesweit");
    expect(html).not.toMatch(/<details[^>]*\sopen[\s>]/);
    expect(html).not.toContain("NaN");
  });

  it("offers all four CSV exports with the current filter and keeps free texts in the product area only", async () => {
    const html = await render();
    const exports = [...html.matchAll(/href="(\/stats\/intern\/export[^"]*)"/g)].map((m) => m[1]);
    expect(exports).toHaveLength(4);
    for (const part of ["rueckmeldungen", "themen", "briefe", "bewertungen"]) {
      expect(exports.some((href) => href.includes(`teil=${part}`))).toBe(true);
    }
    const produkt = html.indexOf('<section id="produkt"');
    const freeTexts = [...html.matchAll(/Alle Antworten \(/g)].map((m) => m.index ?? -1);
    expect(freeTexts.length).toBeGreaterThan(0);
    expect(freeTexts.every((pos) => pos > produkt)).toBe(true);
    expect(html.indexOf("Danke")).toBeGreaterThan(produkt);
  });

  it("shows the region selection chip and a one-click reset when a Bundesland is filtered", async () => {
    const html = await render({ bundesland: "HB" });
    expect(html).toContain("Auswahl aufheben: Bremen");
    expect(html).toContain("Häufigste Themen · Bremen");
    expect(html).toMatch(/<a aria-label="Auswahl aufheben: Bremen"[^>]*href="\/stats\/intern(\?[^"]*)?"/);
    expect(html).not.toMatch(/Auswahl aufheben: Bremen"[^>]*href="[^"]*bundesland=/);
  });

  it("shows no internal content without the owner cookie", async () => {
    ownerCookie = false;
    try {
      const { default: Page } = await import("@/app/stats/intern/page");
      const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
      expect(html).toContain("Internes Passwort");
      for (const forbidden of ["Briefentwürfe insgesamt", "Alle Antworten", "Export (CSV)", "Bei Bedarf öffnen", "Nachbefragungen"]) {
        expect(html).not.toContain(forbidden);
      }
    } finally {
      ownerCookie = true;
    }
  });

  it("renders printed, email and the old typed value for the sent November round without NaN", async () => {
    const reviews = Array.from({ length: 40 }, () => review());
    const rows = [
      outcome({ id: 1, cohort: LASTCALL_COHORT_2026_11, letter_sent: "printed" }),
      outcome({ id: 2, cohort: LASTCALL_COHORT_2026_11, letter_sent: "email" }),
      outcome({ id: 3, cohort: LASTCALL_COHORT, letter_sent: "typed" }),
    ];
    const stats = aggregateInternalStats(reviews, 500, FETCHED_AT);
    const outcomes = sentOutcomeRounds().map((round) =>
      aggregateOutcomes(rows, reviews, round, "2026-11-25T10:00:00.000Z"),
    );
    jest.mocked(getInternalStatsWithBaseline).mockResolvedValue({ stats, baseline: null, outcomes });
    const { default: Page } = await import("@/app/stats/intern/page");
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Getippt und ausgedruckt");
    expect(html).toContain("Per E-Mail");
    expect(html).toContain("alter Wert");
    expect(html).toContain("Runde November 2026");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Invalid Date");
  });

  it("renders the level table for known levels and hides empty groups", async () => {
    const reviews = Array.from({ length: 40 }, () => review());
    const rows = [
      outcome({ id: 1, cohort: LASTCALL_COHORT_2026_11, letter_levels: ["Kommune"] }),
      outcome({ id: 2, cohort: LASTCALL_COHORT_2026_11, letter_levels: ["Bund", "Land"] }),
      outcome({ id: 3, cohort: LASTCALL_COHORT_2026_11, letter_levels: null }),
    ];
    const stats = aggregateInternalStats(reviews, 500, FETCHED_AT);
    const outcomes = sentOutcomeRounds().map((round) =>
      aggregateOutcomes(rows, reviews, round, "2026-11-25T10:00:00.000Z"),
    );
    jest.mocked(getInternalStatsWithBaseline).mockResolvedValue({ stats, baseline: null, outcomes });
    const { default: Page } = await import("@/app/stats/intern/page");
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Nach Ebene des Briefs");
    expect(html).toContain(">Kommune<");
    expect(html).toContain("Mehrere Ebenen");
    expect(html).toContain(">Unbekannt<");
    expect(html).not.toContain(">Bund<");
    expect(html).not.toContain(">Land<");
    expect(html).not.toContain("NaN");
  });

  it("shows an empty state when no level is known for a round", async () => {
    const reviews = Array.from({ length: 40 }, () => review());
    const rows = [outcome({ id: 1, cohort: LASTCALL_COHORT_2026_11, letter_levels: null })];
    const stats = aggregateInternalStats(reviews, 500, FETCHED_AT);
    const outcomes = sentOutcomeRounds().map((round) =>
      aggregateOutcomes(rows, reviews, round, "2026-11-25T10:00:00.000Z"),
    );
    jest.mocked(getInternalStatsWithBaseline).mockResolvedValue({ stats, baseline: null, outcomes });
    const { default: Page } = await import("@/app/stats/intern/page");
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Für diese Runde ist noch keine Ebene bekannt.");
    expect(html).not.toContain("Nach Ebene des Briefs");
  });

  it("uses the tag labels users see and renders no featured quotes without a list", async () => {
    const html = await render();
    expect(html).toContain("Klingt zu sehr nach KI");
    expect(html).not.toContain("Klingt nicht nach mir");
    expect(html).not.toContain(">Stimmen<");
  });
});
