import { splitTopCampaigns } from "@/lib/campaigns/display";

const make = (slug: string, letterCount: number) => ({ slug, letterCount });

describe("splitTopCampaigns", () => {
  it("zieht die vier größten nach oben und lässt den Rest in Reihenfolge", () => {
    const { top, rest } = splitTopCampaigns([
      make("neu", 3),
      make("c", 300),
      make("a", 3000),
      make("e", 40),
      make("b", 2000),
      make("d", 200),
    ]);
    expect(top.map((c) => c.slug)).toEqual(["a", "b", "c", "d"]);
    expect(rest.map((c) => c.slug)).toEqual(["neu", "e"]);
  });

  it("hebt Kampagnen unter der öffentlichen Schwelle nicht hervor", () => {
    const { top, rest } = splitTopCampaigns([make("klein", 20)]);
    expect(top).toEqual([]);
    expect(rest).toHaveLength(1);
  });
});
