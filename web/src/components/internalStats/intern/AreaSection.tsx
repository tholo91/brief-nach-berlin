import type { ReactNode } from "react";

/** Geltungsbereich direkt neben einer Kennzahl, z. B. „bundesweit · gesamter Zeitraum“. */
export function Scope({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "filter" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-typewriter text-[11px] font-bold leading-snug tracking-[0.04em] ${
        tone === "filter"
          ? "border-waldgruen-dark/25 bg-waldgruen/10 text-waldgruen-dark"
          : "border-warmgrau/15 bg-warmgrau/5 text-warmgrau/70"
      }`}
    >
      {children}
    </span>
  );
}

/**
 * Einer der fünf Bereiche der internen Seite. Die Überschrift trägt die Sprungmarke (id) und bleibt
 * nach einem Sprung unter Header und Leiste sichtbar (CSS-Variable aus der SectionNav, sonst 8rem).
 */
export function AreaSection({
  id,
  eyebrow,
  title,
  lead,
  accent = "neutral",
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  accent?: "neutral" | "rot" | "gruen";
  children: ReactNode;
}) {
  const border =
    accent === "rot" ? "border-airmail-rot/15" : accent === "gruen" ? "border-waldgruen/15" : "border-warmgrau/10";
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titel`}
      className={`mt-8 scroll-mt-[var(--section-scroll-offset,8rem)] rounded-2xl border ${border} bg-white/75 p-5 shadow-[0_16px_36px_rgba(27,67,50,0.06)] sm:mt-10 sm:p-8`}
    >
      <div className="mb-6">
        <p className="font-typewriter text-[11px] font-bold uppercase tracking-[0.18em] text-waldgruen/65">{eyebrow}</p>
        <h2 id={`${id}-titel`} className="mt-2 font-typewriter text-2xl font-bold leading-tight text-waldgruen-dark sm:text-3xl">
          {title}
        </h2>
        {lead && <p className="mt-2 max-w-3xl font-body text-sm leading-relaxed text-warmgrau/70">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

/** Trennt „direkt sichtbar“ von „bei Bedarf öffnen“. */
export function OpenOnDemand({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 border-t border-warmgrau/10 pt-5">
      <p className="mb-3 font-typewriter text-[11px] font-bold uppercase tracking-[0.18em] text-warmgrau/55">
        Bei Bedarf öffnen
      </p>
      <div className="grid gap-2">{children}</div>
    </div>
  );
}

/** Zugeklappte Vertiefung; die id erlaubt direkte Links, die SectionNav öffnet sie beim Klick. */
export function MoreDetails({
  id,
  summary,
  detail,
  defaultOpen = false,
  children,
}: {
  id?: string;
  summary: string;
  detail?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      id={id}
      open={defaultOpen || undefined}
      className="group/more scroll-mt-[var(--section-scroll-offset,8rem)] rounded-xl border border-warmgrau/12 bg-creme/40 open:bg-white/60"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-xl px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen [&::-webkit-details-marker]:hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 10 10"
          className="mt-1.5 h-3 w-3 shrink-0 text-waldgruen-dark transition-transform group-open/more:rotate-90"
        >
          <path d="M3 1.5 6.5 5 3 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="min-w-0">
          <span className="block font-typewriter text-sm font-bold uppercase tracking-[0.12em] text-waldgruen-dark">{summary}</span>
          {detail && <span className="mt-1 block font-body text-xs leading-relaxed text-warmgrau/60">{detail}</span>}
        </span>
      </summary>
      <div className="grid gap-8 px-4 pb-6 pt-3 [&>*]:min-w-0">{children}</div>
    </details>
  );
}
