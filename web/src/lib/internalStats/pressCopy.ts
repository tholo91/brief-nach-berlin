import { formatNumber } from "@/lib/formatNumber";
import type { PressFigure, PressFigures, PublicPressFigures } from "./pressFigures";

export const SEND_SIGNAL_LABEL = "geben an, ihren Brief verschickt zu haben oder ihn unmittelbar zu verschicken";

const dateFormatter = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

export function formatPressDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

export type PressFigureEntry = {
  id: string;
  /** Kurztitel, auch als Kennzahl-Name im CSV. */
  title: string;
  figure: PressFigure;
  /** Satz mit Zahl, Bezugsgruppe, Zeitraum und Stand für Kopiertext und PDF. */
  sentence: string;
};

function describe(figure: PressFigure): string {
  const parts = [
    `${formatNumber(figure.positive)} von ${formatNumber(figure.base)}`,
    figure.selfReported ? "Selbstauskunft" : null,
    figure.source,
    figure.period,
    `Stand ${formatPressDate(figure.asOf)}`,
  ].filter(Boolean);
  return `(${parts.join(", ")})`;
}

/**
 * Einzige Quelle für Kopiertext und Presse-CSV: gleiche Einträge aus demselben Objekt,
 * damit Zahlen übereinstimmen. Kennzahlen unter der Mindestbasis erscheinen mit percent null und reason.
 */
export function pressFigureEntries(figures: PressFigures | PublicPressFigures): PressFigureEntry[] {
  const entries: PressFigureEntry[] = [
    {
      id: "leadQuote",
      title: "Aus der Ohnmacht ins Handeln",
      figure: figures.leadQuote,
      sentence: `${figures.leadQuote.percent} % der Schreibenden, die oft oder manchmal keine Idee haben, wie sie politisch etwas bewegen können, fühlen sich nach dem Brief eher politisch handlungsfähig ${describe(figures.leadQuote)}.`,
    },
    {
      id: "firstLetter",
      title: "Erster Brief an Politiker:innen",
      figure: figures.firstLetter,
      sentence: `${figures.firstLetter.percent} % schreiben nach eigener Angabe zum ersten Mal an Politiker:innen ${describe(figures.firstLetter)}.`,
    },
  ];
  if ("handwritten" in figures) {
    const { handwritten, sentAndResonance: sr, efficacyByReply: eff } = figures;
    entries.push(
      {
        id: "handwritten",
        title: "Von Hand geschrieben",
        figure: handwritten,
        sentence: `${handwritten.percent} % der gemeldeten Sendungen mit bekannter Versandart wurden von Hand geschrieben ${describe(handwritten)}; ${formatNumber(handwritten.unknownMethod)} Sendungen ohne bekannte Versandart.`,
      },
      {
        id: "sent",
        title: "Brief verschickt",
        figure: sr.sent,
        sentence: `${sr.sent.percent} % der Antwortenden melden, ihren Brief verschickt zu haben ${describe(sr.sent)}.`,
      },
      {
        id: "reaction",
        title: "Politische Reaktion",
        figure: sr.reaction,
        sentence: `${sr.reaction.percent} % der gemeldeten Sendungen erhielten eine politische Reaktion ${describe(sr.reaction)}.`,
      },
      {
        id: "responseRate",
        title: "Rücklauf der Nachbefragung",
        figure: sr.responseRate,
        sentence: `${sr.responseRate.percent} % der zugestellten Befragungsmails wurden beantwortet ${describe(sr.responseRate)}.`,
      },
      {
        id: "efficacyWithReply",
        title: "Handlungsfähig, mit politischer Antwort",
        figure: eff.withReply,
        sentence: `${eff.withReply.percent} % derer mit politischer Antwort fühlen sich eher handlungsfähig ${describe(eff.withReply)}.`,
      },
      {
        id: "efficacyWithoutReply",
        title: "Handlungsfähig, ohne politische Antwort",
        figure: eff.withoutReply,
        sentence: `${eff.withoutReply.percent} % derer ohne politische Antwort fühlen sich eher handlungsfähig ${describe(eff.withoutReply)}.`,
      },
    );
  }
  return entries;
}

/** Zitierfähige Sätze; Kennzahlen unter der Mindestbasis fehlen. Briefentwürfe stehen als eigener Satz. */
export function pressFigureLines(figures: PressFigures | PublicPressFigures): string[] {
  const lines = pressFigureEntries(figures)
    .filter((entry) => entry.figure.percent !== null)
    .map((entry) => entry.sentence);
  const drafts = figures.letterDrafts;
  lines.push(
    `${formatNumber(drafts.count)} Briefentwürfe wurden bisher erstellt, einschließlich Kampagnen (${drafts.period}, Stand ${formatPressDate(drafts.asOf)}).`,
  );
  return lines;
}
