import { track } from "@vercel/analytics";
import { resolvePartnerLink } from "@/lib/partner-links";

// Anonymer Wizard-Trichter: nur feste Werte, nichts wird im Browser gespeichert.
// Einzige Stelle, die den Analytics-Dienst kennt (Umzug auf einen EU-Anbieter).

export type FunnelArt = "frei" | "kampagne" | "jugend";

export type FunnelStep =
  | { event: "wizard_start"; schritt: "anliegen" | "kontakt" | "ton" }
  | { event: "wizard_anliegen" | "wizard_kontakt" | "wizard_auswahl" | "wizard_erzeugen" }
  | {
      event: "wizard_ergebnis";
      ergebnis: "ok" | "fehler_eingabe" | "fehler_pruefung" | "fehler_erzeugung" | "unbestaetigt";
    };

export type EntrySource =
  | "google"
  | "suche_andere"
  | "instagram"
  | "facebook"
  | "linkedin"
  | "social_andere"
  | "mail"
  | "innn_it"
  | "partner"
  | "andere_seite"
  | "intern"
  | "ohne";

// Reihenfolge zählt: mail.google.com und die Gmail-App vor google.
const HOST_RULES: [EntrySource, RegExp][] = [
  ["mail", /^(mail|email|webmail|outlook|navigator|com\.google\.android\.gm)(\.|$)|(^|\.)(gmx|web)\.(de|net)$|^deref-/],
  ["google", /(^|\.)google\.[a-z.]{2,6}$|^com\.google\.android\.googlequicksearchbox$/],
  ["suche_andere", /(^|\.)(bing|duckduckgo|qwant|startpage|yahoo)\.com$|(^|\.)ecosia\.org$|^search\.brave\.com$/],
  ["instagram", /(^|\.)instagram\.com$|^com\.instagram\./],
  ["facebook", /(^|\.)facebook\.com$|^com\.facebook\./],
  ["linkedin", /(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\./],
  [
    "social_andere",
    /(^|\.)(threads|x|twitter|reddit|youtube|tiktok)\.(com|net)$|^t\.co$|(^|\.)bsky\.app$|(^|\.)mastodon\.|^org\.joinmastodon\./,
  ],
  ["innn_it", /(^|\.)innn\.it$/],
];

/** Ordnet die Herkunft einem festen Wert zu. Die Adresse selbst verlässt diese Funktion nie. */
export function classifyEntrySource(referrer: string, landingUrl: string, ownHost: string): EntrySource {
  try {
    const params = new URL(landingUrl).searchParams;
    if (resolvePartnerLink(params.get("quelle"))) return "partner";
    if (params.get("utm_medium") === "email") return "mail";
  } catch {
    // Ohne lesbare Einstiegsadresse entscheidet allein die Herkunftsseite.
  }
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "ohne";
  }
  if (!host) return "ohne";
  if (host.replace(/^www\./, "") === ownHost.toLowerCase().replace(/^www\./, "")) return "intern";
  return HOST_RULES.find(([, rule]) => rule.test(host))?.[0] ?? "andere_seite";
}

// referrer und Navigationseintrag gehören zum ersten Seitenaufruf und überstehen
// den Wechsel von der Landingpage in den Wizard ohne eigene Speicherung.
function currentEntrySource(): EntrySource {
  const landing = performance.getEntriesByType?.("navigation")[0]?.name ?? window.location.href;
  return classifyEntrySource(document.referrer, landing, window.location.hostname);
}

export type FunnelReporter = (step: FunnelStep) => void;

/** Meldet jeden Schritt höchstens einmal pro Durchlauf und erst nach wizard_start. */
export function createFunnelReporter(): { start: (art: FunnelArt, schritt: "anliegen" | "kontakt" | "ton") => void; report: FunnelReporter } {
  const sent = new Set<string>();
  let base: { art: FunnelArt; quelle: EntrySource } | null = null;

  const report: FunnelReporter = ({ event, ...extra }) => {
    if (!base) return;
    const key = [event, ...Object.values(extra)].join(":");
    if (sent.has(key)) return;
    sent.add(key);
    try {
      track(event, { ...base, ...extra });
    } catch {
      // Messung darf den Brief nie stören.
    }
  };

  return {
    start(art, schritt) {
      if (base) return;
      try {
        base = { art, quelle: currentEntrySource() };
      } catch {
        base = { art, quelle: "ohne" };
      }
      report({ event: "wizard_start", schritt });
    },
    report,
  };
}
