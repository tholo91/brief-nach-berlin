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
      <p className="font-body text-base text-warmgrau/80 mb-8">Einmal am Tag aktualisiert.</p>

      <div className="border-t border-waldgruen/15 pt-8">
        <p className="font-body text-4xl md:text-5xl font-bold text-waldgruen leading-none tabular-nums">
          {formatNumber(letterDrafts.count)}
        </p>
        <p className="font-body text-lg text-waldgruen-dark mt-2 mb-6">
          Briefentwürfe, gezählt seit Mitte Mai 2026<Star />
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
          {leadQuote.percent !== null ? (
            <p className="font-body text-lg text-waldgruen-dark leading-snug">
              {leadQuote.percent} % {LEAD_SENTENCE}
              <Star />
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-10 border-t border-waldgruen/15 pt-8">
        {firstLetter.percent !== null ? (
          <>
            <p className="font-body text-4xl md:text-5xl font-bold text-waldgruen leading-none tabular-nums">
              {firstLetter.percent} %
            </p>
            <p className="font-body text-lg text-waldgruen-dark mt-2">
              {FIRST_SENTENCE}
              <Star />
            </p>
          </>
        ) : (
          <>
            <p className="font-body text-lg text-waldgruen-dark">Erster Brief an die Politik</p>
            <p className="font-body text-base text-warmgrau/80 mt-1">{publicFigureFallback(firstLetter)}</p>
          </>
        )}
      </div>
    </section>
  );
}

function Star() {
  return (
    <a href="#zahlen-hinweise" className="text-waldgruen no-underline" aria-label="Hinweise zu den Zahlen">
      *
    </a>
  );
}

/** Kleingedrucktes zu den Live-Zahlen, steht ganz unten auf /presse. */
export function LiveFiguresNotes({ data }: { data: PublicPressData | null }) {
  if (!data) return null;
  const { leadQuote, firstLetter } = data;
  return (
    <div id="zahlen-hinweise" className="scroll-mt-24 border-t border-waldgruen/15 pt-6 font-body text-sm text-warmgrau/70 leading-relaxed space-y-2">
      <p>
        * Stand {formatPressDate(data.asOf)}, einmal am Tag aktualisiert. Nur Gesamtzahlen, keine Einzelangaben.{" "}
        {METHOD_NOTE}
      </p>
      <p>
        Handlungsfähigkeit: {figureBasisLine(leadQuote)}. Erster Brief: {figureBasisLine(firstLetter)}.
      </p>
      <p>
        Die{" "}
        <Link href="/stats" className="underline underline-offset-4 decoration-warmgrau/30 hover:text-waldgruen-dark">
          vollständige Statistik
        </Link>{" "}
        öffnet sich mit dem Pressepasswort, das ich auf Anfrage schicke.
      </p>
    </div>
  );
}
