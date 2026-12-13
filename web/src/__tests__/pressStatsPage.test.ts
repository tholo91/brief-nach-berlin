import { createInternalStatsCookieValue, INTERNAL_STATS_COOKIE } from "@/lib/internalStats/access";
import { getPressStats } from "@/lib/internalStats/getInternalStats";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ unstable_cache: (fn: (...args: unknown[]) => unknown) => fn }));
jest.mock("@/lib/internalStats/getInternalStats", () => ({ getPressStats: jest.fn() }));
jest.mock("@/lib/internalStats/getWeeklyDrafts", () => ({
  getWeeklyDrafts: jest.fn(async () => ({ status: "collecting", points: [] })),
  getCumulativeWeeklyDrafts: jest.fn(async () => ({ status: "unavailable", points: [] })),
}));
jest.mock("@/lib/reviews/getPublicReviews", () => ({ getPublicReviews: jest.fn(async () => []) }));
jest.mock("@/components/internalStats/PressStatsDashboard", () => ({ PressStatsDashboard: () => null }));
jest.mock("@/components/internalStats/PublicStatsLanding", () => ({ PublicStatsLanding: () => null }));

const redirect = jest.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
jest.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === INTERNAL_STATS_COOKIE ? { value: createInternalStatsCookieValue("press-pw") } : undefined,
  }),
}));

describe("/stats with a press cookie and manipulated filters", () => {
  const original = process.env.INTERNAL_STATS_PASSWORD;
  beforeAll(() => {
    process.env.INTERNAL_STATS_PASSWORD = "press-pw";
  });
  afterAll(() => {
    if (original === undefined) delete process.env.INTERNAL_STATS_PASSWORD;
    else process.env.INTERNAL_STATS_PASSWORD = original;
  });
  beforeEach(() => {
    jest.mocked(getPressStats).mockReset();
    redirect.mockClear();
  });

  it("sends quelle=campaign to the owner area before reading any press data", async () => {
    const { default: Page } = await import("@/app/stats/page");
    await expect(
      Page({ searchParams: Promise.resolve({ quelle: "campaign", kampagne: "kampagne-zebra", ansicht: "absolut" }) }),
    ).rejects.toThrow(/^REDIRECT:\/stats\/intern\?/);
    expect(getPressStats).not.toHaveBeenCalled();
  });

  it("ignores unknown Bundesländer, kampagne without campaign source and ansicht", async () => {
    jest.mocked(getPressStats).mockResolvedValue(null as never);
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { default: Page } = await import("@/app/stats/page");
    await Page({ searchParams: Promise.resolve({ bundesland: "Narnia", kampagne: "kampagne-zebra", ansicht: "absolut" }) });
    expect(getPressStats).toHaveBeenCalledWith({ timeRange: "all", source: { kind: "all" }, bundesland: null });
    spy.mockRestore();
  });
});
