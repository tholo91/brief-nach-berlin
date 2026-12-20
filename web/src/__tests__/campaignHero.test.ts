import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CampaignHero } from "@/components/campaigns/CampaignHero";

jest.mock("@/lib/actions/reportCampaign", () => ({
  reportCampaignAction: jest.fn(),
}));

jest.mock("@/components/campaigns/CampaignBackground", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  return {
    CampaignBackground: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

const mockIssueStarter = jest.fn((props: { initialPlz?: string }) => {
  void props;
  return null;
});
jest.mock("@/components/campaigns/CampaignIssueStarter", () => ({
  CampaignIssueStarter: (props: { initialPlz?: string }) => mockIssueStarter(props),
}));

const campaign: Parameters<typeof CampaignHero>[0]["campaign"] = {
  slug: "duisburg-retten",
  title: "Duisburg retten",
  issueText: "Duisburg braucht jetzt mehr sichere und bezahlbare öffentliche Räume.",
  description: "Mehr sichere und bezahlbare öffentliche Räume für Duisburg.",
  creatorName: "Initiative Duisburg",
  externalUrl: null,
  logoPath: null,
  letterCount: 0,
  targetLevel: "Land",
  targetState: null,
  targetRecipient: null,
  targetPoliticianIds: [],
};

describe("campaign hero", () => {
  beforeEach(() => {
    mockIssueStarter.mockClear();
  });

  it("gibt initialPlz unverändert an den Starter weiter", () => {
    renderToStaticMarkup(createElement(CampaignHero, { campaign, initialPlz: "10115" }));
    expect(mockIssueStarter.mock.calls[0][0].initialPlz).toBe("10115");

    mockIssueStarter.mockClear();
    renderToStaticMarkup(createElement(CampaignHero, { campaign }));
    expect(mockIssueStarter.mock.calls[0][0].initialPlz).toBeUndefined();
  });

  it("shows the mobile land campaign header as a link to the description", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, { campaign })
    );

    expect(markup).toContain('href="#campaign-description"');
    expect(markup).toContain('id="campaign-description"');
    expect(markup).toContain("von Initiative Duisburg");
    expect(markup).toContain("Landeskampagne von Initiative Duisburg; zur Beschreibung");
    expect(markup).toContain("Kostenlos");
    expect(markup).toContain("Ohne Account");
    expect(markup).toContain("Vorbefüllt");
    expect(markup).toContain("flex-nowrap");
  });

  describe("Zusatz-Länder", () => {
    const withExtras = (
      overrides: Partial<typeof campaign>,
    ): typeof campaign => ({ ...campaign, ...overrides });
    const render = (c: typeof campaign) =>
      renderToStaticMarkup(createElement(CampaignHero, { campaign: c }));

    it("nennt die Zusatz-Länder bei einer Regierungsspitzen-Kampagne", () => {
      const markup = render(
        withExtras({ landRecipient: "head", extraStates: ["BY", "SN", "HE"] }),
      );
      expect(markup).toContain(
        "Du kannst auch an die Regierungsspitzen von Bayern, Sachsen und Hessen schreiben.",
      );
      expect(markup).not.toMatch(/[\u2013\u2014]/);
    });

    it("spricht bei institution von Landesregierungen", () => {
      const markup = render(
        withExtras({ landRecipient: "institution", extraStates: ["BY", "SN"] }),
      );
      expect(markup).toContain(
        "Du kannst auch an die Landesregierungen von Bayern und Sachsen schreiben.",
      );
    });

    it("zeigt ohne Zusatz-Länder und bei anderen Kampagnenarten keinen Hinweis", () => {
      expect(render(withExtras({ landRecipient: "head" }))).not.toContain("Du kannst auch an die");
      expect(render(withExtras({ landRecipient: "head", extraStates: [] }))).not.toContain(
        "Du kannst auch an die",
      );
      expect(
        render(withExtras({ targetLevel: "Bund", extraStates: ["BY"] })),
      ).not.toContain("Du kannst auch an die");
      expect(
        render(withExtras({ landRecipient: "bildung", extraStates: ["BY"] })),
      ).not.toContain("Du kannst auch an die");
    });
  });

  it("zeigt die Meldezeile ganz unten und das Meldeformular, ohne den Hero zu ändern", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, { campaign })
    );

    expect(markup).toContain("Stimmt was nicht?");
    expect(markup.indexOf("Stimmt was nicht?")).toBeGreaterThan(
      markup.indexOf("Weniger Klick, mehr Gewicht")
    );
    expect(markup).toContain(
      "Diese Kampagne ist selbst für ihren Inhalt verantwortlich. Brief-nach-Berlin bietet dafür die Infrastruktur."
    );
    expect(markup).toContain("Was stimmt nicht?");
    expect(markup).toContain("Ich bin");
    expect(markup).toContain("Bild- oder Logorechte verletzt");
    expect(markup).not.toContain("@");
  });

  it("zeigt die Briefzahl erst ab 21 Briefen", () => {
    const few = renderToStaticMarkup(
      createElement(CampaignHero, { campaign: { ...campaign, letterCount: 20 } })
    );
    const enough = renderToStaticMarkup(
      createElement(CampaignHero, { campaign: { ...campaign, letterCount: 1234 } })
    );

    expect(few).not.toContain("bisher geschrieben");
    expect(enough).toContain("1.234 Briefe");
    expect(enough).toContain("bisher geschrieben");
  });

  it("zeigt den festen Empfänger kompakt mit Adresse und Teilnahmehinweis im Dialog", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, {
        campaign: {
          ...campaign,
          targetLevel: "Fixed",
          targetState: null,
          targetRecipient: {
            organizationName: "Hessisches Ministerium der Justiz und für den Rechtsstaat",
            personName: "Dr. Erika Beispiel",
            salutation: "Sehr geehrte Damen und Herren,",
            street: "Luisenstraße",
            houseNumber: "13",
            postalCode: "65185",
            city: "Wiesbaden",
            countryCode: "DE",
          },
        },
      })
    );

    const dialogMarkup = markup.match(/<dialog\b[\s\S]*?<\/dialog>/)?.[0] ?? "";

    expect(markup).toContain('aria-haspopup="dialog"');
    expect(markup).toContain("Fester Empfänger:");
    expect(markup).toContain("Hessisches Ministerium der Justiz und für den Rechtsstaat");
    expect(dialogMarkup).toContain("Hessisches Ministerium der Justiz und für den Rechtsstaat");
    expect(dialogMarkup).toContain("Dr. Erika Beispiel");
    expect(dialogMarkup).toContain("Luisenstraße 13");
    expect(dialogMarkup).toContain("65185 Wiesbaden");
    expect(dialogMarkup).toContain("Du kannst aus ganz Deutschland teilnehmen");
    expect(markup).not.toContain("Fester Empfänger ist Hessisches Ministerium");
    expect(markup).toContain("von Initiative Duisburg");
    expect(markup).toContain('href="#campaign-description"');
  });

  it("keeps the Bundestag recipient copy and selected-MdB badge", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, {
        campaign: { ...campaign, targetLevel: "Bund", targetPoliticianIds: [] },
      })
    );
    const selectedMarkup = renderToStaticMarkup(
      createElement(CampaignHero, {
        campaign: { ...campaign, targetLevel: "Bund", targetPoliticianIds: [123] },
      })
    );

    expect(markup).toContain("dein Mitglied des Bundestags");
    expect(markup).not.toContain("Fester Empfänger");
    expect(markup.split("Warum Briefkampagne?")[0]).not.toContain("<dialog");
    expect(selectedMarkup).toContain("ein ausgewähltes Mitglied des Bundestags");
    expect(selectedMarkup).toContain("Kampagne mit ausgewählten MdBs");
  });

  it("keeps a fixed campaign badge noninteractive if recipient data is missing", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, {
        campaign: { ...campaign, targetLevel: "Fixed", targetRecipient: null },
      })
    );

    const heroMarkup = markup.split("Warum Briefkampagne?")[0];

    expect(markup).toContain("Fester Empfänger</span>");
    expect(heroMarkup).not.toContain('aria-haspopup="dialog"');
    expect(heroMarkup).not.toContain("<dialog");
  });

  it("does not create a broken description link when no description exists", () => {
    const markup = renderToStaticMarkup(
      createElement(CampaignHero, {
        campaign: { ...campaign, description: null },
      })
    );

    expect(markup).not.toContain('href="#campaign-description"');
    expect(markup).not.toContain('id="campaign-description"');
    expect(markup).toContain("von Initiative Duisburg");
  });
});
