import { PressContactButton } from "@/components/PressContactButton";
import { KeyFigures } from "@/components/internalStats/KeyFigures";
import { QuoteCarousel } from "@/components/reviews/QuoteCarousel";
import type { SpreadQuote } from "@/lib/reviews/pickSpreadQuotes";
import type { KeyFigures as KeyFiguresData } from "@/lib/internalStats/keyFigures";

const ACCESS_MAIL_SUBJECT = "Presseanfrage: Zugang Statistik";
const ACCESS_MAIL_BODY =
  "Hallo Thomas,\n\nich schreibe für [Medium] über [Thema] und hätte gern Zugang zur Statistik von Brief-nach-Berlin.\n\nViele Grüße\n";

type PublicStatsLandingProps = {
  configured: boolean;
  error: boolean;
  figures: KeyFiguresData | null;
  quotes: SpreadQuote[];
};

export function PublicStatsLanding({ configured, error, figures, quotes }: PublicStatsLandingProps) {
  return (
    <div className="flex-1 bg-creme">
      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        <p className="font-typewriter text-xs font-bold uppercase tracking-[0.18em] text-waldgruen/65">
          Für Presse und Partner
        </p>
        <h1 className="mt-3 font-typewriter text-3xl font-bold leading-tight text-waldgruen-dark sm:text-5xl">
          Brief-nach-Berlin in Zahlen
        </h1>
        <p className="mt-5 max-w-2xl font-body text-base leading-relaxed text-warmgrau sm:text-lg">
          Einen Brief von Hand zu schreiben aktiviert. Wer sich die Zeit nimmt, ein Anliegen
          aufzuschreiben und abzuschicken, übt sich in Mitbestimmung. Dieser Akt ist schon
          demokratisches Engagement, ob am Ende eine Antwort kommt oder nicht.
        </p>

        {figures && (
          <div className="mt-10 sm:mt-12">
            <KeyFigures figures={figures} />
          </div>
        )}

        {quotes.length > 0 && (
          <section aria-labelledby="stats-quotes" className="mt-12 sm:mt-14">
            <h2 id="stats-quotes" className="font-typewriter text-sm font-bold text-waldgruen/80">
              Was Schreibende sagen
            </h2>
            <div className="mt-4">
              <QuoteCarousel quotes={quotes} />
            </div>
          </section>
        )}

        <section
          aria-labelledby="stats-access"
          className="mt-12 rounded-2xl border-2 border-waldgruen/20 bg-white/60 p-6 sm:mt-14 sm:p-8"
        >
          <h2 id="stats-access" className="font-typewriter text-xl font-bold text-waldgruen-dark sm:text-2xl">
            Mehr Zahlen für Ihren Artikel?
          </h2>
          {configured ? (
            <>
              <p className="mt-2 max-w-xl font-body leading-relaxed text-warmgrau/80">
                Mit dem Passwort, das ich Ihnen geschickt habe, öffnen Sie die Statistik.
              </p>
              <form action="/stats/unlock" method="post" className="mt-4 flex flex-col gap-3 sm:flex-row">
                <label htmlFor="stats-password" className="sr-only">
                  Passwort
                </label>
                <input
                  id="stats-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Passwort"
                  required
                  aria-invalid={error || undefined}
                  aria-describedby={error ? "stats-password-error" : undefined}
                  className="min-w-0 flex-1 rounded-md border border-warmgrau/30 bg-white px-3 py-2.5 font-body text-warmgrau outline-none focus-visible:border-waldgruen focus-visible:ring-2 focus-visible:ring-waldgruen/40"
                />
                <button
                  type="submit"
                  className="rounded-md border-2 border-waldgruen-dark bg-waldgruen-dark px-5 py-2.5 font-body font-semibold text-creme transition-colors hover:bg-waldgruen focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen"
                >
                  Statistik öffnen
                </button>
              </form>
              {error && (
                <p id="stats-password-error" role="alert" className="mt-2 font-body text-sm text-airmail-rot">
                  Das Passwort stimmt nicht.
                </p>
              )}
            </>
          ) : (
            <p className="mt-2 font-body text-sm text-warmgrau/70">Der Zugang ist noch nicht eingerichtet.</p>
          )}
          <div className="mt-6 border-t border-waldgruen/15 pt-5">
            <p className="max-w-xl font-body leading-relaxed text-warmgrau/80">
              Noch kein Passwort? Schreiben Sie mir kurz, für welches Medium Sie berichten.
            </p>
            <div className="mt-3 max-w-xs">
              <PressContactButton subject={ACCESS_MAIL_SUBJECT} body={ACCESS_MAIL_BODY} label="Zugang anfragen" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
