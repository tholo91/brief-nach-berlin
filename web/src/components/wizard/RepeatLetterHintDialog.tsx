"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen";

/**
 * Wiederholer-Hinweis vor dem Weiterklicken im Kontakt-Schritt. Der Elternteil
 * mountet den Dialog nur, solange er offen sein soll. Natives <dialog> wie in
 * CampaignReportDialog: showModal() macht den Hintergrund inert, ESC schließt.
 */
export function RepeatLetterHintDialog({
  onAdapt,
  onContinue,
  onDismiss,
}: {
  onAdapt: () => void;
  onContinue: () => void;
  onDismiss: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const primaryRef = useRef<HTMLAnchorElement>(null);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-description`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // StrictMode führt Effekte doppelt aus; ein zweites showModal() auf einem
    // offenen Dialog würde werfen. Cleanup schließt bewusst nicht (würde onClose
    // auslösen und den Hinweis wegklicken).
    if (!dialog.open) dialog.showModal();
    primaryRef.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        ) {
          dialogRef.current?.close();
        }
      }}
      onClose={onDismiss}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-waldgruen/20 bg-creme p-5 text-waldgruen-dark shadow-xl backdrop:bg-waldgruen-dark/45 backdrop:backdrop-blur-sm md:p-6"
    >
      <button
        type="button"
        onClick={() => dialogRef.current?.close()}
        aria-label="Schließen"
        className={`absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-xl text-warmgrau/60 transition-colors hover:bg-waldgruen/8 hover:text-waldgruen ${focusRing}`}
      >
        ×
      </button>

      <h2
        id={titleId}
        className="pr-10 font-typewriter text-2xl font-bold leading-tight text-waldgruen-dark"
      >
        Hast du gerade schon einen Brief geschrieben?
      </h2>
      <p id={descriptionId} className="mt-2 font-body text-sm leading-relaxed text-warmgrau/75">
        Wenn du ihn nur verbessern willst, geht das hier schneller. Du fügst einfach den Entwurf aus deiner Mail ein.
      </p>

      <div className="mt-5 grid gap-2">
        <Link
          ref={primaryRef}
          href="/brief/anpassen"
          onClick={onAdapt}
          className={`inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-waldgruen px-5 py-3 font-body text-base font-semibold text-creme transition-colors hover:bg-waldgruen-dark ${focusRing}`}
        >
          Brief anpassen
        </Link>
        <button
          type="button"
          onClick={onContinue}
          className={`min-h-11 w-full rounded-lg px-5 py-3 font-body text-sm font-semibold text-waldgruen transition-colors hover:bg-waldgruen/8 ${focusRing}`}
        >
          Neuen Brief schreiben
        </button>
      </div>
    </dialog>
  );
}
