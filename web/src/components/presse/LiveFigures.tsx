import Link from "next/link";
import { GrowthLine } from "@/components/internalStats/GrowthLine";
import { LeadQuoteRing } from "@/components/internalStats/LeadQuoteRing";
import { formatNumber } from "@/lib/formatNumber";
import type { PublicPressData } from "@/lib/internalStats/publicTeaser";
import { formatPressDate } from "@/lib/internalStats/pressCopy";
import { pressGrowthPoints } from "@/lib/presse/growth";
import {
  FIRST_SENTENCE,
  LEAD_SENTENCE,
  LEAD_TITLE,
  METHOD_NOTE,
  draftsPeriod,
  figureBasisLine,
  publicFigureFallback,
} from "@/lib/presse/content";

/** Live-Zahlen für /presse: nur öffentliche Aggregate aus getPublicPressFigures(). */
export function LiveFigures({ data }: { data: PublicPressData | null }) {
  if (!data) {
    return (
      <section aria-labelledby="live-zahlen" className="mb-16">
        <h2 id="live-zahlen" className="font-body text-2xl md:text-3xl font-bold text-waldgruen-dark mb-3">Live-Zahlen</h2>
        <p className="font-body text-base text-warmgrau/80">
          Die aktuellen Zahlen sind gerade nicht erreichbar. Ich schicke sie Medien gern direkt zu.
        </p>
      </section>
    );
  }

  const { leadQuote, firstLetter, letterDrafts } = data;
  const growth = pressGrowthPoints(data);

  return (
    <section aria-labelledby="live-zahlen" className="mb-16">
      <h2 id="live-zahlen" className="font-body text-2xl md:text-3xl font-bold text-waldgruen-dark mb-2">Live-Zahlen</h2>
      <p className="font-body text-base text-warmgrau/80 mb-8">
        Stand {formatPressDate(data.asOf)}, einmal am Tag aktualisiert. Nur Gesamtzahlen, keine Einzelangaben.
      </p>

      <div className="border-t border-waldgruen/15 pt-8">
        <p className="font-body text-4xl md:text-5xl font-bold text-waldgruen leading-none tabular-nums">
          {formatNumber(letterDrafts.count)}
        </p>
        <p className="font-body text-lg text-waldgruen-dark mt-2">Briefentwürfe insgesamt</p>
        <p className="font-body text-sm text-warmgrau/70 mt-1 mb-6">
          {draftsPeriod(letterDrafts.asOf)}. Entwürfe, keine Aussage über Personen oder versendete Briefe.
        </p>
        <GrowthLine points={growth} />
      </div>

      <div className="mt-10 border-t border-waldgruen/15 pt-8">
        <h3 className="font-body text-xl font-bold text-waldgruen-dark mb-5">{LEAD_TITLE}</h3>
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <LeadQuoteRing
            percent={leadQuote.percent}
            fallback={publicFigureFallback(leadQuote)}
            centerLabel="eher handlungsfähig"
            ariaLabel={
              leadQuote.percent === null
                ? "Noch zu wenige Antworten für eine Prozentzahl."
                : `${leadQuote.percent} Prozent, ${leadQuote.positive} von ${leadQuote.base} Antworten`
            }
          />
          <div>
            {leadQuote.percent !== null ? (
              <p className="font-body text-lg text-waldgruen-dark leading-snug">
                {leadQuote.percent} % {LEAD_SENTENCE}
              </p>
            ) : null}
            <p className="font-body text-sm text-warmgrau/70 mt-2">{figureBasisLine(leadQuote)}</p>
          </div>
        </div>
      </div>

      <div className="mt-10 border-t border-waldgruen/15 pt-8">
        {firstLetter.percent !== null ? (
          <>
            <p className="font-body text-4xl md:text-5xl font-bold text-waldgruen leading-none tabular-nums">
              {firstLetter.percent} %
            </p>
            <p className="font-body text-lg text-waldgruen-dark mt-2">{FIRST_SENTENCE}</p>
          </>
        ) : (
          <>
            <p className="font-body text-lg text-waldgruen-dark">Erster Brief an die Politik</p>
            <p className="font-body text-base text-warmgrau/80 mt-1">{publicFigureFallback(firstLetter)}</p>
          </>
        )}
        <p className="font-body text-sm text-warmgrau/70 mt-2">{figureBasisLine(firstLetter)}</p>
      </div>

      <p className="font-body text-sm text-warmgrau/70 mt-8">{METHOD_NOTE}</p>

      <div className="mt-8 flex flex-col items-start gap-2">
        <Link
          href="/stats"
          className="inline-block font-body font-bold text-creme bg-waldgruen-dark hover:bg-waldgruen px-6 py-3 rounded-sm transition-colors"
        >
          Vollständige Statistik &rarr;
        </Link>
        <p className="font-body text-sm text-warmgrau/70">Mit dem Pressepasswort, das ich auf Anfrage schicke.</p>
      </div>
    </section>
  );
}
