import Link from "next/link";
import type { Metadata } from "next";
import { APP_URL, DEFAULT_OG_IMAGES } from "@/lib/config";
import { Prose } from "@/components/editorial/Prose";
import { FAQAccordion } from "@/components/FAQAccordion";
import { resolvePruefungsverfahren } from "@/lib/campaigns/pruefungsverfahren";

const URL_PATH = "/pruefungsverfahren";
const FORM_ANCHOR = "plz-weiche";
const ERROR_ID = "plz-fehler";
const PUBLISHED = "2026-12-20";
const HEADLINE = "Prüfungsverfahren: Schreib an die richtige Stelle";
const TITLE = "Prüfungsverfahren zur AfD: Brief schreiben | Brief-nach-Berlin";
const DESCRIPTION =
  "Der Bundesrat hat am 18. Dezember 2026 eine Arbeitsgruppe angeregt. Gib deine PLZ ein und finde heraus, wem du per Hand schreiben kannst.";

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
    q: "Was hat der Bundesrat am 18. Dezember 2026 beschlossen?",
    a: "Der Bundesrat hat die Bundesregierung gebeten, eine Arbeitsgruppe von Bund und Ländern zum Umgang mit der AfD einzurichten. Zwölf Länder haben dafür gestimmt. Die Arbeitsgruppe soll ergebnisoffen arbeiten. Dazu gehört die Frage, ob ein Prüfungsverfahren vor dem Bundesverfassungsgericht eingeleitet werden soll.",
  },
  {
    q: "Wer kann eine Prüfung durch das Bundesverfassungsgericht beantragen?",
    a: "Einen solchen Antrag beim Bundesverfassungsgericht können nur Bundestag, Bundesrat oder Bundesregierung stellen (§ 43 Bundesverfassungsgerichtsgesetz). Einzelne Bürgerinnen und Bürger können das nicht, sie können aber den Stellen schreiben, die darüber entscheiden.",
  },
  {
    q: "Warum soll ich an meine Landesregierung schreiben?",
    a: "Die Landesregierungen stimmen im Bundesrat ab. Der Bundesrat ist eine der drei Stellen, die einen Antrag beim Bundesverfassungsgericht stellen können. Ein Brief an deine Landesregierung erreicht also eine Stelle, die an dieser Frage mitentscheidet.",
  },
  {
    q: "Warum bekomme ich in Sachsen-Anhalt nur einen Brief zur Auswahl?",
    a: "Die Landesregierung von Sachsen-Anhalt hat im Bundesrat gegen den Beschluss gestimmt. Deshalb biete ich für Sachsen-Anhalt hier nur den Brief an den Bundesinnenminister an.",
  },
  {
    q: "Ist Brief-nach-Berlin parteipolitisch neutral?",
    a: "Ja. Brief-nach-Berlin empfiehlt keine Partei. Du prüfst und änderst den Briefentwurf selbst, bevor du ihn von Hand abschreibst. Betrieben wird das Projekt von der WE AID gGmbH, einer gemeinnützigen Gesellschaft, die parteipolitisch neutral bleibt.",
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
const listLink =
  "font-body text-waldgruen-dark underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen";
const routeLink =
  "flex min-h-14 w-full flex-col justify-center rounded-lg bg-waldgruen px-5 py-3 font-body text-creme shadow-lg shadow-waldgruen/20 transition-colors hover:bg-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark";

const ROUTE_COPY = {
  innenminister: { label: "Brief an den Bundesinnenminister", sub: null },
  bundesrat: { label: "Brief an deine Landesregierung", sub: "stimmt im Bundesrat ab." },
} as const;

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function PruefungsverfahrenPage({ searchParams }: PageProps) {
  const rawPlz = (await searchParams).plz;
  const result = resolvePruefungsverfahren(rawPlz);
  const submitted = typeof rawPlz === "string" ? rawPlz.trim() : "";
  const errorText =
    result.status === "invalid"
      ? "Bitte gib eine gültige 5-stellige Postleitzahl ein."
      : result.status === "unknown"
        ? "Diese Postleitzahl finde ich nicht. Prüf sie bitte noch einmal."
        : null;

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
          Bundesrat, 18. Dezember 2026
        </p>
        <h1 className="font-body text-3xl md:text-5xl font-bold text-waldgruen-dark tracking-tight mb-6 text-balance">
          {HEADLINE}
        </h1>
        <p className="font-body text-lg md:text-xl text-warmgrau leading-relaxed mb-10 text-pretty">
          Am 18. Dezember 2026 hat der Bundesrat die Bundesregierung gebeten,
          eine Arbeitsgruppe zum Umgang mit der AfD einzurichten. Sie soll
          ergebnisoffen arbeiten, auch zur Frage einer Prüfung durch das
          Bundesverfassungsgericht. Gib deine Postleitzahl ein, dann zeige ich
          dir, wem du dazu per Hand schreiben kannst.
        </p>

        <section
          id={FORM_ANCHOR}
          aria-labelledby="plz-weiche-titel"
          className="scroll-mt-6 rounded-md border border-waldgruen/20 bg-surface/90 p-4 shadow-[0_18px_48px_-28px_rgba(27,67,50,0.55)] sm:p-5 mb-12"
        >
          <h2
            id="plz-weiche-titel"
            className="font-body text-xl font-bold text-waldgruen-dark mb-3"
          >
            An wen schreibe ich?
          </h2>
          <form
            method="get"
            action={`${URL_PATH}#${FORM_ANCHOR}`}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label
                htmlFor="plz"
                className="mb-1 block font-body text-sm font-semibold text-waldgruen-dark"
              >
                Deine Postleitzahl
              </label>
              <input
                id="plz"
                name="plz"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{5}"
                maxLength={5}
                required
                autoComplete="postal-code"
                defaultValue={submitted}
                aria-invalid={errorText ? true : undefined}
                aria-describedby={errorText ? ERROR_ID : undefined}
                className="min-h-12 w-full rounded-lg border border-waldgruen/30 bg-white px-4 py-3 font-body text-lg text-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-waldgruen px-5 py-3 font-body text-base font-semibold text-creme transition-colors hover:bg-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark sm:w-auto"
            >
              Weiter
            </button>
          </form>
          <p className="mt-3 font-body text-sm text-warmgrau">
            Deine Postleitzahl brauche ich nur, um dein Bundesland zu finden.
          </p>

          {errorText && (
            <p
              id={ERROR_ID}
              role="alert"
              className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 font-body text-sm text-red-900"
            >
              {errorText}
            </p>
          )}

          {result.status === "ok" && (
            <div className="mt-5" aria-live="polite">
              <p className="mb-3 font-body text-base font-semibold text-waldgruen-dark">
                Dein Bundesland: {result.bundeslandName}
              </p>
              <ul className="flex flex-col gap-3">
                {result.routes.map((route) => {
                  const copy = ROUTE_COPY[route.key];
                  return (
                    <li key={route.key}>
                      <Link href={route.href} prefetch={false} className={routeLink}>
                        <span className="text-base font-semibold">{copy.label}</span>
                        {copy.sub && (
                          <span className="text-sm text-creme/90">
                            Die Regierungsspitze von {result.bundeslandName} {copy.sub}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {result.bundesratExcluded && (
                <p className="mt-4 font-body text-sm text-warmgrau">
                  Die Landesregierung von Sachsen-Anhalt hat im Bundesrat gegen
                  den Beschluss gestimmt. Deshalb biete ich für Sachsen-Anhalt
                  hier nur den Brief an den Bundesinnenminister an.
                </p>
              )}
            </div>
          )}
        </section>

        <Prose>
          <h2 className={h2}>Was hat der Bundesrat beschlossen?</h2>
          <p>
            Am 18. Dezember 2026 hat der Bundesrat die Bundesregierung gebeten,
            eine Arbeitsgruppe von Bund und Ländern zum Umgang mit der AfD
            einzurichten. Zwölf Länder haben dafür gestimmt.
          </p>
          <p>
            Die Arbeitsgruppe soll ergebnisoffen arbeiten. Dazu gehört die
            Frage, ob ein Prüfungsverfahren vor dem Bundesverfassungsgericht
            eingeleitet werden soll. Laut Medienberichten lehnt der
            Bundesinnenminister den Vorschlag ab.
          </p>

          <h2 className={h2}>Wer kann eine Prüfung durch das Bundesverfassungsgericht beantragen?</h2>
          <p>
            Einen solchen Antrag beim Bundesverfassungsgericht können nur
            Bundestag, Bundesrat oder Bundesregierung stellen (§ 43
            Bundesverfassungsgerichtsgesetz). Du kannst ihn nicht selbst
            stellen. Du kannst aber denen schreiben, die darüber entscheiden.
          </p>

          <h2 className={h2}>Wem kann ich schreiben?</h2>
          <p>
            Es gibt zwei Wege. Der Bundesinnenminister gehört der
            Bundesregierung an, die einen Antrag stellen kann. Deine
            Landesregierung stimmt im Bundesrat ab, der ebenfalls einen Antrag
            stellen kann.
          </p>
          <p>
            Beide Briefe kommen als Entwurf. Du prüfst ihn, änderst ihn nach
            Bedarf und schreibst ihn von Hand ab.
          </p>

          <h2 className={h2}>Häufige Fragen</h2>
          <FAQAccordion items={faqs} />

          <h2 className={h2}>Weiterlesen</h2>
          <ul className="space-y-3">
            <li>
              <Link href="/was-tun-gegen-extreme-parteien" className={listLink}>
                Was tun gegen extreme Parteien?
              </Link>
            </li>
            <li>
              <Link href="/kampagnen-grundsaetze" className={listLink}>
                Grundsätze für Kampagnen auf Brief-nach-Berlin
              </Link>
            </li>
            <li>
              <Link href="/handschriftliche-briefe-wirkung" className={listLink}>
                Wie wirken handschriftliche Briefe?
              </Link>
            </li>
          </ul>
        </Prose>

        <div className="mt-16 p-8 border-2 border-waldgruen/20 bg-creme/50 rounded-sm">
          <p className="font-body text-lg text-waldgruen-dark mb-6">
            Postleitzahl eingeben, Weg wählen, Entwurf prüfen und von Hand
            abschreiben. Kostenlos und ohne Konto.
          </p>
          <a
            href={`#${FORM_ANCHOR}`}
            className="inline-block font-body font-bold text-creme bg-waldgruen-dark hover:bg-waldgruen px-6 py-3 rounded-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen"
          >
            Postleitzahl eingeben
          </a>
        </div>
      </div>
    </div>
  );
}
