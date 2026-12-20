import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { APP_URL } from "@/lib/config";

const path = "/was-ist-neu";
const title = "Was ist neu bei Brief-nach-Berlin?";
const lead = "In gut sechs Monaten ist aus einer Idee ein Werkzeug für viele Anliegen geworden. Hier erzähle ich, was sich bei Brief-nach-Berlin verändert hat und was du heute damit machen kannst.";
const description = "Ein persönlicher Rückblick: So hat sich Brief-nach-Berlin in den vergangenen Monaten entwickelt.";
const faqs = [
  {
    "q": "Briefe an Bund, Land und Kommune",
    "a": "Ein Anliegen zur Schule gehört oft ins Land, ein Radweg vor der Haustür zur Kommune. Brief-nach-Berlin unterstützt heute alle drei Ebenen und schlägt eine passende Adresse vor. So kannst du auch Themen vor deiner Haustür aufgreifen."
  },
  {
    "q": "Gemeinsam Briefe schreiben",
    "a": "Inzwischen kannst du eine Briefkampagne anfragen und einen Link mit anderen teilen. Alle starten mit demselben Anliegen und können eigene Gründe ergänzen. Ihren Brief verschickt jede Person selbst. Für Kampagnen gibt es außerdem einen QR-Code und einen Briefzähler."
  },
  {
    "q": "Dein Brief bleibt dein Brief",
    "a": "Der Entwurf ist ein Vorschlag. Du kannst ihn prüfen und anpassen, bevor du ihn abschreibst und verschickst. Denn niemand kennt deine Geschichte besser als du."
  },
  {
    "q": "Was mich daran freut",
    "a": "Aus einzelnen Briefen sind auch gemeinsame Aktionen geworden. Ich entwickle Brief-nach-Berlin weiter, damit der Weg vom Anliegen zum Brief leichter wird. Was heute bei den politischen Ebenen möglich ist, steht auf der Seite zum aktuellen Stand."
  }
];
export const metadata: Metadata = {
  title: `${title} | Brief-nach-Berlin`, description,
  alternates: { canonical: `${APP_URL}${path}` },
  openGraph: { title, description, url: `${APP_URL}${path}`, type: "article", images: [{ url: `${APP_URL}/images/halbjahr-rueckblick-brief.webp`, width: 1344, height: 756 }] },
  twitter: { card: "summary_large_image", title, description },
};
const article = { "@context": "https://schema.org", "@type": "Article", headline: title, description, datePublished: "2026-12-20", dateModified: "2026-12-20", author: { "@type": "Organization", name: "Brief-nach-Berlin" }, mainEntityOfPage: `${APP_URL}${path}` };
export default function Page() {
  return <div className="min-h-screen bg-creme px-6 py-20"><div className="max-w-2xl mx-auto">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }} />
    <Link href="/" className="font-typewriter text-sm text-waldgruen inline-block mb-8">← Zurück</Link>
    <h1 className="font-body text-3xl md:text-5xl font-bold text-waldgruen-dark tracking-tight mb-6">{title}</h1>
    <Image src="/images/halbjahr-rueckblick-brief.webp" alt="Ein offenes Erinnerungsbuch und Briefe vor einem Berliner Fenster" width={1344} height={756} className="w-full h-auto rounded-xl mb-8" priority />
    <p className="font-body text-lg text-warmgrau leading-relaxed mb-8">{lead}</p>
    <Link href="/" className="inline-block font-body font-bold text-creme bg-waldgruen-dark px-6 py-3 rounded-sm mb-12">Brief schreiben →</Link>
    <div className="font-body text-warmgrau leading-relaxed space-y-10">{faqs.map(({ q, a }) => <section key={q}><h2 className="text-2xl font-bold text-waldgruen-dark mb-3">{q}</h2><p>{a}</p></section>)}</div>
    <div className="mt-12 border-t border-waldgruen/20 pt-6 space-y-3"><p><Link className="text-waldgruen underline" href="/was-bisher-geschah">Alle Entwicklungsschritte im Projektlog</Link></p><p><Link className="text-waldgruen underline" href="/was-noch-kommt">Politische Ebenen und Ausblick</Link></p><p><Link className="text-waldgruen underline" href="/handschriftliche-briefe-wirkung">Was persönliche Briefe bewirken können</Link></p></div>
  </div></div>;
}
