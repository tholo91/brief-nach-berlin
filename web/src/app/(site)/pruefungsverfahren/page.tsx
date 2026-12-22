import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL } from "@/lib/config";
import { FAQAccordion } from "@/components/FAQAccordion";
import { isCampaignEnded } from "@/lib/campaigns/endDate";
import { PRUEFUNGSVERFAHREN_SLUGS } from "@/lib/campaigns/pruefungsverfahren";
import { formatLetterCount } from "@/lib/campaigns/milestones";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

export const revalidate = 60;

const URL_PATH = "/pruefungsverfahren";
const RECIPIENTS_ANCHOR = "empfaenger";
const PUBLISHED = "2026-12-20";
const HEADLINE = "AfD-Verbotsverfahren prüfen";
const TITLE = `${HEADLINE} | Brief-nach-Berlin`;
const HERO_IMAGE = "/images/letter-on-desk-winter-grundgesetz.webp";
const HERO_IMAGE_ALT =
  "Brief, Luftpostumschlag, Füller und weißes Grundgesetz auf dem Schreibtisch. Durch das Fenster ist die Reichstagskuppel im Schnee zu sehen.";
const SHARE_TEXT =
  "Der Bundesrat will eine ergebnisoffene Arbeitsgruppe zum Umgang mit der AfD. Merz lehnt sie ab. Schreib an Merz, Dobrindt oder eine Landesregierung.";
const DESCRIPTION =
  "Der Bundesrat fordert eine ergebnisoffene Prüfung zum Umgang mit der AfD. Schreib an Merz, Dobrindt oder eine Landesregierung.";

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
    q: "Wie steht Bundeskanzler Friedrich Merz zur Arbeitsgruppe?",
    a: "Merz lehnt die vom Bundesrat vorgeschlagene Arbeitsgruppe ab und verweist auf die Länder. Du kannst ihm schreiben und dafür werben, dass sich der Bund an einer ergebnisoffenen Prüfung beteiligt.",
  },
  {
    q: "Wer kann eine Prüfung durch das Bundesverfassungsgericht beantragen?",
    a: "Einen solchen Antrag beim Bundesverfassungsgericht können nur Bundestag, Bundesrat oder Bundesregierung stellen (§ 43 Bundesverfassungsgerichtsgesetz). Einzelne Bürgerinnen und Bürger können das nicht, sie können aber den Stellen schreiben, die darüber entscheiden.",
  },
  {
    q: "Wem kann ich schreiben?",
    a: "Du kannst Bundeskanzler Friedrich Merz, Bundesinnenminister Alexander Dobrindt oder einer Landesregierung schreiben. Die Landesregierungen stimmen im Bundesrat ab. Für alle drei Wege gibt es einen Entwurf, den du anpassen und von Hand abschreiben kannst.",
  },
  {
    q: "Kann ich auch an ein anderes Bundesland schreiben?",
    a: "Ja. Neben deiner eigenen Landesregierung kannst du an Bayern, Sachsen oder Hessen schreiben. Bayern hat im Bundesrat dagegen gestimmt, Sachsen und Hessen haben sich enthalten. Wer in Sachsen-Anhalt wohnt, wählt eines dieser drei Länder, weil die eigene Landesregierung dagegen gestimmt hat.",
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
const MERZ_ARTICLE =
  "https://www.n-tv.de/politik/Merz-Bund-Laender-AG-zu-AfD-Verbot-wird-es-nicht-geben-id31670245.html";

const recipients = [
  {
    key: "innenminister",
    addressee: "Alexander Dobrindt",
    role: "Bundesminister des Innern",
    image: "/images/afd-verbot-jetzt/karte-dobrindt.webp",
    imageAlt: "Gemaltes Porträt von Alexander Dobrindt",
    text: "Sein Ministerium müsste die Arbeitsgruppe mit den Ländern aufsetzen. Bisher schlägt er ein anderes Gremium vor.",
    cta: "Brief an Dobrindt",
  },
  {
    key: "bundesrat",
    addressee: "Eine Landesregierung",
    role: "Stimme im Bundesrat",
    image: "/images/afd-verbot-jetzt/karte-landesregierung.webp",
    imageAlt: "Gemalte Deutschlandkarte mit den Grenzen der Bundesländer",
    text: "Die Länder können im Bundesrat nochmal nachlegen. Über deine PLZ finde ich deine eigene, oder du schreibst Bayern, Sachsen oder Hessen. Sie haben nicht zugestimmt.",
    cta: "Brief an eine Landesregierung",
  },
  {
    key: "bundeskanzler",
    addressee: "Friedrich Merz",
    role: "Bundeskanzler",
    image: "/images/pruefungsverfahren/karte-merz.webp",
    imageAlt: "Gemaltes Porträt von Bundeskanzler Friedrich Merz",
    text: "Der Kanzler lehnt die Arbeitsgruppe ab und verweist auf die Länder. Schreib ihm, warum sich auch der Bund an der ergebnisoffenen Prüfung beteiligen sollte.",
    cta: "Brief an Merz",
  },
] as const;

const cardLink =
  "group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-waldgruen px-3 py-3 text-center font-body text-base font-semibold text-creme transition-colors duration-200 hover:bg-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark min-[900px]:text-sm";

async function loadCampaigns() {
  const now = new Date();
  const entries = await Promise.all(
    Object.entries(PRUEFUNGSVERFAHREN_SLUGS).map(async ([key, slug]) => {
      const campaign = await getPublicCampaignBySlug(slug).catch(() => null);
      return { key, campaign };
    }),
  );
  const readyRecipients = new Set<string>();
  let letterCount: number | null = 0;
  for (const { key, campaign } of entries) {
    if (campaign && !isCampaignEnded(campaign, now)) readyRecipients.add(key);
    letterCount = campaign && letterCount !== null ? letterCount + campaign.letterCount : null;
  }
  return { readyRecipients, letterCount };
}

export default async function PruefungsverfahrenPage() {
  const { readyRecipients, letterCount } = await loadCampaigns();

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
                Dobrindt schlägt ein anderes Gremium vor. Bundeskanzler Friedrich
                Merz lehnt die Arbeitsgruppe ab. Schreib einen Brief mit deiner Meinung!
              </p>
            </div>
            <a
              href="https://all-eyes-on.letscast.fm/episode/brief-nach-berlin-beweg-etwas-mit-thomas-lorenz"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-fit items-center gap-3"
            >
              <Image
                src="/press-logos/all-eyes-on.png"
                alt="All Eyes On Podcast"
                width={52}
                height={40}
                className="h-10 w-auto object-contain"
              />
              <span className="font-body text-sm text-waldgruen-dark">
                <span className="block font-semibold">All Eyes On Podcast</span>
                {letterCount !== null && letterCount > 0 && (
                  <span className="block">
                    Schon{" "}
                    <strong>
                      {formatLetterCount(letterCount)} {letterCount === 1 ? "Brief" : "Briefe"}
                    </strong>{" "}
                    entstanden
                  </span>
                )}
              </span>
            </a>
          </div>
        </section>

        <section
          id={RECIPIENTS_ANCHOR}
          aria-labelledby="empfaenger-titel"
          className="mb-12 mt-10 scroll-mt-6 border-t border-waldgruen/15 pt-8 md:mt-12 md:pt-10"
        >
          <h2
            id="empfaenger-titel"
            className="font-body text-2xl font-bold text-waldgruen-dark"
          >
            An wen willst du schreiben?
          </h2>
          <p className="mt-2 max-w-2xl font-body text-base leading-relaxed text-pretty text-warmgrau">
            Die Arbeitsgruppe braucht Bund und Länder. Such dir aus, welche Seite deinen
            Brief bekommt.
          </p>
          <ul className="mt-6 grid gap-4 min-[900px]:grid-cols-3">
            {recipients.map((recipient) => (
              <li
                key={recipient.key}
                className="flex flex-col rounded-xl border border-waldgruen/20 bg-surface p-5 min-[900px]:p-4"
              >
                <div className="flex items-start justify-between gap-3 min-[900px]:min-h-24">
                  <div className="min-w-0">
                    <p className="font-typewriter text-xl text-waldgruen-dark min-[900px]:text-lg">
                      {recipient.addressee}
                    </p>
                    <p className="font-typewriter text-sm text-waldgruen-dark/80">{recipient.role}</p>
                  </div>
                  <Image
                    src={recipient.image}
                    alt={recipient.imageAlt}
                    width={64}
                    height={64}
                    className="h-14 w-14 shrink-0 rounded-full border border-waldgruen/20 object-cover md:h-16 md:w-16"
                  />
                </div>
                <p className="mt-4 flex-1 font-body text-base leading-relaxed text-pretty text-warmgrau">
                  {recipient.text}
                </p>
                {readyRecipients.has(recipient.key) ? (
                  <Link
                    href={`/kampagne/${PRUEFUNGSVERFAHREN_SLUGS[recipient.key]}`}
                    prefetch={false}
                    className={`mt-5 ${cardLink}`}
                  >
                    {recipient.cta}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                    >
                      <path d="M4 10h12M11 5l5 5-5 5" />
                    </svg>
                  </Link>
                ) : (
                  <p className="mt-5 font-body text-sm text-warmgrau">
                    Die Briefvorlage ist noch in Vorbereitung.
                  </p>
                )}
              </li>
            ))}
          </ul>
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
                    <a href={MERZ_ARTICLE} className={listLink}>
                      Merz’ Absage an die Arbeitsgruppe bei n-tv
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
