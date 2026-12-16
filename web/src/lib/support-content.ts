import {
  DONATION_PATH,
  DONATION_PROVIDER_URL,
  FOUNDER_NAME,
  FOUNDER_PHOTO,
} from "@/lib/config";

export const SUPPORT_CONTENT = {
  headline: "Brief-nach-Berlin unterstützen",
  status:
    "Brief-nach-Berlin ist eine gemeinnützige Initiative in Trägerschaft der WE AID gGmbH.",
  intro:
    "Brief-nach-Berlin ist kostenlos und soll es bleiben. Mit deiner Spende trägst du die laufenden Kosten mit.",
  donateNote:
    "Gemeinnützig über die WE AID gGmbH. Auf Wunsch bekommst du eine Spendenbescheinigung.",
  costHeading: "Wofür ich das Geld brauche",
  costs: [
    { label: "KI für die Briefe", amount: "ca. 100 € im Monat", note: "Mistral, wächst mit jedem Brief" },
    { label: "Tools und Server", amount: "25–40 € im Monat", note: "Mailversand, Hosting, Domain" },
    { label: "Meine Zeit", amount: "0 €", note: "ehrenamtlich und unbezahlt" },
  ],
  costNote:
    "Die Kosten wachsen mit der Nutzung. Jeder Betrag hilft, schon 5 € machen einen Unterschied.",
  fiscalHost: {
    name: "WE AID gGmbH",
    text:
      "WE AID nimmt Spenden zweckgebunden entgegen und stellt auf Wunsch Spendenbescheinigungen aus.",
  },
  founder: {
    name: FOUNDER_NAME,
    portraitPath: FOUNDER_PHOTO.src,
    avatarPath: FOUNDER_PHOTO.cutoutSrc,
    // Avatar ohne Hintergrund (transparente PNG) für die Ecke der Spendenbox im Follow-up.
    // Kleinere Version (240 px) desselben Fotos, spart Gewicht in der Mail.
    cutoutPath: "/images/thomas-cutout.png",
    text:
      "Ich bin Thomas und baue Brief-nach-Berlin seit Mai 2026 allein und ehrenamtlich. Meine Zeit schenke ich dem Projekt, die bekomme ich nicht zurück. Umso mehr freut es mich, dass andere mithelfen und ich die Kosten nicht allein tragen muss.",
    successText:
      "Seit Mai 2026 baue ich Brief-nach-Berlin ehrenamtlich und halte den Zugang bewusst kostenlos.",
  },
  sharePrompt:
    "Kannst du gerade nicht spenden? Empfiehl Brief-nach-Berlin weiter, das hilft genauso.",
  feedbackDonation: {
    headline: "Schön, dass dir dein Brief gefällt",
    text:
      "Ich mache Brief-nach-Berlin allein und ehrenamtlich und zahle KI, Mailversand und Server bisher selbst. Damit es für die Nächsten kostenlos bleibt: Schon 5 € helfen.",
  },
  ctas: {
    donate: {
      label: "Jetzt über WE AID spenden",
      href: DONATION_PROVIDER_URL,
    },
    learnMore: {
      label: "Mehr über die Unterstützung erfahren",
      href: DONATION_PATH,
    },
    share: {
      label: "Weiterempfehlen",
      href: "/weitersagen",
    },
  },
} as const;

export type SupportContent = typeof SUPPORT_CONTENT;

export const SUPPORT_EMAIL_COPY = {
  de: {
    heading: "Damit Brief-nach-Berlin kostenlos bleibt",
    body:
      "Ich baue Brief-nach-Berlin allein und ehrenamtlich in meiner Freizeit und trage die laufenden Kosten bisher selbst. Deine Spende hilft, das Projekt kostenlos und unabhängig weiterzubetreiben.",
    status: SUPPORT_CONTENT.status,
    button: "Jetzt spenden",
    compactButton: "Jetzt spenden",
    infoButton: "Mehr Informationen",
    followupBody:
      "Ich baue und betreibe das Projekt allein und ehrenamtlich in meiner Freizeit. Wenn ich dir beim Schreiben geholfen habe, würd ich mich sehr über deine Unterstützung freuen. Schon 5 € helfen, die laufenden Kosten zu decken.",
    followupStatus: "Gemeinnützig\nüber WE AID",
    followupHeadingMobile: "Damit das Tool kostenlos bleibt",
    followupCostNote:
      "* Etwa 100 € monatlich für KI und 25–40 € für Tools. Dazu kommen meine ehrenamtliche Arbeitszeit, Vernetzung, Veranstaltungstickets und Bekanntmachung.",
  },
  en: {
    heading: "Support Brief-nach-Berlin",
    body:
      "Brief-nach-Berlin should remain free and independent for everyone. Your donation helps keep the project running.",
    status:
      "Brief-nach-Berlin is a non-profit initiative fiscally sponsored by WE AID gGmbH.",
    button: "Donate now",
    compactButton: "Donate now",
    infoButton: "More information",
    followupBody:
      "I run Brief-nach-Berlin on my own in my free time and so far pay for the AI and servers myself. Even €5 helps.",
    followupStatus: "Non-profit\nvia WE AID",
    followupHeadingMobile: "Support Brief-nach-Berlin",
    followupCostNote:
      "* Around €100 per month for AI and €25–40 for tools, plus my volunteer time, networking, event tickets, and outreach.",
  },
  tr: {
    heading: "Brief-nach-Berlin'i destekle",
    body:
      "Brief-nach-Berlin herkes için ücretsiz ve bağımsız kalmalı. Bağışın projenin devam etmesine yardımcı olur.",
    status:
      "Brief-nach-Berlin, WE AID gGmbH çatısı altında faaliyet gösteren kâr amacı gütmeyen bir girişimdir.",
    button: "Şimdi bağış yap",
    compactButton: "Şimdi bağış yap",
    infoButton: "Daha fazla bilgi",
    followupBody:
      "Brief-nach-Berlin'i tek başıma yürütüyorum, yapay zekâ ve sunucuları kendim ödüyorum. 5 € bile yardımcı olur.",
    followupStatus: "Kâr amacı gütmez,\nWE AID",
    followupHeadingMobile: "Brief-nach-Berlin'i destekle",
    followupCostNote:
      "* Yapay zekâ için ayda yaklaşık 100 €, araçlar için 25–40 €. Ayrıca gönüllü emeğim, ağ kurma, etkinlik biletleri ve tanıtım giderleri.",
  },
} as const;

export const SUPPORT_CAMPAIGN_CREATOR_COPY = {
  heading: "Schön, dass du eine Briefkampagne startest 🥳",
  milestoneHeading: "Schön, dass deine Kampagne so wächst 🥳",
  body:
    "Wenn du Hilfe brauchst, schreib mir einfach. Je mehr Briefe zu deiner Kampagne entstehen, desto mehr Aufmerksamkeit bekommt das Anliegen. Damit steigen auch die Kosten für Mailversand, Datenbank und Hosting, die ich als Soloprojekt trage. Wenn du magst und kannst, freue ich mich über jede Unterstützung.",
  button: "Brief-nach-Berlin unterstützen",
  infoButton: "Was dein Beitrag bringt",
  status: SUPPORT_CONTENT.status,
} as const;
