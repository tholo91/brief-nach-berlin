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
import { PRUEFUNGSVERFAHREN_SLUGS } from "@/lib/campaigns/pruefungsverfahren";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

describe("/pruefungsverfahren page", () => {
  const DASHES = /[\u2013\u2014]/;
  const getPublicCampaign = jest.mocked(getPublicCampaignBySlug);
  const openCampaign = {
    endsAt: null,
    logoPath: null,
    letterCount: 0,
  } as NonNullable<Awaited<ReturnType<typeof getPublicCampaignBySlug>>>;

  beforeEach(() => {
    getPublicCampaign.mockReset().mockResolvedValue(openCampaign);
  });

  async function render() {
    return renderToStaticMarkup(await PruefungsverfahrenPage());
  }

  it("exposes the fixed campaign slugs", () => {
    expect(PRUEFUNGSVERFAHREN_SLUGS).toEqual({
      innenminister: "pruefungsverfahren-dobrindt",
      bundesrat: "pruefungsverfahren-bundesrat",
      bundeskanzler: "pruefungsverfahren-merz",
    });
  });

  it("links all three recipients directly and shows their images", async () => {
    const html = await render();
    expect(html).toContain("An wen willst du schreiben?");
    expect(html).toContain('href="/kampagne/pruefungsverfahren-dobrindt"');
    expect(html).toContain('href="/kampagne/pruefungsverfahren-bundesrat"');
    expect(html).toContain('href="/kampagne/pruefungsverfahren-merz"');
    expect(html).toContain("karte-dobrindt.webp");
    expect(html).toContain("karte-landesregierung.webp");
    expect(html).toContain("karte-merz.webp");
    expect(html).not.toContain('name="plz"');
    expect(html).toContain("Zwölf Länder");
    expect(html).toContain("Schreib einen Brief mit deiner Meinung!");
  });

  it("shows the combined letter count beside the podcast", async () => {
    getPublicCampaign
      .mockResolvedValueOnce({ ...openCampaign, letterCount: 1200 })
      .mockResolvedValueOnce({ ...openCampaign, letterCount: 30 })
      .mockResolvedValueOnce({ ...openCampaign, letterCount: 4 });
    const html = await render();
    expect(html).toContain("Schon <strong>1.234 Briefe</strong> entstanden");
  });

  it("hides the count when one campaign is unavailable", async () => {
    getPublicCampaign.mockImplementation(async (slug) =>
      slug === PRUEFUNGSVERFAHREN_SLUGS.bundeskanzler ? null : { ...openCampaign, letterCount: 15 },
    );
    const html = await render();
    expect(html).not.toContain("Briefe</strong> entstanden");
  });

  it("tells readers they can also write to other Länder", async () => {
    const html = await render();
    expect(html).toContain("Bayern, Sachsen oder Hessen");
  });

  it.each([null, { ...openCampaign, endsAt: "2000-01-01T00:00:00Z" }])(
    "keeps both existing links when the Merz campaign is unavailable (%p)",
    async (campaign) => {
      getPublicCampaign.mockImplementation(async (slug) =>
        slug === PRUEFUNGSVERFAHREN_SLUGS.bundeskanzler ? campaign : openCampaign,
      );
      const html = await render();
      expect(html).toContain('href="/kampagne/pruefungsverfahren-dobrindt"');
      expect(html).toContain('href="/kampagne/pruefungsverfahren-bundesrat"');
      expect(html).not.toContain('href="/kampagne/pruefungsverfahren-merz"');
      expect(html).toContain("noch in Vorbereitung");
    },
  );

  it("passes the copy gates", async () => {
    const html = await render();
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
