import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CampaignEndedView } from "@/components/campaigns/CampaignEndedView";
import { CampaignHero } from "@/components/campaigns/CampaignHero";
import {
  getActiveCampaignByCompactSlug,
  getPublicCampaignBySlug,
  getRecentActiveCampaigns,
} from "@/lib/campaigns/repository";
import { isCampaignEnded } from "@/lib/campaigns/endDate";
import { parsePlzParam } from "@/lib/lookup/mdbContactQuery";
import { campaignSlugSchema } from "@/lib/campaigns/schema";
import {
  getSpecialCampaignBySlug,
  SCHREIB_MERZ_CAMPAIGN,
} from "@/lib/campaigns/specialCampaigns";

type CampaignPageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

async function resolveCampaign(rawSlug: string) {
  const parsedSlug = campaignSlugSchema.safeParse(rawSlug);
  if (parsedSlug.success) {
    const exactCampaign = await getPublicCampaignBySlug(parsedSlug.data);
    if (exactCampaign) {
      return {
        campaign: exactCampaign,
        shouldRedirect: rawSlug !== exactCampaign.slug,
      };
    }
  }

  if (!/^[a-z0-9]+$/i.test(rawSlug)) return null;

  const compactCampaign = await getActiveCampaignByCompactSlug(rawSlug);
  return compactCampaign
    ? { campaign: compactCampaign, shouldRedirect: true }
    : null;
}

export async function generateMetadata({
  params,
}: CampaignPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const specialCampaign = getSpecialCampaignBySlug(rawSlug);
  if (specialCampaign) {
    return {
      title: `${specialCampaign.title} | Brief-nach-Berlin`,
      description: specialCampaign.description,
      alternates: { canonical: specialCampaign.path },
    };
  }
  const resolved = await resolveCampaign(rawSlug);
  if (!resolved) return {};
  const { campaign } = resolved;

  return {
    title: `${campaign.title} | Brief-nach-Berlin`,
    description:
      campaign.description ??
      "Eine öffentliche Kampagne mit editierbarem Anliegen für deinen Brief an die Politik.",
    alternates: { canonical: `/kampagne/${campaign.slug}` },
    ...(campaign.status === "paused" && { robots: { index: false, follow: false } }),
    openGraph: {
      title: campaign.title,
      description:
        campaign.description ??
        "Eine öffentliche Briefkampagne mit vorbereitetem Anliegen.",
      type: "website",
      url: `/kampagne/${campaign.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: campaign.title,
      description:
        campaign.description ??
        "Eine öffentliche Briefkampagne mit vorbereitetem Anliegen.",
    },
  };
}

export default async function CampaignPage({
  params,
  searchParams,
}: CampaignPageProps) {
  const { slug: rawSlug } = await params;
  const initialPlz = parsePlzParam((await searchParams)?.plz);
  if (getSpecialCampaignBySlug(rawSlug)) {
    permanentRedirect(SCHREIB_MERZ_CAMPAIGN.path);
  }
  const resolved = await resolveCampaign(rawSlug);
  if (!resolved) notFound();
  if (resolved.shouldRedirect) {
    permanentRedirect(
      `/kampagne/${resolved.campaign.slug}${initialPlz ? `?plz=${initialPlz}` : ""}`
    );
  }

  const { campaign } = resolved;
  const ended = isCampaignEnded(campaign, new Date());
  if (ended && campaign.endsAt) {
    const otherCampaigns = (await getRecentActiveCampaigns(3).catch(() => [])).filter(
      (other) => other.slug !== campaign.slug
    );
    return (
      <CampaignEndedView
        campaign={{ ...campaign, endsAt: campaign.endsAt }}
        otherCampaigns={otherCampaigns}
      />
    );
  }

  return <CampaignHero campaign={campaign} initialPlz={initialPlz} />;
}
