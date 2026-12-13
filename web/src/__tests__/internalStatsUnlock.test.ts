import { NextRequest } from "next/server";
import {
  isInternalStatsCookieValid,
  isInternalStatsOwnerCookieValid,
} from "@/lib/internalStats/access";

describe("stats password unlock route", () => {
  const originalPress = process.env.INTERNAL_STATS_PASSWORD;
  const originalOwner = process.env.INTERNAL_STATS_OWNER_PASSWORD;
  let GET: typeof import("@/app/stats/unlock/route").GET;
  let POST: typeof import("@/app/stats/unlock/route").POST;

  beforeAll(async () => {
    ({ GET, POST } = await import("@/app/stats/unlock/route"));
  });

  beforeEach(() => {
    process.env.INTERNAL_STATS_PASSWORD = "press horse";
    process.env.INTERNAL_STATS_OWNER_PASSWORD = "owner horse";
  });

  afterAll(() => {
    if (originalPress === undefined) delete process.env.INTERNAL_STATS_PASSWORD;
    else process.env.INTERNAL_STATS_PASSWORD = originalPress;
    if (originalOwner === undefined) delete process.env.INTERNAL_STATS_OWNER_PASSWORD;
    else process.env.INTERNAL_STATS_OWNER_PASSWORD = originalOwner;
  });

  const post = (body: URLSearchParams) =>
    POST(new NextRequest("https://brief-nach-berlin.de/stats/unlock", { method: "POST", body }));
  const pw = (password: string) => post(new URLSearchParams({ password }));

  it("rejects password-bearing GET requests", () => {
    const response = GET();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("press password goes to /stats with only the press cookie", async () => {
    const response = await pw("press horse");

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/stats");
    expect(isInternalStatsCookieValid(response.cookies.get("bnb_stats_access")?.value, "press horse")).toBe(true);
    expect(response.cookies.get("bnb_stats_owner_access")).toBeUndefined();
    expect(response.cookies.getAll()).toHaveLength(1);
  });

  it("owner password goes to /stats/intern with only the owner cookie", async () => {
    const response = await pw("owner horse");

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/stats/intern");
    const cookie = response.cookies.get("bnb_stats_owner_access");
    expect(isInternalStatsOwnerCookieValid(cookie?.value, "owner horse", "press horse")).toBe(true);
    expect(cookie?.path).toBe("/stats/intern");
    expect(cookie?.maxAge).toBe(28800);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(response.cookies.get("bnb_stats_access")).toBeUndefined();
    expect(response.cookies.getAll()).toHaveLength(1);
  });

  it.each([
    ["wrong password", new URLSearchParams({ password: "nope" })],
    ["empty password", new URLSearchParams({ password: "" })],
    ["missing field", new URLSearchParams({ other: "x" })],
  ])("%s redirects to the error state without cookies", async (_name, body) => {
    const response = await post(body);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/stats?error=1");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("never issues an owner cookie when owner and press passwords are equal", async () => {
    process.env.INTERNAL_STATS_OWNER_PASSWORD = "press horse";
    const response = await pw("press horse");

    expect(response.headers.get("location")).toBe("/stats");
    expect(response.cookies.get("bnb_stats_owner_access")).toBeUndefined();
    expect(response.cookies.get("bnb_stats_access")).toBeDefined();
  });

  it("never issues an owner cookie when the owner password is missing", async () => {
    delete process.env.INTERNAL_STATS_OWNER_PASSWORD;
    for (const password of ["owner horse", "press horse", ""]) {
      const response = await pw(password);
      expect(response.cookies.get("bnb_stats_owner_access")).toBeUndefined();
    }
  });

  it("the press cookie alone does not open the owner area", async () => {
    const response = await pw("press horse");
    const pressCookie = response.cookies.get("bnb_stats_access")?.value;

    // /stats/intern und /stats/intern/export prüfen ausschließlich den Owner-Cookie-Namen.
    expect(isInternalStatsOwnerCookieValid(pressCookie, "owner horse", "press horse")).toBe(false);
  });
});
