jest.mock("@/lib/mistral", () => ({
  mistral: { chat: { complete: jest.fn() } },
  withMistralRetry: <T,>(_label: string, fn: () => Promise<T>) => fn(),
}));

import neighborsJson from "../../data/wahlkreis-nachbarn.json";
import plzMappingJson from "../../data/plz-wahlkreis-mapping.json";
import { findAdoptiveBundestag } from "@/lib/lookup/adoptiveBundestag";
import { getAllBundestagPoliticians, lookupPLZ } from "@/lib/lookup/plzLookup";
import { resolveRecipientSelection } from "@/lib/lookup/resolveRecipient";
import { buildSystemPrompt } from "@/lib/generation/generateLetter";
import type { GenerateLetterInput } from "@/lib/types/wizard";

const neighbors = (neighborsJson as unknown as { neighbors: Record<string, Array<[number, number]>> })
  .neighbors;
const plzMapping = plzMappingJson as Record<string, number[]>;

const AFD_SENTENCE = "Mein Wahlkreis ist nur durch die AfD vertreten, deshalb schreibe ich Ihnen.";
const NO_MDB_SENTENCE =
  "Mein Wahlkreis hat derzeit kein eigenes Mandat im Bundestag, deshalb wende ich mich an Sie als Vertretung aus dem Nachbarwahlkreis.";

describe("findAdoptiveBundestag", () => {
  it("PLZ 15220: nur AfD, 3 Nicht-AfD-MdBs aus anderen Wahlkreisen", () => {
    const res = findAdoptiveBundestag("15220");
    expect(res?.reason).toBe("afd_only");
    expect(res?.politicians).toHaveLength(3);
    const own = lookupPLZ("15220").wahlkreisIds;
    for (const p of res!.politicians) {
      expect(p.party).not.toBe("AfD");
      expect(own).not.toContain(p.wahlkreisId);
    }
  });

  it("PLZ 15236: zwei AfD-Wahlkreise, Vorschläge außerhalb beider", () => {
    const res = findAdoptiveBundestag("15236");
    expect(res?.reason).toBe("afd_only");
    expect(res?.politicians).toHaveLength(3);
    for (const p of res!.politicians) {
      expect([59, 63]).not.toContain(p.wahlkreisId);
      expect(p.party).not.toBe("AfD");
    }
  });

  it("PLZ 29216: kein MdB, 3 Vorschläge aus anderen Wahlkreisen", () => {
    const res = findAdoptiveBundestag("29216");
    expect(res?.reason).toBe("no_mdb");
    expect(res?.politicians).toHaveLength(3);
    const own = lookupPLZ("29216").wahlkreisIds;
    for (const p of res!.politicians) expect(own).not.toContain(p.wahlkreisId);
  });

  it("normale, gemischte und unbekannte PLZ liefern null", () => {
    expect(findAdoptiveBundestag("28195")).toBeNull();
    expect(findAdoptiveBundestag("14715")).toBeNull();
    expect(findAdoptiveBundestag("00000")).toBeNull();
  });

  it("erster Vorschlag liegt im nächsten berechtigten Wahlkreis", () => {
    const res = findAdoptiveBundestag("15220")!;
    const own = lookupPLZ("15220").wahlkreisIds;
    const eligible = new Set(
      getAllBundestagPoliticians()
        .filter((p) => p.party !== "AfD")
        .map((p) => p.wahlkreisId)
    );
    const nearest = own
      .flatMap((w) => neighbors[String(w)])
      .filter(([nr]) => eligible.has(nr) && !own.includes(nr))
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])[0][0];
    expect(res.politicians[0].wahlkreisId).toBe(nearest);
  });

  it("jede Ein-Wahlkreis-PLZ eines Adoptiv-Wahlkreises bekommt genau 3 Vorschläge", () => {
    const withMdb = new Set(getAllBundestagPoliticians().map((p) => p.wahlkreisId));
    let checked = 0;
    for (const [plz, ids] of Object.entries(plzMapping)) {
      if (ids.length !== 1) continue;
      const local = lookupPLZ(plz).politicians;
      const isAdoptive =
        (!withMdb.has(ids[0]) && local.length === 0) ||
        (local.length > 0 && local.every((p) => p.party === "AfD"));
      if (!isAdoptive) continue;
      checked++;
      expect(findAdoptiveBundestag(plz)?.politicians).toHaveLength(3);
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("resolveRecipientSelection adoption", () => {
  it("setzt adoption nur für Vorschläge, nie lokal, nie bei Kampagne", () => {
    const suggestion = findAdoptiveBundestag("15220")!;
    const first = suggestion.politicians[0];
    const res = resolveRecipientSelection("15220", {
      kind: "mdb",
      selectedPoliticianId: first.id,
    });
    expect(res.ok && res.relation).toBe("outside_constituency");
    expect(res.ok && res.adoption).toBe("afd_only");

    const suggestedIds = new Set(suggestion.politicians.map((p) => p.id));
    const far = getAllBundestagPoliticians().find(
      (p) => p.party !== "AfD" && !suggestedIds.has(p.id) && p.wahlkreisId > 250
    )!;
    const farRes = resolveRecipientSelection("15220", {
      kind: "mdb",
      selectedPoliticianId: far.id,
    });
    expect(farRes.ok && farRes.relation).toBe("outside_constituency");
    expect(farRes.ok && farRes.adoption).toBeUndefined();

    const local = lookupPLZ("15220").politicians[0];
    const localRes = resolveRecipientSelection("15220", {
      kind: "mdb",
      selectedPoliticianId: local.id,
    });
    expect(localRes.ok && localRes.relation).toBe("local");
    expect(localRes.ok && localRes.adoption).toBeUndefined();

    const campaignRes = resolveRecipientSelection(
      "15220",
      { kind: "mdb", selectedPoliticianId: first.id },
      { campaignSlug: "irgendeine-kampagne", allowedPoliticianIds: [first.id] }
    );
    expect(campaignRes.ok).toBe(true);
    expect(campaignRes.ok ? campaignRes.adoption : "x").toBeUndefined();
  });

  it("PLZ 29216: adoption no_mdb", () => {
    const first = findAdoptiveBundestag("29216")!.politicians[0];
    const res = resolveRecipientSelection("29216", {
      kind: "mdb",
      selectedPoliticianId: first.id,
    });
    expect(res.ok && res.adoption).toBe("no_mdb");
  });
});

describe("buildSystemPrompt adoption sentence", () => {
  function input(extra: Partial<GenerateLetterInput>): GenerateLetterInput {
    const politician = findAdoptiveBundestag("15220")!.politicians[0];
    return {
      issueText: "Tempo 30 in der Innenstadt",
      politicians: [politician],
      recipientRelation: "outside_constituency",
      ...extra,
    };
  }

  it("afd_only enthält den AfD-Satz", () => {
    const prompt = buildSystemPrompt(input({ recipientAdoption: "afd_only" }));
    expect(prompt).toContain(AFD_SENTENCE);
    expect(prompt).not.toContain(NO_MDB_SENTENCE);
  });

  it("no_mdb enthält den geschlechtsneutralen Satz ohne Genderzeichen", () => {
    const prompt = buildSystemPrompt(input({ recipientAdoption: "no_mdb" }));
    expect(prompt).toContain(NO_MDB_SENTENCE);
    expect(prompt).not.toContain(AFD_SENTENCE);
    expect(prompt).not.toMatch(/Abgeordnete[rm]? aus der Nachbarschaft/);
  });

  it("ohne Flag kein Satz", () => {
    const prompt = buildSystemPrompt(input({}));
    expect(prompt).not.toContain(AFD_SENTENCE);
    expect(prompt).not.toContain(NO_MDB_SENTENCE);
    expect(prompt).not.toContain("ADOPTIV-ABGEORDNETE");
  });
});
