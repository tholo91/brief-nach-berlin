import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/lib/actions/selectPolitician", () => ({ selectPoliticianAction: jest.fn() }));
jest.mock("@/lib/actions/resendLetter", () => ({ resendLetterAction: jest.fn() }));
jest.mock("@/lib/actions/reportError", () => ({ reportErrorAction: jest.fn() }));

import { Step3Success } from "@/components/wizard/Step3Success";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import type { LevelRoutingContext } from "@/lib/types/wizard";

const head = (key: string) => getLandesregierungRecipient(key, "head")!;
const extras = (["BY", "SN", "HE"] as const).map((key) => ({
  recipient: head(key),
  selection: { kind: "landesregierung" as const, addressee: "head" as const, bundeslandKey: key },
}));

function routing(withOwn: boolean, withExtras: boolean): LevelRoutingContext {
  const own = head("BE");
  return {
    recommended: null,
    reasoning: null,
    byLevel: { Bund: [], Land: [], Kommune: [] },
    optionalByLevel: { Land: [] },
    coverage: {
      landSupported: true,
      kommuneSupported: false,
      stadtstaatEinheitsgemeinde: false,
      landAmbiguous: false,
      landWahlkreisIds: [],
      kommuneAmbiguous: false,
      kommuneBezirke: [],
    },
    bundeslandName: "Berlin",
    ortsname: "Berlin",
    coverageHint: null,
    ...(withOwn
      ? { campaignLandRecipient: { recipient: own, selection: { kind: "landesregierung" as const, addressee: "head" as const } } }
      : {}),
    ...(withExtras ? { campaignExtraLandRecipients: extras } : {}),
  };
}

function render(withOwn: boolean, withExtras: boolean) {
  return renderToStaticMarkup(
    React.createElement(
      LocaleProvider,
      null,
      React.createElement(Step3Success, {
        result: {
          disambiguationNeeded: true,
          politicians: [],
          levelRouting: routing(withOwn, withExtras),
        },
        wizardData: {
          plz: withOwn ? "10115" : "39104",
          email: "test@example.org",
          issueText: "Ein landespolitisches Anliegen",
          campaign: { slug: "pruefungsverfahren-bundesrat", title: "Prüfungsverfahren", targetLevel: "Land" },
        },
        recipients: [],
        selectedLevel: "Land",
      })
    )
  );
}

describe("Step3Success: Zusatz-Länder einer Landeskampagne", () => {
  it("zeigt das eigene Land vorausgewählt und die anderen Länder eingeklappt", () => {
    const html = render(true, true);
    expect(html).toContain("Dein Bundesland");
    expect(html).toMatch(/role="radio"[^>]*aria-checked="true"/);
    expect(html).not.toContain('aria-checked="false"');
    expect(html).toContain("An andere Länder schreiben");
    expect(html).toMatch(/aria-expanded="false"[^>]*>An andere Länder schreiben/);
    expect(html).not.toContain(head("BY").label);
    expect(html).not.toContain(head("SN").label);
    expect(html).toContain("Brief erstellen");
  });

  it("zeigt ohne eigenes Land (Sachsen-Anhalt) nur die Zusatz-Länder, ohne Vorauswahl und ohne CTA", () => {
    const html = render(false, true);
    expect(html).toContain("An welches Land willst du schreiben?");
    expect(html).toContain("Für dein Bundesland gibt es in dieser Kampagne keinen Brief.");
    for (const key of ["BY", "SN", "HE"] as const) {
      expect(html).toContain(head(key).label);
      expect(html).toContain(head(key).bundeslandName);
    }
    expect(html.split('role="radio"').length - 1).toBe(3);
    expect(html).not.toContain('aria-checked="true"');
    expect(html).not.toContain("An andere Länder schreiben");
    expect(html).not.toContain("Brief erstellen");
  });

  it("belässt eine Landeskampagne ohne Zusatz-Länder bei der festen Karte", () => {
    const html = render(true, false);
    expect(html).toContain("Fester Kampagnenempfänger");
    expect(html).not.toContain("An andere Länder schreiben");
    expect(html).not.toContain("Dein Bundesland");
    expect(html).not.toContain('role="radio"');
  });
});
