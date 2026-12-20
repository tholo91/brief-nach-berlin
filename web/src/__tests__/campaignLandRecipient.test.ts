import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BUNDESLAND_KEYS,
  createCampaignSchema,
  parseCampaignLandStates,
} from "@/lib/campaigns/schema";
import { recipientSelectionSchema } from "@/lib/validation/wizardSchemas";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { getLandesministerRecipient } from "@/lib/lookup/landesministerRecipient";
import {
  campaignLandSelection,
  resolveRecipientSelection,
} from "@/lib/lookup/resolveRecipient";

const options = (landRecipient: "institution" | "head" | "inneres" | "bildung") => ({
  campaignSlug: "bildungsministerkonferenz",
  campaignLandTarget: { landRecipient, targetState: null },
});

describe("verbindliche Landesempfänger", () => {
  it.each(["institution", "head", "inneres", "bildung"] as const)(
    "leitet %s aus der PLZ ab und sperrt andere Empfänger",
    (choice) => {
      const selection = campaignLandSelection(choice);
      expect(resolveRecipientSelection("10178", selection, options(choice))).toMatchObject({
        ok: true,
        recipient: {
          bundeslandKey: "BE",
          ...(choice === "institution" || choice === "head" ? { addressee: choice } : { ressort: choice }),
        },
      });
      expect(resolveRecipientSelection("10178", { kind: "rathaus" }, options(choice))).toEqual({
        ok: false,
        reason: "not_found",
      });
    }
  );

  it("verwendet je PLZ das richtige Bildungsressort und sperrt Inneres", () => {
    const selection = campaignLandSelection("bildung");
    expect(resolveRecipientSelection("70173", selection, options("bildung"))).toMatchObject({
      ok: true,
      recipient: { kind: "landesminister", ressort: "bildung", bundeslandKey: "BW" },
    });
    expect(resolveRecipientSelection("39114", selection, options("bildung"))).toMatchObject({
      ok: true,
      recipient: { kind: "landesminister", name: "Martin Reichardt", bundeslandKey: "ST" },
    });
    expect(resolveRecipientSelection("70173", campaignLandSelection("inneres"), options("bildung"))).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("akzeptiert bei einem festen Land nur PLZ aus diesem Land", () => {
    const scoped = {
      campaignSlug: "bildung-im-land",
      campaignLandTarget: { landRecipient: "bildung", targetState: "BE" },
    } as const;
    const selection = campaignLandSelection("bildung");
    expect(resolveRecipientSelection("10178", selection, scoped).ok).toBe(true);
    expect(resolveRecipientSelection("70173", selection, scoped).ok).toBe(false);
  });

  it("bietet beide Fachressorts in jedem Bundesland an", () => {
    for (const state of BUNDESLAND_KEYS) {
      expect(getLandesministerRecipient(state, "inneres")).not.toBeNull();
      expect(getLandesministerRecipient(state, "bildung")).not.toBeNull();
    }
  });

  it("akzeptiert die Vorgabe ausschließlich für Landeskampagnen", () => {
    const input = {
      slug: "bildungsministerkonferenz",
      creatorEmail: "test@example.org",
      title: "Bildung schützen",
      issueText: "Gemeinsame Bildungsstandards länderübergreifend schützen.",
      landRecipient: "bildung",
    };
    expect(createCampaignSchema.safeParse({ ...input, targetLevel: "Land" }).success).toBe(true);
    expect(createCampaignSchema.safeParse({ ...input, targetLevel: "Bund" }).success).toBe(false);
    expect(createCampaignSchema.safeParse({ ...input, targetLevel: "Land", landRecipient: "falsch" }).success).toBe(false);
  });
});

describe("Zusatz-Länder für Landeskampagnen", () => {
  const extra = (
    landRecipient: "institution" | "head" | "inneres" | "bildung",
    extras: Partial<{
      targetState: "BE" | null;
      extraStates: Array<"BY" | "SN" | "HE" | "NW">;
      excludedStates: Array<"ST">;
    }> = {}
  ) => ({
    campaignSlug: "x",
    campaignLandTarget: {
      landRecipient,
      targetState: null,
      extraStates: ["BY", "SN", "HE"] as ("BY" | "SN" | "HE")[],
      ...extras,
    },
  });
  const byHead = { kind: "landesregierung", addressee: "head", bundeslandKey: "BY" } as const;

  it("liefert für einen Zusatz-Land-Key den Regierungschef dieses Landes", () => {
    const result = resolveRecipientSelection("10178", byHead, extra("head"));
    expect(result).toMatchObject({
      ok: true,
      relation: "institutional",
      recipient: { bundeslandKey: "BY", addressee: "head" },
    });
    if (result.ok) {
      expect(result.recipient).toEqual(getLandesregierungRecipient("BY", "head"));
    }
  });

  it("weist Länder außerhalb der Liste ab", () => {
    expect(
      resolveRecipientSelection("10178", { ...byHead, bundeslandKey: "NW" }, extra("head"))
    ).toEqual({ ok: false, reason: "not_found" });
  });

  it("weist eine nicht passende Empfängerart ab", () => {
    expect(
      resolveRecipientSelection("10178", { ...byHead, addressee: "institution" }, extra("head"))
    ).toEqual({ ok: false, reason: "not_found" });
  });

  it("nimmt bei Ministerkampagnen keinen Land-Key an", () => {
    expect(
      resolveRecipientSelection("10178", byHead, extra("bildung"))
    ).toEqual({ ok: false, reason: "not_found" });
  });

  it("nimmt ohne Landeskampagne (freier Brief, Bund-Kampagne) keinen Land-Key an", () => {
    expect(resolveRecipientSelection("10178", byHead)).toEqual({ ok: false, reason: "not_found" });
    expect(resolveRecipientSelection("10178", byHead, { campaignSlug: "x" })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("sperrt die eigene Landesregierung bei ausgeschlossenen Ländern, die Zusatz-Länder bleiben", () => {
    const options = extra("head", { excludedStates: ["ST"] });
    const own = { kind: "landesregierung", addressee: "head" } as const;
    expect(resolveRecipientSelection("39104", own, options)).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(resolveRecipientSelection("39104", byHead, options)).toMatchObject({
      ok: true,
      recipient: { bundeslandKey: "BY" },
    });
    expect(resolveRecipientSelection("10178", own, options)).toMatchObject({
      ok: true,
      recipient: { bundeslandKey: "BE" },
    });
  });

  it("behält die targetState-Regel auch für Zusatz-Länder", () => {
    const options = extra("head", { targetState: "BE", extraStates: ["BY"] });
    expect(resolveRecipientSelection("80331", byHead, options)).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(resolveRecipientSelection("10178", byHead, options).ok).toBe(true);
  });

  it("verhält sich ohne Zusatz-Felder wie bisher", () => {
    const options = {
      campaignSlug: "x",
      campaignLandTarget: { landRecipient: "head" as const, targetState: null },
    };
    const own = { kind: "landesregierung", addressee: "head" } as const;
    expect(resolveRecipientSelection("10178", own, options)).toMatchObject({
      ok: true,
      recipient: { bundeslandKey: "BE" },
    });
    expect(resolveRecipientSelection("39104", own, options)).toMatchObject({
      ok: true,
      recipient: { bundeslandKey: "ST" },
    });
    expect(resolveRecipientSelection("10178", byHead, options)).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  describe("parseCampaignLandStates", () => {
    it("behält gültige Keys in Reihenfolge und verwirft ungültige und doppelte", () => {
      expect(
        parseCampaignLandStates({
          target_level: "Land",
          extra_states: ["BY", "SN", "HE", "XX", "BY"],
          excluded_states: ["ST"],
        })
      ).toEqual({ extraStates: ["BY", "SN", "HE"], excludedStates: ["ST"] });
    });

    it("liefert leere Listen für Bund und für Zeilen ohne die Spalten", () => {
      expect(parseCampaignLandStates({ target_level: "Bund", extra_states: ["BY"] })).toEqual({
        extraStates: [],
        excludedStates: [],
      });
      expect(parseCampaignLandStates({ target_level: "Land" })).toEqual({
        extraStates: [],
        excludedStates: [],
      });
    });

    it("entfernt Keys aus extraStates, die auch ausgeschlossen sind", () => {
      expect(
        parseCampaignLandStates({
          target_level: "Land",
          extra_states: ["BY", "ST"],
          excluded_states: ["ST"],
        })
      ).toEqual({ extraStates: ["BY"], excludedStates: ["ST"] });
    });
  });

  describe("recipientSelectionSchema", () => {
    it("akzeptiert einen gültigen bundeslandKey und lehnt ungültige und fremde Felder ab", () => {
      expect(recipientSelectionSchema.safeParse(byHead).success).toBe(true);
      expect(recipientSelectionSchema.safeParse({ ...byHead, bundeslandKey: "XX" }).success).toBe(false);
      expect(recipientSelectionSchema.safeParse({ ...byHead, address: "x" }).success).toBe(false);
    });
  });

  describe("Migration 049", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase/migrations/049_campaign_extra_states.sql"),
      "utf8"
    );
    it("legt beide Spalten und beide Constraints an, ohne die Revisionen zu nennen", () => {
      expect(sql).toContain("ADD COLUMN IF NOT EXISTS extra_states text[] NOT NULL DEFAULT '{}'");
      expect(sql).toContain("ADD COLUMN IF NOT EXISTS excluded_states text[] NOT NULL DEFAULT '{}'");
      expect(sql).toContain("campaigns_land_states_require_land_head");
      expect(sql).toContain("campaigns_land_states_valid_keys");
      expect(sql).not.toContain("campaign_revisions");
    });
  });
});
