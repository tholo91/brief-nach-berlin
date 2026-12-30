import Link from "next/link";
import type { CampaignListItem } from "./CampaignList";
import { CampaignLogo } from "./CampaignLogo";

export function CampaignResults({
  campaigns,
}: {
  campaigns: CampaignListItem[];
}) {
  if (campaigns.length === 0) return null;

  return (
    <ol className="divide-y divide-waldgruen/12 border-y border-waldgruen/12">
      {campaigns.map((campaign) => {
        const creator = campaign.creatorName?.trim();
        return (
          <li key={campaign.slug}>
            <Link
              href={`/kampagne/${campaign.slug}`}
              className="group flex items-center gap-3 py-4 transition-colors duration-150 hover:bg-surface/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen sm:gap-4"
            >
              <CampaignLogo
                logoPath={campaign.logoPath}
                name={creator || campaign.title}
                size="md"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-body text-base font-bold leading-snug text-waldgruen-dark group-hover:text-waldgruen sm:text-lg">
                  {campaign.title}
                </span>
                {creator && creator !== campaign.title && (
                  <span className="mt-0.5 block font-body text-sm leading-snug text-warmgrau/70">
                    {creator}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right font-body text-waldgruen">
                <span className="block text-2xl font-bold leading-none tabular-nums sm:text-3xl">
                  {campaign.letterCount.toLocaleString("de-DE")}
                </span>
                <span className="mt-1 block text-sm font-semibold text-warmgrau/70">
                  Briefe
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
