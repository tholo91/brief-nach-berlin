import { CopyButton } from "@/components/internalStats/CopyButton";
import { LeadQuoteRing } from "@/components/internalStats/LeadQuoteRing";
import { formatNumber } from "@/lib/formatNumber";
import {
  POLITICAL_POWERLESSNESS_FREQUENCY_LABELS,
  POLITICAL_SELF_EFFICACY_LABELS,
} from "@/lib/feedback/politicalActivation";
import type { PressFigureEntry } from "@/lib/internalStats/pressCopy";
import type { PressFigure } from "@/lib/internalStats/pressFigures";
import { STAT_QUESTIONS } from "@/lib/internalStats/questions";
import { LEAD_TITLE, figureFallback } from "@/lib/presse/content";
import { basisLine, bodyClass, h2Class, smallClass } from "./shared";

const powerlessnessOptions = Object.values(POLITICAL_POWERLESSNESS_FREQUENCY_LABELS);
const efficacyOptions = Object.values(POLITICAL_SELF_EFFICACY_LABELS);

/** Abschnitt 1: Leitquote mit Ring, Gruppe und Gefühl in zwei Sätzen, Methodik zum Aufklappen. */
export function PressLead({ figure, entry }: { figure: PressFigure; entry?: PressFigureEntry }) {
  const power = STAT_QUESTIONS.powerlessness;
  const efficacy = STAT_QUESTIONS.efficacy;
  return (
    <section aria-labelledby="press-lead" className="pt-2">
      <h2 id="press-lead" className={h2Class}>{LEAD_TITLE}</h2>
      <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
        <LeadQuoteRing
          percent={figure.percent}
          fallback={figureFallback(figure)}
          centerLabel="eher handlungsfähig"
          ariaLabel={`${figure.percent} Prozent, ${figure.positive} von ${figure.base} Antworten`}
        />
        <div className="min-w-0 max-w-xl">
          <p className="font-body text-lg leading-snug text-waldgruen-dark">
            <span className="font-semibold">Gruppe:</span> Schreibende, die oft oder manchmal keine Idee haben, wie sie politisch etwas bewegen können.
          </p>
          <p className="mt-2 font-body text-lg leading-snug text-waldgruen-dark">
            <span className="font-semibold">Gefühl, selbst berichtet:</span> Sie fühlen sich nach dem Brief eher politisch handlungsfähig.
          </p>
          <p className={`mt-3 ${smallClass}`}>
            {figure.percent !== null ? basisLine(figure) : `${formatNumber(figure.positive)} von ${formatNumber(figure.base)} Antworten · bundesweit, gesamter Zeitraum`}
          </p>
          <p className={smallClass}>{figure.period}</p>
          {entry && figure.percent !== null ? (
            <div className="mt-3">
              <CopyButton text={entry.sentence} label="Diesen Wert zitieren" />
            </div>
          ) : null}
        </div>
      </div>

      <details className="group mt-6 rounded-xl border border-waldgruen/15 bg-white/70">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 font-body font-semibold text-waldgruen-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-waldgruen sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="text-base">So wurde gefragt</span>
          <span aria-hidden="true" className="shrink-0 text-lg leading-none group-open:rotate-180">⌄</span>
        </summary>
        <div className="space-y-5 border-t border-waldgruen/10 px-4 py-4 sm:px-5">
          <div>
            <h3 className="font-body text-base font-semibold text-waldgruen-dark">Erste Frage: Gruppe</h3>
            <p className={`mt-1 ${bodyClass}`}>„{power.question}“</p>
            <p className={smallClass}>Antworten: {powerlessnessOptions.join(", ")}. In die Gruppe zählen „Oft“ und „Manchmal“. {power.asked}</p>
          </div>
          <div>
            <h3 className="font-body text-base font-semibold text-waldgruen-dark">Zweite Frage: Gefühl</h3>
            <p className={`mt-1 ${bodyClass}`}>„{efficacy.question}“</p>
            <p className={smallClass}>Antworten: {efficacyOptions.join(", ")}. Positiv zählen „{POLITICAL_SELF_EFFICACY_LABELS.clearly_yes}“ und „{POLITICAL_SELF_EFFICACY_LABELS.rather_yes}“. „{POLITICAL_SELF_EFFICACY_LABELS.unsure}“ bleibt im Nenner.</p>
          </div>
          <div>
            <h3 className="font-body text-base font-semibold text-waldgruen-dark">Einschränkungen</h3>
            <ul className={`mt-1 list-disc space-y-1 pl-5 ${bodyClass}`}>
              <li>Freiwillige, anonyme Selbstauskunft direkt nach dem Brief, keine repräsentative Umfrage.</li>
              <li>Die zweite Frage sehen nur Personen, die ihren Brief verschicken oder gleich verschicken.</li>
              <li>Es gibt keinen Vorher-Nachher-Vergleich derselben Personen.</li>
              <li>Die Zahl belegt nicht, dass die Handschrift das Gefühl verursacht.</li>
              <li>Prozentwerte zeige ich erst ab 30 Antworten.</li>
            </ul>
          </div>
        </div>
      </details>
    </section>
  );
}
