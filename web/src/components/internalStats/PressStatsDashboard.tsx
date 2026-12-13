import Link from "next/link";
import { ColumnChart } from "@/components/internalStats/ColumnChart";
import { CopyButton } from "@/components/internalStats/CopyButton";
import { CsvExportLink } from "@/components/internalStats/CsvExportLink";
import { GrowthLine } from "@/components/internalStats/GrowthLine";
import { PressStatsFilters } from "@/components/internalStats/PressStatsFilters";
import { PressAfterSending } from "@/components/internalStats/pressview/PressAfterSending";
import { PressLead } from "@/components/internalStats/pressview/PressLead";
import { PressRegionTopics } from "@/components/internalStats/pressview/PressRegionTopics";
import { bodyClass, entryById, FigureBlock, h2Class, linkClass, sectionClass, smallClass } from "@/components/internalStats/pressview/shared";
import { PressContactButton } from "@/components/PressContactButton";
import { formatNumber } from "@/lib/formatNumber";
import { lockInternalStats } from "@/lib/internalStats/actions";
import { csvExportHref } from "@/lib/internalStats/csvExport";
import { topicCategoryLabel, type InternalStats, type StatsFilter } from "@/lib/internalStats/aggregate";
import type { OutcomeRoundStats } from "@/lib/internalStats/outcomes";
import type { WeeklyDraftsResult } from "@/lib/internalStats/getWeeklyDrafts";
import { keyFigureQuoteLines, type KeyFigures as KeyFiguresData } from "@/lib/internalStats/keyFigures";
import { formatPressDate, pressFigureEntries } from "@/lib/internalStats/pressCopy";
import type { PressFigures } from "@/lib/internalStats/pressFigures";
import { bundeslandName, SHARE_PERCENT_MIN_BASE, type StatsQuery } from "@/lib/internalStats/view";
import { DATA_MAIL_BODY, DATA_MAIL_SUBJECT, FIRST_SENTENCE } from "@/lib/presse/content";
import type { GrowthPoint } from "@/lib/presse/growth";

type PressStatsDashboardProps = {
  stats: InternalStats;
  outcomes: OutcomeRoundStats[];
  regions: Record<string, number>;
  topicSignalCount: number;
  keyFigures: KeyFiguresData;
  pressFigures: PressFigures;
  /** Dieselbe Linie wie /presse (pressGrowthPoints); leer: ruhiger Hinweis. */
  growth: GrowthPoint[];
  weekly: WeeklyDraftsResult;
  filter: StatsFilter;
  query: StatsQuery;
};

const minimumTopicBasis = 10;
const minimumExternalCell = 5;

export function PressStatsDashboard({ stats, outcomes, regions, topicSignalCount, keyFigures, pressFigures, growth, weekly, filter, query }: PressStatsDashboardProps) {
  const entries = pressFigureEntries(pressFigures);
  const withoutCampaigns = filter.source.kind === "free";
  const timeLabel = filter.timeRange === "all" ? "Gesamtzeitraum" : `letzte ${filter.timeRange} Tage`;
  const regionLabel = filter.bundesland ? bundeslandName(filter.bundesland) : "bundesweit";
  const sourceLabel = withoutCampaigns ? "ohne Kampagnen" : "mit Kampagnen";
  const scopeText = `${timeLabel} · ${regionLabel} · ${sourceLabel}`;
  const { handwritten, letterDrafts } = pressFigures;
  const growthEnd = growth.length > 0 ? growth[growth.length - 1].value : letterDrafts.count;

  const quoteLines = [
    `Bis zum ${formatPressDate(keyFigures.fetchedAt)} wurden bundesweit ${formatNumber(keyFigures.letterCount)} Briefentwürfe mit Brief-nach-Berlin erstellt, einschließlich Kampagnen.`,
    ...keyFigureQuoteLines(keyFigures),
  ];
  const topTopic = topicSignalCount >= minimumTopicBasis
    ? Object.entries(stats.letterSignals.categoryCounts)
        .filter(([, count]) => count >= minimumExternalCell)
        .sort((a, b) => b[1] - a[1] || topicCategoryLabel(a[0]).localeCompare(topicCategoryLabel(b[0]), "de"))[0]
    : undefined;
  if (topTopic && topicSignalCount >= SHARE_PERCENT_MIN_BASE) {
    quoteLines.push(`Unter ${formatNumber(topicSignalCount)} freiwilligen Themenfreigaben (${scopeText}) wurde „${topicCategoryLabel(topTopic[0])}“ mit ${formatNumber(topTopic[1])} Nennungen am häufigsten genannt. Pro Brief waren mehrere Themen möglich.`);
  }
  quoteLines.push("Quelle: Brief-nach-Berlin, https://brief-nach-berlin.de/stats.");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-10 sm:px-7 sm:pb-16">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-5 sm:py-7">
        <div>
          <h1 className="font-typewriter text-2xl font-bold leading-tight text-waldgruen-dark sm:text-4xl">
            Brief-nach-Berlin in Zahlen
          </h1>
          <p className={`mt-1 ${bodyClass}`}>
            Für Presse und Partner. Freiwillig, anonym, zusammengefasst. Stand {formatPressDate(pressFigures.asOf)}.
          </p>
        </div>
        <form action={lockInternalStats}>
          <button type="submit" className={`min-h-11 font-body text-sm ${linkClass}`}>Abmelden</button>
        </form>
      </header>

      <PressLead figure={pressFigures.leadQuote} entry={entryById(entries, "leadQuote")} />

      <div className="mt-10">
        <p className={`mb-3 ${bodyClass}`}>
          Die Zahlen zur Leitquote, zum ersten Brief, zu Handschrift, Wachstum und Nachbefragungen gelten immer bundesweit für den gesamten Zeitraum.
          Der Filter wirkt auf die Karte, die Themen und den Wochenverlauf.
        </p>
        <PressStatsFilters query={query} />
      </div>

      <PressRegionTopics
        stats={stats}
        regions={regions}
        topicSignalCount={topicSignalCount}
        query={query}
        selected={filter.bundesland ?? null}
        scopeText={scopeText}
        withoutCampaigns={withoutCampaigns}
      />

      <section aria-labelledby="press-extra" className={sectionClass}>
        <h2 id="press-extra" className={h2Class}>Zwei ergänzende Zahlen</h2>
        <div className="mt-6 grid gap-10 sm:grid-cols-2">
          <FigureBlock
            figure={pressFigures.firstLetter}
            title="Erster Brief an die Politik"
            sentence={FIRST_SENTENCE}
            copyText={entryById(entries, "firstLetter")?.sentence}
            copyLabel="Diesen Wert zitieren"
          />
          <FigureBlock
            figure={handwritten}
            title="Von Hand geschrieben"
            sentence="der gemeldeten Sendungen mit bekannter Versandart wurden von Hand geschrieben."
            unit="gemeldeten Sendungen"
            copyText={entryById(entries, "handwritten")?.sentence}
            copyLabel="Diesen Wert zitieren"
            extra={
              <p className={smallClass}>
                {formatNumber(handwritten.unknownMethod)} von {formatNumber(handwritten.sentTotal)} gemeldeten Sendungen ohne bekannte Versandart sind nicht eingerechnet.
              </p>
            }
          />
        </div>
        <p className={`mt-6 max-w-3xl ${smallClass}`}>
          Die beiden Zahlen stammen aus unterschiedlichen Befragungen. Sie beschreiben nicht dieselben Personen von der Erstellung bis zum Versand.
        </p>
      </section>

      <section aria-labelledby="press-growth" className={sectionClass}>
        <h2 id="press-growth" className={h2Class}>Wachstum</h2>
        <p className="mt-4 font-body text-4xl font-bold leading-none tabular-nums text-waldgruen sm:text-5xl">{formatNumber(growthEnd)}</p>
        <p className="mt-2 font-body text-lg text-waldgruen-dark">Briefentwürfe insgesamt</p>
        <p className={`mb-6 mt-1 ${smallClass}`}>
          {letterDrafts.period}, einschließlich Kampagnen, bundesweit. Entwürfe, keine Aussage über Personen oder versendete Briefe.
        </p>
        <GrowthLine points={growth} />
        <details className="group mt-6 rounded-xl border border-waldgruen/15 bg-white/70">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 font-body font-semibold text-waldgruen-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-waldgruen sm:px-5 [&::-webkit-details-marker]:hidden">
            <span className="text-base">Wochenverlauf der Entwürfe</span>
            <span aria-hidden="true" className="shrink-0 text-lg leading-none group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-waldgruen/10 px-4 py-4 sm:px-5">
            <p className={bodyClass}>Bundesweit · {sourceLabel}. Der Bundeslandfilter gilt hier nicht.</p>
            {weekly.status === "ready" ? (
              <div className="mt-3">
                <p className={`mb-1 ${bodyClass}`}>Letzte {weekly.points.length} vollständig erfasste Kalenderwochen.</p>
                <ColumnChart
                  data={weekly.points}
                  axisLabel="Kalenderwoche"
                  unit="Entwürfe"
                  emphasizePeak={false}
                  tableSummary="Wochenzahlen als Tabelle"
                  compact
                />
              </div>
            ) : (
              <p className={`mt-3 rounded-lg bg-creme px-3 py-3 ${bodyClass}`}>
                {weekly.status === "collecting"
                  ? "Der Verlauf erscheint, sobald mindestens vier vollständige Wochen erfasst sind."
                  : "Wochenzahlen sind gerade nicht verfügbar."}
              </p>
            )}
          </div>
        </details>
      </section>

      <PressAfterSending figures={pressFigures} outcomes={outcomes} entries={entries} />

      <section aria-labelledby="press-take" className={sectionClass}>
        <h2 id="press-take" className={h2Class}>Mitnehmen</h2>
        <p className={`mt-2 max-w-3xl ${bodyClass}`}>
          Jeder Wert hat oben einen eigenen Knopf mit Gruppe, Anzahl, Zeitraum, Stand und Quelle. Hier alles auf einmal oder als Tabelle.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <CopyButton text={quoteLines.join("\n\n")} label="Alle Zahlen zitieren" />
          <CsvExportLink href={csvExportHref(query, "/stats/export")} />
        </div>
        <p className={`mt-2 ${smallClass}`}>Die Tabelle enthält dieselben Zahlen. Gruppen unter 10 Antworten sind zusammengefasst.</p>

        <div className="mt-8 max-w-md">
          <p className="mb-3 font-body text-base text-waldgruen-dark">Gruppendaten für Recherche oder Forschung auf Anfrage.</p>
          <PressContactButton subject={DATA_MAIL_SUBJECT} body={DATA_MAIL_BODY} label="Daten anfragen" />
        </div>
        <p className="mt-6 font-body text-base text-waldgruen-dark">
          Die Geschichte dahinter, wie meine Mutter Ricci den ersten Brief schrieb, steht auf{" "}
          <Link href="/presse" className={linkClass}>der Presseseite</Link>.
        </p>
      </section>

      <footer className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-waldgruen/15 pt-4 font-body text-sm">
        <span className="text-warmgrau">Quelle: Brief-nach-Berlin · Stand {formatPressDate(stats.fetchedAt)}</span>
        <Link href="/stats/intern" className={linkClass}>Interne Auswertung</Link>
      </footer>
    </div>
  );
}
