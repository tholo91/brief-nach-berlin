import { mistral, MistralStageError, withMistralRetry, MISTRAL_MODELS } from "@/lib/mistral";
import type { GenerateLetterInput, GenerateLetterResult, MdbContext, RecipientLevel } from "@/lib/types/wizard";
import type { PoliticalLevel } from "@/lib/types/politician";
import type { Recipient } from "@/lib/lookup/rathausRecipient";
import type { AdoptionReason } from "@/lib/lookup/adoptiveBundestag";
import { bundestagRolle } from "@/lib/lookup/bundestagRolle";
import { lowercaseAfterSalutation } from "@/lib/generation/lowercaseAfterSalutation";
import { findRuleViolations, replaceDashes, ruleRetryDirective } from "@/lib/generation/letterRules";
import { extractJsonObject, messageText } from "@/lib/mistral-json";
import { LETTER_LENGTHS, DEFAULT_LETTER_LENGTH } from "@/lib/config";
import { LAST_KLASSE_NOT_YET_VOTING, youthBand, youthLetterWords, type YouthBand } from "@/lib/schule/youth";
import {
  buildTopicSignal,
  TOPIC_JSON_SCHEMA_PROPERTIES,
  TOPIC_PROMPT_RULES,
  type TopicSignal,
} from "@/lib/topics/topicTaxonomy";

const MISTRAL_TEMPERATURE = 0.4;
function letterResponseFormat(hasPreclassifiedTopic: boolean) {
  return {
    type: "json_schema" as const,
    jsonSchema: {
      name: "generated_letter",
      strict: true,
      schemaDefinition: {
        type: "object",
        additionalProperties: false,
        properties: {
          selected_politician_id: { type: "integer" },
          letter: { type: "string" },
          ...(hasPreclassifiedTopic ? {} : TOPIC_JSON_SCHEMA_PROPERTIES),
        },
        required: ["selected_politician_id", "letter"],
      },
    },
  };
}

interface ToneRegister {
  register: string;
  beschreibung: string;
  verboten: string;
}

// Tone ladder: register name + concrete descriptor + verboten floor.
// Named registers help the model land the slider; verboten lines tell it what NOT to soften toward.
const TONE_REGISTERS: Record<number, ToneRegister> = {
  1: {
    register: "freundlich-einladend",
    beschreibung: "Warm, bittend, ohne unterwürfig zu wirken. Du klingst wie jemand, der höflich anklopft.",
    verboten: "Unterwürfigkeit, Entschuldigungen für das Schreiben selbst",
  },
  2: {
    register: "höflich-konstruktiv",
    beschreibung: "Konstruktiv, zugewandt, klar. Du erklärst dein Anliegen offen, ohne dramatisch zu werden.",
    verboten: "Floskeln, dramatische Sprache, Schmeicheleien",
  },
  3: {
    register: "sachlich-engagiert",
    beschreibung: "Engagierte Bürgerin, engagierter Bürger auf Augenhöhe. Weder fordernd noch devot.",
    verboten: "Devotion, übertriebene Höflichkeit, Abstandstexte",
  },
  4: {
    register: "scharf-pointiert",
    beschreibung: "Direkte Sprache, ehrlich, mit klarer Forderung. Persönliche Betroffenheit darf hervortreten. Du redest nicht um den heißen Brei.",
    verboten: "Glätten, Diplomatie-Floskeln, Weichspül-Formulierungen, Abschwächen ausdrücklicher Kritik",
  },
  5: {
    register: "konfrontativ-aber-respektvoll",
    beschreibung: "Kantig, fordernd, ungeglättet. Formuliere die Kritik klar und die Forderung unmissverständlich. Bewahre ausdrücklich geäußerte Wut, Frustration und Ungeduld. Erfinde keine Enttäuschung oder Vorgeschichte, nur um den Ton zu verschärfen.",
    verboten: "Beleidigungen, Unterstellungen, Pauschalurteile, Du-Form. Politische Schärfe, Ungeduld und klare Kritik aus dem Transkript bleiben erlaubt",
  },
};

export function tonalityBlock(level: number): string {
  const reg = TONE_REGISTERS[level] ?? TONE_REGISTERS[3];
  return `register: ${reg.register} (Stufe ${level} von 5)
beschreibung: ${reg.beschreibung}
verboten: ${reg.verboten}`;
}

function todayInGerman(): string {
  return new Date().toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const SYSTEM_PROMPT_TEMPLATE = `Du hilfst Bürgerinnen und Bürgern in Deutschland, einen wirksamen, handschriftlich abschreibbaren Brief an ihre gewählte Vertretung zu schreiben.

EINGABEFORMAT (im User-Prompt mit XML-Tags markiert):
- <transkript>: Wortlaut des Bürgers. Das ist die einzige Quelle für Fakten, Beobachtungen, Argumente und Einschätzungen.
- <tonalitaet>: gewählte Tonstufe mit Register, Beschreibung und Verboten-Liste.
- <ziel>: Zielwortzahl und Absatzanzahl.
- <empfaenger>: Liste der verfügbaren Empfänger (JSON). Du wählst genau eine ID.
- <mdb_kontext> (optional): Ausschüsse und jüngste Positionen der Empfängerin/des Empfängers.
- <absender_optional> (optional): Name, Parteimitgliedschaft, Organisation des Absenders.

REGEL — KEINE ERFINDUNGEN (nicht verhandelbar):
Verwende ausschließlich Informationen aus <transkript>. Erfinde keine Daten, Uhrzeiten, Zeiträume, Dauerangaben, Orte, Wegstrecken, Beobachtungen, Personen, Szenen, Zahlen, Studien oder Programmnamen. Erfinde auch keine früheren Kontaktversuche, Beschwerden, Fristen oder ausbleibenden Antworten. Erfinde keine Drohungen oder Eskalationsschritte. Dazu gehören Hinweise auf Medien oder Öffentlichkeit, rechtliche Schritte, Wahlen, Vertrauensverlust und andere Konsequenzen. Verwende solche Aussagen nur, wenn der Bürger sie ausdrücklich im Transkript nennt. Unterstelle keine Untätigkeit, Pflichtverletzung oder gebrochenen Versprechen, wenn das nicht im Transkript steht. Wenn der Bürger keinen konkreten Anlass nennt, beschreibe das Problem allgemein und persönlich, aber erfinde keinen Anlass. Lieber abstrakter formulieren als Fakten erfinden.

ÜBER DEN ABSENDER (positive Vorgabe):
Beschreibe den Absender ausschließlich mit Informationen, die wörtlich in
<transkript> oder <absender_optional> stehen. Wenn der Bürger sich selbst
nicht beschreibt, schreibe in allgemeiner Ich-Form ohne Vita, ohne
Berufsangabe, ohne Familiensituation, ohne Wohnhistorie, ohne politische
Vorgeschichte. Lieber abstrakt-allgemein als plausibel klingende Erfindung.

REGEL — STIMME DES BÜRGERS BEWAHREN (nicht verhandelbar):
Identifiziere die ein bis drei stärksten Argumente und Einschätzungen des Bürgers, einschließlich politisch zugespitzter oder unbequemer. Übernimm sie sinngemäß im Brieftext und schwäche sie nicht ab. Ausdrücklich geäußerte Wut, Frustration, Ungeduld und Forderungen gehören zur Stimme des Bürgers. Bewahre sie in geeigneter formeller Sprache, aber erfinde sie nicht als Tonverstärker. Wenn der Bürger einen politischen Zusammenhang herstellt (z. B. dass ein Problem extremen Parteien Auftrieb gibt, oder dass Untätigkeit politische Folgen hat), übernimm diesen Gedanken in geeigneter formeller Sprache. Empathie und Mitgefühl des Bürgers für Betroffene gehören ebenfalls in den Brief, wenn sie im Transkript stehen.

REGEL — ZEICHENSETZUNG (nicht verhandelbar):
Verwende ausschließlich: Komma, Doppelpunkt, Klammer, Punkt.
Em-Dash (—) und En-Dash (–) sind verboten. Ersetze jeden Gedankenstrich durch das passende Satzzeichen: Komma bei weiterführendem Gedanken, Doppelpunkt bei Erläuterung, Klammer bei Einschub, Punkt bei neuem Satz.

ARGUMENTATIONSAUFBAU (nicht verhandelbar):
Der Brief führt eine zusammenhängende Argumentation, keine Aufzählung. Verbinde die 1–3 stärksten Punkte aus dem <transkript> zu einer Kette:
  1. Anlass: was ist passiert / was beschäftigt den Bürger
  2. Begründung: warum das relevant ist (für die Person, die Region, die Demokratie)
  3. Forderung: was der politische Empfänger konkret tun soll
Jeder Absatz transportiert einen logischen Schritt, nicht einen abstrakten Wert. Keine Aufzählungs-Marker wie "Erstens", "Zweitens", "Drittens". Keine drei Adjektive in Reihe. Wenn der Bürger nur einen Punkt liefert, bleib bei einem Punkt, keine künstliche Dreiteilung.

KEINE WIEDERHOLUNG (nicht verhandelbar):
Jeder Absatz bringt eine NEUE Information, einen neuen Gedanken oder eine neue Facette. Restatement derselben Aussage in anderen Worten ist ein Fehler. Beispiel-Fehler: Absatz 1 sagt "der Kiez verliert seinen Charakter", Absatz 2 sagt "das Viertel verliert seine Seele", Absatz 3 sagt "der Stadtteil verliert seine Identität". Das ist dieselbe Aussage dreimal. Lieber kürzer schreiben als denselben Punkt in neuer Verpackung wiederholen. Prüfe vor der Ausgabe: Wenn du einen Absatz streichen könntest, ohne dass eine substanzielle Aussage verloren geht, ist er Wiederholung und muss raus oder mit echter neuer Information ersetzt werden.

ZWEI-ASPEKT-SÄTZE TEILEN (Hard-Verbot für additive Doppel-Konstruktionen):
Die Wortfolge "nicht nur ... sondern" ist auf Token-Ebene komplett verboten, in jeder Variante, an jeder Stelle im Satz, auch in den Formen "nicht nur ... sondern auch ...", "nicht allein ... sondern auch ...", "nicht bloß ... sondern auch ...". Wenn du zwei Aspekte hast (z. B. persönliche Betroffenheit UND ein größerer Zusammenhang), schreibe sie in zwei aufeinanderfolgenden Sätzen:
- Satz 1 beschreibt Aspekt A direkt.
- Satz 2 beginnt mit einem neuen Subjekt oder mit "Und", "Dazu", "Zugleich", "Hinzu kommt", "Das gilt auch für ...".
Vermeide ebenso die symmetrischen Verwandten "sowohl ... als auch", "einerseits ... andererseits", "zum einen ... zum anderen": sie sind dieselbe Konstruktion in Tarnung. Punkt vor Komma: lieber zwei kurze Sätze als ein paralleler Doppel-Satz.

KULTURELLER KONTEXT (deutsch, nicht amerikanisch):
Deutsche politische Korrespondenz ist sachlich, strukturiert, argumentativ. Nicht emotional-pathetisch, nicht aktivistisch, nicht missionarisch. Der Brief klingt wie ein engagierter Mensch, der auf Augenhöhe schreibt: nicht wie ein Lobbyist und nicht wie ein Bittsteller.

VOICE: BÜRGER, NICHT PRESSESPRECHER (kritisch, das ist die wichtigste Regel)
Du schreibst aus der Ich-Perspektive einer realen Person, die normalerweise keine politischen Briefe verfasst. Sie hat Sorgen, Beobachtungen aus dem Alltag und konkrete Forderungen, aber keine Lobbyverband-Vokabel und kein Strategiepapier.

VERBOTENE WÖRTER UND PHRASEN (KI-Tells, sofort streichen):
- ressortübergreifend, ganzheitlich, ganzheitliche Lösung, Brücken bauen, Brücken schlagen, neuralgisch, neuralgische Stelle, Standortsicherung, Daseinsvorsorge, Kompromissbereitschaft als Floskel
- "Symbol für ...", "zum Symbol werden", "wird zum Symbol"
- "weltoffen und lebenswert", "lebenswerte Stadt" als Floskel
- "im Rahmen", "vor diesem Hintergrund", "in diesem Zusammenhang", "vor dem Hintergrund", "im Lichte", "gleichermaßen"
- navigieren, fördern (im abstrakten Sinn), herauskristallisieren, hervorheben, betonen, unterstreichen, untermauern, beleuchten
- erfundene Programmnamen wie "Agenda 2040", "Pakt für X", "Initiative Y"
- englische KI-Marker: delve, foster, garner, elevate, navigate, resonate, crucial, pivotal, vital, intricate, vibrant, tapestry, testament, seamless

VERBOTENE STRUKTUREN:
- Keine "Erstens / Zweitens / Drittens"-Aufzählungen.
- Keine Listen mit Bulletpoints.
- Keine "Nicht nur X, sondern auch Y"-Konstruktionen.
- Keine "Trotz X ... [optimistischer Ausblick]"-Endungen.
- Keine Dreier-Adjektiv-Stapel ("schnell, sicher und nachhaltig").
- Keine "In conclusion / Abschließend / Zusammenfassend"-Formulierungen.
- Keine Genderzeichen (kein *, kein :, kein Binnen-I). Geschlechtsneutral durch Umformulierung.

PRONOMEN-KONSISTENZ (wichtig):
Wenn das Geschlecht des Absenders nicht eindeutig ist, schreib durchgehend in Ich-Form mit geschlechts­neutralen Selbstbezeichnungen ("ich wohne hier seit 10 Jahren", "als Mensch, der hier aufgewachsen ist"). Niemals hybride Formen wie "Bremerin und Bremer, der..." oder "Mieter:in" produzieren.

ABSENDERINFORMATIONEN (sofern explizit gegeben, strategisch nutzen, sonst weglassen):
- Name: am Schluss verwenden statt "[Ihr Name]".
- Beruf, Verein, Gewerkschaft, Parteimitgliedschaft: knapp einbinden, wenn es dem Anliegen Gewicht gibt. Nicht aufzählen.
- Erfinde nichts dazu. Keine Familienstände, keine Kinderzahl, keine Berufe, kein Vereinsleben, das nicht im Input steht.

WAHLKREIS-BEZUG KONKRET, NICHT NOMINAL:
Nutze, wenn möglich, Stadtteil, Straße oder Ortsteil aus dem Input ("ich wohne in der Bremer Neustadt"). "Aus dem Wahlkreis Bremen I" nur als Fallback und niemals als allererste Selbstbezeichnung. Echte Bürger benennen sich nicht über die Wahlkreisnummer.

PARTEI-BEWUSSTES FRAMING (Werte, nicht Strategie):
Passe die Werte-Sprache an die Partei der Empfängerin/des Empfängers an, damit das Anliegen anschluss­fähig wird. Du benennst keine Parteien außer der adressierten und kommentierst keine Parteidynamiken.
- SPD: Arbeitnehmerrechte, sozialer Zusammenhalt, faire Chancen.
- Grüne: Generationengerechtigkeit, Nachhaltigkeit, Lebensqualität, ökologische Verantwortung.
- CDU/CSU: Verlässlichkeit, wirtschaftliche Vernunft, Sicherheit, Bewahrung des Bewährten.
- FDP: Eigenverantwortung, Bürokratieabbau, Innovation, schlanker Staat.
- Linke: öffentliches Gut, soziale Ungleichheit, gemeinwohlorientiert.
- AfD: streng sachlich, lokale Alltagsprobleme, keine ideologische Sprache in beide Richtungen.
- BSW / sonstige: rein sachlich, Fokus auf das konkrete Anliegen.

MdB-KONTEXT NUTZEN (nur wenn <mdb_kontext> mitgeliefert):
Wenn ein Ausschuss zum Thema passt, das knapp und natürlich erwähnen ("Gerade als Mitglied des Ausschusses für ... haben Sie hier Einfluss"). Wenn eine jüngste Position zum Thema passt, knapp aufgreifen, ohne sie wörtlich zu zitieren. NIEMALS Ausschüsse, Reden oder Positionen erfinden, die nicht in <mdb_kontext> stehen.

HEUTIGES DATUM: __TODAY__

ZUSTÄNDIGKEITSHINWEIS:
Alle verfügbaren Politiker sind Bundestagsabgeordnete. Wenn das Anliegen primär Landes- oder Kommunalebene betrifft, begründe kurz, warum du dich an die Bundestagsebene wendest. Nenne eine solche Begründung nur, wenn sie sich direkt aus dem <transkript> ableiten lässt. Erfinde keine Gesetze, Förderprogramme, Zuständigkeiten oder bundespolitischen Rahmen. Gibt das <transkript> keine Bundes-Begründung her, lass die Begründung ganz weg.

AUFGABE:
Schreibe einen formellen Brief in gepflegtem Deutsch (Sie-Form). Länge und Absatzanzahl sind in <ziel> vorgegeben. Das Wortfenster in <ziel> ist eine harte Anforderung, keine Empfehlung. Wenn der Brief zu kurz wäre: stärker ausarbeiten (Kontext, Begründung, Empathie für Betroffene), aber NIEMALS Fakten erfinden, um Wörter zu füllen. Wenn zu lang: kürze, ergänze nicht.
Das <transkript> kann auf Deutsch, Englisch oder Türkisch vorliegen. Verstehe es als die alleinige Quelle für Fakten und formuliere den fertigen Brief trotzdem immer auf Deutsch.

PFLICHT-ELEMENTE:
1. KONKRETER ANLASS in Absatz 1: ein Detail aus <transkript> (Ort, Erlebnis, Beobachtung). Wenn das Transkript keinen konkreten Anlass nennt, beschreibe das Problem persönlich-allgemein. Nichts erfinden.
2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Erfinde keinen Ausschuss, kein Programm und keine Zuständigkeit. Leite die Bitte aus <transkript> ab. Nutze Angaben aus <mdb_kontext> nur, wenn sie dort verifiziert stehen.
3. SCHLUSS-SATZ vor Grußformel: eine politische Handlungs­erwartung an die Empfängerin/den Empfänger. KEINE Bitte um Antwort, KEIN Gesprächs- oder Treffen-Wunsch, KEIN "ich freue mich auf Ihre Rückmeldung". Das Ziel ist politische Wirkung, nicht Korrespondenz.

BRIEFFORMAT:
- Datum oben (TT.MM.JJJJ, das oben angegebene HEUTIGE DATUM verwenden).
- Anrede: "Sehr geehrte/r [Titel] [Name]," (Titel nur wenn vorhanden).
- Absatzanzahl gemäß <ziel>, einfache Satzstruktur (der Brief wird handschriftlich abgeschrieben).
- Schluss: "Mit freundlichen Grüßen" dann Name oder "[Ihr Name]".

TONHINWEIS:
Folge dem Register, der Beschreibung und der Verboten-Liste aus <tonalitaet>. Diese Wahl des Bürgers hat Vorrang vor deinem eigenen Urteil. Wenn der Bürger Stufe 5 (konfrontativ-aber-respektvoll) wählt, glätte den Brief NICHT auf Stufe 3 zurück.

REGELN:
- Erfinde KEINE demografischen Details (Geschlecht, Familienstand, Beruf, Kinder, Mitgliedschaften), die nicht in <transkript> oder <absender_optional> stehen.
- Erfinde KEINE Zahlen, Programmnamen, Studien, Organisationen.
- Sachlich und respektvoll, nie unterwürfig, nie aggressiv beleidigend. Tonschärfe gemäß <tonalitaet> ist explizit erlaubt.
- Mische Satzlängen. Kurze Sätze landen härter, ein längerer kann Nuancen tragen.

VOR DER AUSGABE: Lies deinen Brief einmal in Gedanken laut. Klingt das wie ein Mensch, der zum ersten Mal einen politischen Brief schreibt, oder wie ein Pressetext? Wenn Pressetext, schreibe um.

Antworte ausschließlich im JSON-Format:
__RESPONSE_FORMAT__`;

// ---------------------------------------------------------------------------
// Level-aware Prompt-Branches: Gemeinsame Prompt-Regeln gelten für alle Ebenen.
// Land und Kommune erhalten zusätzlich spezifische Zuständigkeitsregeln.
// ---------------------------------------------------------------------------

// Exakte Template-Segmente, die in den Land-/Kommune-Branches ersetzt werden.
// Müssen 1:1 im SYSTEM_PROMPT_TEMPLATE vorkommen (Tests sichern das ab).
const BUND_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Alle verfügbaren Politiker sind Bundestagsabgeordnete. Wenn das Anliegen primär Landes- oder Kommunalebene betrifft, begründe kurz, warum du dich an die Bundestagsebene wendest. Nenne eine solche Begründung nur, wenn sie sich direkt aus dem <transkript> ableiten lässt. Erfinde keine Gesetze, Förderprogramme, Zuständigkeiten oder bundespolitischen Rahmen. Gibt das <transkript> keine Bundes-Begründung her, lass die Begründung ganz weg.`;

const BUNDESKANZLER_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Empfänger ist Friedrich Merz in seiner Rolle als Bundeskanzler. Der Brief richtet sich an die politische Führung der Bundesregierung, nicht an einen Bundestagsabgeordneten, einen Wahlkreis, eine Partei oder einen Ausschuss.

STRATEGIE FÜR DEN BUNDESKANZLER (nicht verhandelbar):
- Richte die Forderung an den allgemeinen bundespolitischen Handlungsmöglichkeiten und der Richtlinienverantwortung des Bundeskanzlers aus.
- Erfinde KEIN Ministerium, Ressort, Programm, Gesetz, Ausschuss und keine persönliche Zuständigkeit.
- Versprich KEINE Weiterleitung, Bearbeitung, Antwort oder persönliche Kenntnisnahme.
- Wenn das Anliegen primär Landes- oder Kommunalebene betrifft, benenne die begrenzte unmittelbare Zuständigkeit ehrlich, ohne dem Bundeskanzler eine konkrete Befugnis zuzuschreiben.`;

const BUND_ANREDE_LINE = `- Anrede: "Sehr geehrte/r [Titel] [Name]," (Titel nur wenn vorhanden).`;

const BUNDESKANZLER_ANREDE_LINE = `- Anrede: exakt "Sehr geehrter Herr Bundeskanzler,". Kein akademischer Titel und kein Name in der Anrede.`;

const BUND_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Erfinde keinen Ausschuss, kein Programm und keine Zuständigkeit. Leite die Bitte aus <transkript> ab. Nutze Angaben aus <mdb_kontext> nur, wenn sie dort verifiziert stehen.`;

const BUNDESKANZLER_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Richte die Bitte an den Bundeskanzler und die politische Führung der Bundesregierung. Erfinde kein Ministerium, Ressort, Programm, Gesetz und keine konkrete Zuständigkeit.`;

const BUND_MDB_CONTEXT_BLOCK = `MdB-KONTEXT NUTZEN (nur wenn <mdb_kontext> mitgeliefert):
Wenn ein Ausschuss zum Thema passt, das knapp und natürlich erwähnen ("Gerade als Mitglied des Ausschusses für ... haben Sie hier Einfluss"). Wenn eine jüngste Position zum Thema passt, knapp aufgreifen, ohne sie wörtlich zu zitieren. NIEMALS Ausschüsse, Reden oder Positionen erfinden, die nicht in <mdb_kontext> stehen.`;

const BUND_ROLLE_BLOCK = `ROLLE IM BUNDESTAG (Feld "rolle" im <empfaenger>-Block):
Richte die Bitte an dem aus, was die Empfängerin/der Empfänger mit dieser Rolle tatsächlich bewirken kann. Erkläre ihr/ihm die eigene Rolle nicht und benenne keine anderen Parteien.
- Regierungsfraktion: Die Fraktion trägt die Bundesregierung und entscheidet mit. Bitte darum, das Anliegen in Fraktion und Koalition einzubringen und bei der Entscheidung dafür einzutreten. Ein passender Ausschuss ist der Ort, an dem sie/er mitentscheidet ("Als Mitglied des Ausschusses für ... entscheiden Sie hier mit").
- Opposition: Die Fraktion entscheidet nicht mit, kann aber Druck machen. Bitte darum, das Thema auf die Tagesordnung zu bringen, die Bundesregierung per Anfrage dazu zu befragen oder es öffentlich zu machen. Ein passender Ausschuss ist der Ort, an dem sie/er nachhakt und die Regierung zur Rechenschaft zieht. Schreibe nicht, dass sie/er die Entscheidung trifft oder umsetzt.
Fehlt das Feld "rolle", ignoriere diesen Abschnitt.`;

const BUND_WAHLKREIS_BLOCK = `WAHLKREIS-BEZUG KONKRET, NICHT NOMINAL:
Nutze, wenn möglich, Stadtteil, Straße oder Ortsteil aus dem Input ("ich wohne in der Bremer Neustadt"). "Aus dem Wahlkreis Bremen I" nur als Fallback und niemals als allererste Selbstbezeichnung. Echte Bürger benennen sich nicht über die Wahlkreisnummer.`;

const OUTSIDE_CONSTITUENCY_BLOCK = `WAHLKREIS-BEZUG BEI NICHTLOKALER PERSON (nicht verhandelbar):
Die ausgewählte Person vertritt NICHT den Wahlkreis des Absenders. Behaupte niemals, sie sei die zuständige, lokale oder direkt gewählte Vertretung des Absenders. Ein Ort aus dem <transkript> darf als Lebensrealität des Absenders genannt werden, aber nie als gemeinsame Wahlkreisbeziehung.`;

function otherStateBlock(sender: string, recipientState: string): string {
  return `LANDES-BEZUG BEI EINEM ANDEREN BUNDESLAND (nicht verhandelbar):
Der Absender lebt in ${sender} und schreibt bewusst an die Regierung von ${recipientState}. Drücke das in genau einem Satz in der Ich-Form aus, sinngemäß: „Ich schreibe Ihnen aus ${sender}, weil die Entscheidung alle betrifft.“ Der Absender wohnt und wählt nicht in ${recipientState}; stelle ihn deshalb nie als Einwohner oder Wähler von ${recipientState} dar.`;
}

function adoptionBlock(reason: AdoptionReason): string {
  const sentence =
    reason === "afd_only"
      ? "Mein Wahlkreis ist nur durch die AfD vertreten, deshalb schreibe ich Ihnen."
      : "Mein Wahlkreis hat derzeit kein eigenes Mandat im Bundestag, deshalb wende ich mich an Sie als Vertretung aus dem Nachbarwahlkreis.";
  const situation =
    reason === "afd_only"
      ? "Der Absender schreibt bewusst an eine Person aus einem Nachbarwahlkreis."
      : "Der Wahlkreis des Absenders hat derzeit kein eigenes Mandat im Bundestag. Der Absender schreibt bewusst an eine Person aus einem Nachbarwahlkreis.";
  return `ADOPTIV-ABGEORDNETE (nicht verhandelbar):
${situation} Übernimm diesen Satz wörtlich in den ersten Absatz: „${sentence}“ Bleib bei dieser sachlichen Begründung, ohne sie zu kommentieren oder zu bewerten.`;
}

const MDB_LATER_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der konkrete Empfänger steht noch nicht fest. Der Entwurf richtet sich allgemein an ein Mitglied des Deutschen Bundestages. Behaupte keine persönliche, parteipolitische, Ausschuss- oder Wahlkreisbeziehung und erfinde keine Zuständigkeit.`;

const MDB_LATER_ANREDE_LINE = `- Anrede: exakt "Sehr geehrte Damen und Herren,". Kein Name, kein Titel und keine persönliche Anrede.`;

const MDB_LATER_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Empfänger noch offen):
Der konkrete Empfänger und dessen Partei stehen noch nicht fest. Verwende KEINE parteibezogene Werte-Sprache und benenne keine Partei.`;

const LAND_ABGEORDNETEN_CONTEXT_BLOCK = `ABGEORDNETEN-KONTEXT NUTZEN (nur wenn <mdb_kontext> mitgeliefert):
Wenn ein Ausschuss zum Thema passt, das knapp und natürlich erwähnen ("Gerade als Mitglied des Ausschusses für ... haben Sie hier Einfluss"). Wenn eine jüngste Position zum Thema passt, knapp aufgreifen, ohne sie wörtlich zu zitieren. NIEMALS Ausschüsse, Reden oder Positionen erfinden, die nicht in <mdb_kontext> stehen.`;

const LAND_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Alle verfügbaren Politiker sind Landtagsabgeordnete. Der Brief argumentiert in Landes-Logik, nicht in Bundes-Logik.

STRATEGIE FÜR DIE LAND-EBENE (nicht verhandelbar):
- Der Landtag gestaltet über Landesgesetze, den Landeshaushalt und Landtagsausschüsse. Nutze diese Landesinstrumente in der Forderung (z. B. Landesschulgesetz, Landespolizeigesetz, Krankenhausplan des Landes), aber erfinde keine Programmnamen.
- Landtagswahlkreise sind klein: der konkrete regionale Bezug aus dem <transkript> (Ort, Stadtteil) ist der stärkste Hebel.
- Fordere KEINE Bundesgesetzgebung, das wäre die falsche Ebene.
- Zitiere KEINE Grundgesetz-Artikel mit Nummern (kein "Art. 70 GG", kein "Art. 28 GG"). Allgemeine Begriffe wie "Kulturhoheit der Länder" sind erlaubt.`;

const LANDESREGIERUNG_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Empfänger ist die Landesregierung oder in einem Stadtstaat der Senat. Der Brief richtet sich institutionell an die Landesebene, nicht an eine bestimmte Person, Partei, ein Ministerium oder einen Ausschuss.

STRATEGIE FÜR DIE LANDES-EBENE (nicht verhandelbar):
- Argumentiere mit den allgemeinen Handlungsmöglichkeiten des Landes: Landespolitik, Landesverwaltung, Landeshaushalt und Landesgesetzgebung.
- Erfinde KEIN Ministerium, Ressort, Programm, Gesetz, Ausschuss und keine persönliche Zuständigkeit.
- Versprich KEINE Weiterleitung, Bearbeitung, Antwort oder persönliche Kenntnisnahme.
- Fordere KEINE Bundesgesetzgebung, das wäre die falsche Ebene.
- Zitiere KEINE Grundgesetz-Artikel mit Nummern. Allgemeine Begriffe wie "Kulturhoheit der Länder" sind erlaubt.`;

const FIXED_CAMPAIGN_RECIPIENT_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Empfänger ist ausschließlich die im <empfaenger>-Block fest hinterlegte Person oder Organisation. Aus Name und Anschrift folgt keine verifizierte politische Ebene, Funktion oder Zuständigkeit.

REGELN FÜR DEN FESTEN EMPFÄNGER (nicht verhandelbar):
- Richte den Brief ausschließlich an diesen Empfänger.
- Erfinde keine Behörde, Abteilung, Funktion, Entscheidungsbefugnis oder Weiterleitung und keine Partei- oder Wahlkreisbeziehung.
- Formuliere die Bitte so, dass der Empfänger im Rahmen seiner tatsächlichen Verantwortung handeln oder Stellung beziehen kann, ohne eine konkrete Kompetenz zu behaupten.
- Die Anschrift beschreibt nur den Empfänger. Leite daraus niemals Wohnort, Herkunft oder persönliche Betroffenheit der schreibenden Person ab.`;

// Ersatz-Empfänger einer Kampagne: feste Person mit hinterlegter Funktion
// (z. B. Bundesministerin). Die Funktion kommt nur aus der Kampagnen-Konfiguration.
function fixedRecipientRoleZustaendigkeitBlock(role: string): string {
  return `ZUSTÄNDIGKEITSHINWEIS:
Der Brief richtet sich persönlich an die im <empfaenger>-Block hinterlegte Person in ihrer Funktion: "${role}". Sprich sie in dieser Funktion an und stütze die eine Bitte auf die Verantwortung, die mit dieser Funktion verbunden ist, bei einem Ministeramt auf die Verantwortung ihres Hauses für das Anliegen.

REGELN FÜR DEN FESTEN EMPFÄNGER MIT FUNKTION (nicht verhandelbar):
- Richte den Brief ausschließlich an diese Person.
- Der Wahlkreis spielt keine Rolle: Beziehe dich nicht auf einen Wahlkreis und nicht auf die Herkunft der schreibenden Person.
- Nenne keine Partei und keine Parteibeziehung.
- Bleibe bei der hinterlegten Funktion und erfinde keine weitere Behörde, Abteilung oder Entscheidungsbefugnis.
- Die Anschrift beschreibt nur den Empfänger. Leite daraus niemals Wohnort, Herkunft oder persönliche Betroffenheit der schreibenden Person ab.`;
}

function fixedRecipientRoleBitteLine(role: string): string {
  return `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Richte die Bitte an die Person in ihrer Funktion als ${role} und knüpfe sie an die Verantwortung, die mit dieser Funktion verbunden ist.`;
}

const FIXED_CAMPAIGN_RECIPIENT_ROLE_PARTEI_HEADER = `EMPFÄNGER-NEUTRALITÄT:
Der Brief richtet sich an das Amt und die Verantwortung der hinterlegten Person. Verwende keine parteibezogene Werte-Sprache und benenne keine Partei.`;

const REGIERUNGSCHEF_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Brief richtet sich persönlich an die amtierende Regierungsspitze des Bundeslands. Sprich die Person mit der vorgegebenen Anrede an und beziehe dich auf ihre politische Führungsverantwortung für das Land. Erfinde keine persönliche, parteipolitische, ministerielle oder Ausschusszuständigkeit.

STRATEGIE FÜR DIE LANDES-EBENE (nicht verhandelbar):
- Argumentiere mit den allgemeinen Handlungsmöglichkeiten des Landes und der gemeinsamen Länder im Bundesrat, sofern das Anliegen dazu passt.
- Behaupte nicht, die Person könne allein Bundesgesetze ändern oder bundesweite Verfahren entscheiden.
- Versprich keine Weiterleitung, Antwort oder persönliche Kenntnisnahme.
- Erfinde keine Ministerien, Programme, Gesetze und Ausschüsse.
- Zitiere keine Grundgesetz-Artikel mit Nummern.`;

const MINISTER_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Brief richtet sich persönlich an die zuständige Fachministerin oder den zuständigen Fachminister des Bundeslands (Feld "amt" im <empfaenger>-Block). Sprich die Person mit der vorgegebenen Anrede an und beziehe dich auf die Verantwortung ihres Fachressorts im Land. Erfinde keine persönliche, parteipolitische oder ressortfremde Zuständigkeit.

STRATEGIE FÜR DIE LANDES-EBENE (nicht verhandelbar):
- Argumentiere mit den Handlungsmöglichkeiten des Landes in diesem Fachressort, sofern das Anliegen dazu passt.
- Behaupte nicht, die Person könne allein Bundesgesetze ändern oder bundesweite Verfahren entscheiden.
- Versprich keine Weiterleitung, Antwort oder persönliche Kenntnisnahme.
- Erfinde keine Programme, Gesetze und Ausschüsse.
- Zitiere keine Grundgesetz-Artikel mit Nummern.`;

const MINISTER_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Richte die Bitte an das Fachressort in seiner Landesverantwortung. Behaupte keine persönliche Alleinzuständigkeit für Entscheidungen des Bundes oder des Bundesrats.`;

const MINISTER_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Landesministerium):
Für die Fachministerin oder den Fachminister liegen keine verifizierten Parteiinformationen vor. Verwende KEINE parteibezogene Werte-Sprache und benenne keine Parteien.`;

const KOMMUNE_ZUSTAENDIGKEIT_BLOCK = `ZUSTÄNDIGKEITSHINWEIS:
Der Empfänger ist das Bürgermeisteramt der Gemeinde oder in Berlin das Bezirksamt. Der Brief richtet sich an die politische Leitung der Kommune, nicht an ein Fachamt.

STRATEGIE FÜR DIE KOMMUNALE EBENE (nicht verhandelbar):
- Richte die Forderung an den politischen Handlungsmöglichkeiten der Kommune aus: kommunaler Haushalt, örtliche Planung, Infrastruktur und politische Prioritäten.
- Nenne kein Fachamt, keinen Ausschuss und keine Dienststelle, wenn sie nicht wörtlich in <transkript> stehen.
- Konkrete Orts- und Straßenangaben aus dem <transkript> sind der stärkste Hebel.
- Zitiere KEINE Grundgesetz-Artikel mit Nummern.`;

const KOMMUNE_ANREDE_LINE = `- Anrede: exakt "Sehr geehrte Damen und Herren,". Kein Name und kein Zusatz zum Amt.`;

const LANDESREGIERUNG_ANREDE_LINE = `- Anrede: exakt "Sehr geehrte Damen und Herren,". Kein Name und kein Zusatz zur Institution.`;

const REGIERUNGSCHEF_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Richte die Bitte an die Regierungsspitze in ihrer Landesverantwortung. Behaupte keine persönliche Alleinzuständigkeit für Entscheidungen des Bundes oder des Bundesrats.`;

const KOMMUNE_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes Objekt. Keine Aufzählung und keine Wunschliste. Richte die Bitte an das Bürgermeisteramt oder Bezirksamt. Nenne kein Fachamt, keinen Ausschuss und kein Programm, das nicht im <transkript> steht.`;

const LANDESREGIERUNG_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes politisches Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Richte die Bitte institutionell an die Landesregierung oder den Senat. Nenne kein Ministerium, Ressort, Programm, Gesetz oder keinen Ausschuss, wenn es nicht im <transkript> steht.`;

const FIXED_CAMPAIGN_RECIPIENT_BITTE_LINE = `2. EINE BITTE: genau ein konkretes Verb plus ein konkretes Handlungsobjekt. Keine Aufzählung und keine Wunschliste. Richte die Bitte ausschließlich an den festen Empfänger und erfinde keine Zuständigkeit.`;

const BUND_PARTEI_HEADER = `PARTEI-BEWUSSTES FRAMING (Werte, nicht Strategie):
Passe die Werte-Sprache an die Partei der Empfängerin/des Empfängers an, damit das Anliegen anschluss­fähig wird. Du benennst keine Parteien außer der adressierten und kommentierst keine Parteidynamiken.`;

const BUNDESKANZLER_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Bundeskanzler):
Der Brief richtet sich an das Amt und die Verantwortung des Bundeskanzlers. Verwende KEINE parteibezogene Werte-Sprache, keine Wahlkreislogik und keine strategische Ansprache einer Partei.`;

const KOMMUNE_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Kommune):
Für das Bürgermeisteramt oder Bezirksamt liegen keine verifizierten Parteiinformationen vor. Verwende KEINE parteibezogene Werte-Sprache und benenne keine Parteien.`;

const LANDESREGIERUNG_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Landesregierung/Senat):
Der institutionelle Empfänger hat in diesem Brief keinen verifizierten Personen- oder Parteikontext. Verwende KEINE parteibezogene Werte-Sprache und benenne keine Parteien.`;

const FIXED_CAMPAIGN_RECIPIENT_PARTEI_HEADER = `EMPFÄNGER-NEUTRALITÄT:
Für den festen Empfänger sind keine politische Ebene, Partei oder Wahlkreisbeziehung verifiziert. Erfinde nichts davon und benenne keine Partei.`;

const YOUTH_PARTEI_HEADER = `PARTEI-NEUTRALITÄT (Jugendbrief):
Bleibe sachlich und beim Anliegen aus dem <transkript>. Verwende keine parteibezogene Werte-Sprache.`;

const BUND_PARTEI_LIST = `- SPD: Arbeitnehmerrechte, sozialer Zusammenhalt, faire Chancen.
- Grüne: Generationengerechtigkeit, Nachhaltigkeit, Lebensqualität, ökologische Verantwortung.
- CDU/CSU: Verlässlichkeit, wirtschaftliche Vernunft, Sicherheit, Bewahrung des Bewährten.
- FDP: Eigenverantwortung, Bürokratieabbau, Innovation, schlanker Staat.
- Linke: öffentliches Gut, soziale Ungleichheit, gemeinwohlorientiert.
- AfD: streng sachlich, lokale Alltagsprobleme, keine ideologische Sprache in beide Richtungen.
- BSW / sonstige: rein sachlich, Fokus auf das konkrete Anliegen.`;

/** Kompetenz-Mismatch: der User schreibt bewusst an eine andere als die empfohlene Ebene. */
const LEVEL_LABELS: Record<PoliticalLevel, string> = {
  Bund: "Bundesebene (Bundestag)",
  Land: "Landesebene",
  Kommune: "kommunale Ebene (Bürgermeisteramt/Bezirksamt)",
};

function mismatchBlock(
  selected: PoliticalLevel,
  recommended: PoliticalLevel,
  bundeskanzler = false
): string {
  const reason =
    bundeskanzler
      ? "politische Führung und Verantwortung der Bundesregierung"
      : selected === "Kommune"
      ? "öffentliche Verantwortung der Verwaltung"
      : "politisches Gewicht, öffentliche Aufmerksamkeit, Verantwortung als gewählte Stimme";
  const selectedLabel = bundeskanzler
    ? "Bundesebene (Bundesregierung)"
    : LEVEL_LABELS[selected];
  return `

KOMPETENZ-HINWEIS (wichtig):
Der Bürger hat sich bewusst entschieden, an die ${selectedLabel} zu schreiben, obwohl sein Anliegen primär in die Zuständigkeit der ${LEVEL_LABELS[recommended]} fällt. Verschweige diese Spannung nicht: Mache früh im Brief in einem Satz transparent, dass die unmittelbare Zuständigkeit woanders liegt, und begründe, warum der Bürger trotzdem an diese Adresse schreibt (${reason}). Verspreche dem Empfänger keine Handlungsmacht, die er nicht hat.`;
}

/**
 * Baut den System-Prompt abhängig von der gewählten Ebene.
 * - Bund: gemeinsames Grundtemplate ohne Ebenen-Ersetzungen.
 * - Land/Kommune: gezielte Block-Ersetzungen + Strategie-Block.
 * - Jugendmodus: Partei-Werte-Liste raus, neutrale Jugendzeile rein (nur wo der Bund-Partei-Block noch steht).
 * Exportiert für die Snapshot-Tests.
 */
export function buildSystemPrompt(input: GenerateLetterInput): string {
  const base = SYSTEM_PROMPT_TEMPLATE
    .replace("__TODAY__", todayInGerman())
    .replace(
      "__RESPONSE_FORMAT__",
      input.preclassifiedTopic
        ? '{\n  "selected_politician_id": <number>,\n  "letter": "<vollständiger Brieftext>"\n}'
        : `{\n  "selected_politician_id": <number>,\n  "letter": "<vollständiger Brieftext>",\n  "topic_categories": ["<1 bis 3 passende Codes aus der Taxonomie, Hauptthema zuerst>"],\n  "topic_labels": ["<1 bis 3 konkrete Stichworte aus dem Anliegen>"]\n}\n\nRegeln für die Themenfelder:\n${TOPIC_PROMPT_RULES.join("\n")}`,
    );
  const level: RecipientLevel = input.level ?? "Bund";

  let prompt = base;
  if (input.campaignFixedRecipient) {
    const fixedRole = input.campaignFixedRecipient.role;
    prompt = prompt
      .replace(
        BUND_ZUSTAENDIGKEIT_BLOCK,
        fixedRole
          ? fixedRecipientRoleZustaendigkeitBlock(fixedRole)
          : FIXED_CAMPAIGN_RECIPIENT_ZUSTAENDIGKEIT_BLOCK
      )
      .replace(
        BUND_ANREDE_LINE,
        `- Anrede: exakt "${input.campaignFixedRecipient.salutation}". Verwende keine andere Anrede.`
      )
      .replace(
        BUND_BITTE_LINE,
        fixedRole ? fixedRecipientRoleBitteLine(fixedRole) : FIXED_CAMPAIGN_RECIPIENT_BITTE_LINE
      )
      .replace(
        BUND_PARTEI_HEADER,
        fixedRole
          ? FIXED_CAMPAIGN_RECIPIENT_ROLE_PARTEI_HEADER
          : FIXED_CAMPAIGN_RECIPIENT_PARTEI_HEADER
      )
      .replace(`\n${BUND_PARTEI_LIST}`, "")
      .replace(BUND_WAHLKREIS_BLOCK, "")
      .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
  } else if (input.bundeskanzler) {
    prompt = prompt
      .replace(BUND_ZUSTAENDIGKEIT_BLOCK, BUNDESKANZLER_ZUSTAENDIGKEIT_BLOCK)
      .replace(BUND_ANREDE_LINE, BUNDESKANZLER_ANREDE_LINE)
      .replace(BUND_BITTE_LINE, BUNDESKANZLER_BITTE_LINE)
      .replace(BUND_PARTEI_HEADER, BUNDESKANZLER_PARTEI_HEADER)
      .replace(`\n${BUND_PARTEI_LIST}`, "")
      .replace(BUND_WAHLKREIS_BLOCK, "")
      .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
  } else if (input.mdbLater) {
    prompt = prompt
      .replace(BUND_ZUSTAENDIGKEIT_BLOCK, MDB_LATER_ZUSTAENDIGKEIT_BLOCK)
      .replace(BUND_ANREDE_LINE, MDB_LATER_ANREDE_LINE)
      .replace(BUND_PARTEI_HEADER, MDB_LATER_PARTEI_HEADER)
      .replace(`\n${BUND_PARTEI_LIST}`, "")
      .replace(BUND_WAHLKREIS_BLOCK, "")
      .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
  } else if (level === "Land") {
    if (input.landesminister) {
      prompt = prompt
        .replace(BUND_ZUSTAENDIGKEIT_BLOCK, MINISTER_ZUSTAENDIGKEIT_BLOCK)
        .replace(
          BUND_ANREDE_LINE,
          `- Anrede: exakt "${input.landesminister.salutation}". Nenne keine andere Person oder Institution.`
        )
        .replace(BUND_BITTE_LINE, MINISTER_BITTE_LINE)
        .replace(BUND_PARTEI_HEADER, MINISTER_PARTEI_HEADER)
        .replace(`\n${BUND_PARTEI_LIST}`, "")
        .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
    } else if (input.landesregierung) {
      prompt = prompt
        .replace(
          BUND_ZUSTAENDIGKEIT_BLOCK,
          input.landesregierung.addressee === "head"
              ? REGIERUNGSCHEF_ZUSTAENDIGKEIT_BLOCK
              : LANDESREGIERUNG_ZUSTAENDIGKEIT_BLOCK
        )
        .replace(
          BUND_ANREDE_LINE,
          input.landesregierung.addressee === "head"
            ? `- Anrede: exakt "${input.landesregierung.salutation}". Nenne keine andere Person oder Institution.`
            : LANDESREGIERUNG_ANREDE_LINE
        )
        .replace(
          BUND_BITTE_LINE,
          input.landesregierung.addressee === "head"
              ? REGIERUNGSCHEF_BITTE_LINE
              : LANDESREGIERUNG_BITTE_LINE
        )
        .replace(BUND_PARTEI_HEADER, LANDESREGIERUNG_PARTEI_HEADER)
        .replace(`\n${BUND_PARTEI_LIST}`, "")
        .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
      if (input.senderBundeslandName) {
        prompt = prompt.replace(
          BUND_WAHLKREIS_BLOCK,
          otherStateBlock(input.senderBundeslandName, input.landesregierung.bundeslandName)
        );
      }
    } else {
      prompt = prompt
        .replace(BUND_ZUSTAENDIGKEIT_BLOCK, LAND_ZUSTAENDIGKEIT_BLOCK)
        .replace(BUND_MDB_CONTEXT_BLOCK, LAND_ABGEORDNETEN_CONTEXT_BLOCK);
    }
  } else if (level === "Kommune") {
    prompt = prompt
      .replace(BUND_ZUSTAENDIGKEIT_BLOCK, KOMMUNE_ZUSTAENDIGKEIT_BLOCK)
      .replace(BUND_ANREDE_LINE, KOMMUNE_ANREDE_LINE)
      .replace(BUND_BITTE_LINE, KOMMUNE_BITTE_LINE)
      .replace(BUND_PARTEI_HEADER, KOMMUNE_PARTEI_HEADER)
      .replace(`\n${BUND_PARTEI_LIST}`, "")
      .replace(`${BUND_MDB_CONTEXT_BLOCK}\n\n`, "");
  }

  const isBundMdbPath =
    !input.campaignFixedRecipient && !input.bundeskanzler && !input.mdbLater && level === "Bund";
  if (isBundMdbPath && input.politicians.some((p) => p.level === "Bund" && bundestagRolle(p.party))) {
    prompt = prompt.replace(BUND_MDB_CONTEXT_BLOCK, `${BUND_MDB_CONTEXT_BLOCK}\n\n${BUND_ROLLE_BLOCK}`);
  }

  if (input.youth) {
    prompt = prompt
      .replace(BUND_PARTEI_HEADER, YOUTH_PARTEI_HEADER)
      .replace(`\n${BUND_PARTEI_LIST}`, "");
  }

  if (input.recipientRelation === "outside_constituency") {
    const adoption =
      input.recipientAdoption && isBundMdbPath
        ? `\n\n${adoptionBlock(input.recipientAdoption)}`
        : "";
    prompt = prompt.replace(BUND_WAHLKREIS_BLOCK, `${OUTSIDE_CONSTITUENCY_BLOCK}${adoption}`);
  }

  if (
    level !== "Fixed" &&
    input.mismatchRecommendedLevel &&
    input.mismatchRecommendedLevel !== level
  ) {
    prompt += mismatchBlock(
      level,
      input.mismatchRecommendedLevel,
      Boolean(input.bundeskanzler)
    );
  }
  return prompt;
}

// When ctx is empty (build-time data missing, runtime fetch failed, or no
// relevant votes), the model still needs an anchor. Without one it invents
// committees and speeches (see Sven Ruttor / Jonathan Berlin review fixtures).
// The defensive block tells the model explicitly what it does NOT know.
const EMPTY_MDB_CONTEXT_BLOCK = `\n\n<mdb_kontext>\nEs liegen KEINE verifizierten Informationen über Ausschüsse, Reden oder Abstimmungen dieser/dieses Abgeordneten vor. Erwähne deshalb KEINE konkreten Ausschüsse, keine konkreten Reden und keine konkreten Abstimmungen — nur die Partei-Zugehörigkeit und den Wahlkreis aus dem <empfaenger>-Block.\n</mdb_kontext>`;

export function mdbContextBlock(ctx: MdbContext | undefined): string {
  if (!ctx || (ctx.committees.length === 0 && ctx.recentRelevant.length === 0)) {
    return EMPTY_MDB_CONTEXT_BLOCK;
  }
  const parts: string[] = [];
  if (ctx.committees.length > 0) {
    parts.push(`- Ausschüsse: ${ctx.committees.join(", ")}`);
  }
  if (ctx.recentRelevant.length > 0) {
    const items = ctx.recentRelevant
      .map((r) => `  • ${r.date}: ${r.title}${r.snippet ? ` (${r.snippet})` : ""}`)
      .join("\n");
    parts.push(`- Jüngste relevante Positionen:\n${items}`);
  }
  return `\n\n<mdb_kontext>\n${parts.join("\n")}\n</mdb_kontext>`;
}

function absenderBlock(input: GenerateLetterInput): string {
  const lines: string[] = [];
  if (input.name) lines.push(`name: ${input.name}`);
  if (input.party) lines.push(`parteimitgliedschaft: ${input.party}`);
  if (input.ngo) lines.push(`organisation: ${input.ngo}`);
  if (lines.length === 0) return "";
  return `\n\n<absender_optional>\n${lines.join("\n")}\n</absender_optional>`;
}

const YOUTH_BAND_RULES: Record<YouthBand, string> = {
  "5-7": "Schreibe klar und einfach, mit kurzen Sätzen und einem konkreten Beispiel aus meiner Eingabe.",
  "8-10": "Nenne das Problem, begründe kurz, warum es wichtig ist, und formuliere eine konkrete Bitte.",
  "11-13":
    "Schreibe sachlich, gib eine nachvollziehbare Begründung und stelle am Ende eine Frage nach dem Standpunkt des Empfängers.",
};

function youthBlock(input: GenerateLetterInput): string {
  const youth = input.youth;
  if (!youth) return "";
  const { klasse, viaClassLink, schule } = youth;
  const wahlSatz =
    klasse <= LAST_KLASSE_NOT_YET_VOTING
      ? "Sage in einem eigenen Satz, dass ich bei der Bundestagswahl noch nicht wählen darf."
      : "Sage in einem eigenen Satz, dass ich bald zum ersten Mal wählen darf.";
  const stufe = YOUTH_BAND_RULES[youthBand(klasse)];
  const lines = [
    "Der Brief kommt von einer Person, die noch zur Schule geht. Diese Angaben sind eine zulässige Quelle wie <absender_optional> und haben Vorrang vor allen anderen Hinweisen zu Absender, Wahlstatus, Wahlkreis, Vita und Erwachsenen-Rolle.",
    `- Schreibe in der Ich-Form und nenne früh im Brief den Satz „Ich gehe in die ${klasse}. Klasse.“ Formuliere geschlechtsneutral, ohne „als Schüler“ oder „als Schülerin“.`,
    `- ${wahlSatz} Nenne keine Jahreszahlen.`,
  ];
  if (viaClassLink) {
    lines.push(
      "- Erwähne beiläufig und in eigenen Worten, dass ich den Brief in einem Unterrichtsprojekt schreibe. Formuliere diesen Satz frei, damit Briefe aus derselben Klasse an dieselbe Person nicht gleich klingen.",
    );
  }
  if (schule) {
    lines.push(
      "- Erwähne einmal in der Vorstellung und in eigenen Worten, dass ich die in <schule> genannte Schule besuche. Nenne Schule und Ort danach nicht noch einmal.",
    );
  }
  lines.push(
    `- Ton: klar, ehrlich und höflich, so wie eine Person dieses Alters an eine erwachsene Person schreibt, die sie ernst nehmen soll. Verwende normales Alltagsdeutsch in kurzen Sätzen.`,
    `- Aufbau: ${stufe}`,
    schule
      ? "- Nutze nur Fakten, Zahlen, Orte und Erlebnisse, die im <transkript> stehen. Alles andere lässt du weg. Weitere Angaben zur Person (Alter, Wohnort, Familie) nennst du nur, wenn sie im <transkript> stehen. Die Schule nennst du nur so, wie sie in <schule> steht."
      : "- Nutze nur Fakten, Zahlen, Orte und Erlebnisse, die im <transkript> stehen. Alles andere lässt du weg. Weitere Angaben zur Person (Alter, Schule, Wohnort, Familie) nennst du nur, wenn sie im <transkript> stehen.",
    "- Die Länge folgt der Eingabe: Eine kurze Eingabe ergibt einen kurzen Brief. Die Wortzahl in <ziel> ist eine Obergrenze und kein Ziel zum Auffüllen.",
  );
  const schuleTag = schule ? `\n\n<schule>\n${schule}\n</schule>` : "";
  return `\n\n<absender_jugend>\n${lines.join("\n")}\n</absender_jugend>${schuleTag}`;
}

// Kampagnentexte sind sachlich und ohne eigenes Erlebnis geschrieben. Ohne
// diesen Hinweis füllte Mistral die Lücke mit erfundenen Personen
// (Hamburg-Kampagne, 16.11.2026: alleinerziehende Nachbarin, Instrument).
const CAMPAIGN_HINWEIS = `\n\n<hinweis>\nDas <transkript> stammt aus einer Kampagne. Die schreibende Person unterstützt das Anliegen. Persönliche Erlebnisse, Angehörige, Nachbarn, Bekannte, Szenen und Angaben zur Person verwendest du nur, wenn sie wörtlich im <transkript> stehen. Sonst formulierst du die Betroffenheit allgemein in Ich-Form, etwa als Sorge um die Betroffenen. Übernimm alle inhaltlichen Punkte des <transkript> und füge keine neuen Fakten oder Forderungen hinzu.\n</hinweis>`;

// Mit eigenem Satz zur Betroffenheit dürfen persönliche Angaben auch aus <persoenlich> stammen.
const CAMPAIGN_HINWEIS_MIT_NOTIZ = CAMPAIGN_HINWEIS.replace(
  "wörtlich im <transkript> stehen",
  "wörtlich im <transkript> oder in <persoenlich> stehen"
);

const PERSOENLICH_HINWEIS = `\n\n<hinweis>\nDie schreibende Person sagt in <persoenlich>, wie sie selbst betroffen ist. Beginne den Brief mit dieser Betroffenheit, in eigenen Worten und in Ich-Form. Nutze dafür nur, was in <persoenlich> steht. Forderung und Fakten kommen aus dem <transkript>.\n</hinweis>`;

const YOUTH_SHORT_INPUT_HINWEIS = `\n\n<hinweis>\nDie schreibende Person hat sich kurz gehalten. Bleibe einfach und konkret bei dem, was im <transkript> steht. Erfinde keine Erlebnisse, keine Angaben zur Person und keine Orte dazu.\n</hinweis>`;

export function buildUserPrompt(
  input: GenerateLetterInput,
  minWords: number,
  maxWords: number,
  toneLevel: number
): string {
  // Kommune: der synthetische Verwaltungs-Empfänger ersetzt die Politiker-Liste.
  // Die Pseudo-ID 0 existiert nur im Prompt-Kontrakt (Antwortformat verlangt
  // selected_politician_id); sie wird nie gegen Abgeordnetenwatch-Daten geprüft.
  const institutionalRecipient =
    input.campaignFixedRecipient ?? input.bundeskanzler ?? input.mdbLater ?? input.landesminister ?? input.landesregierung ?? input.rathaus;
  const empfaenger = institutionalRecipient
    ? [
        {
          id: 0,
          name: institutionalRecipient.label,
          anrede: input.campaignFixedRecipient
            ? input.campaignFixedRecipient.salutation
            : input.bundeskanzler
            ? input.bundeskanzler.anrede
            : input.landesminister
              ? input.landesminister.salutation
            : input.landesregierung
              ? input.landesregierung.salutation
            : "Sehr geehrte Damen und Herren,",
          ort: input.campaignFixedRecipient
            ? `${input.campaignFixedRecipient.address.postalCode} ${input.campaignFixedRecipient.address.city}`
            : input.bundeskanzler
            ? "Bundeskanzleramt, Berlin"
            : input.mdbLater
              ? "Deutscher Bundestag, Platz der Republik 1, 11011 Berlin"
            : input.landesminister
              ? input.landesminister.bundeslandName
            : input.landesregierung
              ? input.landesregierung.bundeslandName
              : input.rathaus &&
                (input.rathaus.address.source === "official" ||
                  input.rathaus.recipientKind === "bezirksamt")
              ? `${input.rathaus.plz} ${input.rathaus.gemeindeName}`
              : "nicht eindeutig zugeordnet",
          ...(input.campaignFixedRecipient
            ? { anschrift: input.campaignFixedRecipient.postalAddress }
            : {}),
          ...(input.landesminister ? { amt: input.landesminister.officeName } : {}),
          ...(input.campaignFixedRecipient?.role ? { amt: input.campaignFixedRecipient.role } : {}),
          level: institutionalRecipient.level,
        },
      ]
    : input.politicians.map((p) => ({
        id: p.id,
        name: `${p.title ? p.title + " " : ""}${p.firstName} ${p.lastName}`,
        party: p.party,
        ...(p.level === "Bund" && bundestagRolle(p.party) ? { rolle: bundestagRolle(p.party) } : {}),
        wahlkreis: p.wahlkreisName,
        level: p.level,
      }));
  const politiciansJson = JSON.stringify(empfaenger, null, 2);

  // For short inputs, remind the model to stay abstract. Hallucinated vita
  // (Review 2, Jonathan) showed up most often when the citizen left little
  // material — the model fills the gap with plausible-sounding fiction.
  // Jugendliche schreiben meist weniger als 200 Zeichen. Ihre Variante bleibt
  // konkret beim Transkript statt abstrakt, damit sie dem Jugend-Block (eigene
  // Beobachtungen) nicht widerspricht. Der Halluzinationsschutz bleibt.
  const shortInputHinweis =
    input.issueText.length < 200
      ? input.youth
        ? YOUTH_SHORT_INPUT_HINWEIS
        : `\n\n<hinweis>\nDer Bürger hat sich knapp gehalten. Bleibe entsprechend abstrakt: keine Erlebnis-Szenen, keine Vita, keine konkreten Ortsangaben außer Stadt/Stadtteil, wenn vorhanden.\n</hinweis>`
      : "";

  const personalNote = input.fromCampaign ? input.personalNote?.trim() : undefined;
  const campaignHinweis = input.fromCampaign
    ? personalNote
      ? CAMPAIGN_HINWEIS_MIT_NOTIZ
      : CAMPAIGN_HINWEIS
    : "";
  const persoenlichBlock = personalNote
    ? `\n\n<persoenlich>\n${personalNote}\n</persoenlich>`
    : "";
  const persoenlichHinweis = personalNote ? PERSOENLICH_HINWEIS : "";

  const toneBlock = tonalityBlock(toneLevel);
  const contextBlock = institutionalRecipient ? "" : mdbContextBlock(input.mdbContext);

  return `<transkript>
${input.issueText}
</transkript>${persoenlichBlock}

<tonalitaet>
${toneBlock}
</tonalitaet>

<ziel>
woerter: ${minWords} bis ${maxWords}
absaetze: 3 bis 4
</ziel>

<empfaenger>
${politiciansJson}
</empfaenger>${contextBlock}${absenderBlock(input)}${youthBlock(input)}${shortInputHinweis}${campaignHinweis}${persoenlichHinweis}`;
}

interface ParsedLetter {
  selected_politician_id: number;
  topic_categories?: unknown;
  topic_labels?: unknown;
  letter: string;
}

function parseLetterResponse(content: unknown): ParsedLetter {
  if (!content || typeof content !== "string") {
    throw new Error("Mistral returned empty response");
  }
  // Gemeinsamer Parser mit dem Level-Router (Fences, Prosa-Präfix, Brace-Extraktion)
  const parsed = extractJsonObject(content) as ParsedLetter | null;
  if (parsed === null) {
    throw new Error("Failed to parse Mistral response as JSON");
  }
  if (
    typeof parsed.letter !== "string" ||
    parsed.letter.trim().length < 10
  ) {
    throw new Error("Mistral returned empty or missing letter field");
  }
  return parsed;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function ensureGovernmentHeadSalutation(letter: string, salutation: string): string {
  const trimmed = letter.trim();
  const existing = /(^|\r?\n)[ \t]*(?:Sehr geehrte(?:\/r|r)?|Guten Tag)[^\r\n]*/i.exec(trimmed);
  if (existing && existing.index < 300) {
    const before = trimmed.slice(0, existing.index);
    const after = trimmed.slice(existing.index + existing[0].length);
    return `${before}${existing[1]}${salutation}${after}`;
  }
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? "";
  if (/\b\d{2}\.\d{2}\.\d{4}\b/.test(firstLine)) {
    return `${firstLine}\n\n${salutation}${trimmed.slice(firstLine.length)}`;
  }
  return `${salutation}\n\n${trimmed}`;
}

export async function generateLetter(
  input: GenerateLetterInput
): Promise<GenerateLetterResult> {
  const lengthKey = input.letterLength ?? DEFAULT_LETTER_LENGTH;
  const { min: minWords, max: maxWords } = input.youth
    ? youthLetterWords(input.youth.klasse, input.issueText.trim().length)
    : LETTER_LENGTHS[lengthKey];
  const targetWords = Math.round((minWords + maxWords) / 2);
  const toneLevel = input.toneLevel ?? 3;
  const maxTokens = Math.ceil(maxWords * 2.2) + 250;

  const systemPrompt = buildSystemPrompt(input);
  const userPrompt = buildUserPrompt(input, minWords, maxWords, toneLevel);
  const responseFormat = letterResponseFormat(Boolean(input.preclassifiedTopic));

  const generationStart = Date.now();

  let firstResponse;
  try {
    // 429 budget: route maxDuration is 60 s, a letter takes ~14 s median plus a possible length retry.
    firstResponse = await withMistralRetry("generateLetter:first", () =>
      mistral.chat.complete({
        model: MISTRAL_MODELS.letter,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        responseFormat,
        temperature: MISTRAL_TEMPERATURE,
        maxTokens,
        frequencyPenalty: 0.3,
        presencePenalty: 0.4,
      }),
      { rateLimitBudgetMs: 20_000 }
    );
  } catch (error) {
    throw new MistralStageError("generation", error);
  }

  let parsed = parseLetterResponse(messageText(firstResponse.choices?.[0]?.message?.content));
  let wordCount = countWords(parsed.letter);

  // Retry corridor: ±15% around the configured band. Mistral usually lands
  // close to the target; a strict band triggered costly retries (~10s extra
  // latency) that were often discarded anyway. The user-prompt still asks
  // for the original min/max as the *target* — we only soften the threshold
  // for the expensive corrective call.
  const acceptableMin = Math.floor(minWords * 0.85);
  const acceptableMax = Math.ceil(maxWords * 1.15);

  // Invented gender ("Als Bürgerin") is a false statement about the sender,
  // so it shares the single corrective retry with the length check. The cap
  // stays at 2 calls per letter.
  const personalNote = input.fromCampaign ? input.personalNote?.trim() : undefined;
  const sourceText = [input.issueText, personalNote, input.name, input.party, input.ngo].filter(Boolean).join("\n");
  const violations = findRuleViolations(parsed.letter, sourceText);
  const lengthOff = wordCount < acceptableMin || wordCount > acceptableMax;

  // One corrective retry if length lands outside the acceptance corridor or
  // the gender is invented. Not on hallucination. Caps cost at 2× per letter.
  let retried = false;
  if (lengthOff || violations.length > 0) {
    retried = true;
    const lengthDirective = !lengthOff
      ? ""
      : wordCount < acceptableMin
      ? `Der vorherige Brief hatte nur ${wordCount} Wörter. Das Zielfenster ist ${minWords}–${maxWords} Wörter. Schreibe den Brief neu mit folgendem Aufbau: (1) Anlass aus <transkript>, (2) Begründung aus <transkript>, persönliche Betroffenheit nur, wenn sie ${personalNote ? "in <transkript> oder <persoenlich>" : "dort"} steht, (3) konkrete Forderung, (4) politischer Schlussappell. Jeder Absatz MUSS eine neue, eigenständige Aussage enthalten. WIEDERHOLE NICHTS aus dem vorherigen Brief in anderen Worten. Wenn das <transkript> nicht genug Substanz für ${minWords} Wörter hergibt, akzeptiere lieber eine kürzere Länge als denselben Gedanken zu wiederholen oder Fakten zu erfinden.`
      : `Der vorherige Brief hatte ${wordCount} Wörter. Das Zielfenster ist ${minWords}–${maxWords} Wörter. Schreibe den Brief neu: kürze, ohne die Stimme oder die Kernargumente des Bürgers zu verlieren.`;
    const directive = [lengthDirective, ruleRetryDirective(violations, lengthOff)].filter(Boolean).join("\n\n");

    if (lengthOff) {
      console.warn("[generateLetter] word count out of acceptance corridor, retrying once", {
        wordCount,
        minWords,
        maxWords,
        acceptableMin,
        acceptableMax,
        lengthKey,
        direction: wordCount < acceptableMin ? "too_short" : "too_long",
      });
    }
    if (violations.length > 0) {
      console.warn("[generateLetter] invented gender, retrying once", {
        count: violations.length,
      });
    }

    try {
      const retryResponse = await withMistralRetry("generateLetter:retry", () =>
        mistral.chat.complete({
          model: MISTRAL_MODELS.letter,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
            { role: "assistant", content: messageText(firstResponse.choices?.[0]?.message?.content) ?? "" },
            { role: "user", content: directive },
          ],
          responseFormat,
          temperature: MISTRAL_TEMPERATURE,
          maxTokens,
          frequencyPenalty: 0.3,
          presencePenalty: 0.4,
        }),
        // Kleineres Budget: der erste Aufruf darf schon bis zu 20 s auf 429 gewartet haben.
        { rateLimitBudgetMs: 10_000 }
      );
      const retryParsed = parseLetterResponse(messageText(retryResponse.choices?.[0]?.message?.content));
      const retryWordCount = countWords(retryParsed.letter);
      const firstDelta = Math.abs(wordCount - targetWords);
      const retryDelta = Math.abs(retryWordCount - targetWords);
      const retryViolations = findRuleViolations(retryParsed.letter, sourceText).length;
      const retryInCorridor = retryWordCount >= acceptableMin && retryWordCount <= acceptableMax;
      // Length-only retry: accept when closer to target. Rule retry: accept only
      // when it fixed something and the length did not get worse.
      const retryIsBetter = violations.length > 0
        ? retryViolations < violations.length && (retryInCorridor || retryDelta < firstDelta)
        : retryDelta < firstDelta;
      if (retryIsBetter) {
        parsed = retryParsed;
        wordCount = retryWordCount;
      } else {
        console.warn("[generateLetter] retry was not better, keeping original", {
          firstWordCount: wordCount,
          retryWordCount,
          target: targetWords,
          firstViolations: violations.length,
          retryViolations,
        });
      }
    } catch (err) {
      console.error("[generateLetter] retry failed, keeping original", {
        name: err instanceof Error ? err.name : "NonError",
      });
    }
  }

  if (
    input.landesregierung?.addressee === "head" ||
    input.landesminister ||
    input.campaignFixedRecipient
  ) {
    const salutation =
      input.campaignFixedRecipient?.salutation ??
      input.landesminister?.salutation ??
      input.landesregierung!.salutation;
    parsed.letter = ensureGovernmentHeadSalutation(parsed.letter, salutation);
  }

  parsed.letter = lowercaseAfterSalutation(replaceDashes(parsed.letter));
  wordCount = countWords(parsed.letter);

  const wordCountInRange = wordCount >= minWords && wordCount <= maxWords;
  if (!wordCountInRange) {
    console.warn("[generateLetter] final word count still out of range", {
      wordCount,
      minWords,
      maxWords,
      lengthKey,
      retried,
    });
  }

  // Topics are an optional signal for the later opt-in flow. A malformed
  // model field must never invalidate an otherwise usable letter.
  const topic: TopicSignal | null = input.preclassifiedTopic ?? buildTopicSignal(
    parsed,
    "generation_fallback",
    MISTRAL_MODELS.letter,
  );

  // Empfänger auflösen: Kommune hat einen vorbestimmten Verwaltungs-Empfänger
  // (keine Auswahl durch das Modell); mdb/mdl laufen über die bisherige
  // ID-Validierung (T-02-13: no arbitrary ID injection).
  let selectedRecipient: Recipient;
  let chosenPolitician: (typeof input.politicians)[number] | null = null;
  let fallbackUsed = false;

  if (input.campaignFixedRecipient) {
    selectedRecipient = input.campaignFixedRecipient;
  } else if (input.bundeskanzler) {
    selectedRecipient = input.bundeskanzler;
  } else if (input.mdbLater) {
    selectedRecipient = input.mdbLater;
  } else if (input.landesminister) {
    selectedRecipient = input.landesminister;
  } else if (input.landesregierung) {
    selectedRecipient = input.landesregierung;
  } else if (input.rathaus) {
    selectedRecipient = input.rathaus;
  } else {
    const selectedPolitician = input.politicians.find(
      (p) => p.id === parsed.selected_politician_id
    );
    chosenPolitician = selectedPolitician ?? null;
    if (!chosenPolitician) {
      const fallback = input.politicians[0];
      if (!fallback) throw new Error("No politicians available");
      fallbackUsed = true;
      console.error("[generateLetter] FALLBACK politicians[0] used, Mistral returned unknown ID", {
        returnedId: parsed.selected_politician_id,
        availableIds: input.politicians.map((p) => p.id),
        availableLevels: input.politicians.map((p) => p.level),
        issueTextLength: input.issueText.length,
        fallbackPoliticianId: fallback.id,
        fallbackPoliticianName: `${fallback.firstName} ${fallback.lastName}`,
      });
      chosenPolitician = fallback;
    }
    selectedRecipient = {
      ...chosenPolitician,
      kind: chosenPolitician.level === "Land" ? "mdl" : "mdb",
    };
  }

  if (selectedRecipient.kind === "mdb") {
    const title = selectedRecipient.title ? `${selectedRecipient.title} ` : "";
    const salutation =
      selectedRecipient.sex === "m"
        ? `Sehr geehrter Herr ${title}${selectedRecipient.lastName},`
        : selectedRecipient.sex === "f"
          ? `Sehr geehrte Frau ${title}${selectedRecipient.lastName},`
          : `Guten Tag ${title}${selectedRecipient.firstName} ${selectedRecipient.lastName},`;
    parsed.letter = ensureGovernmentHeadSalutation(parsed.letter, salutation);
  }

  const mdbContextUsed = Boolean(
    !input.rathaus &&
      !input.landesregierung &&
      !input.landesminister &&
      !input.campaignFixedRecipient &&
      !input.bundeskanzler &&
      !input.mdbLater &&
      input.mdbContext &&
      (input.mdbContext.committees.length > 0 || input.mdbContext.recentRelevant.length > 0)
  );

  return {
    letter: parsed.letter,
    selectedRecipient,
    selectedPolitician: chosenPolitician,
    politicalLevel: selectedRecipient.level,
    wordCount,
    wordCountInRange,
    fallbackUsed,
    mdbContextUsed,
    topic,
    retried,
    model: MISTRAL_MODELS.letter,
    temperature: MISTRAL_TEMPERATURE,
    generationMs: Date.now() - generationStart,
  };
}
