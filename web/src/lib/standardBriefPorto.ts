const ANNOUNCEMENT = new Date("2026-12-31T00:00:00+01:00");
const PRICE_CHANGE = new Date("2027-01-01T00:00:00+01:00");

export function getStandardBriefPorto(now = new Date()) {
  if (now >= PRICE_CHANGE) {
    return { cents: 115, text: "Ein Standardbrief kostet 1,15 Euro (Stand 2027)." };
  }

  const currentPrice = "Ein Standardbrief kostet 0,95 Euro (Stand 2026).";
  const announcement = now >= ANNOUNCEMENT
    ? " Ab dem 1. Januar 2027 kostet er 1,15 Euro."
    : "";
  return { cents: 95, text: currentPrice + announcement };
}
