import type { SendLetterEmailParams, LetterDebugPayload } from "./sendLetterEmail";
import {
  APP_URL,
  DONATION_PATH,
  FOUNDER_INITIATIVE_URL,
  abgeordnetenwatchProfileUrl,
} from "@/lib/config";
import { campaignLogoPublicUrl } from "@/lib/campaigns/logo";
import { formatPartyShort } from "@/lib/formatParty";
import { buildShareTarget } from "@/lib/share";
import { SUPPORT_CONTENT } from "@/lib/support-content";
import { normalizeLetterClosing } from "./normalizeLetterClosing";
import { getEmailCopy, resolveEmailLocale } from "./mailLocale";
import { formatBezirkeList } from "@/lib/lookup/recipientEnvelope";
import { AI_CONTENT_BLOCK_ATTRIBUTES, AI_CONTENT_HTML_META } from "./aiContentMarking";
import {
  buildSocialFollowHtml,
  buildSocialFollowText,
} from "./buildSocialFollowHtml";

function buildDebugUrl(d: LetterDebugPayload): string {
  // base64url-encode JSON payload so it survives URLs without padding/+/ issues
  const json = JSON.stringify(d);
  const b64 = Buffer.from(json, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${APP_URL}/debug?d=${b64}`;
}

function buildVariantUrl(recipientEmail: string, debug?: LetterDebugPayload): string {
  const params = new URLSearchParams({ email: recipientEmail });
  if (debug?.toneLevel != null) params.set("originalToneLevel", String(debug.toneLevel));
  return `${APP_URL}/brief/anpassen#${params.toString()}`;
}

// Email-client-safe star rating bar. Used inside the Postadresse box
// (replacing the static abgeordnetenwatch profile button). Each star is
// its own anchor pointing at /feedback with the chosen rating; no JS,
// no hover state (mail clients strip :hover).
//
// Visual: 4 gold-filled + 1 gold-outlined star, passend zum Schnitt von ca. 4,3.
// Reine Optik: Gewertet wird der angeklickte Stern. The form on /feedback
// prefills with whichever star was clicked and lets the user change it.
// compact: Frage und Sterne als zwei Zellen auf gleicher Höhe (Follow-up). Unter 480px
// stapelt die Mail die Zellen (Klasse bnb-rating-cell im <head>).
export function buildStarBarHtml(
  token: string,
  seq?: number,
  locale?: SendLetterEmailParams["locale"],
  options: { compact?: boolean } = {},
): string {
  const copy = getEmailCopy(locale);
  const feedbackQuestion = copy.feedbackQuestion.replace(
    "<br>",
    options.compact
      ? " "
      : '<span class="bnb-feedback-break" style="display:none;"><br></span><span class="bnb-feedback-space"> </span>',
  );
  const seqParam = seq != null ? `&s=${seq}` : "";
  const url = (n: number) => `${APP_URL}/feedback?r=${n}&t=${token}${seqParam}`;
  // Padding bumped to clear the 44pt iOS HIG tap target on mobile mail. Compact: ungleiches
  // Padding legt die Mitte der Sterne auf die Mitte der Frage daneben (am Screenshot gemessen).
  const starPadding = options.compact ? "6px 4px 10px" : "8px 4px";
  const star = (n: number, glyph: "filled" | "outline") => `
    <a href="${url(n)}" target="_blank" rel="noopener noreferrer"
       style="color:#D4A017;mso-color-alt:#D4A017;text-decoration:none;font-size:26px;line-height:1;padding:${starPadding};display:inline-block;">${glyph === "filled" ? "&#9733;" : "&#9734;"}</a>`;
  if (options.compact) {
    return `
    <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;border-collapse:collapse;">
      <tr>
        <td class="bnb-rating-cell" valign="middle" style="padding:0 24px 0 0;vertical-align:middle;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#2D5016;font-weight:bold;line-height:1.4;">${feedbackQuestion}<div class="bnb-rating-hint" style="margin-top:4px;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#bcbcbc;font-weight:normal;line-height:1.5;">${copy.followup.ratingHint}</div></td>
        <td class="bnb-rating-cell" valign="middle" style="padding:0;vertical-align:middle;line-height:1;white-space:nowrap;">${star(1, "filled")}${star(2, "filled")}${star(3, "filled")}${star(4, "filled")}${star(5, "outline")}</td>
      </tr>
    </table>`;
  }
  return `
    <p style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#2D5016;font-weight:bold;line-height:1.4;">${feedbackQuestion}</p>
    <div style="white-space:nowrap;line-height:1;">${star(1, "filled")}${star(2, "filled")}${star(3, "filled")}${star(4, "filled")}${star(5, "outline")}</div>
    <p style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#b0b0b0;line-height:1.4;">${copy.feedbackHint}</p>`;
}

// Escape HTML entities to prevent HTML injection in email (T-03-02)
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Convert newlines to <br> for Outlook compatibility (RESEARCH.md pitfall 2 / assumption A5)
function nlToBr(text: string): string {
  return escapeHtml(text).replace(/\n/g, "<br>");
}

// Datenschutz-Satz je Zielgruppe: Jugend-Mails erwähnen weder Karte noch Bewertungsmail
function dataPolicyFor(data: SendLetterEmailParams): string {
  const copy = getEmailCopy(data.locale);
  return data.audience === "jung" ? copy.dataPolicyJung : copy.dataPolicy;
}

export function buildLetterEmailText(data: SendLetterEmailParams): string {
  const copy = getEmailCopy(data.locale);
  const stepsText = showsHandwritingHint(data)
    ? [HANDWRITING_STEP, ...copy.stepsText.slice(1)]
    : copy.stepsText;
  const hintLine = showsHandwritingHint(data) ? `${HANDWRITING_HINT}\n` : "";
  const parts = [
    normalizeLetterClosing(data.letterText),
    ...(data.recipientKind === "mdb_later" ? [] : [`${copy.nextSteps}:\n${hintLine}${stepsText.map((step, index) => `${index + 1}. ${step}`).join("\n")}`]),
    `${copy.greeting}\n\nThomas\n${copy.initiative} ${FOUNDER_INITIATIVE_URL}`,
  ];
  if (data.recipientKind === "landesregierung" && data.governmentSource?.addressee === "head" && data.governmentSource.addressLines) {
    parts.push(`Postanschrift:\n${data.governmentSource.addressLines.join("\n")}`);
  }
  if (data.recipientKind === "campaign_fixed" && data.fixedRecipient) {
    parts.push(`Postanschrift:\n${data.fixedRecipient.addressLines.join("\n")}`);
  }
  if (data.recipientKind === "mdb_later") {
    parts.push(
      `Vor dem Schreiben:\n${hintLine}1. Wähle ein Mitglied in der Abgeordnetensuche: https://www.bundestag.de/abgeordnete\n2. Ersetze Name, Anschrift und Anrede im Entwurf.\n3. Prüfe den Brief und schreibe ihn erst dann von Hand.`
    );
  }
  parts.push(
    `${copy.notice} ${copy.noticeText}${copy.noticeTextAfter ? `, ${copy.noticeTextAfter}` : ""}. ${copy.responsibility} ${copy.terms(copy.termsLabel)} ${APP_URL}/nutzungsbedingungen`,
  );
  parts.push(`${copy.privacy}: ${dataPolicyFor(data)}\n${copy.followup.delete}: ${data.deleteUrl ?? `${APP_URL}/datenloeschen`}`);
  parts.push(buildSocialFollowText(resolveEmailLocale(data.locale)));
  if (data.audience !== "jung") {
    parts.push(`${copy.supportLink}: ${APP_URL}${DONATION_PATH}`);
  }
  if (data.debug) parts.push(`${copy.inputsLink}: ${buildDebugUrl(data.debug)}`);
  return parts.join("\n\n");
}

// Unter dieser Schwelle wirkt eine Zahl eher entmutigend, dann bleibt nur der Kampagnen-Satz.
const CAMPAIGN_COUNT_MIN = 25;

// Kopf der gemeinsamen Teilen-Karte in Kampagnen-Mails: Logo, Kampagne, Zähler, Danke.
function buildCampaignHeaderHtml(
  campaign: SendLetterEmailParams["campaign"],
  locale?: SendLetterEmailParams["locale"],
  letterCount?: number,
): string {
  if (!campaign?.slug) return "";

  const copy = getEmailCopy(locale);
  const campaignUrl = `${APP_URL}/kampagne/${encodeURIComponent(campaign.slug)}`;
  const creator = campaign.creatorName?.trim();
  const heading = copy.campaignHeading(creator ? escapeHtml(creator) : undefined);
  const countText = letterCount && letterCount >= CAMPAIGN_COUNT_MIN ? `${copy.campaignCount(letterCount)} ` : `${copy.campaignGrowing} `;
  const text = `<h2 style="margin:0 0 2px;font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#2D5016;font-weight:bold;line-height:1.35;">
                          <a href="${campaignUrl}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:none;">${heading}</a>
                        </h2>
                        <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:13px;color:#4A4A4A;line-height:1.5;">
                          ${countText}${copy.campaignThanks.replace(/ (?=\S+$)/, "&nbsp;")}
                        </p>`;
  const divider = `<div style="margin:14px 0;border-top:1px solid #E0DCD7;font-size:0;line-height:0;">&nbsp;</div>`;
  const logoUrl = campaignLogoPublicUrl(campaign.logoPath);

  if (!logoUrl) return `${text}
                      ${divider}`;

  const alt = escapeHtml(creator || campaign.title);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                        <tr>
                          <td width="64" align="center" valign="middle" style="width:64px;padding-right:12px;">
                            <img src="${escapeHtml(logoUrl)}" alt="${alt}" width="64" style="display:block;margin:0 auto;width:auto;height:auto;max-width:64px;max-height:40px;border:0;border-radius:2px;">
                          </td>
                          <td valign="middle">
                        ${text}
                          </td>
                        </tr>
                      </table>
                      ${divider}`;
}

const LANDTAG_WATERMARKS: Record<string, string> = {
  BW: "/images/email-variants/email-landtag-baden-wuerttemberg.webp",
  BY: "/images/email-variants/email-landtag-bayern.webp",
  BE: "/images/email-variants/email-landtag-berlin.webp",
  BB: "/images/email-variants/email-landtag-brandenburg.webp",
  HB: "/images/email-variants/email-landtag-bremen.webp",
  HH: "/images/email-variants/email-landtag-hamburg.webp",
  HE: "/images/email-variants/email-landtag-hessen.webp",
  MV: "/images/email-variants/email-landtag-mecklenburg-vorpommern.webp",
  NI: "/images/email-variants/email-landtag-niedersachsen.webp",
  NW: "/images/email-variants/email-landtag-nordrhein-westfalen.webp",
  RP: "/images/email-variants/email-landtag-rheinland-pfalz.webp",
  SL: "/images/email-variants/email-landtag-saarland.webp",
  SN: "/images/email-variants/email-landtag-sachsen.webp",
  ST: "/images/email-variants/email-landtag-sachsen-anhalt.webp",
  SH: "/images/email-variants/email-landtag-schleswig-holstein.webp",
  TH: "/images/email-variants/email-landtag-thueringen.webp",
};

function getEmailWatermarkPath(data: SendLetterEmailParams): string {
  if (data.recipientKind === "rathaus") {
    return "/images/email-variants/email-kommune-rathaus.webp";
  }
  if (data.recipientKind === "mdl" || data.recipientKind === "landesregierung") {
    return LANDTAG_WATERMARKS[data.bundeslandKey ?? ""] ?? "/images/email-title-watermark-v2.png";
  }
  return "/images/email-title-watermark-v2.png";
}

function getEmailWatermarkStyle(data: SendLetterEmailParams): string {
  if (data.recipientKind === "mdl" || data.recipientKind === "landesregierung") {
    return "display:inline-block;width:110px;height:110px;margin:2px -2px 8px 14px;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;transform:rotate(6deg);transform-origin:center center;";
  }
  if (data.recipientKind === "rathaus") {
    return "display:inline-block;width:110px;height:110px;margin:1px 0 8px 14px;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;transform:rotate(-5deg);transform-origin:center center;";
  }
  return "display:inline-block;width:110px;height:110px;margin:0 0 6px 14px;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;";
}

function getLandtagDestination(postalAddress: string): string | null {
  const postalCity = postalAddress.split(",").at(-1)?.trim();
  const match = postalCity?.match(/^\d{5}\s+(.+)$/);
  return match?.[1]?.trim() || null;
}

function getGovernmentDestination(postalAddress: string): string | null {
  const postalCity = postalAddress.split(",").at(-1)?.trim();
  const match = postalCity?.match(/^\d{5}\s+(.+)$/);
  return match?.[1]?.trim() || null;
}

function formatGermanDate(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

function formatGovernmentDisplayName(value: string): string {
  return value
    .replace(/Staatskanzlei des Landes Nordrhein-Westfalen/g, "Staatskanzlei NRW")
    .replace(/Staatskanzlei Nordrhein-Westfalen/g, "Staatskanzlei NRW")
    .replace(/Landesregierung Nordrhein-Westfalen/g, "Landesregierung NRW")
    .replace(/Nordrhein-Westfalen/g, "NRW");
}

function getGovernmentAddressLines(data: SendLetterEmailParams): string {
  const parts = data.politicianPostalAddress.split(",").map((part) => part.trim());
  const first = parts[0] ?? "";
  const second = parts[1] ?? "";
  const label = data.politicianName.trim();
  const officeName = data.governmentSource?.officeName.trim();
  const addressParts =
    first === label && second === officeName
      ? parts.slice(2)
      : officeName && first === officeName
        ? parts.slice(1)
        : parts.slice(1);

  return addressParts.map((part) => escapeHtml(part)).join("<br>");
}

// Ohne amtlichen Treffer kann der Ortsname einer Großkunden-PLZ ein Firmenname sein.
// Betreff und Einstieg nennen den Ort deshalb nur bei amtlicher Anschrift oder Berliner Bezirk.
function getVerifiedTownHallPlace(data: SendLetterEmailParams): string | undefined {
  const search = data.rathausSearch;
  if (!search) return undefined;
  if (search.address.source !== "official" && search.kind !== "bezirksamt") return undefined;
  return search.ort.trim() || undefined;
}

export function buildLetterEmailSubject(data: SendLetterEmailParams): string {
  const copy = getEmailCopy(data.locale);
  if (data.recipientKind === "landesregierung") {
    const destination = getGovernmentDestination(data.politicianPostalAddress);
    return destination ? copy.subject.destination(destination) : copy.subject.standard;
  }
  if (data.recipientKind === "mdl") {
    const destination = getLandtagDestination(data.politicianPostalAddress);
    return destination ? copy.subject.destination(destination) : copy.subject.standard;
  }
  if (data.recipientKind === "rathaus") {
    return copy.subject.townHall(getVerifiedTownHallPlace(data));
  }
  return copy.subject.standard;
}

function getEmailIntro(data: SendLetterEmailParams): string {
  const copy = getEmailCopy(data.locale);
  if (data.recipientKind === "landesregierung") {
    const destination = getGovernmentDestination(data.politicianPostalAddress);
    return destination
      ? copy.intro.destination(destination)
      : copy.intro.state;
  }
  if (data.recipientKind === "mdl") {
    const destination = getLandtagDestination(data.politicianPostalAddress);
    return destination
      ? copy.intro.destination(destination)
      : copy.intro.parliament;
  }
  if (data.recipientKind === "rathaus") {
    const destination = getVerifiedTownHallPlace(data);
    return destination
      ? copy.intro.townHall(destination)
      : copy.intro.townHall();
  }
  return copy.intro.standard;
}

function getPersonalImpactCopy(data: SendLetterEmailParams): string | null {
  const copy = getEmailCopy(data.locale);
  if (data.recipientKind === "bundeskanzler") {
    return "Ein persönlicher Brief macht dein Anliegen für die Bundesregierung konkret und nachvollziehbar.";
  }
  if (data.recipientKind === "landesregierung") {
    return copy.impact.state;
  }
  if (data.recipientKind === "campaign_fixed") {
    return "Ein persönlicher Brief macht dein Anliegen beim festen Kampagnenempfänger konkret und nachvollziehbar.";
  }
  if (data.recipientKind === "rathaus") {
    return copy.impact.townHall;
  }
  // Der Handschrift-Hinweis bei den Schritten sagt dasselbe schon.
  if (showsHandwritingHint(data)) return null;
  return data.recipientKind === "mdl" ? copy.impact.mdl : copy.impact.mdb;
}

// Jugendmodus gibt es nur auf Deutsch; andere Sprachen behalten ihre Texte.
function isGermanYouthMail(data: SendLetterEmailParams): boolean {
  return data.audience === "jung" && (!data.locale || data.locale === "de");
}

// Einwand vorwegnehmen: Ausdrucken und Mailen sind bequemer, helfen dem Anliegen aber weniger.
const HANDWRITING_STEP = "Brief von Hand schreiben";
const HANDWRITING_HINT =
  "Ich weiß, ausdrucken oder mailen ist einfacher 😇 Im Büro wirkt das aber eher wie Spam. Wenn dein Anliegen wichtig ist, am besten per Hand schreiben (ca. 10 Min).";

function mobileHandwritingHint(data: SendLetterEmailParams): string {
  const kind = data.recipientKind ?? "mdb";
  const office = kind === "mdb" || kind === "mdb_later" ? "MdB-Büro" : kind === "mdl" ? "MdL-Büro" : "Büro";
  return HANDWRITING_HINT
    .replace("ausdrucken oder mailen ist einfacher 😇", "ausdrucken/mailen ist schneller 😉")
    .replace("Im Büro", `Im ${office}`);
}

function showsHandwritingHint(data: SendLetterEmailParams): boolean {
  return resolveEmailLocale(data.locale) === "de" && data.audience !== "jung";
}

const YOUTH_REVIEW_COPY =
  "Nimm diesen Entwurf als Vorlage und mach ihn zu deinem Brief, damit er sich nach dir anhört. Der Trick dabei: Handgeschriebene Briefe fallen auf.";
const YOUTH_RECRUIT_COPY =
  "Je mehr junge Menschen schreiben, desto öfter landen ihre Themen in der Politik. Teile Brief-nach-Berlin mit deiner Klasse, Freund:innen oder Geschwistern per…";
const YOUTH_SHARE_URL = `${APP_URL}/schule`;
const YOUTH_SHARE_TEXT = `Ich habe gerade mit Brief-nach-Berlin einen Brief an die Politik geschrieben. Schreibst du auch einen, zu einem Thema, das dir wichtig ist? ${YOUTH_SHARE_URL}`;

function getRecruitCopy(data: SendLetterEmailParams): string {
  const copy = getEmailCopy(data.locale);
  if (data.locale && data.locale !== "de") return copy.recruit;
  if (isGermanYouthMail(data) && !data.campaign?.slug) return YOUTH_RECRUIT_COPY;
  if (data.campaign?.slug) {
    if (data.recipientKind === "bundeskanzler") {
      return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen dem Bundeskanzler mit eigenen Worten schreiben.";
    }
    if (data.recipientKind === "landesregierung") {
      return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen aus deinem Bundesland mit eigenen Worten schreiben.";
    }
    if (data.recipientKind === "campaign_fixed") {
      return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen diesem Empfänger mit eigenen Worten schreiben.";
    }
    if (data.recipientKind === "rathaus") {
      return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen vor Ort mit eigenen Worten schreiben.";
    }
    if (data.recipientKind === "mdl") {
      return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen aus deiner Region mit eigenen Worten schreiben.";
    }
    return "Dein Brief ist ein Anfang. Teile die Kampagne, damit weitere Menschen aus deinem Wahlkreis mit eigenen Worten schreiben.";
  }
  if (data.recipientKind === "rathaus") {
    return "Dein Brief wirkt. Und er wirkt noch stärker, wenn weitere Stimmen vor Ort dazukommen. Teile Brief-nach-Berlin per…";
  }
  if (data.recipientKind === "landesregierung") {
    return "Dein Brief wirkt. Und er wirkt noch stärker, wenn weitere Stimmen aus deinem Bundesland dazukommen. Teile Brief-nach-Berlin per…";
  }
  if (data.recipientKind === "mdl") {
    return "Dein Brief wirkt. Und er wirkt noch stärker, wenn weitere Stimmen aus deiner Region dazukommen. Teile Brief-nach-Berlin per…";
  }
  if (data.recipientKind === "mdb_later") {
    return "Dein Brief wirkt. Und er wirkt noch stärker, wenn weitere Menschen mit eigenen Worten an die Politik schreiben. Teile Brief-nach-Berlin per…";
  }
  return "Dein Brief wirkt. Und er wirkt noch stärker, wenn weitere Stimmen aus deinem Wahlkreis dazukommen. Teile Brief-nach-Berlin per…";
}

function buildEmailShareTarget(data: SendLetterEmailParams) {
  const locale = resolveEmailLocale(data.locale);
  if (locale !== "de") {
    const url = data.campaign?.slug
      ? `${APP_URL}/kampagne/${encodeURIComponent(data.campaign.slug)}`
      : APP_URL;
    const isTurkish = locale === "tr";
    const subject = isTurkish
      ? "Sen de Brief-nach-Berlin ile bir mektup yazar mısın?"
      : "Would you also write a letter with Brief-nach-Berlin?";
    const text = isTurkish
      ? `Brief-nach-Berlin ile siyasete kişisel bir mektup hazırladım. Sen de kendi sözlerinle bir mektup yazmak ister misin? ${url}`
      : `I just prepared a personal letter to politicians with Brief-nach-Berlin. Would you also like to write a letter in your own words? ${url}`;
    return {
      url,
      text,
      subject,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
      telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
      emailUrl: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
    };
  }
  const level =
    data.recipientKind === "rathaus"
      ? "Kommune"
      : data.recipientKind === "mdl" || data.recipientKind === "landesregierung"
        ? "Land"
        : "Bund";
  const share = buildShareTarget(
    data.campaign,
    "participant",
    level,
    data.governmentSource?.institutionKind === "senat" ? "senat" : "landesregierung"
  );
  if (isGermanYouthMail(data) && !data.campaign?.slug) {
    return {
      ...share,
      url: YOUTH_SHARE_URL,
      text: YOUTH_SHARE_TEXT,
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(YOUTH_SHARE_TEXT)}`,
      telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(YOUTH_SHARE_URL)}&text=${encodeURIComponent(YOUTH_SHARE_TEXT)}`,
      emailUrl: `mailto:?subject=${encodeURIComponent(share.subject)}&body=${encodeURIComponent(YOUTH_SHARE_TEXT)}`,
    };
  }
  if (
    data.campaign?.slug ||
    data.recipientKind === "mdb" ||
    data.recipientKind === "mdb_later"
  ) return share;

  const text =
    data.recipientKind === "landesregierung"
      ? `Ich habe gerade mit Brief-nach-Berlin einen persönlichen Brief an ${data.governmentSource?.institutionKind === "senat" ? "den Senat meines Bundeslands" : "meine Landesregierung"} vorbereitet. Magst du auch einen Brief schreiben, mit deinen eigenen Worten? ${APP_URL}`
      : data.recipientKind === "mdl"
      ? `Ich habe gerade mit Brief-nach-Berlin einen persönlichen Brief an meinen Landtag vorbereitet. Magst du auch einen Brief schreiben, mit deinen eigenen Worten? ${APP_URL}`
      : `Ich habe gerade mit Brief-nach-Berlin einen persönlichen Brief an meine Kommune vorbereitet. Magst du auch einen Brief schreiben, mit deinen eigenen Worten? ${APP_URL}`;

  return {
    ...share,
    text,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(text)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(text)}`,
    emailUrl: `mailto:?subject=${encodeURIComponent(share.subject)}&body=${encodeURIComponent(text)}`,
  };
}

function getFooterBannerHtml(data: SendLetterEmailParams): string {
  if (
    data.recipientKind === "mdl" ||
    data.recipientKind === "landesregierung" ||
    data.recipientKind === "campaign_fixed" ||
    data.recipientKind === "bundeskanzler"
  ) return "";
  const path =
    data.recipientKind === "rathaus"
      ? "/images/email-variants/email-rathaus-banner.webp"
      : "/images/email-bundestag-banner.png";
  const height = data.recipientKind === "rathaus" ? 238 : 130;
  return `<div class="bnb-bleed" style="margin:18px -22px -20px;font-size:0;line-height:0;">
                        <img src="${APP_URL}${path}" alt="" width="556" height="${height}" style="display:block;width:100%;max-width:556px;height:auto;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;border-bottom-left-radius:6px;border-bottom-right-radius:6px;">
                      </div>`;
}

export interface GoodToKnowInput {
  locale?: SendLetterEmailParams["locale"];
  recipientKind?: SendLetterEmailParams["recipientKind"];
  politicianId?: number;
  plz?: string;
  audience?: SendLetterEmailParams["audience"];
  // Nur Follow-up nach einem Kampagnenbrief: Hinweis, dass auch eigene Anliegen gehen.
  ownLetterHint?: boolean;
}

function goodToKnowUrls(input: GoodToKnowInput, baseUrl: string) {
  const validPlz = input.plz && /^\d{5}$/.test(input.plz) ? input.plz : undefined;
  const params = [input.politicianId && `mdb=${input.politicianId}`, validPlz && `plz=${validPlz}`].filter(Boolean);
  const query = params.length ? `?${params.join("&")}` : "";
  return {
    meet: `${baseUrl}/aktiv-werden${query}#wahlkreisbuero`,
    trip: `${baseUrl}/bundestag-besuch-kostenlos${query}`,
    actions: `${baseUrl}/aktiv-werden`,
    ownLetter: `${baseUrl}/?utm_source=followup&utm_medium=email&utm_campaign=eigenes-anliegen`,
  };
}

// BPA-Fahrten laden nur Bundestagsabgeordnete ein, mitfahren erst ab 18.
function showsTrip(input: GoodToKnowInput): boolean {
  return input.recipientKind === "mdb" && input.audience !== "jung";
}

// "Gut zu wissen": alle Nebenlinks gesammelt unter dem Teilen-Block, damit der
// Fließtext oben nur Abschreiben, Porto und Bewerten trägt. Die zwei stärksten
// Tipps stehen als kurze Absätze ohne Kasten, der Rest als eine Linkzeile.
// compact (Follow-up): nur die Tipps plus die Links, die nach dem Brief noch passen.
export function buildGoodToKnowHtml(
  input: GoodToKnowInput,
  fullName: string,
  options: { compact?: boolean; baseUrl?: string; inputsUrl?: string; heading?: boolean } = {},
): string {
  const locale = resolveEmailLocale(input.locale);
  const copy = getEmailCopy(locale);
  const g = copy.goodToKnow;
  const base = options.baseUrl ?? APP_URL;
  const urls = goodToKnowUrls(input, base);
  const font = "font-family:Georgia,'Times New Roman',serif;";
  const link = (url: string, label: string) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">${label}</a>`;
  const isMdb = input.recipientKind === "mdb";
  const highlight = (icon: string, title: string, text: string, linkHtml: string) => `
                    <p style="margin:0 0 10px;${font}font-size:14px;color:#4A4A4A;line-height:1.5;">${icon} <strong>${title}</strong><br>${text}${linkHtml ? ` ${linkHtml}` : ""}</p>`;
  const highlights = [
    options.compact && input.ownLetterHint && highlight(
      "✍️",
      g.ownLetterTitle,
      g.ownLetterText,
      link(urls.ownLetter, g.ownLetterLink),
    ),
    isMdb && highlight(
      "🤝",
      g.meetTitle(fullName),
      g.meetText,
      link(urls.meet, g.meetLink),
    ),
    showsTrip(input) && highlight(
      "🚆",
      g.tripTitle,
      `<span class="bnb-desk">${g.tripText} ${link(urls.trip, g.tripLink)}</span><span class="bnb-mob" style="display:none;">${g.tripTextMobile} ${link(urls.trip, g.tripLinkMobile)}</span>`,
      "",
    ),
  ].filter(Boolean);
  const highlightsHtml = highlights.join("");
  const guideLink = isMdb || input.recipientKind === "mdb_later"
    ? link(`${base}/wer-darf-mdb-schreiben`, copy.guideMdb)
    : link(`${base}/guide`, copy.guide);
  const moreLinks: (string | false)[] = options.compact
    ? [
        link(urls.actions, g.actionsLink),
        link(`${base}/andere-tools`, g.toolsLink),
        link(`${base}${SUPPORT_CONTENT.ctas.share.href}`, g.shareLink),
      ]
    : [
        ...(options.inputsUrl ? [link(options.inputsUrl, copy.inputsLink)] : []),
        guideLink,
        link(`${base}/tipps`, copy.tips),
        locale === "de" && link(`${base}/brief-verbessern`, g.improveLink),
        link(urls.actions, g.actionsLink),
        link(`${base}/andere-tools`, g.toolsLink),
      ].filter(Boolean);
  return `<tr>
                  <td colspan="7" class="bnb-pad" style="padding:0 32px 28px;background-color:#ffffff;">
                    ${options.heading === false ? "" : `<h2 style="margin:0 0 12px;padding-bottom:10px;border-bottom:1px solid #EDEAE6;${font}font-size:16px;color:#2D5016;font-weight:bold;">${g.heading}</h2>`}
                    ${highlightsHtml}
                    <p style="margin:0 0 6px;${highlights.length ? "padding-top:12px;border-top:1px solid #EDEAE6;" : ""}${font}font-size:13px;color:#666666;line-height:1.8;"><strong style="color:#4A4A4A;">${g.moreLabel}</strong><br>${moreLinks.join(" &middot; ")}</p>
                  </td>
                </tr>`;
}

export function buildGoodToKnowText(input: GoodToKnowInput, fullName: string, baseUrl: string = APP_URL, includeHeading = true): string {
  const g = getEmailCopy(input.locale).goodToKnow;
  const urls = goodToKnowUrls(input, baseUrl);
  return [
    includeHeading && g.heading,
    input.ownLetterHint && `✍️ ${g.ownLetterTitle} ${g.ownLetterText} ${g.ownLetterLink}: ${urls.ownLetter}`,
    input.recipientKind === "mdb" && `🤝 ${g.meetTitle(fullName)}: ${g.meetText} ${g.meetLink}: ${urls.meet}`,
    showsTrip(input) && `🚆 ${g.tripTitle}: ${g.tripText} ${g.tripLink}: ${urls.trip}`,
    `${g.actionsLink}: ${urls.actions}`,
    `${g.toolsLink}: ${baseUrl}/andere-tools`,
    !includeHeading && `${g.shareLink}: ${baseUrl}${SUPPORT_CONTENT.ctas.share.href}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildEmailHtml(data: SendLetterEmailParams): string {
  const locale = resolveEmailLocale(data.locale);
  const copy = getEmailCopy(locale);
  const isRathaus = data.recipientKind === "rathaus";
  const isMdl = data.recipientKind === "mdl";
  const isLandesregierung = data.recipientKind === "landesregierung";
  const isCampaignFixed = data.recipientKind === "campaign_fixed";
  const isBundeskanzler = data.recipientKind === "bundeskanzler";
  const isMdbLater = data.recipientKind === "mdb_later";
  const isFallback =
    isMdbLater ||
    (!isRathaus && !isLandesregierung && !isCampaignFixed && data.politicianFirstName === "" && data.politicianLastName === "MdB");
  const letterNumberText =
    typeof data.letterNumber === "number"
      ? `Brief #${new Intl.NumberFormat(locale).format(data.letterNumber)} · `
      : "";
  const followBrandHtml = locale === "tr"
    ? `<a href="${APP_URL}" style="color:#999999;text-decoration:none;">Brief-nach-Berlin'i</a> takip et`
    : `${locale === "en" ? "Follow" : "Folge"} <a href="${APP_URL}" style="color:#999999;text-decoration:none;">Brief-nach-Berlin</a>`;
  const supportLinkHtml = data.audience === "jung" ? "" : `<a href="${APP_URL}${DONATION_PATH}" target="_blank" rel="noopener noreferrer" style="color:#999999;text-decoration:underline;">${copy.supportLink}</a>`;
  const compactFooterLabel = `${letterNumberText}${supportLinkHtml} · <span style="white-space:nowrap;">${followBrandHtml}</span>`;

  const fullName = data.politicianTitle
    ? `${escapeHtml(data.politicianTitle)} ${escapeHtml(data.politicianName)}`
    : escapeHtml(data.politicianName);
  const party = data.politicianParty ? escapeHtml(formatPartyShort(data.politicianParty)) : "";
  const mandateLabel = isMdl ? "MdL" : "MdB";

  // Format postal address: split on comma, one part per line. Kommunale
  // Anschriften kommen strukturiert aus dem amtlichen Snapshot.
  const addressLines = data.politicianPostalAddress
    .split(",")
    .map((part) => escapeHtml(part.trim()))
    .join("<br>");
  const officialRathausAddress =
    isRathaus && data.rathausSearch?.address.source === "official"
      ? data.rathausSearch.address
      : null;
  const visibleAddressLines = officialRathausAddress
    ? `${officialRathausAddress.streetAddress ? `${escapeHtml(officialRathausAddress.streetAddress)}<br>` : ""}${escapeHtml(officialRathausAddress.postalCode)} ${escapeHtml(officialRathausAddress.city)}`
    : isLandesregierung && data.governmentSource?.addressee === "head" && data.governmentSource.addressLines
      ? data.governmentSource.addressLines.slice(1).map(escapeHtml).join("<br>")
    : isLandesregierung && data.governmentSource
      ? getGovernmentAddressLines(data)
    : isCampaignFixed && data.fixedRecipient
      ? data.fixedRecipient.addressLines.slice(1).map(escapeHtml).join("<br>")
    : isBundeskanzler
      ? addressLines.split("<br>").slice(3).join("<br>")
    : isRathaus
      ? ""
      : addressLines;

  // Profile link (Abgeordnetenwatch: voting record, public Q&A, transparent source).
  // Prefer the API-provided URL; fall back to a slug-derived URL.
  // Rathaus-Empfänger haben kein Abgeordnetenwatch-Profil — kein Link.
  const profileUrl = isRathaus || isLandesregierung || isCampaignFixed || isBundeskanzler || isMdbLater
    ? null
    : data.politicianAbgeordnetenwatchUrl ??
      abgeordnetenwatchProfileUrl(data.politicianFirstName, data.politicianLastName);

  const fallbackUrl = `${APP_URL}/kein-mdb-im-wahlkreis`;

  const addressNameLine = isRathaus
    ? `<strong>${officialRathausAddress?.recipientLine ? escapeHtml(officialRathausAddress.recipientLine) : fullName}</strong><br>`
    : isLandesregierung && data.governmentSource?.addressee === "head" && data.governmentSource.addressLines
      ? `<strong>${escapeHtml(data.governmentSource.addressLines[0] ?? data.politicianName)}</strong><br>`
    : isLandesregierung && data.governmentSource
      ? `<strong>${escapeHtml(formatGovernmentDisplayName(data.governmentSource.officeName))}</strong><br>`
    : isLandesregierung
      ? `<strong>${escapeHtml(formatGovernmentDisplayName(data.politicianName))}</strong><br>`
    : isCampaignFixed && data.fixedRecipient
      ? `<strong>${escapeHtml(data.fixedRecipient.addressLines[0] ?? data.politicianName)}</strong><br>`
    : isBundeskanzler
      ? `<strong>Bundeskanzler ${fullName}</strong><br>`
    : isFallback
      ? `<strong><a href="${fallbackUrl}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">${copy.noRepresentative}</a></strong><br>`
      : `<strong><a href="${profileUrl}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">${fullName}, ${mandateLabel}${party ? ` (${party})` : ""}</a></strong><br>`;

  // Institutionszeile: für MdB heutiges Layout (postalAddress trägt nur die
  // Straße, die Institution steht hier). MdL/Rathaus tragen die Institution
  // bereits in der postalAddress — keine Extra-Zeile.
  const institutionLine = data.recipientKind === "mdb" || isMdbLater
    ? "Deutscher Bundestag<br>"
    : isBundeskanzler
      ? "Bundeskanzleramt<br>"
      : "";

  // Google dient bei einem amtlichen Treffer nur zur Kontrolle. Ohne
  // eindeutige Destatis-Zuordnung ist die Suche der ehrliche Fallback.
  const rathausSearchUrl = data.rathausSearch
    ? `https://www.google.com/search?q=${encodeURIComponent(
        `${data.rathausSearch.kind === "bezirksamt" ? "Bezirksamt" : "Bürgermeisteramt"}${data.rathausSearch.ort.trim() ? ` ${data.rathausSearch.ort.trim()}` : ""} Postanschrift`
      )}`
    : null;
  const rathausNoteStyle = "margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#b0b0b0;line-height:1.4;";
  const rathausCandidates = data.rathausSearch?.candidates ?? [];
  const rathausSearchLine =
    isRathaus && rathausSearchUrl
      ? officialRathausAddress
        ? `<p style="${rathausNoteStyle}"><a href="${escapeHtml(officialRathausAddress.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(officialRathausAddress.sourceName)}" style="color:#b0b0b0;text-decoration:underline;">${escapeHtml(copy.source.replace(/:$/, ""))}</a> (${escapeHtml(officialRathausAddress.sourceStand)}), <a href="${rathausSearchUrl}" target="_blank" rel="noopener noreferrer" style="color:#b0b0b0;text-decoration:underline;">${copy.verifyGoogle}</a></p>`
        : data.rathausSearch?.address.source === "fallback" && rathausCandidates.length > 0
          ? `<p style="${rathausNoteStyle}">${escapeHtml(copy.ambiguousBezirke(formatBezirkeList(rathausCandidates.map((c) => c.bezirk), copy.conjunctionOr)))}</p>${rathausCandidates
              .map(
                (candidate) =>
                  `<p style="margin:8px 0 0;font-family:'Courier New',Courier,monospace;font-size:13px;line-height:1.6;color:#4A4A4A;"><strong>${escapeHtml(candidate.recipientLine)}</strong><br>${candidate.streetAddress ? `${escapeHtml(candidate.streetAddress)}<br>` : ""}${escapeHtml(candidate.postalCode)} ${escapeHtml(candidate.city)}</p>`
              )
              .join("")}`
          : `<p style="${rathausNoteStyle}">${copy.noAddress}</p><p style="margin:10px 0 0;"><a href="${rathausSearchUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#2D5016;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 14px;border-radius:4px;line-height:1.5;text-align:center;">${copy.searchAddress}</a></p>`
      : "";
  const sourceLabel = escapeHtml(copy.source.replace(/:$/, ""));
  const governmentSourceLine =
    isLandesregierung && data.governmentSource
      ? `<p style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#b0b0b0;line-height:1.4;"><a href="${escapeHtml(data.governmentSource.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(formatGovernmentDisplayName(data.governmentSource.title))}" style="color:#b0b0b0;text-decoration:underline;">${sourceLabel}</a>, ${copy.checked} ${escapeHtml(formatGermanDate(data.governmentSource.stand))}.</p>`
      : "";
  const bundeskanzlerSourceLine =
    isBundeskanzler && data.bundeskanzlerSource
      ? `<p style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#b0b0b0;line-height:1.4;"><a href="${escapeHtml(data.bundeskanzlerSource.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(data.bundeskanzlerSource.title)}" style="color:#b0b0b0;text-decoration:underline;">${sourceLabel}</a>, ${copy.checked} ${escapeHtml(formatGermanDate(data.bundeskanzlerSource.stand))}.</p>`
      : "";

  const profileButtonText = isFallback ? copy.findRecipient : copy.profile;
  const profileButtonUrl = isFallback ? fallbackUrl : profileUrl;
  const profileButtonHtml = profileButtonUrl
    ? `<a href="${profileButtonUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#2D5016;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 14px;border-radius:4px;line-height:1.5;text-align:center;">${profileButtonText}</a>`
    : "";

  const disclaimerSiteName = isFallback ? "bundestag.de" : "abgeordnetenwatch.de";

  const share = buildEmailShareTarget(data);
  const instagramUrl = `${APP_URL}/weitersagen#insta`;
  const variantUrl = locale === "de" ? buildVariantUrl(data.recipientEmail, data.debug) : null;
  const emailIntro = escapeHtml(getEmailIntro(data));
  const personalImpactCopy = getPersonalImpactCopy(data);
  const recruitCopy = getRecruitCopy(data);

  // Letter text: escape then convert newlines to <br> for email clients
  const letterHtml = nlToBr(normalizeLetterClosing(data.letterText));
  const nextSteps = isMdbLater
    ? [
        '<a href="https://www.bundestag.de/abgeordnete" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">Mitglied in der Abgeordnetensuche auswählen</a>',
        "Name, Anschrift und Anrede im Entwurf ersetzen",
        "Brief prüfen, von Hand schreiben und erst dann versenden",
      ]
    : showsHandwritingHint(data)
      ? [HANDWRITING_STEP, ...copy.steps.slice(1)]
      : copy.steps;
  const keepMinutesTogether = (text: string) => text.replace("ca. 10 Min", "ca.&nbsp;10&nbsp;Min");
  const handwritingHint = showsHandwritingHint(data)
    ? `
                    <p style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#6B6B6B;line-height:1.6;"><span class="bnb-desk">${keepMinutesTogether(HANDWRITING_HINT)}</span><span class="bnb-mob" style="display:none;">${keepMinutesTogether(mobileHandwritingHint(data))}</span></p>`
    : "";
  const stampLink = (text: string) =>
    `<a href="https://www.deutschepost.de/de/m/mobile-briefmarke.html" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">${text}</a>`;
  const mobileSteps = copy.mobileSteps;

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${AI_CONTENT_HTML_META}
  <!--[if mso]>
  <style>td { font-family: 'Courier New', Courier, monospace !important; }</style>
  <![endif]-->
  <style>
    @media only screen and (max-width: 600px) {
      .bnb-pad { padding-left: 16px !important; padding-right: 16px !important; }
      .bnb-inner-pad { padding-left: 14px !important; padding-right: 14px !important; }
      .bnb-stack { display: block !important; width: 100% !important; }
      .bnb-stack-left { padding: 0 0 14px 0 !important; width: 100% !important; }
      .bnb-stack-right { padding: 14px 0 0 0 !important; border-left: 0 !important; border-top: 1px solid #E0DCD7 !important; width: 100% !important; text-align: center !important; }
      .bnb-bleed { margin-left: -14px !important; margin-right: -14px !important; }
      .bnb-feedback-break { display: inline !important; }
      .bnb-feedback-space { display: none !important; }
      /* Share row: on mobile only the square icon-buttons remain (labels hidden). */
      .bnb-share-label { display: none !important; }
      .bnb-share-btn { padding: 14px 0 !important; }
      .bnb-share-icon { width: 24px !important; height: 24px !important; margin: 0 !important; }
      /* Mobile-only text swaps: kürzere Varianten auf kleinen Screens. */
      .bnb-desk { display: none !important; }
      .bnb-mob { display: inline !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;font-family:Georgia,'Times New Roman',serif;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF8F5;">
    <tr>
      <td align="center" style="padding:20px 0;">

        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-collapse:collapse;">

                <!-- Airmail stripe header (D-06): thin diagonal red/white/blue like landing page -->
                <tr>
                  <td colspan="7" style="height:4px;font-size:0;line-height:0;background:repeating-linear-gradient(-45deg,#C1121F,#C1121F 8px,#FAF8F5 8px,#FAF8F5 12px,#1D3557 12px,#1D3557 20px,#FAF8F5 20px,#FAF8F5 24px);">&nbsp;</td>
                </tr>

                <!-- Title: "Brief-nach-Berlin". Watermark wandert in den Brief-Kasten als Briefmarke. -->
                <tr>
                  <td colspan="7" class="bnb-pad" bgcolor="#ffffff" style="padding:28px 32px 28px;text-align:center;background-color:#ffffff;">
                    <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#2D5016;font-weight:bold;letter-spacing:0.5px;">Brief-nach-Berlin</h1>
                    <p style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#666666;">${emailIntro}</p>
                  </td>
                </tr>

                <!-- Intro: warm founder voice -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:0 32px 20px;background-color:#ffffff;">
                    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.6;">${isGermanYouthMail(data) ? YOUTH_REVIEW_COPY : `${copy.review} ${copy.reviewEnd}<span class="bnb-desk"><br>${copy.reviewRating}</span><span class="bnb-mob" style="display:none;"><br>${copy.reviewMobile}</span>`}</p>
                  </td>
                </tr>

                <!-- Brief block (D-08, section 1) — Briefmarke oben rechts, Text fließt drumherum.
                     align="right" floatet das Bild zuverlässig in allen Mail-Clients; Opacity ist
                     in die PNG eingebrannt (~80%), weil CSS opacity in Outlook nicht greift. -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:0 32px 8px;background-color:#ffffff;">
                    <div class="bnb-inner-pad" ${AI_CONTENT_BLOCK_ATTRIBUTES} style="background-color:#FAF8F5;border:1px solid #E0DCD7;border-radius:4px;padding:24px;">
                      <img src="${APP_URL}${getEmailWatermarkPath(data)}" width="110" height="110" alt="" align="right" style="${getEmailWatermarkStyle(data)}">
                      <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:14px;line-height:1.7;color:#4A4A4A;white-space:pre-wrap;">${letterHtml}</p>
                    </div>
                  </td>
                </tr>

                ${variantUrl ? `<!-- Brief anpassen CTA: only for German, because the target flow is German-only. -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:8px 32px 8px;background-color:#ffffff;text-align:center;">
                    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.6;text-align:center;">Nicht ganz dein Ton? <span class="bnb-desk">Hier deinen &rarr; <a href="${variantUrl}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">Briefentwurf schnell anpassen</a></span><span class="bnb-mob" style="display:none;">&rarr; Hier <a href="${variantUrl}" target="_blank" rel="noopener noreferrer" style="color:#2D5016;text-decoration:underline;">schnell anpassen</a></span></p>
                  </td>
                </tr>` : ""}

                <!-- Postadresse (D-08, section 2): name links to abgeordnetenwatch,
                     right column hosts the star-rating widget instead of a static profile button. -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:16px 32px 24px;background-color:#ffffff;">
                    <h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#2D5016;font-weight:bold;">${copy.address}</h2>
                    <div class="bnb-inner-pad" style="background-color:#FAF8F5;border:1px solid #E0DCD7;border-radius:4px;padding:16px 20px;">
                      <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td class="bnb-stack bnb-stack-left" style="vertical-align:top;padding-right:16px;width:60%;">
                            <p style="margin:0;font-family:'Courier New',Courier,monospace;font-size:14px;line-height:1.8;color:#4A4A4A;">
                              ${addressNameLine}
                              ${institutionLine}${visibleAddressLines}
                            </p>${rathausSearchLine}${governmentSourceLine}${bundeskanzlerSourceLine}
                          </td>
                          <td class="bnb-stack bnb-stack-right" style="vertical-align:middle;text-align:center;padding-left:16px;border-left:1px solid #E0DCD7;width:40%;">
                            ${data.feedbackToken ? buildStarBarHtml(data.feedbackToken, undefined, locale) : profileButtonHtml}
                          </td>
                        </tr>
                      </table>
                    </div>
                  </td>
                </tr>

                <!-- Naechste Schritte (D-08, section 3) -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:0 32px 8px;background-color:#ffffff;">
                    <h2 style="margin:0 0 ${handwritingHint ? "8px" : "16px"};font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#2D5016;font-weight:bold;">${copy.nextSteps}</h2>${handwritingHint}

                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="padding:6px 0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.5;">
                          <span style="display:inline-block;width:24px;height:24px;background-color:#2D5016;color:#ffffff;border-radius:50%;text-align:center;line-height:24px;font-size:12px;font-weight:bold;margin-right:10px;vertical-align:middle;">1</span>
                          <span class="bnb-desk">${nextSteps[0]}</span><span class="bnb-mob" style="display:none;">${nextSteps[0]}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.5;">
                          <span style="display:inline-block;width:24px;height:24px;background-color:#2D5016;color:#ffffff;border-radius:50%;text-align:center;line-height:24px;font-size:12px;font-weight:bold;margin-right:10px;vertical-align:middle;">2</span>
                          <span class="bnb-desk">${nextSteps[1]}</span><span class="bnb-mob" style="display:none;">${isMdbLater ? nextSteps[1] : mobileSteps.address}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.5;">
                          <span style="display:inline-block;width:24px;height:24px;background-color:#2D5016;color:#ffffff;border-radius:50%;text-align:center;line-height:24px;font-size:12px;font-weight:bold;margin-right:10px;vertical-align:middle;">3</span>
                          <span class="bnb-desk">${isMdbLater ? nextSteps[2] : `${nextSteps[2]} (${stampLink(copy.stampBuy)}) ${copy.stampTail}`}</span><span class="bnb-mob" style="display:none;">${isMdbLater ? nextSteps[2] : `${mobileSteps.stamp} (${stampLink(mobileSteps.stampBuy)}) ${mobileSteps.stampTail}`}</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>


                <!-- Personal sign-off from Thomas (handwritten Caveat) -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:8px 32px 16px;background-color:#ffffff;text-align:left;">
                    ${personalImpactCopy ? `<p style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.6;">
                      ${personalImpactCopy}
                    </p>` : ""}
                    <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.6;">
                      ${copy.engagement} ${copy.greeting}
                    </p>
                    <p style="margin:0;font-family:'Caveat','Brush Script MT','Lucida Handwriting',cursive;font-size:32px;color:#1D3557;line-height:1.1;">
                      Thomas
                    </p>
                    <p style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#bcbcbc;line-height:1.5;">
                      ${copy.initiative} <a href="${FOUNDER_INITIATIVE_URL}" target="_blank" rel="noopener noreferrer" style="color:#bcbcbc;text-decoration:underline;">www.thomas-lorenz.eu</a>
                    </p>
                  </td>
                </tr>

                <!-- Cause-recruit block: motivate sender to invite Wahlkreis-people to write their own letters -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:8px 32px 24px;background-color:#ffffff;">
                    <div class="bnb-inner-pad" style="background-color:#FAF8F5;border:1px solid #E0DCD7;border-radius:6px;padding:20px 22px;">
                      ${data.campaign?.slug
                        ? buildCampaignHeaderHtml(data.campaign, locale, data.campaignLetterCount)
                        : `<h2 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:16px;color:#2D5016;font-weight:bold;">${copy.shareHeading}</h2>`}
                      <p style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:14px;color:#4A4A4A;line-height:1.6;">
                        ${recruitCopy}
                      </p>
                      <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                          <td style="padding-right:4px;width:25%;" valign="top">
                            <a href="${share.whatsappUrl}" class="bnb-share-btn" style="display:block;text-align:center;background-color:#ffffff;color:#2D5016;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 4px;border-radius:6px;border:2px solid #2D5016;line-height:1;white-space:nowrap;"><img src="${APP_URL}/images/icon-whatsapp.png" alt="" width="18" height="18" class="bnb-share-icon" style="width:18px;height:18px;vertical-align:middle;border:0;margin-right:6px;"><span class="bnb-share-label">WhatsApp</span></a>
                          </td>
                          <td style="padding:0 2px;width:25%;" valign="top">
                            <a href="${share.telegramUrl}" class="bnb-share-btn" style="display:block;text-align:center;background-color:#ffffff;color:#2D5016;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 4px;border-radius:6px;border:2px solid #2D5016;line-height:1;white-space:nowrap;"><img src="${APP_URL}/images/icon-telegram.png" alt="" width="18" height="18" class="bnb-share-icon" style="width:18px;height:18px;vertical-align:middle;border:0;margin-right:6px;"><span class="bnb-share-label">Telegram</span></a>
                          </td>
                          <td style="padding:0 2px;width:25%;" valign="top">
                            <a href="${instagramUrl}" class="bnb-share-btn" style="display:block;text-align:center;background-color:#ffffff;color:#2D5016;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 4px;border-radius:6px;border:2px solid #2D5016;line-height:1;white-space:nowrap;"><img src="${APP_URL}/images/icon-instagram.png" alt="" width="18" height="18" class="bnb-share-icon" style="width:18px;height:18px;vertical-align:middle;border:0;margin-right:6px;"><span class="bnb-share-label">Instagram</span></a>
                          </td>
                          <td style="padding-left:4px;width:25%;" valign="top">
                            <a href="${share.emailUrl}" class="bnb-share-btn" style="display:block;text-align:center;background-color:#ffffff;color:#2D5016;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;text-decoration:none;padding:10px 4px;border-radius:6px;border:2px solid #2D5016;line-height:1;white-space:nowrap;"><img src="${APP_URL}/images/icon-email.png" alt="" width="18" height="18" class="bnb-share-icon" style="width:18px;height:18px;vertical-align:middle;border:0;margin-right:6px;"><span class="bnb-share-label">E-Mail</span></a>
                          </td>
                        </tr>
                      </table>
                      ${getFooterBannerHtml(data)}
                    </div>
                  </td>
                </tr>

                ${buildGoodToKnowHtml({ locale: data.locale, recipientKind: data.recipientKind, politicianId: data.politicianId, plz: data.debug?.plz, audience: data.audience }, fullName, { inputsUrl: data.debug ? buildDebugUrl(data.debug) : undefined })}

                <!-- Airmail stripe before footer (mirrors header) -->
                <tr>
                  <td colspan="7" style="height:4px;font-size:0;line-height:0;background:repeating-linear-gradient(-45deg,#C1121F,#C1121F 8px,#FAF8F5 8px,#FAF8F5 12px,#1D3557 12px,#1D3557 20px,#FAF8F5 20px,#FAF8F5 24px);">&nbsp;</td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:20px 32px 12px;background-color:#FAF8F5;text-align:center;">
                    ${buildSocialFollowHtml({ locale, labelHtml: compactFooterLabel, marginTop: 0, wrapLabel: true })}
                  </td>
                </tr>

                <!-- Legal / disclaimer block (smaller, below footer) -->
                <tr>
                  <td colspan="7" class="bnb-pad" style="padding:8px 32px 24px;background-color:#FAF8F5;text-align:center;">
                    <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#aaaaaa;line-height:1.5;">
                      <strong>${copy.notice}</strong> ${copy.noticeText}${profileUrl ? ` (<a href="${profileUrl}" target="_blank" rel="noopener noreferrer" style="color:#888888;">${disclaimerSiteName}</a>)` : ""}${copy.noticeTextAfter ? `, ${copy.noticeTextAfter}` : ""}. ${copy.responsibility} ${copy.terms(`<a href="${APP_URL}/nutzungsbedingungen" style="color:#888888;">${copy.termsLabel}</a>`)}
                    </p>
                    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#aaaaaa;line-height:1.5;">
                      <a href="${APP_URL}/datenschutz" style="color:#888888;">${copy.privacy}</a>: ${dataPolicyFor(data)} · <a href="${data.deleteUrl ?? `${APP_URL}/datenloeschen`}" style="color:#888888;">${copy.followup.delete}</a>
                    </p>
                  </td>
                </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`;
}
