type CsvExportLinkProps = {
  href: string;
  label?: string;
};

/** Einfacher Download-Link im Look des CopyButton. */
export function CsvExportLink({ href, label }: CsvExportLinkProps) {
  return (
    <a
      href={href}
      download
      rel="nofollow"
      aria-label={label ? `Export (CSV): ${label}` : undefined}
      className="inline-flex min-h-11 items-center rounded-md border border-waldgruen-dark/20 bg-white/80 px-3 py-1.5 font-typewriter text-xs font-bold uppercase tracking-[0.12em] text-waldgruen-dark transition-colors hover:bg-waldgruen-dark hover:text-creme focus:outline-none focus:ring-2 focus:ring-waldgruen/30"
    >
      Export (CSV)
    </a>
  );
}
