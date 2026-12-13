import type { ColumnPoint } from "@/components/internalStats/ColumnChart";
import type { TimeRange } from "./aggregate";
import { isoWeekKey } from "./view";

export type DailyDraftRow = {
  day: string;
  total: number;
  campaign: number;
};

function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function mondayOfWeek(day: string): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  const weekday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - weekday);
  return date.toISOString().slice(0, 10);
}

export function weeklyDraftWindow(timeRange: TimeRange, today: string) {
  const currentMonday = mondayOfWeek(today);
  const start = addDays(currentMonday, timeRange === 30 ? -28 : -84);
  return { start, currentMonday };
}

export function buildWeeklyDraftPoints(
  rows: DailyDraftRow[],
  timeRange: TimeRange,
  withoutCampaigns: boolean,
  today: string,
  firstRecordedDay = rows[0]?.day,
): ColumnPoint[] {
  if (!firstRecordedDay) return [];

  const { start, currentMonday } = weeklyDraftWindow(timeRange, today);
  const firstCompleteWeek = addDays(mondayOfWeek(firstRecordedDay), 7);
  const totals = new Map<string, number>();

  for (const row of rows) {
    const week = mondayOfWeek(row.day);
    const count = withoutCampaigns ? row.total - row.campaign : row.total;
    totals.set(week, (totals.get(week) ?? 0) + count);
  }

  const points: ColumnPoint[] = [];
  for (let weekStart = start; weekStart < currentMonday; weekStart = addDays(weekStart, 7)) {
    const weekEnd = addDays(weekStart, 6);
    if (weekStart < firstCompleteWeek) continue;
    points.push({
      key: weekStart,
      label: `KW ${Number(isoWeekKey(weekStart).slice(-2))}`,
      count: totals.get(weekStart) ?? 0,
      detail: `${weekStart} bis ${weekEnd}`,
    });
  }

  return points;
}

export type CumulativeDraftPoint = {
  /** Montag der Woche (ISO). */
  key: string;
  label: string;
  /** Entwürfe in dieser Woche. */
  count: number;
  /** Alle Entwürfe seit Start der Tageszählung bis Wochenende. */
  cumulative: number;
  detail: string;
};

/**
 * Kumulierte Wochenpunkte seit Start, ungefiltert (mit Kampagnen): nur volle Wochen,
 * keine laufende Woche, keine angefangene Installationswoche. Summiert alle Tageszeilen, daher monoton steigend.
 */
export function buildCumulativeWeeklyPoints(
  rows: DailyDraftRow[],
  today: string,
  firstRecordedDay = rows[0]?.day,
): CumulativeDraftPoint[] {
  if (!firstRecordedDay) return [];
  const currentMonday = mondayOfWeek(today);
  const firstCompleteWeek = addDays(mondayOfWeek(firstRecordedDay), 7);
  const totals = new Map<string, number>();
  for (const row of rows) {
    const week = mondayOfWeek(row.day);
    totals.set(week, (totals.get(week) ?? 0) + Math.max(0, row.total));
  }
  let cumulative = 0;
  for (const [week, count] of totals) {
    if (week < firstCompleteWeek) cumulative += count;
  }
  const points: CumulativeDraftPoint[] = [];
  for (let weekStart = firstCompleteWeek; weekStart < currentMonday; weekStart = addDays(weekStart, 7)) {
    const count = totals.get(weekStart) ?? 0;
    cumulative += count;
    points.push({
      key: weekStart,
      label: `KW ${Number(isoWeekKey(weekStart).slice(-2))}`,
      count,
      cumulative,
      detail: `${weekStart} bis ${addDays(weekStart, 6)}`,
    });
  }
  return points;
}

export type DraftGrowthWindow = {
  /** Montag des ersten Wochenfensters (ISO). */
  from: string;
  /** Sonntag der letzten Woche des Fensters (ISO). */
  to: string;
  /** Entwürfe im Fenster (nur aus erfassten Tagen). */
  total: number;
  /** Davon aus Kampagnen. */
  campaign: number;
  /** Vollständig erfasste Wochen im Fenster (0 bis 4). */
  weeks: number;
};

export type DraftGrowth = {
  /** Die letzten vier vollständigen Kalenderwochen vor der laufenden. */
  recent: DraftGrowthWindow;
  /** Die vier Wochen davor. */
  previous: DraftGrowthWindow;
  /** Beide Fenster bestehen aus vier vollständig erfassten Wochen. */
  complete: boolean;
  /** Ganze Prozent Veränderung; nur bei vollständiger Basis und Vorperiode größer 0, sonst null. */
  percent: number | null;
  /** Kurzer Grund, warum keine Prozentzahl steht; sonst null. */
  reason: string | null;
  /** Erster erfasster Tag der Tageszählung. */
  recordedSince: string;
};

export const GROWTH_WEEKS = 4;

function formatDay(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}.${month}.${year}`;
}

/**
 * Vier vollständig erfasste Kalenderwochen (Mo bis So, Europe/Berlin, vor der laufenden Woche)
 * gegen die vier davor. Eine Woche zählt nur, wenn sie nach der Installationswoche der Tageszählung
 * beginnt (gleiche Regel wie die Wochensäulen). Tage ohne Zeile nach Erfassungsbeginn zählen null,
 * denn die Tageszeile entsteht erst mit dem ersten Entwurf des Tages. Reine Funktion, bundesweit.
 */
export function buildDraftGrowth(
  rows: DailyDraftRow[],
  today: string,
  firstRecordedDay = rows[0]?.day,
): DraftGrowth | null {
  if (!firstRecordedDay) return null;
  const currentMonday = mondayOfWeek(today);
  const firstCompleteWeek = addDays(mondayOfWeek(firstRecordedDay), 7);

  const windowFor = (firstMonday: string): DraftGrowthWindow => {
    const lastMonday = addDays(firstMonday, 7 * (GROWTH_WEEKS - 1));
    const to = addDays(lastMonday, 6);
    let weeks = 0;
    for (let monday = firstMonday; monday <= lastMonday; monday = addDays(monday, 7)) {
      if (monday >= firstCompleteWeek) weeks += 1;
    }
    let total = 0;
    let campaign = 0;
    for (const row of rows) {
      if (row.day < firstMonday || row.day > to || row.day < firstCompleteWeek) continue;
      total += Math.max(0, row.total);
      campaign += Math.max(0, Math.min(row.campaign, row.total));
    }
    return { from: firstMonday, to, total, campaign, weeks };
  };

  const recent = windowFor(addDays(currentMonday, -7 * GROWTH_WEEKS));
  const previous = windowFor(addDays(currentMonday, -14 * GROWTH_WEEKS));
  const complete = recent.weeks === GROWTH_WEEKS && previous.weeks === GROWTH_WEEKS;

  let reason: string | null = null;
  if (!complete) {
    reason = `Noch keine acht vollständig erfasste Wochen (Tageszählung seit ${formatDay(firstRecordedDay)}).`;
  } else if (previous.total === 0) {
    reason = "In den vier Wochen davor gab es keine Entwürfe, ein Prozentwert wäre irreführend.";
  }
  const percent =
    reason === null
      ? Math.sign(recent.total - previous.total) *
        Math.round((Math.abs(recent.total - previous.total) / previous.total) * 100)
      : null;

  return { recent, previous, complete, percent, reason, recordedSince: firstRecordedDay };
}
