import { monthYearLabel } from "@/lib/rueckmeldung/cohort";
import type { PublicPressData } from "@/lib/internalStats/publicTeaser";

/** Ein Punkt der Wachstumslinie: Datum (ISO, Tag genügt) und kumulierter Wert. */
export type GrowthPoint = { key: string; value: number };

export const GROWTH_MIN_POINTS = 4;

/**
 * Kumulierte Wochenpunkte, verschoben um den Bestand vor Beginn der Tageszählung,
 * damit das Linienende genau der großen Zahl (Gesamtzähler) entspricht, ohne Sprung.
 * Zu wenige Punkte: leere Liste (ruhiger Hinweis statt Linie).
 */
export function pressGrowthPoints(
  data: Pick<PublicPressData, "weekly" | "letterDrafts" | "asOf">,
): GrowthPoint[] {
  if (data.weekly.status !== "ready" || data.weekly.points.length < GROWTH_MIN_POINTS) return [];
  const last = data.weekly.points[data.weekly.points.length - 1];
  const offset = Math.max(0, data.letterDrafts.count - last.cumulative);
  return data.weekly.points.map((p) => ({ key: p.key, value: p.cumulative + offset }));
}

export function growthCaption(points: readonly GrowthPoint[], formatValue: (n: number) => string): string | null {
  if (points.length === 0) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const from = monthYearLabel(first.key);
  const to = monthYearLabel(last.key);
  if (!from || !to) return null;
  return `Von ${formatValue(first.value)} im ${from} auf ${formatValue(last.value)} im ${to}`;
}

export type GrowthGeometry = {
  line: string;
  area: string;
  start: { x: number; y: number; value: number };
  end: { x: number; y: number; value: number };
  baseline: number;
};

/** Reine Geometrie für Browser-SVG und PDF-SVG, damit beide dieselbe Linie zeigen. */
export function growthGeometry(
  points: readonly GrowthPoint[],
  box: { left: number; right: number; top: number; bottom: number },
): GrowthGeometry | null {
  if (points.length < 2) return null;
  const times = points.map((p) => Date.parse(p.key));
  if (times.some((t) => !Number.isFinite(t))) return null;
  const t0 = times[0];
  const span = Math.max(1, times[times.length - 1] - t0);
  const max = Math.max(1, ...points.map((p) => p.value));
  const round = (n: number) => Math.round(n * 10) / 10;
  const xy = points.map((p, i) => ({
    x: round(box.left + ((times[i] - t0) / span) * (box.right - box.left)),
    y: round(box.bottom - (p.value / max) * (box.bottom - box.top)),
    value: p.value,
  }));
  const line = xy.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const area = `${line} L${xy[xy.length - 1].x} ${box.bottom} L${xy[0].x} ${box.bottom} Z`;
  return { line, area, start: xy[0], end: xy[xy.length - 1], baseline: box.bottom };
}
