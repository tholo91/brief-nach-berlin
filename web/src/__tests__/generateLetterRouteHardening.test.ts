jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: jest.fn(),
}));
jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/lookup/resolveRecipient", () => ({ resolveRecipientSelection: jest.fn() }));
jest.mock("@/lib/lookup/routingToken", () => ({ verifyRoutingToken: jest.fn() }));
jest.mock("@/lib/moderation/moderateText", () => ({ moderateText: jest.fn() }));
jest.mock("@/lib/generation/generateLetter", () => ({ generateLetter: jest.fn() }));
jest.mock("@/lib/enrichment/fetchMdbContext", () => ({ fetchMdbContext: jest.fn() }));
jest.mock("@/lib/email/sendLetterEmail", () => ({
  sendLetterEmail: jest.fn(),
  prepareLetterEmail: jest.fn(),
}));
jest.mock("@/lib/email/sendFollowupEmail", () => ({ sendFollowupEmail: jest.fn() }));
jest.mock("@/lib/email/computeFollowupSlot", () => ({ computeFollowupSlot: jest.fn() }));
jest.mock("@/lib/email/buildDebugPayload", () => ({ buildDebugPayload: jest.fn() }));
jest.mock("@/lib/rateLimit", () => {
  const mockCheckRateLimit = jest.fn();
  return {
  checkRateLimit: mockCheckRateLimit,
  checkOriginRateLimit: jest.fn((kind: string, ipHash: string, classBucketId?: string | null) =>
    mockCheckRateLimit(classBucketId ? `${kind}:class:${classBucketId}` : `${kind}:ip:${ipHash}`, 10, 3_600_000)
  ),
  hashIdentifier: jest.fn(),
  LIMITS: {
    LETTERS_PER_IP: { max: 10, windowMs: 3_600_000 },
    LETTERS_PER_EMAIL: { max: 3, windowMs: 86_400_000 },
  },
  };
});
jest.mock("@/lib/counter", () => ({ incrementLetterCounters: jest.fn() }));
jest.mock("@/lib/campaigns/repository", () => ({ getPublicCampaignBySlug: jest.fn() }));
jest.mock("@/lib/campaigns/milestoneNotification", () => ({
  claimAndSendCampaignMilestone: jest.fn(),
}));
jest.mock("@/lib/campaigns/globalLetterMilestoneNotification", () => ({
  claimAndSendGlobalLetterMilestone: jest.fn(),
}));
jest.mock("@/lib/actions/letterSignals", () => ({
  markLetterSignalGeneratedAction: jest.fn(async () => ({ ok: true })),
}));
jest.mock("@/lib/mistral", () => ({
  MistralProviderUnavailableError: class extends Error {},
  MistralStageError: class extends Error {
    readonly stage: string;
    readonly statusCode: number | undefined;
    readonly cause: unknown;
    constructor(stage: string, cause: unknown) {
      super(`Mistral ${stage} failed`);
      this.name = "MistralStageError";
      this.stage = stage;
      this.cause = cause;
      this.statusCode = typeof (cause as { status?: unknown })?.status === "number"
        ? (cause as { status: number }).status
        : undefined;
    }
  },
}));

import { after } from "next/server";
import { POST } from "@/app/api/generate-letter/route";
import { claimAndSendCampaignMilestone } from "@/lib/campaigns/milestoneNotification";
import { claimAndSendGlobalLetterMilestone } from "@/lib/campaigns/globalLetterMilestoneNotification";
import { sendLetterEmail, prepareLetterEmail } from "@/lib/email/sendLetterEmail";
import { generateLetter } from "@/lib/generation/generateLetter";
import { resolveRecipientSelection } from "@/lib/lookup/resolveRecipient";
import { moderateText } from "@/lib/moderation/moderateText";
import { verifyRoutingToken } from "@/lib/lookup/routingToken";
import { checkRateLimit, hashIdentifier } from "@/lib/rateLimit";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";
import { incrementLetterCounters } from "@/lib/counter";
import { MistralStageError } from "@/lib/mistral";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";

function requestWith(body: unknown) {
  return {
    json: async () => body,
    headers: new Headers(),
  } as Parameters<typeof POST>[0];
}

describe("generate-letter RecipientSelection hardening", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.LANDTAG_ROUTING_ENABLED = "false";
    process.env.LETTER_PROMPT_LEVEL_AWARE = "true";
    process.env.LETTER_SIGNAL_TOKEN_SECRET = "generate-letter-route-test-secret";
    process.env.LETTER_SIGNAL_EMAIL_HASH_SECRET = "generate-letter-route-email-test-secret";
  });

  it("liefert einen persönlichen Brief aus, ohne ihn durch moderateText abzubrechen", async () => {
    const recipient = {
      kind: "rathaus" as const,
      level: "Kommune" as const,
      recipientKind: "buergermeisteramt" as const,
      gemeindeName: "Musterstadt",
      plz: "28203",
      label: "Bürgermeisteramt Musterstadt",
      postalAddress: "Musterstraße 1",
      address: { source: "fallback" as const },
    };
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
    jest.mocked(hashIdentifier).mockReturnValue("hashed");
    jest.mocked(resolveRecipientSelection).mockReturnValue({
      ok: true,
      availableCount: 1,
      relation: "institutional",
      recipient,
    });
    jest.mocked(generateLetter).mockResolvedValue({
      letter: "Sachlich umformulierter persönlicher Brief.",
      topic: null,
      selectedRecipient: recipient,
      selectedPolitician: null,
      politicalLevel: "Kommune",
      wordCount: 4,
      wordCountInRange: false,
      fallbackUsed: false,
      mdbContextUsed: false,
      retried: false,
      model: "test-model",
      temperature: 0,
      generationMs: 1,
    });
    jest.mocked(moderateText).mockResolvedValue({
      flagged: true,
      categories: ["hate_and_discrimination"],
    });

    const response = await POST(requestWith({
      wizardData: {
        plz: "28203",
        email: "test@example.org",
        issueText: "Verdammt, hier muss sich endlich etwas ändern.",
        letterLength: "1.5",
        toneLevel: 5,
      },
      selection: { kind: "rathaus" },
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      letterText: "Sachlich umformulierter persönlicher Brief.",
    });
    expect(moderateText).not.toHaveBeenCalled();
  });

  it("behandelt eine beendete Kampagne wie einen freien Brief ohne Kampagnenzähler", async () => {
    const recipient = {
      kind: "rathaus" as const,
      level: "Kommune" as const,
      recipientKind: "buergermeisteramt" as const,
      gemeindeName: "Musterstadt",
      plz: "28203",
      label: "Bürgermeisteramt Musterstadt",
      postalAddress: "Musterstraße 1",
      address: { source: "fallback" as const },
    };
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
    jest.mocked(hashIdentifier).mockReturnValue("hashed");
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue({
      slug: "alte-kampagne",
      targetLevel: "Bund",
      targetState: null,
      targetRecipient: null,
      targetPoliticianIds: [],
      topic: null,
      endsAt: "2026-01-01T22:59:59.000Z",
    } as never);
    jest.mocked(resolveRecipientSelection).mockReturnValue({
      ok: true,
      availableCount: 1,
      relation: "institutional",
      recipient,
    });
    jest.mocked(generateLetter).mockResolvedValue({
      letter: "Ein normaler Brief.",
      topic: null,
      selectedRecipient: recipient,
      selectedPolitician: null,
      politicalLevel: "Kommune",
      wordCount: 4,
      wordCountInRange: false,
      fallbackUsed: false,
      mdbContextUsed: false,
      retried: false,
      model: "test-model",
      temperature: 0,
      generationMs: 1,
    });

    const response = await POST(requestWith({
      wizardData: {
        plz: "28203",
        email: "test@example.org",
        issueText: "Ein ausreichend langes Anliegen für den Test.",
        letterLength: "1.5",
        toneLevel: 3,
        campaign: { slug: "alte-kampagne", title: "Alte Kampagne" },
      },
      selection: { kind: "rathaus" },
    }));

    expect(response.status).toBe(200);
    expect(incrementLetterCounters).toHaveBeenCalledWith(undefined);
    expect(resolveRecipientSelection).toHaveBeenCalledWith(
      "28203",
      { kind: "rathaus" },
      expect.objectContaining({ campaignSlug: null, campaignFixedRecipient: null }),
    );
  });

  it.each([
    { kind: "mdl", selectedPoliticianId: "12" },
    { kind: "landesregierung", selectedPoliticianId: 1 },
    { kind: "landesregierung", address: "Manipulierte Adresse" },
    { kind: "landesregierung", bundeslandKey: "XX" },
    { kind: "rathaus", selectedPoliticianId: 1 },
    { kind: "anderes" },
  ])("weist eine ungültige Auswahl am finalen API-Boundary ab", async (selection) => {
    const response = await POST(requestWith({ wizardData: {}, selection }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Ungültige Anfrage." });
  });

  it("maps a staged provider 400 to a technical upstream response", async () => {
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
    jest.mocked(hashIdentifier).mockReturnValue("hashed");
    jest.mocked(resolveRecipientSelection).mockReturnValue({
      ok: true,
      availableCount: 1,
      relation: "institutional",
      recipient: {
        kind: "rathaus",
        level: "Kommune",
        recipientKind: "buergermeisteramt",
        gemeindeName: "Musterstadt",
        plz: "28203",
        label: "Bürgermeisteramt Musterstadt",
        postalAddress: "Musterstraße 1",
        address: { source: "fallback" },
      },
    });
    jest.mocked(generateLetter).mockRejectedValue(
      new MistralStageError("generation", Object.assign(new Error("Bad schema"), { status: 400 })),
    );

    const response = await POST(requestWith({
      wizardData: {
        plz: "28203",
        email: "test@example.org",
        issueText: "Ein ausreichend langes Anliegen für den Test.",
        letterLength: "1.5",
        toneLevel: 3,
      },
      selection: { kind: "rathaus" },
    }));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      errorId: expect.any(String),
      detail: { name: "MistralStageError", status: 400, stage: "generation" },
      retrySafe: true,
    });
  });

  it("reports Mistral 429 type, code and retry-after as upstream detail", async () => {
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
    jest.mocked(hashIdentifier).mockReturnValue("hashed");
    jest.mocked(resolveRecipientSelection).mockReturnValue({
      ok: true,
      availableCount: 1,
      relation: "institutional",
      recipient: {
        kind: "rathaus",
        level: "Kommune",
        recipientKind: "buergermeisteramt",
        gemeindeName: "Musterstadt",
        plz: "28203",
        label: "Bürgermeisteramt Musterstadt",
        postalAddress: "Musterstraße 1",
        address: { source: "fallback" },
      },
    });
    jest.mocked(generateLetter).mockRejectedValue(
      new MistralStageError("generation", Object.assign(new Error("Rate limited"), {
        status: 429,
        body: JSON.stringify({ message: "Service tier capacity exceeded for this model.", type: "service_tier_capacity_exceeded", code: "3505" }),
        headers: new Headers({ "retry-after": "2" }),
      })),
    );

    const response = await POST(requestWith({
      wizardData: {
        plz: "28203",
        email: "test@example.org",
        issueText: "Ein ausreichend langes Anliegen für den Test.",
        letterLength: "1.5",
        toneLevel: 3,
      },
      selection: { kind: "rathaus" },
    }));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      errorId: expect.any(String),
      detail: {
        name: "MistralStageError",
        status: 429,
        stage: "generation",
        upstream: {
          type: "service_tier_capacity_exceeded",
          code: "3505",
          message: "Service tier capacity exceeded for this model.",
          retryAfter: "2",
        },
      },
      retrySafe: true,
    });
  });

  it("marks an own IP limit as 429 with cause ip and logs without personal data", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: false, retryAfterSeconds: 42 });

    const response = await POST(requestWith({
      wizardData: {
        plz: "28203",
        email: "test@example.org",
        issueText: "Ein ausreichend langes Anliegen für den Test.",
        letterLength: "1.5",
        toneLevel: 3,
      },
      selection: { kind: "rathaus" },
    }));

    expect(response.status).toBe(429);
    await expect(response.json()).resolves.toMatchObject({
      detail: { name: "RateLimit", status: 429, cause: "ip" },
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("cause=ip retryAfter=42s"));
    expect(warn.mock.calls.flat().join(" ")).not.toContain("test@example.org");
    warn.mockRestore();
  });

  describe("generischer 500 und Zuständigkeits-Hinweis", () => {
    const rathaus = {
      kind: "rathaus" as const,
      level: "Kommune" as const,
      recipientKind: "buergermeisteramt" as const,
      gemeindeName: "Musterstadt",
      plz: "28203",
      label: "Bürgermeisteramt Musterstadt",
      postalAddress: "Musterstraße 1",
      address: { source: "fallback" as const },
    };

    function arrange() {
      jest.spyOn(console, "error").mockImplementation(() => undefined);
      jest.spyOn(console, "log").mockImplementation(() => undefined);
      jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
      jest.mocked(hashIdentifier).mockReturnValue("hashed");
      jest.mocked(resolveRecipientSelection).mockReturnValue({
        ok: true,
        availableCount: 1,
        relation: "institutional",
        recipient: rathaus,
      });
    }

    function postLetter(body: Record<string, unknown> = {}, campaign?: { slug: string; title: string }) {
      return POST(requestWith({
        wizardData: {
          plz: "28203",
          email: "test@example.org",
          issueText: "Ein ausreichend langes Anliegen für den Test.",
          letterLength: "1.5",
          toneLevel: 3,
          ...(campaign ? { campaign } : {}),
        },
        selection: { kind: "rathaus" },
        ...body,
      }));
    }

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it("antwortet bei einem unbekannten Fehler mit 500 und retrySafe, ohne Mail-Job", async () => {
      arrange();
      jest.mocked(generateLetter).mockRejectedValue(new Error("boom"));

      const response = await postLetter();

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        errorId: expect.any(String),
        detail: expect.any(Object),
        retrySafe: true,
      });
      expect(after).not.toHaveBeenCalled();
    });

    it.each([
      { name: "ohne Kampagne", endsAt: undefined, expected: "Bund" },
      { name: "mit laufender Kampagne", endsAt: null, expected: undefined },
      { name: "mit beendeter Kampagne", endsAt: "2026-01-01T22:59:59.000Z", expected: "Bund" },
    ])("übergibt den Zuständigkeits-Hinweis $name als $expected", async ({ endsAt, expected }) => {
      arrange();
      jest.mocked(verifyRoutingToken).mockReturnValueOnce({
        primary: { level: "Bund", confidence: "high" },
      } as never);
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(
        endsAt === undefined
          ? null
          : ({
              slug: "kampagne",
              targetLevel: "Bund",
              targetState: null,
              targetRecipient: null,
              targetPoliticianIds: [],
              topic: null,
              endsAt,
            } as never),
      );
      jest.mocked(generateLetter).mockResolvedValue({
        letter: "Ein normaler Brief.",
        topic: null,
        selectedRecipient: rathaus,
        selectedPolitician: null,
        politicalLevel: "Kommune",
        wordCount: 4,
        wordCountInRange: false,
        fallbackUsed: false,
        mdbContextUsed: false,
        retried: false,
        model: "test-model",
        temperature: 0,
        generationMs: 1,
      });

      const response = await postLetter(
        { routingToken: "signed-routing-token" },
        endsAt === undefined ? undefined : { slug: "kampagne", title: "Kampagne" },
      );

      expect(response.status).toBe(200);
      const firstArg = jest.mocked(generateLetter).mock.calls[0]![0] as {
        mismatchRecommendedLevel?: string;
      };
      expect(firstArg.mismatchRecommendedLevel).toBe(expected);
    });
  });

  describe("Meilenstein-Mail im after()-Block", () => {
    beforeEach(() => {
      jest.spyOn(console, "error").mockImplementation(() => undefined);
      jest.spyOn(console, "log").mockImplementation(() => undefined);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    const recipient = {
      kind: "rathaus" as const,
      level: "Kommune" as const,
      recipientKind: "buergermeisteramt" as const,
      gemeindeName: "Musterstadt",
      plz: "28203",
      label: "Bürgermeisteramt Musterstadt",
      postalAddress: "Musterstraße 1",
      address: { source: "fallback" as const },
    };

    function arrange(campaign: unknown, letterNumber: number) {
      jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
      jest.mocked(hashIdentifier).mockReturnValue("hashed");
      jest.mocked(getPublicCampaignBySlug).mockResolvedValue(campaign as never);
      jest.mocked(incrementLetterCounters).mockResolvedValue(letterNumber);
      jest.mocked(resolveRecipientSelection).mockReturnValue({
        ok: true,
        availableCount: 1,
        relation: "institutional",
        recipient,
      });
      jest.mocked(generateLetter).mockResolvedValue({
        letter: "Ein normaler Brief.",
        topic: null,
        selectedRecipient: recipient,
        selectedPolitician: null,
        politicalLevel: "Kommune",
        wordCount: 4,
        wordCountInRange: false,
        fallbackUsed: false,
        mdbContextUsed: false,
        retried: false,
        model: "test-model",
        temperature: 0,
        generationMs: 1,
      });
      jest.mocked(prepareLetterEmail).mockReturnValue({ params: {}, feedbackToken: "t" } as never);
      jest.mocked(sendLetterEmail).mockResolvedValue({ success: false });
    }

    function postLetter(campaign?: { slug: string; title: string; logoPath?: string }) {
      return POST(requestWith({
        wizardData: {
          plz: "28203",
          email: "test@example.org",
          issueText: "Ein ausreichend langes Anliegen für den Test.",
          letterLength: "1.5",
          toneLevel: 3,
          ...(campaign ? { campaign } : {}),
        },
        selection: { kind: "rathaus" },
      }));
    }

    async function runAfter() {
      expect(after).toHaveBeenCalledTimes(1);
      await (jest.mocked(after).mock.calls[0]![0] as () => Promise<void>)();
    }

    it("löst den Claim einmal für die laufende Kampagne aus", async () => {
      arrange(
        {
          slug: "laufende-kampagne",
          targetLevel: "Bund",
          targetState: null,
          targetRecipient: null,
          targetPoliticianIds: [],
          topic: null,
          endsAt: null,
        },
        1234,
      );

      const response = await postLetter({ slug: "laufende-kampagne", title: "Laufende Kampagne" });
      await runAfter();

      expect(response.status).toBe(200);
      expect(incrementLetterCounters).toHaveBeenCalledWith("laufende-kampagne");
      expect(claimAndSendCampaignMilestone).toHaveBeenCalledTimes(1);
      expect(claimAndSendCampaignMilestone).toHaveBeenCalledWith("laufende-kampagne");
    });

    it("formuliert Briefe für pausierte Kampagnen ohne Zähler und Meilensteine", async () => {
      const campaign = { slug: "bmk", title: "Bildungsministerkonferenz" };
      arrange({
        ...campaign,
        status: "paused",
        targetLevel: "Bund",
        targetState: null,
        targetRecipient: null,
        targetPoliticianIds: [],
        topic: null,
        endsAt: null,
      }, 1234);

      const response = await postLetter(campaign);
      await runAfter();

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.letterText).toBe("Ein normaler Brief.");
      expect(body).not.toHaveProperty("letterNumber");
      expect(generateLetter).toHaveBeenCalledWith(expect.objectContaining({ fromCampaign: true }));
      expect(incrementLetterCounters).not.toHaveBeenCalled();
      expect(claimAndSendCampaignMilestone).not.toHaveBeenCalled();
      expect(claimAndSendGlobalLetterMilestone).not.toHaveBeenCalled();
    });

    it("nimmt das Kampagnenlogo für die Mail aus der DB, nicht vom Client", async () => {
      arrange(
        {
          slug: "laufende-kampagne",
          logoPath: "laufende-kampagne/logo.webp",
          targetLevel: "Bund",
          targetState: null,
          targetRecipient: null,
          targetPoliticianIds: [],
          topic: null,
          endsAt: null,
        },
        1234,
      );

      const response = await postLetter({
        slug: "laufende-kampagne",
        title: "Laufende Kampagne",
        logoPath: "fremd/logo.webp",
      });
      await runAfter();

      expect(response.status).toBe(200);
      expect(prepareLetterEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          campaign: expect.objectContaining({
            slug: "laufende-kampagne",
            logoPath: "laufende-kampagne/logo.webp",
          }),
        }),
      );
    });

    it.each([999, 1000, 1001, 2000])(
      "übergibt den globalen Zählerstand %i an den Meilenstein-Claim",
      async (letterNumber) => {
        arrange(null, letterNumber);

        const response = await postLetter();
        await runAfter();

        expect(response.status).toBe(200);
        expect(claimAndSendGlobalLetterMilestone).toHaveBeenCalledTimes(1);
        expect(claimAndSendGlobalLetterMilestone).toHaveBeenCalledWith(letterNumber);
      },
    );

    it("löst keinen Claim für einen Brief ohne Kampagne aus", async () => {
      arrange(null, 1234);

      await postLetter();
      await runAfter();

      expect(claimAndSendCampaignMilestone).not.toHaveBeenCalled();
    });

    it("löst keinen Claim für eine beendete Kampagne aus", async () => {
      arrange(
        {
          slug: "alte-kampagne",
          targetLevel: "Bund",
          targetState: null,
          targetRecipient: null,
          targetPoliticianIds: [],
          topic: null,
          endsAt: "2026-01-01T22:59:59.000Z",
        },
        1234,
      );

      await postLetter({ slug: "alte-kampagne", title: "Alte Kampagne" });
      await runAfter();

      expect(claimAndSendCampaignMilestone).not.toHaveBeenCalled();
    });
  });
});

describe("generate-letter: Landesregierung eines anderen Bundeslandes", () => {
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
  const selection = { kind: "landesregierung", addressee: "head", bundeslandKey: "BY" } as const;

  function setup(recipientKey: "BY" | "HB") {
    const recipient = getLandesregierungRecipient(recipientKey, "head")!;
    jest.clearAllMocks();
    process.env.LANDTAG_ROUTING_ENABLED = "false";
    process.env.LETTER_PROMPT_LEVEL_AWARE = "true";
    process.env.LETTER_SIGNAL_TOKEN_SECRET = "generate-letter-route-test-secret";
    process.env.LETTER_SIGNAL_EMAIL_HASH_SECRET = "generate-letter-route-email-test-secret";
    jest.mocked(checkRateLimit).mockReturnValue({ allowed: true });
    jest.mocked(hashIdentifier).mockReturnValue("hashed");
    jest.mocked(getPublicCampaignBySlug).mockResolvedValue(landCampaign as never);
    jest.mocked(resolveRecipientSelection).mockReturnValue({
      ok: true,
      availableCount: 1,
      relation: "institutional",
      recipient,
    });
    jest.mocked(generateLetter).mockResolvedValue({
      letter: "Ein Brief.",
      topic: null,
      selectedRecipient: recipient,
      selectedPolitician: null,
      politicalLevel: "Land",
      wordCount: 2,
      wordCountInRange: false,
      fallbackUsed: false,
      mdbContextUsed: false,
      retried: false,
      model: "test-model",
      temperature: 0,
      generationMs: 1,
    });
  }

  const body = (sel: unknown) => ({
    wizardData: {
      plz: "28203",
      email: "test@example.org",
      issueText: "Ein ausreichend langes Anliegen für den Test.",
      letterLength: "1.5",
      toneLevel: 3,
      campaign: { slug: landCampaign.slug, title: "Prüfungsverfahren" },
    },
    selection: sel,
  });

  it("übergibt das Bundesland der PLZ als senderBundeslandName und die Zusatz-Länder an den Guard", async () => {
    setup("BY");
    const response = await POST(requestWith(body(selection)));

    expect(response.status).toBe(200);
    expect(resolveRecipientSelection).toHaveBeenCalledWith(
      "28203",
      selection,
      expect.objectContaining({
        campaignLandTarget: expect.objectContaining({ extraStates: ["BY", "SN", "HE"] }),
      }),
    );
    expect(generateLetter).toHaveBeenCalledWith(
      expect.objectContaining({ senderBundeslandName: "Bremen" }),
    );
  });

  it("setzt senderBundeslandName nicht, wenn der Empfänger im eigenen Bundesland sitzt", async () => {
    setup("HB");
    const response = await POST(requestWith(body({ kind: "landesregierung", addressee: "head" })));

    expect(response.status).toBe(200);
    const input = jest.mocked(generateLetter).mock.calls[0][0];
    expect(input).not.toHaveProperty("senderBundeslandName");
  });
});
