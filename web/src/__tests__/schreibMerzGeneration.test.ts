jest.mock("@/lib/mistral", () => ({
  mistral: { chat: { complete: jest.fn() } },
  withMistralRetry: <T,>(_label: string, fn: () => Promise<T>) => fn(),
  MISTRAL_MODELS: {
    letter: "mistral-large-latest",
    levelRouting: "mistral-small-latest",
  },
  MistralStageError: class extends Error {
    constructor(stage: string, cause: unknown) {
      super(`Mistral ${stage} failed`);
      Object.assign(this, { stage, cause });
    }
  },
}));

import { mistral } from "@/lib/mistral";
import {
  buildSystemPrompt,
  buildUserPrompt,
  generateLetter,
} from "@/lib/generation/generateLetter";
import { getBundeskanzlerRecipient } from "@/lib/lookup/bundeskanzlerRecipient";
import { getCampaignFixedRecipient } from "@/lib/lookup/campaignFixedRecipient";
import { resolveRecipientSelection } from "@/lib/lookup/resolveRecipient";
import type { GenerateLetterInput } from "@/lib/types/wizard";

const bundeskanzler = getBundeskanzlerRecipient();

function input(): GenerateLetterInput {
  return {
    issueText: "Bezahlbarer Wohnraum ist für junge Menschen wichtig.",
    politicians: [],
    level: "Bund",
    bundeskanzler,
  };
}

describe("Schreib-Merz letter generation", () => {
  beforeEach(() => {
    (mistral.chat.complete as jest.Mock).mockReset();
  });

  it("uses a chancellor-specific, party-neutral system prompt", () => {
    const prompt = buildSystemPrompt(input());

    expect(prompt).toContain("STRATEGIE FÜR DEN BUNDESKANZLER");
    expect(prompt).toContain(
      'Anrede: exakt "Sehr geehrter Herr Bundeskanzler,"',
    );
    expect(prompt).toContain("politische Führung der Bundesregierung");
    expect(prompt).toContain("PARTEI-NEUTRALITÄT (Bundeskanzler)");
    expect(prompt).toContain(
      "Versprich KEINE Weiterleitung, Bearbeitung, Antwort oder persönliche Kenntnisnahme.",
    );
    expect(prompt).not.toContain(
      "Alle verfügbaren Politiker sind Bundestagsabgeordnete.",
    );
    expect(prompt).not.toContain("MdB-KONTEXT NUTZEN");
    expect(prompt).not.toContain("WAHLKREIS-BEZUG KONKRET");
    expect(prompt).not.toContain("- CDU/CSU:");
  });

  it("sends only the trusted chancellor identity and salutation to the model", () => {
    const prompt = buildUserPrompt(input(), 200, 280, 3);

    expect(prompt).toContain("Bundeskanzler Friedrich Merz");
    expect(prompt).toContain("Sehr geehrter Herr Bundeskanzler,");
    expect(prompt).toContain("Bundeskanzleramt, Berlin");
    expect(prompt).toContain('"id": 0');
    expect(prompt).not.toContain('"party"');
    expect(prompt).not.toContain('"wahlkreis"');
    expect(prompt).not.toContain("<mdb_kontext>");
  });

  it("keeps the trusted chancellor regardless of the model-selected ID", async () => {
    const letter = Array.from(
      { length: 260 },
      (_, index) => `Wort${index}`,
    ).join(" ");
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [
        {
          message: {
            content: JSON.stringify({
              selected_politician_id: 999,
              letter,
            }),
          },
        },
      ],
    });

    const result = await generateLetter(input());

    expect(result.selectedRecipient).toBe(bundeskanzler);
    expect(result.selectedPolitician).toBeNull();
    expect(result.politicalLevel).toBe("Bund");
    expect(result.fallbackUsed).toBe(false);
    expect(result.mdbContextUsed).toBe(false);
  });
});

it("keeps Merz as the fixed recipient of a separate campaign", async () => {
  const campaignFixedRecipient = getCampaignFixedRecipient({
    targetLevel: "Fixed",
    targetRecipient: {
      organizationName: bundeskanzler.officeName,
      personName: bundeskanzler.label,
      role: "Bundeskanzler",
      salutation: bundeskanzler.anrede,
      street: "Willy-Brandt-Straße",
      houseNumber: "1",
      postalCode: "10557",
      city: "Berlin",
      countryCode: "DE",
    },
  });
  const resolved = resolveRecipientSelection("39104", { kind: "campaign_fixed" }, {
    campaignSlug: "pruefungsverfahren-merz",
    campaignFixedRecipient,
  });
  if (!resolved.ok || resolved.recipient.kind !== "campaign_fixed") {
    throw new Error("Der feste Kampagnenempfänger konnte nicht aufgelöst werden.");
  }

  const issueText = "Der Bund soll sich an der ergebnisoffenen Arbeitsgruppe beteiligen.";
  jest.mocked(mistral.chat.complete).mockReset().mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({
      selected_politician_id: 999,
      letter: `Bitte beteiligen Sie den Bund an der Arbeitsgruppe. ${Array(8).fill(issueText).join(" ")}`,
    }) } }],
  } as Awaited<ReturnType<typeof mistral.chat.complete>>);

  const result = await generateLetter({
    issueText,
    politicians: [],
    level: "Fixed",
    campaignFixedRecipient: resolved.recipient,
    fromCampaign: true,
  });

  expect(result.selectedRecipient).toMatchObject({
    personName: "Bundeskanzler Friedrich Merz",
    postalAddress: expect.stringContaining("Willy-Brandt-Straße 1, 10557 Berlin"),
  });
  expect(result.letter).toMatch(/^Sehr geehrter Herr Bundeskanzler,/);
  expect(result.letter).toContain("Arbeitsgruppe");
  expect(mistral.chat.complete).toHaveBeenCalledWith(expect.objectContaining({
    messages: expect.arrayContaining([expect.objectContaining({
      role: "user",
      content: expect.stringContaining(issueText),
    })]),
  }));
});
