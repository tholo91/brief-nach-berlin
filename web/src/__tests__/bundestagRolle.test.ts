jest.mock("@/lib/mistral", () => ({
  mistral: { chat: { complete: jest.fn() } },
  withMistralRetry: <T,>(_label: string, fn: () => Promise<T>) => fn(),
  MISTRAL_MODELS: { letter: "mistral-large-latest", levelRouting: "mistral-small-latest" },
  MistralStageError: class extends Error {},
}));

import { bundestagRolle } from "@/lib/lookup/bundestagRolle";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/generation/generateLetter";
import type { GenerateLetterInput } from "@/lib/types/wizard";
import type { Politician } from "@/lib/types/politician";

const mdb = (party: string, level: Politician["level"] = "Bund"): Politician => ({
  id: 1,
  politicianId: 10,
  firstName: "Anna",
  lastName: "Müller",
  title: null,
  party,
  wahlkreisId: 55,
  wahlkreisName: "Bremen I",
  level,
  postalAddress: "Platz der Republik 1, 11011 Berlin",
  isDirect: true,
  abgeordnetenwatchUrl: null,
});

const input = (overrides: Partial<GenerateLetterInput>): GenerateLetterInput => ({
  issueText: "Die Schlaglöcher in der Goethestraße sind gefährlich.",
  politicians: [mdb("SPD")],
  ...overrides,
});

describe("bundestagRolle", () => {
  it("ordnet Koalition und Opposition zu", () => {
    expect(bundestagRolle("SPD")).toBe("Regierungsfraktion");
    expect(bundestagRolle("CDU/CSU")).toBe("Regierungsfraktion");
    expect(bundestagRolle("BÜNDNIS 90/­DIE GRÜNEN")).toBe("Opposition");
    expect(bundestagRolle("Die Linke")).toBe("Opposition");
    expect(bundestagRolle("AfD")).toBe("Opposition");
    expect(bundestagRolle("fraktionslos")).toBeNull();
    expect(bundestagRolle("")).toBeNull();
  });
});

describe("Rolle im Briefprompt", () => {
  it("gibt Bund-MdBs ihre Rolle im Empfänger-Block mit", () => {
    const user = buildUserPrompt(input({ politicians: [mdb("CDU/CSU"), { ...mdb("Die Linke"), id: 2 }] }), 220, 280, 3);
    expect(user).toContain('"rolle": "Regierungsfraktion"');
    expect(user).toContain('"rolle": "Opposition"');
  });

  it("lässt die Rolle bei Landtagsabgeordneten weg", () => {
    const user = buildUserPrompt(input({ level: "Land", politicians: [mdb("CDU", "Land")] }), 220, 280, 3);
    expect(user).not.toContain('"rolle"');
    expect(buildSystemPrompt(input({ level: "Land", politicians: [mdb("CDU", "Land")] }))).not.toContain(
      "ROLLE IM BUNDESTAG"
    );
  });

  it("enthält den Rollen-Block nur im normalen Bund-Pfad", () => {
    expect(buildSystemPrompt(input({ level: "Bund" }))).toContain("ROLLE IM BUNDESTAG");
    expect(buildSystemPrompt(input({ level: "Bund", politicians: [mdb("fraktionslos")] }))).not.toContain(
      "ROLLE IM BUNDESTAG"
    );
  });
});
