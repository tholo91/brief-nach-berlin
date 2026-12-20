jest.mock("@/lib/mistral", () => ({}));

import {
  PRUEFUNGSVERFAHREN_SLUGS,
  resolvePruefungsverfahren,
} from "@/lib/campaigns/pruefungsverfahren";

const INNENMINISTER = "/kampagne/pruefungsverfahren-dobrindt";
const BUNDESRAT = "/kampagne/pruefungsverfahren-bundesrat";

describe("resolvePruefungsverfahren", () => {
  it.each([undefined, "", "   "])("returns empty for %p", (raw) => {
    expect(resolvePruefungsverfahren(raw)).toEqual({ status: "empty" });
  });

  it.each(["1234", "abcde", "101155", ["10115", "28195"]])(
    "returns invalid for %p",
    (raw) => {
      expect(resolvePruefungsverfahren(raw)).toEqual({ status: "invalid" });
    },
  );

  it("trims surrounding spaces", () => {
    expect(resolvePruefungsverfahren(" 10115 ")).toEqual(
      resolvePruefungsverfahren("10115"),
    );
  });

  it.each(["99999", "00000"])("returns unknown for %s", (plz) => {
    expect(resolvePruefungsverfahren(plz)).toEqual({ status: "unknown", plz });
  });

  it("offers both routes in order for Berlin", () => {
    expect(resolvePruefungsverfahren("10115")).toEqual({
      status: "ok",
      plz: "10115",
      bundeslandKey: "BE",
      bundeslandName: "Berlin",
      bundesratExcluded: false,
      routes: [
        { key: "innenminister", href: `${INNENMINISTER}?plz=10115` },
        { key: "bundesrat", href: `${BUNDESRAT}?plz=10115` },
      ],
    });
  });

  it("offers both routes for Bremen", () => {
    const result = resolvePruefungsverfahren("28195");
    expect(result).toMatchObject({ status: "ok", bundeslandKey: "HB", bundesratExcluded: false });
    if (result.status === "ok") expect(result.routes).toHaveLength(2);
  });

  it.each(["39104", "06108"])("offers only the Innenminister route in Sachsen-Anhalt: %s", (plz) => {
    expect(resolvePruefungsverfahren(plz)).toEqual({
      status: "ok",
      plz,
      bundeslandKey: "ST",
      bundeslandName: "Sachsen-Anhalt",
      bundesratExcluded: true,
      routes: [{ key: "innenminister", href: `${INNENMINISTER}?plz=${plz}` }],
    });
  });

  it("exposes the fixed campaign slugs", () => {
    expect(PRUEFUNGSVERFAHREN_SLUGS).toEqual({
      innenminister: "pruefungsverfahren-dobrindt",
      bundesrat: "pruefungsverfahren-bundesrat",
    });
  });
});
