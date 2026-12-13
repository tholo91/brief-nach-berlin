import { buildDraftGrowth, type DailyDraftRow } from "@/lib/internalStats/weeklyDrafts";

// Heute Mittwoch 2026-12-16: laufende Woche ab Mo 2026-12-14.
// Letzte vier Wochen: 2026-11-16 bis 2026-12-13. Davor: 2026-10-19 bis 2026-11-15.
const TODAY = "2026-12-16";

function day(offset: number, from = "2026-10-19"): string {
  const date = new Date(`${from}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/** Je Fenster ein Eintrag pro Woche, am jeweiligen Montag. */
function rowsFor(previousPerWeek: number, recentPerWeek: number, campaignPerWeek = 0): DailyDraftRow[] {
  const rows: DailyDraftRow[] = [{ day: "2026-09-01", total: 0, campaign: 0 }];
  for (let week = 0; week < 4; week += 1) {
    rows.push({ day: day(week * 7), total: previousPerWeek, campaign: Math.min(campaignPerWeek, previousPerWeek) });
    rows.push({ day: day(28 + week * 7), total: recentPerWeek, campaign: Math.min(campaignPerWeek, recentPerWeek) });
  }
  return rows;
}

describe("buildDraftGrowth", () => {
  it("compares four complete weeks with the four before and gives a whole percent", () => {
    const growth = buildDraftGrowth(rowsFor(10, 15, 3), TODAY);
    expect(growth).not.toBeNull();
    expect(growth?.complete).toBe(true);
    expect(growth?.recent).toMatchObject({ from: "2026-11-16", to: "2026-12-13", total: 60, campaign: 12, weeks: 4 });
    expect(growth?.previous).toMatchObject({ from: "2026-10-19", to: "2026-11-15", total: 40, campaign: 12, weeks: 4 });
    expect(growth?.percent).toBe(50);
    expect(growth?.reason).toBeNull();
  });

  it("excludes the running week and never counts days after the last full week", () => {
    const rows = [...rowsFor(10, 15), { day: "2026-12-14", total: 99, campaign: 0 }, { day: "2026-12-16", total: 99, campaign: 0 }];
    expect(buildDraftGrowth(rows, TODAY)?.recent.total).toBe(60);
  });

  it("treats quiet days after the start as zero, not as a gap", () => {
    const rows: DailyDraftRow[] = [
      { day: "2026-09-01", total: 0, campaign: 0 },
      { day: "2026-10-20", total: 8, campaign: 0 },
      { day: "2026-11-17", total: 12, campaign: 0 },
    ];
    const growth = buildDraftGrowth(rows, TODAY);
    expect(growth?.complete).toBe(true);
    expect(growth?.percent).toBe(50);
  });

  it("gives no percent when the tracking starts inside the comparison window", () => {
    const rows: DailyDraftRow[] = [
      { day: "2026-11-04", total: 0, campaign: 0 },
      { day: "2026-11-10", total: 5, campaign: 0 },
      { day: "2026-11-17", total: 20, campaign: 0 },
    ];
    const growth = buildDraftGrowth(rows, TODAY);
    expect(growth?.complete).toBe(false);
    expect(growth?.percent).toBeNull();
    expect(growth?.previous.weeks).toBe(1);
    expect(growth?.recent.weeks).toBe(4);
    expect(growth?.previous.total).toBe(5);
    expect(growth?.reason).toContain("04.11.2026");
  });

  it("starts counting only after the installation week", () => {
    const rows: DailyDraftRow[] = [
      { day: "2026-11-09", total: 0, campaign: 0 },
      { day: "2026-11-10", total: 7, campaign: 0 },
      { day: "2026-11-17", total: 9, campaign: 0 },
    ];
    const growth = buildDraftGrowth(rows, TODAY);
    expect(growth?.previous.weeks).toBe(0);
    expect(growth?.previous.total).toBe(0);
    expect(growth?.percent).toBeNull();
  });

  it("gives no percent when the previous period is zero", () => {
    const growth = buildDraftGrowth(rowsFor(0, 12), TODAY);
    expect(growth?.complete).toBe(true);
    expect(growth?.previous.total).toBe(0);
    expect(growth?.recent.total).toBe(48);
    expect(growth?.percent).toBeNull();
    expect(growth?.reason).toMatch(/keine Entwürfe/);
  });

  it("rounds half away from zero in both directions", () => {
    expect(buildDraftGrowth(rowsFor(2, 2), TODAY)?.percent).toBe(0);
    // 32 gegen 36: +12,5 Prozent
    expect(buildDraftGrowth(rowsFor(8, 9), TODAY)?.percent).toBe(13);
    // 32 gegen 28: -12,5 Prozent
    expect(buildDraftGrowth(rowsFor(8, 7), TODAY)?.percent).toBe(-13);
  });

  it("reports a decline as a negative whole percent", () => {
    expect(buildDraftGrowth(rowsFor(20, 10), TODAY)?.percent).toBe(-50);
  });

  it("returns null without any recorded day", () => {
    expect(buildDraftGrowth([], TODAY)).toBeNull();
  });

  it("uses Monday to Sunday weeks around New Year", () => {
    const rows: DailyDraftRow[] = [
      { day: "2026-06-01", total: 0, campaign: 0 },
      { day: "2026-12-07", total: 4, campaign: 0 },
      { day: "2027-01-04", total: 10, campaign: 0 },
    ];
    const growth = buildDraftGrowth(rows, "2027-01-20");
    expect(growth?.recent).toMatchObject({ from: "2026-12-21", to: "2027-01-17", total: 10 });
    expect(growth?.previous).toMatchObject({ from: "2026-11-23", to: "2026-12-20", total: 4 });
    expect(growth?.percent).toBe(150);
  });
});
