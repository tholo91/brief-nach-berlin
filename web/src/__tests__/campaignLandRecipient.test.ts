import { BUNDESLAND_KEYS, createCampaignSchema } from "@/lib/campaigns/schema";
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
