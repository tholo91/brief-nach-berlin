import { getPublicPressFigures } from "@/lib/internalStats/publicTeaser";
import { renderPressKitPdf } from "@/lib/presse/pressKitPdf";

// Daten kommen aus dem täglich gecachten Aggregat; der Browser darf die Datei bis zu einem Tag halten.
export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getPublicPressFigures();
  if (!data) {
    return new Response("Die Pressemappe ist gerade nicht verfügbar.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  try {
    const pdf = await renderPressKitPdf(data);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="brief-nach-berlin-pressemappe.pdf"',
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch (error) {
    console.error("[presse-pdf] render failed", error instanceof Error ? error.message : error);
    return new Response("Die Pressemappe ist gerade nicht verfügbar.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
