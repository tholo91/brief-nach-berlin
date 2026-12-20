import type { Campaign } from "@/lib/campaigns/schema";
import type { WizardData } from "@/lib/types/wizard";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/campaigns/repository", () => ({
  getPublicCampaignBySlug: jest.fn(),
}));
jest.mock("@/lib/lookup/plzLookup", () => ({
  lookupPLZ: jest.fn(),
  lookupPLZWithLevel: jest.fn(),
  buildCoverageHint: jest.fn(() => null),
  getBundestagPoliticiansByIds: jest.fn(),
  getAllBundestagPoliticians: jest.fn(),
}));
jest.mock("@/lib/lookup/levelRouter", () => ({
  routeToLevel: jest.fn(),
}));
jest.mock("@/lib/lookup/routingToken", () => ({
  hashRoutingIssue: jest.fn(() => "issue-hash"),
  normalizeRoutingIssue: jest.fn((value: string) => value.trim().replace(/\s+/g, " ")),
  signRoutingToken: jest.fn(() => "fresh-routing-token"),
  verifyRoutingToken: jest.fn(() => null),
  verifyRoutingTokenEnvelope: jest.fn(() => null),
  deriveRoutingLetterId: jest.fn(() => "11111111-1111-4111-8111-111111111111"),
}));
jest.mock("@/lib/rateLimit", () => ({
  checkRateLimit: jest.fn(() => ({ allowed: true, retryAfterSeconds: 0 })),
  checkOriginRateLimit: jest.fn(() => ({ allowed: true })),
  getClientIp: jest.fn(async () => "127.0.0.1"),
  hashIdentifier: jest.fn((value: string) => `hash:${value}`),
  LIMITS: {
    LETTERS_PER_IP: { max: 10, windowMs: 60_000 },
    LETTERS_PER_EMAIL: { max: 10, windowMs: 60_000 },
  },
}));

import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";
import {
  getAllBundestagPoliticians,
  getBundestagPoliticiansByIds,
  lookupPLZ,
  lookupPLZWithLevel,
} from "@/lib/lookup/plzLookup";
import { routeToLevel } from "@/lib/lookup/levelRouter";
import { signRoutingToken } from "@/lib/lookup/routingToken";
import { submitWizardAction } from "@/lib/actions/submitWizard";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";

const politician = {
  id: 1,
  politicianId: 2,
  firstName: "Ada",
  lastName: "Beispiel",
  title: null,
  party: "SPD",
  wahlkreisId: 3,
  wahlkreisName: "Beispiel",
  level: "Bund" as const,
  postalAddress: "Platz der Republik 1, 11011 Berlin",
  isDirect: true,
  abgeordnetenwatchUrl: null,
};

const baseData: WizardData = {
  plz: "50667",
  email: "test@example.org",
  issueText: "Ich wünsche mir sichere Schulwege in meiner Stadt.",
  letterLength: "1",
};

function campaign(
  targetLevel: Campaign["targetLevel"],
  targetState: Campaign["targetState"],
  targetPoliticianIds: number[] = [],
  targetRecipient: Campaign["targetRecipient"] = null
): Campaign {
  return {
    id: "campaign-1",
    slug: "sichere-schulwege",
    creatorEmail: "creator@example.org",
    title: "Sichere Schulwege",
    issueText: baseData.issueText,
    description: null,
    creatorName: null,
    externalUrl: null,
    logoPath: null,
    status: "active",
    moderationStatus: "approved",
    moderationCategories: [],
    targetLevel,
    targetState,
    targetRecipient,
    targetPoliticianIds,
    emailVerifiedAt: "2026-07-19T00:00:00.000Z",
    activatedAt: "2026-07-19T00:00:00.000Z",
    pausedAt: null,
    archivedAt: null,
    lastPublishedRevisionId: null,
    letterCount: 0,
    createdAt: "2026-07-19T00:00:00.000Z",
    updatedAt: "2026-07-19T00:00:00.000Z",
  };
}

const levelLookup = {
  byLevel: { Bund: [politician], Land: [], Kommune: [] },
  optionalByLevel: { Land: [] },
  coverage: {
    landSupported: false,
    kommuneSupported: true,
    stadtstaatEinheitsgemeinde: false,
    landAmbiguous: false,
    landWahlkreisIds: [],
    kommuneAmbiguous: false,
    kommuneBezirke: [],
  },
  bundeslandKey: "NW",
  bundeslandName: "Nordrhein-Westfalen",
  ortsname: "Köln",
  gemeindeName: "Köln",
};

const governmentRecipient = getLandesregierungRecipient("NW")!;
const coveredLandLookup = {
  ...levelLookup,
  byLevel: { ...levelLookup.byLevel, Land: [governmentRecipient] },
  coverage: { ...levelLookup.coverage, landSupported: true },
};

describe("campaign rollout safety", () => {
  const originalFlag = process.env.LANDTAG_ROUTING_ENABLED;
  const originalPromptFlag = process.env.LETTER_PROMPT_LEVEL_AWARE;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LETTER_PROMPT_LEVEL_AWARE = "true";
    jest.mocked(lookupPLZ).mockReturnValue({
      wahlkreisIds: [3],
      politicians: [politician],
    });
    jest.mocked(getBundestagPoliticiansByIds).mockReturnValue([]);
    jest.mocked(lookupPLZWithLevel).mockReturnValue(levelLookup);
    jest.mocked(routeToLevel).mockResolvedValue({
      primary: { level: "Bund", confidence: "high" },
      reasoning: "Bundesthema",
    });
  });

  afterAll(() => {
    process.env.LANDTAG_ROUTING_ENABLED = originalFlag;
    process.env.LETTER_PROMPT_LEVEL_AWARE = originalPromptFlag;
  });

  it("uses the server campaign target and never falls back from Land to Bund when routing is off", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "false";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Land", null));

    const result = await submitWizardAction({
      ...baseData,
      campaign: {
        slug: "sichere-schulwege",
        title: "Manipulierter Client-Titel",
        targetLevel: "Bund",
      },
    });

    expect(getPublicCampaignBySlug).toHaveBeenCalledWith("sichere-schulwege");
    expect(result).toMatchObject({ error: "level_data_missing", level: "Land" });
  });

  it("returns a recoverable error when the server-bound Land campaign has no coverage", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Land", "NW"));

    const result = await submitWizardAction({
      ...baseData,
      campaign: {
        slug: "sichere-schulwege",
        title: "Sichere Schulwege",
        targetLevel: "Bund",
        targetState: "HE",
      },
    });

    expect(result).toMatchObject({
      error: "level_data_missing",
      level: "Land",
      fallbackUrl: "/",
    });
  });

  it("nennt bei fester Berlin-Kampagne im Zielstaatsschutz den Senat", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Land", "BE"));

    const result = await submitWizardAction({
      ...baseData,
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toMatchObject({
      error: "campaign_state_mismatch",
      targetStateName: "Berlin",
      message: expect.stringContaining("an den Senat von Berlin"),
    });
  });

  it("uses a fixed campaign address independently of the visitor state", async () => {
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign(
      "Fixed",
      null,
      [],
      {
        organizationName: "Hessisches Ministerium der Justiz und für den Rechtsstaat",
        personName: null,
        salutation: "Sehr geehrte Damen und Herren,",
        street: "Luisenstraße",
        houseNumber: "13",
        postalCode: "65185",
        city: "Wiesbaden",
        countryCode: "DE",
      }
    ));

    const result = await submitWizardAction({
      ...baseData,
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toMatchObject({
      disambiguationNeeded: true,
      campaignTargetLevel: "Fixed",
      levelRouting: {
        fixedRecipient: expect.objectContaining({
          kind: "campaign_fixed",
          level: "Fixed",
          label: "Hessisches Ministerium der Justiz und für den Rechtsstaat",
          postalAddress: expect.stringContaining("Luisenstraße 13"),
        }),
      },
    });
    expect(routeToLevel).not.toHaveBeenCalled();
  });

  it("lehnt auch bei festem Empfänger eine ungültig formatierte PLZ ab", async () => {
    const result = await submitWizardAction({
      ...baseData,
      plz: "1234",
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toEqual({ error: "server_error", message: "Ungültige Eingabe." });
    expect(getPublicCampaignBySlug).not.toHaveBeenCalled();
    expect(routeToLevel).not.toHaveBeenCalled();
  });

  it("starts a Land campaign with the institutional default even without an MdL match", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Land", "NW"));
    jest.mocked(lookupPLZWithLevel).mockReturnValue(coveredLandLookup);

    const result = await submitWizardAction({
      ...baseData,
      campaign: {
        slug: "sichere-schulwege",
        title: "Sichere Schulwege",
        targetLevel: "Bund",
        targetState: "HE",
      },
    });

    expect(result).toMatchObject({
      disambiguationNeeded: true,
      campaignTargetLevel: "Land",
      levelRouting: {
        byLevel: { Land: [governmentRecipient] },
        optionalByLevel: { Land: [] },
      },
    });
  });

  it("returns a newly signed token after foreground routing", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Bund", null));

    const result = await submitWizardAction({
      ...baseData,
      campaign: {
        slug: "sichere-schulwege",
        title: "Sichere Schulwege",
        targetLevel: "Land",
        targetState: "HE",
      },
    });

    expect(signRoutingToken).toHaveBeenCalled();
    expect(result).toMatchObject({
      disambiguationNeeded: true,
      routingToken: "fresh-routing-token",
      campaignTargetLevel: "Bund",
    });
  });

  it("provides the level-routing context for a non-campaign brief without release flags", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "false";

    const result = await submitWizardAction(baseData);

    expect(getPublicCampaignBySlug).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      disambiguationNeeded: true,
      politicians: [politician],
      routingToken: "fresh-routing-token",
      levelRouting: {
        recommended: { level: "Bund", confidence: "high" },
      },
    });
  });

  it("intersects a Bund campaign with the PLZ-derived MdBs", async () => {
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign("Bund", null, [politician.id]));
    jest.mocked(getBundestagPoliticiansByIds).mockReturnValue([politician]);

    const result = await submitWizardAction({
      ...baseData,
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toMatchObject({
      disambiguationNeeded: true,
      politicians: [politician],
      campaignRestricted: true,
      campaignTargetCount: 1,
    });
  });

  it("shows the unique valid campaign list when the PLZ has no local match", async () => {
    const campaignPolitician = { ...politician, id: 7, politicianId: 8 };
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(
      campaign("Bund", null, [campaignPolitician.id, campaignPolitician.id, 999999])
    );
    jest.mocked(getBundestagPoliticiansByIds).mockReturnValue([campaignPolitician]);

    const result = await submitWizardAction({
      ...baseData,
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toMatchObject({
      disambiguationNeeded: true,
      politicians: [campaignPolitician],
      campaignRestricted: true,
      campaignRestrictedNoLocalMatch: true,
      campaignTargetCount: 1,
    });
    expect(getBundestagPoliticiansByIds).toHaveBeenCalledWith([campaignPolitician.id, 999999]);
  });

  describe("party rule with backup recipient", () => {
    const backupRecipient = {
      organizationName: "Bundesministerium",
      personName: "Frau Bundesministerin Karin Prien",
      role: "Bundesministerin",
      salutation: "Sehr geehrte Frau Bundesministerin Prien,",
      street: "Glinkastraße",
      houseNumber: "24",
      postalCode: "10117",
      city: "Berlin",
      countryCode: "DE" as const,
    };
    const coalitionMdb = { ...politician, id: 7, politicianId: 8, party: "SPD" };
    const otherMdb = { ...politician, id: 9, politicianId: 10, party: "Die Linke" };

    function partyCampaign(): Campaign {
      return {
        ...campaign("Bund", null),
        targetParties: ["SPD"],
        backupRecipient,
      };
    }

    beforeEach(() => {
      jest.mocked(getAllBundestagPoliticians).mockReturnValue([coalitionMdb, otherMdb]);
      jest.mocked(getBundestagPoliticiansByIds).mockImplementation((ids) =>
        [coalitionMdb, otherMdb].filter((p) => ids.includes(p.id))
      );
    });

    it("returns the backup recipient when the PLZ has no local party match", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(partyCampaign());
      jest.mocked(lookupPLZ).mockReturnValue({ wahlkreisIds: [1], politicians: [otherMdb] });

      const result = await submitWizardAction({
        ...baseData,
        campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
      });

      expect(result).toMatchObject({
        disambiguationNeeded: true,
        politicians: [coalitionMdb],
        campaignRestricted: true,
        campaignRestrictedNoLocalMatch: true,
        campaignBackupRecipient: {
          kind: "campaign_fixed",
          salutation: "Sehr geehrte Frau Bundesministerin Prien,",
          role: "Bundesministerin",
        },
      });
    });

    it("omits the backup recipient when a local party MdB exists", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(partyCampaign());
      jest.mocked(lookupPLZ).mockReturnValue({ wahlkreisIds: [1], politicians: [coalitionMdb] });

      const result = await submitWizardAction({
        ...baseData,
        campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
      });

      expect(result).toMatchObject({
        disambiguationNeeded: true,
        politicians: [coalitionMdb],
        campaignRestricted: true,
      });
      expect(result).not.toHaveProperty("campaignBackupRecipient");
      expect(result).not.toHaveProperty("campaignRestrictedNoLocalMatch");
    });
  });

  it("continues as a normal letter when the campaign has ended", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "false";
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue({
      ...campaign("Land", "NW"),
      endsAt: "2026-01-01T22:59:59.000Z",
    });

    const result = await submitWizardAction({
      ...baseData,
      campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
    });

    expect(result).toMatchObject({ disambiguationNeeded: true, campaignEnded: true });
    expect(result).not.toHaveProperty("campaignTargetLevel");
    expect(result).not.toHaveProperty("campaignRestricted");
  });

  describe("Zusatz-Länder einer Landeskampagne", () => {
    const landHead = (extra: Partial<Campaign> = {}): Campaign => ({
      ...campaign("Land", null),
      landRecipient: "head",
      ...extra,
    });
    const lookupFor = (key: string) => {
      const own = getLandesregierungRecipient(key, "head")!;
      jest.mocked(lookupPLZWithLevel).mockReturnValue({
        ...levelLookup,
        byLevel: { ...levelLookup.byLevel, Land: [own] },
        coverage: { ...levelLookup.coverage, landSupported: true },
        bundeslandKey: key,
      });
    };
    const run = () =>
      submitWizardAction({
        ...baseData,
        campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" },
      });
    const extraSelection = (key: string) => ({
      kind: "landesregierung",
      addressee: "head",
      bundeslandKey: key,
    });

    beforeEach(() => {
      process.env.LANDTAG_ROUTING_ENABLED = "true";
    });

    it("bietet neben dem eigenen Land (BE) alle drei Zusatz-Länder in Reihenfolge an", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(landHead({ extraStates: ["BY", "SN", "HE"] }));
      lookupFor("BE");

      const result = await run();

      expect(result).toMatchObject({
        levelRouting: {
          campaignLandRecipient: { recipient: getLandesregierungRecipient("BE", "head") },
        },
      });
      const extras = (result as { levelRouting: { campaignExtraLandRecipients: unknown[] } })
        .levelRouting.campaignExtraLandRecipients;
      expect(extras).toEqual(
        (["BY", "SN", "HE"] as const).map((key) => ({
          recipient: getLandesregierungRecipient(key, "head"),
          selection: extraSelection(key),
        }))
      );
    });

    it("blendet das eigene Land aus der Zusatzliste aus", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(landHead({ extraStates: ["BY", "SN", "HE"] }));
      lookupFor("BY");

      const result = await run();

      expect(result).toMatchObject({
        levelRouting: { campaignLandRecipient: { recipient: getLandesregierungRecipient("BY", "head") } },
      });
      const extras = (result as { levelRouting: { campaignExtraLandRecipients: Array<{ selection: { bundeslandKey: string } }> } })
        .levelRouting.campaignExtraLandRecipients;
      expect(extras.map((extra) => extra.selection.bundeslandKey)).toEqual(["SN", "HE"]);
    });

    it("zeigt Sachsen-Anhalt nur die Zusatz-Länder, ohne Fehler und ohne eigenes Land", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(
        landHead({ extraStates: ["BY", "SN", "HE"], excludedStates: ["ST"] })
      );
      lookupFor("ST");

      const result = await run();

      expect(result).not.toHaveProperty("error");
      const routing = (result as { levelRouting: { campaignLandRecipient?: unknown; campaignExtraLandRecipients: unknown[] } })
        .levelRouting;
      expect(routing.campaignLandRecipient).toBeUndefined();
      expect(routing.campaignExtraLandRecipients).toHaveLength(3);
    });

    it("liefert ohne Zusatz-Länder bei ausgeschlossenem Land den bisherigen Fehler", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(landHead({ excludedStates: ["ST"] }));
      lookupFor("ST");

      await expect(run()).resolves.toMatchObject({ error: "level_data_missing", level: "Land" });
    });

    it("lässt campaignExtraLandRecipients ohne Listen ganz weg", async () => {
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(landHead());
      lookupFor("BE");

      const result = await run();

      expect(result).toMatchObject({ levelRouting: { campaignLandRecipient: expect.anything() } });
      expect((result as { levelRouting: object }).levelRouting).not.toHaveProperty(
        "campaignExtraLandRecipients"
      );
    });
  });
});
