jest.mock("@/lib/lookup/resolveRecipient", () => ({
  resolveRecipientSelection: jest.fn(),
}));
jest.mock("@/lib/campaigns/repository", () => ({ getPublicCampaignBySlug: jest.fn() }));
jest.mock("@/lib/lookup/routingToken", () => ({
  verifyRoutingToken: jest.fn(),
  verifyRoutingTokenEnvelope: jest.fn(() => null),
  deriveRoutingLetterId: jest.fn(() => "11111111-1111-4111-8111-111111111111"),
}));
jest.mock("@/lib/letterSignals/context", () => ({ buildLetterSignalContext: jest.fn(() => null) }));
jest.mock("@/lib/moderation/moderateText", () => ({ moderateText: jest.fn() }));
jest.mock("@/lib/email/sendLetterEmail", () => ({
  sendLetterEmail: jest.fn(),
  prepareLetterEmail: jest.fn(),
}));
jest.mock("@/lib/email/buildDebugPayload", () => ({ buildResendDebugPayload: jest.fn() }));
jest.mock("@/lib/rateLimit", () => ({
  checkRateLimit: jest.fn(),
  getClientIp: jest.fn(),
  hashIdentifier: jest.fn(),
  LIMITS: {
    RESEND_PER_IP: { max: 3, windowMs: 3_600_000 },
    RESEND_PER_EMAIL: { max: 2, windowMs: 3_600_000 },
  },
}));

import { selectPoliticianAction } from "@/lib/actions/selectPolitician";
import { resendLetterAction } from "@/lib/actions/resendLetter";
import { resolveRecipientSelection } from "@/lib/lookup/resolveRecipient";
import { checkRateLimit } from "@/lib/rateLimit";
import { moderateText } from "@/lib/moderation/moderateText";
import { prepareLetterEmail, sendLetterEmail } from "@/lib/email/sendLetterEmail";
import { buildResendDebugPayload } from "@/lib/email/buildDebugPayload";
import { buildLetterSignalContext } from "@/lib/letterSignals/context";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";
import type { WizardData } from "@/lib/types/wizard";
import type { RecipientSelection } from "@/lib/lookup/rathausRecipient";
import { createGenerationProof } from "@/lib/letterSignals/token";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { buildCampaignFixedRecipient } from "@/lib/lookup/campaignFixedRecipient";

const mockedResolveRecipientSelection = jest.mocked(resolveRecipientSelection);
const mockedCheckRateLimit = jest.mocked(checkRateLimit);
const mockedModerateText = jest.mocked(moderateText);
const mockedPrepareLetterEmail = jest.mocked(prepareLetterEmail);
const mockedSendLetterEmail = jest.mocked(sendLetterEmail);
const mockedBuildResendDebugPayload = jest.mocked(buildResendDebugPayload);
const mockedBuildLetterSignalContext = jest.mocked(buildLetterSignalContext);
const mockedGetPublicCampaignBySlug = jest.mocked(getPublicCampaignBySlug);

const data: WizardData = {
  plz: "50667",
  email: "test@example.org",
  issueText: "Lehrermangel an unserer Schule",
  letterLength: "1",
};

const fixedRecipientCampaign = {
  slug: "unterschrift-ist-kein-dienstvergehen",
  targetLevel: "Fixed",
  targetState: null,
  targetRecipient: {
    organizationName: "Hessisches Ministerium der Justiz und für den Rechtsstaat",
    personName: null,
    salutation: "Sehr geehrte Damen und Herren,",
    street: "Luisenstraße",
    houseNumber: "13",
    postalCode: "65185",
    city: "Wiesbaden",
    countryCode: "DE",
  },
  targetPoliticianIds: [],
  topic: null,
} as const;

const mdbRecipient = {
  kind: "mdb" as const,
  politicianId: 1,
  title: null,
  wahlkreisId: 1,
  wahlkreisName: "Köln",
  level: "Bund" as const,
  id: 1,
  firstName: "Max",
  lastName: "Muster",
  party: "Test",
  state: "Nordrhein-Westfalen",
  constituency: "Köln",
  postalAddress: "Platz der Republik 1, 11011 Berlin",
  profileUrl: "https://example.org",
  committees: [],
  roles: [],
  isDirect: false,
  abgeordnetenwatchUrl: null,
};

function proofFor(
  recipient: Exclude<Parameters<typeof createGenerationProof>[0], string>["recipient"],
  letterText: string,
  campaignSlug: string | null = null,
) {
  return createGenerationProof({
    letterId: "11111111-1111-4111-8111-111111111111",
    issueText: data.issueText,
    plz: data.plz,
    recipient,
    letterText,
    campaignSlug,
  });
}

describe("RecipientSelection server hardening", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LANDTAG_ROUTING_ENABLED = "false";
    process.env.LETTER_PROMPT_LEVEL_AWARE = "true";
    process.env.LETTER_SIGNAL_TOKEN_SECRET = "recipient-selection-test-secret";
    mockedCheckRateLimit.mockReturnValue({ allowed: true });
    mockedGetPublicCampaignBySlug.mockResolvedValue(null);
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient: mdbRecipient,
      availableCount: 1,
      relation: "local",
    });
  });

  it("weist eine strukturell ungültige Auswahl in selectPoliticianAction ab", async () => {
    const malformed = { kind: "mdb", selectedPoliticianId: "1" } as unknown as RecipientSelection;

    await expect(selectPoliticianAction({ ...data }, malformed)).resolves.toMatchObject({
      error: "server_error",
      message: "Ungültige Eingabe.",
    });
    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
  });

  it("prüft eine MdL-Auswahl serverseitig auch ohne frühere Release-Flags", async () => {
    await expect(
      selectPoliticianAction({ ...data }, { kind: "mdl", selectedPoliticianId: 12 })
    ).resolves.toMatchObject({ preCheckOk: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "mdl",
      selectedPoliticianId: 12,
    });
  });

  it("prüft die Landesregierung serverseitig auch ohne frühere Release-Flags", async () => {
    await expect(
      selectPoliticianAction({ ...data }, { kind: "landesregierung" })
    ).resolves.toMatchObject({ preCheckOk: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "landesregierung",
    });
  });

  it("übergibt den festen Kampagnenempfänger aus der serverseitig geladenen Kampagne", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue(fixedRecipientCampaign as never);

    await expect(selectPoliticianAction(
      {
        ...data,
        campaign: {
          slug: "unterschrift-ist-kein-dienstvergehen",
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      { kind: "campaign_fixed" }
    )).resolves.toMatchObject({ preCheckOk: true });

    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
      "50667",
      { kind: "campaign_fixed" },
      {
        allowedPoliticianIds: [],
        campaignSlug: "unterschrift-ist-kein-dienstvergehen",
        campaignFixedRecipient: expect.objectContaining({
          kind: "campaign_fixed",
          level: "Fixed",
          label: "Hessisches Ministerium der Justiz und für den Rechtsstaat",
        }),
      }
    );
  });

  it("lehnt bei festem Kampagnenempfänger jede andere Empfänger-Art ab", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue(fixedRecipientCampaign as never);

    await expect(selectPoliticianAction(
      {
        ...data,
        campaign: {
          slug: "unterschrift-ist-kein-dienstvergehen",
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      { kind: "mdb", selectedPoliticianId: 1 }
    )).resolves.toEqual({
      error: "server_error",
      message: "Empfänger nicht gefunden.",
    });

    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
  });

  it("lehnt eine am Client ergänzte Adresse für campaign_fixed vor der Auflösung ab", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue(fixedRecipientCampaign as never);
    const manipulated = {
      kind: "campaign_fixed",
      postalAddress: "Private Straße 1, 12345 Beispielstadt",
    } as unknown as RecipientSelection;

    await expect(selectPoliticianAction(
      {
        ...data,
        campaign: {
          slug: "unterschrift-ist-kein-dienstvergehen",
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      manipulated,
    )).resolves.toEqual({
      error: "server_error",
      message: "Ungültige Eingabe.",
    });
    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
  });

  describe("Zusatz-Länder einer Landeskampagne", () => {
    const landCampaign = {
      slug: "pruefungsverfahren-bundesrat",
      targetLevel: "Land",
      targetState: null,
      landRecipient: "head",
      extraStates: ["BY", "SN", "HE"],
      excludedStates: ["ST"],
      targetRecipient: null,
      targetPoliticianIds: [],
      topic: null,
    } as const;
    const campaignData = {
      ...data,
      campaign: { slug: landCampaign.slug, title: "Prüfungsverfahren" },
    };
    const byHead = { kind: "landesregierung", addressee: "head", bundeslandKey: "BY" } as const;
    const byRecipient = getLandesregierungRecipient("BY", "head")!;

    it("reicht die Zusatz-Länder und den bundeslandKey in selectPoliticianAction an den Guard", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(landCampaign as never);
      mockedResolveRecipientSelection.mockReturnValue({
        ok: true,
        recipient: byRecipient,
        availableCount: 1,
        relation: "institutional",
      });

      await expect(selectPoliticianAction({ ...campaignData }, byHead)).resolves.toMatchObject({
        preCheckOk: true,
      });
      expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
        "50667",
        byHead,
        expect.objectContaining({
          campaignLandTarget: expect.objectContaining({
            landRecipient: "head",
            extraStates: ["BY", "SN", "HE"],
            excludedStates: ["ST"],
          }),
        })
      );
    });

    it("reicht sie in resendLetterAction unverändert an den Guard", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(landCampaign as never);
      mockedResolveRecipientSelection.mockReturnValue({
        ok: true,
        recipient: byRecipient,
        availableCount: 1,
        relation: "institutional",
      });

      await resendLetterAction(
        { ...campaignData },
        byHead,
        "Ein gültiger Brieftext",
        proofFor(byRecipient, "Ein gültiger Brieftext", landCampaign.slug),
      );
      expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
        "50667",
        byHead,
        expect.objectContaining({
          campaignLandTarget: expect.objectContaining({
            extraStates: ["BY", "SN", "HE"],
            excludedStates: ["ST"],
          }),
        })
      );
    });

    it("lehnt einen ungültigen bundeslandKey als fehlerhafte Eingabe ab, bevor der Guard läuft", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(landCampaign as never);
      const malformed = { ...byHead, bundeslandKey: "XX" } as unknown as RecipientSelection;

      await expect(selectPoliticianAction({ ...campaignData }, malformed)).resolves.toMatchObject({
        error: "server_error",
        message: "Ungültige Eingabe.",
      });
      expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
    });
  });

  it("lehnt dieselbe Manipulation auch beim erneuten Versand ab", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue(fixedRecipientCampaign as never);

    await expect(resendLetterAction(
      {
        ...data,
        campaign: {
          slug: "unterschrift-ist-kein-dienstvergehen",
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      { kind: "mdb", selectedPoliticianId: 1 },
      "Ein gültiger Brieftext",
      proofFor(mdbRecipient, "Ein gültiger Brieftext", fixedRecipientCampaign.slug),
    )).resolves.toEqual({
      error: "validation",
      message: "Empfänger nicht gefunden.",
    });

    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
  });

  it("akzeptiert Landesregierung ohne Client-ID", async () => {
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient: {
        kind: "landesregierung",
        level: "Land",
        addressee: "institution",
        salutation: "Sehr geehrte Damen und Herren,",
        article: "die",
        institutionKind: "landesregierung",
        bundeslandKey: "NW",
        bundeslandName: "Nordrhein-Westfalen",
        label: "Landesregierung Nordrhein-Westfalen",
        officeName: "Staatskanzlei des Landes Nordrhein-Westfalen",
        postalAddress: "Amtliche Adresse",
        address: {
          addressLines: ["Amtliche Adresse"],
          sourceTitle: "Amtliche Quelle",
          sourceUrl: "https://www.land.nrw/",
          sourceStand: "2026-07-20",
        },
      },
      availableCount: 1,
      relation: "institutional",
    });

    await expect(
      selectPoliticianAction({ ...data }, { kind: "landesregierung" })
    ).resolves.toMatchObject({ preCheckOk: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "landesregierung",
    });
  });

  it("bleibt bei der Landesregierung auch mit früher deaktiviertem Prompt serverseitig", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    process.env.LETTER_PROMPT_LEVEL_AWARE = "false";

    await expect(
      selectPoliticianAction({ ...data }, { kind: "landesregierung" })
    ).resolves.toMatchObject({ preCheckOk: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "landesregierung",
    });
  });

  it("behält die numerische Legacy-Bund-Auswahl bei deaktiviertem Flag bei", async () => {
    await expect(selectPoliticianAction({ ...data }, 1)).resolves.toMatchObject({
      preCheckOk: true,
      recipient: mdbRecipient,
    });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "mdb",
      selectedPoliticianId: 1,
    });
  });

  it("mintet den freiwilligen Karten-Kontext schon beim Pre-Check vor der Briefgenerierung", async () => {
    mockedBuildLetterSignalContext.mockReturnValue({
      context: {} as never,
      token: "pre-generation-signal-context",
    });

    await expect(
      selectPoliticianAction({ ...data }, { kind: "mdb", selectedPoliticianId: 1 }),
    ).resolves.toMatchObject({
      preCheckOk: true,
      letterSignalContext: "pre-generation-signal-context",
    });
    expect(mockedBuildLetterSignalContext).toHaveBeenCalledWith(expect.objectContaining({
      data,
      recipient: mdbRecipient,
    }));
  });

  it("nutzt für Kampagnen den gespeicherten Themenbereich im freiwilligen Statistik-Kontext", async () => {
    const campaignTopic = {
      topicCategories: ["verkehr_mobilitaet"] as const,
      topicLabels: ["Sichere Straßen"],
      topicTaxonomyVersion: "v1" as const,
      topicSource: "campaign" as const,
      topicModel: "mistral-small-latest",
    };
    mockedGetPublicCampaignBySlug.mockResolvedValue({
      slug: "sichere-schulwege",
      targetPoliticianIds: [],
      topic: campaignTopic,
    } as never);

    await selectPoliticianAction(
      { ...data, campaign: { slug: "sichere-schulwege", title: "Sichere Schulwege" } },
      { kind: "mdb", selectedPoliticianId: 1 },
    );

    expect(mockedBuildLetterSignalContext).toHaveBeenCalledWith(expect.objectContaining({
      topic: campaignTopic,
      campaignSlug: "sichere-schulwege",
    }));
  });

  it("weist eine strukturell ungültige Auswahl in resendLetterAction vor Limits ab", async () => {
    const malformed = { kind: "rathaus", selectedPoliticianId: 1 } as unknown as RecipientSelection;

    await expect(resendLetterAction({ ...data }, malformed, "Ein gültiger Brieftext")).resolves.toMatchObject({
      error: "validation",
      message: "Ungültige Eingabe.",
    });
    expect(mockedCheckRateLimit).not.toHaveBeenCalled();
  });

  it("weist einen manipulierten Generierungsnachweis beim Resend ab", async () => {
    await expect(
      resendLetterAction(
        { ...data },
        { kind: "mdb", selectedPoliticianId: 1 },
        "Ein gültiger Brieftext",
        "not-a-valid-generation-proof",
      ),
    ).resolves.toMatchObject({ error: "validation" });
    expect(mockedCheckRateLimit).not.toHaveBeenCalled();
    expect(mockedSendLetterEmail).not.toHaveBeenCalled();
  });

  it("weist einen gültig signierten, aber kreuzgebundenen Resend ab", async () => {
    const proof = createGenerationProof({
      letterId: "11111111-1111-4111-8111-111111111111",
      issueText: data.issueText,
      plz: data.plz,
      recipient: mdbRecipient,
      letterText: "Ursprünglicher Brieftext",
      campaignSlug: null,
    });

    await expect(
      resendLetterAction(
        { ...data },
        { kind: "mdb", selectedPoliticianId: 1 },
        "Manipulierter Brieftext",
        proof,
      ),
    ).resolves.toMatchObject({ error: "validation" });
    expect(mockedModerateText).not.toHaveBeenCalled();
    expect(mockedSendLetterEmail).not.toHaveBeenCalled();
  });

  it("akzeptiert eine strukturell gültige Rathaus-Auswahl am Resend-Boundary", async () => {
    mockedModerateText.mockResolvedValue({ flagged: false, categories: [] });
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });
    await expect(
      resendLetterAction(
        { ...data },
        { kind: "rathaus" },
        "Ein gültiger Brieftext",
        proofFor(mdbRecipient, "Ein gültiger Brieftext"),
      )
    ).resolves.toMatchObject({ success: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", { kind: "rathaus" });
  });

  it("behandelt eine beendete Kampagne beim Pre-Check wie einen freien Brief", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue({
      ...fixedRecipientCampaign,
      endsAt: "2026-01-01T22:59:59.000Z",
    } as never);

    await expect(selectPoliticianAction(
      {
        ...data,
        campaign: {
          slug: "unterschrift-ist-kein-dienstvergehen",
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      { kind: "mdb", selectedPoliticianId: 1 }
    )).resolves.toMatchObject({ preCheckOk: true });

    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
      "50667",
      { kind: "mdb", selectedPoliticianId: 1 }
    );
  });

  it("sendet beim Resend einer beendeten Kampagne ohne Kampagnenkontext", async () => {
    mockedGetPublicCampaignBySlug.mockResolvedValue({
      ...fixedRecipientCampaign,
      endsAt: "2026-01-01T22:59:59.000Z",
    } as never);
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });

    await expect(
      resendLetterAction(
        {
          ...data,
          campaign: {
            slug: "unterschrift-ist-kein-dienstvergehen",
            title: "Unterschrift ist kein Dienstvergehen",
          },
        },
        { kind: "mdb", selectedPoliticianId: 1 },
        "Ein persönlicher Brieftext",
        proofFor(mdbRecipient, "Ein persönlicher Brieftext"),
      )
    ).resolves.toEqual({ success: true });

    expect(mockedPrepareLetterEmail).toHaveBeenCalledWith(
      expect.objectContaining({ campaign: undefined })
    );
  });

  it("sendet einen persönlichen Brief erneut, ohne moderateText aufzurufen", async () => {
    mockedModerateText.mockResolvedValue({
      flagged: true,
      categories: ["hate_and_discrimination"],
    });
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });

    await expect(
      resendLetterAction(
        { ...data },
        { kind: "mdb", selectedPoliticianId: 1 },
        "Ein persönlicher Brieftext",
        proofFor(mdbRecipient, "Ein persönlicher Brieftext"),
      )
    ).resolves.toEqual({ success: true });
    expect(mockedModerateText).not.toHaveBeenCalled();
  });

  it("Resend leitet die Landesregierung erneut aus der PLZ ab", async () => {
    process.env.LANDTAG_ROUTING_ENABLED = "true";
    const recipient = {
      kind: "landesregierung" as const,
      level: "Land" as const,
      addressee: "institution" as const,
      salutation: "Sehr geehrte Damen und Herren,",
      article: "die" as const,
      institutionKind: "landesregierung" as const,
      bundeslandKey: "NW",
      bundeslandName: "Nordrhein-Westfalen",
      label: "Landesregierung Nordrhein-Westfalen",
      officeName: "Staatskanzlei des Landes Nordrhein-Westfalen",
      postalAddress: "Amtliche Adresse",
      address: {
        addressLines: ["Amtliche Adresse"],
        sourceTitle: "Amtliche Quelle",
        sourceUrl: "https://www.land.nrw/",
        sourceStand: "2026-07-20",
      },
    };
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient,
      availableCount: 1,
      relation: "institutional",
    });
    mockedModerateText.mockResolvedValue({ flagged: false, categories: [] });
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({
      feedbackToken: "token",
      params: {} as never,
    });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });

    const letterText = "Ein gültiger Brieftext";
    const proof = createGenerationProof({
      letterId: "11111111-1111-4111-8111-111111111111",
      issueText: data.issueText,
      plz: data.plz,
      recipient,
      letterText,
      campaignSlug: null,
    });
    await expect(
      resendLetterAction({ ...data }, { kind: "landesregierung" }, letterText, proof)
    ).resolves.toEqual({ success: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith("50667", {
      kind: "landesregierung",
    });
    expect(mockedPrepareLetterEmail).toHaveBeenCalledWith(
      expect.objectContaining({ recipient })
    );
  });

  it("Resend lädt den festen Empfänger erneut aus der Kampagne", async () => {
    const recipient = buildCampaignFixedRecipient(fixedRecipientCampaign.targetRecipient);
    const letterText = `${recipient.salutation}\n\nEin fertiger Brief.`;
    mockedGetPublicCampaignBySlug.mockResolvedValue(fixedRecipientCampaign as never);
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient,
      availableCount: 1,
      relation: "institutional",
    });
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });
    const proof = createGenerationProof({
      letterId: "11111111-1111-4111-8111-111111111111",
      issueText: data.issueText,
      plz: data.plz,
      recipient,
      letterText,
      campaignSlug: fixedRecipientCampaign.slug,
    });

    await expect(resendLetterAction(
      {
        ...data,
        campaign: {
          slug: fixedRecipientCampaign.slug,
          title: "Unterschrift ist kein Dienstvergehen",
        },
      },
      { kind: "campaign_fixed" },
      letterText,
      proof,
    )).resolves.toEqual({ success: true });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
      data.plz,
      { kind: "campaign_fixed" },
      expect.objectContaining({
        campaignSlug: fixedRecipientCampaign.slug,
        campaignFixedRecipient: recipient,
      }),
    );
    expect(mockedPrepareLetterEmail).toHaveBeenCalledWith(
      expect.objectContaining({ recipient }),
    );
  });

  it("weist beim Pre-Check manipulierte Personen- und Adressdaten vor der Auflösung ab", async () => {
    const selection = {
      kind: "landesregierung",
      addressee: "head",
      bundeslandKey: "BY",
      headName: "Falsche Person",
      postalAddress: "Falsche Anschrift",
    } as unknown as RecipientSelection;
    await expect(selectPoliticianAction({ ...data }, selection)).resolves.toMatchObject({ error: "server_error" });
    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
  });

  it("bindet Resend-Nachweis an Institution oder Regierungschef:in", async () => {
    const institution = getLandesregierungRecipient("NW")!;
    const head = getLandesregierungRecipient("NW", "head")!;
    const letterText = "Sehr geehrte Damen und Herren,\n\nEin fertiger Brief.";
    const proof = createGenerationProof({
      letterId: "11111111-1111-4111-8111-111111111111",
      issueText: data.issueText,
      plz: data.plz,
      recipient: institution,
      letterText,
      campaignSlug: null,
    });
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient: head,
      availableCount: 1,
      relation: "institutional",
    });

    await expect(resendLetterAction(
      { ...data },
      { kind: "landesregierung", addressee: "head" },
      letterText,
      proof,
    )).resolves.toMatchObject({ error: "validation" });
    expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(data.plz, {
      kind: "landesregierung", addressee: "head",
    });
    expect(mockedSendLetterEmail).not.toHaveBeenCalled();
  });

  it("verlangt beim erneuten Versand für jede Empfänger-Art einen Nachweis", async () => {
    const selections: RecipientSelection[] = [
      { kind: "mdb", selectedPoliticianId: 1 },
      { kind: "mdl", selectedPoliticianId: 1 },
      { kind: "mdb_later" },
      { kind: "rathaus" },
      { kind: "landesregierung" },
      { kind: "landesregierung", addressee: "head" },
      { kind: "campaign_fixed" },
      { kind: "bundeskanzler" },
    ];
    for (const selection of selections) {
      await expect(resendLetterAction({ ...data }, selection, "Ein fertiger Brief.")).resolves.toMatchObject({ error: "validation" });
    }
    expect(mockedCheckRateLimit).not.toHaveBeenCalled();
    expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
    expect(mockedSendLetterEmail).not.toHaveBeenCalled();
  });

  it("sendet bei unveränderter Personenwahl erneut an den serverseitigen Empfänger", async () => {
    const head = getLandesregierungRecipient("NW", "head")!;
    const letterText = `${head.salutation}\n\nEin fertiger Brief.`;
    const proof = createGenerationProof({
      letterId: "11111111-1111-4111-8111-111111111111",
      issueText: data.issueText,
      plz: data.plz,
      recipient: head,
      letterText,
      campaignSlug: null,
    });
    mockedResolveRecipientSelection.mockReturnValue({
      ok: true,
      recipient: head,
      availableCount: 1,
      relation: "institutional",
    });
    mockedBuildResendDebugPayload.mockReturnValue({} as never);
    mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
    mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });

    await expect(resendLetterAction(
      { ...data },
      { kind: "landesregierung", addressee: "head" },
      letterText,
      proof,
    )).resolves.toEqual({ success: true });
    expect(mockedPrepareLetterEmail).toHaveBeenCalledWith(expect.objectContaining({ recipient: head }));
  });

  describe("Partei-Regel mit Ersatz-Empfänger", () => {
    const partyBackupCampaign = {
      slug: "demokratiearbeit-finanzieren",
      targetLevel: "Bund",
      targetState: null,
      targetRecipient: null,
      targetPoliticianIds: [],
      targetParties: ["CDU/CSU", "SPD"],
      backupRecipient: {
        organizationName: "Bundesministerium für Bildung, Familie, Senioren, Frauen und Jugend",
        personName: "Frau Bundesministerin Karin Prien",
        role: "Bundesministerin",
        salutation: "Sehr geehrte Frau Bundesministerin Prien,",
        street: "Glinkastraße",
        houseNumber: "24",
        postalCode: "10117",
        city: "Berlin",
        countryCode: "DE",
      },
      topic: null,
    } as const;
    const campaignInfo = {
      slug: "demokratiearbeit-finanzieren",
      title: "Demokratiearbeit finanzieren",
    };

    it("löst campaign_fixed serverseitig aus der Kampagne auf, wenn die PLZ keinen lokalen Treffer hat", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(partyBackupCampaign as never);

      await expect(selectPoliticianAction(
        { ...data, plz: "10243", campaign: campaignInfo },
        { kind: "campaign_fixed" }
      )).resolves.toMatchObject({ preCheckOk: true });

      expect(mockedResolveRecipientSelection).toHaveBeenCalledWith(
        "10243",
        { kind: "campaign_fixed" },
        expect.objectContaining({
          campaignFixedRecipient: buildCampaignFixedRecipient(partyBackupCampaign.backupRecipient),
        })
      );
    });

    it("lehnt campaign_fixed ab, wenn die PLZ einen lokalen Treffer der Parteien hat", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(partyBackupCampaign as never);

      await expect(selectPoliticianAction(
        { ...data, plz: "28195", campaign: campaignInfo },
        { kind: "campaign_fixed" }
      )).resolves.toEqual({ error: "server_error", message: "Empfänger nicht gefunden." });
      expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
    });

    it("lehnt campaign_fixed ab, wenn die Kampagne keinen Ersatz-Empfänger hat", async () => {
      mockedGetPublicCampaignBySlug.mockResolvedValue(
        { ...partyBackupCampaign, backupRecipient: null } as never
      );

      await expect(selectPoliticianAction(
        { ...data, plz: "10243", campaign: campaignInfo },
        { kind: "campaign_fixed" }
      )).resolves.toEqual({ error: "server_error", message: "Empfänger nicht gefunden." });
      expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
    });

    it("Resend akzeptiert campaign_fixed ohne lokalen Treffer und lehnt es mit lokalem Treffer ab", async () => {
      const recipient = buildCampaignFixedRecipient(partyBackupCampaign.backupRecipient);
      const letterText = `${recipient.salutation}\n\nEin fertiger Brief.`;
      mockedGetPublicCampaignBySlug.mockResolvedValue(partyBackupCampaign as never);
      mockedResolveRecipientSelection.mockReturnValue({
        ok: true,
        recipient,
        availableCount: 1,
        relation: "institutional",
      });
      mockedBuildResendDebugPayload.mockReturnValue({} as never);
      mockedPrepareLetterEmail.mockReturnValue({ feedbackToken: "token", params: {} as never });
      mockedSendLetterEmail.mockResolvedValue({ success: true, messageId: "id" });
      const proofFor10243 = createGenerationProof({
        letterId: "11111111-1111-4111-8111-111111111111",
        issueText: data.issueText,
        plz: "10243",
        recipient,
        letterText,
        campaignSlug: partyBackupCampaign.slug,
      });

      await expect(resendLetterAction(
        { ...data, plz: "10243", campaign: campaignInfo },
        { kind: "campaign_fixed" },
        letterText,
        proofFor10243,
      )).resolves.toEqual({ success: true });

      jest.clearAllMocks();
      mockedCheckRateLimit.mockReturnValue({ allowed: true });
      mockedGetPublicCampaignBySlug.mockResolvedValue(partyBackupCampaign as never);
      await expect(resendLetterAction(
        { ...data, plz: "28195", campaign: campaignInfo },
        { kind: "campaign_fixed" },
        letterText,
        proofFor10243,
      )).resolves.toEqual({ error: "validation", message: "Empfänger nicht gefunden." });
      expect(mockedResolveRecipientSelection).not.toHaveBeenCalled();
    });
  });
});
