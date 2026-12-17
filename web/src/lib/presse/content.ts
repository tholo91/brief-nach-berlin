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

/** "Über 10.000 Briefe seit Mai 2026": auf volle Tausend abgerundet, wächst mit dem Zähler. */
export function pressHeadline(draftCount: number): string {
  if (draftCount < 1000) return "Briefe an die Politik, von Hand geschrieben";
  return `Über ${formatNumber(Math.floor(draftCount / 1000) * 1000)} Briefe seit Mai 2026`;
}

export const PRESS_DEK =
  "Brief-nach-Berlin macht aus ein paar Sätzen einen persönlichen Brief an die zuständige Abgeordnete oder den zuständigen Abgeordneten. Die Menschen schreiben ihn von Hand ab und schicken ihn selbst mit der Post.";

export const PRESS_BOILERPLATE =
  "Brief-nach-Berlin ist ein kostenloses Online-Tool, das aus ein paar Sätzen Ärger einen persönlichen Brief an die zuständige Abgeordnete oder den zuständigen Abgeordneten macht. Wer es nutzt, schreibt den Entwurf von Hand ab und schickt ihn selbst mit der Post, denn handgeschriebene Briefe werden in Abgeordnetenbüros gelesen und besprochen. Thomas Lorenz aus Bremen hat das Projekt im März 2026 gestartet und betreibt es allein, gemeinnützig unter dem Dach der WeAid gGmbH.";

/** Zitierfähige Eckdaten für Seite und PDF. */
export function pressFacts(draftCount: number | null, asOf: string | null): { label: string; value: string }[] {
  const facts = [
    { label: "Was", value: "Kostenloses Web-Tool für Briefe an Abgeordnete" },
    { label: "Start", value: "März 2026" },
    { label: "Briefentwürfe", value: `${formatNumber(draftCount ?? 0)} (Stand ${asOf ? formatPressDate(asOf) : ""})` },
    { label: "Gründer", value: "Thomas Lorenz, Bremen, baut und betreibt es allein" },
    { label: "Träger", value: "WeAid gGmbH, gemeinnützig" },
    { label: "Nutzung", value: "Ohne Konto, ohne Werbung, Briefinhalte werden nicht gespeichert" },
    { label: "Technik", value: "KI von Mistral (Frankreich), Server in Frankfurt, Open Source" },
    { label: "Förderung", value: "startsocial-Stipendium 2026" },
  ];
  return draftCount === null || asOf === null ? facts.filter((f) => f.label !== "Briefentwürfe") : facts;
}

// Aktuelle Berichterstattung (dpa-Meldung vom 24. Juni 2026 und Pickups)
export const PRESS_COVERAGE: { outlet: string; href: string; short?: string; featured?: boolean; internal?: boolean }[] = [
  {
    outlet: "Süddeutsche Zeitung",
    featured: true,
    href: "https://www.sueddeutsche.de/politik/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik-dpa.urn-newsml-dpa-com-20090101-260624-930-272418",
  },
  {
    outlet: "Handelsblatt",
    featured: true,
    href: "https://www.handelsblatt.com/politik/deutschland/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik/100235368.html",
  },
  {
    outlet: "WirtschaftsWoche",
    href: "https://www.wiwo.de/politik/deutschland/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik/100235372.html",
  },
  {
    outlet: "Stern",
    featured: true,
    href: "https://www.stern.de/politik/deutschland/schreiben-an-politiker--brief-nach-berlin---so-einfach-geht-der-kontakt-zur-politik-37592804.html",
  },
  {
    outlet: "t-online",
    href: "https://www.t-online.de/nachrichten/deutschland/id_101310228/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.html",
  },
  {
    outlet: "Welt",
    featured: true,
    href: "https://www.welt.de/newsticker/dpa_nt/infoline_nt/Politik__Inland_/article6a3b4a3abee7c015a23d8f2f/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.html",
  },
  {
    outlet: "Stuttgarter Zeitung",
    href: "https://www.stuttgarter-zeitung.de/gallery.schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.d17934c8-9e2a-4506-af4a-f564e76b129e.html",
  },
  {
    outlet: "Weser-Kurier",
    href: "https://www.weser-kurier.de/bremen/politik/bremer-erstellt-ki-portal-um-schnell-politiker-kontaktieren-zu-koennen-doc861z47hb3ieyv6y21iy",
  },
  {
    outlet: "RP Online",
    href: "https://rp-online.de/kruschel/kindernachrichten/webseite-hilft-beim-brief-schreiben_aid-150411177",
  },
  {
    outlet: "Zeit Online",
    featured: true,
    href: "https://www.zeit.de/news/2026-06/24/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik",
  },
  {
    outlet: "Lage der Nation (Podcast)",
    href: "/lage-der-nation",
    internal: true,
  },
  {
    outlet: "Der KI-Podcast (ARD Sounds)",
    href: "https://www.ardsounds.de/episode/urn:ard:episode:a71c5b1d1a2f94a9/",
  },
  {
    outlet: "hr INFO Aktuell (ARD Sounds)",
    href: "https://www.ardsounds.de/episode/urn:ard:episode:5006a718e92c83f9/",
  },
  {
    outlet: "Deutschlandfunk Kultur (Sarah Bosetti)",
    short: "Deutschlandfunk Kultur",
    featured: true,
    href: "https://www.deutschlandfunkkultur.de/der-tag-mit-sarah-bosetti-konstruktiv-aktiv-werden-100.html",
  },
  {
    outlet: "detektor.fm",
    href: "https://detektor.fm/unsere-newsletter/dazwischen/dazwischen-warum-80-prozent-ans-weggehen-denken",
  },
  {
    outlet: "FluxFM Berlin (live vorgestellt am 14. September 2026, 9:30 Uhr)",
    href: "https://www.fluxfm.de/channels/FluxFM?moment=m40d8453cp8NXq",
  },
];
