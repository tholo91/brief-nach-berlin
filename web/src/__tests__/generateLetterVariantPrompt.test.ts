jest.mock("@/lib/mistral", () => ({
  mistral: { chat: { complete: jest.fn() } },
  withMistralRetry: <T,>(_label: string, fn: () => Promise<T>) => fn(),
  MISTRAL_MODELS: { letter: "mistral-large-latest" },
}));

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  generateLetterVariant,
  buildVariantUserPrompt,
  VARIANT_SYSTEM_PROMPT,
} from "@/lib/generation/generateLetterVariant";
import { mistral } from "@/lib/mistral";

describe("letter variant prompt", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("frames the task as rewriting an existing letter", () => {
    expect(VARIANT_SYSTEM_PROMPT).toContain("bereits fertigen politischen Brief");
    expect(VARIANT_SYSTEM_PROMPT).toContain("keine neuen Fakten");
    expect(VARIANT_SYSTEM_PROMPT).toContain("Empfängeranrede");
    expect(VARIANT_SYSTEM_PROMPT).toContain("Grußformel");
    expect(VARIANT_SYSTEM_PROMPT).toContain("derselben Grußformel und derselben Namenszeile");
    expect(VARIANT_SYSTEM_PROMPT).toContain('"Mit freundlichen Grüßen"');
    expect(VARIANT_SYSTEM_PROMPT).not.toContain('"Mit freundlichen Grüßen,"');
    expect(VARIANT_SYSTEM_PROMPT).toContain("keine neue lokale Lage");
    expect(VARIANT_SYSTEM_PROMPT).toContain("so hoch wie nie");
    expect(VARIANT_SYSTEM_PROMPT).toContain("Tonalität als Obergrenze");
    expect(VARIANT_SYSTEM_PROMPT).toContain("Verrat");
    expect(VARIANT_SYSTEM_PROMPT).toContain("dramatischen Zuspitzungen");
  });

  it("nennt bei wordWindow das eigene Wortfenster statt des Seitenlabels", () => {
    const prompt = buildVariantUserPrompt({
      originalLetter: "wort ".repeat(100).trim(),
      wordWindow: { min: 70, max: 120 },
    });
    expect(prompt).toContain("etwa so lang wie bisher, also 70 bis 120 Wörter");
    expect(prompt).not.toContain("Seite");
  });

  it("embeds the existing letter and optional change request in separate blocks", () => {
    const prompt = buildVariantUserPrompt({
      originalLetter: "Sehr geehrte Frau Mustermann,\n\nbitte setzen Sie sich für sichere Radwege ein.\n\nMit freundlichen Grüßen,\nMax",
      toneLevel: 4,
      letterLength: "1",
      changeRequest: "Bitte sachlicher und kürzer.",
    });

    expect(prompt).toContain("<bestehender_brief>");
    expect(prompt).toContain("<laengenvorgabe>");
    expect(prompt).toContain("vollständiger Brief");
    expect(prompt).toContain("1 Seite");
    expect(prompt).toContain("200 bis 240 Wörter");
    expect(prompt).toContain("keinen Teaser");
    expect(prompt).toContain("Sehr geehrte Frau Mustermann");
    expect(prompt).toContain("<aenderungswunsch>");
    expect(prompt).toContain("Bitte sachlicher und kürzer.");
    expect(prompt).toContain("register: scharf-pointiert");
  });

  it("uses the requested length in the Mistral prompt", () => {
    const prompt = buildVariantUserPrompt({
      originalLetter: "Sehr geehrte Frau Mustermann,\n\n" + Array.from({ length: 220 }, (_, i) => `Wort${i}`).join(" "),
      letterLength: "2",
    });

    expect(prompt).toContain("2 Seiten");
    expect(prompt).toContain("420 bis 460 Wörter");
  });

  it("keeps the original closing when the model drops it", async () => {
    (mistral.chat.complete as jest.Mock).mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              preservation_check: "Fakten und Forderung blieben erhalten.",
              letter:
                "Sehr geehrte Frau Mustermann,\n\n" +
                Array.from({ length: 205 }, (_, i) => `Sicherheit${i}`).join(" "),
            }),
          },
        },
      ],
    });

    const result = await generateLetterVariant({
      originalLetter:
        "Sehr geehrte Frau Mustermann,\n\n" +
        Array.from({ length: 205 }, (_, i) => `Radweg${i}`).join(" ") +
        "\n\nMit freundlichen Grüßen,\nMax",
      toneLevel: 4,
    });

    expect(result.letter).toContain("Mit freundlichen Grüßen,\nMax");
  });

  it("retries when the first variant is too short", async () => {
    const originalBody = Array.from({ length: 180 }, (_, i) => `Wort${i}`).join(" ");
    const fullVariantBody = Array.from({ length: 220 }, (_, i) => `Variante${i}`).join(" ");
    const originalLetter = [
      "Sehr geehrte Frau Mustermann,",
      "",
      originalBody,
      "",
      "Mit freundlichen Grüßen,",
      "Max",
    ].join("\n");

    (mistral.chat.complete as jest.Mock)
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                preservation_check: "Zu kurz.",
                letter:
                  "Sehr geehrte Frau Mustermann,\n\nDas ist nur ein kurzer Auszug, der zwar technisch wie ein Brief beginnt, aber die Argumente des ursprünglichen Schreibens nicht vollständig ausführt.\n\nMit freundlichen Grüßen,\nMax",
              }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                preservation_check: "Fakten, Forderung, Anrede und Grußformel erhalten.",
                letter: [
                  "Sehr geehrte Frau Mustermann,",
                  "",
                  fullVariantBody,
                  "",
                  "Mit freundlichen Grüßen,",
                  "Max",
                ].join("\n"),
              }),
            },
          },
        ],
      });

    const result = await generateLetterVariant({
      originalLetter,
      toneLevel: 4,
    });

    expect(mistral.chat.complete).toHaveBeenCalledTimes(2);
    expect(result.lengthRetried).toBe(true);
    expect(result.wordCount).toBeGreaterThanOrEqual(200);
    expect(result.wordCount).toBeLessThanOrEqual(240);
  });
});

const EINFACHE_WORTE_TEXT =
  "Bitte Alltagssprache und kurze Sätze, Fachwörter und Fremdwörter durch einfache Wörter ersetzen.";

describe("Einfache Worte preset", () => {
  it("offers the chip in VariantForm and no longer the old keep-own-words preset", () => {
    const source = readFileSync(
      join(process.cwd(), "src/app/(site)/brief/anpassen/VariantForm.tsx"),
      "utf8",
    );

    expect(source).toContain('label: "Einfache Worte"');
    expect(source).toContain(EINFACHE_WORTE_TEXT);
    expect(source).not.toContain("Eigene Worte behalten");
    expect(source).not.toContain("Gute eigene Formulierungen");
    for (const label of ["Klingt nach mir", "Anliegen im Zentrum", "Nur sichere Fakten", "Klarer roter Faden"]) {
      expect(source).toContain(`label: "${label}"`);
    }
  });

  it("passes the preset text into the aenderungswunsch block", () => {
    const prompt = buildVariantUserPrompt({
      originalLetter: "Sehr geehrte Frau Mustermann,\n\n" + "Wort ".repeat(120),
      changeRequest: `- ${EINFACHE_WORTE_TEXT}`,
    });
    const block = prompt.slice(
      prompt.indexOf("<aenderungswunsch>"),
      prompt.indexOf("</aenderungswunsch>"),
    );

    expect(block).toContain(EINFACHE_WORTE_TEXT);
  });

  it("tells the model how to apply simple language", () => {
    expect(VARIANT_SYSTEM_PROMPT).toContain("Alltagssprache");
    expect(VARIANT_SYSTEM_PROMPT).toContain("Fachwörter und Fremdwörter durch einfache Wörter");
  });
});

describe("Eigene Stimme bleibt", () => {
  it("carries the own-voice rule block with address-form precedence", () => {
    for (const fragment of [
      "Eigene Stimme bleibt",
      "über die Empfängerin oder den Empfänger",
      "Autofahrende",
      "Bürger*innen",
      "eigener Schlusssatz",
      "Anredeform des bestehenden Briefs",
      "Du-Form bleibt Du-Form",
      "Vorrang vor <tonalitaet>",
    ]) {
      expect(VARIANT_SYSTEM_PROMPT).toContain(fragment);
    }
  });

  it("no longer forces Sie-Form or invites smoothing language", () => {
    expect(VARIANT_SYSTEM_PROMPT).not.toContain("formeller Brief in Sie-Form");
    expect(VARIANT_SYSTEM_PROMPT).not.toContain("glätte");
  });

  it("keeps the shared tone block unchanged at tone 5", () => {
    const prompt = buildVariantUserPrompt({
      originalLetter: "Sehr geehrte Frau Mustermann,\n\n" + "Wort ".repeat(120),
      toneLevel: 5,
    });
    const block = prompt.slice(prompt.indexOf("<tonalitaet>"), prompt.indexOf("</tonalitaet>"));

    expect(block).toContain("Du-Form");
  });

  it("contains no em or en dash characters", () => {
    expect(VARIANT_SYSTEM_PROMPT).not.toMatch(/[—–]/);
  });
});

describe("Anrede und Kürzung beim Anpassen (HeySpeak 12/2026)", () => {
  const body = (n: number, w = "Radweg") => Array.from({ length: n }, (_, i) => `${w}${i}`).join(" ");
  const mockLetter = (letter: string) =>
    (mistral.chat.complete as jest.Mock).mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ preservation_check: "ok", letter }) } }],
    });

  beforeEach(() => jest.clearAllMocks());

  it("ersetzt eine leicht veränderte Anrede statt sie doppelt zu setzen", async () => {
    mockLetter(`Sehr geehrter Herr Müller,\n\n${body(210, "Neu")}\n\nMit freundlichen Grüßen\nMax`);
    const result = await generateLetterVariant({
      originalLetter: `Sehr geehrter Herr Dr. Müller,\n\n${body(210)}\n\nMit freundlichen Grüßen\nMax`,
      toneLevel: 1,
    });
    expect(result.letter.match(/Sehr geehrter/g)).toHaveLength(1);
    expect(result.letter.startsWith("Sehr geehrter Herr Dr. Müller,")).toBe(true);
  });

  it("schützt die Anrede auch, wenn davor Ort und Datum stehen", async () => {
    mockLetter(`${body(210, "Neu")}\n\nMit freundlichen Grüßen\nMax`);
    const result = await generateLetterVariant({
      originalLetter: `Schwarzenbek, 12.12.2026\n\nSehr geehrte Frau Schmidt,\n\n${body(210)}\n\nMit freundlichen Grüßen\nMax`,
      toneLevel: 1,
    });
    expect(result.letter.startsWith("Sehr geehrte Frau Schmidt,")).toBe(true);
  });

  it("macht den Brief kürzer, wenn der Freitext das verlangt und keine Länge gewählt wurde", () => {
    const prompt = buildVariantUserPrompt({ originalLetter: body(230), changeRequest: "Bitte deutlich kürzen" });
    expect(prompt).toContain("deutlich kürzer als bisher, also 138 bis 184 Wörter");
  });

  it("hält sich an eine ausdrücklich gewählte Länge", () => {
    const prompt = buildVariantUserPrompt({ originalLetter: body(230), changeRequest: "kürzer", letterLength: "1" });
    expect(prompt).not.toContain("deutlich kürzer als bisher");
  });
});
