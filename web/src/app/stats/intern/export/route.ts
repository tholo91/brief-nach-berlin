import type { NextRequest } from "next/server";
import { berlinDateKey } from "@/lib/campaigns/endDate";
import { INTERNAL_STATS_OWNER_COOKIE, isInternalStatsOwnerCookieValid } from "@/lib/internalStats/access";
import {
  buildInternalStatsCsv,
  csvResponse,
  exportTextResponse,
  isInternalExportPart,
  type InternalExportPart,
} from "@/lib/internalStats/csvExport";
import { getInternalStatsWithBaseline } from "@/lib/internalStats/getInternalStats";
import { parseStatsFilter } from "@/lib/internalStats/view";

export async function GET(request: NextRequest) {
  // Das Presse-Cookie gilt auch für diesen Pfad und öffnet ihn nicht.
  const cookieValue = request.cookies.get(INTERNAL_STATS_OWNER_COOKIE)?.value;
  if (
    !isInternalStatsOwnerCookieValid(
      cookieValue,
      process.env.INTERNAL_STATS_OWNER_PASSWORD,
      process.env.INTERNAL_STATS_PASSWORD,
    )
  ) {
    return exportTextResponse(401, "Bitte zuerst auf /stats/intern anmelden.");
  }

  const rawPart = request.nextUrl.searchParams.get("teil");
  let part: InternalExportPart | null = null;
  if (rawPart !== null) {
    if (!isInternalExportPart(rawPart)) return exportTextResponse(400, "Unbekannter Teil.");
    part = rawPart;
  }
  const { filter } = parseStatsFilter(Object.fromEntries(request.nextUrl.searchParams));

  try {
    const { stats, outcomes } = await getInternalStatsWithBaseline(filter);
    return csvResponse(
      buildInternalStatsCsv({ stats, outcomes, filter, part }),
      `brief-nach-berlin-intern-${part ?? "alle"}-${berlinDateKey(new Date())}.csv`,
    );
  } catch (error) {
    console.error("[internal-stats-export] read failed", error);
    return exportTextResponse(503, "Statistik gerade nicht erreichbar.");
  }
}
