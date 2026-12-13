import "server-only";
import { getServiceRoleClient } from "@/lib/supabase/server";
import { berlinDateKey } from "@/lib/campaigns/endDate";
import type { ColumnPoint } from "@/components/internalStats/ColumnChart";
import type { TimeRange } from "./aggregate";
import { fetchAllRows } from "@/lib/supabase/fetchAllRows";
import {
  buildCumulativeWeeklyPoints,
  buildDraftGrowth,
  buildWeeklyDraftPoints,
  weeklyDraftWindow,
  type CumulativeDraftPoint,
  type DailyDraftRow,
  type DraftGrowth,
} from "./weeklyDrafts";

export type WeeklyDraftsResult = {
  status: "ready" | "collecting" | "unavailable";
  points: ColumnPoint[];
};

export async function getWeeklyDrafts(
  timeRange: TimeRange,
  withoutCampaigns: boolean,
): Promise<WeeklyDraftsResult> {
  const today = berlinDateKey(new Date());
  const { start, currentMonday } = weeklyDraftWindow(timeRange, today);
  try {
    const client = getServiceRoleClient();
    const [{ data: anchor, error: anchorError }, { data, error }] = await Promise.all([
      client
        .from("daily_letter_counts")
        .select("day")
        .order("day")
        .limit(1)
        .maybeSingle(),
      client
        .from("daily_letter_counts")
        .select("day,total,campaign")
        .order("day")
        .gte("day", start)
        .lt("day", currentMonday),
    ]);

    if (anchorError) throw anchorError;
    if (error) throw error;
    const rows = (data ?? []) as DailyDraftRow[];
    const firstRecordedDay = (anchor as { day: string } | null)?.day;
    const points = buildWeeklyDraftPoints(
      rows,
      timeRange,
      withoutCampaigns,
      today,
      firstRecordedDay,
    );
    return {
      status: points.length >= 4 ? "ready" : "collecting",
      points: points.length >= 4 ? points : [],
    };
  } catch (error) {
    console.error("[weekly-drafts] read failed", error);
    return { status: "unavailable", points: [] };
  }
}

export type CumulativeDraftsResult = {
  status: "ready" | "collecting" | "unavailable";
  points: CumulativeDraftPoint[];
};

/** Kumulierte Wochenpunkte seit Start, ungefiltert; wirft nie, bei Fehler status "unavailable". */
export async function getCumulativeWeeklyDrafts(): Promise<CumulativeDraftsResult> {
  try {
    const client = getServiceRoleClient();
    const { data, error } = await fetchAllRows((from, to) =>
      client
        .from("daily_letter_counts")
        .select("day,total,campaign")
        .order("day")
        .range(from, to),
    );
    if (error) throw error;
    const rows = (data ?? []) as DailyDraftRow[];
    const points = buildCumulativeWeeklyPoints(rows, berlinDateKey(new Date()));
    return { status: points.length >= 4 ? "ready" : "collecting", points: points.length >= 4 ? points : [] };
  } catch (error) {
    console.error("[weekly-drafts] cumulative read failed", error);
    return { status: "unavailable", points: [] };
  }
}

export type DraftOverviewResult = {
  /** Kumulierte Wochenpunkte für die Wachstumslinie (ungefiltert, wie /presse). */
  cumulative: CumulativeDraftsResult;
  /** Vier Wochen gegen die vier davor, bundesweit; null ohne Tageszählung. */
  growth: DraftGrowth | null;
  /** Wochensäulen im gewählten Zeitraum. */
  weekly: WeeklyDraftsResult;
};

/** Eine einzige Lesung der Tageszählung für die interne Übersicht; wirft nie. */
export async function getDraftOverview(
  timeRange: TimeRange,
  withoutCampaigns: boolean,
): Promise<DraftOverviewResult> {
  const unavailable: DraftOverviewResult = {
    cumulative: { status: "unavailable", points: [] },
    growth: null,
    weekly: { status: "unavailable", points: [] },
  };
  try {
    const client = getServiceRoleClient();
    const { data, error } = await fetchAllRows((from, to) =>
      client
        .from("daily_letter_counts")
        .select("day,total,campaign")
        .order("day")
        .range(from, to),
    );
    if (error) throw error;
    const rows = (data ?? []) as DailyDraftRow[];
    const today = berlinDateKey(new Date());
    const cumulativePoints = buildCumulativeWeeklyPoints(rows, today);
    const weeklyPoints = buildWeeklyDraftPoints(rows, timeRange, withoutCampaigns, today);
    return {
      cumulative: {
        status: cumulativePoints.length >= 4 ? "ready" : "collecting",
        points: cumulativePoints.length >= 4 ? cumulativePoints : [],
      },
      growth: buildDraftGrowth(rows, today),
      weekly: {
        status: weeklyPoints.length >= 4 ? "ready" : "collecting",
        points: weeklyPoints.length >= 4 ? weeklyPoints : [],
      },
    };
  } catch (error) {
    console.error("[weekly-drafts] overview read failed", error);
    return unavailable;
  }
}
