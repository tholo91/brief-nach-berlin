import { prefillIssueText, resolvePartnerLink } from "@/lib/partner-links";
import { ISSUE_TEXT_MAX } from "@/lib/validation/wizardSchemas";
import partnersJson from "../../data/partner-links.json";

describe("prefillIssueText", () => {
  it("returns undefined for missing, empty or whitespace-only input", () => {
    expect(prefillIssueText(null)).toBeUndefined();
    expect(prefillIssueText(undefined)).toBeUndefined();
    expect(prefillIssueText("")).toBeUndefined();
    expect(prefillIssueText("   \n ")).toBeUndefined();
  });

  it("returns the trimmed impulse", () => {
    expect(prefillIssueText("Ich will mehr Klimaschutz")).toBe("Ich will mehr Klimaschutz");
    expect(prefillIssueText("  Ich will mehr Klimaschutz \n")).toBe("Ich will mehr Klimaschutz");
  });

  it("keeps umlauts, ampersand and hash from a decoded query value", () => {
    const decoded = new URLSearchParams("text=F%C3%BCr%20B%C3%BCrger%20%26%20%23Klima").get("text");
    expect(prefillIssueText(decoded)).toBe("Für Bürger & #Klima");
  });

  it("cuts to exactly ISSUE_TEXT_MAX characters", () => {
    const long = "a".repeat(ISSUE_TEXT_MAX + 1000);
    expect(prefillIssueText(long)).toHaveLength(ISSUE_TEXT_MAX);
  });

  it("leaves a text of exactly ISSUE_TEXT_MAX characters unchanged", () => {
    const exact = "b".repeat(ISSUE_TEXT_MAX);
    expect(prefillIssueText(exact)).toBe(exact);
  });
});

describe("resolvePartnerLink", () => {
  it("resolves the known partner", () => {
    expect(resolvePartnerLink("bundestag-im-o-ton")).toEqual({
      name: "Bundestag im O-Ton",
      url: "https://www.bundestag-im-o-ton.de/",
    });
  });

  it("normalizes with trim and lowercase", () => {
    expect(resolvePartnerLink(" Bundestag-im-O-Ton ")).toEqual({
      name: "Bundestag im O-Ton",
      url: "https://www.bundestag-im-o-ton.de/",
    });
  });

  it.each([null, undefined, "", "unbekannt", "bündestag-im-o-ton", "constructor", "__proto__", "toString"])(
    "returns null for %p",
    (value) => {
      expect(resolvePartnerLink(value as string | null | undefined)).toBeNull();
    },
  );
});

describe("partner-links.json", () => {
  it("has a name and an https url for every entry", () => {
    const entries = Object.entries(partnersJson as Record<string, { name?: unknown; url?: unknown }>);
    expect(entries.length).toBeGreaterThan(0);
    for (const [, entry] of entries) {
      expect(typeof entry.name).toBe("string");
      expect((entry.name as string).length).toBeGreaterThan(0);
      expect(typeof entry.url).toBe("string");
      expect((entry.url as string).startsWith("https://")).toBe(true);
    }
  });
});
