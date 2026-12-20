import { parsePlzParam } from "@/lib/lookup/mdbContactQuery";
import { lookupPLZWithLevel } from "@/lib/lookup/plzLookup";
import { BUNDESLAND_NAMES, type BundeslandKey } from "@/lib/campaigns/schema";

// Läuft nur serverseitig: lookupPLZWithLevel lädt die statischen PLZ-Daten.

export const PRUEFUNGSVERFAHREN_SLUGS = {
  innenminister: "pruefungsverfahren-dobrindt",
  bundesrat: "pruefungsverfahren-bundesrat",
} as const;

export type PruefungsverfahrenRouteKey = keyof typeof PRUEFUNGSVERFAHREN_SLUGS;

export type PruefungsverfahrenRoute = {
  key: PruefungsverfahrenRouteKey;
  href: string;
};

export type PruefungsverfahrenResult =
  | { status: "empty" }
  | { status: "invalid" }
  | { status: "unknown"; plz: string }
  | {
      status: "ok";
      plz: string;
      bundeslandKey: BundeslandKey;
      bundeslandName: string;
      routes: PruefungsverfahrenRoute[];
      bundesratExcluded: boolean;
    };

// Sachsen-Anhalt hat im Bundesrat gegen den Beschluss gestimmt.
const BUNDESRAT_EXCLUDED_STATE: BundeslandKey = "ST";

function routeFor(key: PruefungsverfahrenRouteKey, plz: string): PruefungsverfahrenRoute {
  return { key, href: `/kampagne/${PRUEFUNGSVERFAHREN_SLUGS[key]}?plz=${plz}` };
}

export function resolvePruefungsverfahren(
  raw: string | string[] | undefined,
): PruefungsverfahrenResult {
  if (raw === undefined) return { status: "empty" };
  if (typeof raw === "string" && raw.trim() === "") return { status: "empty" };

  const plz = typeof raw === "string" ? parsePlzParam(raw.trim()) : undefined;
  if (!plz) return { status: "invalid" };

  const bundeslandKey = lookupPLZWithLevel(plz).bundeslandKey as BundeslandKey | null;
  if (!bundeslandKey) return { status: "unknown", plz };

  const bundesratExcluded = bundeslandKey === BUNDESRAT_EXCLUDED_STATE;
  return {
    status: "ok",
    plz,
    bundeslandKey,
    bundeslandName: BUNDESLAND_NAMES[bundeslandKey],
    routes: [
      routeFor("innenminister", plz),
      ...(bundesratExcluded ? [] : [routeFor("bundesrat", plz)]),
    ],
    bundesratExcluded,
  };
}
