import { CopyButton } from "@/components/internalStats/CopyButton";
import { formatNumber } from "@/lib/formatNumber";
import type { OutcomeRoundStats } from "@/lib/internalStats/outcomes";
import { formatPressDate, type PressFigureEntry } from "@/lib/internalStats/pressCopy";
import type { PressFigure, PressFigures } from "@/lib/internalStats/pressFigures";
import { SHARE_PERCENT_MIN_BASE } from "@/lib/internalStats/view";
import { outcomePeriodLabel, pressRoundLabel } from "@/lib/rueckmeldung/cohort";
import { bodyClass, entryById, FigureBlock, FIGURE_SCOPE, h2Class, smallClass } from "./shared";

function percentOf(positive: number, base: number): string {
  return base >= SHARE_PERCENT_MIN_BASE ? `${Math.round((positive / base) * 100)} %` : "k. A.";
}

/** Direkt beschrifteter horizontaler Balken: Gruppe, Zahl und Anteil an der Zeile, keine Legende. */
function GroupBar({ label, figure }: { label: string; figure: PressFigure }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 font-body text-base text-waldgruen-dark">
        <span className="font-semibold">{label}</span>
        {figure.percent !== null ? (
          <span className="tabular-nums">
            <strong className="text-lg">{figure.percent} %</strong>{" "}
            <span className="text-sm text-warmgrau">({formatNumber(figure.positive)} von {formatNumber(figure.base)})</span>
          </span>
        ) : (
          <span className="text-sm text-warmgrau">{figure.reason ?? "Noch zu wenige Antworten"}</span>
        )}
      </div>
      <div
        role={figure.percent !== null ? "img" : undefined}
        aria-label={figure.percent !== null ? `${label}: ${figure.percent} Prozent, ${figure.positive} von ${figure.base}` : undefined}
        aria-hidden={figure.percent === null ? true : undefined}
        className="mt-1.5 h-3 rounded-full bg-waldgruen/10"
      >
        {figure.percent !== null && <div className="h-full rounded-full bg-waldgruen" style={{ width: `${figure.percent}%` }} />}
      </div>
    </div>
  );
}

function SurveyTable({ outcomes }: { outcomes: OutcomeRoundStats[] }) {
  const rows = [...outcomes].reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-left font-body text-sm text-waldgruen-dark">
        <caption className="sr-only">Einzelne Nachbefragungen</caption>
        <thead>
          <tr className="border-b border-waldgruen/20 align-bottom">
            <th scope="col" className="py-2 pr-3 font-semibold">Nachbefragung</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Antworten</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Brief verschickt</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Reaktion</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Handlungsfähig mit Antwort</th>
            <th scope="col" className="py-2 font-semibold">ohne Antwort</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((round) => {
            const { withReply, withoutReply } = round.efficacyByReply;
            return (
              <tr key={round.cohort} className="border-b border-waldgruen/10 align-top tabular-nums">
                <th scope="row" className="py-3 pr-3 font-normal">
                  <span className="block font-semibold">{pressRoundLabel(round.label)}</span>
                  <span className="block text-xs text-warmgrau">{outcomePeriodLabel([round]) ?? ""}</span>
                  <span className="block text-xs text-warmgrau">Versand der Befragung {formatPressDate(round.sentAt)}</span>
                </th>
                <td className="py-3 pr-3">{formatNumber(round.path.responded)}</td>
                <td className="py-3 pr-3">{formatNumber(round.path.sent)} von {formatNumber(round.path.responded)} ({percentOf(round.path.sent, round.path.responded)})</td>
                <td className="py-3 pr-3">{formatNumber(round.path.replied)} von {formatNumber(round.path.sent)} ({percentOf(round.path.replied, round.path.sent)})</td>
                <td className="py-3 pr-3">{formatNumber(withReply.positive)} von {formatNumber(withReply.base)} ({percentOf(withReply.positive, withReply.base)})</td>
                <td className="py-3">{formatNumber(withoutReply.positive)} von {formatNumber(withoutReply.base)} ({percentOf(withoutReply.positive, withoutReply.base)})</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={`mt-3 ${smallClass}`}>„k. A.“: weniger als {SHARE_PERCENT_MIN_BASE} Antworten, deshalb keine Prozentzahl.</p>
    </div>
  );
}

/** Abschnitt 5: Versand, Reaktion, Handlungsfähigkeit mit und ohne Antwort. Zuerst Gesamtergebnis, Einzelwerte aufklappbar. */
export function PressAfterSending({
  figures,
  outcomes,
  entries,
}: {
  figures: PressFigures;
  outcomes: OutcomeRoundStats[];
  entries: readonly PressFigureEntry[];
}) {
  const { sent, reaction, responseRate } = figures.sentAndResonance;
  const { withReply, withoutReply } = figures.efficacyByReply;
  const hasAny = outcomes.length > 0;
  const barsBase = withReply.base > 0 || withoutReply.base > 0;
  return (
    <section aria-labelledby="press-after" className="mt-10 border-t border-waldgruen/15 pt-8">
      <h2 id="press-after" className={h2Class}>Was nach dem Abschicken passiert</h2>
      <p className={`mt-2 max-w-3xl ${bodyClass}`}>
        Gesamtergebnis aus allen Nachbefragungen per E-Mail, {FIGURE_SCOPE}. Alle Angaben sind freiwillig und selbst berichtet.
      </p>
      {hasAny ? (
        <>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            <FigureBlock
              figure={sent}
              title="Brief verschickt"
              sentence="der Antwortenden melden, ihren Brief verschickt zu haben."
              unit="Antwortenden"
              copyText={entryById(entries, "sent")?.sentence}
              copyLabel="Diesen Wert zitieren"
            />
            <FigureBlock
              figure={reaction}
              title="Politische Reaktion"
              sentence="der gemeldeten Sendungen erhielten eine politische Reaktion."
              unit="gemeldeten Sendungen"
              copyText={entryById(entries, "reaction")?.sentence}
              copyLabel="Diesen Wert zitieren"
            />
          </div>

          <div className="mt-10 max-w-2xl">
            <h3 className="font-body text-xl font-bold text-waldgruen-dark">Fühlen sie sich eher politisch handlungsfähig?</h3>
            <p className={`mt-1 ${bodyClass}`}>
              „Ja, deutlich“ oder „Eher ja“, getrennt nach Absender:innen mit und ohne politische Antwort. Nur Personen, die beide Fragen beantwortet haben.
            </p>
            {barsBase ? (
              <div className="mt-5 space-y-5">
                <GroupBar label="Mit politischer Antwort" figure={withReply} />
                <GroupBar label="Ohne politische Antwort" figure={withoutReply} />
              </div>
            ) : (
              <p className={`mt-4 ${bodyClass}`}>Noch keine Angaben zu beiden Fragen.</p>
            )}
            <p className={`mt-3 ${smallClass}`}>
              {withReply.period} · Stand {formatPressDate(withReply.asOf)} · Selbstauskunft
            </p>
            <p className={`mt-3 ${smallClass}`}>
              In die Gesamtzahlen fließen auch frühe Briefe ein, die fast nur an Bundestagsabgeordnete gingen. Spätere Briefe gingen auch an Landes- und Kommunalpolitik.
            </p>
            <p className="mt-3 font-body text-base font-semibold text-waldgruen-dark">Eine Antwort oder ein Eingehen auf das Anliegen belegt keine Lösung.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {withReply.percent !== null && <CopyHolder text={entryById(entries, "efficacyWithReply")?.sentence} label="Wert mit Antwort zitieren" />}
              {withoutReply.percent !== null && <CopyHolder text={entryById(entries, "efficacyWithoutReply")?.sentence} label="Wert ohne Antwort zitieren" />}
            </div>
          </div>

          <details className="group mt-8 rounded-xl border border-waldgruen/15 bg-white/70">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 font-body font-semibold text-waldgruen-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-waldgruen sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="text-base">Einzelne Nachbefragungen</span>
              <span aria-hidden="true" className="shrink-0 text-lg leading-none group-open:rotate-180">⌄</span>
            </summary>
            <div className="space-y-3 border-t border-waldgruen/10 px-4 py-4 sm:px-5">
              <p className={bodyClass}>
                Jede Nachbefragung hat einen eigenen Briefzeitraum.
                Rücklauf der Befragung: {responseRate.percent !== null ? `${responseRate.percent} %` : "noch zu wenige Daten"} ({formatNumber(responseRate.positive)} Antworten auf {formatNumber(responseRate.base)} zugestellte Mails).
              </p>
              <SurveyTable outcomes={outcomes} />
            </div>
          </details>
        </>
      ) : (
        <p className={`mt-4 ${bodyClass}`}>Es liegen noch keine Nachbefragungen vor.</p>
      )}
    </section>
  );
}

function CopyHolder({ text, label }: { text?: string; label: string }) {
  if (!text) return null;
  return <CopyButton text={text} label={label} />;
}
