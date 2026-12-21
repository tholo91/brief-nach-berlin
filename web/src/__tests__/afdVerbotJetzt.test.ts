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
import AfdVerbotJetztPage, { metadata } from "@/app/(site)/afd-verbot-jetzt/page";
import sitemap from "@/app/sitemap";
import { AFD_VERBOT_JETZT_SLUGS } from "@/lib/campaigns/afdVerbotJetzt";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

describe("/afd-verbot-jetzt page", () => {
  const getPublicCampaign = jest.mocked(getPublicCampaignBySlug);
  const openCampaign = {
    endsAt: null,
    logoPath: null,
  } as NonNullable<Awaited<ReturnType<typeof getPublicCampaignBySlug>>>;

  beforeEach(() => {
    getPublicCampaign.mockReset().mockResolvedValue(openCampaign);
  });

  async function render() {
    return renderToStaticMarkup(await AfdVerbotJetztPage());
  }

  it("exposes the fixed campaign slugs", () => {
    expect(AFD_VERBOT_JETZT_SLUGS).toEqual({
      innenminister: "afd-verbot-jetzt-dobrindt",
      bundesrat: "afd-verbot-jetzt-bundesrat",
    });
  });

  it("links both new campaigns and only those", async () => {
    const html = await render();
    expect(html).toContain('href="/kampagne/afd-verbot-jetzt-dobrindt"');
    expect(html).toContain('href="/kampagne/afd-verbot-jetzt-bundesrat"');
    expect(html).not.toContain("/kampagne/pruefungsverfahren");
    expect(getPublicCampaign.mock.calls.map(([slug]) => slug).sort()).toEqual([
      "afd-verbot-jetzt-bundesrat",
      "afd-verbot-jetzt-dobrindt",
    ]);
  });

  it.each([null, { ...openCampaign, endsAt: "2000-01-01T00:00:00Z" }])(
    "holds both links until both campaigns are open (%p)",
    async (campaign) => {
      getPublicCampaign.mockResolvedValueOnce(openCampaign).mockResolvedValueOnce(campaign as never);
      const html = await render();
      expect(html).not.toContain("/kampagne/");
      expect(html).toContain("noch in Vorbereitung");
    },
  );

  it("is noindex and canonical", () => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(String(metadata.alternates?.canonical)).toMatch(/\/afd-verbot-jetzt$/);
  });

  it("stays out of the sitemap while /pruefungsverfahren remains", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.some((url) => url.endsWith("/afd-verbot-jetzt"))).toBe(false);
    expect(urls.some((url) => url.endsWith("/pruefungsverfahren"))).toBe(true);
  });
  it("attributes the demands to the initiative and names Brief-nach-Berlin as the tool", async () => {
    const html = await render();
    expect(html).toContain("AfD-Verbot Jetzt!");
    expect(html).toContain("Die Forderungen kommen von der Initiative AfD-Verbot Jetzt!");
    expect(html).toContain("Brief-nach-Berlin");
    expect(html).toContain('href="https://afd-verbot.jetzt/de/offener-brief"');
    expect(html).toContain('href="https://afd-verbot.jetzt/de/abgeordnetentool"');
    expect(html).not.toContain('href="#empfaenger"');
    expect(html).toContain(">afd-verbot.jetzt<");
  });

  it("passes the copy gates", async () => {
    const html = await render();
    expect(html).not.toMatch(/[\u2013\u2014]/);
    expect(html).not.toMatch(/\b(wir|uns|unser\w*)\b/i);
    expect(html).not.toContain("Brief nach Berlin");
    expect(html).not.toMatch(/\b(CDU|CSU|SPD|FDP|BSW)\b|Grünen|Linke/);
    expect(html).not.toMatch(/nicht nur/i);
    expect(html).toContain("Bayern, Sachsen oder Hessen");
    expect(html).toContain("18. Dezember 2026");
  });

  it("has snippet-safe metadata and one FAQPage Question per FAQ entry", async () => {
    const title = String(metadata.title);
    const description = String(metadata.description);
    expect(title.split(" | ")[0].length).toBeLessThanOrEqual(50);
    expect(title.length).toBeLessThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(title).not.toMatch(/[\u2013\u2014]/);
    expect(description).not.toMatch(/[\u2013\u2014]/);
    expect(description).toContain("AfD-Verbot Jetzt!");
    const html = await render();
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('"@type":"FAQPage"');
    const jsonQuestions = html.match(/"@type":"Question"/g) ?? [];
    expect(jsonQuestions).toHaveLength(6);
    for (const heading of ["Wo kann ich weiterlesen?", "Wer steckt hinter dieser Seite?"]) {
      expect(html).toContain(heading);
    }
  });

  it("shows the initiative logo from the campaign bucket", async () => {
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    try {
      getPublicCampaign.mockResolvedValue({ ...openCampaign, logoPath: "afd-verbot-jetzt-dobrindt/logo.webp" });
      const html = await render();
      expect(html).toContain(
        "https://example.supabase.co/storage/v1/object/public/campaign-logos/afd-verbot-jetzt-dobrindt/logo.webp",
      );
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
    }
  });
});
