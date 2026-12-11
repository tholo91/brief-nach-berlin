import { BrevoClient } from "@getbrevo/brevo";
import { buildFollowupHtml } from "./buildFollowupHtml";
import type { SendLetterEmailParams } from "./sendLetterEmail";
import { APP_URL, EMAIL_SENDER_NAME, FOUNDER_EMAIL } from "@/lib/config";
import { createDataDeletionToken } from "@/lib/dataDeletion/token";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locale";

const apiKey = process.env.BREVO_API_KEY;
if (!apiKey) {
  throw new Error("[brief-nach-berlin] BREVO_API_KEY environment variable is not set");
}
// DSGVO: Open- und Click-Tracking ist im Brevo-Account global deaktiviert
// (siehe sendLetterEmail.ts). Gilt auch für scheduled sends.
const brevo = new BrevoClient({ apiKey });

export interface SendFollowupEmailParams {
  locale?: Locale;
  recipientEmail: string;
  politicianName?: string;
  politicianTitle?: string | null;
  politicianId?: number;
  plz?: string;
  recipientKind?: SendLetterEmailParams["recipientKind"];
  fromCampaign?: boolean;
  // Selber signierter Token wie für die Originalmail. Wir signieren NICHT neu —
  // /feedback erwartet den vollen debug_payload aus dem ursprünglichen Token.
  feedbackToken: string;
  // UTC ISO-String oder Date. Wird an Brevos scheduledAt durchgereicht.
  // Brevo-Limit laut historischer Doku
  // (developers.brevo.com/reference/sendtransacemail): bis zu 72h ab Anfrage.
  // Bei Limit-Verletzung schlägt nur dieser Aufruf fehl; der Original-Versand
  // bleibt unberührt (Promise.allSettled im Caller).
  scheduledAt: Date | string;
}

export async function sendFollowupEmail(
  params: SendFollowupEmailParams,
): Promise<{ success: boolean; messageId?: string }> {
  try {
    const { subject, html, text } = buildFollowupHtml({
      token: params.feedbackToken,
      politicianName: params.politicianName,
      politicianTitle: params.politicianTitle,
      politicianId: params.politicianId,
      plz: params.plz,
      recipientKind: params.recipientKind,
      fromCampaign: params.fromCampaign,
      locale: params.locale ?? DEFAULT_LOCALE,
      deleteUrl: `${APP_URL}/datenloeschen?t=${createDataDeletionToken(params.recipientEmail)}`,
    });
    const scheduledAt =
      params.scheduledAt instanceof Date
        ? params.scheduledAt.toISOString()
        : params.scheduledAt;

    const result = await brevo.transactionalEmails.sendTransacEmail({
      subject,
      htmlContent: html,
      textContent: text,
      sender: {
        name: EMAIL_SENDER_NAME,
        email: process.env.BREVO_SENDER_EMAIL || "brief@brief-nach-berlin.de",
      },
      to: [{ email: params.recipientEmail }],
      replyTo: { email: FOUNDER_EMAIL },
      tags: ["followup-3d"],
      scheduledAt,
    });
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error("[brief-nach-berlin][followup] Brevo send failed:", error);
    return { success: false };
  }
}
