import Link from "next/link";
import { BundeslandMap, type BundeslandMapRegion } from "@/components/campaigns/BundeslandMap";
import { BUNDESLAND_KEYS, BUNDESLAND_NAMES, type BundeslandKey } from "@/lib/campaigns/schema";
import { formatNumber } from "@/lib/formatNumber";
import { campaignSourceTotal, topicCategoryLabel, type InternalStats } from "@/lib/internalStats/aggregate";
import { buildStatsHref, bundeslandName, SHARE_PERCENT_MIN_BASE, type StatsQuery } from "@/lib/internalStats/view";
import { bodyClass, h2Class, linkClass, smallClass } from "./shared";

const MIN_TOPIC_BASIS = 10;
const MIN_CELL = 5;

type Props = {
  stats: InternalStats;
  regions: Record<string, number>;
  topicSignalCount: number;
  query: StatsQuery;
  selected: string | null;
  scopeText: string;
  withoutCampaigns: boolean;
};

/** Abschnitt 2: Karte und häufigste Themen. Klick auf ein Land filtert, ein Klick auf die Auswahl hebt auf. */
export function PressRegionTopics({ stats, regions, topicSignalCount, query, selected, scopeText, withoutCampaigns }: Props) {
  const signals = stats.letterSignals;
  const selectedKey = BUNDESLAND_KEYS.find((key) => key === selected) ?? null;
  const resetHref = buildStatsHref(query, { bundesland: null });

  const named = BUNDESLAND_KEYS.map((key) => ({ key, count: regions[key] ?? 0 }));
  const shown = named.filter((item) => item.count >= MIN_CELL);
  const small = named.filter((item) => item.count > 0 && item.count < MIN_CELL).reduce((sum, item) => sum + item.count, 0);
  const regionTotal = named.reduce((sum, item) => sum + item.count, 0);
  const mapRegions: BundeslandMapRegion[] = shown.map((item) => ({ key: item.key, label: BUNDESLAND_NAMES[item.key], count: item.count }));
  if (small >= MIN_CELL) mapRegions.push({ key: null, label: "Länder unter 5 Freigaben", count: small });
  const hrefs = Object.fromEntries(
    shown.map((item) => [item.key, buildStatsHref(query, { bundesland: item.key === selectedKey ? null : item.key })]),
  ) as Partial<Record<BundeslandKey, string>>;
  const listRows = [...shown].sort((a, b) => b.count - a.count || bundeslandName(a.key).localeCompare(bundeslandName(b.key), "de"));

  const topics = topicSignalCount >= MIN_TOPIC_BASIS
    ? Object.entries(signals.categoryCounts)
        .filter(([, count]) => count >= MIN_CELL)
        .sort((a, b) => b[1] - a[1] || topicCategoryLabel(a[0]).localeCompare(topicCategoryLabel(b[0]), "de"))
        .slice(0, 6)
    : [];
  const campaignSignals = campaignSourceTotal(signals.sourceCounts);
  const campaignShare = topicSignalCount > 0 ? campaignSignals / topicSignalCount : 0;
  const regionName = selectedKey ? bundeslandName(selectedKey) : "bundesweit";

  return (
    <section aria-labelledby="press-regions" className="mt-10 border-t border-waldgruen/15 pt-8">
      <h2 id="press-regions" className={h2Class}>Woher kommen welche Anliegen?</h2>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        {selectedKey ? (
          <>
            <Link
              href={resetHref}
              scroll={false}
              aria-label={`Auswahl aufheben: ${bundeslandName(selectedKey)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-waldgruen-dark px-4 font-body text-sm font-semibold text-creme focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen"
            >
              {bundeslandName(selectedKey)}
              <span aria-hidden="true">✕</span>
            </Link>
            <Link href={resetHref} scroll={false} className={`font-body text-sm ${linkClass}`}>Auswahl aufheben</Link>
          </>
        ) : (
          <p className={bodyClass}>Ein Land anklicken zeigt dessen freiwillig freigegebene Themen.</p>
        )}
      </div>

      <div className="mt-4 grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
        <div className="min-w-0">
          <BundeslandMap regions={mapRegions} total={regionTotal} hrefs={hrefs} selected={selectedKey} hideSmallStates unit={["Freigabe", "Freigaben"]} />
          <details className="group mt-3">
            <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 font-body text-sm font-semibold ${linkClass} [&::-webkit-details-marker]:hidden`}>
              Alle Länder als Liste mit Zahlen
              <span aria-hidden="true" className="group-open:rotate-180">⌄</span>
            </summary>
            {listRows.length > 0 ? (
              <ul className="mt-1">
                {listRows.map(({ key, count }) => (
                  <li key={key} className="border-b border-waldgruen/10">
                    <Link
                      href={buildStatsHref(query, { bundesland: key === selectedKey ? null : key })}
                      scroll={false}
                      aria-current={key === selectedKey ? "true" : undefined}
                      aria-label={key === selectedKey ? `Auswahl aufheben: ${bundeslandName(key)}, ${formatNumber(count)} Freigaben` : `Themen für ${bundeslandName(key)} zeigen, ${formatNumber(count)} Freigaben`}
                      className="flex min-h-11 items-center justify-between gap-3 rounded-sm font-body text-sm text-waldgruen-dark hover:underline focus-visible:outline-2 focus-visible:outline-waldgruen aria-current:font-bold"
                    >
                      <span>{bundeslandName(key)}</span>
                      <span className="tabular-nums">{formatNumber(count)} ({regionTotal > 0 ? Math.round((count / regionTotal) * 100) : 0} %)</span>
                    </Link>
                  </li>
                ))}
                {small >= MIN_CELL && (
                  <li className="flex min-h-11 items-center justify-between gap-3 font-body text-sm text-warmgrau">
                    <span>Länder unter 5 Freigaben zusammen</span>
                    <span className="tabular-nums">{formatNumber(small)}</span>
                  </li>
                )}
              </ul>
            ) : (
              <p className={`mt-2 ${bodyClass}`}>Für diese Auswahl liegen zu wenige regionale Angaben vor.</p>
            )}
          </details>
        </div>

        <div className="min-w-0">
          <h3 className="font-body text-lg font-semibold text-waldgruen-dark">Häufigste Themen · {regionName}</h3>
          <p className={`mt-1 ${smallClass}`}>{scopeText}</p>
          {topics.length > 0 ? (
            <ol className="mt-4 space-y-3">
              {topics.map(([key, count]) => (
                <li key={key}>
                  <div className="flex justify-between gap-3 font-body text-sm font-semibold text-waldgruen-dark">
                    <span>{topicCategoryLabel(key)}</span>
                    <span className="tabular-nums">{formatNumber(count)}</span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-waldgruen/10">
                    <div className="h-full rounded-full bg-waldgruen" style={{ width: `${Math.min(100, (count / topicSignalCount) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className={`mt-4 ${bodyClass}`}>
              Für diese Auswahl liegen zu wenige Themenfreigaben vor (ab {MIN_TOPIC_BASIS} werden Themen gezeigt).
            </p>
          )}
        </div>
      </div>

      <div className={`mt-6 max-w-3xl space-y-1 ${smallClass}`}>
        <p>
          Grundlage sind {formatNumber(topicSignalCount)} freiwillige Freigaben von Nutzer:innen, keine Zählung aller Briefe.
          Pro Beitrag sind bis zu drei Themen möglich, die Balken zeigen Nennungen.
          {!withoutCampaigns && campaignSignals > 0 && ` ${formatNumber(campaignSignals)} Freigaben stammen aus Kampagnen.`}
        </p>
        {!withoutCampaigns && campaignShare >= 0.5 && topicSignalCount >= SHARE_PERCENT_MIN_BASE && (
          <p className="font-semibold text-waldgruen-dark">
            Mehr als die Hälfte der Freigaben stammt aus Kampagnen. Die Themen spiegeln auch deren Aufrufe, „Ohne Kampagnen“ im Filter zeigt die freien Anliegen.
          </p>
        )}
      </div>
    </section>
  );
}
