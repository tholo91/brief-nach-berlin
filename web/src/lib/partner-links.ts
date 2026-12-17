import partnersJson from "../../data/partner-links.json";
import { ISSUE_TEXT_MAX } from "@/lib/validation/wizardSchemas";

export type PartnerLink = { name: string; url: string };

const partners = partnersJson as Record<string, unknown>;

export function prefillIssueText(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, ISSUE_TEXT_MAX);
}

export function resolvePartnerLink(quelle: string | null | undefined): PartnerLink | null {
  const key = quelle?.trim().toLowerCase();
  if (!key) return null;
  if (!Object.prototype.hasOwnProperty.call(partners, key)) return null;
  const entry = partners[key] as { name?: unknown; url?: unknown } | null;
  if (!entry || typeof entry.name !== "string" || !entry.name) return null;
  if (typeof entry.url !== "string" || !entry.url.startsWith("https://")) return null;
  return { name: entry.name, url: entry.url };
}
