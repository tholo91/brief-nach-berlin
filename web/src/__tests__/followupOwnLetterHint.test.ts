import { buildFollowupHtml } from "@/lib/email/buildFollowupHtml";

jest.mock("@/lib/winter-action", () => ({
  isWinterFollowupActive: () => false,
}));

const LINK = "/?utm_source=followup&amp;utm_medium=email&amp;utm_campaign=eigenes-anliegen";
const LINK_TEXT = "/?utm_source=followup&utm_medium=email&utm_campaign=eigenes-anliegen";
const mdb = {
  token: "t",
  politicianName: "Anna Müller",
  politicianId: 123,
  plz: "28195",
  recipientKind: "mdb" as const,
};

describe("Follow-up: Hinweis auf eigene Anliegen", () => {
  it("Kampagnenbrief: Hinweis steht als erster Tipp in html und text", () => {
    const { html, text } = buildFollowupHtml({ ...mdb, fromCampaign: true });
    const hint = html.indexOf("Was beschäftigt dich noch?");
    expect(hint).toBeGreaterThan(-1);
    expect(hint).toBeLessThan(html.indexOf("Anna Müller persönlich treffen"));
    expect(html.includes(LINK) || html.includes(LINK_TEXT)).toBe(true);
    expect(html).toContain("Eigenen Brief schreiben");
    expect(text).toContain(`Eigenen Brief schreiben: https://`);
    expect(text).toContain(LINK_TEXT);
  });

  it("ohne Kampagne: kein Hinweis", () => {
    const { html, text } = buildFollowupHtml(mdb);
    expect(html).not.toContain("Was beschäftigt dich noch?");
    expect(text).not.toContain("eigenes-anliegen");
  });

  it("englisch übersetzt", () => {
    const { html } = buildFollowupHtml({ ...mdb, locale: "en", fromCampaign: true });
    expect(html).toContain("What else is on your mind?");
  });

});
