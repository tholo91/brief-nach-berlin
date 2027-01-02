import { track } from "@vercel/analytics";
import { classifyEntrySource, createFunnelReporter } from "@/lib/analytics/wizardFunnel";

jest.mock("@vercel/analytics", () => ({ track: jest.fn() }));
const trackMock = track as jest.Mock;
const own = "www.brief-nach-berlin.de";
const landing = "https://www.brief-nach-berlin.de/";

describe("classifyEntrySource", () => {
  it.each([
    ["https://www.google.com/", "google"],
    ["https://www.google.de/search?q=geheim", "google"],
    ["android-app://com.google.android.googlequicksearchbox/", "google"],
    ["https://mail.google.com/", "mail"],
    ["android-app://com.google.android.gm/", "mail"],
    ["https://email.t-online.de/", "mail"],
    ["https://www.ecosia.org/", "suche_andere"],
    ["https://l.instagram.com/", "instagram"],
    ["https://lm.facebook.com/", "facebook"],
    ["android-app://com.linkedin.android/", "linkedin"],
    ["https://go.bsky.app/", "social_andere"],
    ["https://mastodon.social/", "social_andere"],
    ["https://t.co/abc", "social_andere"],
    ["https://verein.innn.it/", "innn_it"],
    ["https://notgoogle.com/", "andere_seite"],
    ["https://marx.com/", "andere_seite"],
    ["https://brief-nach-berlin.de/guide", "intern"],
    ["", "ohne"],
    ["kaputt", "ohne"],
  ])("%s -> %s", (referrer, expected) => {
    expect(classifyEntrySource(referrer, landing, own)).toBe(expected);
  });

  it("erkennt Mail-Links und bekannte Partner an der Einstiegsadresse", () => {
    expect(classifyEntrySource("", `${landing}?utm_medium=email`, own)).toBe("mail");
    expect(classifyEntrySource("", `${landing}app?quelle=bundestag-im-o-ton`, own)).toBe("partner");
    expect(classifyEntrySource("", `${landing}app?quelle=marker@example.org`, own)).toBe("ohne");
  });
});

describe("createFunnelReporter", () => {
  beforeEach(() => {
    trackMock.mockReset();
    Object.assign(globalThis, {
      document: { referrer: "https://l.instagram.com/?u=GEHEIM" },
      window: { location: { href: `${landing}app?text=GEHEIM`, hostname: own } },
    });
  });
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).document;
    delete (globalThis as Record<string, unknown>).window;
  });

  it("meldet jeden Schritt einmal, mit fester Art und Herkunft", () => {
    const funnel = createFunnelReporter();
    funnel.start("kampagne", "kontakt");
    funnel.start("frei", "ton");
    funnel.report({ event: "wizard_kontakt" });
    funnel.report({ event: "wizard_kontakt" });
    funnel.report({ event: "wizard_ergebnis", ergebnis: "fehler_erzeugung" });
    funnel.report({ event: "wizard_ergebnis", ergebnis: "ok" });
    const base = { art: "kampagne", quelle: "instagram" };
    expect(trackMock.mock.calls).toEqual([
      ["wizard_start", { ...base, schritt: "kontakt" }],
      ["wizard_kontakt", base],
      ["wizard_ergebnis", { ...base, ergebnis: "fehler_erzeugung" }],
      ["wizard_ergebnis", { ...base, ergebnis: "ok" }],
    ]);
    expect(JSON.stringify(trackMock.mock.calls)).not.toContain("GEHEIM");
  });

  it("meldet nichts vor dem Start und stört nie den Brief", () => {
    const funnel = createFunnelReporter();
    funnel.report({ event: "wizard_kontakt" });
    expect(trackMock).not.toHaveBeenCalled();
    trackMock.mockImplementation(() => { throw new Error("blockiert"); });
    expect(() => funnel.start("jugend", "anliegen")).not.toThrow();
  });
});
