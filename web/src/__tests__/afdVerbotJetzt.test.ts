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
});
