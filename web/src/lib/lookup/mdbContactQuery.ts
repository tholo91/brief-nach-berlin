export type MdbContactQuery =
  | { type: "plz"; plz: string }
  | { type: "mdb"; mdbId: number; plz?: string }
  | null;

export function parsePlzParam(
  value: string | string[] | null | undefined,
): string | undefined {
  return typeof value === "string" && /^\d{5}$/.test(value) ? value : undefined;
}

export function resolveMdbContactQuery(search: string): MdbContactQuery {
  const params = new URLSearchParams(search);
  const plz = parsePlzParam(params.get("plz"));

  const mdb = params.get("mdb");
  if (mdb && /^\d+$/.test(mdb)) {
    const mdbId = Number(mdb);
    if (Number.isSafeInteger(mdbId) && mdbId > 0) {
      return { type: "mdb", mdbId, ...(plz ? { plz } : {}) };
    }
  }

  if (plz) return { type: "plz", plz };
  return null;
}
