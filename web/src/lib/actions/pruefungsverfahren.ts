"use server";

import { isCampaignEnded } from "@/lib/campaigns/endDate";
import {
  PRUEFUNGSVERFAHREN_SLUGS,
  resolvePruefungsverfahren,
  type PruefungsverfahrenRoute,
} from "@/lib/campaigns/pruefungsverfahren";
import { getPublicCampaignBySlug } from "@/lib/campaigns/repository";

export type PlzWeicheState = {
  submitted: string;
  error: string | null;
  result: {
    bundeslandName: string;
    routes: PruefungsverfahrenRoute[];
    bundesratExcluded: boolean;
    ready: boolean;
  } | null;
};

async function campaignsReady(): Promise<boolean> {
  const now = new Date();
  const campaigns = await Promise.all(
    Object.values(PRUEFUNGSVERFAHREN_SLUGS).map((slug) =>
      getPublicCampaignBySlug(slug).catch(() => null),
    ),
  );
  return campaigns.every((campaign) => campaign && !isCampaignEnded(campaign, now));
}

export async function getPlzWeicheState(
  raw: string | string[] | undefined,
): Promise<PlzWeicheState> {
  const submitted = typeof raw === "string" ? raw.trim() : "";
  const resolved = resolvePruefungsverfahren(raw);
  if (resolved.status === "empty") return { submitted, error: null, result: null };
  if (resolved.status === "invalid") {
    return { submitted, error: "Bitte gib eine gültige 5-stellige Postleitzahl ein.", result: null };
  }
  if (resolved.status === "unknown") {
    return {
      submitted,
      error: "Diese Postleitzahl finde ich nicht. Prüf sie bitte noch einmal.",
      result: null,
    };
  }
  return {
    submitted,
    error: null,
    result: {
      bundeslandName: resolved.bundeslandName,
      routes: resolved.routes,
      bundesratExcluded: resolved.bundesratExcluded,
      ready: await campaignsReady(),
    },
  };
}

export async function plzWeicheAction(
  _prev: PlzWeicheState,
  formData: FormData,
): Promise<PlzWeicheState> {
  const plz = formData.get("plz");
  return getPlzWeicheState(typeof plz === "string" ? plz : "");
}
