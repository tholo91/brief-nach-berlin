import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL } from "@/lib/config";
import { CampaignLogo } from "@/components/campaigns/CampaignLogo";
import { FAQAccordion } from "@/components/FAQAccordion";
import { getPlzWeicheState } from "@/lib/actions/pruefungsverfahren";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";
import { PlzWeiche } from "./PlzWeiche";

const URL_PATH = "/pruefungsverfahren";
const FORM_ANCHOR = "plz-weiche";
const PUBLISHED = "2026-12-20";
const HEADLINE = "AfD-Verbotsverfahren prüfen";
const TITLE = `${HEADLINE} | Brief-nach-Berlin`;
const HERO_IMAGE = "/images/letter-on-desk-winter-grundgesetz.webp";
const HERO_IMAGE_ALT =
  "Brief, Luftpostumschlag, Füller und weißes Grundgesetz auf dem Schreibtisch. Durch das Fenster ist die Reichstagskuppel im Schnee zu sehen.";
const SHARE_TEXT =
  "Der Bundesrat will eine ergebnisoffene Arbeitsgruppe zum Umgang mit der AfD. Dobrindt schlägt ein anderes Gremium vor. Schreib einen Brief mit deiner Meinung!";
const DESCRIPTION =
  "Der Bundesrat fordert eine ergebnisoffene Prüfung zum Umgang mit der AfD. Innenminister Dobrindt schlägt ein anderes Gremium vor.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}${URL_PATH}` },
  openGraph: {
    title: HEADLINE,
    description: SHARE_TEXT,
    type: "article",
    locale: "de_DE",
    url: `${APP_URL}${URL_PATH}`,
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: SHARE_TEXT,
  },
};

const faqs = [
  {
    q: "Was hat der Bundesrat am 18. Dezember 2026 beschlossen?",
    a: "Der Bundesrat hat die Bundesregierung aufgefordert, eine Arbeitsgruppe von Bund und Ländern zum rechtlichen Umgang mit der AfD einzurichten. Zwölf Länder stimmten dafür. Die Arbeitsgruppe soll ergebnisoffen prüfen, ob die Voraussetzungen für einen Verbotsantrag oder andere rechtliche Schritte vorliegen.",
  },
  {
    q: "Was schlägt Alexander Dobrindt stattdessen vor?",
    a: "Dobrindt hat ein Gremium mit sechs Richterinnen und Richtern vorgeschlagen. Es soll prüfen können, ob die Voraussetzungen für ein Parteiverbot vorliegen.",
  },
  {
    q: "Wer kann eine Prüfung durch das Bundesverfassungsgericht beantragen?",
    a: "Einen solchen Antrag beim Bundesverfassungsgericht können nur Bundestag, Bundesrat oder Bundesregierung stellen (§ 43 Bundesverfassungsgerichtsgesetz). Einzelne Bürgerinnen und Bürger können das nicht, sie können aber den Stellen schreiben, die darüber entscheiden.",
  },
  {
    q: "Wem kann ich schreiben?",
    a: "Du kannst dem Bundesinnenminister oder deiner Landesregierung schreiben. Der Innenminister gehört der Bundesregierung an. Deine Landesregierung stimmt im Bundesrat ab. Für beide Wege gibt es einen Entwurf, den du anpassen und von Hand abschreiben kannst.",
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

const listLink =
  "font-body text-waldgruen-dark underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen";

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function PruefungsverfahrenPage({ searchParams }: PageProps) {
  const [previousCampaign, initialState] = await Promise.all([
    getPublicCampaignBySlug("unterschrift-ist-kein-dienstvergehen").catch(() => null),
    searchParams.then(({ plz }) => getPlzWeicheState(plz)),
  ]);

  return (
    <div className="min-h-screen bg-creme px-6 py-10 md:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="mx-auto max-w-4xl">
        <Link
          href="/"
          className="font-typewriter text-sm text-waldgruen hover:text-waldgruen-dark transition-colors mb-8 inline-block"
        >
          &larr; Zurück
        </Link>

        <section className="grid gap-6 sm:grid-cols-[2fr_3fr] sm:items-center sm:gap-10">
          <div className="relative aspect-square overflow-hidden rounded-2xl">
            <Image
              src={HERO_IMAGE}
              alt={HERO_IMAGE_ALT}
              fill
              preload
              sizes="(max-width: 639px) calc(100vw - 48px), (max-width: 944px) calc(40vw - 30px), 330px"
            />
          </div>
          <div className="grid gap-5 md:gap-7">
            <div>
              <h1 className="font-body text-3xl font-bold tracking-tight text-balance text-waldgruen-dark md:text-5xl">
                {HEADLINE}
              </h1>
              <p className="mt-3 font-body text-base leading-relaxed text-pretty text-warmgrau md:text-lg">
                Der Bundesrat will eine ergebnisoffene Arbeitsgruppe von Bund und
                Ländern zum Umgang mit der AfD. Bundesinnenminister Alexander
                Dobrindt schlägt ein anderes Gremium vor. Schreib einen Brief mit
                deiner Meinung!
              </p>
            </div>
            <div className="flex items-center gap-3">
              <CampaignLogo
                logoPath={previousCampaign?.logoPath ?? null}
                name="Steffi Beyrich"
                size="wizard"
              />
              <div>
                <p className="font-body font-semibold text-waldgruen-dark">Steffi Beyrich</p>
                <p className="font-body text-sm text-warmgrau">ALL EYES ON Podcast</p>
              </div>
            </div>
          </div>
        </section>

        <section
          id={FORM_ANCHOR}
          aria-labelledby="plz-weiche-titel"
          className="mb-12 mt-10 scroll-mt-6 border-t border-waldgruen/15 pt-8 md:mt-12 md:pt-10"
        >
          <h2
            id="plz-weiche-titel"
            className="mb-4 font-body text-2xl font-bold text-waldgruen-dark"
          >
            An wen schreibe ich?
          </h2>
          <PlzWeiche initialState={initialState} />
        </section>

        <section aria-labelledby="faq-titel">
          <h2 id="faq-titel" className="mb-4 font-body text-2xl font-bold text-waldgruen-dark">
            Häufige Fragen
          </h2>
          <FAQAccordion
            items={[
              ...faqs,
              {
                q: "Wo kann ich weiterlesen?",
                aNode: (
                  <span className="flex flex-col items-start gap-2">
                    <a href="https://dserver.bundestag.de/brd/2026/0741-26B.pdf" className={listLink}>
                      Beschluss des Bundesrats
                    </a>
                    <a href="https://www.tagesschau.de/inland/innenpolitik/bundesrat-afd-gegenvorschlag-dobrindt-100.html" className={listLink}>
                      Dobrindts Gegenvorschlag bei der Tagesschau
                    </a>
                    <Link href="/was-tun-gegen-extreme-parteien" className={listLink}>
                      Was tun gegen extreme Parteien?
                    </Link>
                    <Link href="/kampagnen-grundsaetze" className={listLink}>
                      Grundsätze für Kampagnen auf Brief-nach-Berlin
                    </Link>
                    <Link href="/handschriftliche-briefe-wirkung" className={listLink}>
                      Wie wirken handschriftliche Briefe?
                    </Link>
                  </span>
                ),
              },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
