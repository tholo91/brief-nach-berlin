import { initialPoliticianId } from "@/lib/campaign-recipient-picker";
import { lookupPLZWithLevel } from "@/lib/lookup/plzLookup";

// Diese PLZ trafen früher das Rathaus eines gleichnamigen Orts in einem anderen Kreis.
const FORMER_WRONG_AGS: Record<string, string> = {
  "04720": "14627030",
  "07586": "16074038",
  "17322": "13076107",
  "18334": "13071016",
  "24864": "01058032",
  "27607": "03454028",
  "53562": "07133088",
  "57577": "07232046",
  "57581": "07233037",
  "66904": "07134015",
  "67580": "07232046",
  "76356": "08436082",
  "76879": "07333058",
  "82347": "09271116",
  "83546": "09273119",
  "84092": "09277112",
  "90518": "09274113",
  "95239": "09372167",
};

function rathausAddress(plz: string) {
  return lookupPLZWithLevel(plz).byLevel.Kommune[0].address;
}

describe("Rathaus-Zuordnung", () => {
  it.each(Object.entries(FORMER_WRONG_AGS))("PLZ %s zeigt nicht mehr Gemeinde %s", (plz, wrongAgs) => {
    const address = rathausAddress(plz);
    expect(address.source === "official" ? address.ags : null).not.toBe(wrongAgs);
  });

  it.each(["63450", "67661", "70173"])("PLZ %s behält die richtige Anschrift", (plz) => {
    expect(rathausAddress(plz).source).toBe("official");
  });
});

describe("Vorauswahl Bundestag", () => {
  const flags = { ambiguousLand: false, campaignRestricted: false, campaignRestrictedNoLocalMatch: false };

  it.each(["80331", "81739", "50667"])("rät für %s kein Direktmandat", (plz) => {
    const bund = lookupPLZWithLevel(plz).byLevel.Bund;
    expect(new Set(bund.map((p) => p.wahlkreisId)).size).toBeGreaterThan(1);
    expect(initialPoliticianId(bund, flags)).toBeNull();
  });
});
