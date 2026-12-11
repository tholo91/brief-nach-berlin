/**
 * Erkennt, ob jemand im Anliegen-Feld schon einen fertigen Brief eingetippt hat.
 * Bewusst klein: lange Texte mit mindestens zwei verschiedenen Brief-Markern.
 * "ich bitte" ist kein Marker, es kommt in normalen Anliegen häufig vor.
 */
export const FINISHED_LETTER_MIN_CHARS = 600;
export const FINISHED_LETTER_MIN_MARKERS = 2;

const LETTER_MARKERS: RegExp[] = [
  /\bsehr geehrte[rn]?\b/i,
  /\bliebe[rn]?\s+(frau|herr)\b/i,
  /\bmit freundlichen gr(ü|ue)(ß|ss)en\b/i,
  /\bhochachtungsvoll\b/i,
  /\bwende ich mich an sie\b/i,
  /\bich schreibe ihnen\b/i,
];

export function looksLikeFinishedLetter(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < FINISHED_LETTER_MIN_CHARS) return false;
  const hits = LETTER_MARKERS.filter((marker) => marker.test(trimmed)).length;
  return hits >= FINISHED_LETTER_MIN_MARKERS;
}
