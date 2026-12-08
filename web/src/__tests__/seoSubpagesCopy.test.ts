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
import * as BesuchPage from "@/app/(site)/bundestag-besuch-kostenlos/page";
import * as LohntSichPage from "@/app/(site)/lohnt-sich-brief-an-politiker/page";
import * as WerDarfPage from "@/app/(site)/wer-darf-mdb-schreiben/page";

const DASHES = /[\u2013\u2014]/;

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

describe("/wer-darf-mdb-schreiben", () => {
  const mod = WerDarfPage as unknown as PageModule;

  it("answers both chancellor questions in title and description within snippet limits", () => {
    expect(keywordTitle(mod.metadata)).toBe("Wer darf dem Bundeskanzler oder MdB schreiben?");
    const description = String(mod.metadata.description);
    expect(description).toContain("Bundeskanzler");
    expect(description).toContain("MdB sein");
    expectSnippetLimits(mod.metadata);
  });

  it("renders the Kanzler section, FAQ items, sources and no dashes", () => {
    const html = render(mod);
    expect(html).toContain('id="bundeskanzler"');
    expect(html).toContain("Kann man dem Bundeskanzler einen Brief schreiben?");
    expect(html).toContain("Muss der Bundeskanzler MdB sein?");
    expect(html).toContain("Muss der Bundeskanzler Mitglied des Bundestags sein?");
    expect(html).toContain("Art. 63");
    expect(html).toContain("Kiesinger");
    expect(html).toContain("Willy-Brandt-Straße 1, 10557 Berlin");
    expect(html).toContain('href="/schreib-merz"');
    expect(html).toContain('href="#bundeskanzler"');
    expect(html).toContain('href="https://www.gesetze-im-internet.de/gg/art_63.html"');
    expect(html).not.toMatch(DASHES);
  });
});

describe("/bundestag-besuch-kostenlos", () => {
  const mod = BesuchPage as unknown as PageModule;

  it("leads with BPA-Fahrt nach Berlin within snippet limits", () => {
    expect(keywordTitle(mod.metadata)).toBe("BPA-Fahrt nach Berlin: kostenlos in den Bundestag");
    expect(String(mod.metadata.description)).toMatch(/^BPA-Fahrt nach Berlin/);
    expectSnippetLimits(mod.metadata);
  });

  it("uses Berlinfahrt and links teachers and students without dashes", () => {
    const html = render(mod);
    expect(html).toContain("Berlinfahrt");
    expect(html).toContain('href="/unterricht"');
    expect(html).toContain('href="/schule"');
    expect(html).not.toMatch(DASHES);
  });
});

describe("/lohnt-sich-brief-an-politiker", () => {
  const mod = LohntSichPage as unknown as PageModule;

  it("links /stats as evidence without dashes", () => {
    const html = render(mod);
    expect(html).toContain('href="/stats"');
    expect(html).not.toMatch(DASHES);
  });
});
