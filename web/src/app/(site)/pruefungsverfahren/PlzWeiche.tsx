"use client";

import Link from "next/link";
import { useActionState } from "react";
import { plzWeicheAction, type PlzWeicheState } from "@/lib/actions/pruefungsverfahren";

const ERROR_ID = "plz-fehler";

const ROUTE_LABEL = {
  innenminister: "Brief an A. Dobrindt (Bundesinnenminister)",
  bundesrat: "Brief an deine Landesregierung",
} as const;

const OTHER_STATE_LABEL = "Brief an eine andere Landesregierung";

const routeLink =
  "group flex min-h-14 items-center justify-center gap-2 rounded-lg bg-waldgruen px-5 py-3 text-center font-body text-base font-semibold text-creme shadow-md shadow-waldgruen/15 transition-[background-color,box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:bg-waldgruen-dark hover:shadow-lg hover:shadow-waldgruen/25 motion-reduce:transition-colors motion-reduce:hover:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark";

const submitBase =
  "inline-flex h-14 w-full items-center justify-center rounded-lg px-8 font-body text-base font-semibold transition-colors disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen-dark sm:w-auto";
const submitPrimary = "bg-waldgruen text-creme hover:bg-waldgruen-dark";
const submitSecondary =
  "border border-waldgruen/40 bg-transparent text-waldgruen-dark hover:border-waldgruen hover:bg-waldgruen/5";

function ArrowIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
    >
      <path
        d="M5 12h14M13 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlzWeiche({ initialState }: { initialState: PlzWeicheState }) {
  const [state, formAction, pending] = useActionState(plzWeicheAction, initialState);
  const { result, error } = state;

  return (
    <>
      <form action={formAction}>
        <div className="mb-1.5 flex items-center gap-1">
          <label htmlFor="plz" className="font-body text-sm font-semibold text-waldgruen-dark">
            Deine Postleitzahl
          </label>
          <details className="relative">
            <summary
              aria-label="Warum brauche ich meine Postleitzahl?"
              className="grid size-7 cursor-pointer list-none place-items-center rounded-full text-waldgruen focus-visible:outline focus-visible:outline-2 focus-visible:outline-waldgruen [&::-webkit-details-marker]:hidden"
            >
              <span aria-hidden="true" className="grid size-4 place-items-center rounded-full border border-current text-[0.65rem] font-bold">
                i
              </span>
            </summary>
            <p className="absolute left-0 top-full z-10 w-60 rounded-lg border border-waldgruen/20 bg-surface p-3 font-body text-sm text-waldgruen-dark shadow-md">
              Mit deiner PLZ finde ich dein Bundesland und die passende Landesregierung.
            </p>
          </details>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="plz"
            name="plz"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{5}"
            maxLength={5}
            required
            autoComplete="postal-code"
            defaultValue={state.submitted}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ERROR_ID : undefined}
            className="h-14 w-full rounded-lg border border-waldgruen/30 bg-white px-4 font-body text-lg text-waldgruen-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen sm:flex-1"
          />
          <button
            type="submit"
            disabled={pending}
            className={`${submitBase} ${result ? submitSecondary : submitPrimary}`}
          >
            {pending ? "Moment …" : "Weiter"}
          </button>
        </div>
      </form>

      {error && (
        <p
          id={ERROR_ID}
          role="alert"
          className="mt-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 font-body text-sm text-red-900"
        >
          {error}
        </p>
      )}

      <div
        aria-live="polite"
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
          result ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          {result && (
            <div className="pt-6">
              <p className="mb-3 font-body text-base text-waldgruen-dark">
                <span className="font-semibold">Dein Bundesland: {result.bundeslandName}.</span>{" "}
                {result.ownStateExcluded
                  ? "Die Landesregierung hat im Bundesrat gegen den Beschluss gestimmt. Du kannst dem Bundesinnenminister oder einer anderen Landesregierung schreiben."
                  : "Wem willst du schreiben?"}
              </p>
              {result.ready ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.routes.map((route) => (
                    <Link key={route.key} href={route.href} prefetch={false} className={routeLink}>
                      <span>
                        {route.key === "bundesrat" && result.ownStateExcluded
                          ? OTHER_STATE_LABEL
                          : ROUTE_LABEL[route.key]}
                      </span>
                      <ArrowIcon />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="font-body text-sm text-warmgrau">
                  Die Briefvorlagen sind noch in Vorbereitung.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
