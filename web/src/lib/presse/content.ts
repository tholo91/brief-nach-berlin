import { formatNumber } from "@/lib/formatNumber";
import { monthYearLabel } from "@/lib/rueckmeldung/cohort";
import { formatPressDate } from "@/lib/internalStats/pressCopy";
import type { PressFigure } from "@/lib/internalStats/pressFigures";

// Texte von Thomas (Entwurf 12.12.2026), wörtlich. Seite und PDF lesen von hier.
export const WHO_I_AM =
  "Moin, ich bin Thomas aus Bremen. Brief-nach-Berlin baue und betreibe ich allein, als Projekt unter dem Dach der WeAid gGmbH. Mein Ziel: Wer sich über etwas ärgert, hat in drei Minuten einen Brief an die Person, die es ändern kann. Kostenlos, ohne Konto, mit europäischer KI.";

export const RICCI_TITLE = "„Mama Ricci wird politisch“";
export const RICCI_TEXT =
  "Meine Mutter Ricci war die erste Nutzerin. Sie wohnt in Duisburg-Homberg, und der Weg, auf dem sie mit ihrem Hund Gassi geht, war ewig zugewuchert. Sie hat einen Brief an ihren Abgeordneten Mahmut Özdemir geschrieben, mit der Hand. Eine Mitarbeiterin aus seinem Büro rief an und kam vorbei, wenig später war der Weg frei. Seitdem hat sie weitere Briefe geschrieben, unter anderem an Ministerpräsident Hendrik Wüst, und war schon drei-, viermal bei Terminen in ihrem Wahlkreis. Als sie Özdemir Anfang November das erste Mal traf, begrüßte er sie mit: „Da kommt ja meine Brieffreundin.“ Vorher war Politik für sie vor allem überfordernd. Heute nimmt sie andere mit.";

export const TOPICS = [
  {
    title: "Ohnmacht und Nachrichtenmüdigkeit.",
    text: "Was hilft, wenn Nachrichten nur noch lähmen? Ein kleiner, konkreter Schritt.",
  },
  {
    title: "Warum Handschrift wirkt.",
    text: "Was in Abgeordnetenbüros mit einem Brief passiert, der mit der Hand geschrieben wurde.",
  },
  {
    title: "Allein gebaut, mit europäischer KI.",
    text: "Wie ich das Projekt solo betreibe, ohne Nutzerkonten, mit Mistral statt US-Modell.",
  },
] as const;

export const DATA_SENTENCE = "Gruppendaten für eigene Auswertungen schicke ich auf Anfrage.";

export const INTERVIEW_MAIL_SUBJECT = "Interviewanfrage: Brief-nach-Berlin";
export const INTERVIEW_MAIL_BODY =
  "Hallo Thomas,\n\nich schreibe für [Medium] und hätte gern ein Interview zu [Thema].\n\nViele Grüße\n";
export const DATA_MAIL_SUBJECT = "Presseanfrage: Gruppendaten";
export const DATA_MAIL_BODY =
  "Hallo Thomas,\n\nich arbeite an [Projekt] und hätte gern Gruppendaten von Brief-nach-Berlin.\n\nViele Grüße\n";

export const LEAD_TITLE = "Aus der Ohnmacht ins Handeln";
export const LEAD_SENTENCE =
  "der Schreibenden, die oft oder manchmal keine Idee haben, wie sie politisch etwas bewegen können, fühlen sich nach dem Brief eher politisch handlungsfähig.";
export const FIRST_SENTENCE =
  "hatten vorher noch nie an die Politik geschrieben und haben sich mit Brief-nach-Berlin zum ersten Mal getraut.";
export const METHOD_NOTE =
  "Selbstauskunft aus freiwilligem Feedback direkt nach dem Brief. Prozentwerte zeige ich erst ab 30 Antworten. Briefentwürfe sind Entwürfe, keine versendeten Briefe.";

/** "12 von 40 Antworten · Stand 13.12.2026 · Selbstauskunft" */
export function figureBasisLine(figure: PressFigure): string {
  const parts = [
    figure.percent === null
      ? null
      : `${formatNumber(figure.positive)} von ${formatNumber(figure.base)} Antworten`,
    `Stand ${formatPressDate(figure.asOf)}`,
    figure.selfReported ? "Selbstauskunft" : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

export function figureFallback(figure: PressFigure): string {
  return figure.reason ?? "Noch zu wenige Antworten für eine Prozentzahl.";
}

/** Die öffentliche Presseansicht darf kleine Stichproben nicht exakt beziffern. */
export function publicFigureFallback(figure: PressFigure): string {
  return figure.percent === null
    ? "Noch zu wenige Antworten für eine Prozentzahl."
    : figureFallback(figure);
}

export function draftsPeriod(asOf: string): string {
  return `seit dem Start bis ${monthYearLabel(asOf) ?? ""}`.trim();
}
