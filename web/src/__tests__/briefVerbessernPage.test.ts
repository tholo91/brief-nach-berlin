import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    createElement("a", { href }, children),
}));

import BriefVerbessernPage from "@/app/(site)/brief-verbessern/page";
import { FEEDBACK_HINT_BY_TAG } from "@/lib/improve/feedbackHints";

async function render(searchParams: { gruende?: string; notiz?: string } = {}) {
  const view = await BriefVerbessernPage({ searchParams: Promise.resolve(searchParams) });
  return renderToStaticMarkup(view);
}

describe("/brief-verbessern", () => {
  it("shows the in-app path before the prompt", async () => {
    const html = await render();
    const linkAt = html.indexOf('href="/brief/anpassen"');
    const promptAt = html.indexOf("Du hast große Erfahrung");
    expect(linkAt).toBeGreaterThan(-1);
    expect(promptAt).toBeGreaterThan(-1);
    expect(linkAt).toBeLessThan(promptAt);
    expect(html).toContain("Oder mit deiner eigenen KI");
  });

  it("states the new prompt rules and drops the old length rule", async () => {
    const html = await render();
    expect(html).toContain("200 bis 280 Wörter");
    expect(html).toContain("Anrede und Grußformel");
    expect(html).toMatch(/Erfinde nichts dazu:[^<]*Zahlen[^<]*Fakten[^<]*Ausschüsse[^<]*Positionen/);
    expect(html).toContain("Gib nur den fertigen Brief aus");
    expect(html).not.toContain("Verändere die Länge des Briefes möglichst wenig");
  });

  it("uses the reworded hints and fixes the closing sentence", async () => {
    const html = await render({ gruende: "klingt_nicht_nach_mir,mdb_passt_nicht" });
    expect(html).toContain("Sie-Form");
    expect(html).toContain("Anrede");
    expect(html).toContain("So sehe ich");
    expect(html).not.toContain("So sehen ich");
    expect(html).not.toContain("nicht förmlich");
    expect(html).not.toContain("ohne sie persönlich zu adressieren");
  });

  it("keeps dashes and wir out of the hint texts and the hint box", async () => {
    for (const value of Object.values(FEEDBACK_HINT_BY_TAG)) {
      expect(value).not.toMatch(/[–—]/);
      expect(value).not.toMatch(/\bwir\b/i);
    }
    const html = await render();
    const start = html.indexOf("Am schnellsten");
    const end = html.indexOf("Oder mit deiner eigenen KI");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const box = html.slice(start, end);
    expect(box).not.toMatch(/[–—]/);
    expect(box).not.toMatch(/\bwir\b/i);
  });
});
