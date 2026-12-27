import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/lib/actions/selectPolitician", () => ({ selectPoliticianAction: jest.fn() }));
jest.mock("@/lib/actions/resendLetter", () => ({ resendLetterAction: jest.fn() }));
jest.mock("@/lib/actions/reportError", () => ({ reportErrorAction: jest.fn() }));

import { Step3Success } from "@/components/wizard/Step3Success";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import { lookupPLZ } from "@/lib/lookup/plzLookup";

function render(plz: string) {
  const { wahlkreisIds, politicians } = lookupPLZ(plz);
  return renderToStaticMarkup(
    React.createElement(
      LocaleProvider,
      null,
      React.createElement(Step3Success, {
        result: { disambiguationNeeded: true, politicians, multipleConstituencies: wahlkreisIds.length > 1 },
        wizardData: { plz, email: "test@example.org", issueText: "Ein bundespolitisches Anliegen" },
        recipients: politicians.map((p) => ({ ...p, kind: "mdb" as const })),
        selectedLevel: "Bund",
      } as unknown as React.ComponentProps<typeof Step3Success>)
    )
  );
}

describe("Step3Success: mehrere mögliche Wahlkreise", () => {
  it("wählt in München niemanden vor und verlinkt die amtliche Suche", () => {
    const html = render("81739");
    expect(html).toContain("mehrere Wahlkreise infrage");
    expect(html).toContain("https://www.bundestag.de/abgeordnete/wahlkreise");
    expect(html).not.toMatch(/role="radio"[^>]*aria-checked="true"/);
  });

  it("wählt auch dann niemanden vor, wenn nur einer der Wahlkreise ein MdB hat", () => {
    const html = render("40186");
    expect(html).toContain("mehrere Wahlkreise infrage");
    expect(html).toContain("https://www.bundestag.de/abgeordnete/wahlkreise");
    expect(html).not.toMatch(/role="radio"[^>]*aria-checked="true"/);
  });

  it("behält bei genau einem Wahlkreis die Vorauswahl ohne Suchlink", () => {
    const html = render("10997");
    expect(html).toMatch(/role="radio"[^>]*aria-checked="true"/);
    expect(html).not.toContain("https://www.bundestag.de/abgeordnete/wahlkreise");
  });
});
