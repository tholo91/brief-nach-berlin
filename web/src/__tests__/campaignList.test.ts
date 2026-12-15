import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, className }: { children: React.ReactNode; href: string; className?: string }) =>
    createElement("a", { href, className }, children),
}));

import { CampaignList } from "@/components/campaigns/CampaignList";
import type { CampaignListItem } from "@/components/campaigns/CampaignList";

const campaign: CampaignListItem = {
  slug: "beispiel-kampagne",
  title: "Beispielkampagne für gute Briefe",
  creatorName: "Initiative Bremen",
  logoPath: "initiative/logo.png",
  activatedAt: "2026-08-25T00:00:00.000Z",
  createdAt: "2026-08-20T00:00:00.000Z",
  letterCount: 0,
};

describe("CampaignList", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  });

  it("renders a shared campaign card with image, metadata, date, and link", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, { campaigns: [campaign] }),
    );

    expect(markup).toContain('href="/kampagne/beispiel-kampagne"');
    expect(markup).toContain("Beispielkampagne für gute Briefe");
    expect(markup).toContain("Anliegen von Initiative Bremen");
    expect(markup).toContain("25.08.2026");
    expect(markup).toContain("Öffnen");
    expect(markup).toContain("hidden shrink-0");
    expect(markup).toContain("sm:inline");
    expect(markup).toContain("min-w-0");
    expect(markup).toContain("w-full max-w-full");
    expect(markup).toContain("background-size:contain");
    expect(markup).toContain("background-origin:border-box");
    expect(markup).toContain("Logo oder Bild von Initiative Bremen");
    expect(markup).toContain("whitespace-nowrap");
    expect(markup).not.toMatch(/\d Briefe/);
  });

  it("keeps the initial fallback when no image exists", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, {
        campaigns: [{ ...campaign, logoPath: null, creatorName: null }],
      }),
    );

    expect(markup).toContain(">B<");
    expect(markup).not.toContain("background-image");
    expect(markup).toContain("25.08.2026");
  });

  it("shows the exact letter count after the title once it exceeds 20", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, {
        campaigns: [{ ...campaign, title: "AfD vor Gericht", letterCount: 1234 }],
      }),
    );

    expect(markup).toContain("AfD vor Gericht");
    expect(markup).toContain("1.234 Briefe");
    expect(markup).toContain("text-warmgrau/55");
  });

  it("hides the letter count up to 20 letters", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, {
        campaigns: [{ ...campaign, letterCount: 20 }],
      }),
    );

    expect(markup).not.toContain("20 Briefe");
  });

  it("keeps long titles and creator names on controlled single lines", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, {
        campaigns: [
          {
            ...campaign,
            title: "Ein sehr langer Kampagnentitel, der am Ende gekürzt wird",
            creatorName: "Eine sehr lange Initiative mit einem Namen, der gekürzt wird",
          },
        ],
      }),
    );

    expect(markup).toContain("truncate");
    expect(markup).toContain("whitespace-nowrap");
    expect(markup).toContain('class="min-w-0"');
    expect(markup).toContain("grid w-full min-w-0");
  });

  it("renders two columns with wrapping titles and no Öffnen label", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, { campaigns: [campaign], columns: 2 }),
    );

    expect(markup).toContain("sm:grid-cols-2");
    expect(markup).toContain("line-clamp-2");
    expect(markup).not.toContain("Öffnen");
  });

  it("renders the configured empty state", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignList, {
        campaigns: [],
        emptyMessage: "Keine Kampagnen",
      }),
    );

    expect(markup).toContain("Keine Kampagnen");
  });
});
