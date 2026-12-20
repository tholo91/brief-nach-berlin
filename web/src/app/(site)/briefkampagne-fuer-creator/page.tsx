import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL } from "@/lib/config";

const path = "/briefkampagne-fuer-creator";
const title = "Briefkampagne für Creator: Aktiviere deine Community";
const lead = "Wie können Creator ihre Community für ein politisches Anliegen aktivieren? Mit einer Briefkampagne bekommen deine Follower einen gemeinsamen Startpunkt und schreiben persönliche Briefe an die zuständige politische Adresse. Jede Person entscheidet selbst, ob und wie sie ihren Brief verschickt.";
const description = "Starte eine Briefkampagne und aktiviere deine Community für ein gemeinsames politisches Anliegen.";
const faqs = [
  {
    "q": "Wie funktioniert eine Briefkampagne für Creator?",
    "a": "Du beschreibst dein Anliegen und startest eine Kampagne. Nach der Freigabe kannst du den Link mit deiner Community teilen. Menschen ergänzen ihre eigenen Gründe, erhalten einen Briefentwurf und schicken ihren Brief selbst ab."
  },
  {
    "q": "Was braucht deine Community?",
    "a": "Ein konkretes Anliegen und eine verständliche Bitte helfen beim Einstieg. Erkläre, warum dir das Thema wichtig ist und was sich ändern soll. Dein Kampagnenlink führt direkt zum gemeinsamen Anliegen."
  },
  {
    "q": "Was kostet eine Kampagne?",
    "a": "Eine Kampagne bei Brief-nach-Berlin ist kostenlos. Für den Postversand können Portokosten entstehen."
  },
  {
    "q": "Siehst du persönliche Brieftexte?",
    "a": "Nein. Die persönlichen Brieftexte und Adressen deiner Unterstützerinnen und Unterstützer sind für dich nicht sichtbar."
  }
];
export const metadata: Metadata = {
  title: `${title} | Brief-nach-Berlin`, description,
  alternates: { canonical: `${APP_URL}${path}` },
  openGraph: { title, description, url: `${APP_URL}${path}`, type: "article", images: [{ url: `${APP_URL}/images/creator-gemeinsam-schreiben.webp`, width: 1344, height: 756 }] },
  twitter: { card: "summary_large_image", title, description },
};
const article = { "@context": "https://schema.org", "@type": "Article", headline: title, description, datePublished: "2026-12-20", dateModified: "2026-12-20", author: { "@type": "Organization", name: "Brief-nach-Berlin" }, mainEntityOfPage: `${APP_URL}${path}` };
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
export default function Page() {
  return <div className="min-h-screen bg-creme px-6 py-20"><div className="max-w-2xl mx-auto">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
    <Link href="/" className="font-typewriter text-sm text-waldgruen inline-block mb-8">← Zurück</Link>
    <h1 className="font-body text-3xl md:text-5xl font-bold text-waldgruen-dark tracking-tight mb-6">{title}</h1>
    <Image src="/images/creator-gemeinsam-schreiben.webp" alt="Eine Person schreibt einen Brief neben ihrem Handy mit Social-Media-Beitrag" width={1344} height={756} className="w-full h-auto rounded-xl mb-8" priority />
    <p className="font-body text-lg text-warmgrau leading-relaxed mb-8">{lead}</p>
    <Link href="/kampagne/starten" className="inline-block font-body font-bold text-creme bg-waldgruen-dark px-6 py-3 rounded-sm mb-12">Kampagne anfragen →</Link>
    <div className="font-body text-warmgrau leading-relaxed space-y-10">{faqs.map(({ q, a }) => <section key={q}><h2 className="text-2xl font-bold text-waldgruen-dark mb-3">{q}</h2><p>{a}</p></section>)}</div>
    <div className="mt-12 border-t border-waldgruen/20 pt-6 space-y-3"><p><Link className="text-waldgruen underline" href="/ngo-briefkampagne">Briefkampagnen für NGOs</Link></p><p><Link className="text-waldgruen underline" href="/follower-aktivieren">Wie du deine Follower zum Handeln einlädst</Link></p><p><Link className="text-waldgruen underline" href="/handschriftliche-briefe-wirkung">Was persönliche Briefe bewirken können</Link></p></div>
  </div></div>;
}
