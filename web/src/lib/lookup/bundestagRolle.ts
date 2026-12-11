export type BundestagRolle = "Regierungsfraktion" | "Opposition";

// Fraktionen der Bundesregierung im 21. Bundestag (seit Mai 2025).
// Nach einer Bundestagswahl oder einem Koalitionswechsel hier anpassen.
const REGIERUNGSFRAKTIONEN = new Set(["cdu/csu", "cdu", "csu", "spd"]);

export function bundestagRolle(party: string | null | undefined): BundestagRolle | null {
  const normalized = (party ?? "").trim().toLowerCase().replace(/\s+/g, "");
  if (!normalized || normalized === "fraktionslos") return null;
  return REGIERUNGSFRAKTIONEN.has(normalized) ? "Regierungsfraktion" : "Opposition";
}
