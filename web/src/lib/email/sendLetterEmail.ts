import { randomUUID } from "node:crypto";
import { BrevoClient } from "@getbrevo/brevo";
import { buildEmailHtml, buildLetterEmailSubject, buildLetterEmailText } from "./buildEmailHtml";
import { AI_CONTENT_EMAIL_HEADERS } from "./aiContentMarking";
import { signFeedbackToken } from "@/lib/feedback/token";
import type { Politician } from "@/lib/types/politician";
import type { RathausCandidate, RathausRecipient, Recipient } from "@/lib/lookup/rathausRecipient";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { APP_URL, EMAIL_SENDER_NAME } from "@/lib/config";
import { createDataDeletionToken } from "@/lib/dataDeletion/token";
import type { WizardData } from "@/lib/types/wizard";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locale";

const apiKey = process.env.BREVO_API_KEY;
if (!apiKey) {
  throw new Error("[brief-nach-berlin] BREVO_API_KEY environment variable is not set");
}
// DSGVO: Brevo misst Öffnungen und Klicks (Stand 02.01.2027, Summen im Report).
// Im Brevo-UI gibt es dafür keinen Aus-Schalter, nur "Anonymes E-Mail-Tracking".
// Abschalten geht nur über den Support. So steht es auch in /datenschutz.
const brevo = new BrevoClient({ apiKey });

export interface LetterDebugPayload {
  toneLevel: number | undefined;
  toneLabel: string;
  letterLengthKey: string;
  letterLengthMin: number;
  letterLengthMax: number;
  issueTextLength: number;
  wordCount: number;
  wordCountInRange: boolean;
  fallbackUsed: boolean;
  retried: boolean;
  politicalLevel: string;
  representativeName: string;
  representativeWahlkreis: string;
  recipientRegion?: string;
  representativeLevel: string;
  representativeParty: string | null;
  representativeKind?: "mdb" | "mdb_later" | "mdl" | "bundeskanzler" | "landesregierung" | "landesminister" | "campaign_fixed" | "rathaus";
  mdbContextUsed: boolean;
  availablePoliticianCount: number;
  model: string;
  temperature: number;
  generationMs: number;
  hasParty: boolean;
  hasNgo: boolean;
  usedSpeechToText: boolean;
  // Ob der Nutzer die Tipps-Ausklappleiste je geöffnet hat (Landing oder
  // Wizard). Optional, damit ältere serialisierte Payloads weiter dekodieren.
  tipsOpened?: boolean;
  // UI-Sprache des Wizards (de/en/tr). Optional, alte Payloads haben sie nicht.
  locale?: Locale;
  // Feedback-Loop additions (optional so older serialized payloads still decode).
  // The /feedback page reads these from the signed token; they are never displayed
  // publicly and never trusted from client-supplied inputs.
  userEmail?: string;
  politicianId?: number;
  plz?: string;
  letterId?: string;
  // Kurzer Commit-SHA des Deployments (nur Diagnose, optional für alte Payloads).
  codeVersion?: string;
  // Slug der Kampagne, aus der der Brief stammt. Landet beim Review in reviews.campaign_slug.
  campaignSlug?: string;
  // Klassenstufe (5-13) bei Briefen aus /schule, sonst nicht gesetzt.
  klasse?: number;
  // True für Resends: es gab keinen neuen Generierungslauf, daher sind die
  // generierungs-spezifischen Felder (model/temperature/generationMs/…) Platzhalter.
  // /debug zeigt das als Hinweis an, damit man die Werte nicht fehlinterpretiert.
  resent?: boolean;
  // Routing-Telemetrie (999.6, D17). Lebt NUR in der Base64-Debug-URL, nie als
  // sichtbarer Text in der Mail (LOCK-4c). Optional, damit alte Payloads decodieren.
  routedPrimaryLevel?: "Bund" | "Land" | "Kommune" | null;
  routedPrimaryConfidence?: "high" | "medium" | "low" | null;
  wasOverridden?: boolean;
  selectedLevel?: "Bund" | "Land" | "Kommune" | "Fixed";
  // Datensparsamer Diagnosekontext. Der vollständige Anliegenstext bleibt aus
  // URL, Mail und Feedback-Metadaten heraus; alte Payloads haben das Feld nicht.
  issueTextPreview?: string;
  // Kampagnenbriefe mit unverändertem Text: Position in getCampaignIssueTexts
  // (0 = Haupttext). Ersetzt dann issueTextPreview, /debug lädt den öffentlichen
  // Kampagnentext selbst nach. Hält den Link kurz.
  issueVariantIndex?: number;
  // Zusatztext bzw. Chips aus "Bist du selbst betroffen?" (nur Kampagnen, serverseitig
  // geprüft). Nur im Debug-Link, damit sich prüfen lässt, ob die KI Details erfindet.
  personalNotePreview?: string;
  // Gewählte Satzanfänge (Position, 0-basiert), [] = nur eigener Text, fehlt = kein Zusatz.
  // Kein Nutzertext, bleibt deshalb im Feedback-Token für den Qualitätsvergleich in Reviews.
  personalHookIndexes?: number[];
}

export interface SendLetterEmailParams {
  // The UI language selected for this wizard session. The political letter
  // itself remains German, but all delivery guidance uses this locale.
  locale?: Locale;
  recipientEmail: string;
  // Persönlicher /datenloeschen?t=-Link, pro Empfänger erzeugt. Default für
  // Vorschau und Tests: die Seite ohne Token.
  deleteUrl?: string;
  politicianName: string;
  politicianFirstName: string;
  politicianLastName: string;
  politicianTitle: string | null;
  // null für Verwaltungs-Empfänger (rathaus) — dort gibt es keine Partei
  politicianParty: string | null;
  politicianPostalAddress: string;
  politicianAbgeordnetenwatchUrl: string | null;
  // Öffentliche Abgeordnetenwatch-Mandats-ID, nur für den Wahlkreisbüro-Link, nie PLZ oder Token.
  politicianId?: number;
  // 999.6: steuert Adressblock + Profil-Link-Logik in buildEmailHtml.
  // "mdb" hält das heutige Layout exakt; "mdl" nutzt die Landtag-Anschrift aus
  // postalAddress (keine "Deutscher Bundestag"-Zeile); "rathaus" hat weder
  // Partei noch Profil-Link und nutzt amtliche Adressdetails oder den Fallback.
  recipientKind: "mdb" | "mdb_later" | "mdl" | "bundeskanzler" | "landesregierung" | "campaign_fixed" | "rathaus";
  // Nur für mdl: ISO 3166-2:DE-Länderkürzel zur Auswahl der Landeswappen-Marke.
  bundeslandKey?: string;
  governmentSource?: {
    addressee?: "institution" | "head";
    addressLines?: string[];
    institutionKind: "landesregierung" | "senat";
    officeName: string;
    title: string;
    url: string;
    stand: string;
  };
  fixedRecipient?: {
    organizationName: string | null;
    personName: string | null;
    addressLines: string[];
  };
  bundeskanzlerSource?: {
    title: string;
    url: string;
    stand: string;
  };
  // Nur Kommune: amtliche Anschrift plus Google-Kontrolle oder ehrlicher Fallback.
  rathausSearch?: {
    ort: string;
    kind: "buergermeisteramt" | "bezirksamt";
    address: RathausRecipient["address"];
    /** Nur mehrdeutige Berliner PLZ: mögliche Bezirke mit Adresse. */
    candidates?: RathausCandidate[];
  };
  letterText: string;
  issueText: string;
  debug?: LetterDebugPayload;
  // HMAC-signed token carrying the debug payload, used by the email's star bar
  // to authenticate clicks to /feedback. Missing in legacy callers (resend);
  // when missing, the star bar is omitted from the rendered email.
  feedbackToken?: string;
  campaign?: WizardData["campaign"];
  letterNumber?: number;
  campaignLetterCount?: number;
  letterId?: string;
  // Jugendmodus: nur Briefkopie, ohne Spendenbitte und Sterne-Bewertung.
  audience?: "jung";
}

// Gemeinsamer Versand-Tail für Erst- UND Resend-Pfad: mappt einen Politician +
// Brieftext + (bereits gebaute) Debug-Payload auf das SendLetterEmailParams-Objekt
// und signiert den feedbackToken. Damit lebt die E-Mail-Form an genau EINER Stelle.
// Die Debug-Payload selbst bleibt pfad-spezifisch (Generierung vs. Resend), den
// signierten Token gibt die Funktion zurück, weil der Erstversand ihn zusätzlich
// für die Followup-Mail wiederverwendet.
export function prepareLetterEmail(
  args: Parameters<typeof prepareAdultLetterEmail>[0] & { audience?: "jung" },
): { params: SendLetterEmailParams; feedbackToken: string } {
  const prepared = prepareAdultLetterEmail(args);
  if (args.audience !== "jung") return prepared;
  // Jugend: eigener, schlanker Token ohne E-Mail, PLZ, Brief- und Politiker-ID.
  // Der Nonce macht ihn pro Mail eindeutig (Dedup der Bewertung).
  const feedbackToken = signFeedbackToken({
    audience: "jung",
    ...(args.debug.klasse ? { klasse: args.debug.klasse } : {}),
    nonce: randomUUID(),
  });
  return { feedbackToken, params: { ...prepared.params, audience: "jung", feedbackToken } };
}

function prepareAdultLetterEmail(args: {
  locale?: Locale;
  recipientEmail: string;
  recipient: Recipient;
  letterText: string;
  issueText: string;
  debug: LetterDebugPayload;
  campaign?: WizardData["campaign"];
  letterNumber?: number;
  campaignLetterCount?: number;
  letterId?: string;
}): { params: SendLetterEmailParams; feedbackToken: string } {
  const {
    locale = DEFAULT_LOCALE,
    recipientEmail,
    recipient,
    letterText,
    issueText,
    debug: initialDebug,
    campaign,
    letterNumber,
    campaignLetterCount,
    letterId,
  } = args;
  const debug = {
    ...initialDebug,
    ...(letterId ? { letterId } : {}),
    ...(campaign?.slug ? { campaignSlug: campaign.slug } : {}),
  };
  // Der Anliegen-Auszug gehört nur in den Debug-Link, nicht in den signierten
  // Feedback-Token, der später als Review-Metadaten gespeichert werden kann.
  const feedbackPayload = { ...debug };
  delete feedbackPayload.issueTextPreview;
  delete feedbackPayload.personalNotePreview;
  const feedbackToken = signFeedbackToken(feedbackPayload);

  if (recipient.kind === "rathaus") {
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: recipient.label,
        politicianFirstName: "",
        politicianLastName: recipient.label,
        politicianTitle: null,
        politicianParty: null,
        politicianPostalAddress: recipient.postalAddress,
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "rathaus",
        rathausSearch: {
          ort: recipient.gemeindeName,
          kind: recipient.recipientKind,
          address: recipient.address,
          ...(recipient.candidates ? { candidates: recipient.candidates } : {}),
        },
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  if (recipient.kind === "landesregierung") {
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: recipient.addressee === "head" ? recipient.headName ?? recipient.label : recipient.label,
        politicianFirstName: "",
        politicianLastName: recipient.addressee === "head" ? recipient.headName ?? recipient.label : recipient.label,
        politicianTitle: recipient.addressee === "head" ? recipient.headTitle ?? null : null,
        politicianParty: null,
        politicianPostalAddress: recipient.addressee === "head"
          ? recipient.postalAddress
          : [recipient.officeName, ...recipient.address.addressLines].join(", "),
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "landesregierung",
        bundeslandKey: recipient.bundeslandKey,
        governmentSource: {
          addressee: recipient.addressee,
          addressLines: recipient.addressee === "head" ? recipient.address.addressLines : undefined,
          institutionKind: recipient.institutionKind,
          officeName: recipient.officeName,
          title: recipient.address.sourceTitle,
          url: recipient.address.sourceUrl,
          stand: recipient.address.sourceStand,
        },
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  // Fachminister:in (Schulmodus): gleiche Mail wie die Regierungsspitze mit Personenanschrift.
  if (recipient.kind === "landesminister") {
    const institutionKind =
      getLandesregierungRecipient(recipient.bundeslandKey)?.institutionKind ?? "landesregierung";
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: recipient.name,
        politicianFirstName: "",
        politicianLastName: recipient.name,
        politicianTitle: recipient.title,
        politicianParty: null,
        politicianPostalAddress: recipient.postalAddress,
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "landesregierung",
        bundeslandKey: recipient.bundeslandKey,
        governmentSource: {
          addressee: "head",
          addressLines: recipient.address.addressLines,
          institutionKind,
          officeName: recipient.officeName,
          title: recipient.address.sourceTitle,
          url: recipient.address.sourceUrl,
          stand: recipient.address.sourceStand,
        },
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  if (recipient.kind === "campaign_fixed") {
    const addressLines = [
      recipient.organizationName,
      recipient.personName,
      `${recipient.address.street} ${recipient.address.houseNumber}`,
      `${recipient.address.postalCode} ${recipient.address.city}`,
    ].filter((line): line is string => Boolean(line));
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: recipient.label,
        politicianFirstName: "",
        politicianLastName: recipient.label,
        politicianTitle: null,
        politicianParty: null,
        politicianPostalAddress: recipient.postalAddress,
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "campaign_fixed",
        fixedRecipient: {
          organizationName: recipient.organizationName,
          personName: recipient.personName,
          addressLines,
        },
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  if (recipient.kind === "bundeskanzler") {
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: `${recipient.firstName} ${recipient.lastName}`,
        politicianFirstName: recipient.firstName,
        politicianLastName: recipient.lastName,
        politicianTitle: recipient.title,
        politicianParty: null,
        politicianPostalAddress: recipient.postalAddress,
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "bundeskanzler",
        bundeskanzlerSource: {
          title: recipient.address.sourceTitle,
          url: recipient.address.sourceUrl,
          stand: recipient.address.sourceStand,
        },
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  if (recipient.kind === "mdb_later") {
    return {
      feedbackToken,
      params: {
        locale,
        recipientEmail,
        politicianName: "Mitglied des Deutschen Bundestages",
        politicianFirstName: "",
        politicianLastName: "MdB",
        politicianTitle: null,
        politicianParty: null,
        politicianPostalAddress: recipient.postalAddress,
        politicianAbgeordnetenwatchUrl: null,
        recipientKind: "mdb_later",
        letterText,
        issueText,
        debug,
        feedbackToken,
        campaign,
        letterNumber,
        campaignLetterCount,
      },
    };
  }

  const politician: Politician = recipient;
  return {
    feedbackToken,
    params: {
      locale,
      recipientEmail,
      politicianName: `${politician.firstName} ${politician.lastName}`,
      politicianFirstName: politician.firstName,
      politicianLastName: politician.lastName,
      politicianTitle: politician.title,
      politicianParty: politician.party,
      politicianPostalAddress: politician.postalAddress,
      politicianAbgeordnetenwatchUrl: politician.abgeordnetenwatchUrl,
      politicianId: politician.id,
      recipientKind: recipient.kind,
      bundeslandKey: politician.bundeslandKey,
      letterText,
      issueText,
      debug,
      feedbackToken,
      campaign,
      letterNumber,
      campaignLetterCount,
    },
  };
}


export async function sendLetterEmail(
  params: SendLetterEmailParams
): Promise<{ success: boolean; messageId?: string }> {
  try {
    const tags = [
      params.debug?.resent ? "brief-resend" : "brief",
      ...(params.campaign?.slug ? [`brief-${params.campaign.slug}`] : []),
      ...(params.debug?.klasse ? ["brief-schule"] : []),
    ];

    const rendered = {
      ...params,
      deleteUrl: params.deleteUrl ?? `${APP_URL}/datenloeschen?t=${createDataDeletionToken(params.recipientEmail)}`,
    };
    const result = await brevo.transactionalEmails.sendTransacEmail({
      subject: buildLetterEmailSubject(rendered),
      htmlContent: buildEmailHtml(rendered),
      textContent: buildLetterEmailText(rendered),
      headers: { ...AI_CONTENT_EMAIL_HEADERS },
      // params.feedbackToken is read by buildEmailHtml to render the star bar
      // in place of the static "Profil auf abgeordnetenwatch" button.
      sender: {
        name: EMAIL_SENDER_NAME,
        email: process.env.BREVO_SENDER_EMAIL || "brief@brief-nach-berlin.de",
      },
      to: [{ email: params.recipientEmail }],
      // Resends tragen "brief-resend" statt "brief", damit sie sich in Brevo
      // sauber von Erstversänden trennen lassen. Das resent-Flag setzt der
      // Resend-Pfad in buildResendDebugPayload.
      tags,
    });
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error("[brief-nach-berlin] Brevo send failed:", error);
    return { success: false };
  }
}
