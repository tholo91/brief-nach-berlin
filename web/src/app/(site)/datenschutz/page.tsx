import Link from "next/link";
import { CONTACT } from "@/lib/contact";
import { buildDataDeletionMailto } from "@/lib/email/mailLocale";
import { SUPPORT_CONTENT } from "@/lib/support-content";

export const metadata = {
  title: "Datenschutz | Brief-nach-Berlin",
};

export default function Datenschutz() {
  return (
    <div className="min-h-screen bg-creme px-6 py-20">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/"
          className="font-typewriter text-sm text-waldgruen hover:text-waldgruen-dark transition-colors mb-8 inline-block"
        >
          &larr; Zurück
        </Link>

        <h1 className="font-typewriter text-3xl font-bold text-waldgruen-dark mb-8">
          Datenschutzerklärung
        </h1>

        <div className="font-body text-warmgrau space-y-6 leading-relaxed">
          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              1. Verantwortlicher
            </h2>
            <p>
              Thomas Lorenz
              <br />
              c/o WE AID gGmbH
              <br />
              Anna-Louisa-Karsch-Str. 2
              <br />
              10178 Berlin
              <br />
              Deutschland
              <br />
              E-Mail:{" "}
              <a
                href={`mailto:${CONTACT.email}`}
                className="text-waldgruen hover:underline"
              >
                {CONTACT.email}
              </a>
            </p>
            <p className="mt-2 text-sm">
              Zuständige Aufsichtsbehörde: Die Landesbeauftragte für
              Datenschutz und Informationsfreiheit der Freien Hansestadt Bremen,
              Arndtstraße 1, 27570 Bremerhaven,{" "}
              <a
                href="https://www.datenschutz.bremen.de"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                datenschutz.bremen.de
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              2. Allgemeines zur Datenverarbeitung
            </h2>
            <p>
              Brief-nach-Berlin verarbeitet personenbezogene Daten ausschließlich
              zur Erbringung des Dienstes: die Erstellung eines personalisierten
              Briefs an Ihren zuständigen Abgeordneten. Ich lege keine
              Nutzerkonten an. Alle eingegebenen
              Daten (Postleitzahl, E-Mail-Adresse, Anliegen, optionale Angaben,
              optionale Spracheingabe) werden für die Brief-Erstellung nur
              während der Verarbeitung verwendet und danach verworfen. Eine
              zusätzliche Speicherung für die freiwillige Themenauswertung
              erfolgt nur nach einem ausdrücklichen Opt-in auf der Successpage;
              dabei werden kein Brieftext und kein Anliegen-Volltext gespeichert.
              Ausnahmen: optionale Bewertungen nach dem Versand (siehe
              Abschnitt 17) und creator-seitig angelegte Kampagnen (siehe
              Abschnitt 21). Für Kampagnen-Verwaltungslinks wird ein technisch
              notwendiges, kurzlebiges HttpOnly-Cookie gesetzt. Die eingesetzten
              Dienstleister Mistral AI
              (Abschnitt 9) und Brevo (Abschnitt 11) speichern Daten im Rahmen
              ihrer eigenen Datenschutzbestimmungen und
              Auftragsverarbeitungsvertr&auml;ge.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              3. Hinweis zu besonderen Kategorien personenbezogener Daten (Art. 9
              DSGVO)
            </h2>
            <p>
              Briefe an politische Mandatsträger enthalten zwangsläufig politische
              Meinungen. Je nach Inhalt Ihres Anliegens können auch weitere
              besondere Kategorien personenbezogener Daten verarbeitet werden,
              etwa Angaben zu Gesundheit, religiöser oder weltanschaulicher
              Überzeugung oder Gewerkschaftszugehörigkeit. Die Verarbeitung
              dieser Daten erfolgt für die Brief-Erstellung ausschließlich auf
              Grundlage Ihrer ausdrücklichen Einwilligung gemäß{" "}
              <strong>Art. 9 Abs. 2 lit. a DSGVO</strong>, die Sie durch das
              freiwillige Eintragen Ihres Anliegens und das Absenden des
              Formulars erteilen. Für die optionale Themenauswertung gibt es
              eine separate Einwilligung; sie kann über die Feedback-Mail
              widerrufen werden.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              4. Hosting (Vercel)
            </h2>
            <p>
              Diese Website wird bei Vercel Inc., 340 S Lemon Ave #4133, Walnut,
              CA 91789, USA gehostet. Die Server-seitige Verarbeitung
              (Server-Funktionen, API-Aufrufe) erfolgt in der Region{" "}
              <strong>Frankfurt am Main (fra1)</strong>. Vercel verarbeitet
              technisch notwendige Verbindungsdaten (IP-Adresse,
              Zugriffszeitpunkt, User-Agent) zur Auslieferung der Inhalte, zur
              Sicherstellung der Verfügbarkeit und zur Abwehr von Missbrauch.
            </p>
            <p className="mt-2">
              Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse
              an einem zuverlässigen, sicheren Betrieb).
            </p>
            <p className="mt-2">
              Drittlandtransfer in die USA: Vercel Inc. ist nach dem{" "}
              <strong>EU-U.S. Data Privacy Framework (DPF)</strong> zertifiziert
              (Adäquanzbeschluss der EU-Kommission vom 10.07.2023). Ergänzend
              habe ich mit Vercel die Standardvertragsklauseln (SCCs) der
              EU-Kommission abgeschlossen. Der Auftragsverarbeitungsvertrag (DPA)
              ist hier abrufbar:{" "}
              <a
                href="https://vercel.com/legal/dpa"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                vercel.com/legal/dpa
              </a>
              . Datenschutzerklärung von Vercel:{" "}
              <a
                href="https://vercel.com/legal/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                vercel.com/legal/privacy-policy
              </a>
              .
            </p>
            <p className="mt-2 text-sm">
              Speicherdauer: Server-Logs werden von Vercel typischerweise bis zu
              30 Tage vorgehalten und danach automatisch gelöscht.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              5. Verarbeitung der Postleitzahl
            </h2>
            <p>
              Zweck: Zuordnung Ihrer Postleitzahl zum zuständigen
              Bundestagswahlkreis und zu den dort gewählten Abgeordneten.
              Verarbeitete Daten: Postleitzahl (5 Ziffern). Die Zuordnung erfolgt
              vollständig lokal auf meinem Server anhand statischer
              Referenzdaten der Bundeswahlleiterin; die Postleitzahl wird nicht
              an Dritte übermittelt. Speicherdauer: keine Speicherung für die
              Brief-Erstellung; bei freiwilliger Themenauswertung Speicherung
              in pseudonymisierter Form bis zum Widerruf bzw. Zweckfortfall.
              Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Durchführung
              vorvertraglicher Maßnahmen auf Ihre Anfrage).
            </p>
            <p className="mt-2 text-sm">
              Postleitzahl-Geodaten: &copy;{" "}
              <a
                href="https://osm.org/copyright"
                className="underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenStreetMap contributors
              </a>
              , ODbL 1.0.
            </p>
            <p className="mt-2 text-sm">
              Wahlkreisgeometrien: &copy; Die Bundeswahlleiterin,
              Statistisches Bundesamt, Wiesbaden 2024, Wahlkreiskarte für die
              Wahl zum 21. Deutschen Bundestag; Grundlage der Geoinformationen
              &copy; Geobasis-DE / BKG 2024,{" "}
              <a
                href="https://www.govdata.de/dl-de/by-2-0"
                className="underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                dl-de/by-2-0
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              6. Verarbeitung der E-Mail-Adresse
            </h2>
            <p>
              Zweck: Versand des generierten Briefs als Transaktionsmail an die
              von Ihnen angegebene Adresse. Im normalen Ablauf können höchstens
              drei automatische E-Mails folgen: die Brief-Mail, eine
              Bewertungsnachfrage nach einigen Tagen und, falls vorgesehen,
              einige Monate später eine letzte Frage nach einer Reaktion.
              Verarbeitete Daten: E-Mail-Adresse. Empfänger: Brevo SAS (siehe
              Abschnitt 11). Für die reine Brief-Erstellung führe ich kein
              Nutzerkonto und keine Newsletter- oder Marketingliste. Bei
              freiwilliger Bewertung oder freiwilligem Themensignal kann eine
              Zuordnung zur späteren Löschung gespeichert werden. Diese Mails
              sind keine Anmeldung zu einem Newsletter.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              7. Verarbeitung des Anliegens (Freitext und optionale
              Spracheingabe)
            </h2>
            <p className="mb-3">
              Zweck: Erstellung eines personalisierten Briefs auf Basis Ihres
              beschriebenen Anliegens sowie Sicherheitsprüfung des Inhalts.
              Verarbeitete Daten: Ihr Anliegen (Freitext oder transkribierte
              Spracheingabe), optionale Angaben (Name, Parteizugehörigkeit,
              Organisationszugehörigkeit, Tonalität, gewünschte Brieflänge), der
              im Anschluss generierte Brieftext. Empfänger: Mistral AI (siehe
              Abschnitt 9). Speicherdauer: keine Speicherung auf meinem Server
              für die Brief-Erstellung. Bei freiwilligem Opt-in werden nur
              Themenkategorien, kurze Themen-Stichworte (z. B. Radverkehr, Erziehermangel),
              PLZ-/Regiondaten und Metadaten gespeichert; Brief- und Anliegen-Volltext werden nicht
              gespeichert.
              Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; soweit besondere
              Kategorien personenbezogener Daten betroffen sind (z. B. politische
              Meinung, Gesundheit), zusätzlich Art. 9 Abs. 2 lit. a DSGVO
              (ausdrückliche Einwilligung).
            </p>
            <p>
              <strong className="text-waldgruen-dark">
                Spracheingabe (optional):
              </strong>{" "}
              Wenn Sie die Spracheingabe nutzen, wird Ihre Audioaufnahme im
              Browser erfasst, an meinen Server (Vercel, Region Frankfurt)
              übertragen und sofort zur Transkription an die Mistral Voxtral API
              (Mistral AI, Frankreich) weitergeleitet. Die Audiodatei wird weder
              bei mir noch dauerhaft bei Mistral gespeichert; nach der
              Transkription wird sie verworfen.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              8. Politiker- und Wahlkreisdaten
            </h2>
            <p>
              Die angezeigten Politikerdaten (Name, Titel, Parteizugehörigkeit,
              Wahlkreis, Postadresse, Profil-Link) stammen aus öffentlich
              zugänglichen Quellen: der Datenbank von Abgeordnetenwatch.de
              (Lizenz: CC0) sowie den offenen Daten der Bundeswahlleiterin. Diese
              Daten sind keine personenbezogenen Daten der Websitenutzerinnen
              und -nutzer, sondern öffentliche Informationen über
              Mandatsträgerinnen und Mandatsträger.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              9. KI-gestützte Briefgenerierung, Zuständigkeitsprüfung und
              Spracherkennung (Mistral AI)
            </h2>
            <p>
              Zweck: (a) Erstellung eines formalen, persönlichen Briefs auf Basis
              Ihres Anliegens, (b) Einordnung der zuständigen politischen Ebene
              und optionaler Themen, (c) optional: Transkription Ihrer
              Sprachaufnahme. Persönliche Anliegen und generierte persönliche
              Brieftexte werden nicht zusätzlich inhaltlich moderiert.
            </p>
            <p className="mt-2">
              Verarbeitete Daten: Ihr Anliegen, optionale Angaben (Name, Partei,
              Organisation, Tonalität, Brieflänge), die Liste der zuständigen
              Abgeordneten, der generierte Brieftext, ggf. die Audioaufnahme.
            </p>
            <p className="mt-2">
              Empfänger: Mistral AI, 15 rue des Halles, 75001 Paris, Frankreich.
              Eingesetzte Modelle: <em>mistral-large-2512</em> (Briefe),{" "}
              <em>mistral-small-latest</em> (Zuständigkeit und Themen),{" "}
              <em>mistral-moderation-latest</em> (Inhaltsprüfung öffentlicher
              Kampagnentexte),{" "}
              <em>voxtral-mini-latest</em> (Spracherkennung). Mistral
              dokumentiert die standardmäßige Datenhaltung in der Europäischen
              Union; je nach Dienst und Subprozessor können dennoch abgesicherte
              Übermittlungen außerhalb der EU stattfinden.
            </p>
            <p className="mt-2">
              Mistral AI verarbeitet die übermittelten Daten als
              Auftragsverarbeiter im Sinne des Art. 28 DSGVO. Für API-Daten
              bietet Mistral einen separaten Ausschluss vom
              Modelltraining an. Die aktive Kontoeinstellung wird vor der
              Aktivierung freiwilliger Themensignale verifiziert.
              Auftragsverarbeitungsvertrag:{" "}
              <a
                href="https://legal.mistral.ai/terms/data-processing-addendum"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                legal.mistral.ai/terms/data-processing-addendum
              </a>
              . Datenschutzhinweise:{" "}
              <a
                href="https://mistral.ai/terms#privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                mistral.ai/terms#privacy-policy
              </a>
              .
            </p>
            <p className="mt-2 text-sm">
              Speicherdauer: Sie hängt von der vertraglichen und technischen
              API-Einstellung ab. Zero Data Retention und der Ausschluss von
              Modelltraining sind getrennte Kontrollen. Die freiwillige
              Themenauswertung wird erst aktiviert, wenn Zero Data Retention für
              die verwendeten stateless API-Endpunkte im Mistral-Adminbereich
              nachgewiesen ist.
            </p>
            <p className="mt-2">
              Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; für besondere
              Kategorien zusätzlich Art. 9 Abs. 2 lit. a DSGVO. Für die
              Inhaltsmoderation öffentlicher Kampagnentexte gilt zusätzlich Art. 6
              Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Verhinderung von
              Missbrauch und an der Einhaltung gesetzlicher Vorgaben).
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              10. Automatisierte Entscheidungen im Einzelfall
            </h2>
            <p>
              Es findet keine automatisierte Entscheidung im Sinne des Art. 22
              DSGVO statt, die Ihnen gegenüber rechtliche Wirkung entfaltet oder
              Sie in ähnlicher Weise erheblich beeinträchtigt. Der von der KI
              generierte Brief ist ein Vorschlag, den Sie selbst prüfen, ggf.
              anpassen und handschriftlich versenden. Die inhaltliche
              Verantwortung für den versendeten Brief liegt bei Ihnen.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              11. E-Mail-Versand (Brevo)
            </h2>
            <p>
              Zweck: einmalige Zustellung des generierten Briefs als
              Transaktions-E-Mail an die von Ihnen angegebene Adresse.
              Verarbeitete Daten: Ihre E-Mail-Adresse, der generierte Brieftext,
              die Postanschrift des Abgeordneten. Empfänger: Brevo SAS (vormals
              Sendinblue), 106 boulevard Haussmann, 75008 Paris, Frankreich.
              Serverstandort: Europäische Union (Rechenzentren in Frankreich und
              Deutschland). Es findet kein Drittlandtransfer statt.
            </p>
            <p className="mt-2">
              Brevo wird ausschließlich als Transaktionsversender eingesetzt; ein
              Newsletter oder eine Marketingliste wird nicht geführt. Im
              normalen Ablauf können höchstens drei automatische Mails
              zugestellt werden: die erste Transaktionsmail, eine
              Bewertungsnachfrage nach einigen Tagen und, falls vorgesehen,
              einige Monate später eine letzte Frage nach einer Reaktion. Die
              Bewertungsnachfrage und letzte Rückfrage enthalten jeweils einen
              signierten Link zur freiwilligen Rückmeldung; keine dieser
              Nachrichten ist ein Newsletterversand.
              Brevo kann Versandereignisse
              und – abhängig von der Account-Einstellung – E-Mail-Previews
              speichern. Der Anbieter sieht standardmäßig eine unbegrenzte
              Log-Aufbewahrung vor; ich habe sie auf einen Monat begrenzt und
              E-Mail-Previews deaktiviert. Brevo misst außerdem, ob E-Mails
              geöffnet und Links darin angeklickt werden. Dafür enthalten die
              E-Mails ein unsichtbares Zählbild, und Links laufen über eine
              Adresse von Brevo. Ich werte davon nur Gesamtzahlen aus.
              Brevo handelt als
              Auftragsverarbeiter im Sinne des Art. 28 DSGVO.
              Auftragsverarbeitungsvertrag:{" "}
              <a
                href="https://www.brevo.com/legal/termsofuse/dpa/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                brevo.com/legal/termsofuse/dpa
              </a>
              . Datenschutzerklärung:{" "}
              <a
                href="https://www.brevo.com/legal/privacypolicy/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                brevo.com/legal/privacypolicy
              </a>
              .
            </p>
            <p className="mt-2">
              Die erste Mail wird zur Erfüllung Ihrer Anfrage versendet. Die
              zusätzliche zeitversetzte Feedback-Nachfrage dient der freiwilligen
              Bewertung und Verbesserung des Dienstes. Sie enthält außerdem
              kurze Hinweise, wie Sie Brief-nach-Berlin unterstützen oder
              weiterempfehlen können, und bei Briefen an Bundestagsabgeordnete
              einen Link, über den Sie das zuständige Wahlkreisbüro finden. Für
              diese Nachfrage ist die Rechtsgrundlage Art. 6 Abs. 1 lit. f DSGVO
              (berechtigtes Interesse an der Produktverbesserung). Sie können
              der weiteren Kontaktaufnahme jederzeit widersprechen, indem Sie
              sich über die in der Feedback-Mail genannte Kontaktmöglichkeit
              melden.
            </p>
            <p className="mt-2">
              Finanzierungshinweise in der ersten Mail verlinken auf eine
              separate Informationsseite. Wenn Sie dort auf „Spenden“ klicken,
              verlassen Sie diese Website und werden an den externen Anbieter{" "}
              <a
                href={SUPPORT_CONTENT.ctas.donate.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                WE AID
              </a>{" "}
              weitergeleitet. Für die dortige Verarbeitung, eine mögliche
              Spendenabwicklung und die entsprechenden Nachweise ist der externe
              Anbieter nach seinen eigenen Datenschutzhinweisen verantwortlich;
              Brief-nach-Berlin erhält dadurch nicht automatisch Ihre
              Zahlungsdaten.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              12. Schutz vor Missbrauch (Rate Limiting)
            </h2>
            <p>
              Zur Abwehr von Missbrauch (z. B. massenhafte Anfragen, automatisierte
              Skripte) speichere ich Ihre IP-Adresse sowie ggf. eine Hash-Form
              Ihrer E-Mail-Adresse vorübergehend im Arbeitsspeicher der jeweiligen
              Server-Instanz. Diese Daten werden nicht persistiert; sie verfallen
              automatisch nach Ablauf des Zähl-Zeitfensters (1 bzw. 24 Stunden)
              oder bei einem Neustart der Server-Instanz. Rechtsgrundlage: Art. 6
              Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem stabilen und
              missbrauchsfreien Betrieb).
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              13. Reichweitenmessung (Vercel Web Analytics)
            </h2>
            <p>
              Ich nutze Vercel Web Analytics, um zu sehen, wie viele Menschen
              die Seite besuchen, an welcher Stelle sie beim Briefschreiben
              aussteigen und wo technische Fehler auftreten. Der Dienst
              arbeitet <strong>cookielos</strong>, erstellt keine
              Nutzerprofile und verarbeitet keine Brief-Inhalte.
              Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO. Details:{" "}
              <a
                href="https://vercel.com/docs/analytics/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                vercel.com/docs/analytics/privacy-policy
              </a>
              .
            </p>
            <p className="mt-2">
              Diese Reichweitenmessung dient ausschließlich dazu,
              Brief-nach-Berlin zu verbessern (Reichweite verstehen, Abbrüche
              und Fehler erkennen, Performance-Probleme finden). Die
              Daten werden nie an Dritte verkauft, nie zur Profilbildung
              verwendet und nie mit Werbenetzwerken geteilt.
            </p>
            <p className="mt-2">
              Beim Briefschreiben erhält Vercel Web Analytics die Ereignisse{" "}
              <code>wizard_start</code>, <code>wizard_anliegen</code>,{" "}
              <code>wizard_kontakt</code>, <code>wizard_auswahl</code>,{" "}
              <code>wizard_erzeugen</code> und <code>wizard_ergebnis</code>. Sie
              enthalten nur feste Angaben: ob es ein freier Brief, ein
              Kampagnenbrief oder ein Brief im Jugendmodus ist, mit welchem
              Schritt Sie begonnen haben, ob die Erstellung geklappt hat und
              eine grobe Herkunft wie „google“, „instagram“ oder „ohne“. Die
              Herkunft leitet Ihr Browser aus der zuvor besuchten Seite und dem
              aufgerufenen Link ab. Die Ereignisse enthalten keine
              E-Mail-Adresse, keine Postleitzahl, kein Anliegen und keinen
              Brieftext. Dafür wird nichts in Ihrem Browser gespeichert. Wie bei
              Seitenaufrufen verarbeitet Vercel dazu Zeitpunkt, Seitenadresse,
              Herkunftsseite, ungefähren Standort, Gerätetyp, Betriebssystem und
              Browser.
            </p>
            <p className="mt-2">
              Für einen Hinweis auf das Anpassen eines kürzlich erstellten
              normalen Briefs speichert Ihr Browser dessen Zeitpunkt als
              Zeitstempel in Millisekunden. Er wird nur für die Prüfung
              innerhalb von 48 Stunden verwendet, bleibt aber in localStorage,
              bis er überschrieben oder Ihr Browserspeicher gelöscht wird. In
              sessionStorage merkt sich der aktuelle Tab, ob der Hinweis schon
              gezeigt wurde; dieser Eintrag gilt bis zum Schließen des Tabs.
              Beide Werte enthalten keine E-Mail-Adresse, Postleitzahl, kein
              Anliegen und keinen Brieftext. Vercel Web Analytics erhält dazu
              die Ereignisse <code>repeat_hint_shown</code>,{" "}
              <code>repeat_hint_anpassen</code> und{" "}
              <code>repeat_hint_weiter</code>, jeweils ohne zusätzliche
              Ereigniseigenschaften.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              14. Feedback-Weiterleitung (heyspeak.io)
            </h2>
            <p>
              An verschiedenen Stellen (in der Brief-E-Mail, in der Erfolgsseite
              nach dem Brief-Versand, im Footer und auf einigen
              Inhaltsseiten) verlinke ich auf{" "}
              <a
                href="https://heyspeak.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                heyspeak.io
              </a>{" "}
              als Feedback-Kanal. heyspeak.io ist ein freies, von mir selbst
              als Privatperson (Thomas Lorenz) betriebenes Feedback-Tool. Es
              handelt sich also nicht um einen externen
              Auftragsverarbeiter im Sinne des Art. 28 DSGVO, sondern um eine
              weitere Anwendung desselben Verantwortlichen.
            </p>
            <p className="mt-2">
              Zweck: Sie können mir freiwillig Lob, Kritik, Bug-Reports oder
              Wünsche für Brief-nach-Berlin zukommen lassen. Wenn Sie aus der
              Brief-E-Mail oder der Erfolgsseite heraus auf den Feedback-Link
              klicken, hänge ich Ihre zuvor angegebene E-Mail-Adresse als
              URL-Parameter an die heyspeak-Adresse an
              (<code className="text-sm">?email=…</code>). Damit kann ich Ihrem
              Feedback eine Kontaktmöglichkeit zuordnen und Ihnen ggf.
              persönlich antworten. Sie können die E-Mail im Feedback-Formular
              auch wieder löschen.
            </p>
            <p className="mt-2">
              Hosting: heyspeak.io läuft, wie Brief-nach-Berlin, bei Vercel in
              der Region Frankfurt am Main (<em>fra1</em>). Die KI-Komponenten
              von heyspeak.io werden ebenfalls über Mistral AI (Frankreich)
              bedient. Es findet kein Drittlandtransfer statt, der nicht
              bereits in dieser Erklärung (Abschnitte 4 und 9) abgedeckt ist.
            </p>
            <p className="mt-2">
              Rechtsgrundlage: Art. 6 Abs. 1 lit. a DSGVO (Einwilligung
              durch aktiven Klick auf den Feedback-Link); soweit Ihr
              Feedback besondere Kategorien personenbezogener Daten enthält,
              zusätzlich Art. 9 Abs. 2 lit. a DSGVO. Die Nutzung des
              Feedback-Kanals ist vollständig freiwillig — wenn Sie nicht
              klicken, werden keine Daten übermittelt.
            </p>
            <p className="mt-2 text-sm">
              Datenschutzhinweise und Impressum von heyspeak.io:{" "}
              <a
                href="https://heyspeak.io/datenschutz"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                heyspeak.io/datenschutz
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              15. Ihre Rechte
            </h2>
            <p>
              Sie haben gemäß DSGVO das Recht auf Auskunft (Art. 15),
              Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der
              Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20), Widerspruch
              (Art. 21) sowie auf Widerruf einer erteilten Einwilligung mit
              Wirkung für die Zukunft (Art. 7 Abs. 3). Sie haben außerdem das
              Recht auf Beschwerde bei einer Aufsichtsbehörde (Art. 77), z. B.
              bei der oben genannten Landesbeauftragten für Datenschutz und
              Informationsfreiheit der Freien Hansestadt Bremen. Anfragen
              richten Sie bitte formlos
              per E-Mail an{" "}
              <a
                href={`mailto:${CONTACT.email}`}
                className="text-waldgruen hover:underline"
              >
                {CONTACT.email}
              </a>
              . Bewertungen, Kampagnendaten und freiwillige Themensignale kann
              ich nach Zuordnung der verwendeten E-Mail-Adresse löschen.
              Anfragen zu Daten bei Auftragsverarbeitern (Vercel, Mistral,
              Brevo und Supabase) beantworte ich bei Bedarf mit deren Mitwirkung.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              16. Streitschlichtung
            </h2>
            <p>
              Die Europäische Kommission stellt eine Plattform zur
              Online-Streitbeilegung (OS) bereit:{" "}
              <a
                href="https://ec.europa.eu/consumers/odr"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                https://ec.europa.eu/consumers/odr
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              17. Bewertungen und Feedback
            </h2>
            <p className="mb-3">
              Wenn Sie nach dem Brief-Versand auf einen Stern in der E-Mail
              klicken und eine Bewertung absenden, speichere ich folgende
              Daten bei Supabase (Server in Frankfurt am Main, Region eu-central-1):
            </p>
            <ul className="list-disc pl-6 space-y-1 mb-3">
              <li>Sterne-Bewertung (1 bis 5)</li>
              <li>Optional: Ihr Kommentar (max. 500 Zeichen)</li>
              <li>Optional: Ihr Name oder Pseudonym (max. 80 Zeichen)</li>
              <li>Ihr Häkchen für die öffentliche Anzeige (an oder aus)</li>
              <li>
                Ihre Angabe, ob der Brief tatsächlich verschickt wird (Ja / Nein)
              </li>
              <li>
                Ihre Angabe, ob Sie sich durch den Brief eher in der Lage
                fühlen, sich politisch einzubringen
              </li>
              <li>
                Optional: Ihre Angabe, wie häufig Sie politische Ohnmacht ohne
                konkrete Handlungsmöglichkeit erleben
              </li>
              <li>Optional: Ihre Altersgruppe (z. B. „45 bis 59“)</li>
              <li>
                Optional: ob Sie schon einmal an Politiker:innen geschrieben
                oder sie anders kontaktiert haben
              </li>
              <li>
                Verknüpfung zum erstellten Brief (intern: Politiker-ID, PLZ,
                technische Brief-Metadaten zur Produktverbesserung)
              </li>
              <li>
                Ihre E-Mail-Adresse (kommt aus dem signierten Bewertungs-Link
                in der Brief-Mail)
              </li>
              <li>Pseudonymisierter Hash Ihrer IP-Adresse (Spam-Schutz)</li>
              <li>Zeitstempel</li>
            </ul>
            <p className="mb-3">
              Ihre E-Mail nutze ich <strong>ausschließlich</strong> für
              eventuelle Rückfragen zu Ihrer Bewertung. Sie wird niemals
              öffentlich gezeigt, nicht für Newsletter oder Marketing
              verwendet und nicht an Dritte weitergegeben.
            </p>
            <p className="mb-3">
              Wenn Sie dem Häkchen „öffentlich zeigen“ zustimmen, kann Ihre
              Bewertung später anonymisiert auf brief-nach-berlin.de erscheinen,
              gegebenenfalls mit dem von Ihnen angegebenen Namen oder
              Pseudonym. Sie können das Häkchen vor dem Absenden jederzeit
              entfernen.
            </p>
            <p className="mb-3">
              Gehört Ihre Bewertung zu einer Kampagne, sieht der Creator dieser
              Kampagne nur zusammengefasste Werte (Versandquote,
              Sterne-Durchschnitt, Anteile bei den politischen Fragen und
              häufige Stichworte), und zwar erst ab 10 Rückmeldungen. Kommentare
              sehen Creator nur, wenn Sie der öffentlichen Anzeige zugestimmt
              haben, und ohne Name, PLZ und E-Mail-Adresse.
            </p>
            <p className="mb-3">
              Zusammengefasste Zahlen aus Bewertungen, Rückmeldungen (Abschnitt
              18) und Themensignalen (Abschnitt 19) kann ich
              an Presse und Forschung weitergeben. Diese Zahlen sind anonym,
              enthalten keine E-Mail-Adressen oder Freitexte und lassen keinen
              Rückschluss auf einzelne Personen zu.
            </p>
            <p className="mb-3">
              <strong>Rechtsgrundlage:</strong> Art. 6 Abs. 1 lit. a DSGVO
              (Einwilligung) für die öffentliche Anzeige; Art. 6 Abs. 1 lit. f
              DSGVO (berechtigtes Interesse: Produktverbesserung) für die
              interne Auswertung.
            </p>
            <p className="mb-3">
              <strong>Speicherort:</strong> Supabase Inc. (Auftragsverarbeiter),
              Server-Region Frankfurt (EU). Auftragsverarbeitungsvertrag (DPA):{" "}
              <a
                href="https://supabase.com/legal/dpa"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                supabase.com/legal/dpa
              </a>
              .
            </p>
            <p>
              <strong>Aufbewahrung:</strong> Maximal 24 Monate. Sie können
              Ihre Bewertung jederzeit selbst löschen. Der persönliche Link
              „Meine gespeicherten Daten löschen“ in der Rückfrage-Mail führt
              auf die Seite{" "}
              <Link
                href="/datenloeschen"
                className="text-waldgruen hover:underline"
              >
                Gespeicherte Daten löschen
              </Link>
              . Sie zeigt, was zu Ihrer Adresse gespeichert ist, und löscht es
              mit einem Klick. Ohne diesen Link können Sie die vorbefüllte{" "}
              <a
                href={buildDataDeletionMailto("de")}
                className="text-waldgruen hover:underline"
              >
                Löschmail
              </a>{" "}
              an {CONTACT.email} öffnen und selbst absenden. Geben Sie dafür
              die E-Mail-Adresse an, mit der Sie den Brief versendet haben.
            </p>
          </div>

          <div>
            <h2 id="rueckmeldungen" className="font-semibold text-waldgruen-dark mb-2 scroll-mt-24">
              18. Rückmeldung zur letzten E-Mail
            </h2>
            <p className="mb-3">
              Wenn Sie auf den Ja-, Nein- oder „nicht abgeschickt“-Link in der
              letzten Rückfrage-Mail klicken, speichere ich zunächst Ihre
              E-Mail-Adresse, den Versandjahrgang und Ihre Auswahl. So kann ich
              die Zahl der Rückmeldungen und den Abbruch an dieser Stelle
              nachvollziehen. Wenn Sie auf der Rückmeldeseite weitermachen,
              speichere ich Ihre Antworten zu Versandart, Reaktion,
              Anliegen, Erwartungen und persönlichem Erleben sowie den
              Bearbeitungsstand. Beim vollständigen Absenden kommen Ihr
              optionaler Freitext, Ihre optionale Namensangabe, Ihre optionale
              Gesprächsbereitschaft und Ihre Auswahl zur möglichen
              anonymisierten Veröffentlichung hinzu. Für zusammengefasste,
              anonyme Auswertungen ordne ich Ihren Antworten automatisch die
              politische Ebene Ihrer Briefe (Bund, Land oder Kommune) aus Ihren
              Bewertungen zu (Abschnitt 17). Die E-Mail-Adresse wird
              für die Zuordnung und Löschung benötigt. Ein Hash der IP-Adresse
              dient dem Missbrauchsschutz. Die Rückmeldedaten werden bei
              Supabase gespeichert (Details siehe Abschnitt 17). Ich speichere
              außerdem, dass Sie in die Verarbeitung eingewilligt haben, sowie
              den Zeitpunkt Ihrer Einwilligung.
            </p>
            <p className="mb-3">
              Die erste Auswahl speichere ich auf Grundlage meines berechtigten
              Interesses an der Auswertung der einmaligen Rückfrage
              (Art. 6 Abs. 1 lit. f DSGVO). Bevor Sie weitere Fragen beantworten,
              bitte ich Sie um eine gesonderte ausdrückliche Einwilligung in die
              Verarbeitung Ihrer Antworten. Diese Antworten können politische
              Meinungen erkennen lassen. Soweit sie besondere Kategorien
              personenbezogener Daten offenbaren, verarbeite ich sie auf Grundlage
              Ihrer ausdrücklichen Einwilligung nach Art. 6 Abs. 1 lit. a und
              Art. 9 Abs. 2 lit. a DSGVO. Die optionale Freigabe zur
              Veröffentlichung ist davon getrennt und kann leer bleiben.
              Eine erteilte Einwilligung können Sie jederzeit für die Zukunft
              widerrufen.
            </p>
            <p className="mb-3">
              Ich speichere die Rückmeldung höchstens 24 Monate. Eine tägliche
              automatische Löschung entfernt sie kurz vor Ablauf dieser Frist. Sie können alle zu
              Ihrer E-Mail-Adresse gehörenden
              Rückmeldedaten über den persönlichen Link „Meine gespeicherten
              Daten löschen“ in der E-Mail löschen oder Ihren Widerruf an
              {" "}<a href={"mailto:" + CONTACT.email} className="text-waldgruen hover:underline">{CONTACT.email}</a>
              {" "}richten. Eine Veröffentlichung erfolgt nur, wenn Sie die
              dafür vorgesehene freiwillige Auswahl bestätigen. Ihre Antworten
              werden nicht an den in der Mail verlinkten Sprachnachrichten-Dienst
              weitergegeben, sofern Sie dort nicht selbst Angaben machen.
            </p>
          </div>

          <div>
            <h2 id="freiwillige-themensignale" className="font-semibold text-waldgruen-dark mb-2 scroll-mt-24">
              19. Freiwillige Themensignale
            </h2>
            <p className="mb-3">
              Auf der Successpage können Sie freiwillig zustimmen, ein
              minimiertes Themensignal zur internen Verbesserung und einen
              Kartenpunkt zu speichern. Ihr Brief wird unabhängig von dieser
              Entscheidung erstellt und per E-Mail verschickt. Die Einwilligung
              kann deshalb bereits während der Briefgenerierung erteilt werden.
            </p>
            <p className="mb-3">
              Gespeichert werden die normalisierte E-Mail-Adresse, die
              fünfstellige PLZ, daraus abgeleitet Bundesland und Kartenposition,
              die tatsächlich gewählte Ebene Bund/Land/Kommune, die Empfängerart
              (zum Beispiel Bundestagsabgeordnete, Landesregierung oder Rathaus), ein bis drei erlaubte
              Oberkategorien, ein bis drei kurze Themen-Stichworte aus dem Anliegen, Zeitpunkt,
              optionaler Kampagnen-Slug, der grobe Gerätetyp (Smartphone, Tablet
              oder Computer, ohne Browser-Kennung), bei Kampagnenbriefen zwei
              Ja/Nein-Angaben (Kampagnentext geändert, Satz zur eigenen
              Betroffenheit ergänzt, ohne dessen Inhalt), eine zufällige
              Brief-ID, ein HMAC der normalisierten E-Mail-Adresse und die
              Version der Einwilligung.
              Nicht gespeichert werden Anliegen- oder Brief-Volltext,
              Name, Empfängerperson oder IP-Adresse.
            </p>
            <p className="mb-3">
              Diese Daten sind pseudonymisiert, nicht anonym. Die Brief-ID kann
              intern mit einer später freiwillig abgegebenen Bewertung verknüpft
              werden. Es findet kein Verkauf, keine Werbenutzung und kein
              individuelles politisches Profiling statt. Öffentlich erscheint
              unmittelbar ein Punkt am ungefähren Mittelpunkt der fünfstelligen
              PLZ. Dadurch lässt sich die ungefähre PLZ-Region erkennen. E-Mail,
              Thema, Brief-ID, Zeitpunkt und Briefinhalt werden nicht öffentlich
              ausgegeben. Mehrere Beiträge derselben PLZ werden zusammengezählt.
            </p>
            <p className="mb-3">
              Rechtsgrundlage ist Ihre ausdrückliche Einwilligung nach Art. 6
              Abs. 1 lit. a DSGVO und, soweit besondere Kategorien betroffen
              sind, Art. 9 Abs. 2 lit. a DSGVO. Empfänger sind Supabase für die
              Speicherung und Mistral für die Themenableitung im ohnehin
              erforderlichen Routing- oder Generierungsaufruf.
            </p>
            <p>
              Ein Kartenbeitrag bleibt unabhängig vom Erfolg der Briefgenerierung
              bis zu Ihrem Widerruf, dem Wegfall des Analysezwecks oder dem
              Projektende gespeichert. Über den Link „Meine gespeicherten Daten
              löschen“ in der Rückfrage-Mail gelangen Sie auf die Seite{" "}
              <Link
                href="/datenloeschen"
                className="text-waldgruen hover:underline"
              >
                Gespeicherte Daten löschen
              </Link>
              , die Ihre Daten anzeigt und mit einem Klick löscht. Alternativ
              können Sie eine vorbefüllte{" "}
              <a
                href={buildDataDeletionMailto("de")}
                className="text-waldgruen hover:underline"
              >
                Löschmail
              </a>{" "}
              öffnen; die Löschanfrage wird erst übermittelt, wenn Sie diese
              E-Mail selbst absenden.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              20. KI-generierte Inhalte und Disclaimer
            </h2>
            <p className="mb-3">
              Brief-nach-Berlin nutzt künstliche Intelligenz, um Ihr Anliegen
              schnell und einfach in einen formalen Brief umzuwandeln. KI-Systeme
              können jedoch Fehler machen, und das sollten Sie wissen, bevor Sie
              einen Brief versenden.
            </p>
            <p className="mb-3">
              <strong className="text-waldgruen-dark">
                Ich garantiere nicht
              </strong>{" "}
              die Richtigkeit der Politikerdaten (Name, Titel, Adresse,
              Zuständigkeit). Diese Daten stammen aus öffentlichen Quellen
              (Abgeordnetenwatch, Bundeswahlleiterin) und können veraltet oder
              unvollständig sein. Ich garantiere ebenfalls nicht die
              inhaltliche Korrektheit oder Angemessenheit des generierten
              Brieftexts; KI kann Kontext falsch einschätzen, Nuancen übersehen
              oder Fehlannahmen treffen.
            </p>
            <p className="mb-3">
              <strong className="text-waldgruen-dark">
                Bitte prüfen Sie vor dem Versand:
              </strong>{" "}
              Name, Titel und Adresse des Abgeordneten anhand offizieller
              Quellen, zum Beispiel{" "}
              <a
                href="https://www.bundestag.de/abgeordnete"
                target="_blank"
                rel="noopener noreferrer"
                className="text-waldgruen hover:underline"
              >
                bundestag.de
              </a>
              , der Website Ihres Landtags oder der Website Ihres Rathauses.
              Lesen Sie außerdem den generierten Brieftext sorgfältig durch und
              passen Sie ihn an, wo nötig.
            </p>
            <p>
              Brief-nach-Berlin ist ein Werkzeug zur Beschleunigung, kein Ersatz
              für Ihre eigene Urteilsfähigkeit. Sie schreiben den Brief,
              Brief-nach-Berlin hilft Ihnen nur, ihn schneller zu formulieren. Die Verantwortung
              für den versendeten Inhalt liegt bei Ihnen.
            </p>
          </div>

          <div>
            <h2 className="font-semibold text-waldgruen-dark mb-2">
              21. Kampagnen von Creatorinnen und Creatorn
            </h2>
            <p className="mb-3">
              Wenn Sie eine Kampagne starten, speichere ich die von Ihnen
              eingegebenen öffentlichen Kampagnendaten bei Supabase: Titel,
              Kurzadresse, vorbefülltes Anliegen, optionale Beschreibung,
              Name oder Organisationsname, optionaler externer Link,
              Status der Kampagne und Zeitstempel. Diese Daten sind für die
              öffentliche Kampagnenseite bestimmt, sobald die E-Mail-Adresse
              bestätigt und der Text freigeschaltet wurde.
            </p>
            <p className="mb-3">
              Ihre Creator-E-Mail-Adresse wird gespeichert, um die Kampagne zu
              bestätigen, den Verwaltungslink zuzustellen und Sie bei notwendigen
              Rückfragen zu dieser Kampagne erreichen zu können. Es entstehen
              dadurch keine Nutzerkonten, kein Newsletter und keine
              Marketingliste.
            </p>
            <p className="mb-3">
              An dieselbe Adresse schicke ich Ihnen eine kurze E-Mail, wenn
              Ihre Kampagne eine Meilenstein-Zahl an Briefen erreicht, und
              einmalig nach dem Ende der Kampagne eine Abschluss-Mail mit dem
              Endstand und der Bitte um freiwilliges Feedback. Der Versand
              läuft über Brevo (siehe Abschnitt 11).
            </p>
            <p className="mb-3">
              Öffentliche Kampagnentexte werden vor Veröffentlichung und bei
              späteren Änderungen automatisch moderiert. Dafür werden Anliegen
              und optionale Beschreibung an Mistral AI übermittelt (siehe
              Abschnitt 9). Eine abgelehnte Änderung ersetzt den bisher
              veröffentlichten Text nicht. Erfolgreiche Änderungen werden als
              Revision gespeichert, damit nachvollziehbar bleibt, welche
              Kampagnentexte veröffentlicht wurden.
            </p>
            <p className="mb-3">
              Verwaltungslinks funktionieren ohne Account. Dafür speichere ich
              nur Hashes der E-Mail- und Verwaltungs-Tokens in Supabase; der
              rohe Link wird einmalig per E-Mail verschickt. Nach dem Öffnen
              wird ein kurzlebiges HttpOnly-Cookie für den Pfad{" "}
              <code className="text-sm">/kampagne</code> gesetzt, damit Sie die
              Kampagne bearbeiten, pausieren oder archivieren können.
            </p>
            <p className="mb-3">
              Pausierte oder archivierte Kampagnen verschwinden von der
              öffentlichen Route, ohne die Historie sofort zu löschen. Besucher
              einer Kampagnenseite schreiben weiterhin eigene Briefe im normalen
              Brief-Flow; deren angepasste Anliegen und generierte Briefe werden
              durch den Kampagnenmodus nicht dauerhaft gespeichert.
            </p>
            <p className="mb-3">
              Auf der Verwaltungsseite sehen Creator, wie ihre Kampagne
              ankommt. Aus den freiwilligen Themensignalen (siehe Abschnitt 19)
              erhalten sie nur Summen: Briefe pro Bundesland,
              Briefe pro Tag (nach den ersten vier Wochen pro Woche) und, falls
              es mehrere gibt, die Art der Empfänger. Diese Zahlen
              erscheinen erst ab 10 geteilten Briefen; Bundesländer mit weniger
              als 5 Briefen werden zu „Weitere Bundesländer“ zusammengefasst.
              PLZ, E-Mail-Adresse, Brief-ID, Themen und genaue Zeitpunkte sehen
              Creator nicht.
            </p>
            <p className="mb-3">
              Ab einer bestimmten Größe oder nach dem Ende Ihrer Kampagne bitte
              ich um freiwilliges Feedback. Gespeichert werden die angekreuzten
              Antworten, ob die Zahl der Briefe Ihre Erwartung getroffen hat,
              welche Ergebnisse Sie gehört haben (Medienbericht, Antwort oder
              Entscheidung aus der Politik) mit einem optionalen Freitext, ein
              optionaler Satz an andere Initiativen, angekreuzte Hilfsangebote
              und Ihre Freigaben mit Zeitpunkt, einschließlich der Wahl, ob
              Ihr Satz mit Logo und Namen oder anonym erscheinen darf. Die
              Antworten gehören zur
              Kampagne, werden mit ihr gelöscht und gehen bei einer Übergabe an
              die neue Inhaberin oder den neuen Inhaber mit über. Ich bekomme
              die Antworten zusätzlich per E-Mail über Brevo (siehe Abschnitt
              11), um mich bei Ihnen melden zu können. Ihren Satz zeige ich nur
              nach Ihrer ausdrücklichen Freigabe, entweder mit Logo und Namen
              der Kampagne oder anonym mit einer Beschreibung, die Sie selbst
              wählen (ohne Angabe: „eine Initiative“). Anonymisierte Zahlen
              nutze ich nur mit Ihrer Freigabe.
              Beide Freigaben können Sie jederzeit über die Verwaltungsseite
              oder per E-Mail widerrufen.
            </p>
            <p>
              Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO für Erstellung,
              Bestätigung und Verwaltung der Kampagne; Art. 6 Abs. 1 lit. f
              DSGVO für Moderation, Missbrauchsschutz, Revisionen, sichere
              Verwaltungslinks und das Speichern des freiwilligen Feedbacks, um
              den Dienst zu verbessern; Art. 6 Abs. 1 lit. a DSGVO für die
              Veröffentlichung des Zitats (mit Logo und Namen oder anonym)
              sowie die anonyme Auswertung.
            </p>
          </div>

          <div>
            <h2 id="jugendmodus" className="font-semibold text-waldgruen-dark mb-2 scroll-mt-24">
              22. Jugendmodus für Schülerinnen und Schüler
            </h2>
            <p className="mb-3">
              Über die Seite{" "}
              <Link href="/schule" className="text-waldgruen hover:underline">
                /schule
              </Link>{" "}
              und über Klassenlinks, die Lehrkräfte auf der Seite{" "}
              <Link href="/unterricht" className="text-waldgruen hover:underline">
                /unterricht
              </Link>{" "}
              erzeugen, können auch Schülerinnen und Schüler unter 18 Jahren
              Brief-nach-Berlin nutzen. Sie wählen dort eine Klassenstufe von 7
              bis 13.
            </p>
            <p className="mb-3">
              Verarbeitet werden das Anliegen, die Klassenstufe, die
              Postleitzahl und, außer beim PDF-Weg, die E-Mail-Adresse. Anliegen, Klassenstufe und
              Postleitzahl dienen dem Entwurf des Briefs und der Suche nach der
              zuständigen Person; Anliegen und Klassenstufe gehen dafür an
              Mistral AI (Abschnitt 9). Die E-Mail-Adresse dient dazu, den
              Entwurf einmal zuzustellen (Abschnitt 11). Für Speicherung,
              Löschung und Missbrauchsschutz gelten die Abschnitte 5, 6, 7, 11
              und 12 wie im normalen Ablauf.
            </p>
            <p className="mb-3">
              Beim Erstellen eines Klassenlinks wählt die Lehrkraft zwischen
              PDF-Weg und E-Mail-Weg. Beim PDF-Weg wird keine E-Mail-Adresse
              abgefragt, es geht keine Mail raus, und das Limit pro
              E-Mail-Adresse (Abschnitt 12) entfällt. Das PDF mit Entwurf und
              Anschrift entsteht im Browser auf dem Gerät und wird nicht an
              meinen Server übertragen; Brevo ist dann nicht beteiligt. Der
              Browser lädt dafür nur die Schriftdateien von dieser Website.
            </p>
            <p className="mb-3">
              Im Jugendmodus fehlt Folgendes: Es folgt keine spätere
              Rückfrage-Mail. Die Mail mit dem Entwurf enthält keine
              Spendenbitte, und die Erfolgsseite zeigt keine Spendenbitte. Es
              gibt keine freiwilligen Themensignale für die Karte (Abschnitt
              19), und die Angaben zu Name, Partei und Organisation werden nicht
              abgefragt.
            </p>
            <p className="mb-3">
              Die Mail mit dem Entwurf enthält eine Sterne-Bewertung. Der Link
              dahinter trägt nur die Klassenstufe und eine zufällige Kennung,
              keine E-Mail-Adresse. Auf der Bewertungsseite gibt es nur die
              Sterne, ein paar Antwortfelder zum Anklicken und die Frage, ob der
              Brief abgeschickt wird. Gespeichert werden Sterne, Antworten,
              Klassenstufe, die Altersgruppe „unter 20“ und ein
              nicht zurückrechenbarer Hash der IP-Adresse als Spam-Schutz (Abschnitt 12).
              Nicht gespeichert werden E-Mail-Adresse, Postleitzahl, Name,
              Brieftext und Freitext. Es gibt keine Rückfragen und nichts wird
              öffentlich gezeigt.
            </p>
            <p className="mb-3">
              Ein Klassenlink enthält nur die Klassenstufe, die Postleitzahl der
              Schule, den gewählten Weg und den Zeitpunkt der Erstellung, keine Namen. Er ist
              signiert und 14 Tage gültig. Wird ein gültiger Klassenlink
              benutzt, zählt das Limit gegen Missbrauch (Abschnitt 12) pro
              Klassenlink statt pro IP-Adresse, damit eine Klasse im selben
              Schulnetz gemeinsam schreiben kann. Der Entwurf nennt dann außerdem
              ein Unterrichtsprojekt (siehe die Seite{" "}
              <Link href="/ki-transparenz" className="text-waldgruen hover:underline">
                KI &amp; Transparenz
              </Link>
              ).
            </p>
            <p>
              Für die Statistik erfasst Vercel Web Analytics (Abschnitt 13) ein
              anonymes Ereignis „Brief im Jugendmodus erstellt“. Es enthält nur
              die Klassenstufe und die Angabe, ob ein Klassenlink genutzt wurde,
              und keine E-Mail-Adresse, keine Postleitzahl und keinen Text.
              Zusätzlich werden die in Abschnitt 13 genannten Schritte beim
              Briefschreiben gezählt, ohne Klassenstufe und mit denselben festen
              Angaben. Der
              Klassenlink in der Adresszeile wird vor der Reichweitenmessung
              entfernt.
            </p>
          </div>

          <p className="text-sm text-warmgrau/50">Stand: 2. Januar 2027</p>
        </div>
      </div>
    </div>
  );
}
