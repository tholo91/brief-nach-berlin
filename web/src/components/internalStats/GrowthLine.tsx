import { formatNumber } from "@/lib/formatNumber";
import { monthYearLabel } from "@/lib/rueckmeldung/cohort";
import { GROWTH_MIN_POINTS, growthCaption, growthGeometry, type GrowthPoint } from "@/lib/presse/growth";

export type GrowthLineProps = {
  /** Kumulierte Werte, aufsteigend nach Datum (key = ISO-Datum). */
  points: readonly GrowthPoint[];
  /** Kurzer Name der Reihe, nur für die Textalternative. */
  seriesLabel?: string;
  /** Unter dieser Punktzahl zeigt die Komponente einen ruhigen Hinweis statt der Linie. */
  minPoints?: number;
  className?: string;
};

const W = 360;
const H = 176;
const BOX = { left: 10, right: 336, top: 34, bottom: 138 };

/**
 * Steigende Linie ohne Hover: Endwert direkt am Linienende, Start- und Endmonat an der Achse,
 * Textalternative als sichtbare Bildunterschrift. Server-tauglich, keine Animation.
 */
export function GrowthLine({ points, seriesLabel = "Briefentwürfe insgesamt", minPoints = GROWTH_MIN_POINTS, className = "" }: GrowthLineProps) {
  const geometry = points.length >= minPoints ? growthGeometry(points, BOX) : null;
  const caption = growthCaption(points, formatNumber);
  if (!geometry || !caption) {
    return (
      <p className={`font-body text-base text-warmgrau/80 ${className}`}>
        Der Verlauf erscheint, sobald genug Wochen gezählt sind.
      </p>
    );
  }
  const first = points[0];
  const last = points[points.length - 1];
  const { start, end } = geometry;
  return (
    <figure className={className}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${seriesLabel}. ${caption}.`}
        className="block h-auto w-full max-w-md overflow-visible"
      >
        <path d={geometry.area} className="fill-waldgruen/10" />
        <line x1={BOX.left} x2={BOX.right} y1={geometry.baseline} y2={geometry.baseline} className="stroke-waldgruen/25" strokeWidth={1} />
        <path d={geometry.line} fill="none" className="stroke-waldgruen" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={start.x} cy={start.y} r={3.5} className="fill-waldgruen" />
        <text x={start.x} y={start.y - 10} fontSize={13} className="fill-warmgrau/80 font-body tabular-nums">
          {formatNumber(start.value)}
        </text>
        <circle cx={end.x} cy={end.y} r={5} className="fill-airmail-rot" />
        <text x={end.x + 8} y={end.y - 12} textAnchor="end" fontSize={16} fontWeight={700} className="fill-waldgruen-dark font-body tabular-nums">
          {formatNumber(end.value)}
        </text>
        <text x={BOX.left} y={H - 14} fontSize={12} className="fill-warmgrau/70 font-body">
          {monthYearLabel(first.key)}
        </text>
        <text x={BOX.right + 8} y={H - 14} textAnchor="end" fontSize={12} className="fill-warmgrau/70 font-body">
          {monthYearLabel(last.key)}
        </text>
      </svg>
      <figcaption className="mt-2 font-body text-sm text-warmgrau/80">{seriesLabel}: {caption}</figcaption>
    </figure>
  );
}
