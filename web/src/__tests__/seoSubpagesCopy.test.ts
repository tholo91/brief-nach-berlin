jest.mock("@/lib/mistral", () => ({}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt }: { src: string; alt?: string }) => {
    const { createElement } = jest.requireActual("react");
    return createElement("img", { src, alt });
  },
}));
jest.mock("@/components/MdbLookupCard", () => ({ MdbLookupCard: () => null }));
jest.mock("@/components/BpaCallScript", () => ({ BpaCallScript: () => null }));
jest.mock("@/components/MdbContactContext", () => ({
  MdbContactProvider: ({ children }: { children: unknown }) => children,
}));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Metadata } from "next";
import * as AbgeordnetenPage from "@/app/(site)/abgeordneten-schreiben/page";

const DASHES = /[–—]/;

type PageModule = { default: () => React.ReactElement; metadata: Metadata };

function render(mod: PageModule): string {
  return renderToStaticMarkup(createElement(mod.default));
}

function keywordTitle(metadata: Metadata): string {
  return String(metadata.title).split(" | ")[0];
}

function expectSnippetLimits(metadata: Metadata) {
  const title = String(metadata.title);
  const description = String(metadata.description);
  expect(keywordTitle(metadata).length).toBeLessThanOrEqual(50);
  expect(title.length).toBeLessThanOrEqual(70);
  expect(description.length).toBeLessThanOrEqual(155);
  expect(title).not.toMatch(DASHES);
  expect(description).not.toMatch(DASHES);
}

describe("/abgeordneten-schreiben", () => {
  const mod = AbgeordnetenPage as unknown as PageModule;

  it("promises the Anrede in title and description within snippet limits", () => {
    expect(keywordTitle(mod.metadata)).toBe("Brief an Abgeordnete: Anrede für MdB und MdL");
    expect(String(mod.metadata.description)).toMatch(/^Anrede im Brief an MdB, MdL oder Stadtrat/);
    expectSnippetLimits(mod.metadata);
  });

  it("renders the Anrede section, FAQ item and campaign link without dashes", () => {
    const html = render(mod);
    expect(html).toContain('id="anrede"');
    expect(html).toContain("Herrn Vorname Nachname MdB");
    expect(html).toContain("Sehr geehrte Damen und Herren");
    expect(html).toContain("MdHB");
    expect(html).toContain("Wie lautet die Anrede für einen MdB oder MdL?");
    expect(html).toContain('href="/kampagne-starten"');
    expect(html).toContain('href="#anrede"');
    expect(html).not.toMatch(DASHES);
  });
});
