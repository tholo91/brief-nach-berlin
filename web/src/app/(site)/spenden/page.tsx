import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { APP_URL, DONATION_PROVIDER_URL, DEFAULT_OG_IMAGES } from "@/lib/config";
import { SUPPORT_CONTENT } from "@/lib/support-content";
import { getLetterCount } from "@/lib/counter";
import { formatNumber } from "@/lib/formatNumber";

export const revalidate = 3600;

const TITLE = "Brief-nach-Berlin unterstützen";
const DESCRIPTION =
  "Mit deiner Spende hilfst du, Brief-nach-Berlin kostenlos und unabhängig zu halten. Die Abwicklung erfolgt über die WE AID gGmbH.";

export const metadata: Metadata = {
  title: `${TITLE} | Brief-nach-Berlin`,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}/spenden` },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    locale: "de_DE",
    url: `${APP_URL}/spenden`,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

function DonateButton() {
  return (
    <a
      href={DONATION_PROVIDER_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-waldgruen px-6 py-3.5 font-body text-base font-bold text-creme transition-colors hover:bg-waldgruen-dark active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen sm:w-auto"
    >
      {SUPPORT_CONTENT.ctas.donate.label}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 17 17 7" />
        <path d="M7 7h10v10" />
      </svg>
    </a>
  );
}

export default async function SpendenPage() {
  const letterCount = await getLetterCount();

  return (
    <div className="min-h-screen bg-creme px-6 py-20">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/"
          className="mb-8 inline-block font-typewriter text-sm text-waldgruen transition-colors hover:text-waldgruen-dark"
        >
          &larr; Zurück
        </Link>

        <h1 className="mb-5 text-balance font-body text-3xl font-bold tracking-tight text-waldgruen-dark md:text-4xl">
          {SUPPORT_CONTENT.headline}
        </h1>
        <p className="text-pretty font-handwriting text-xl leading-relaxed text-warmgrau md:text-2xl">
          {SUPPORT_CONTENT.intro}
        </p>
        <p className="mt-4 font-typewriter text-sm text-warmgrau">
          Schon <span className="font-bold text-waldgruen">{formatNumber(letterCount)}</span> Briefe geschrieben
        </p>

        <div className="mt-8">
          <DonateButton />
          <p className="mt-3 font-body text-sm leading-relaxed text-warmgrau/80">
            {SUPPORT_CONTENT.donateNote}
          </p>
        </div>

        <section className="mt-14 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <figure className="w-full max-w-[160px] shrink-0">
            <Image
              src={SUPPORT_CONTENT.founder.portraitPath}
              alt={`${SUPPORT_CONTENT.founder.name}, Gründer von Brief-nach-Berlin`}
              width={400}
              height={360}
              sizes="160px"
              className="h-auto w-full rounded-2xl border-4 border-creme object-cover shadow-lg shadow-waldgruen/20"
            />
          </figure>
          <p className="font-body text-base leading-relaxed text-warmgrau md:text-lg">
            {SUPPORT_CONTENT.founder.text}
          </p>
        </section>

        <section className="mt-14">
          <h2 className="font-body text-2xl font-bold tracking-tight text-waldgruen-dark">
            {SUPPORT_CONTENT.costHeading}
          </h2>
          <dl className="mt-5 border-y border-waldgruen/15">
            {SUPPORT_CONTENT.costs.map((cost) => (
              <div
                key={cost.label}
                className="flex items-baseline justify-between gap-4 border-b border-waldgruen/15 py-4 last:border-b-0"
              >
                <dt>
                  <span className="block font-body text-base font-bold text-waldgruen-dark">{cost.label}</span>
                  <span className="block font-body text-sm text-warmgrau/80">{cost.note}</span>
                </dt>
                <dd className="shrink-0 text-right font-typewriter text-sm font-bold text-waldgruen">
                  {cost.amount}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 font-body text-base leading-relaxed text-warmgrau">
            {SUPPORT_CONTENT.costNote}
          </p>
        </section>

        <div className="mt-8">
          <DonateButton />
        </div>

        <p className="mt-10 font-body text-sm leading-relaxed text-warmgrau/80">
          {SUPPORT_CONTENT.sharePrompt}{" "}
          <Link
            href={SUPPORT_CONTENT.ctas.share.href}
            className="font-bold text-waldgruen underline underline-offset-2 hover:text-waldgruen-dark"
          >
            Zum Weiterempfehlen
          </Link>
        </p>
      </div>
    </div>
  );
}
