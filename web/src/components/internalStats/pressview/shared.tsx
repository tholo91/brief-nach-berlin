import type { ReactNode } from "react";
import { CopyButton } from "@/components/internalStats/CopyButton";
import { formatNumber } from "@/lib/formatNumber";
import { formatPressDate, type PressFigureEntry } from "@/lib/internalStats/pressCopy";
import type { PressFigure } from "@/lib/internalStats/pressFigures";
import { figureFallback } from "@/lib/presse/content";

export const FIGURE_SCOPE = "bundesweit, gesamter Zeitraum";

export const bodyClass = "font-body text-sm leading-relaxed text-warmgrau";
export const smallClass = "font-body text-sm leading-snug text-warmgrau/75";
export const h2Class = "font-body text-2xl font-bold leading-tight text-waldgruen-dark md:text-3xl";
export const sectionClass = "border-t border-waldgruen/15 pt-8 mt-10";
export const linkClass =
  "rounded-sm text-waldgruen-dark underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen";
const mediumNumber = "font-body text-4xl font-bold leading-none tabular-nums text-waldgruen sm:text-5xl";

/** "410 von 467 Antworten · bundesweit, gesamter Zeitraum · Stand 13.12.2026 · Selbstauskunft" */
export function basisLine(figure: PressFigure, unit = "Antworten"): string {
  return [
    `${formatNumber(figure.positive)} von ${formatNumber(figure.base)} ${unit}`,
    FIGURE_SCOPE,
    `Stand ${formatPressDate(figure.asOf)}`,
    figure.selfReported ? "Selbstauskunft" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function entryById(entries: readonly PressFigureEntry[], id: string): PressFigureEntry | undefined {
  return entries.find((entry) => entry.id === id);
}

/** Mittelgroße Kennzahl: Zahl, ein Satz, Basiszeile, Kopiertext direkt am Wert. */
export function FigureBlock({
  figure,
  title,
  sentence,
  unit,
  copyText,
  copyLabel,
  extra,
}: {
  figure: PressFigure;
  title: string;
  sentence: string;
  unit?: string;
  copyText?: string;
  copyLabel: string;
  extra?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      {figure.percent !== null ? (
        <>
          <p className={mediumNumber}>{figure.percent} %</p>
          <p className="mt-2 font-body text-lg leading-snug text-waldgruen-dark">{sentence}</p>
        </>
      ) : (
        <>
          <p className="font-body text-lg font-semibold leading-snug text-waldgruen-dark">{title}</p>
          <p className="mt-1 font-body text-base text-warmgrau/80">{figureFallback(figure)}</p>
        </>
      )}
      <p className={`mt-2 ${smallClass}`}>{basisLine(figure, unit)}</p>
      <p className={smallClass}>{figure.period}</p>
      {extra}
      {copyText && figure.percent !== null ? (
        <div className="mt-3">
          <CopyButton text={copyText} label={copyLabel} />
        </div>
      ) : null}
    </div>
  );
}
