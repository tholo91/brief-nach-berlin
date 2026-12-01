import type { NextRequest } from "next/server";
import { berlinDateKey } from "@/lib/campaigns/endDate";
import { INTERNAL_STATS_COOKIE, isInternalStatsCookieValid } from "@/lib/internalStats/access";
import { buildPressStatsCsv, csvResponse, exportTextResponse } from "@/lib/internalStats/csvExport";
import { getPressStats } from "@/lib/internalStats/getInternalStats";
import { getWeeklyDrafts } from "@/lib/internalStats/getWeeklyDrafts";
import { parseStatsFilter } from "@/lib/internalStats/view";

export async function GET(request: NextRequest) {
  const cookieValue = request.cookies.get(INTERNAL_STATS_COOKIE)?.value;
  if (!isInternalStatsCookieValid(cookieValue, process.env.INTERNAL_STATS_PASSWORD)) {
    return exportTextResponse(401, "Bitte zuerst auf /stats anmelden.");
  }

  const { filter } = parseStatsFilter(Object.fromEntries(request.nextUrl.searchParams));
  if (filter.source.kind === "campaign") {
    return exportTextResponse(400, "Kampagnen-Filter gibt es nur in der internen Auswertung.");
  }

  try {
    const [press, weekly] = await Promise.all([
      getPressStats(filter),
      getWeeklyDrafts(filter.timeRange, filter.source.kind === "free"),
    ]);
    return csvResponse(
      buildPressStatsCsv({ press, weekly, filter }),
      `brief-nach-berlin-zahlen-${berlinDateKey(new Date())}.csv`,
    );
  } catch (error) {
    console.error("[press-stats-export] read failed", error);
    return exportTextResponse(503, "Statistik gerade nicht erreichbar.");
  }
}
