import {
  getAllBundestagPoliticians,
  getBundestagPoliticiansByIds,
  getLandtagPoliticiansForBundesland,
  lookupPLZ,
  lookupPLZWithLevel,
} from "./plzLookup";
import type {
  Recipient,
  RecipientRelation,
  RecipientSelection,
} from "./rathausRecipient";
import {
  getBundeskanzlerRecipient,
  isBundeskanzlerCampaignSlug,
} from "./bundeskanzlerRecipient";
import { findAdoptiveBundestag, type AdoptionReason } from "./adoptiveBundestag";
import { getLandesregierungRecipient } from "./landesregierungRecipient";
import { getLandesministerRecipient } from "./landesministerRecipient";
import type { Campaign } from "@/lib/campaigns/schema";
import type { CampaignFixedRecipientRecipient } from "./campaignFixedRecipient";

export type ResolveRecipientResult =
  | {
      ok: true;
      recipient: Recipient;
      availableCount: number;
      relation: RecipientRelation;
      /** Nur Bund-MdB-Pfad: Adoptiv-MdB aus Nachbarwahlkreis (serverseitig abgeleitet). */
      adoption?: AdoptionReason;
    }
  | { ok: false; reason: "not_found" | "kommune_not_applicable" };

type CampaignLandTarget = Pick<
  Campaign,
  "landRecipient" | "targetState" | "extraStates" | "excludedStates"
>;

export function campaignLandSelection(
  choice: NonNullable<CampaignLandTarget["landRecipient"]>
): RecipientSelection {
  return choice === "institution" || choice === "head"
    ? { kind: "landesregierung", addressee: choice }
    : { kind: "landesminister", ressort: choice };
}

type ResolveRecipientOptions = {
  campaignLandTarget?: CampaignLandTarget;
  allowedPoliticianIds?: readonly number[];
  campaignSlug?: string | null;
  campaignFixedRecipient?: CampaignFixedRecipientRecipient | null;
};

/**
 * Löst eine Client-Auswahl serverseitig in einen vertrauenswürdigen Empfänger
 * auf (LOCK-5). Gemeinsamer Guard für selectPoliticianAction, resendLetter und
 * /api/generate-letter:
 * - mdb/mdl: die numerische Abgeordnetenwatch-ID muss in der PLZ-abgeleiteten
 *   Liste der jeweiligen Ebene stehen (WR-02-Muster).
 * - landesminister: nur Bundesland (aus der PLZ) und Ressort-Code; keine Client-ID.
 * - rathaus/landesregierung: es wird KEINE Client-ID akzeptiert; der Empfänger
 *   wird aus der PLZ oder aus dem serverseitig geladenen Kampagnenziel gebaut.
 * - landesregierung mit bundeslandKey: nur für eine serverseitig geladene Landeskampagne,
 *   deren extraStates den Key enthalten; ist das PLZ-Land in excludedStates, geht nur das.
 */
export function resolveRecipientSelection(
  plz: string,
  selection: RecipientSelection,
  options: ResolveRecipientOptions = {}
): ResolveRecipientResult {
  const target = options.campaignLandTarget;
  const extraKey = selection.kind === "landesregierung" ? selection.bundeslandKey : undefined;
  if (target?.landRecipient) {
    const required = campaignLandSelection(target.landRecipient);
    const matches = required.kind === "landesminister"
      ? selection.kind === "landesminister" && selection.ressort === required.ressort
      : selection.kind === "landesregierung" &&
        (selection.addressee ?? "institution") === target.landRecipient;
    if (!matches || (target.targetState && lookupPLZWithLevel(plz).bundeslandKey !== target.targetState)) {
      return { ok: false, reason: "not_found" };
    }
    if (extraKey) {
      if (!(target.extraStates ?? []).includes(extraKey)) {
        return { ok: false, reason: "not_found" };
      }
    } else {
      const ownKey = lookupPLZWithLevel(plz).bundeslandKey;
      const excluded: readonly string[] = target.excludedStates ?? [];
      if (ownKey && excluded.includes(ownKey)) {
        return { ok: false, reason: "not_found" };
      }
    }
  } else if (extraKey) {
    return { ok: false, reason: "not_found" };
  } else if (options.campaignSlug && selection.kind === "landesminister") {
    return { ok: false, reason: "not_found" };
  }

  if (selection.kind === "campaign_fixed") {
    if (!options.campaignFixedRecipient) {
      return { ok: false, reason: "not_found" };
    }
    return {
      ok: true,
      recipient: options.campaignFixedRecipient,
      availableCount: 1,
      relation: "institutional",
    };
  }

  if (selection.kind === "bundeskanzler") {
    if (!isBundeskanzlerCampaignSlug(options.campaignSlug)) {
      return { ok: false, reason: "not_found" };
    }
    return {
      ok: true,
      recipient: getBundeskanzlerRecipient(),
      availableCount: 1,
      relation: "institutional",
    };
  }

  if (selection.kind === "mdb") {
    const localPoliticians = lookupPLZ(plz).politicians;
    const allowedIds = options.allowedPoliticianIds ?? [];
    const isCampaign = Boolean(options.campaignSlug) || allowedIds.length > 0;
    const politicians = isCampaign
      ? allowedIds.length > 0
        ? localPoliticians.filter((politician) => allowedIds.includes(politician.id)).length > 0
          ? localPoliticians.filter((politician) => allowedIds.includes(politician.id))
          : getBundestagPoliticiansByIds(allowedIds)
        : localPoliticians.length > 0
          ? localPoliticians
          : getAllBundestagPoliticians()
      : getAllBundestagPoliticians();
    const match = politicians.find((p) => p.id === selection.selectedPoliticianId);
    if (!match) return { ok: false, reason: "not_found" };
    const isLocal = localPoliticians.some((politician) => politician.id === match.id);
    // Adoptiv-Flag nie vom Client: nur aus PLZ + gewählter ID, nie bei Kampagnen
    let adoption: AdoptionReason | undefined;
    if (!isCampaign && !isLocal) {
      const suggestion = findAdoptiveBundestag(plz);
      if (suggestion?.politicians.some((p) => p.id === match.id)) adoption = suggestion.reason;
    }
    return {
      ok: true,
      recipient: { ...match, kind: "mdb" },
      availableCount: politicians.length,
      relation: isLocal ? "local" : "outside_constituency",
      ...(adoption ? { adoption } : {}),
    };
  }

  if (selection.kind === "mdb_later") {
    if (
      options.campaignSlug ||
      (options.allowedPoliticianIds?.length ?? 0) > 0 ||
      lookupPLZ(plz).politicians.length > 0
    ) {
      return { ok: false, reason: "not_found" };
    }
    return {
      ok: true,
      recipient: {
        kind: "mdb_later",
        level: "Bund",
        label: "Mitglied des Deutschen Bundestages",
        postalAddress: "Platz der Republik 1, 11011 Berlin",
      },
      availableCount: 0,
      relation: "unassigned",
    };
  }

  if (selection.kind === "mdl") {
    const result = lookupPLZWithLevel(plz);
    const localPoliticians = result.optionalByLevel.Land;
    const politicians = options.campaignSlug && localPoliticians.length > 0
      ? localPoliticians
      : result.bundeslandKey
        ? getLandtagPoliticiansForBundesland(result.bundeslandKey)
        : [];
    const match = politicians.find(
      (p) => p.id === selection.selectedPoliticianId
    );
    if (!match) return { ok: false, reason: "not_found" };
    return {
      ok: true,
      recipient: { ...match, kind: "mdl" },
      availableCount: politicians.length,
      relation: localPoliticians.some((politician) => politician.id === match.id)
        ? "local"
        : "outside_constituency",
    };
  }

  if (selection.kind === "landesregierung") {
    const result = lookupPLZWithLevel(plz);
    const governmentKey = extraKey ?? result.bundeslandKey;
    const landesregierung = governmentKey
      ? getLandesregierungRecipient(
          governmentKey,
          selection.addressee === "head" ? "head" : "institution"
        )
      : null;
    if (!landesregierung) return { ok: false, reason: "not_found" };
    return {
      ok: true,
      recipient: landesregierung,
      availableCount: 1,
      relation: "institutional",
    };
  }

  if (selection.kind === "landesminister") {
    const bundeslandKey = lookupPLZWithLevel(plz).bundeslandKey;
    const minister = bundeslandKey
      ? getLandesministerRecipient(bundeslandKey, selection.ressort)
      : null;
    if (!minister) return { ok: false, reason: "not_found" };
    return {
      ok: true,
      recipient: minister,
      availableCount: 1,
      relation: "institutional",
    };
  }

  // rathaus: vollständig PLZ-abgeleitet, Client-Daten fließen nicht ein
  const result = lookupPLZWithLevel(plz);
  const rathaus = result.byLevel.Kommune[0];
  if (!rathaus) {
    return {
      ok: false,
      reason: result.coverage.stadtstaatEinheitsgemeinde ? "kommune_not_applicable" : "not_found",
    };
  }
  return {
    ok: true,
    recipient: rathaus,
    availableCount: 1,
    relation: "institutional",
  };
}
