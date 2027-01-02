import { CopyButton } from "@/components/internalStats/CopyButton";
import { formatNumber } from "@/lib/formatNumber";
import type { OutcomeRoundStats } from "@/lib/internalStats/outcomes";
import { formatPressDate, type PressFigureEntry } from "@/lib/internalStats/pressCopy";
import type { PressFigure, PressFigures } from "@/lib/internalStats/pressFigures";
import { bodyClass, entryById, FigureBlock, FIGURE_SCOPE, h2Class, smallClass } from "./shared";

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

/** Abschnitt 5: Versand, Reaktion, Handlungsfähigkeit mit und ohne Antwort. Nur Gesamtergebnis, einzelne Runden stehen auf /stats/intern. */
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

          <p className={`mt-6 ${smallClass}`}>
            Rücklauf der Nachbefragungen: {responseRate.percent !== null ? `${responseRate.percent} %` : "noch zu wenige Daten"} ({formatNumber(responseRate.positive)} Antworten auf {formatNumber(responseRate.base)} zugestellte Mails).
          </p>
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
