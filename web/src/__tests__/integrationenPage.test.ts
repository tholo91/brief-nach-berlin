jest.mock("@/lib/mistral", () => ({}));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Metadata } from "next";
import * as IntegrationenPage from "@/app/(site)/integrationen/page";
import sitemap from "@/app/sitemap";
import { APP_URL } from "@/lib/config";

const DASHES = /[–—]/;

type PageModule = { default: () => React.ReactElement; metadata: Metadata };

const mod = IntegrationenPage as unknown as PageModule;

describe("/integrationen", () => {
  it("keeps metadata within snippet limits without long dashes", () => {
    const title = String(mod.metadata.title);
    const description = String(mod.metadata.description);
    expect(title.split(" | ")[0].length).toBeLessThanOrEqual(50);
    expect(title.length).toBeLessThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(155);
    expect(title).not.toMatch(DASHES);
    expect(description).not.toMatch(DASHES);
  });

  it("renders the example link, contact mail and querlinks", () => {
    const html = renderToStaticMarkup(createElement(mod.default));
    expect(html).toContain("text=Ich%20will%20mehr%20Klimaschutz");
    expect(html).toContain("quelle=bundestag-im-o-ton");
    expect(html).toContain("Brief-nach-Berlin@posteo.de");
    expect(html).toContain('href="/andere-tools"');
  });

  it("uses no long dashes and no first-person plural", () => {
    const html = renderToStaticMarkup(createElement(mod.default));
    expect(html).not.toMatch(DASHES);
    expect(html).not.toMatch(/\b(wir|uns|unser\w*)\b/i);
  });

  it("is listed in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain(`${APP_URL}/integrationen`);
  });
});
