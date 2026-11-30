// Wiederholer-Hinweis: merkt sich im Browser nur, WANN zuletzt ein normaler
// Brief entstanden ist (ein Zeitstempel in Millisekunden). Kommt jemand
// innerhalb von 48 Stunden wieder, bietet der Wizard einmal pro Tab den Weg
// zu /brief/anpassen an, statt direkt einen zweiten Brief zu erzeugen.
//
// Im Browser liegen nur ein Zeitstempel und ein Tab-Flag. Brieftext, E-Mail,
// PLZ und Anliegen werden nicht gespeichert. Jeder Zugriff ist in try/catch
// gekapselt, weil Storage im Safari-Private-Mode oder bei gesperrten Cookies
// wirft. Der Hinweis darf den Wizard nie blockieren.

export const REPEAT_HINT_WINDOW_MS = 48 * 60 * 60 * 1000;

const MARKER_KEY = "bnb-last-letter-at";
const ASKED_KEY = "bnb-repeat-hint-asked";

export type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function canShowRepeatLetterHint(input: {
  locale: string;
  hasCampaign: boolean;
  isYouth: boolean;
  wasAlreadyAsked: boolean;
  hasRecentLetter: boolean;
}): boolean {
  return (
    input.locale === "de" &&
    !input.hasCampaign &&
    !input.isYouth &&
    !input.wasAlreadyAsked &&
    input.hasRecentLetter
  );
}

export function shouldRecordRepeatLetterMarker(input: {
  isYouth: boolean;
  hasCampaign: boolean;
  isPdfDelivery: boolean;
}): boolean {
  return !input.isYouth && !input.hasCampaign && !input.isPdfDelivery;
}

export function browserStorage(kind: "local" | "session"): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return (kind === "local" ? window.localStorage : window.sessionStorage) ?? null;
  } catch {
    return null;
  }
}

export function setMarker(storage: StorageLike | null, now: number): void {
  try {
    storage?.setItem(MARKER_KEY, String(now));
  } catch {
    // Storage nicht verfügbar -> kein Hinweis beim nächsten Mal, mehr nicht.
  }
}

export function shouldShowHint(storage: StorageLike | null, now: number): boolean {
  try {
    const raw = storage?.getItem(MARKER_KEY);
    if (!raw) return false;
    const marker = Number(raw);
    if (!Number.isFinite(marker)) return false;
    const age = now - marker;
    return age >= 0 && age < REPEAT_HINT_WINDOW_MS;
  } catch {
    return false;
  }
}

export function hintAlreadyAsked(session: StorageLike | null): boolean {
  try {
    return session?.getItem(ASKED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markHintAsked(session: StorageLike | null): void {
  try {
    session?.setItem(ASKED_KEY, "1");
  } catch {
    // ignorieren
  }
}
