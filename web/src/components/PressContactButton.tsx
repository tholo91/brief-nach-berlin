"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BRIEF_EMAIL } from "@/lib/contact";

// Adresse bewusst in Teilen, damit sie nicht als Klartext im statischen HTML
// steht. Sie wird erst im Browser zusammengesetzt, Crawler greifen sie so
// nicht ab.
const [USER, DOMAIN] = BRIEF_EMAIL.split("@");
const SUBJECT = "Presseanfrage: Brief-nach-Berlin";

const VARIANT_CLASSES = {
  primary:
    "block w-full text-center font-body font-bold text-creme bg-waldgruen-dark hover:bg-waldgruen border-2 border-transparent px-6 py-3 rounded-sm transition-colors",
  secondary:
    "block w-full text-center font-body font-bold text-waldgruen-dark border-2 border-waldgruen-dark/30 hover:border-waldgruen-dark hover:bg-waldgruen/5 px-6 py-3 rounded-sm transition-colors",
  link: "font-body text-base text-waldgruen-dark underline underline-offset-4 decoration-waldgruen/40 hover:decoration-waldgruen-dark",
} as const;

export function PressContactButton({
  subject = SUBJECT,
  body,
  label = "Presseanfrage senden",
  variant = "primary",
  icon,
}: {
  subject?: string;
  body?: string;
  label?: string;
  variant?: keyof typeof VARIANT_CLASSES;
  /** Ersetzt den Pfeil hinter dem Label durch ein Icon davor. */
  icon?: ReactNode;
} = {}) {
  const [href, setHref] = useState<string | undefined>(undefined);

  useEffect(() => {
    const address = `${USER}@${DOMAIN}`;
    const query = `subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;
    const id = window.setTimeout(() => {
      setHref(`mailto:${address}?${query}`);
    }, 0);

    return () => window.clearTimeout(id);
  }, [subject, body]);

  return (
    <a
      href={href ?? "#"}
      onClick={(e) => {
        if (!href) e.preventDefault();
      }}
      className={VARIANT_CLASSES[variant]}
    >
      {icon ? (
        <span className="inline-flex items-center justify-center gap-2">
          {icon}
          <span className={variant === "link" ? "underline underline-offset-4 decoration-waldgruen/40" : undefined}>
            {label}
          </span>
        </span>
      ) : (
        <>{label} &rarr;</>
      )}
    </a>
  );
}
