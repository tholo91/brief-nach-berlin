import { NextResponse } from "next/server";
import { buildCampaignCreatorEmailHtml } from "@/lib/email/buildCampaignCreatorEmailHtml";
import {
  buildEmailHtml,
  buildLetterEmailText,
} from "@/lib/email/buildEmailHtml";
import { buildFollowupHtml } from "@/lib/email/buildFollowupHtml";
import { buildVariantEmailHtml } from "@/lib/email/buildVariantEmailHtml";
import { APP_URL } from "@/lib/config";
import { createDataDeletionToken } from "@/lib/dataDeletion/token";

// Dev-only preview of the transactional emails with dummy data.
// - /api/email-preview                         → Letter mail
// - /api/email-preview?type=followup           → Backlog Follow-up Mail (Löschlink mit Token für vorschau@example.org)
// - /api/email-preview?type=variant            → Angepasster Brief
// - /api/email-preview?type=campaign-creator   → Kampagnen-Bestätigungs-Mail
// - /api/email-preview?type=campaign-management → Kampagnen-Verwaltungs-Mail
// - /api/email-preview?type=campaign-management-pending → Verwaltungs-Mail vor Freigabe
// - /api/email-preview?campaign=1              → Letter mail with campaign context
// - ?format=text                               → Plain-Text-Variante anzeigen
// Returns 404 in production so this never leaks externally.
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("Not found", { status: 404 });
  }

  // Rewrite the hardcoded production APP_URL to the current host so local
  // assets (e.g. /images/email-bundestag-banner.png) actually load in preview.
  const url = new URL(request.url);
  const origin = url.origin;
  const type = url.searchParams.get("type");
  const wantText = url.searchParams.get("format") === "text";
  const includeCampaign = url.searchParams.get("campaign") === "1";

  if (type === "followup") {
    const dummyToken =
      "eyJzb3VyY2UiOiJiYWNrbG9nXzIwMjZfMDUiLCJpYXQiOjE3Nzk0MDAwMDB9.preview";
    // Without FEEDBACK_TOKEN_SECRET locally, the preview falls back to the tokenless link.
    let deleteUrl: string | undefined;
    try {
      deleteUrl = `${origin}/datenloeschen?t=${createDataDeletionToken("vorschau@example.org")}`;
    } catch {
      deleteUrl = undefined;
    }
    // ?campaign=1 für den Hinweis auf eigene Anliegen, ?locale=en|tr für die Übersetzungen, ?mdb=1 für den MdB-Fall mit Sprechstunden-Tipp.
    const localeParam = url.searchParams.get("locale");
    const locale = localeParam === "en" || localeParam === "tr" ? localeParam : "de";
    const mdb = url.searchParams.get("mdb") === "1"
      ? { recipientKind: "mdb" as const, politicianName: "Anna Müller", politicianId: 123, plz: "28195" }
      : {};
    const { html, text, subject } = buildFollowupHtml({
      token: dummyToken,
      baseUrl: origin,
      deleteUrl,
      locale,
      fromCampaign: includeCampaign,
      ...mdb,
    });
    return new NextResponse(wantText ? text : html, {
      status: 200,
      headers: {
        "Content-Type": wantText
          ? "text/plain; charset=utf-8"
          : "text/html; charset=utf-8",
        // Header dürfen nur Latin-1 enthalten, der türkische Betreff nicht.
        "X-Email-Subject": encodeURIComponent(subject),
      },
    });
  }

  if (type === "variant") {
    const html = buildVariantEmailHtml(
      `Sehr geehrte Frau Dr. Müller,

ich wende mich heute an Sie, weil mich die aktuelle Situation auf den Radwegen in unserem Viertel sehr beschäftigt. Die versprochene Sanierung steht seit Monaten aus, und mit jedem Regen werden die Schlaglöcher tiefer.

Ich bin täglich mit dem Rad zur Arbeit unterwegs und sehe, wie schwierig ein sicheres Vorankommen für Familien, Kinder und ältere Menschen geworden ist. Deshalb bitte ich Sie, sich im Bundestag dafür einzusetzen, dass Mittel für kommunale Radinfrastruktur verlässlich bereitstehen.

Mit freundlichen Grüßen
Eine Bürgerin aus Ihrem Wahlkreis`,
      "preview@example.com"
    );
    const localHtml = html.split(APP_URL).join(origin);

    return new NextResponse(localHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (type === "campaign-creator") {
    const html = buildCampaignCreatorEmailHtml({
      kind: "verify_email",
      campaignTitle: "Mehr Pommes in Bremen",
      slug: "pommes",
      campaignUrl: `${origin}/kampagne/pommes`,
      actionUrl: `${origin}/kampagne/verifizieren?token=dummy-preview-token`,
      creatorName: "Gesellschaft für XYZ",
    });
    const localHtml = html.split(APP_URL).join(origin);

    return new NextResponse(localHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (type === "campaign-management") {
    const html = buildCampaignCreatorEmailHtml({
      kind: "management",
      campaignTitle: "Mehr Pommes in Bremen",
      slug: "pommes",
      campaignUrl: `${origin}/kampagne/pommes`,
      actionUrl: `${origin}/kampagne/verwalten?token=dummy-management-token`,
      creatorName: "Gesellschaft für XYZ",
    });
    const localHtml = html.split(APP_URL).join(origin);

    return new NextResponse(localHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (type === "campaign-management-pending") {
    const html = buildCampaignCreatorEmailHtml({
      kind: "management_pending",
      campaignTitle: "Mehr Pommes in Bremen",
      slug: "pommes",
      campaignUrl: `${origin}/kampagne/pommes`,
      actionUrl: `${origin}/kampagne/verwalten?token=dummy-management-token`,
      creatorName: "Gesellschaft für XYZ",
    });
    const localHtml = html.split(APP_URL).join(origin);

    return new NextResponse(localHtml, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const dummyLetter = `Sehr geehrte Frau Dr. Müller,

ich wende mich heute an Sie, weil mich die aktuelle Situation auf den Radwegen in unserem Viertel sehr beschäftigt. Seit Monaten warten wir auf die versprochene Sanierung, und mit jedem Regen werden die Schlaglöcher tiefer.

Ich bin selbst täglich mit dem Rad zur Arbeit unterwegs und sehe, wie viele Familien mit Kindern auf den Radweg ausweichen müssen, weil dort kein sicheres Vorankommen mehr möglich ist. Gerade in einem Wahlkreis wie unserem, der so stolz auf seine Fahrradkultur ist, wirkt dieser Zustand wie ein Bruch eines Versprechens.

Ich bitte Sie deshalb, sich im Bundestag dafür einzusetzen, dass die Mittel für kommunale Radinfrastruktur nicht erneut gekürzt werden. Es geht hier um Sicherheit, um Klima, und um das tägliche Leben tausender Bürgerinnen und Bürger.

Mit freundlichen Grüßen
Eine Bürgerin aus Ihrem Wahlkreis`;

  const previewData = {
    recipientEmail: "preview@example.com",
    politicianName: "Müller",
    politicianFirstName: "Anna",
    politicianLastName: "Müller",
    politicianTitle: "Dr.",
    politicianParty: "SPD",
    politicianPostalAddress: "Platz der Republik 1, 11011 Berlin",
    politicianAbgeordnetenwatchUrl: "https://www.abgeordnetenwatch.de/profile/anna-mueller",
    recipientKind: "mdb" as const,
    letterText: dummyLetter,
    issueText: "Radwege im Viertel sind seit Monaten kaputt",
    feedbackToken: "dummy-token-for-preview",
    campaign: includeCampaign
      ? {
          slug: "sichere-radwege",
          title: "Mehr sichere Radwege",
          creatorName: "Initiative Radentscheid",
          externalUrl: "https://example.com",
        }
      : undefined,
    campaignLetterCount: includeCampaign ? 63 : undefined,
    letterNumber: 662,
  } as const;

  const previewBody = wantText
    ? buildLetterEmailText(previewData)
    : buildEmailHtml(previewData);
  const localBody = previewBody.split(APP_URL).join(origin);

  return new NextResponse(localBody, {
    status: 200,
    headers: {
      "Content-Type": wantText
        ? "text/plain; charset=utf-8"
        : "text/html; charset=utf-8",
    },
  });
}
