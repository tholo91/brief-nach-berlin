import { formatDecimal } from "@/lib/formatNumber";
import { CREATOR_STATS_MIN_RESPONSES } from "@/lib/campaigns/creatorStatsView";
import { AGE_GROUP_LABELS, AGE_GROUP_VALUES } from "@/lib/feedback/ageGroup";
import { LETTER_HISTORY_LABELS, LETTER_HISTORY_VALUES } from "@/lib/feedback/letterHistory";
import {
  POLITICAL_POWERLESSNESS_FREQUENCY_LABELS,
  POLITICAL_POWERLESSNESS_FREQUENCY_VALUES,
  POLITICAL_SELF_EFFICACY_LABELS,
  POLITICAL_SELF_EFFICACY_VALUES,
} from "@/lib/feedback/politicalActivation";
import { WRITE_AGAIN_VALUES } from "@/lib/rueckmeldung/schema";
import {
  topicCategoryLabel,
  type InternalStats,
  type StatsFilter,
} from "@/lib/internalStats/aggregate";
import type { WeeklyDraftsResult } from "@/lib/internalStats/getWeeklyDrafts";
import type { KeyFigures } from "@/lib/internalStats/keyFigures";
import { pressRoundLabel } from "@/lib/rueckmeldung/cohort";
import { OUTCOME_LABELS, type OutcomeRoundStats } from "@/lib/internalStats/outcomes";
import { formatPressDate, pressFigureEntries, SEND_SIGNAL_LABEL } from "@/lib/internalStats/pressCopy";
import type { PressFigures } from "@/lib/internalStats/pressFigures";
import {
  activeFilterChips,
  bucketCounterTimeline,
  buildStatsHref,
  bundeslandName,
  daySpan,
  granularityForTimeRange,
  SHARE_PERCENT_MIN_BASE,
  shareParts,
  statsQueryFromFilter,
  timeRangeFromDay,
  type StatsQuery,
} from "@/lib/internalStats/view";

/**
 * CSV-Export von Aggregaten für /stats (Presse) und /stats/intern (Inhaber).
 * Reines Modul ohne Datenzugriff: Es liest nur die hier genannten Felder.
 * Nie exportiert werden Freitexte, Themen-Stichwörter (labelCounts,
 * labelsByCategory), PLZ-Präfixe, Feedback-Tags, Kampagnen im Pressexport,
 * Briefnummern, IDs, E-Mails, Namen oder genaue Zeitstempel.
 */

export const CSV_COLUMNS = [
  "Bereich",
  "Kennzahl",
  "Gruppe",
  "Anzahl",
  "Basis",
  "Anteil (%)",
  "Wert",
] as const;

/** Mindestgröße einer Gruppe, wie bei den Kampagnen-Auswertungen für Ersteller:innen. */
const MIN_GROUP = CREATOR_STATS_MIN_RESPONSES;
const REST_LABEL = "Weitere (zusammengefasst)";
const BOM = "﻿";
const SEPARATOR = ";";
const LINE_END = "\r\n";

export type CsvRow = {
  bereich: string;
  kennzahl: string;
  gruppe: string;
  anzahl: number | null;
  basis: number | null;
  anteil: string;
  wert: string;
};

type RowInput = Partial<Omit<CsvRow, "bereich" | "kennzahl">> & { bereich: string; kennzahl: string };

export function csvRow(input: RowInput): CsvRow {
  return {
    gruppe: "",
    anzahl: null,
    basis: null,
    anteil: "",
    wert: "",
    ...input,
  };
}

function shareText(count: number, base: number): string {
  return base >= SHARE_PERCENT_MIN_BASE ? shareParts(count, base).shareText : "";
}

/**
 * Verteilung als Zeilen: Gruppen ab MIN_GROUP einzeln, kleinere gemeinsam als
 * "Weitere", wenn deren Summe MIN_GROUP erreicht, sonst weggelassen.
 * Unter MIN_GROUP Gesamtbasis gibt es keine Zeilen.
 */
export function distributionRows(
  bereich: string,
  kennzahl: string,
  entries: ReadonlyArray<readonly [string, number]>,
  base: number,
): CsvRow[] {
  if (base < MIN_GROUP) return [];
  const rows: CsvRow[] = [];
  let rest = 0;
  for (const [label, count] of entries) {
    if (count >= MIN_GROUP) {
      rows.push(csvRow({ bereich, kennzahl, gruppe: label, anzahl: count, basis: base, anteil: shareText(count, base) }));
    } else {
      rest += count;
    }
  }
  if (rest >= MIN_GROUP) {
    rows.push(csvRow({ bereich, kennzahl, gruppe: REST_LABEL, anzahl: rest, basis: base, anteil: shareText(rest, base) }));
  }
  return rows;
}

function sortedByCount(counts: Record<string, number>, label: (key: string) => string): Array<[string, number]> {
  return Object.entries(counts)
    .map(([key, count]): [string, number] => [label(key), count])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "de"));
}

function sumValues(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, value) => sum + value, 0);
}

function categoryRows(bereich: string, stats: InternalStats, base: number): CsvRow[] {
  return distributionRows(
    bereich,
    "Oberkategorie (mehrere je Brief möglich)",
    sortedByCount(stats.letterSignals.categoryCounts, topicCategoryLabel),
    base,
  );
}

function firstUpper(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function efficacyByReplyRows(bereich: string, round: OutcomeRoundStats): CsvRow[] {
  const { withReply, withoutReply } = round.efficacyByReply;
  const comparable = withReply.base >= SHARE_PERCENT_MIN_BASE && withoutReply.base >= SHARE_PERCENT_MIN_BASE;
  const row = (kennzahl: string, group: { positive: number; base: number }) =>
    csvRow({
      bereich,
      kennzahl,
      anzahl: group.positive,
      basis: group.base,
      anteil: comparable ? shareParts(group.positive, group.base).shareText : "",
    });
  return [
    row("Eher politisch handlungsfähig, ohne politische Antwort", withoutReply),
    row("Eher politisch handlungsfähig, mit politischer Antwort", withReply),
  ];
}

// ---------------------------------------------------------------------------
// Serialisierung

function cell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(Math.trunc(value));
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[;"\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

function formatStand(fetchedAt: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  }).format(new Date(fetchedAt));
}

function filterText(filter: StatsFilter, campaignLabels: Record<string, string>, pathname: string): string {
  const chips = activeFilterChips(statsQueryFromFilter(filter, "prozentual"), campaignLabels, pathname);
  return chips.length > 0
    ? `Filter: ${chips.map((chip) => chip.label).join(" · ")}`
    : "Filter: keine (Gesamtzeitraum, alle Quellen, bundesweit)";
}

function serialize(args: {
  title: string;
  fetchedAt: string;
  filterLine: string;
  rows: CsvRow[];
  notes: string[];
}): string {
  const rows = args.rows.filter(
    (row) =>
      (row.anzahl === null || row.anzahl >= MIN_GROUP) && (row.basis === null || row.basis >= MIN_GROUP),
  );
  const lines = [
    cell(`${args.title}. Stand ${formatStand(args.fetchedAt)}. ${args.filterLine}`),
    "",
    CSV_COLUMNS.join(SEPARATOR),
    ...rows.map((row) =>
      [row.bereich, row.kennzahl, row.gruppe, row.anzahl, row.basis, row.anteil, row.wert]
        .map(cell)
        .join(SEPARATOR),
    ),
    "",
    cell("Quelle: Brief-nach-Berlin, brief-nach-berlin.de. Nur zusammengefasste Zahlen aus freiwilligen Angaben."),
    cell(
      `Gruppen unter ${MIN_GROUP} Antworten sind zusammengefasst (Weitere) oder weggelassen. Anteile erst ab ${SHARE_PERCENT_MIN_BASE} Antworten.`,
    ),
    ...args.notes.map(cell),
  ];
  return BOM + lines.join(LINE_END) + LINE_END;
}

// ---------------------------------------------------------------------------
// Presseexport (/stats)

export type PressExportData = {
  stats: InternalStats;
  outcomes: OutcomeRoundStats[];
  regions: Record<string, number>;
  topicSignalCount: number;
  keyFigures: KeyFigures;
  /** Zentrale Pressekennzahlen; Quelle für Kopiertext und CSV. */
  pressFigures?: PressFigures;
};

function keyFigureRows(figures: KeyFigures): CsvRow[] {
  const bereich = "Kernzahlen (immer ungefiltert)";
  const share = (
    kennzahl: string,
    value: { positive: number; base: number; percent: number | null },
    gruppe = "",
  ) =>
    csvRow({
      bereich,
      kennzahl,
      gruppe,
      anzahl: value.positive,
      basis: value.base,
      anteil: value.percent === null ? "" : String(value.percent),
    });
  const rows = [
    csvRow({
      bereich,
      kennzahl: "Briefentwürfe insgesamt, einschließlich Kampagnen",
      anzahl: figures.letterCount,
    }),
    share("Schreiben nach eigener Angabe zum ersten Mal an Politiker:innen", figures.firstTimers),
    share("Fühlen sich durch den Brief eher politisch handlungsfähig", figures.efficacy),
    share(
      "Würden wieder schreiben oder haben es schon getan",
      figures.writeAgain,
      figures.writeAgain.roundLabel ? pressRoundLabel(figures.writeAgain.roundLabel) : "",
    ),
  ];
  if (figures.rating.average !== null) {
    rows.push(
      csvRow({
        bereich,
        kennzahl: "Durchschnittliche Bewertung (Sterne von 5)",
        basis: figures.rating.count,
        wert: formatDecimal(figures.rating.average),
      }),
    );
  }
  return rows;
}

function pressFigureRows(figures: PressFigures): CsvRow[] {
  const bereich = "Pressekennzahlen";
  const rows = pressFigureEntries(figures).map(({ title, figure }) =>
    csvRow({
      bereich,
      kennzahl: title,
      gruppe: figure.period,
      anzahl: figure.positive,
      basis: figure.base,
      anteil: figure.percent === null ? "" : String(figure.percent),
      wert: [
        figure.selfReported ? "Selbstauskunft" : null,
        figure.percent === null ? figure.reason : null,
        `Stand ${formatPressDate(figure.asOf)}`,
      ].filter(Boolean).join(", "),
    }),
  );
  rows.push(
    csvRow({
      bereich,
      kennzahl: "Briefentwürfe insgesamt, einschließlich Kampagnen",
      gruppe: figures.letterDrafts.period,
      anzahl: figures.letterDrafts.count,
      wert: `Stand ${formatPressDate(figures.letterDrafts.asOf)}`,
    }),
  );
  return rows;
}

function pressOutcomeRows(outcomes: OutcomeRoundStats[]): CsvRow[] {
  const rows: CsvRow[] = [];
  for (const round of [...outcomes].reverse()) {
    const bereich = `Nachbefragung: ${pressRoundLabel(round.label).replace(/^Nachbefragung /, "")}`;
    rows.push(...efficacyByReplyRows(bereich, round));
    for (const [kennzahl, count] of [
      ["Bereits erneut geschrieben", round.writeAgainCounts.already_did],
      ["Würde wieder schreiben", round.writeAgainCounts.yes],
    ] as const) {
      rows.push(
        csvRow({
          bereich,
          kennzahl,
          anzahl: count,
          basis: round.writeAgainBase,
          anteil: shareText(count, round.writeAgainBase),
        }),
      );
    }
  }
  return rows;
}

export function buildPressStatsCsv({
  press,
  weekly,
  filter,
}: {
  press: PressExportData;
  weekly: WeeklyDraftsResult;
  filter: StatsFilter;
}): string {
  const { stats } = press;
  const rows: CsvRow[] = [
    ...(press.pressFigures ? pressFigureRows(press.pressFigures) : []),
    ...keyFigureRows(press.keyFigures),
  ];

  rows.push(
    csvRow({
      bereich: "Themen",
      kennzahl: "Freiwillige Themenfreigaben",
      anzahl: press.topicSignalCount,
    }),
    ...categoryRows("Themen", stats, press.topicSignalCount),
  );

  rows.push(
    ...distributionRows(
      "Bundesländer",
      "Themenfreigaben nach Bundesland (ohne Bundesland-Filter)",
      sortedByCount(press.regions, bundeslandName),
      sumValues(press.regions),
    ),
  );

  rows.push(
    csvRow({
      bereich: "Versand",
      kennzahl: firstUpper(SEND_SIGNAL_LABEL),
      anzahl: stats.sentCount,
      basis: stats.knownSendCount,
      anteil: shareText(stats.sentCount, stats.knownSendCount),
    }),
  );

  if (weekly.status === "ready") {
    const scope = filter.source.kind === "free" ? "ohne Kampagnen" : "mit Kampagnen";
    for (const point of weekly.points) {
      rows.push(
        csvRow({
          bereich: "Entwürfe pro Woche",
          kennzahl: `Briefentwürfe je Kalenderwoche (bundesweit, ${scope})`,
          gruppe: `${point.label} (ab ${point.key})`,
          anzahl: point.count,
        }),
      );
    }
  }

  rows.push(...pressOutcomeRows(press.outcomes));

  return serialize({
    title: "Brief-nach-Berlin, Zahlen für Presse und Partner",
    fetchedAt: stats.fetchedAt,
    filterLine: filterText(filter, {}, "/stats"),
    rows,
    notes: ["Kernzahlen gelten immer für alle Briefe. Nachbefragungen gelten bundesweit und unabhängig vom Filter."],
  });
}

// ---------------------------------------------------------------------------
// Inhaber-Export (/stats/intern)

export const INTERNAL_EXPORT_PARTS = ["briefe", "bewertungen", "rueckmeldungen", "themen"] as const;
export type InternalExportPart = (typeof INTERNAL_EXPORT_PARTS)[number];

export function isInternalExportPart(value: unknown): value is InternalExportPart {
  return typeof value === "string" && (INTERNAL_EXPORT_PARTS as readonly string[]).includes(value);
}

function briefeRows(stats: InternalStats, filter: StatsFilter): CsvRow[] {
  const bereich = "Briefe";
  const granularity = granularityForTimeRange(
    filter.timeRange,
    daySpan(stats.oldestReviewAt, stats.newestReviewAt),
  );
  const points = bucketCounterTimeline(
    stats.letterCounterDayRange,
    granularity,
    timeRangeFromDay(stats.fetchedAt, filter.timeRange),
  );
  return [
    csvRow({ bereich, kennzahl: "Briefe insgesamt (Zähler, ungefiltert)", anzahl: stats.letterCount }),
    ...points.map((point) =>
      csvRow({
        bereich,
        kennzahl: "Briefe je Zeitabschnitt (Zähler, alle Quellen, bundesweit)",
        gruppe: point.partial ? `${point.label} (unvollständig)` : point.label,
        anzahl: point.count,
      }),
    ),
  ];
}

function orderedEntries<T extends string>(
  values: readonly T[],
  labels: Record<T, string>,
  counts: Partial<Record<T, number>>,
): Array<[string, number]> {
  return values.map((value): [string, number] => [labels[value], counts[value] ?? 0]);
}

function bewertungenRows(stats: InternalStats): CsvRow[] {
  const bereich = "Bewertungen";
  const { politicalActivation, ageGroups, letterHistory, ratingDistribution } = stats;
  return [
    csvRow({ bereich, kennzahl: "Bewertungen insgesamt", anzahl: stats.reviewCount }),
    csvRow({
      bereich,
      kennzahl: "Durchschnittliche Sterne",
      basis: stats.reviewCount,
      wert: stats.reviewCount > 0 ? formatDecimal(stats.averageRating) : "",
    }),
    ...distributionRows(
      bereich,
      "Sterne",
      ([5, 4, 3, 2, 1] as const).map((stars): [string, number] => [
        stars === 1 ? "1 Stern" : `${stars} Sterne`,
        ratingDistribution[stars] ?? 0,
      ]),
      stats.reviewCount,
    ),
    ...distributionRows(
      bereich,
      "Brief verschickt (Selbstauskunft)",
      [
        ["Ja", stats.sentCount],
        ["Nein", stats.notSentCount],
      ],
      stats.knownSendCount,
    ),
    ...distributionRows(
      bereich,
      "Politische Handlungsfähigkeit nach dem Brief",
      orderedEntries(
        POLITICAL_SELF_EFFICACY_VALUES,
        POLITICAL_SELF_EFFICACY_LABELS,
        politicalActivation.selfEfficacyDistribution,
      ),
      politicalActivation.selfEfficacyAnswerCount,
    ),
    ...distributionRows(
      bereich,
      "Erlebte politische Ohnmacht",
      orderedEntries(
        POLITICAL_POWERLESSNESS_FREQUENCY_VALUES,
        POLITICAL_POWERLESSNESS_FREQUENCY_LABELS,
        politicalActivation.powerlessnessDistribution,
      ),
      politicalActivation.powerlessnessAnswerCount,
    ),
    ...distributionRows(
      bereich,
      "Altersgruppe",
      orderedEntries(AGE_GROUP_VALUES, AGE_GROUP_LABELS, ageGroups.distribution),
      ageGroups.answerCount,
    ),
    ...distributionRows(
      bereich,
      "Schreiberfahrung vor dem Brief",
      orderedEntries(LETTER_HISTORY_VALUES, LETTER_HISTORY_LABELS, letterHistory.distribution),
      letterHistory.answerCount,
    ),
  ];
}

function rueckmeldungenRows(outcomes: OutcomeRoundStats[]): CsvRow[] {
  const rows: CsvRow[] = [];
  for (const round of [...outcomes].reverse()) {
    const bereich = `Rückmeldungen: ${round.label}`;
    const { path } = round;
    const step = (kennzahl: string, count: number, base: number) =>
      csvRow({ bereich, kennzahl, anzahl: count, basis: base, anteil: shareText(count, base) });
    rows.push(
      csvRow({ bereich, kennzahl: "Zugestellte Mails", anzahl: path.delivered }),
      step("Haben geantwortet", path.responded, path.delivered),
      step("Brief abgeschickt", path.sent, path.responded),
      step("Reaktion aus der Politik erhalten", path.replied, path.responded),
      ...distributionRows(
        bereich,
        "Würde wieder schreiben",
        orderedEntries(WRITE_AGAIN_VALUES, OUTCOME_LABELS.writeAgain, round.writeAgainCounts),
        round.writeAgainBase,
      ),
      ...efficacyByReplyRows(bereich, round),
    );
  }
  return rows;
}

function themenRows(stats: InternalStats): CsvRow[] {
  const bereich = "Themensignale";
  const { letterSignals } = stats;
  const sources: Array<[string, number]> = [
    ["Freie Anliegen", letterSignals.sourceCounts.free],
    ...sortedByCount(letterSignals.sourceCounts.campaign, (slug) => stats.campaignLabels[slug] ?? slug),
  ];
  return [
    csvRow({ bereich, kennzahl: "Freiwillige Themenfreigaben", anzahl: letterSignals.signalCount }),
    ...categoryRows(bereich, stats, letterSignals.signalCount),
    ...distributionRows(
      bereich,
      "Bundesland",
      sortedByCount(letterSignals.bundeslandCounts, bundeslandName),
      letterSignals.signalCount,
    ),
    ...distributionRows(bereich, "Quelle der Themensignale", sources, letterSignals.signalCount),
  ];
}

/** part null = alle vier Blöcke in der Reihenfolge der Seite. */
export function buildInternalStatsCsv({
  stats,
  outcomes,
  filter,
  part,
}: {
  stats: InternalStats;
  outcomes: OutcomeRoundStats[];
  filter: StatsFilter;
  part: InternalExportPart | null;
}): string {
  const include = (name: InternalExportPart) => part === null || part === name;
  const rows: CsvRow[] = [
    ...(include("briefe") ? briefeRows(stats, filter) : []),
    ...(include("bewertungen") ? bewertungenRows(stats) : []),
    ...(include("rueckmeldungen") ? rueckmeldungenRows(outcomes) : []),
    ...(include("themen") ? themenRows(stats) : []),
  ];
  const notes: string[] = [];
  if (include("rueckmeldungen")) notes.push("Rückmeldungen gelten bundesweit und unabhängig vom Filter.");
  if (include("themen")) notes.push("Oberkategorien: mehrere je Brief möglich.");
  return serialize({
    title: "Brief-nach-Berlin, interne Auswertung",
    fetchedAt: stats.fetchedAt,
    filterLine: filterText(filter, stats.campaignLabels, "/stats/intern"),
    rows,
    notes,
  });
}

// ---------------------------------------------------------------------------
// Links und Antworten

/** Link der Seite mit denselben Filtern, ohne Ansicht; part wählt den Block im Inhaber-Export. */
export function csvExportHref(query: StatsQuery, pathname: string, part?: string): string {
  const href = buildStatsHref(query, { ansicht: null }, pathname);
  if (!part) return href;
  return `${href}${href.includes("?") ? "&" : "?"}teil=${part}`;
}

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export function exportTextResponse(status: number, message: string): Response {
  return new Response(message, {
    status,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
