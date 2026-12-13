import { formatNumber } from "@/lib/formatNumber";
import type { DraftGrowth, DraftGrowthWindow } from "@/lib/internalStats/weeklyDrafts";
import { Scope } from "./AreaSection";

function day(iso: string, withYear = false): string {
  const [year, month, date] = iso.split("-");
  return withYear ? `${date}.${month}.${year}` : `${date}.${month}.`;
}

function span(window: DraftGrowthWindow): string {
  return `${day(window.from)} bis ${day(window.to, true)}`;
}

function weeksLabel(weeks: number): string {
  return weeks === 1 ? "der letzten Woche" : `der letzten ${weeks} Wochen`;
}

/**
 * Kompakte Veränderung: vier vollständig erfasste Wochen gegen die vier davor, bundesweit.
 * Ohne vollständige Basis oder bei Vorperiode null stehen absolute Werte und ein kurzer Grund statt einer Prozentzahl.
 */
export function DraftGrowthSummary({
  growth,
  unavailable = false,
  regionalFilter = false,
}: {
  growth: DraftGrowth | null;
  unavailable?: boolean;
  /** Bundesland-Filter aktiv: der Trend bleibt bundesweit und sagt das. */
  regionalFilter?: boolean;
}) {
  const scope = <Scope>bundesweit · mit Kampagnen · Tageszählung</Scope>;
  let body;
  if (!growth) {
    body = (
      <p className="font-body text-sm leading-relaxed text-warmgrau/70">
        {unavailable ? "Die Tageszählung ist gerade nicht lesbar." : "Noch keine Tageszählung vorhanden."}
      </p>
    );
  } else if (growth.percent !== null) {
    const sign = growth.percent > 0 ? "+" : growth.percent < 0 ? "−" : "±";
    body = (
      <>
        <p className="font-typewriter text-4xl font-bold leading-none tabular-nums text-waldgruen-dark sm:text-5xl">
          {sign}
          {Math.abs(growth.percent)} %
        </p>
        <p className="mt-2 font-body text-sm leading-relaxed text-warmgrau/80">
          {formatNumber(growth.recent.total)} Entwürfe in den letzten vier Wochen ({span(growth.recent)}) gegen{" "}
          {formatNumber(growth.previous.total)} in den vier Wochen davor ({span(growth.previous)}).
        </p>
      </>
    );
  } else if (growth.recent.weeks === 0) {
    body = (
      <p className="font-body text-sm leading-relaxed text-warmgrau/70">
        Noch keine vollständig erfasste Woche. {growth.reason}
      </p>
    );
  } else {
    body = (
      <>
        <p className="font-typewriter text-4xl font-bold leading-none tabular-nums text-waldgruen-dark sm:text-5xl">
          {formatNumber(growth.recent.total)}
        </p>
        <p className="mt-2 font-body text-sm leading-relaxed text-warmgrau/80">
          Entwürfe in {weeksLabel(growth.recent.weeks)} ({span(growth.recent)}).
          {growth.previous.weeks > 0
            ? ` Davor ${growth.previous.weeks === 4 ? "vier Wochen" : weeksLabel(growth.previous.weeks).replace("der letzten", "nur")}: ${formatNumber(growth.previous.total)}.`
            : ""}
        </p>
        <p className="mt-1 font-body text-xs leading-relaxed text-warmgrau/60">Keine Prozentzahl: {growth.reason}</p>
      </>
    );
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="font-body text-sm font-semibold text-waldgruen-dark">Veränderung zu den vier Wochen davor</p>
        {scope}
      </div>
      {body}
      {regionalFilter && (
        <p className="mt-2 font-body text-xs leading-relaxed text-warmgrau/60">
          Der Trend zählt bundesweit und gilt nicht für das gewählte Bundesland, denn die Tageszählung kennt keine Region.
        </p>
      )}
    </div>
  );
}
