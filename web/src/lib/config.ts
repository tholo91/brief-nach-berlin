// Central app configuration — change once, updates everywhere
import { BRIEF_EMAIL } from "@/lib/contact";

export const APP_NAME = "Brief-nach-Berlin" as const;
export const APP_URL = "https://www.brief-nach-berlin.de" as const;
export const COMPACT_APP_URL = "https://www.briefnachberlin.de" as const;

// Standard-Vorschaubild für Seiten mit eigenem openGraph-Block. Next merged
// Metadata flach: ein eigener openGraph-Block ersetzt das Bild aus dem Root-Layout.
// Bild und Alt-Text liegen als Next-Metadata-Dateien in src/app/ (opengraph-image.jpg,
// opengraph-image.alt.txt); der Jest-Wächter openGraphDefaults hält beides synchron.
export const DEFAULT_OG_IMAGES = [
  {
    url: `${APP_URL}/opengraph-image.jpg`,
    width: 1280,
    height: 671,
    type: "image/jpeg",
    alt: "Eine Hand wirft einen handgeschriebenen Brief in einen Deutsche-Post-Briefkasten, im Hintergrund eine lebendige Berliner Straße mit dem Reichstag, Cafés, Straßenbahn, Fahrrädern und Solardächern.",
  },
];
export const APP_TAGLINE = "Deine Stimme zählt." as const;

// Email
export const EMAIL_SUBJECT = "Dein Brief nach Berlin ist fertig" as const;
export const EMAIL_SENDER_NAME = APP_NAME;

// Letter generation targets
// Formula: pages × WORDS_PER_PAGE ± TOLERANCE.
// 220 words/page is a realistic mean for handwritten DIN A4.
// Tight tolerance (±20) so the slider effect is actually felt by the LLM.
const WORDS_PER_PAGE = 220 as const;
const TOLERANCE = 20 as const;
const band = (pages: number) => ({
  min: Math.round(pages * WORDS_PER_PAGE - TOLERANCE),
  max: Math.round(pages * WORDS_PER_PAGE + TOLERANCE),
});

export const LETTER_LENGTHS = {
  "1":   { ...band(1),   label: "1 Seite" },     // 200–240
  "1.5": { ...band(1.5), label: "1,5 Seiten" },  // 310–350
  "2":   { ...band(2),   label: "2 Seiten" },    // 420–460
} as const;

export type LetterLength = keyof typeof LETTER_LENGTHS;
export const DEFAULT_LETTER_LENGTH: LetterLength = "1";

const LETTER_LENGTH_ORDER: LetterLength[] = ["1", "1.5", "2"];

export function letterLengthFromWordCount(wordCount: number): LetterLength {
  return LETTER_LENGTH_ORDER.reduce((closest, current) => {
    const closestTarget = (LETTER_LENGTHS[closest].min + LETTER_LENGTHS[closest].max) / 2;
    const currentTarget = (LETTER_LENGTHS[current].min + LETTER_LENGTHS[current].max) / 2;
    return Math.abs(wordCount - currentTarget) < Math.abs(wordCount - closestTarget)
      ? current
      : closest;
  }, DEFAULT_LETTER_LENGTH);
}

// Sharing — used in email template and success page
// Two distinct intents:
//   1. SHARE_TEXT_CAUSE  — invites RECIPIENT to write their own letter (movement)
//   2. SHARE_TEXT_TOOL   — promotes the product itself (e.g. for LinkedIn / X)
export const SHARE_TEXT_CAUSE = `Ich habe heute meinem Abgeordneten im Bundestag geschrieben, weil mich ein lokales Thema beschäftigt. Briefe aus dem eigenen Wahlkreis bekommen besonderes Gewicht: wenn mehrere Stimmen aus derselben Gegend zum gleichen Thema schreiben, wird das Anliegen nachweislich stärker gehört. Magst du auch einen Brief schreiben, mit deinen eigenen Worten? Brief-nach-Berlin macht es einfach und kostenlos: ${APP_URL}` as const;
export const SHARE_TEXT_TOOL = `Ich habe gerade Brief-nach-Berlin ausprobiert: kostenlos, in zwei Minuten, aus ein paar Sätzen Frust wird ein formeller Brief an deinen MdB im Bundestag. Idee dahinter: handgeschriebene Briefe werden im Bundestag tatsächlich gelesen und besprochen. Probier's aus: ${APP_URL}` as const;

// Backwards-compat alias (some callers may still import SHARE_TEXT)
export const SHARE_TEXT = SHARE_TEXT_CAUSE;

// Cause-recruit URLs
export const SHARE_URL_WHATSAPP = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT_CAUSE)}` as const;
export const SHARE_URL_TELEGRAM = `https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(SHARE_TEXT_CAUSE)}` as const;
export const SHARE_URL_EMAIL = `mailto:?subject=${encodeURIComponent("Schreibst du auch einen Brief-nach-Berlin?")}&body=${encodeURIComponent(SHARE_TEXT_CAUSE)}` as const;

// Tool-promo URLs (LinkedIn share dialog only takes a URL, not text)
export const SHARE_URL_LINKEDIN = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(APP_URL)}` as const;
export const SHARE_URL_TWITTER = `https://twitter.com/intent/tweet?text=${encodeURIComponent(SHARE_TEXT_TOOL)}` as const;

// Instagram: no web share URL exists — clipboard copy only
export const INSTAGRAM_CAPTION = `Ich habe heute meinem Abgeordneten einen handgeschriebenen Brief geschickt. Handgeschriebene Briefe werden im Bundestag tatsächlich gelesen, nicht wie E-Mails einfach archiviert.

Brief-nach-Berlin hilft dabei: Anliegen beschreiben, Postleitzahl eingeben, fertig. Kostenlos, in unter zwei Minuten.

brief-nach-berlin.de

#BriefNachBerlin #Demokratie #Bundestag #Mitmachen #Zivilgesellschaft` as const;

// Founder credit (footer of email + success page)
export const FOUNDER_NAME = "Thomas Lorenz" as const;
// Ein Foto von Thomas für alle Stellen. cutoutSrc ist dasselbe Foto freigestellt
// (transparenter Hintergrund) für Karten und Mails mit farbigem Grund.
export const FOUNDER_PHOTO = {
  src: "/images/thomas-avatar.jpg",
  cutoutSrc: "/images/thomas-avatar-cutout.png",
  width: 360,
  height: 360,
} as const;
// Backwards-compatible name for existing user-facing mail links. The public
// contact address belongs to the project, not to Thomas's private inbox.
export const FOUNDER_EMAIL = BRIEF_EMAIL;
export const FOUNDER_HOMEPAGE = "https://www.thomas-lorenz.eu" as const;
export const FOUNDER_INITIATIVE_URL = "https://www.thomas-lorenz.eu/ai4good" as const;
export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/thomaslorenz91/" as const;
export const FOUNDER_INSTAGRAM = "https://www.instagram.com/thomas_duisi/" as const;
export const FOUNDER_CALENDLY = "https://calendly.com/thomas-lorenz-eu/call" as const;
export const FOUNDER_FEEDBACK_URL = "https://www.heyspeak.io/l/WIOENjqJn6z6WKtkWgDEFg?email=on" as const;
export const BRIEF_FEEDBACK_URL = "https://www.heyspeak.io/l/qi6CAgWkebX3KOY8J3MCrA" as const;
export const CAMPAIGN_CREATOR_FEEDBACK_URL = "https://www.heyspeak.io/l/1e3SbSQrkg0e2hZqROgUJA" as const;

export const DONATION_PATH = "/spenden" as const;
export const DONATION_PROVIDER_URL = "https://spende.we-aid.org/Brief-nach-Berlin" as const;

// Build a public abgeordnetenwatch.de profile URL from a politician's name.
// Format: lowercase, German umlaut transliteration, hyphen-joined.
// Verified 2026-04-26 against e.g. /profile/kirsten-kappert-gonther, /profile/thomas-roewekamp.
export function abgeordnetenwatchProfileUrl(firstName: string, lastName: string): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/-+/g, "-");
  return `https://www.abgeordnetenwatch.de/profile/${slug(firstName)}-${slug(lastName)}`;
}

// Wizard
export const WIZARD_PATH = "/app" as const;
export const WIZARD_TEXT_PARAM_MAX_LENGTH = 1500; // chars before truncation in ?text= URL param
