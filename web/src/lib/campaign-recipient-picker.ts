import type { Politician } from "@/lib/types/politician";

type PickerPolitician = Pick<
  Politician,
  | "id"
  | "firstName"
  | "lastName"
  | "party"
  | "wahlkreisId"
  | "wahlkreisName"
  | "isDirect"
  | "committees"
>;

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function initialPoliticianId(
  politicians: readonly PickerPolitician[],
  options: {
    ambiguousLand: boolean;
    campaignRestricted: boolean;
    campaignRestrictedNoLocalMatch: boolean;
    /** Die PLZ hat mehrere Wahlkreise, auch wenn die Liste nur einen davon zeigt. */
    multipleConstituencies?: boolean;
  }
): number | null {
  if (options.ambiguousLand || options.campaignRestrictedNoLocalMatch) return null;

  // Die PLZ-Daten nennen in Großstädten alle Wahlkreise der Stadt: ein Direktmandat
  // daraus wäre geraten, deshalb wählen Nutzer:innen hier selbst.
  if (options.multipleConstituencies) return null;
  if (new Set(politicians.map((politician) => politician.wahlkreisId)).size > 1) return null;

  const direct = politicians.find((politician) => politician.isDirect);
  if (direct) return direct.id;

  if (options.campaignRestricted && politicians.length === 1) {
    return politicians[0].id;
  }

  return null;
}

export function filterCampaignRecipients<T extends PickerPolitician>(
  politicians: readonly T[],
  query: string,
  parties: readonly string[] = []
): T[] {
  const normalizedQuery = normalize(query);
  const selectedParties = new Set(parties);

  return politicians.filter((politician) => {
    const matchesQuery =
      !normalizedQuery ||
      normalize(
        [
          politician.firstName,
          politician.lastName,
          politician.party,
          politician.wahlkreisName,
          ...(politician.committees ?? []),
        ].join(" ")
      ).includes(normalizedQuery);
    const matchesParty =
      selectedParties.size === 0 || selectedParties.has(politician.party);

    return matchesQuery && matchesParty;
  });
}

export function visibleLocalCampaignRecipients<T extends PickerPolitician>(
  politicians: readonly T[],
  selectedId: number | null,
  expanded: boolean
): T[] {
  if (expanded || politicians.length <= 1 || selectedId === null) {
    return [...politicians];
  }

  const selected = politicians.find((politician) => politician.id === selectedId);
  return selected ? [selected] : [...politicians];
}

export function bundRecipientsForCampaign<T>(
  campaignPoliticians: readonly T[],
  routedPoliticians: readonly T[],
  campaignRestricted: boolean
): T[] {
  return [...(campaignRestricted ? campaignPoliticians : routedPoliticians)];
}
