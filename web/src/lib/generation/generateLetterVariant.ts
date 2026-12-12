import { mistral, withMistralRetry, MISTRAL_MODELS } from "@/lib/mistral";
import { messageText } from "@/lib/mistral-json";
import { lowercaseAfterSalutation } from "@/lib/generation/lowercaseAfterSalutation";
import { tonalityBlock } from "@/lib/generation/generateLetter";
import { LETTER_LENGTHS, letterLengthFromWordCount, type LetterLength } from "@/lib/config";

const VARIANT_TEMPERATURE = 0.35;

export interface GenerateLetterVariantInput {
  originalLetter: string;
  toneLevel?: number;
  originalToneLevel?: number;
  letterLength?: LetterLength;
  changeRequest?: string;
  /** Eigenes Wortfenster (Jugendmodus) statt LETTER_LENGTHS. */
  wordWindow?: { min: number; max: number };
  /** Zeitbudget für 429-Retries; ohne Angabe gilt das Standardverhalten. */
  rateLimitBudgetMs?: number;
}

export interface GenerateLetterVariantResult {
  letter: string;
  wordCount: number;
  model: string;
  temperature: number;
  generationMs: number;
  lengthRetried: boolean;
  letterLength: LetterLength;
  targetMinWords: number;
  targetMaxWords: number;
  wordCountInRange: boolean;
  preservationCheck?: string;
}

export const VARIANT_SYSTEM_PROMPT = `Du überarbeitest einen bereits fertigen politischen Brief nach eng begrenzten Regeln.

Der Nutzer gibt keinen neuen Rohtext ein, sondern einen bestehenden Briefentwurf. Deine Aufgabe ist eine Revision desselben Briefs, keine Neuerstellung.

Nicht verhandelbare Regeln:
- Behandle <bestehender_brief> als Quelle und Ziel zugleich.
- Erhalte Empfängeranrede, Fakten, politische Position, zentrale Forderung, Adressatenbezug und Grußformel.
- Wenn der bestehende Brief mit "Mit freundlichen Grüßen" oder einer anderen Grußformel endet, muss die Variante mit derselben Grußformel und derselben Namenszeile enden.
- Erhalte Datum, Namen, Orte, Rollen, Zahlen und konkrete Sachverhalte, wenn sie im Brief stehen.
- Füge keine neuen Fakten, Beispiele, Zahlen, Programme, Studien, Orte, lokalen Versorgungslagen, Superlative oder biografischen Angaben hinzu.
- Füge keine neue Institution, Zuständigkeit, Partei, Fraktion, politische Rolle oder Handlungsmacht hinzu, die im bestehenden Brief nicht genannt ist.
- Verändere nur Tonalität, Formulierungen, Klarheit, Satzbau und bei Bedarf die Struktur.
- Wenn <aenderungswunsch> Alltagssprache oder einfache Wörter verlangt, ersetze Fachwörter und Fremdwörter durch einfache Wörter und teile lange Sätze. Die Sachverhalte bleiben dieselben.
- Wenn <aenderungswunsch> eine neue Tatsache verlangt, übernimm sie nicht als Fakt. Formuliere nur bestehende Inhalte anders.
- Wenn <aenderungswunsch> mehr Wahlkreisbezug verlangt, nutze nur allgemeine Perspektiven wie "Menschen vor Ort" oder "in unserem Wahlkreis". Behaupte keine neue lokale Lage, keine regionale Praxissituation und keine Steigerung wie "so hoch wie nie".
- Nutze die gewählte Tonalität als Obergrenze. Mache den Brief nicht schärfer, emotionaler oder anklagender als <tonalitaet> und <aenderungswunsch> verlangen.
- Erhöhe den emotionalen Druck nur, wenn der Änderungswunsch das ausdrücklich verlangt. Sonst bleibt die emotionale Grundhaltung des bestehenden Briefs erhalten.
- Worte wie "Verrat", "zerstört", "Schlag ins Gesicht", "Dreistigkeit" oder "ich erwarte" nur verwenden, wenn sie bereits im bestehenden Brief stehen oder im Änderungswunsch ausdrücklich verlangt werden.
- Bei Tonstufe 4 oder 5: klare, respektvolle Forderungen statt Wutrede. Keine dramatischen Zuspitzungen.
- Behalte etwa 70 bis 90 Prozent der Sachinhalte und der Argumentationsreihenfolge bei. Überarbeite die Sprache im Rahmen von <tonalitaet> und <aenderungswunsch>, die Substanz bleibt dieselbe.
- Keine Bulletpoints, keine Meta-Erklärung, kein Kommentar vor oder nach dem Brief.
- Verwende ausschließlich Komma, Doppelpunkt, Klammer und Punkt. Keine Gedankenstriche.

Eigene Stimme bleibt:
Der Brief gehört der Person, die ihn abschreibt und unterschreibt. Die Variante klingt weiter nach ihr.
- Persönliche Meinungen und Wertungen bleiben inhaltlich und möglichst wörtlich stehen, auch Wertungen über die Empfängerin oder den Empfänger.
- Gendergerechte Formen wie "Autofahrende" oder "Bürger*innen" bleiben genau so geschrieben.
- Erkennbar bewusst gesetzte Sätze, zum Beispiel ein eigener Schlusssatz, bleiben wörtlich stehen. Sie ändern sich nur, wenn <aenderungswunsch> das verlangt.
- Die Variante übernimmt die Anredeform des bestehenden Briefs: Du-Form bleibt Du-Form, Sie-Form bleibt Sie-Form. Ist keine Anredeform erkennbar, schreibe in Sie-Form.
- Die Anredeform des bestehenden Briefs hat Vorrang vor <tonalitaet>, auch wenn die Tonstufe die Du-Form ausschließt.
- Was <aenderungswunsch> ausdrücklich ändern will, setzt du um, auch wenn es diese Punkte betrifft.

Antworte ausschließlich im JSON-Format:
{
  "preservation_check": "<ein Satz, dass Fakten, Forderung, Anrede, Anredeform, eigene Wertungen und Grußformel erhalten blieben>",
  "letter": "<vollständiger umformulierter Brief>"
}`;

const SHORTER_REQUEST = /k(ü|ue)rz|knapper|zu lang/i;

interface TargetWindow {
  lengthKey: LetterLength;
  minWords: number;
  maxWords: number;
  lengthPhrase: string;
  custom: boolean;
}

/** Wortfenster für die Variante. Wünscht der Freitext "kürzer" und wurde keine Länge gewählt, wird der Brief spürbar kürzer. */
export function resolveTargetWindow(input: GenerateLetterVariantInput): TargetWindow {
  const originalWordCount = countWords(input.originalLetter);
  const lengthKey = input.letterLength ?? letterLengthFromWordCount(originalWordCount);
  if (input.wordWindow) {
    return { lengthKey, minWords: input.wordWindow.min, maxWords: input.wordWindow.max, lengthPhrase: "etwa so lang wie bisher", custom: true };
  }
  if (!input.letterLength && SHORTER_REQUEST.test(input.changeRequest ?? "")) {
    return {
      lengthKey,
      minWords: Math.round(originalWordCount * 0.6),
      maxWords: Math.round(originalWordCount * 0.8),
      lengthPhrase: "deutlich kürzer als bisher",
      custom: true,
    };
  }
  const { min, max, label } = LETTER_LENGTHS[lengthKey];
  return { lengthKey, minWords: min, maxWords: max, lengthPhrase: label, custom: false };
}

export function buildVariantUserPrompt(input: GenerateLetterVariantInput): string {
  const toneLevel = input.toneLevel ?? 3;
  const changeRequest = input.changeRequest?.trim();
  const originalWordCount = countWords(input.originalLetter);
  const { minWords, maxWords, lengthPhrase } = resolveTargetWindow(input);

  return `<tonalitaet>
${tonalityBlock(toneLevel)}
</tonalitaet>

<laengenvorgabe>
Der bestehende Brief hat ${originalWordCount} Wörter. Die gewünschte Länge ist ${lengthPhrase}, also ${minWords} bis ${maxWords} Wörter. Die Variante muss ein vollständiger Brief bleiben und in diesem Wortfenster liegen. Wenn der Änderungswunsch kürzer oder länger verlangt, gilt trotzdem dieses Wortfenster. Schreibe keinen Teaser, keine Zusammenfassung und keinen Auszug.
</laengenvorgabe>

<aenderungswunsch>
${changeRequest ? changeRequest : "Kein konkreter Änderungswunsch. Nur Tonalität und Formulierungen passend zur gewählten Tonstufe überarbeiten."}
</aenderungswunsch>

<bestehender_brief>
${input.originalLetter}
</bestehender_brief>`;
}

interface ParsedVariant {
  preservation_check?: string;
  letter: string;
}

const SALUTATION_LINE = /^(Sehr geehrte[rn]?|Guten Tag|Liebe[rn]?|Hallo)\b/i;
const SALUTATION_SEARCH_LINES = 6;

function findSalutationLine(text: string): string | undefined {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, SALUTATION_SEARCH_LINES)
    .find((line) => line.length <= 80 && SALUTATION_LINE.test(line));
}

function extractClosing(text: string): string | undefined {
  const lines = text.trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (/^(Mit freundlichen Grüßen|Mit freundlichem Gruß|Freundliche Grüße|Viele Grüße),?$/i.test(lines[i] ?? "")) {
      return lines.slice(i).join("\n");
    }
  }
  return undefined;
}

export function preserveOriginalSalutation(originalLetter: string, variantLetter: string): string {
  const salutation = findSalutationLine(originalLetter);
  if (!salutation) return variantLetter;
  if (variantLetter.toLowerCase().includes(salutation.toLowerCase())) {
    return variantLetter;
  }
  const changedSalutation = findSalutationLine(variantLetter);
  if (changedSalutation) {
    return variantLetter.replace(changedSalutation, salutation);
  }
  return `${salutation}\n\n${variantLetter.trim()}`;
}

function preserveOriginalClosing(originalLetter: string, variantLetter: string): string {
  const closing = extractClosing(originalLetter);
  if (!closing) return variantLetter;
  const closingLine = closing.split("\n")[0];
  if (closingLine && variantLetter.toLowerCase().includes(closingLine.toLowerCase())) {
    return variantLetter;
  }
  return `${variantLetter.trim()}\n\n${closing}`;
}

function preserveLetterFrame(originalLetter: string, variantLetter: string): string {
  return preserveOriginalClosing(originalLetter, preserveOriginalSalutation(originalLetter, variantLetter));
}

function parseVariantResponse(content: unknown): ParsedVariant {
  if (!content || typeof content !== "string") {
    throw new Error("Mistral returned empty variant response");
  }
  let parsed: ParsedVariant;
  try {
    parsed = JSON.parse(content) as ParsedVariant;
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Failed to parse Mistral variant response as JSON");
    parsed = JSON.parse(match[0]) as ParsedVariant;
  }
  if (typeof parsed.letter !== "string" || parsed.letter.trim().length < 100) {
    throw new Error("Mistral returned empty or missing variant letter");
  }
  return parsed;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function assertCompleteVariant(letter: string, floor = 140): number {
  const wordCount = countWords(letter);
  if (wordCount < floor) {
    throw new Error(`Mistral returned incomplete variant letter (${wordCount} words)`);
  }
  return wordCount;
}

function lengthRetryPrompt(wordCount: number, minWords: number, maxWords: number): string {
  const direction = wordCount < minWords
    ? `mit ${wordCount} Wörtern zu kurz`
    : `mit ${wordCount} Wörtern zu lang`;
  return `Der vorige Entwurf war ${direction}. Schreibe jetzt den vollständigen Brief neu. Zielfenster: ${minWords} bis ${maxWords} Wörter. Erhalte Anrede, Argumente, Forderung und Grußformel. Kein Teaser, keine Zusammenfassung, kein Auszug.`;
}

async function requestVariantCompletion(
  input: GenerateLetterVariantInput,
  maxTokens: number,
  label: string,
  retryInstruction?: string
) {
  return withMistralRetry(label, () =>
    mistral.chat.complete({
      model: MISTRAL_MODELS.letter,
      messages: [
        { role: "system", content: VARIANT_SYSTEM_PROMPT },
        { role: "user", content: buildVariantUserPrompt(input) },
        ...(retryInstruction ? [{ role: "user" as const, content: retryInstruction }] : []),
      ],
      responseFormat: { type: "json_object" },
      temperature: retryInstruction ? 0.25 : VARIANT_TEMPERATURE,
      maxTokens,
      frequencyPenalty: 0.25,
      presencePenalty: 0.15,
    }),
    input.rateLimitBudgetMs !== undefined ? { rateLimitBudgetMs: input.rateLimitBudgetMs } : {}
  );
}

export async function generateLetterVariant(
  input: GenerateLetterVariantInput
): Promise<GenerateLetterVariantResult> {
  const { lengthKey, minWords, maxWords, custom } = resolveTargetWindow(input);
  const maxTokens = Math.min(4500, Math.max(900, Math.ceil(maxWords * 2.6) + 400));
  const generationStart = Date.now();

  let response = await requestVariantCompletion(input, maxTokens, "generateLetterVariant:first");
  let lengthRetried = false;
  let parsed = parseVariantResponse(messageText(response.choices?.[0]?.message?.content));
  let letter = preserveLetterFrame(input.originalLetter, parsed.letter);
  let wordCount = countWords(letter);

  if (wordCount < minWords || wordCount > maxWords) {
    lengthRetried = true;
    response = await requestVariantCompletion(
      input,
      maxTokens,
      "generateLetterVariant:length-retry",
      lengthRetryPrompt(wordCount, minWords, maxWords)
    );
    parsed = parseVariantResponse(messageText(response.choices?.[0]?.message?.content));
    letter = preserveLetterFrame(input.originalLetter, parsed.letter);
    wordCount = countWords(letter);
  }

  letter = lowercaseAfterSalutation(letter);
  wordCount = assertCompleteVariant(letter, custom ? Math.floor(minWords * 0.7) : 140);
  const wordCountInRange = wordCount >= minWords && wordCount <= maxWords;

  if (!wordCountInRange) {
    console.warn("[generateLetterVariant] final word count still out of range", {
      wordCount,
      minWords,
      maxWords,
      lengthKey,
    });
  }

  return {
    letter,
    wordCount,
    model: MISTRAL_MODELS.letter,
    temperature: VARIANT_TEMPERATURE,
    generationMs: Date.now() - generationStart,
    lengthRetried,
    letterLength: lengthKey,
    targetMinWords: minWords,
    targetMaxWords: maxWords,
    wordCountInRange,
    preservationCheck: parsed.preservation_check?.trim(),
  };
}
