import { monthYearLabel, outcomePeriodLabel } from "@/lib/rueckmeldung/cohort";
import type { InternalStats } from "./aggregate";
import type { OutcomeRoundStats } from "./outcomes";
import { SHARE_PERCENT_MIN_BASE } from "./view";

/**
 * Zentrale Pressekennzahlen: /presse, Presseansicht, Kopiertext, PDF und CSV lesen nur dieses Objekt.
 * Zähler und Nenner werden über Befragungen summiert, Prozente nie gemittelt. Fehlende Antworten
 * zählen nie negativ. Eine Befragung, die eine Frage nicht stellte, liefert dort Basis 0.
 */
export type PressFigure = {
  positive: number;
  base: number;
  /** Ganze Prozent; null unter SHARE_PERCENT_MIN_BASE Antworten. */
  percent: number | null;
  /** Erklärung, warum percent null ist; sonst null. */
  reason: string | null;
  /** Zeitraum als Text, bei Nachbefragungen "Briefe aus Oktober 2026 · nachgefragt im Dezember 2026". */
  period: string;
  source: string;
  /** Stand (ISO) der Auswertung. */
  asOf: string;
  /** Selbstauskunft der Befragten. */
  selfReported: boolean;
  note?: string;
};

export type PressFigures = {
  asOf: string;
  /** „Aus der Ohnmacht ins Handeln“. Die zweite Frage erscheint nur bei angekündigtem oder erfolgtem Versand. */
  leadQuote: PressFigure;
  /** Nur `first` von allen gültigen Angaben zur Schreiberfahrung. */
  firstLetter: PressFigure;
  /** Breitere interne Auswertung (`first` + `bnb_only`), getrennt benannt; nie als „erster Brief“ ausgeben. */
  firstLetterOrBnbOnly: PressFigure;
  /** Globaler Zähler inkl. Kampagnen, keine Aussage über Personen oder Versand. */
  letterDrafts: { count: number; period: string; source: string; asOf: string; selfReported: false; note?: string };
  /** Handschriftlich / Sendungen mit bekannter Versandart; unbekannte Versandart separat. */
  handwritten: PressFigure & { unknownMethod: number; sentTotal: number };
  sentAndResonance: {
    /** Gemeldeter Versand / Antwortende der Nachbefragung. */
    sent: PressFigure;
    /** Politische Reaktion / gemeldete Sendungen. */
    reaction: PressFigure;
    /** Antworten / zugestellte Befragungsmails. */
    responseRate: PressFigure;
  };
  /** Nur Absender:innen mit beiden Angaben, je Gruppe getrennt, keine Verknüpfung über Befragungen. */
  efficacyByReply: { withReply: PressFigure; withoutReply: PressFigure };
};

export type PublicPressFigures = {
  asOf: string;
  leadQuote: PressFigure;
  firstLetter: PressFigure;
  letterDrafts: PressFigures["letterDrafts"];
};

export function pressShare(positive: number, base: number): Pick<PressFigure, "positive" | "base" | "percent" | "reason"> {
  const safeBase = Math.max(0, base);
  const enough = safeBase >= SHARE_PERCENT_MIN_BASE;
  return {
    positive,
    base: safeBase,
    percent: enough ? Math.round((positive / safeBase) * 100) : null,
    reason: enough ? null : `Noch zu wenige Antworten (${safeBase} von mindestens ${SHARE_PERCENT_MIN_BASE})`,
  };
}

function sum<T>(items: readonly T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

function untilLabel(asOf: string): string {
  return monthYearLabel(asOf) ?? "";
}

export function buildPressFigures(stats: InternalStats, outcomes: readonly OutcomeRoundStats[]): PressFigures {
  const asOf = stats.fetchedAt;
  const { politicalActivation, letterHistory } = stats;

  const lead = (["often", "sometimes"] as const).map((key) => politicalActivation.efficacyByPowerlessness[key]);
  const leadQuote: PressFigure = {
    ...pressShare(sum(lead, (item) => item.positive), sum(lead, (item) => item.answered)),
    period: `Feedback direkt nach dem Brief, bis ${untilLabel(asOf)}`,
    source: "Freiwilliges Feedback direkt nach dem Brief",
    asOf,
    selfReported: true,
    note: "Personen, die „oft“ oder „manchmal“ keine Idee haben, wie sie politisch etwas bewegen können, und die Frage zur Handlungsfähigkeit beantworteten. „Kann ich noch nicht sagen“ zählt mit. Die zweite Frage erscheint nur bei angekündigtem oder erfolgtem Versand.",
  };

  const historyPeriod = letterHistory.answeredSince
    ? `Feedback seit ${monthYearLabel(letterHistory.answeredSince) ?? ""} bis ${untilLabel(asOf)}`
    : `Feedback direkt nach dem Brief, bis ${untilLabel(asOf)}`;
  const firstLetter: PressFigure = {
    ...pressShare(letterHistory.distribution.first, letterHistory.answerCount),
    period: historyPeriod,
    source: "Freiwilliges Feedback direkt nach dem Brief",
    asOf,
    selfReported: true,
    note: "Nur „Ja, das war mein erster Brief“ geteilt durch alle gültigen Angaben.",
  };
  const firstLetterOrBnbOnly: PressFigure = {
    ...pressShare(letterHistory.neverBeforeCount, letterHistory.answerCount),
    period: historyPeriod,
    source: "Freiwilliges Feedback direkt nach dem Brief",
    asOf,
    selfReported: true,
    note: "Breitere interne Auswertung: erster Brief oder bisher nur über Brief-nach-Berlin geschrieben.",
  };

  const letterDrafts = {
    count: stats.letterCount,
    period: `seit dem Start bis ${untilLabel(asOf)}`,
    source: "Zähler der erzeugten Briefentwürfe, einschließlich Kampagnen",
    asOf,
    selfReported: false as const,
    note: "Entwürfe, keine Aussage über Personen oder versendete Briefe.",
  };

  const survey = (
    contributing: readonly OutcomeRoundStats[],
  ): { period: string; source: string } => ({
    period: outcomePeriodLabel(contributing) ?? "Noch keine Nachbefragung mit Antworten",
    source: "Freiwillige Nachbefragung per E-Mail",
  });

  const withData = (has: (round: OutcomeRoundStats) => boolean) => outcomes.filter(has);

  const hwRounds = withData((r) => r.path.sent - r.path.sentMethodUnknown > 0);
  const hwPositive = sum(hwRounds, (r) => r.path.sentHandwritten);
  const hwBase = sum(hwRounds, (r) => r.path.sent - r.path.sentMethodUnknown);
  const unknownMethod = sum(outcomes, (r) => r.path.sentMethodUnknown);
  const handwritten = {
    ...pressShare(hwPositive, hwBase),
    ...survey(hwRounds),
    asOf,
    selfReported: true,
    note: "Nur gemeldete Sendungen mit bekannter Versandart; Sendungen ohne bekannte Versandart stehen separat.",
    unknownMethod,
    sentTotal: sum(outcomes, (r) => r.path.sent),
  };

  const respRounds = withData((r) => r.path.responded > 0);
  const sent: PressFigure = {
    ...pressShare(sum(respRounds, (r) => r.path.sent), sum(respRounds, (r) => r.path.responded)),
    ...survey(respRounds),
    asOf,
    selfReported: true,
    note: "Gemeldeter Versand unter den Antwortenden, nicht unter allen Angeschriebenen.",
  };
  const sentRounds = withData((r) => r.path.sent > 0);
  const reaction: PressFigure = {
    ...pressShare(sum(sentRounds, (r) => r.path.replied), sum(sentRounds, (r) => r.path.sent)),
    ...survey(sentRounds),
    asOf,
    selfReported: true,
    note: "Politische Reaktion unter den gemeldeten Sendungen.",
  };
  const deliveredRounds = withData((r) => r.path.delivered > 0);
  const responseRate: PressFigure = {
    ...pressShare(sum(deliveredRounds, (r) => r.path.responded), sum(deliveredRounds, (r) => r.path.delivered)),
    ...survey(deliveredRounds),
    asOf,
    selfReported: false,
    note: "Antworten je zugestellter Befragungsmail.",
  };

  const group = (key: "withReply" | "withoutReply"): PressFigure => {
    const rounds = withData((r) => r.efficacyByReply[key].base > 0);
    return {
      ...pressShare(sum(rounds, (r) => r.efficacyByReply[key].positive), sum(rounds, (r) => r.efficacyByReply[key].base)),
      ...survey(rounds),
      asOf,
      selfReported: true,
      note: "Nur Absender:innen mit Angaben zu Reaktion und Handlungsfähigkeit; nur Befragungen, die beides fragten.",
    };
  };

  return {
    asOf,
    leadQuote,
    firstLetter,
    firstLetterOrBnbOnly,
    letterDrafts,
    handwritten,
    sentAndResonance: { sent, reaction, responseRate },
    efficacyByReply: { withReply: group("withReply"), withoutReply: group("withoutReply") },
  };
}

export function toPublicPressFigures(figures: PressFigures): PublicPressFigures {
  return {
    asOf: figures.asOf,
    leadQuote: figures.leadQuote,
    firstLetter: figures.firstLetter,
    letterDrafts: figures.letterDrafts,
  };
}
