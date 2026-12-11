import { looksLikeFinishedLetter } from "@/lib/looksLikeFinishedLetter";

const filler = " Die Lage ist für viele Selbstständige unklar und belastend.".repeat(12);

describe("looksLikeFinishedLetter", () => {
  it("erkennt Anrede plus Briefsprache bei langem Text", () => {
    const text = `Sehr geehrte Frau Müller,\n\nich schreibe Ihnen wegen der Rentenreform.${filler}`;
    expect(looksLikeFinishedLetter(text)).toBe(true);
  });

  it("erkennt Anrede plus Grußformel", () => {
    const text = `Sehr geehrter Herr Meier,${filler}\n\nMit freundlichen Grüßen\nAnna`;
    expect(looksLikeFinishedLetter(text)).toBe(true);
  });

  it("erkennt die Schreibweise ohne Umlaut", () => {
    const text = `Sehr geehrte Damen und Herren,${filler}\n\nMit freundlichen Gruessen`;
    expect(looksLikeFinishedLetter(text)).toBe(true);
  });

  it("reicht ein einzelner Marker nicht", () => {
    expect(looksLikeFinishedLetter(`Sehr geehrte Frau Müller,${filler}`)).toBe(false);
  });

  it("ignoriert kurze Texte auch mit zwei Markern", () => {
    const text = "Sehr geehrte Frau Müller, ich schreibe Ihnen kurz.";
    expect(looksLikeFinishedLetter(text)).toBe(false);
  });

  it("zählt 'ich bitte' nicht als Marker", () => {
    const text = `Ich bitte darum, dass sich jemand kümmert. Ich bitte um Hilfe.${filler}`;
    expect(looksLikeFinishedLetter(text)).toBe(false);
  });
});
