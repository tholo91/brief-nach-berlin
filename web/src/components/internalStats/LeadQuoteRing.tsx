import type { ReactNode } from "react";

export type LeadQuoteRingProps = {
  /** Ganze Prozent oder null (zu wenige Antworten): dann Ersatzzeile statt Ring. */
  percent: number | null;
  /** Text für percent null, z. B. figure.reason. */
  fallback: string;
  /** Beschriftung unter der Zahl in der Mitte, kurz. */
  centerLabel?: ReactNode;
  /** Textalternative, z. B. "81 Prozent, 34 von 42 Antworten". */
  ariaLabel: string;
  className?: string;
};

const R = 52;
const C = 2 * Math.PI * R;

/**
 * Ring für genau einen Anteil. Die Zahl in der Mitte ist derselbe Wert wie das markierte Segment.
 * Server-tauglich, keine Animation.
 */
export function LeadQuoteRing({ percent, fallback, centerLabel, ariaLabel, className = "" }: LeadQuoteRingProps) {
  if (percent === null) {
    return <p className={`font-body text-base text-warmgrau/80 ${className}`}>{fallback}</p>;
  }
  const value = Math.min(100, Math.max(0, percent));
  return (
    <div className={`relative aspect-square w-40 shrink-0 sm:w-44 ${className}`} role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx={60} cy={60} r={R} fill="none" className="stroke-waldgruen/15" strokeWidth={10} />
        <circle
          cx={60}
          cy={60}
          r={R}
          fill="none"
          className="stroke-waldgruen"
          strokeWidth={10}
          strokeLinecap="butt"
          strokeDasharray={`${(value / 100) * C} ${C}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-body text-4xl font-bold leading-none tabular-nums text-waldgruen-dark sm:text-5xl">{value} %</span>
        {centerLabel ? <span className="mt-1 font-body text-xs text-warmgrau/70">{centerLabel}</span> : null}
      </div>
    </div>
  );
}
