import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

jest.mock("@/lib/actions/selectPolitician", () => ({ selectPoliticianAction: jest.fn() }));
jest.mock("@/lib/actions/resendLetter", () => ({ resendLetterAction: jest.fn() }));
jest.mock("@/lib/actions/reportError", () => ({ reportErrorAction: jest.fn() }));

import { Step3Success } from "@/components/wizard/Step3Success";
import { LocaleProvider } from "@/components/i18n/LocaleProvider";
import type { MdbRecipient } from "@/lib/lookup/rathausRecipient";
import type { AdoptiveBundestagSuggestion } from "@/lib/lookup/adoptiveBundestag";

function mdb(id: number, direct: boolean): MdbRecipient {
  return {
    kind: "mdb",
    id,
    politicianId: id + 100,
    firstName: direct ? "Direkt" : "Liste",
    lastName: "Person",
    title: null,
    party: direct ? "SPD" : "CDU",
    wahlkreisId: 54,
    wahlkreisName: "Bremen I",
    level: "Bund",
    postalAddress: "Platz der Republik 1, 11011 Berlin",
    isDirect: direct,
    abgeordnetenwatchUrl: null,
  };
}

function render(
  recipients: MdbRecipient[],
  extra: {
    adoptiveBundestag?: AdoptiveBundestagSuggestion;
    campaign?: { slug: string };
  } = {}
) {
  return renderToStaticMarkup(
    React.createElement(
      LocaleProvider,
      null,
      React.createElement(Step3Success, {
        result: {
          disambiguationNeeded: true,
          politicians: recipients,
          ...(extra.adoptiveBundestag ? { adoptiveBundestag: extra.adoptiveBundestag } : {}),
        },
        wizardData: {
          plz: recipients.length ? "28195" : "29216",
          email: "test@example.org",
          issueText: "Ein bundespolitisches Anliegen",
          ...(extra.campaign ? { campaign: extra.campaign } : {}),
        } as never,
        recipients,
        selectedLevel: "Bund",
      })
    )
  );
}

describe("Step3Success — alternative Empfängerwahl", () => {
  it("wählt nur das Direktmandat automatisch vor", () => {
    const html = render([mdb(1, false), mdb(2, true)]);
    expect(html).toMatch(/aria-checked="true"[^>]*>[\s\S]*Direktmandat/);
    expect(html).toContain("Lieber einer anderen Person im Bundestag schreiben?");
  });

  it("wählt ein reines Listen-MdB nicht automatisch vor", () => {
    const html = render([mdb(1, false)]);
    expect(html).toContain('aria-checked="false"');
    expect(html).not.toContain('aria-checked="true"');
  });

  it("lässt auch bei ausschließlich lokaler AfD-Vertretung die freie Suche offen", () => {
    const html = render([{ ...mdb(1, true), party: "AfD" }]);
    expect(html).toContain("AfD");
    expect(html).toContain("Lieber einer anderen Person im Bundestag schreiben?");
  });

  it("öffnet bei null lokalen MdBs die Suche und zeigt den Notfallpfad", () => {
    const html = render([]);
    expect(html).toContain("Bundesweit suchen");
    expect(html).toContain("Nicht aus deinem Wahlkreis");
    expect(html).toContain("Ohne Person fortfahren");
    expect(html).not.toContain("id: -1");
  });

  function adoptive(reason: "afd_only" | "no_mdb"): AdoptiveBundestagSuggestion {
    return {
      reason,
      politicians: [
        { ...mdb(11, true), wahlkreisId: 56, wahlkreisName: "Nachbar Eins", firstName: "Anna", lastName: "Nachbarin" },
        { ...mdb(12, true), wahlkreisId: 57, wahlkreisName: "Nachbar Zwei", firstName: "Bernd", lastName: "Nachbar" },
        { ...mdb(13, false), wahlkreisId: 57, wahlkreisName: "Nachbar Zwei", firstName: "Carla", lastName: "Dritte" },
      ],
    };
  }

  it("Fall A: zeigt zugeklappten, parteineutralen Adoptiv-Hinweis mit inertem Inhalt", () => {
    const html = render([{ ...mdb(1, true), party: "AfD" }], {
      adoptiveBundestag: adoptive("afd_only"),
    });
    const toggle =
      "In deinem Wahlkreis sitzen nur Abgeordnete einer Partei. Lieber jemandem aus dem Nachbarwahlkreis schreiben?";
    expect(html).toContain(toggle);
    expect(html).toMatch(/aria-expanded="false"[^>]*>\s*<span>In deinem Wahlkreis/);
    expect(html).toMatch(/inert=""/);
    expect(html).toContain("Das ist nicht direkt dein Wahlkreis, aber");
    expect(html).toContain("Anna Nachbarin");
    expect(html).toContain("Bernd Nachbar");
    expect(html).toContain("Carla Dritte");
    expect(toggle).not.toMatch(/AfD/);
  });

  it("Fall B: zeigt den Block offen, darunter bundesweite Suche und Notfallpfad", () => {
    const html = render([], { adoptiveBundestag: adoptive("no_mdb") });
    expect(html).toContain("Abgeordnete aus deiner Nachbarschaft");
    expect(html).toContain("Das ist nicht direkt dein Wahlkreis, aber");
    expect(html).toContain("Anna Nachbarin");
    expect(html).not.toContain("In deinem Wahlkreis sitzen nur Abgeordnete einer Partei");
    expect(html).not.toMatch(/inert=""/);
    expect(html.indexOf("Anna Nachbarin")).toBeLessThan(html.indexOf("Bundesweit suchen"));
    expect(html).toContain("Ohne Person fortfahren");
  });

  it("zeigt bei Kampagnen keinen Adoptiv-Block", () => {
    const html = render([], {
      adoptiveBundestag: adoptive("no_mdb"),
      campaign: { slug: "test-kampagne" },
    });
    expect(html).not.toContain("Nachbarwahlkreis");
    expect(html).not.toContain("Anna Nachbarin");
  });

  it("ohne Adoptiv-Vorschlag erscheint kein Hinweis", () => {
    const html = render([mdb(1, true)]);
    expect(html).not.toContain("Nachbarwahlkreis");
  });
});
