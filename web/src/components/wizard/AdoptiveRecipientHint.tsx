"use client";

import { useId, useState } from "react";
import { useUiCopy } from "@/components/i18n/LocaleProvider";
import { formatPartyShort } from "@/lib/formatParty";
import type { AdoptionReason } from "@/lib/lookup/adoptiveBundestag";
import type { Politician } from "@/lib/types/politician";

interface AdoptiveRecipientHintProps {
  reason: AdoptionReason;
  politicians: Politician[];
  selectedId: number | null;
  onSelect: (politician: Politician) => void;
}

/**
 * Bund-Picker: MdBs aus Nachbarwahlkreisen, wenn der eigene Wahlkreis nur
 * durch eine Partei vertreten ist (zugeklappt, parteineutral) oder gar kein
 * Mandat hat (offen).
 */
export function AdoptiveRecipientHint({
  reason,
  politicians,
  selectedId,
  onSelect,
}: AdoptiveRecipientHintProps) {
  const copy = useUiCopy().wizard.alternative;
  const contentId = useId();
  const collapsible = reason === "afd_only";
  const [open, setOpen] = useState(!collapsible);
  const expanded = !collapsible || open;

  const content = (
    <div className="rounded-xl border border-waldgruen/20 bg-creme/60 p-4 sm:p-5">
      {!collapsible && (
        <p className="font-body text-sm font-semibold text-waldgruen-dark">
          {copy.adoptiveNoMdbTitle}
        </p>
      )}
      <p
        className={[
          "font-body text-xs leading-relaxed text-warmgrau/70",
          collapsible ? "" : "mt-1",
        ].join(" ")}
      >
        {copy.adoptiveLead}
      </p>
      <div
        className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2"
        role="radiogroup"
        aria-label={copy.adoptiveGroupAria}
      >
        {politicians.map((politician) => (
          <button
            key={politician.id}
            type="button"
            role="radio"
            aria-checked={selectedId === politician.id}
            onClick={() => onSelect(politician)}
            className={[
              "h-full rounded-lg border-2 p-4 text-left transition-colors",
              selectedId === politician.id
                ? "border-waldgruen bg-waldgruen/10"
                : "border-waldgruen/20 bg-creme hover:border-waldgruen/40",
            ].join(" ")}
          >
            <span className="mb-1.5 inline-block rounded bg-warmgrau/10 px-2 py-0.5 font-body text-[11px] font-semibold uppercase tracking-wide text-warmgrau/60">
              {copy.adoptiveBadge}
            </span>
            <p className="font-body text-base font-semibold text-warmgrau">
              {politician.title ? `${politician.title} ` : ""}
              {politician.firstName} {politician.lastName}
            </p>
            <p className="mt-0.5 font-body text-sm text-warmgrau">
              {formatPartyShort(politician.party)}
            </p>
            <p className="mt-2 font-body text-xs leading-relaxed text-warmgrau/65">
              {copy.constituencyLine
                .replace("{id}", () => String(politician.wahlkreisId))
                .replace("{name}", () => politician.wahlkreisName)}
            </p>
          </button>
        ))}
      </div>
    </div>
  );

  if (!collapsible) return <div className="mb-4">{content}</div>;

  return (
    <div className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-waldgruen/20 bg-creme/60 px-4 py-3 text-left font-body text-sm text-waldgruen-dark transition-colors hover:border-waldgruen/40"
      >
        <span>{copy.adoptiveAfdOnlyToggle}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={[
            "flex-shrink-0 transition-transform motion-reduce:transition-none",
            open ? "rotate-180" : "",
          ].join(" ")}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      <div
        id={contentId}
        inert={!expanded}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          expanded ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">{content}</div>
      </div>
    </div>
  );
}
