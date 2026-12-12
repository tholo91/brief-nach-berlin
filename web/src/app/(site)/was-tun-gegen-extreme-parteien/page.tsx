import Link from "next/link";
import type { Metadata } from "next";
import { APP_URL, DEFAULT_OG_IMAGES } from "@/lib/config";
import { Prose } from "@/components/editorial/Prose";
import { FAQAccordion } from "@/components/FAQAccordion";
import { StartLetterCta } from "@/components/editorial/StartLetterCta";

const URL_PATH = "/was-tun-gegen-extreme-parteien";
const PUBLISHED = "2026-12-12";
const HEADLINE = "Was tun gegen extreme Parteien?";
const TITLE =
  "Was tun gegen extreme Parteien? Konkrete Schritte | Brief-nach-Berlin";
const DESCRIPTION =
  "Extreme Parteien machen dir Sorgen? Das kannst du für die Demokratie tun: wählen, zuhören, dich vor Ort einbringen und deinen Abgeordneten schreiben.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}${URL_PATH}` },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: HEADLINE,
    description: DESCRIPTION,
    type: "article",
    locale: "de_DE",
    url: `${APP_URL}${URL_PATH}`,
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: DESCRIPTION,
  },
};

const faqs = [
  {
    q: "Was kann ich als einzelner Mensch gegen extreme Parteien tun?",
    a: "Du kannst wählen gehen, auch bei Kommunal-, Landtags- und Europawahlen. Du kannst im Umfeld zuhören und widersprechen, wenn Menschen abgewertet werden. Du kannst dich in Verein, Ehrenamt oder als Wahlhelferin oder Wahlhelfer einbringen. Und du kannst deinem Abgeordneten über ein konkretes Thema aus deinem Alltag schreiben.",
  },
  {
    q: "Wann gilt eine Partei als extrem?",
    a: "Hier gilt eine Partei als extrem, wenn sie Grundprinzipien der Demokratie infrage stellt: die Würde jedes Menschen (Artikel 1 Grundgesetz), die Gleichheit vor dem Gesetz (Artikel 3), freie Wahlen, Gewaltenteilung (Artikel 20), unabhängige Gerichte, freie Presse oder den Schutz von Minderheiten. Politische Lager spielen dafür keine Rolle, nur diese Prinzipien.",
  },
  {
    q: "Soll ich mit Menschen reden, die extreme Parteien wählen?",
    a: "Das hängt von der Person und der Lage ab. Bei Familie, Kolleginnen und Nachbarn lohnt sich oft ein Gespräch, in dem du erst zuhörst und dann klar sagst, wo deine Grenze liegt. Mit Menschen, die dich beschimpfen oder bedrohen, musst du nicht diskutieren.",
  },
  {
    q: "Hilft ein Brief an Abgeordnete gegen extreme Parteien?",
    a: "Ein Brief ändert keine Wahlergebnisse und eine Antwort kann dir niemand versprechen. Er zeigt aber Abgeordneten, welche Probleme in ihrem Wahlkreis ungelöst sind, und macht dich vom Zuschauer zum Beteiligten.",
  },
  {
    q: "Worüber soll ich schreiben?",
    a: "Über ein konkretes Problem aus deinem Alltag: eine gestrichene Buslinie, fehlende Kita-Plätze, eine Arztpraxis, die keine neuen Patienten mehr nimmt. Schreib über das Thema und nicht über eine Partei. Ein Brief mit einer klaren Bitte ist leichter zu beantworten als eine allgemeine Anklage.",
  },
  {
    q: "Ist Brief-nach-Berlin parteipolitisch neutral?",
    a: "Ja. Brief-nach-Berlin empfiehlt keine Partei. Du entscheidest, an wen du schreibst und worüber. Betrieben wird das Projekt von der WE AID gGmbH, einer gemeinnützigen Gesellschaft, die parteipolitisch neutral bleibt.",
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
  headline: HEADLINE,
  description: DESCRIPTION,
  datePublished: PUBLISHED,
  dateModified: PUBLISHED,
  author: { "@type": "Organization", name: "Brief-nach-Berlin" },
  publisher: {
    "@type": "Organization",
    name: "Brief-nach-Berlin",
    url: APP_URL,
  },
  mainEntityOfPage: `${APP_URL}${URL_PATH}`,
  inLanguage: "de-DE",
};

const h2 = "font-body text-2xl md:text-3xl font-bold text-waldgruen-dark pt-4";
const inlineLink =
  "text-waldgruen underline underline-offset-2 hover:text-waldgruen-dark";
const listLink =
  "font-body text-waldgruen-dark underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen";

export default function ExtremeParteienPage() {
  return (
    <div className="min-h-screen bg-creme px-6 py-20">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="max-w-2xl mx-auto">
        <Link
          href="/"
          className="font-typewriter text-sm text-waldgruen hover:text-waldgruen-dark transition-colors mb-8 inline-block"
        >
          &larr; Zurück
        </Link>

        <p className="font-typewriter text-sm font-bold tracking-widest uppercase text-waldgruen/60 mb-3">
          Demokratie im Alltag
        </p>
        <h1 className="font-body text-3xl md:text-5xl font-bold text-waldgruen-dark tracking-tight mb-6 text-balance">
          {HEADLINE}
        </h1>
        <p className="font-body text-lg md:text-xl text-warmgrau leading-relaxed mb-2 text-pretty">
          Gegen extreme Parteien hilft kein einzelner großer Schritt, sondern
          viele kleine: wählen gehen, im Umfeld zuhören und widersprechen, dich
          vor Ort einbringen und deinem Abgeordneten über ein konkretes
          Alltagsthema schreiben. Parteimitglied musst du dafür nicht sein.
        </p>
        <p className="font-typewriter text-xs uppercase tracking-widest text-warmgrau/50 mb-12">
          6 Minuten Lesezeit
        </p>

        <Prose>
          <h2 className={h2}>Was heißt hier extrem?</h2>
          <p>
            Es geht nicht um links oder rechts. Es geht um die Frage, ob eine
            Partei die Regeln infrage stellt, auf denen alle Parteien
            aufbauen. Das Grundgesetz nennt diese Regeln. Die Würde des
            Menschen ist unantastbar (Artikel 1). Alle Menschen sind vor dem
            Gesetz gleich (Artikel 3). Die Staatsgewalt geht vom Volk aus,
            wird in Wahlen ausgeübt und ist an Recht und Gesetz gebunden
            (Artikel 20).
          </p>
          <p>
            Wer Wahlen nur gelten lassen will, wenn sie das eigene Lager
            gewinnt, wer unabhängige Gerichte und freie Presse angreift oder
            Menschen wegen ihrer Herkunft schlechter stellen will, stellt diese
            Regeln infrage. Auf dieser Seite steht deshalb keine Partei am
            Pranger. Du kannst die Maßstäbe selbst anlegen.
          </p>

          <h2 className={h2}>Was kann ich gegen extreme Parteien tun?</h2>
          <p>
            Fünf Dinge, sortiert nach Aufwand. Du musst nicht alle tun. Eins
            reicht für den Anfang.
          </p>
          <ol className="list-decimal pl-6 space-y-4 marker:text-waldgruen marker:font-bold">
            <li>
              Geh wählen, und zwar bei jeder Wahl. Kommunal-, Landtags- und
              Europawahlen bekommen weniger Aufmerksamkeit als die
              Bundestagswahl, entscheiden aber viel über deinen Alltag.
            </li>
            <li>
              Hör zu und widersprich, wenn es nötig ist. Wenn am Küchentisch
              oder im Chat Menschen abgewertet werden, reicht oft ein Satz:
              „So sehe ich das nicht.“ Mit der Person selbst kannst du
              danach ruhig weiterreden.
            </li>
            <li>
              Stärk, was die Demokratie trägt. Das kann ein Verein sein, eine
              Initiative in der Nachbarschaft oder das Ehrenamt als Wahlhelferin
              oder Wahlhelfer. Dafür meldest du dich bei deiner Gemeinde.
            </li>
            <li>
              Bring dich vor Ort ein. Bürgersprechstunde, Einwohnerversammlung,
              Elternbeirat: Dort kannst du mitreden, und dort entscheidet sich
              oft mehr, als man von außen denkt.
            </li>
            <li>
              Schreib deinem Abgeordneten über ein Problem aus deinem Alltag.
              Warum das ein guter Einstieg ist, steht im nächsten Abschnitt.
            </li>
          </ol>

          <h2 className={h2}>Wie rede ich mit Menschen, die anders denken?</h2>
          <p>
            Beschämen bringt selten etwas. Wer sich vorgeführt fühlt, macht
            dicht. Frag stattdessen nach: Was genau ärgert dich? Oft steckt
            hinter einer großen Parole ein kleines, echtes Problem. Der Bus
            fährt nicht mehr, der Arzttermin dauert Monate, das Amt antwortet
            nicht.
          </p>
          <p>
            Deine Grenze darfst du trotzdem benennen. Abwertung von Gruppen
            musst du nicht hinnehmen. Und mit Menschen, die dich bedrohen,
            musst du nicht diskutieren.
          </p>

          <h2 className={h2}>
            Warum ist ein Brief über ein Alltagsthema ein guter Einstieg?
          </h2>
          <p>
            Weil er dich vom Zuschauer zum Beteiligten macht. Artikel 17 des
            Grundgesetzes gibt jedem Menschen das Recht, sich mit Bitten und
            Beschwerden an die Volksvertretung zu wenden. Du brauchst dafür
            weder Wahlrecht noch Vorwissen. Ein persönlicher Brief zeigt
            Abgeordneten, was in ihrem Wahlkreis fehlt, und zwar aus erster
            Hand.
          </p>
          <p>
            Schreib dabei über das Thema, nicht über eine Partei. Ein Brief
            mit einer klaren Bitte ist leichter zu beantworten als eine
            allgemeine Anklage. Eine Antwort oder eine Veränderung kann dir
            niemand versprechen. Sicher ist nur: Wer nichts schreibt, wird
            auch nicht gehört.
          </p>
        </Prose>

        <StartLetterCta eyebrow="Ein Schritt für heute" className="my-10">
          Beschreib ein Problem aus deinem Alltag, gib deine Postleitzahl ein
          und bekomm einen Briefentwurf an die richtige Person.
        </StartLetterCta>

        <Prose>
          <h2 className={h2}>Worüber kann ich schreiben?</h2>
          <p>
            Such dir etwas, das du selbst erlebt hast. Zum Beispiel:
          </p>
          <ul className="space-y-2 pl-5 list-disc">
            <li>Eine Buslinie wurde gestrichen und du kommst morgens nicht mehr zur Arbeit.</li>
            <li>In deinem Ort fehlen Kita-Plätze.</li>
            <li>Die Hausarztpraxis nimmt keine neuen Patienten auf.</li>
            <li>Der Radweg zur Schule ist nicht sicher.</li>
          </ul>
          <p>
            Welche Ebene zuständig ist, findest du unter{" "}
            <Link href="/kommune-land-bund-eu" className={inlineLink}>
              Kommune, Land, Bund, EU
            </Link>
            . Wie der Brief aufgebaut ist, steht unter{" "}
            <Link href="/politiker-kontaktieren" className={inlineLink}>
              Politiker kontaktieren und schreiben
            </Link>
            .
          </p>

          <h2 className={h2}>Häufige Fragen</h2>
          <FAQAccordion items={faqs} />

          <h2 className={h2}>Weiterlesen</h2>
          <ul className="space-y-3">
            <li>
              <Link href="/was-tun-gegen-politische-ohnmacht" className={listLink}>
                Was tun, wenn man sich politisch ohnmächtig fühlt?
              </Link>
            </li>
            <li>
              <Link href="/aktiv-werden" className={listLink}>
                Was du sonst noch tun kannst
              </Link>
            </li>
            <li>
              <Link href="/politiker-kontaktieren" className={listLink}>
                Politiker kontaktieren: So erreichst du deine Abgeordneten
              </Link>
            </li>
            <li>
              <Link href="/kommunalpolitik-brief" className={listLink}>
                Brief an Stadtrat oder Gemeinderat schreiben
              </Link>
            </li>
            <li>
              <Link href="/treppe-der-selbstwirksamkeit" className={listLink}>
                Die Treppe der politischen Selbstwirksamkeit
              </Link>
            </li>
          </ul>
        </Prose>

        <div className="mt-16 p-8 border-2 border-waldgruen/20 bg-creme/50 rounded-sm">
          <p className="font-typewriter text-sm font-bold tracking-widest uppercase text-waldgruen/60 mb-3">
            Wenn du jetzt anfangen willst
          </p>
          <p className="font-body text-lg text-waldgruen-dark mb-6">
            Beschreib dein Anliegen in ein paar Sätzen, gib deine
            Postleitzahl ein, und du bekommst einen Briefentwurf an genau
            die richtige Adresse. Kostenlos, ohne Konto, in unter drei
            Minuten.
          </p>
          <Link
            href="/app"
            className="inline-block font-body font-bold text-creme bg-waldgruen-dark hover:bg-waldgruen px-6 py-3 rounded-sm transition-colors"
          >
            Brief schreiben &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
