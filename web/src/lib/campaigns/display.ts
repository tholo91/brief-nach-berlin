/** Briefzahlen erscheinen öffentlich erst ab dieser Schwelle, damit junge Kampagnen nicht mit "1 Brief" starten. */
export const PUBLIC_LETTER_COUNT_MIN = 20;

const TOP_CAMPAIGN_COUNT = 4;

/** Trennt die Kampagnen mit den meisten Briefen ab, der Rest behält seine Reihenfolge. */
export function splitTopCampaigns<T extends { letterCount: number }>(
  campaigns: readonly T[],
): { top: T[]; rest: T[] } {
  const top = campaigns
    .filter((campaign) => campaign.letterCount > PUBLIC_LETTER_COUNT_MIN)
    .sort((a, b) => b.letterCount - a.letterCount)
    .slice(0, TOP_CAMPAIGN_COUNT);
  return { top, rest: campaigns.filter((campaign) => !top.includes(campaign)) };
}
