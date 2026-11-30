import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    createElement("a", { href }, children),
}));

import {
  REPEAT_HINT_WINDOW_MS,
  browserStorage,
  canShowRepeatLetterHint,
  hintAlreadyAsked,
  markHintAsked,
  setMarker,
  shouldRecordRepeatLetterMarker,
  shouldShowHint,
  type StorageLike,
} from "@/lib/repeatLetterHint";
import { RepeatLetterHintDialog } from "@/components/wizard/RepeatLetterHintDialog";

function mapStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

const throwingStorage: StorageLike = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

describe("canShowRepeatLetterHint", () => {
  const eligible = {
    locale: "de",
    hasCampaign: false,
    isYouth: false,
    wasAlreadyAsked: false,
    hasRecentLetter: true,
  };

  it("allows only a German adult in the normal flow with a recent letter", () => {
    expect(canShowRepeatLetterHint(eligible)).toBe(true);
  });

  it.each([
    ["English", { locale: "en" }],
    ["Turkish", { locale: "tr" }],
    ["campaign", { hasCampaign: true }],
    ["youth", { isYouth: true }],
    ["already asked in this tab", { wasAlreadyAsked: true }],
    ["no recent letter", { hasRecentLetter: false }],
  ])("rejects %s visitors", (_reason, override) => {
    expect(canShowRepeatLetterHint({ ...eligible, ...override })).toBe(false);
  });
});

describe("shouldRecordRepeatLetterMarker", () => {
  it("allows a normal adult letter", () => {
    expect(
      shouldRecordRepeatLetterMarker({
        isYouth: false,
        hasCampaign: false,
        isPdfDelivery: false,
      }),
    ).toBe(true);
  });

  it.each([
    ["youth", { isYouth: true }],
    ["campaign", { hasCampaign: true }],
    ["PDF delivery", { isPdfDelivery: true }],
  ])("does not mark %s letters", (_reason, override) => {
    expect(
      shouldRecordRepeatLetterMarker({
        isYouth: false,
        hasCampaign: false,
        isPdfDelivery: false,
        ...override,
      }),
    ).toBe(false);
  });
});

describe("setMarker", () => {
  it("writes exactly one key with a digits-only timestamp value", () => {
    const storage = mapStorage();
    setMarker(storage, NOW);
    expect(storage.map.size).toBe(1);
    const [value] = Array.from(storage.map.values());
    expect(value).toMatch(/^\d+$/);
    expect(value).toBe(String(NOW));
  });

  it("does not throw for null or throwing storage", () => {
    expect(() => setMarker(null, NOW)).not.toThrow();
    expect(() => setMarker(throwingStorage, NOW)).not.toThrow();
  });
});

describe("shouldShowHint", () => {
  it("is true for a marker 1 hour and 47h59m old", () => {
    const a = mapStorage();
    setMarker(a, NOW - HOUR);
    expect(shouldShowHint(a, NOW)).toBe(true);
    const b = mapStorage();
    setMarker(b, NOW - (REPEAT_HINT_WINDOW_MS - 60 * 1000));
    expect(shouldShowHint(b, NOW)).toBe(true);
  });

  it("is false at exactly 48h, older, missing, non-numeric or in the future", () => {
    const exact = mapStorage();
    setMarker(exact, NOW - REPEAT_HINT_WINDOW_MS);
    expect(shouldShowHint(exact, NOW)).toBe(false);

    const old = mapStorage();
    setMarker(old, NOW - REPEAT_HINT_WINDOW_MS - HOUR);
    expect(shouldShowHint(old, NOW)).toBe(false);

    expect(shouldShowHint(mapStorage(), NOW)).toBe(false);

    const junk = mapStorage();
    junk.setItem("bnb-last-letter-at", "gestern");
    expect(shouldShowHint(junk, NOW)).toBe(false);

    const future = mapStorage();
    setMarker(future, NOW + HOUR);
    expect(shouldShowHint(future, NOW)).toBe(false);
  });

  it("is false for null or throwing storage", () => {
    expect(shouldShowHint(null, NOW)).toBe(false);
    expect(shouldShowHint(throwingStorage, NOW)).toBe(false);
  });
});

describe("hintAlreadyAsked / markHintAsked", () => {
  it("is false on a fresh store and true after markHintAsked", () => {
    const session = mapStorage();
    expect(hintAlreadyAsked(session)).toBe(false);
    markHintAsked(session);
    expect(hintAlreadyAsked(session)).toBe(true);
  });

  it("survives null and throwing stores", () => {
    expect(hintAlreadyAsked(null)).toBe(false);
    expect(hintAlreadyAsked(throwingStorage)).toBe(false);
    expect(() => markHintAsked(null)).not.toThrow();
    expect(() => markHintAsked(throwingStorage)).not.toThrow();
  });
});

describe("browserStorage", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

  afterEach(() => {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete (globalThis as { window?: unknown }).window;
  });

  it("returns null when window is undefined", () => {
    expect(typeof window).toBe("undefined");
    expect(browserStorage("local")).toBeNull();
    expect(browserStorage("session")).toBeNull();
  });

  it("returns null when the storage getter throws", () => {
    const fakeWindow = {};
    Object.defineProperty(fakeWindow, "localStorage", {
      get() {
        throw new Error("denied");
      },
    });
    Object.defineProperty(fakeWindow, "sessionStorage", {
      get() {
        throw new Error("denied");
      },
    });
    Object.defineProperty(globalThis, "window", { value: fakeWindow, configurable: true, writable: true });
    expect(browserStorage("local")).toBeNull();
    expect(browserStorage("session")).toBeNull();
  });

  it("returns the storage object when available", () => {
    const local = mapStorage();
    const session = mapStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: local, sessionStorage: session },
      configurable: true,
      writable: true,
    });
    expect(browserStorage("local")).toBe(local);
    expect(browserStorage("session")).toBe(session);
  });
});

describe("RepeatLetterHintDialog markup", () => {
  const html = renderToStaticMarkup(
    createElement(RepeatLetterHintDialog, {
      onAdapt: jest.fn(),
      onContinue: jest.fn(),
      onDismiss: jest.fn(),
    }),
  );

  it("links to /brief/anpassen and offers the second path", () => {
    expect(html).toContain('href="/brief/anpassen"');
    expect(html).toContain("Hast du gerade schon einen Brief geschrieben?");
    expect(html).toContain("Neuen Brief schreiben");
  });

  it("has a labelled close control and aria-labelledby pointing at the title", () => {
    expect(html).toContain('aria-label="Schließen"');
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(labelledBy).toBeTruthy();
    expect(html).toContain(`id="${labelledBy}"`);
  });

  it("contains no em dash, en dash or standalone wir", () => {
    expect(html).not.toMatch(/[–—]/);
    expect(html).not.toMatch(/\bwir\b/i);
  });
});
