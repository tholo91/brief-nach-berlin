import type { Politician } from "../types/politician";
import neighborsJson from "../../../data/wahlkreis-nachbarn.json";
import { getAllBundestagPoliticians, lookupPLZ } from "./plzLookup";

/**
 * Adoptiv-MdB: Wer in einem Wahlkreis wohnt, der nur durch AfD-Abgeordnete
 * vertreten ist (afd_only) oder gar kein Mandat hat (no_mdb), bekommt bis zu
 * drei MdBs aus den nächstgelegenen Wahlkreisen angeboten.
 *
 * Nur serverseitig benutzen (importiert Daten-JSON); der Client importiert
 * höchstens Typen per `import type`.
 */
export type AdoptionReason = "afd_only" | "no_mdb";

export interface AdoptiveBundestagSuggestion {
  reason: AdoptionReason;
  politicians: Politician[];
}

const ADOPTIVE_LIMIT = 3;
const AFD_PARTY = "AfD";

const neighbors = (neighborsJson as unknown as { neighbors: Record<string, Array<[number, number]>> })
  .neighbors;

function sortWithinWahlkreis(a: Politician, b: Politician): number {
  if (a.isDirect !== b.isDirect) return a.isDirect ? -1 : 1;
  return (
    a.lastName.localeCompare(b.lastName, "de") || a.firstName.localeCompare(b.firstName, "de")
  );
}

export function findAdoptiveBundestag(plz: string): AdoptiveBundestagSuggestion | null {
  const { wahlkreisIds, politicians } = lookupPLZ(plz);
  if (wahlkreisIds.length === 0) return null;

  let reason: AdoptionReason;
  if (politicians.length === 0) reason = "no_mdb";
  else if (politicians.every((p) => p.party === AFD_PARTY)) reason = "afd_only";
  else return null;

  // Kandidaten-Wahlkreise: kleinste Distanz über alle eigenen Wahlkreise
  const own = new Set(wahlkreisIds);
  const distance = new Map<number, number>();
  for (const id of wahlkreisIds) {
    for (const [nr, km] of neighbors[String(id)] ?? []) {
      if (own.has(nr)) continue;
      const known = distance.get(nr);
      if (known === undefined || km < known) distance.set(nr, km);
    }
  }
  const ordered = [...distance.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);

  const byWahlkreis = new Map<number, Politician[]>();
  for (const p of getAllBundestagPoliticians()) {
    if (reason === "afd_only" && p.party === AFD_PARTY) continue;
    const list = byWahlkreis.get(p.wahlkreisId);
    if (list) list.push(p);
    else byWahlkreis.set(p.wahlkreisId, [p]);
  }

  const picked: Politician[] = [];
  for (const [nr] of ordered) {
    const people = (byWahlkreis.get(nr) ?? []).slice().sort(sortWithinWahlkreis);
    for (const p of people) {
      picked.push(p);
      if (picked.length >= ADOPTIVE_LIMIT) return { reason, politicians: picked };
    }
  }
  return picked.length > 0 ? { reason, politicians: picked } : null;
}
