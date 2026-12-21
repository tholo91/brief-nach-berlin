import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL } from "@/lib/config";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CampaignLogo } from "@/components/campaigns/CampaignLogo";
import { isCampaignEnded } from "@/lib/campaigns/endDate";
import {
  AFD_VERBOT_JETZT_INITIATIVE,
  AFD_VERBOT_JETZT_SLUGS,
} from "@/lib/campaigns/afdVerbotJetzt";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

const URL_PATH = "/afd-verbot-jetzt";
const RECIPIENTS_ANCHOR = "empfaenger";
const PUBLISHED = "2026-12-21";
const HEADLINE = "AfD-Verbot jetzt vorbereiten";
const TITLE = `${HEADLINE} | Brief-nach-Berlin`;
const HERO_IMAGE = "/images/letter-on-desk-winter-grundgesetz.webp";
const HERO_IMAGE_ALT =
  "Brief, Luftpostumschlag, Füller und weißes Grundgesetz auf dem Schreibtisch. Durch das Fenster ist die Reichstagskuppel im Schnee zu sehen.";
const SHARE_TEXT =
  "Die Initiative AfD-Verbot Jetzt! fordert, dass ein Verbotsantrag jetzt vorbereitet wird. Schreib einen Brief mit deiner Meinung!";
const DESCRIPTION =
  "Die Initiative AfD-Verbot Jetzt! will einen Verbotsantrag vorbereiten lassen. Schreib per Hand an den Bundesinnenminister oder deine Landesregierung.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}${URL_PATH}` },
  robots: { index: false, follow: false },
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

const INITIATIVE = AFD_VERBOT_JETZT_INITIATIVE;

const faqs = [
  {
    q: "Was hat der Bundesrat am 18. Dezember 2026 beschlossen?",
    a: "Der Bundesrat hat die Bundesregierung gebeten, eine Arbeitsgruppe von Bund und Ländern zum Umgang mit der AfD einzurichten. Zwölf Länder stimmten dafür, Bayern und Sachsen-Anhalt dagegen, Sachsen und Hessen enthielten sich.",
  },
  {
    q: "Was fordert die Initiative AfD-Verbot Jetzt!?",
    a: "Die Initiative will, dass die Arbeitsgruppe jetzt eingerichtet wird, einen Verbotsantrag vorbereitet und dass das Bundesverfassungsgericht ihn zügig prüfen kann. Sie weist darauf hin, dass die Gruppe sonst bis November 2027 nur Material sammeln würde. Das sind ihre Forderungen. Brief-nach-Berlin ist nur das Werkzeug für den handgeschriebenen Brief.",
  },
  {
    q: "Wer kann beim Bundesverfassungsgericht ein Parteiverbot beantragen?",
    a: "Einen solchen Antrag können nur Bundestag, Bundesrat und Bundesregierung stellen (§ 43 Bundesverfassungsgerichtsgesetz). Ob eine Partei verboten wird, entscheidet allein das Gericht. Einzelne Bürgerinnen und Bürger können keinen Antrag stellen, aber den Stellen schreiben, die darüber entscheiden.",
  },
  {
    q: "Wem kann ich schreiben?",
    a: "Du kannst dem Bundesinnenminister oder einer Landesregierung schreiben. Der Innenminister gehört der Bundesregierung an. Die Landesregierungen stimmen im Bundesrat ab. Für beide Wege gibt es einen Entwurf, den du anpassen und von Hand abschreiben kannst.",
  },
  {
    q: "Kann ich auch an ein anderes Bundesland schreiben?",
    a: "Ja. Neben deiner eigenen Landesregierung kannst du an Bayern, Sachsen oder Hessen schreiben. Bayern hat im Bundesrat dagegen gestimmt, Sachsen und Hessen haben sich enthalten. Wer in Sachsen-Anhalt wohnt, wählt eines dieser drei Länder, weil die eigene Landesregierung dagegen gestimmt hat.",
  },
  {
    q: "Wer steckt hinter dieser Seite?",
    a: "Die Forderungen stammen von der Initiative AfD-Verbot Jetzt!, die beiden Briefvorlagen laufen als ihre Kampagnen. Brief-nach-Berlin ist ein Soloprojekt und stellt nur das Werkzeug bereit: Du bekommst einen Entwurf, den du von Hand abschreibst und selbst abschickst.",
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

const recipients = [
  {
    key: "innenminister",
    addressee: "Alexander Dobrindt",
    role: "Bundesminister des Innern",
    image: "/images/afd-verbot-jetzt/karte-dobrindt.webp",
    imageAlt: "Gemaltes Porträt von Alexander Dobrindt",
    text: "Die Bundesregierung soll die Arbeitsgruppe jetzt einsetzen und einen Verbotsantrag vorbereiten lassen. Der Bundesinnenminister gehört ihr an.",
    cta: "Brief an Dobrindt",
  },
  {
    key: "bundesrat",
    addressee: "Eine Landesregierung",
    role: "Stimme im Bundesrat",
    image: "/images/afd-verbot-jetzt/karte-landesregierung.webp",
    imageAlt: "Gemalte Deutschlandkarte mit den Grenzen der Bundesländer",
    text: "Der Bundesrat kann den Antrag auch selbst stellen. Über deine PLZ finde ich deine Landesregierung, oder du schreibst Bayern, Sachsen oder Hessen.",
    cta: "Brief an eine Landesregierung",
  },
] as const;

const cardLink =
  "group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-waldgruen px-5 py-3 text-center font-body text-base font-semibold text-creme transition-colors duration-200 hover:bg-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark sm:w-auto";

async function loadCampaigns() {
  const now = new Date();
  const campaigns = await Promise.all(
    Object.values(AFD_VERBOT_JETZT_SLUGS).map((slug) =>
      getPublicCampaignBySlug(slug).catch(() => null),
    ),
  );
  const ready = campaigns.every((campaign) => campaign && !isCampaignEnded(campaign, now));
  return { ready, campaigns };
}

export default async function AfdVerbotJetztPage() {
  const { ready, campaigns } = await loadCampaigns();
  const logoPath = campaigns.find((campaign) => campaign?.logoPath)?.logoPath ?? null;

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
              <p className="mb-3 font-typewriter text-sm font-bold uppercase tracking-widest text-waldgruen/70">
                {`Kampagne der Initiative ${INITIATIVE.name}`}
              </p>
              <h1 className="font-body text-3xl font-bold tracking-tight text-balance text-waldgruen-dark md:text-5xl">
                {HEADLINE}
              </h1>
              <p className="mt-3 font-body text-base leading-relaxed text-pretty text-warmgrau md:text-lg">
                {`Die Initiative ${INITIATIVE.name} will, dass ein Verbotsantrag jetzt vorbereitet wird. Ein handgeschriebener Brief dauert nur ein paar Minuten.`}
              </p>
            </div>
            <a
              href={INITIATIVE.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-fit items-center gap-3"
            >
              <CampaignLogo logoPath={logoPath} name={INITIATIVE.name} size="lg" />
              <span className="flex flex-col">
                <span className="font-body text-base font-semibold text-waldgruen-dark">
                  {INITIATIVE.name}
                </span>
                <span className="font-body text-sm text-warmgrau underline decoration-waldgruen/30 underline-offset-4">
                  afd-verbot.jetzt
                </span>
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
          <p className="mt-2 max-w-2xl font-body text-base leading-relaxed text-pretty text-waldgruen-dark">
            {`Die Forderungen kommen von der Initiative ${INITIATIVE.name} Brief-nach-Berlin ist nur das Werkzeug für den handgeschriebenen Brief.`}
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {recipients.map((recipient) => (
              <li
                key={recipient.key}
                className="flex flex-col rounded-xl border border-waldgruen/20 bg-surface p-5 md:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-typewriter text-xl text-waldgruen-dark">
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
                {ready ? (
                  <Link
                    href={`/kampagne/${AFD_VERBOT_JETZT_SLUGS[recipient.key]}`}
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
                    <a href={INITIATIVE.openLetterUrl} className={listLink}>
                      Offener Brief der Initiative
                    </a>
                    <a href={INITIATIVE.toolUrl} className={listLink}>
                      Abgeordnetentool der Initiative (mit weiteren Empfängern)
                    </a>
                    <a href="https://dserver.bundestag.de/brd/2026/0741-26B.pdf" className={listLink}>
                      Beschluss des Bundesrats
                    </a>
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
