jest.mock("@/lib/mistral", () => ({}));
jest.mock("@/lib/campaigns/repository", () => ({
  getPublicCampaignBySlug: jest.fn(),
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({ children, href }: { children: React.ReactNode; href: string }) =>
      createElement("a", { href }, children),
  };
});

import { renderToStaticMarkup } from "react-dom/server";
import PruefungsverfahrenPage, { metadata } from "@/app/(site)/pruefungsverfahren/page";
import sitemap from "@/app/sitemap";
import {
  PRUEFUNGSVERFAHREN_SLUGS,
  resolvePruefungsverfahren,
} from "@/lib/campaigns/pruefungsverfahren";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

const INNENMINISTER = "/kampagne/pruefungsverfahren-dobrindt";
const BUNDESRAT = "/kampagne/pruefungsverfahren-bundesrat";

describe("resolvePruefungsverfahren", () => {
  it.each([undefined, "", "   "])("returns empty for %p", (raw) => {
    expect(resolvePruefungsverfahren(raw)).toEqual({ status: "empty" });
  });

  it.each(["1234", "abcde", "101155", ["10115", "28195"]])(
    "returns invalid for %p",
    (raw) => {
      expect(resolvePruefungsverfahren(raw)).toEqual({ status: "invalid" });
    },
  );

  it("trims surrounding spaces", () => {
    expect(resolvePruefungsverfahren(" 10115 ")).toEqual(
      resolvePruefungsverfahren("10115"),
    );
  });

  it.each(["99999", "00000"])("returns unknown for %s", (plz) => {
    expect(resolvePruefungsverfahren(plz)).toEqual({ status: "unknown", plz });
  });

  it("offers both routes in order for Berlin", () => {
    expect(resolvePruefungsverfahren("10115")).toEqual({
      status: "ok",
      plz: "10115",
      bundeslandKey: "BE",
      bundeslandName: "Berlin",
      ownStateExcluded: false,
      routes: [
        { key: "innenminister", href: `${INNENMINISTER}?plz=10115` },
        { key: "bundesrat", href: `${BUNDESRAT}?plz=10115` },
      ],
    });
  });

  it("offers both routes for Bremen", () => {
    const result = resolvePruefungsverfahren("28195");
    expect(result).toMatchObject({ status: "ok", bundeslandKey: "HB", ownStateExcluded: false });
    if (result.status === "ok") expect(result.routes).toHaveLength(2);
  });

  it.each(["39104", "06108"])("offers both routes in Sachsen-Anhalt and flags the own Land: %s", (plz) => {
    expect(resolvePruefungsverfahren(plz)).toEqual({
      status: "ok",
      plz,
      bundeslandKey: "ST",
      bundeslandName: "Sachsen-Anhalt",
      ownStateExcluded: true,
      routes: [
        { key: "innenminister", href: `${INNENMINISTER}?plz=${plz}` },
        { key: "bundesrat", href: `${BUNDESRAT}?plz=${plz}` },
      ],
    });
  });

  it("exposes the fixed campaign slugs", () => {
    expect(PRUEFUNGSVERFAHREN_SLUGS).toEqual({
      innenminister: "pruefungsverfahren-dobrindt",
      bundesrat: "pruefungsverfahren-bundesrat",
    });
  });
});

describe("/pruefungsverfahren page", () => {
  const DASHES = /[\u2013\u2014]/;
  const getPublicCampaign = jest.mocked(getPublicCampaignBySlug);
  const openCampaign = {
    endsAt: null,
    logoPath: null,
  } as NonNullable<Awaited<ReturnType<typeof getPublicCampaignBySlug>>>;

  beforeEach(() => {
    getPublicCampaign.mockReset().mockResolvedValue(openCampaign);
  });

  async function render(searchParams: { [key: string]: string | string[] | undefined } = {}) {
    return renderToStaticMarkup(
      await PruefungsverfahrenPage({ searchParams: Promise.resolve(searchParams) }),
    );
  }

  const states: Array<[string, { [key: string]: string | string[] | undefined }]> = [
    ["no input", {}],
    ["Berlin", { plz: "10115" }],
    ["Sachsen-Anhalt", { plz: "39104" }],
    ["unknown", { plz: "99999" }],
    ["invalid", { plz: "1234" }],
  ];

  it("shows facts and the form, but no results or errors without input", async () => {
    const html = await render();
    expect(html).toContain("Zwölf Länder");
    expect(html).toContain('name="plz"');
    expect(html).not.toContain("/kampagne/");
    expect(html).not.toContain('role="alert"');
  });

  it("shows both campaign links and the Bundesland for a normal PLZ", async () => {
    const html = await render({ plz: "10115" });
    expect(html).toContain('href="/kampagne/pruefungsverfahren-dobrindt?plz=10115"');
    expect(html).toContain('href="/kampagne/pruefungsverfahren-bundesrat?plz=10115"');
    expect(html).toContain("Berlin");
    expect(html).toContain("Brief an A. Dobrindt (Bundesinnenminister)");
    expect(html).toContain("Wem willst du schreiben?");
    expect(html).toContain("Schreib einen Brief mit deiner Meinung!");
  });

  it.each([null, { ...openCampaign, endsAt: "2000-01-01T00:00:00Z" }])(
    "holds both links until both campaigns are open (%p)",
    async (bundesratCampaign) => {
      getPublicCampaign.mockImplementation(async (slug) =>
        slug === PRUEFUNGSVERFAHREN_SLUGS.bundesrat ? bundesratCampaign : openCampaign,
      );
      const html = await render({ plz: "10115" });
      expect(html).toContain("Die Briefvorlagen sind noch in Vorbereitung.");
      expect(html).toContain("Berlin");
      expect(html).not.toContain('href="/kampagne/');
    },
  );

  it("gives Sachsen-Anhalt both links with a hint about the other Länder", async () => {
    const html = await render({ plz: "39104" });
    expect(html).toContain('href="/kampagne/pruefungsverfahren-dobrindt?plz=39104"');
    expect(html).toContain('href="/kampagne/pruefungsverfahren-bundesrat?plz=39104"');
    expect(html).toContain("Sachsen-Anhalt");
    expect(html).toContain("Brief an eine andere Landesregierung");
    expect(html).toContain(
      "Die Landesregierung hat im Bundesrat gegen den Beschluss gestimmt. Du kannst dem Bundesinnenminister oder einer anderen Landesregierung schreiben.",
    );
    expect(html).not.toContain("Brief an deine Landesregierung");
    expect(html.indexOf("gegen den Beschluss")).toBeLessThan(html.indexOf('href="/kampagne/'));
  });

  it("keeps the normal labels for a Berlin PLZ", async () => {
    const html = await render({ plz: "10115" });
    expect(html).toContain("Brief an deine Landesregierung");
    expect(html).toContain("Wem willst du schreiben?");
    expect(html).not.toContain("Brief an eine andere Landesregierung");
  });

  it("shows a friendly error for an unknown PLZ", async () => {
    const html = await render({ plz: "99999" });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Diese Postleitzahl finde ich nicht.");
    expect(html).not.toContain("/kampagne/");
  });

  it("shows the format error for a malformed PLZ and keeps the input", async () => {
    const html = await render({ plz: "1234" });
    expect(html).toContain("Bitte gib eine gültige 5-stellige Postleitzahl ein.");
    expect(html).toContain('value="1234"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="plz-fehler"');
    expect(html).toContain('id="plz-fehler"');
    expect(html).not.toContain("/kampagne/");
  });

  it("has an accessible PLZ input", async () => {
    const html = await render();
    expect(html).toMatch(/<label[^>]*for="plz"[^>]*>Deine Postleitzahl<\/label>/);
    expect(html).toContain('inputMode="numeric"');
    expect(html).toContain('pattern="[0-9]{5}"');
    expect(html).toContain('maxLength="5"');
    expect(html).toContain("required");
    expect(html).toContain('autoComplete="postal-code"');
    expect(html).toContain('aria-label="Warum brauche ich meine Postleitzahl?"');
    expect(html).not.toContain("aria-describedby");
    expect(html).not.toContain("aria-invalid");
  });

  it.each(states)("passes the copy gates: %s", async (_label, searchParams) => {
    const html = await render(searchParams);
    expect(html).not.toMatch(DASHES);
    expect(html).toContain("AfD-Verbotsverfahren prüfen");
    expect(html).not.toMatch(/\b(wir|uns|unser\w*)\b/i);
    expect(html).not.toContain("Brief nach Berlin");
    expect(html).not.toMatch(/\b(CDU|CSU|SPD|FDP|BSW)\b|Grünen|Linke/);
    expect(html).toContain("Prüfung durch das Bundesverfassungsgericht");
    expect(html).toContain("18. Dezember 2026");
  });

  it("has snippet-safe metadata", () => {
    const title = String(metadata.title);
    const description = String(metadata.description);
    expect(title.split(" | ")[0].length).toBeLessThanOrEqual(50);
    expect(title.length).toBeLessThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(title).not.toMatch(DASHES);
    expect(description).not.toMatch(DASHES);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/pruefungsverfahren$/);
  });

  it("includes Article and FAQPage JSON-LD for the factual FAQ entries", async () => {
    const html = await render();
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('"@type":"FAQPage"');
    const questions = html.match(/"@type":"Question"/g) ?? [];
    expect(questions).toHaveLength(6);
  });

  it("is listed in the sitemap", () => {
    expect(sitemap().some((entry) => entry.url.endsWith("/pruefungsverfahren"))).toBe(true);
  });
});
