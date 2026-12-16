import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL, FOUNDER_NAME, FOUNDER_HOMEPAGE, FOUNDER_LINKEDIN, DEFAULT_OG_IMAGES, FOUNDER_PHOTO } from "@/lib/config";
import { FAQAccordion } from "@/components/FAQAccordion";
import { PressContactButton } from "@/components/PressContactButton";
import { LiveFigures, LiveFiguresNotes } from "@/components/presse/LiveFigures";
import { getPublicPressFigures } from "@/lib/internalStats/publicTeaser";
import {
  DATA_MAIL_BODY,
  DATA_MAIL_SUBJECT,
  INTERVIEW_MAIL_BODY,
  INTERVIEW_MAIL_SUBJECT,
  RICCI_TEXT,
  RICCI_TITLE,
  WHO_I_AM,
} from "@/lib/presse/content";

const URL_PATH = "/presse";
const REPO_URL = "https://github.com/tholo91/brief-nach-berlin";
const NEWS_SEARCH_URL =
  "https://www.google.com/search?q=brief+nach+berlin&tbm=nws";

// Markenicons als schlanke Inline-SVGs (keine Emojis, currentColor erbt die Textfarbe).
function GitHubIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 2.9-.39c.98 0 1.97.13 2.9.39 2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.4-5.25 5.68.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5z" />
    </svg>
  );
}

function LinkedInIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.8 0 0 .77 0 1.73v20.54C0 23.22.8 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  );
}

function GlobeIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9z" />
    </svg>
  );
}
function MailIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function DownloadIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </svg>
  );
}

const PUBLISHED = "2026-06-24";
const TITLE = "Presse | Brief-nach-Berlin";
const DESCRIPTION =
  "Pressekontakt, Hintergrund und aktuelle Berichterstattung zu Brief-nach-Berlin: dem kostenlosen Tool, das aus ein paar Sätzen einen Brief an die richtige Abgeordnete oder den richtigen Abgeordneten macht.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${APP_URL}${URL_PATH}` },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: "Presse: Brief-nach-Berlin",
    description: DESCRIPTION,
    type: "article",
    locale: "de_DE",
    url: `${APP_URL}${URL_PATH}`,
  },
  twitter: {
    card: "summary_large_image",
    title: "Presse: Brief-nach-Berlin",
    description: DESCRIPTION,
  },
};

// Aktuelle Berichterstattung (dpa-Meldung vom 24. Juni 2026 und Pickups)
const coverage: { outlet: string; href: string; short?: string; featured?: boolean; internal?: boolean }[] = [
  {
    outlet: "Süddeutsche Zeitung",
    featured: true,
    href: "https://www.sueddeutsche.de/politik/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik-dpa.urn-newsml-dpa-com-20090101-260624-930-272418",
  },
  {
    outlet: "Handelsblatt",
    featured: true,
    href: "https://www.handelsblatt.com/politik/deutschland/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik/100235368.html",
  },
  {
    outlet: "WirtschaftsWoche",
    href: "https://www.wiwo.de/politik/deutschland/schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik/100235372.html",
  },
  {
    outlet: "Stern",
    featured: true,
    href: "https://www.stern.de/politik/deutschland/schreiben-an-politiker--brief-nach-berlin---so-einfach-geht-der-kontakt-zur-politik-37592804.html",
  },
  {
    outlet: "t-online",
    href: "https://www.t-online.de/nachrichten/deutschland/id_101310228/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.html",
  },
  {
    outlet: "Welt",
    featured: true,
    href: "https://www.welt.de/newsticker/dpa_nt/infoline_nt/Politik__Inland_/article6a3b4a3abee7c015a23d8f2f/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.html",
  },
  {
    outlet: "Stuttgarter Zeitung",
    href: "https://www.stuttgarter-zeitung.de/gallery.schreiben-an-politiker-brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik.d17934c8-9e2a-4506-af4a-f564e76b129e.html",
  },
  {
    outlet: "Weser-Kurier",
    href: "https://www.weser-kurier.de/bremen/politik/bremer-erstellt-ki-portal-um-schnell-politiker-kontaktieren-zu-koennen-doc861z47hb3ieyv6y21iy",
  },
  {
    outlet: "RP Online",
    href: "https://rp-online.de/kruschel/kindernachrichten/webseite-hilft-beim-brief-schreiben_aid-150411177",
  },
  {
    outlet: "Zeit Online",
    featured: true,
    href: "https://www.zeit.de/news/2026-06/24/brief-nach-berlin-so-einfach-geht-der-kontakt-zur-politik",
  },
  {
    outlet: "Lage der Nation (Podcast)",
    href: "/lage-der-nation",
    internal: true,
  },
  {
    outlet: "Der KI-Podcast (ARD Sounds)",
    href: "https://www.ardsounds.de/episode/urn:ard:episode:a71c5b1d1a2f94a9/",
  },
  {
    outlet: "hr INFO Aktuell (ARD Sounds)",
    href: "https://www.ardsounds.de/episode/urn:ard:episode:5006a718e92c83f9/",
  },
  {
    outlet: "Deutschlandfunk Kultur (Sarah Bosetti)",
    short: "Deutschlandfunk Kultur",
    featured: true,
    href: "https://www.deutschlandfunkkultur.de/der-tag-mit-sarah-bosetti-konstruktiv-aktiv-werden-100.html",
  },
  {
    outlet: "detektor.fm",
    href: "https://detektor.fm/unsere-newsletter/dazwischen/dazwischen-warum-80-prozent-ans-weggehen-denken",
  },
  {
    outlet: "FluxFM Berlin (live vorgestellt am 14. September 2026, 9:30 Uhr)",
    href: "https://www.fluxfm.de/channels/FluxFM?moment=m40d8453cp8NXq",
  },
];

const faqs = [
  {
    q: "Was ist Brief-nach-Berlin?",
    a: "Brief-nach-Berlin hilft Bürgerinnen und Bürgern, aus ein paar Sätzen Frust einen formellen, persönlichen Brief an die für ihr Anliegen zuständige Abgeordnete oder den zuständigen Abgeordneten zu machen. Anliegen beschreiben, Postleitzahl eingeben, Briefentwurf erhalten. Der Brief wird dann von Hand geschrieben und selbst verschickt. Die Idee dahinter: Handgeschriebene Briefe werden in den Büros der Abgeordneten tatsächlich gelesen und besprochen, während E-Mails und Petitionen meist mit Textbausteinen sortiert werden.",
  },
  {
    q: "Was kostet die Nutzung, und braucht man ein Konto?",
    a: "Die Nutzung ist kostenlos und ohne Konto möglich. Es werden keine Briefinhalte dauerhaft gespeichert. Der gesamte Ablauf dauert in der Regel unter zwei Minuten.",
  },
  {
    q: "Wie wird der richtige Abgeordnete gefunden?",
    a: "Über die Postleitzahl wird der Wahlkreis bestimmt und daraus die zuständige Bundestagsabgeordnete oder der zuständige Bundestagsabgeordnete. Die Daten stammen aus offenen Quellen, unter anderem von Abgeordnetenwatch und der Bundeswahlleiterin.",
  },
  {
    q: "Wie steht es um den Datenschutz?",
    a: "Brief-nach-Berlin ist DSGVO-konform und sammelt so wenig Daten wie möglich. Es gibt keine Nutzerkonten und keine dauerhafte Speicherung der Anliegen oder der erzeugten Briefe. Details stehen in der Datenschutzerklärung auf brief-nach-berlin.de.",
  },
  {
    q: "Gibt es Bildmaterial und Interviewmöglichkeiten?",
    a: "Ja. Logo, Screenshots und Hintergrundinformationen stelle ich Medien auf Anfrage zur Verfügung. Interviews sind nach Absprache möglich. Am schnellsten geht es über den Pressekontakt auf dieser Seite.",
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
  headline: "Presse: Brief-nach-Berlin",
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

// Eine Schrift, drei Größen unterhalb des Kopfs: Überschrift, Fließtext, Hinweis.
const H2 = "font-body text-2xl md:text-3xl font-bold text-waldgruen-dark mb-5";
const BODY = "font-body text-lg text-warmgrau leading-relaxed text-pretty";
const LINK =
  "text-waldgruen-dark underline decoration-waldgruen/30 underline-offset-4 hover:decoration-waldgruen";
const OUTLET = "text-warmgrau/70 hover:text-waldgruen-dark transition-colors";
const ICON_LINK = "inline-flex items-center gap-2 font-body text-base text-waldgruen-dark hover:text-waldgruen transition-colors";

function OutletLink({ item, className }: { item: (typeof coverage)[number]; className: string }) {
  const label = item.short ?? item.outlet;
  return item.internal ? (
    <Link href={item.href} className={className}>
      {label}
    </Link>
  ) : (
    <a href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
      {label}
    </a>
  );
}

export default async function PressePage() {
  const pressData = await getPublicPressFigures();
  const featured = coverage.filter((c) => c.featured);
  const more = coverage.filter((c) => !c.featured);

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

        <header className="mb-16">
          <p className="font-typewriter text-sm font-bold tracking-widest uppercase text-waldgruen/60 mb-3">
            Für Medien
          </p>
          <h1 className="font-body text-3xl md:text-5xl font-bold text-waldgruen-dark tracking-tight mb-6 text-balance">
            Presse
          </h1>
          <figure className="-mx-2 sm:mx-0 mb-8">
            <Image
              src="/images/img-presse-zeitung.webp"
              alt="Ghibli-artige Illustration: Eine gefaltete Zeitung liegt auf einer Fußmatte vor einer Haustür, auf der Titelseite die Schlagzeile Brief nach Berlin mit dem Reichstag."
              width={1029}
              height={693}
              priority
              sizes="(min-width: 768px) 42rem, 100vw"
              className="w-full h-auto rounded-2xl shadow-sm"
            />
          </figure>
          <p className={`${BODY} md:text-xl mb-4`}>
            Brief-nach-Berlin macht aus ein paar Sätzen einen formellen Brief an die zuständige
            Abgeordnete oder den zuständigen Abgeordneten. Für Rückfragen, Interviews oder
            Bildmaterial schreiben Sie mir gern.
          </p>
          <p className="font-body text-base text-warmgrau/80 mb-6">
            {FOUNDER_NAME}, Gründer. Ich antworte meist am selben oder am nächsten Werktag.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <PressContactButton icon={<MailIcon className="w-5 h-5" />} />
            <a
              href="/presse/pressemappe.pdf"
              className="inline-flex items-center justify-center gap-2 font-body font-bold text-waldgruen-dark border-2 border-waldgruen-dark/30 hover:border-waldgruen-dark hover:bg-waldgruen/5 px-6 py-3 rounded-sm transition-colors"
            >
              <DownloadIcon className="w-5 h-5" />
              Pressemappe (PDF)
            </a>
          </div>
        </header>

        <section aria-labelledby="beispiel-ricci" className="mb-16">
          <h2 id="beispiel-ricci" className={H2}>
            {RICCI_TITLE}
          </h2>
          <p className={BODY}>{RICCI_TEXT}</p>
        </section>

        <section aria-labelledby="berichterstattung" className="mb-16">
          <h2 id="berichterstattung" className={H2}>
            Berichterstattung
          </h2>
          {/* Alle Namen ruhig in Grau; der Rest klappt inline ohne JavaScript auf. */}
          <ul className="group/medien flex flex-wrap gap-x-5 gap-y-2 font-body text-lg">
            {featured.map((item) => (
              <li key={item.href}>
                <OutletLink item={item} className={OUTLET} />
              </li>
            ))}
            {more.map((item) => (
              <li key={item.href} className="hidden group-has-[:checked]/medien:list-item">
                <OutletLink item={item} className={OUTLET} />
              </li>
            ))}
            <li className="hidden group-has-[:checked]/medien:list-item">
              <a href={NEWS_SEARCH_URL} target="_blank" rel="noopener noreferrer" className={OUTLET}>
                mehr bei Google News
              </a>
            </li>
            <li className="group-has-[:checked]/medien:hidden">
              <input type="checkbox" id="weitere-beitraege" className="peer sr-only" />
              <label
                htmlFor="weitere-beitraege"
                className="cursor-pointer text-base text-waldgruen-dark underline underline-offset-4 decoration-waldgruen/30 hover:decoration-waldgruen peer-focus-visible:outline-2 peer-focus-visible:outline-waldgruen"
              >
                {more.length} weitere Beiträge anzeigen
              </label>
            </li>
          </ul>
        </section>

        <LiveFigures data={pressData} />

        <section
          id="wer-dahinter-steht"
          aria-labelledby="wer-ich-bin"
          className="mb-16 scroll-mt-24 border-2 border-waldgruen/20 rounded-sm p-6 md:p-8"
        >
          <h2 id="wer-ich-bin" className={H2}>
            Wer ich bin
          </h2>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <Image
              src={FOUNDER_PHOTO.src}
              alt="Porträt von Thomas Lorenz"
              width={FOUNDER_PHOTO.width}
              height={FOUNDER_PHOTO.height}
              sizes="(min-width: 640px) 192px, 60vw"
              className="h-auto w-48 shrink-0 rounded-sm"
            />
            <div>
              <p className={BODY}>{WHO_I_AM}</p>
              <p className={`${BODY} mt-4`}>
                Das Projekt ist kostenlos, Open Source und steht keiner Partei und keiner
                Organisation nahe.
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <a href={FOUNDER_HOMEPAGE} target="_blank" rel="noopener noreferrer" className={ICON_LINK}>
              <GlobeIcon className="w-4 h-4" />
              thomas-lorenz.eu
            </a>
            <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" className={ICON_LINK}>
              <LinkedInIcon className="w-4 h-4" />
              LinkedIn
            </a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={ICON_LINK}>
              <GitHubIcon className="w-4 h-4" />
              Open Source
            </a>
          </div>
          <div className="mt-6 border-t border-waldgruen/15 pt-5 flex flex-wrap gap-x-6 gap-y-2">
            <PressContactButton
              variant="link"
              subject={INTERVIEW_MAIL_SUBJECT}
              body={INTERVIEW_MAIL_BODY}
              label="Interview anfragen"
              icon={<MailIcon className="w-4 h-4" />}
            />
            <PressContactButton
              variant="link"
              subject={DATA_MAIL_SUBJECT}
              body={DATA_MAIL_BODY}
              label="Gruppendaten anfragen"
              icon={<MailIcon className="w-4 h-4" />}
            />
          </div>
        </section>

        <section aria-labelledby="faq" className="mb-16">
          <h2 id="faq" className={H2}>
            Häufige Fragen
          </h2>
          <FAQAccordion items={faqs} />
        </section>

        <p className="font-body text-base text-warmgrau/80 leading-relaxed mb-8">
          Mehr Hintergrund: <Link href="/warum" className={LINK}>wie es dazu kam</Link>,{" "}
          <Link href="/handschriftliche-briefe-wirkung" className={LINK}>Studien zur Wirkung handgeschriebener Briefe</Link>{" "}
          und <Link href="/ngo-briefkampagne" className={LINK}>Briefkampagnen für NGOs</Link>.
        </p>

        <LiveFiguresNotes data={pressData} />
      </div>
    </div>
  );
}
