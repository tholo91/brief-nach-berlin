import Link from "next/link";
import type { Metadata } from "next";
import { APP_URL, DEFAULT_OG_IMAGES } from "@/lib/config";
import { ISSUE_TEXT_MAX } from "@/lib/validation/wizardSchemas";
import { Prose } from "@/components/editorial/Prose";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CopyTextButton } from "@/components/CopyTextButton";

const URL_PATH = "/integrationen";
const PUBLISHED = "2026-12-17";
const TITLE = "Themenlinks: Brief-nach-Berlin verlinken";
const DESCRIPTION =
  "So verlinkst du Brief-nach-Berlin mit einem Themenimpuls: Bausteine text und quelle, Beispiel zum Kopieren und Aufnahme in die Partnerliste.";

const MAX_LABEL = ISSUE_TEXT_MAX.toLocaleString("de-DE");
const EXAMPLE_TEXT = "Ich will mehr Klimaschutz";
const EXAMPLE_PATH = `/app?text=${encodeURIComponent(EXAMPLE_TEXT)}&quelle=bundestag-im-o-ton`;
const EXAMPLE_URL = `${APP_URL}${EXAMPLE_PATH}`;
const CONTACT_MAIL = "Brief-nach-Berlin@posteo.de";

export const metadata: Metadata = {
  title: `${TITLE} | Brief-nach-Berlin`,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}${URL_PATH}` },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: TITLE,
    description: DESCRIPTION,
    type: "article",
    locale: "de_DE",
    url: `${APP_URL}${URL_PATH}`,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const faqs = [
  {
    q: "Brauche ich einen Account oder einen Schlüssel für einen Themenlink?",
    a: "Nein. Der Parameter text funktioniert für jede Webseite sofort. Nur der Parameter quelle braucht einen Eintrag in der Partnerliste, damit dein Projektname als Hinweis erscheint.",
  },
  {
    q: "Kann ich einen fertigen Brief per Link vorgeben?",
    a: `Nein. Der Link liefert einen kurzen Impuls von höchstens ${MAX_LABEL} Zeichen. Die lesende Person ändert ihn und schreibt ihren eigenen Brief. Wenn viele Menschen dieselbe Forderung an mehrere Empfänger:innen schicken sollen, passt eine Kampagne besser.`,
  },
  {
    q: "Kann ich die Empfänger:innen im Link festlegen?",
    a: "Nein. Die Postleitzahl der schreibenden Person bestimmt, wer den Brief bekommt, wie bei jedem normalen Besuch. Es gibt keine Vorauswahl nach Ebene oder Partei.",
  },
  {
    q: "Wie lang darf der Text im Link sein?",
    a: `Bis zu ${MAX_LABEL} Zeichen. Ein längerer Text wird auf diese Länge gekürzt. Für einen Impuls reichen meist ein bis zwei Sätze.`,
  },
  {
    q: "Kostet ein Themenlink etwas?",
    a: "Nein. Der Link ist kostenlos, ohne Vertrag und ohne Tracking durch mich.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const articleJsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: TITLE,
  description: DESCRIPTION,
  datePublished: PUBLISHED,
  dateModified: PUBLISHED,
  author: { "@type": "Organization", name: "Brief-nach-Berlin" },
  publisher: { "@type": "Organization", name: "Brief-nach-Berlin", url: APP_URL },
  url: `${APP_URL}${URL_PATH}`,
  mainEntityOfPage: `${APP_URL}${URL_PATH}`,
  inLanguage: "de-DE",
};

const linkClass =
  "text-waldgruen underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen";

export default function IntegrationenPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />

      <main className="max-w-2xl mx-auto px-6 py-16 md:py-24">
        <p className="font-typewriter text-xs font-bold tracking-widest uppercase text-waldgruen/50 mb-3">
          Für Projekte und Redaktionen
        </p>
        <h1 className="font-body text-3xl md:text-4xl font-bold text-waldgruen-dark tracking-tight mb-6">
          Themenlinks zu Brief-nach-Berlin
        </h1>
        <p className="font-body text-lg text-warmgrau/80 leading-relaxed mb-12">
          Ein Link auf Brief-nach-Berlin mit dem Parameter text legt einen öffentlichen Themenimpuls in das
          Anliegenfeld. Die lesende Person ändert den Text, gibt ihre Postleitzahl ein und schreibt ihren eigenen
          Brief von Hand. Der Parameter quelle zeigt zusätzlich den Namen deines Projekts als kleinen Hinweis, sobald
          es in der Partnerliste steht.
        </p>

        <Prose>
          <h2>Wie baue ich einen Themenlink zu Brief-nach-Berlin?</h2>
          <p>Ein Themenlink besteht aus der Adresse der App und zwei Parametern.</p>
          <dl className="space-y-4">
            <div>
              <dt>
                <code className="font-typewriter text-sm text-waldgruen-dark">{APP_URL}/app</code>
              </dt>
              <dd>Die Basisadresse. Sie öffnet den ersten Schritt, das Anliegenfeld.</dd>
            </div>
            <div>
              <dt>
                <code className="font-typewriter text-sm text-waldgruen-dark">text</code>
              </dt>
              <dd>
                Der öffentliche Impuls, URL-kodiert, höchstens {MAX_LABEL} Zeichen. Ein längerer Text wird gekürzt.
              </dd>
            </div>
            <div>
              <dt>
                <code className="font-typewriter text-sm text-waldgruen-dark">quelle</code>
              </dt>
              <dd>
                Der Schlüssel deines Projekts aus der Partnerliste, zum Beispiel bundestag-im-o-ton. Unbekannte
                Schlüssel werden ignoriert, das Formular sieht dann aus wie sonst.
              </dd>
            </div>
          </dl>

          <div className="not-prose rounded-lg border border-waldgruen/15 bg-waldgruen/5 p-5">
            <p className="font-typewriter text-xs font-bold tracking-widest uppercase text-waldgruen/60 mb-2">
              Beispiel für Bundestag im O-Ton
            </p>
            <code className="block break-all select-all font-typewriter text-sm leading-relaxed text-waldgruen-dark">
              {EXAMPLE_URL}
            </code>
            <div className="mt-4 flex flex-wrap items-center gap-4 font-body text-sm">
              <CopyTextButton text={EXAMPLE_URL} label="Link kopieren" />
              <Link href={EXAMPLE_PATH} className={linkClass}>
                Beispiel öffnen
              </Link>
            </div>
          </div>

          <h2>Was passiert nach dem Klick?</h2>
          <p>
            Der Impuls steht im Anliegenfeld und lässt sich ändern. Mit „Starten“ folgt der normale Ablauf. Die
            Postleitzahl entscheidet über die Empfänger:innen wie bei jedem Besuch, eine Vorauswahl nach Ebene oder
            Partei gibt es nicht. Gezielte Ansprache bleibt bei{" "}
            <Link href="/ngo-briefkampagne" className={linkClass}>
              Kampagnen
            </Link>
            .
          </p>
          <p>
            Steht deine quelle in der Partnerliste, erscheint über dem Formular eine kleine Zeile: „Du kommst von“
            und der Name deines Projekts. Sie startet keine Kampagne. Ich speichere die quelle nicht, und meine
            Reichweitenmessung verwirft Link-Parameter wie text und quelle.
          </p>

          <h2>Was gehört nicht in einen Themenlink?</h2>
          <p>
            Nur allgemeine, öffentliche Impulse. Keine persönlichen Anliegen, keine Namen, Adressen,
            E-Mail-Adressen, Telefonnummern und keine Gesundheitsdaten. Links landen in Browserverläufen,
            Serverlogs, Screenshots und geteilten Nachrichten und bleiben dort lange sichtbar.
          </p>

          <h2>Wie kommt mein Projekt in die Partnerliste?</h2>
          <p>
            Schreib mir eine Mail an{" "}
            <a href={`mailto:${CONTACT_MAIL}`} className={linkClass}>
              {CONTACT_MAIL}
            </a>{" "}
            mit Projektname, Webseite und einer kurzen Beschreibung. Ich lege den Eintrag an. Danach zeigt die Zeile
            „Du kommst von“ den Namen deines Projekts und verlinkt auf deine Seite.
          </p>
        </Prose>

        <div className="mt-16 border-t border-warmgrau/10 pt-8">
          <p className="font-typewriter text-xs font-bold tracking-widest uppercase text-waldgruen/50 mb-4">
            Mehr dazu
          </p>
          <ul className="flex flex-col gap-3 font-body">
            <li>
              <Link href="/andere-tools" className={linkClass}>
                Andere Tools für mehr Demokratie
              </Link>
            </li>
            <li>
              <Link href="/ngo-briefkampagne" className={linkClass}>
                Briefkampagne für Organisationen
              </Link>
            </li>
            <li>
              <Link href="/guide" className={linkClass}>
                Der Guide vom Frust zum Brief
              </Link>
            </li>
          </ul>
        </div>

        <div className="mt-16">
          <h2 className="font-body text-xl font-bold text-waldgruen-dark mb-6">Häufige Fragen</h2>
          <FAQAccordion items={faqs} />
        </div>

        <div className="mt-16 bg-creme rounded-xl p-8 text-center">
          <p className="font-body text-lg font-bold text-waldgruen-dark mb-4">Bereit, deinen Brief zu schreiben?</p>
          <Link
            href="/"
            className="inline-block bg-waldgruen text-creme font-body font-semibold px-8 py-3 rounded-lg hover:bg-waldgruen-dark transition-colors"
          >
            Brief schreiben
          </Link>
        </div>
      </main>
    </>
  );
}
