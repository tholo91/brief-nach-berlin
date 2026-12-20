/**
 * Level-aware Prompt-Tests (999.6, LOCK-1):
 * - Bund bleibt byte-identisch zum heutigen Prompt (Snapshot-Gleichheit).
 * - Flag aus → alle Ebenen bekommen den Bund-Prompt.
 * - Land/Kommune-Branches enthalten ihre Strategie-Blöcke, keine GG-Artikel.
 * - Kompetenz-Mismatch-Block nur bei bewusstem Override.
 */

// Mistral SDK is ESM-only and breaks ts-jest's CommonJS transform. We don't
// call it here — only the pure prompt helpers — so stub the module out.
jest.mock("@/lib/mistral", () => ({
  mistral: { chat: { complete: jest.fn() } },
  withMistralRetry: <T,>(_label: string, fn: () => Promise<T>) => fn(),
  MISTRAL_MODELS: { letter: "mistral-large-latest", levelRouting: "mistral-small-latest" },
  MistralStageError: class extends Error {
    constructor(stage: string, cause: unknown) {
      super(`Mistral ${stage} failed`);
      this.name = "MistralStageError";
      Object.assign(this, { stage, cause });
    }
  },
}));

import { mistral } from "@/lib/mistral";
import {
  buildSystemPrompt,
  buildUserPrompt,
  generateLetter,
  tonalityBlock,
} from "@/lib/generation/generateLetter";
import type { GenerateLetterInput } from "@/lib/types/wizard";
import type { Politician } from "@/lib/types/politician";
import type { RathausRecipient } from "@/lib/lookup/rathausRecipient";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { getCampaignFixedRecipient } from "@/lib/lookup/campaignFixedRecipient";

const mdb: Politician = {
  id: 1,
  politicianId: 10,
  firstName: "Anna",
  lastName: "Müller",
  title: null,
  party: "SPD",
  wahlkreisId: 55,
  wahlkreisName: "Bremen I",
  level: "Bund",
  postalAddress: "Platz der Republik 1, 11011 Berlin",
  isDirect: true,
  abgeordnetenwatchUrl: null,
};

const mdl: Politician = {
  ...mdb,
  id: 2,
  firstName: "Karl",
  lastName: "Schmidt",
  level: "Land",
  wahlkreisName: "Köln II",
  bundeslandKey: "NW",
  postalAddress: "Landtag Nordrhein-Westfalen, Platz des Landtags 1, 40221 Düsseldorf",
};

const rathaus: RathausRecipient = {
  kind: "rathaus",
  level: "Kommune",
  recipientKind: "buergermeisteramt",
  gemeindeName: "Köln",
  plz: "50667",
  label: "Bürgermeisteramt Köln",
  postalAddress: "Bürgermeisteramt Köln",
  address: { source: "fallback" },
};
const landesregierung = getLandesregierungRecipient("NW")!;
const regierungschef = getLandesregierungRecipient("NW", "head")!;
const fixedCampaignRecipient = getCampaignFixedRecipient({
  targetLevel: "Fixed",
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
})!;

function input(overrides: Partial<GenerateLetterInput> = {}): GenerateLetterInput {
  return {
    issueText: "Die Schlaglöcher in der Goethestraße sind gefährlich.",
    politicians: [mdb],
    ...overrides,
  };
}

describe("buildSystemPrompt: Ebenen", () => {
  it("verwendet für jede Ebene einen passenden Zuständigkeits-Prompt", () => {
    const bund = buildSystemPrompt(input({ level: "Bund" }));
    const land = buildSystemPrompt(input({ level: "Land", politicians: [mdl] }));
    const kommune = buildSystemPrompt(input({ level: "Kommune", rathaus, politicians: [] }));

    expect(bund).toContain("Alle verfügbaren Politiker sind Bundestagsabgeordnete.");
    expect(land).toContain("Alle verfügbaren Politiker sind Landtagsabgeordnete.");
    expect(kommune).toContain("STRATEGIE FÜR DIE KOMMUNALE EBENE");
  });

  it("hängt bei einer bewusst abweichenden Ebene den Mismatch-Block an", () => {
    const prompt = buildSystemPrompt(input({ level: "Bund", mismatchRecommendedLevel: "Land" }));
    expect(prompt).toContain("KOMPETENZ-HINWEIS");
  });
});

describe("tonalityBlock", () => {
  it("enthält keine Beispiel-Opener oder Beispiel-Schlüsse mehr", () => {
    for (const tone of [1, 2, 3, 4, 5]) {
      const block = tonalityBlock(tone);
      expect(block).not.toContain("beispiel_opener");
      expect(block).not.toContain("beispiel_schluss");
      expect(block).not.toContain("Sitzungsperiode");
      expect(block).not.toContain("Geduldsfaden");
    }
  });

  it("hält Stufe 5 deutlich schärfer als Stufe 2, ohne Wut zu erfinden", () => {
    const polite = tonalityBlock(2);
    const sharp = tonalityBlock(5);

    expect(polite).toContain("höflich-konstruktiv");
    expect(polite).toContain("zugewandt");
    expect(sharp).toContain("konfrontativ-aber-respektvoll");
    expect(sharp).toContain("Kantig, fordernd, ungeglättet");
    expect(sharp).toContain("Forderung unmissverständlich");
    expect(sharp).toContain("Bewahre ausdrücklich geäußerte Wut");
    expect(sharp).toContain("Erfinde keine Enttäuschung oder Vorgeschichte");
  });
});

describe("buildSystemPrompt — Empfängerlogik", () => {

  it("Bund default (level fehlt) bleibt ebenfalls der heutige Prompt", () => {
    const prompt = buildSystemPrompt(input());
    expect(prompt).toContain("Alle verfügbaren Politiker sind Bundestagsabgeordnete.");
    expect(prompt).not.toContain("STRATEGIE FÜR DIE LAND-EBENE");
  });

  it("Land: Strategie-Block ersetzt den Bund-Zuständigkeitshinweis", () => {
    const prompt = buildSystemPrompt(input({ level: "Land", politicians: [mdl] }));
    expect(prompt).toContain("Alle verfügbaren Politiker sind Landtagsabgeordnete.");
    expect(prompt).toContain("STRATEGIE FÜR DIE LAND-EBENE");
    expect(prompt).toContain("Landesgesetze");
    expect(prompt).toContain("Zitiere KEINE Grundgesetz-Artikel mit Nummern");
    expect(prompt).not.toContain("Alle verfügbaren Politiker sind Bundestagsabgeordnete.");
    expect(prompt).toContain("ABGEORDNETEN-KONTEXT NUTZEN");
    expect(prompt).not.toContain("MdB-KONTEXT NUTZEN");
    // Anrede bleibt für Land unverändert (kein Gender-Resolve in v1)
    expect(prompt).toContain('Anrede: "Sehr geehrte/r [Titel] [Name],"');
  });

  it("Landesregierung: institutioneller Landes-Prompt ohne Personen-, Partei- oder Ausschusskontext", () => {
    const prompt = buildSystemPrompt(input({
      level: "Land",
      landesregierung,
      politicians: [],
    }));
    expect(prompt).toContain("Der Empfänger ist die Landesregierung oder in einem Stadtstaat der Senat.");
    expect(prompt).toContain('Anrede: exakt "Sehr geehrte Damen und Herren,"');
    expect(prompt).toContain("Landespolitik, Landesverwaltung, Landeshaushalt und Landesgesetzgebung");
    expect(prompt).toContain("Erfinde KEIN Ministerium, Ressort, Programm, Gesetz, Ausschuss");
    expect(prompt).toContain("PARTEI-NEUTRALITÄT (Landesregierung/Senat)");
    expect(prompt).not.toContain("Alle verfügbaren Politiker sind Landtagsabgeordnete");
    expect(prompt).not.toContain("ABGEORDNETEN-KONTEXT NUTZEN");
    expect(prompt).not.toContain("MdB-KONTEXT NUTZEN");
    expect(prompt).not.toContain("- SPD:");
  });

  it("fester Kampagnenempfänger: bindet Anrede und vermeidet erfundene politische Beziehungen", () => {
    const prompt = buildSystemPrompt(input({
      level: "Fixed",
      campaignFixedRecipient: fixedCampaignRecipient,
      politicians: [],
    }));

    expect(prompt).toContain("fest hinterlegte Person oder Organisation");
    expect(prompt).toContain("keine verifizierte politische Ebene");
    expect(prompt).toContain("Funktion oder Zuständigkeit");
    expect(prompt).toContain("keine Partei- oder Wahlkreisbeziehung");
    expect(prompt).toContain('Anrede: exakt "Sehr geehrte Damen und Herren,"');
    expect(prompt).not.toContain("Der Empfänger ist die Landesregierung oder");
    expect(prompt).not.toContain("ABGEORDNETEN-KONTEXT NUTZEN");
  });

  describe("fester Empfänger mit Funktion (Ersatz-Empfänger)", () => {
    const roleRecipient = getCampaignFixedRecipient({
      targetLevel: "Fixed",
      targetRecipient: {
        organizationName: "Bundesministerium für Bildung, Familie, Senioren, Frauen und Jugend",
        personName: "Frau Bundesministerin Karin Prien",
        role: "Bundesministerin für Bildung, Familie, Senioren, Frauen und Jugend",
        salutation: "Sehr geehrte Frau Bundesministerin Prien,",
        street: "Glinkastraße",
        houseNumber: "24",
        postalCode: "10117",
        city: "Berlin",
        countryCode: "DE",
      },
    })!;

    it("nennt Funktion und exakte Anrede und kennt keine Wahlkreisbeziehung", () => {
      const prompt = buildSystemPrompt(input({
        level: "Fixed",
        campaignFixedRecipient: roleRecipient,
        politicians: [],
      }));

      expect(prompt).toContain("Bundesministerin für Bildung, Familie, Senioren, Frauen und Jugend");
      expect(prompt).toContain('Anrede: exakt "Sehr geehrte Frau Bundesministerin Prien,"');
      expect(prompt).toContain("Verantwortung");
      expect(prompt).toContain("Der Wahlkreis spielt keine Rolle");
      expect(prompt).not.toContain("Funktion oder Zuständigkeit.");
      expect(prompt).not.toContain("ABGEORDNETEN-KONTEXT NUTZEN");
      expect(prompt).not.toContain("- SPD:");
    });

    it("ergänzt amt mit der Funktion im empfaenger-Eintrag des User-Prompts", () => {
      const withRole = buildUserPrompt(input({
        level: "Fixed",
        campaignFixedRecipient: roleRecipient,
        politicians: [],
      }), 200, 280, 3);
      expect(withRole).toContain('"amt"');
      expect(withRole).toContain("Bundesministerin für Bildung, Familie, Senioren, Frauen und Jugend");

      const withoutRole = buildUserPrompt(input({
        level: "Fixed",
        campaignFixedRecipient: fixedCampaignRecipient,
        politicians: [],
      }), 200, 280, 3);
      expect(withoutRole).not.toContain('"amt"');
    });
  });

  it("Regierungschef: nennt die richtige Person und Anrede ohne Parteikontext", () => {
    const prompt = buildSystemPrompt(input({
      level: "Land", landesregierung: regierungschef, politicians: [],
    }));
    expect(prompt).toContain(regierungschef.salutation);
    expect(prompt).toContain("Regierungsspitze");
    expect(prompt).not.toContain('Anrede: exakt "Sehr geehrte Damen und Herren,"');
    expect(prompt).not.toContain("ABGEORDNETEN-KONTEXT NUTZEN");
    expect(prompt).not.toContain("- SPD:");
  });

  describe("Landesregierung eines anderen Bundeslandes", () => {
    const bayern = getLandesregierungRecipient("BY", "head")!;

    it("ersetzt den Wahlkreis-Block durch einen Satz zum eigenen Bundesland", () => {
      const prompt = buildSystemPrompt(input({
        level: "Land", landesregierung: bayern, politicians: [], senderBundeslandName: "Berlin",
      }));
      expect(prompt).toContain("LANDES-BEZUG BEI EINEM ANDEREN BUNDESLAND");
      expect(prompt).toContain("Ich schreibe Ihnen aus Berlin, weil die Entscheidung alle betrifft");
      expect(prompt).toContain("nicht in Bayern");
      expect(prompt).not.toContain("WAHLKREIS-BEZUG KONKRET");
    });

    it("lässt den Prompt ohne senderBundeslandName unverändert", () => {
      const prompt = buildSystemPrompt(input({
        level: "Land", landesregierung: bayern, politicians: [],
      }));
      expect(prompt).toContain("WAHLKREIS-BEZUG KONKRET");
      expect(prompt).not.toContain("LANDES-BEZUG BEI EINEM ANDEREN BUNDESLAND");
    });

    it("gilt nicht für Landtagsabgeordnete", () => {
      const prompt = buildSystemPrompt(input({
        level: "Land", politicians: [mdl], senderBundeslandName: "Berlin",
      }));
      expect(prompt).not.toContain("LANDES-BEZUG BEI EINEM ANDEREN BUNDESLAND");
    });
  });

  it("Kommune: politischer Empfänger + neutrale Anrede + Partei-Neutralität", () => {
    const prompt = buildSystemPrompt(input({ level: "Kommune", rathaus, politicians: [] }));
    expect(prompt).toContain("STRATEGIE FÜR DIE KOMMUNALE EBENE");
    expect(prompt).toContain("Der Empfänger ist das Bürgermeisteramt der Gemeinde");
    expect(prompt).toContain('Anrede: exakt "Sehr geehrte Damen und Herren,"');
    expect(prompt).toContain("PARTEI-NEUTRALITÄT (Kommune)");
    expect(prompt).toContain("kommunaler Haushalt, örtliche Planung, Infrastruktur");
    expect(prompt).toContain("Nenne kein Fachamt, keinen Ausschuss und kein Programm");
    expect(prompt).not.toContain("Bauamt");
    expect(prompt).not.toContain("Verkehrsausschuss");
    expect(prompt).not.toContain("was die/der Abgeordnete konkret tun soll");
    expect(prompt).not.toContain("an seinen Abgeordneten schreibt");
    expect(prompt).not.toContain('Anrede: "Sehr geehrte/r [Titel] [Name],"');
    expect(prompt).not.toContain("PARTEI-BEWUSSTES FRAMING");
    expect(prompt).not.toContain("- SPD:");
    expect(prompt).not.toContain("MdB-KONTEXT NUTZEN");
  });

  it("keine GG-Artikelnummern in keinem Branch (außer als Verbots-Beispiel)", () => {
    for (const prompt of [
      buildSystemPrompt(input({ level: "Bund" })),
      buildSystemPrompt(input({ level: "Land", politicians: [mdl] })),
      buildSystemPrompt(input({ level: "Kommune", rathaus, politicians: [] })),
    ]) {
      // Die Strategie-Blöcke NENNEN GG-Artikel nur als explizites Verbot
      // ('kein "Art. 70 GG"') — diese Instruktions-Beispiele sind erlaubt.
      const stripped = prompt.replace(/kein "Art\.\s*\d+\s*GG"/g, "");
      expect(stripped).not.toMatch(/Art\.\s*\d+\s*GG/);
    }
  });

  it("Mismatch-Block erscheint nur bei bewusst abweichender Ebene", () => {
    const withMismatch = buildSystemPrompt(
      input({ level: "Land", politicians: [mdl], mismatchRecommendedLevel: "Kommune" })
    );
    expect(withMismatch).toContain("KOMPETENZ-HINWEIS");
    expect(withMismatch).toContain("unmittelbare Zuständigkeit woanders liegt");

    const samLevel = buildSystemPrompt(
      input({ level: "Land", politicians: [mdl], mismatchRecommendedLevel: "Land" })
    );
    expect(samLevel).not.toContain("KOMPETENZ-HINWEIS");

    const noRouting = buildSystemPrompt(input({ level: "Land", politicians: [mdl] }));
    expect(noRouting).not.toContain("KOMPETENZ-HINWEIS");

    const kommuneMismatch = buildSystemPrompt(
      input({
        level: "Kommune",
        rathaus,
        politicians: [],
        mismatchRecommendedLevel: "Land",
      })
    );
    expect(kommuneMismatch).toContain("öffentliche Verantwortung der Verwaltung");
    expect(kommuneMismatch).not.toContain("Verantwortung als gewählte Stimme");
    expect(kommuneMismatch).not.toContain("Beispiel-Formulierung");
    expect(kommuneMismatch).not.toContain("Trotzdem schreibe ich Ihnen, weil");
  });

  it("verbietet erfundene Vorgeschichten, Drohungen und Konsequenzen", () => {
    const prompt = buildSystemPrompt(input({ level: "Bund" }));
    expect(prompt).toContain("Zeiträume, Dauerangaben");
    expect(prompt).toContain("früheren Kontaktversuche");
    expect(prompt).toContain("keine Drohungen oder Eskalationsschritte");
    expect(prompt).toContain("Medien oder Öffentlichkeit, rechtliche Schritte");
    expect(prompt).toContain("Vertrauensverlust und andere Konsequenzen");
    expect(prompt).toContain("Unterstelle keine Untätigkeit, Pflichtverletzung");
    expect(prompt).toContain("Ausdrücklich geäußerte Wut, Frustration");
    expect(prompt).toContain("erfinde sie nicht als Tonverstärker");
    expect(prompt).toContain("Erfinde keinen Ausschuss, kein Programm und keine Zuständigkeit");
    expect(prompt).not.toContain("Sonderprogramm");
  });

  it("keine Em-Dashes in den neuen Blöcken", () => {
    const land = buildSystemPrompt(input({ level: "Land", politicians: [mdl] }));
    const kommune = buildSystemPrompt(input({ level: "Kommune", rathaus, politicians: [] }));
    const bund = buildSystemPrompt(input({ level: "Bund" }));
    // Nur NEUE Inhalte prüfen: alles, was nicht im Bund-Template steht
    for (const prompt of [land, kommune]) {
      const newLines = prompt.split("\n").filter((line) => !bund.includes(line));
      expect(newLines.join("\n")).not.toContain("—");
    }
  });
});

describe("buildUserPrompt — Kommune-Empfänger", () => {
  it("ersetzt die Politikerliste durch das Bürgermeisteramt mit neutraler Anrede", () => {
    const prompt = buildUserPrompt(
      input({ level: "Kommune", rathaus, politicians: [] }),
      200,
      280,
      3
    );
    expect(prompt).toContain("Bürgermeisteramt Köln");
    expect(prompt).toContain("Sehr geehrte Damen und Herren,");
    expect(prompt).not.toContain("Stadtverwaltung Köln");
    expect(prompt).toContain('"id": 0');
    expect(prompt).not.toContain("Anna Müller");
  });

  it("gibt bei einem Adress-Fallback keinen unbestätigten Gemeindenamen an Mistral", () => {
    const fallbackRathaus: RathausRecipient = {
      ...rathaus,
      gemeindeName: "Commerzbank AG",
      label: "Zuständiges Bürgermeisteramt",
    };
    const prompt = buildUserPrompt(
      input({ level: "Kommune", rathaus: fallbackRathaus, politicians: [] }),
      200,
      280,
      3
    );

    expect(prompt).toContain("Zuständiges Bürgermeisteramt");
    expect(prompt).toContain("nicht eindeutig zugeordnet");
    expect(prompt).not.toContain("Commerzbank AG");
  });

  it("Bezirksamt bekommt die Bezirksamts-Anrede", () => {
    const bezirksamt: RathausRecipient = {
      ...rathaus,
      recipientKind: "bezirksamt",
      gemeindeName: "Friedrichshain-Kreuzberg",
      label: "Bezirksamt Friedrichshain-Kreuzberg",
      plz: "10245",
      postalAddress: "Bezirksamt Friedrichshain-Kreuzberg, 10245 Berlin",
    };
    const prompt = buildUserPrompt(
      input({ level: "Kommune", rathaus: bezirksamt, politicians: [] }),
      200,
      280,
      3
    );
    expect(prompt).toContain("Bezirksamt Friedrichshain-Kreuzberg");
    expect(prompt).toContain("Sehr geehrte Damen und Herren,");
    expect(prompt).not.toContain("Sehr geehrte Damen und Herren des Bezirksamts,");
  });

  it.each([3, 4, 5])("Kommune erhält Tonstufe %s ohne Bund- oder Fraktionsanker", (tone) => {
    process.env.LETTER_PROMPT_LEVEL_AWARE = "true";
    const prompt = buildUserPrompt(
      input({ level: "Kommune", rathaus, politicians: [] }),
      200,
      280,
      tone
    );
    expect(prompt).toContain(`Stufe ${tone} von 5`);
    expect(prompt).not.toContain("Fraktion");
    expect(prompt).not.toContain("Sitzungsperiode");
    expect(prompt).not.toContain("<mdb_kontext>");
  });
});

describe("buildUserPrompt — Landesregierung", () => {
  it("sendet nur die verifizierte Institution mit neutraler Anrede an Mistral", () => {
    const prompt = buildUserPrompt(
      input({ level: "Land", landesregierung, politicians: [] }),
      200,
      280,
      3
    );
    expect(prompt).toContain("Landesregierung Nordrhein-Westfalen");
    expect(prompt).toContain("Nordrhein-Westfalen");
    expect(prompt).toContain('"id": 0');
    expect(prompt).toContain("Sehr geehrte Damen und Herren,");
    expect(prompt).not.toContain("Karl Schmidt");
    expect(prompt).not.toContain('"party"');
    expect(prompt).not.toContain("<mdb_kontext>");
  });

  it("sendet bei Personenwahl Name, Amt und korrekte Anrede an Mistral", () => {
    const prompt = buildUserPrompt(
      input({ level: "Land", landesregierung: regierungschef, politicians: [] }),
      200, 280, 3,
    );
    expect(prompt).toContain(regierungschef.headName);
    expect(prompt).toContain(regierungschef.label);
    expect(prompt).toContain(regierungschef.salutation);
    expect(prompt).not.toContain("Sehr geehrte Damen und Herren,");
    expect(prompt).not.toContain('"party"');
  });
});

describe("buildUserPrompt — fester Kampagnenempfänger", () => {
  it("sendet nur den serverseitig geladenen Empfänger mit exakter Anrede", () => {
    const prompt = buildUserPrompt(
      input({ level: "Fixed", campaignFixedRecipient: fixedCampaignRecipient, politicians: [] }),
      200,
      280,
      3,
    );

    expect(prompt).toContain("Hessisches Ministerium der Justiz und für den Rechtsstaat");
    expect(prompt).toContain("Luisenstraße 13");
    expect(prompt).toContain("65185 Wiesbaden");
    expect(prompt).toContain("Sehr geehrte Damen und Herren,");
    expect(prompt).not.toContain('"party"');
    expect(prompt).not.toContain("Anna Müller");
  });
});

describe("generateLetter — serverseitig aufgelöste Ebene", () => {
  const letter = Array.from({ length: 260 }, (_, index) => `Wort${index}`).join(" ");

  beforeEach(() => {
    (mistral.chat.complete as jest.Mock).mockReset();
  });

  it("ersetzt bei der Regierungsspitze eine falsche Anrede unterhalb des Datums", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{ message: { content: JSON.stringify({
        selected_politician_id: 0,
        letter: `24.09.2026\n\nSehr geehrte Damen und Herren,\n\n${letter}`,
      }) } }],
    });
    const result = await generateLetter(input({
      level: "Land", landesregierung: regierungschef, politicians: [], letterLength: "1",
    }));
    expect(result.letter).toContain(`24.09.2026\n\n${regierungschef.salutation}`);
    expect(result.letter).not.toContain("Sehr geehrte Damen und Herren,");
  });

  it.each([
    ["Land", { level: "Land" as const, politicians: [mdl] }, 2],
    ["Kommune", { level: "Kommune" as const, politicians: [], rathaus }, 0],
  ])(
    "liefert %s vom aufgelösten Empfänger statt der Modell-Antwort",
    async (expectedLevel, overrides, selectedId) => {
      (mistral.chat.complete as jest.Mock).mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({
                political_level: "Bund",
                selected_politician_id: selectedId,
                letter,
              }),
            },
          },
        ],
      });

      const result = await generateLetter(input(overrides));

      expect(result.politicalLevel).toBe(expectedLevel);
      expect(result.politicalLevel).toBe(result.selectedRecipient.level);
    }
  );

  it("liefert die Landesregierung unabhängig von der Modell-ID", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            political_level: "Bund",
            selected_politician_id: 999,
            letter,
          }),
        },
      }],
    });

    const result = await generateLetter(
      input({ level: "Land", landesregierung, politicians: [] })
    );
    expect(result.selectedRecipient).toBe(landesregierung);
    expect(result.selectedPolitician).toBeNull();
    expect(result.politicalLevel).toBe("Land");
    expect(result.fallbackUsed).toBe(false);
  });

  it("liefert den festen Kampagnenempfänger unabhängig von der Modell-ID", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            political_level: "Bund",
            selected_politician_id: 999,
            letter: `24.09.2026\n\nFalsche Anrede,\n\n${letter}`,
          }),
        },
      }],
    });

    const result = await generateLetter(input({
      level: "Fixed",
      campaignFixedRecipient: fixedCampaignRecipient,
      politicians: [],
    }));

    expect(result.selectedRecipient).toBe(fixedCampaignRecipient);
    expect(result.politicalLevel).toBe("Fixed");
    expect(result.letter).toContain("Sehr geehrte Damen und Herren,");
  });

  it("liefert Themen als validierten Fallback mit Herkunftsvertrag", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            political_level: "Bund",
            selected_politician_id: 1,
            topic_categories: ["verkehr_mobilitaet"],
            topic_labels: ["Sichere Straßen"],
            letter,
          }),
        },
      }],
    });

    const result = await generateLetter(input());

    expect(result.topic?.topicCategories).toEqual(["verkehr_mobilitaet"]);
    expect(result.topic?.topicLabels).toEqual(["Sichere Straßen"]);
    expect(result.topic?.topicSource).toBe("generation_fallback");
    expect(result.topic?.topicTaxonomyVersion).toBe("v1");
    expect(result.topic?.topicModel).toBe("mistral-large-latest");
  });

  it("sendet nur von Mistral unterstützte Structured-Output-Constraints", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            selected_politician_id: 1,
            topic_categories: ["verkehr_mobilitaet"],
            topic_labels: ["Sichere Straßen"],
            letter,
          }),
        },
      }],
    });

    await generateLetter(input());

    const request = (mistral.chat.complete as jest.Mock).mock.calls[0][0];
    expect(request.responseFormat.type).toBe("json_schema");
    expect(JSON.stringify(request.responseFormat)).not.toContain("uniqueItems");
  });

  it("blockiert den Brief nicht, wenn Mistral ungültige Themen liefert", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            political_level: "Bund",
            selected_politician_id: 1,
            topic_categories: ["nicht_in_taxonomie"],
            topic_labels: ["unbrauchbar"],
            letter,
          }),
        },
      }],
    });

    const result = await generateLetter(input());

    expect(result.letter).toBe(`Guten Tag Anna Müller,\n\n${letter}`);
    expect(result.topic).toBeNull();
  });

  it("behält den ersten Brief, wenn die Längen-Korrektur beim Provider fehlschlägt", async () => {
    const shortLetter = Array.from({ length: 40 }, (_, index) => `Wort${index}`).join(" ");
    (mistral.chat.complete as jest.Mock)
      .mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify({ selected_politician_id: 1, letter: shortLetter }) } }],
      })
      .mockRejectedValueOnce(Object.assign(new Error("Bad schema"), { name: "SDKError", status: 400 }));

    const result = await generateLetter(input());

    expect(result.letter).toBe(`Guten Tag Anna Müller,\n\n${shortLetter}`);
    expect(result.retried).toBe(true);
  });
});
