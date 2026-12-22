import { renderToStaticMarkup } from "react-dom/server";
import GuidePage from "@/app/(site)/guide/page";
import TippsPage from "@/app/(site)/tipps/page";

jest.mock("next/server", () => ({ connection: jest.fn().mockResolvedValue(undefined) }));

describe("Porto in Guide und Tipps", () => {
  afterEach(() => jest.useRealTimers());

  it.each([
    ["2026-12-30T22:59:59Z", "0,95 Euro", false, "95 Cent"],
    ["2026-12-30T23:00:00Z", "0,95 Euro", true, "95 Cent"],
    ["2026-12-31T23:00:00Z", "1,15 Euro", false, "115 Cent"],
  ])("zeigt zum Zeitpunkt %s den gültigen Preis", async (date, price, announce, effort) => {
    jest.useFakeTimers().setSystemTime(new Date(date));

    const guide = renderToStaticMarkup(await GuidePage());
    const tips = renderToStaticMarkup(await TippsPage());
    expect(guide).toContain(`5 Minuten und ${effort}`);

    for (const html of [guide, tips]) {
      const scripts = [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)];
      const faq = scripts.map(([, json]) => JSON.parse(json)).find((data) => data["@type"] === "FAQPage");
      const answer = faq.mainEntity.find((entry: { name: string }) =>
        /was kostet/i.test(entry.name),
      ).acceptedAnswer.text;
      const visible = html.replace(/<script[^>]*>.*?<\/script>/g, "");

      for (const text of [answer, visible]) {
        expect(text).toContain(price);
        expect(text.includes("Ab dem 1. Januar 2027 kostet er 1,15 Euro.")).toBe(announce);
        if (!announce) expect(text).not.toContain(price === "0,95 Euro" ? "1,15 Euro" : "0,95 Euro");
      }
    }
  });
});
