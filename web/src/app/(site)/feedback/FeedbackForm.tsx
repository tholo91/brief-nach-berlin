"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { FOUNDER_PHOTO } from "@/lib/config";
import { SentTab, SurveyChoice } from "@/components/feedback/SurveyChoice";
import { InteractiveStars } from "./InteractiveStars";
import { PrivacyDisclosure } from "./PrivacyDisclosure";
import { ChipToggle } from "./ChipToggle";
import { SUPPORT_CONTENT } from "@/lib/support-content";
import { DonationCard } from "@/components/support/DonationCard";
import {
  NEGATIVE_FEEDBACK_TAGS,
  POSITIVE_FEEDBACK_TAGS,
  FACT_CHECK_FEEDBACK_TAGS,
  FACT_CHECK_TAG_SLUGS,
  type FeedbackTagSlug,
} from "@/lib/feedback/feedbackTags";
import {
  submitReviewAction,
  type SubmitReviewResult,
} from "@/lib/actions/submitReview";
import { ALLOWED_HINT_TAGS, NOTIZ_MAX } from "@/lib/improve/feedbackHints";
import {
  POLITICAL_POWERLESSNESS_FREQUENCY_LABELS,
  POLITICAL_POWERLESSNESS_FREQUENCY_VALUES,
  POLITICAL_SELF_EFFICACY_LABELS,
  POLITICAL_SELF_EFFICACY_VALUES,
  type PoliticalPowerlessnessFrequency,
  type PoliticalSelfEfficacy,
} from "@/lib/feedback/politicalActivation";
import {
  AGE_GROUP_LABELS,
  AGE_GROUP_VALUES,
  type AgeGroup,
} from "@/lib/feedback/ageGroup";
import {
  LETTER_HISTORY_LABELS,
  LETTER_HISTORY_VALUES,
  needsPriorContactQuestion,
  type LetterHistory,
} from "@/lib/feedback/letterHistory";

interface FeedbackFormProps {
  initialRating: number;
  token: string;
  mailSeq?: 1 | 2;
  // Schul-Track: schlankes Formular ohne Freitext, Spende, Veröffentlichung,
  // Altersfrage und Politik-Fragen. Wird serverseitig aus dem Token abgeleitet.
  youth?: boolean;
}

const COMMENT_MAX = 500;
const NAME_MAX = 80;
// Keep in sync with the .animate-progress keyframe duration in globals.css.
const REDIRECT_MS = 20000;

const RATING_HINTS: Record<number, string> = {
  1: "Die KI hat Mist gebaut.",
  2: "Verbesserungswürdig.",
  3: "Grundsolide.",
  4: "Richtig gut.",
  5: "Tippi toppi!",
};

function trackReviewImprovementClick({
  token,
  rating,
  mailSeq,
}: {
  token: string;
  rating: number;
  mailSeq?: 1 | 2;
}) {
  const payload = JSON.stringify({ token, rating, mailSeq });
  if (navigator.sendBeacon) {
    const queued = navigator.sendBeacon(
      "/api/review-improvement-click",
      new Blob([payload], { type: "application/json" })
    );
    if (queued) return;
  }
  void fetch("/api/review-improvement-click", {
    method: "POST",
    body: payload,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch(() => undefined);
}

type ChipPolarity = "negative" | "positive";

function getPolarity(rating: number): ChipPolarity {
  return rating >= 4 ? "positive" : "negative";
}

export function FeedbackForm({
  initialRating,
  token,
  mailSeq,
  youth = false,
}: FeedbackFormProps) {
  const router = useRouter();
  const [rating, setRating] = useState<number>(initialRating);
  const [body, setBody] = useState("");
  const [displayName, setDisplayName] = useState("");
  // Opt-in default (Art. 6 (1) lit. a DSGVO requires an active choice).
  const [consent, setConsent] = useState(false);
  // No default. The user picks one before submit; null blocks submission.
  const [letterSent, setLetterSent] = useState<boolean | null>(null);
  const [politicalSelfEfficacy, setPoliticalSelfEfficacy] =
    useState<PoliticalSelfEfficacy | null>(null);
  const [politicalPowerlessnessFrequency, setPoliticalPowerlessnessFrequency] =
    useState<PoliticalPowerlessnessFrequency | null>(null);
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(null);
  const [letterHistory, setLetterHistory] = useState<LetterHistory | null>(
    null
  );
  const [priorOtherContact, setPriorOtherContact] = useState<boolean | null>(
    null
  );
  const [feedbackTags, setFeedbackTags] = useState<FeedbackTagSlug[]>([]);
  // Optional fields collapsed by default to keep the page lean.
  const [moreOpen, setMoreOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // True once the server flagged a rate-limit. The next submit click bypasses
  // the throttle; the warning becomes a soft "are you sure?" instead of a block.
  const [bypassRateLimit, setBypassRateLimit] = useState(false);
  const [pending, startTransition] = useTransition();

  const polarity = getPolarity(rating);
  const improveHref = buildImproveHref(feedbackTags, body);

  // Recovery-Offer Latch: zeigt die "Brief verbessern"-Card erst, wenn der
  // User bei niedriger Bewertung tatsächlich Feedback geäussert hat (Chip
  // oder Notiz). Einmal gezeigt, bleibt sie sichtbar, auch wenn er später
  // Chips abwählt oder Text löscht — sonst flackert die Card beim Tippen.
  // Versteckt sich nur, wenn das Rating wieder über 3 steigt.
  const hasMappableFeedback =
    feedbackTags.some((tag) => ALLOWED_HINT_TAGS.has(tag)) ||
    body.trim() !== "";
  const [hasShownRecoveryOffer, setHasShownRecoveryOffer] = useState(false);
  if (!hasShownRecoveryOffer && rating <= 3 && hasMappableFeedback) {
    setHasShownRecoveryOffer(true);
  }
  const showRecoveryOffer = !youth && hasShownRecoveryOffer && rating <= 3;

  // Reset selected chips when the polarity flips so a user who picked 5 stars
  // (positive chips), then changes to 1 (negative chips), doesn't smuggle stale
  // positive selections into a negative submission. Fact-check tags survive
  // the flip — they're polarity-independent ("a detail was wrong" applies on
  // 5★ just as on 1★). React's documented "store info from previous renders"
  // pattern keeps this out of useEffect.
  const [previousPolarity, setPreviousPolarity] = useState(polarity);
  if (previousPolarity !== polarity) {
    setPreviousPolarity(polarity);
    setFeedbackTags((prev) =>
      prev.filter((slug) => FACT_CHECK_TAG_SLUGS.has(slug))
    );
  }

  // Strip the signed token from the URL after the server-component handed it
  // to us. Keeps it out of browser history, out of Referer headers on outbound
  // clicks, and out of any extension that snoops on location.href.
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/feedback");
    }
  }, []);

  // Silent auto-submit: the click on a star in the email is itself the
  // signal — we persist `initialRating` for this token even if the user
  // closes the tab without engaging with the form. Bots that follow GET
  // links (Outlook Safe Links, Microsoft Defender, Gmail link preview,
  // Apple Mail link preview) do not execute JS, so this fires only for
  // real browsers. Server-side `mode: 'initial'` is a no-op on conflict,
  // so a later form-submit with full data cannot be overwritten by a
  // late-arriving initial request.
  const hasAutoSubmittedRef = useRef(false);
  useEffect(() => {
    if (hasAutoSubmittedRef.current) return;
    hasAutoSubmittedRef.current = true;
    // Fire-and-forget. No UI state changes — the form stays exactly as it
    // would have without this side effect.
    void submitReviewAction({
      mode: "initial",
      rating: initialRating,
      token,
      mailSeq,
    }).catch((err) => {
      console.warn("[FeedbackForm] initial auto-submit failed:", err);
    });
  }, [initialRating, mailSeq, token]);

  function toggleTag(slug: FeedbackTagSlug) {
    const isRemoving = feedbackTags.includes(slug);
    if (!isRemoving) setMoreOpen(true);
    setFeedbackTags((prev) =>
      prev.includes(slug)
        ? prev.filter((s) => s !== slug)
        : [...prev, slug]
    );
  }

  function selectLetterSent(value: boolean) {
    setLetterSent(value);
    if (!value) setPoliticalSelfEfficacy(null);
  }

  function selectLetterHistory(value: LetterHistory) {
    setLetterHistory(value);
    if (!needsPriorContactQuestion(value)) setPriorOtherContact(null);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setErrorMessage(null);

    if (rating < 1 || rating > 5) {
      setErrorMessage("Bitte wähle eine Bewertung von 1 bis 5 Sternen.");
      return;
    }
    if (letterSent === null) {
      setErrorMessage("Bitte beantworte noch, ob dein Brief rausgeht.");
      return;
    }
    if (!youth && letterSent && politicalSelfEfficacy === null) {
      setErrorMessage(
        "Bitte beantworte noch, ob du dich durch den Brief eher politisch einbringen kannst."
      );
      return;
    }

    startTransition(async () => {
      const result: SubmitReviewResult = youth
        ? await submitReviewAction({
            mode: "full",
            rating,
            letterSent,
            feedbackTags: feedbackTags.length ? feedbackTags : undefined,
            token,
            bypassRateLimit,
            mailSeq,
          })
        : await submitReviewAction({
        mode: "full",
        rating,
        body: body.trim(),
        displayName: displayName.trim(),
        consent,
        letterSent,
        politicalSelfEfficacy,
        politicalPowerlessnessFrequency,
        ageGroup,
        letterHistory,
        priorOtherContact: needsPriorContactQuestion(letterHistory)
          ? priorOtherContact
          : null,
        feedbackTags: feedbackTags.length ? feedbackTags : undefined,
        token,
        bypassRateLimit,
        mailSeq,
      });
      if ("success" in result) {
        setSubmitted(true);
        return;
      }
      if (result.error === "rate_limited") {
        setBypassRateLimit(true);
      }
      setErrorMessage(result.message);
    });
  }

  if (submitted) {
    return (
      <ThankYouCard
        onSkip={() => router.push("/")}
        youth={youth}
        rating={rating}
        feedbackTags={feedbackTags}
        body={body}
        token={token}
        mailSeq={mailSeq}
      />
    );
  }

  const chips =
    polarity === "negative" ? NEGATIVE_FEEDBACK_TAGS : POSITIVE_FEEDBACK_TAGS;
  const chipsLabel = polarity === "negative" ? "Was war's?" : "Was hat geklappt?";

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="bg-white border border-waldgruen/15 rounded-2xl px-6 py-8 sm:px-10 sm:py-10 shadow-sm space-y-7 animate-feedback-in"
    >
      <noscript>
        <div
          role="alert"
          className="rounded-lg border border-airmail-rot/30 bg-airmail-rot/5 px-4 py-3 text-sm text-airmail-rot mb-4"
        >
          Bitte aktiviere JavaScript, damit deine Bewertung gespeichert werden kann.
        </div>
      </noscript>
      <header>
        <p className="font-handwriting text-3xl text-waldgruen leading-none mb-1">
          Wie war’s?
        </p>
        <h1 className="font-typewriter text-xl font-semibold text-waldgruen-dark leading-tight">
          Bewerte deinen Brief
        </h1>

        <div className="flex items-start gap-3 mt-4 pt-4 border-t border-warmgrau/10">
          <Image
            src={FOUNDER_PHOTO.src}
            alt="Thomas, Gründer von Brief-nach-Berlin"
            width={44}
            height={44}
            className="rounded-full object-cover flex-shrink-0 ring-2 ring-waldgruen/20 mt-0.5"
          />
          <p className="font-body text-sm text-warmgrau/80 leading-relaxed">
            Moin, ich bin Thomas. Ich hab das hier gebaut und lese jede Bewertung selbst. Sei gerne schonungslos direkt, gerade wenn was nervt. Lob nehm ich aber genau so ernst 😉{" "} Riesen Dank für deine Zeit!
          </p>
        </div>
      </header>

      {/* Sterne + dynamische Mikro-Copy */}
      <div className="flex flex-col items-center gap-3 py-2">
        <InteractiveStars value={rating} onChange={setRating} />
        <p
          key={rating}
          className="font-handwriting text-xl text-waldgruen leading-none min-h-[1.5rem] animate-feedback-in text-center px-2"
        >
          {RATING_HINTS[rating] ?? ""}
        </p>
      </div>

      {/* Quick-Tap-Chips (Pilbert-Style) — polarity chips + fact-check chips
          live in the same flex container. Fact-check chips use tone="alert"
          (bernstein/gold) so they read as polarity-independent fact flags
          rather than another "what worked / what didn't" judgement. */}
      <fieldset className="animate-feedback-in">
        <legend className="block font-body text-sm font-semibold text-warmgrau mb-3">
          {chipsLabel}{" "}
          <span className="font-normal text-warmgrau/60">
            (optional, mehrfach möglich)
          </span>
        </legend>
        <div key={polarity} className="flex flex-wrap gap-2">
          {chips.map((tag) => (
            <ChipToggle
              key={tag.slug}
              checked={feedbackTags.includes(tag.slug)}
              onToggle={() => toggleTag(tag.slug)}
              label={tag.label}
              tone={polarity === "negative" ? "alert" : "primary"}
            />
          ))}
          {FACT_CHECK_FEEDBACK_TAGS.map((tag) => (
            <ChipToggle
              key={tag.slug}
              checked={feedbackTags.includes(tag.slug)}
              onToggle={() => toggleTag(tag.slug)}
              label={tag.label}
              tone="alert"
            />
          ))}
        </div>
      </fieldset>

      {/* Verschickt-Frage (Pflichtfeld) */}
      <fieldset>
        <legend className="block font-body text-sm font-semibold text-warmgrau mb-1">
          {youth
            ? "Schreibst du den Brief von Hand und schickst ihn los?"
            : "Hast du deinen Brief schon verschickt oder verschickst ihn gleich?"}
        </legend>
        <p className="font-body text-xs text-warmgrau/60 mb-3">
          Hilft mir zu sehen, wie viele Briefe wirklich bis in den Briefkasten kommen.
        </p>
        <div
          role="radiogroup"
          aria-label="Brief verschickt"
          className="flex w-full rounded-xl border border-warmgrau/20 bg-creme p-1 gap-1"
        >
          <SentTab
            checked={letterSent === true}
            onSelect={() => selectLetterSent(true)}
            label="Ja, geht raus"
            emoji="✉️"
          />
          <SentTab
            checked={letterSent === false}
            onSelect={() => selectLetterSent(false)}
            label="Eher nicht"
            emoji="🤷"
          />
        </div>
      </fieldset>

      {!youth ? (
        <>
      {letterSent === true ? (
        <fieldset className="animate-feedback-in">
          <legend className="block font-body text-sm font-semibold text-warmgrau mb-3">
            Fühlst du dich durch diesen Brief eher in der Lage, dich politisch
            einzubringen?
          </legend>
          <div
            role="radiogroup"
            aria-label="Politische Handlungsfähigkeit durch den Brief"
            className="grid grid-cols-2 gap-2"
          >
            {POLITICAL_SELF_EFFICACY_VALUES.map((value, index) => (
              <SurveyChoice
                key={value}
                checked={politicalSelfEfficacy === value}
                onSelect={() => setPoliticalSelfEfficacy(value)}
                label={POLITICAL_SELF_EFFICACY_LABELS[value]}
                wide={index === POLITICAL_SELF_EFFICACY_VALUES.length - 1}
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className="block font-body text-sm font-semibold text-warmgrau mb-1">
          Hast du schon mal einen Brief an Politiker:innen geschrieben?{" "}
          <span className="font-normal text-warmgrau/60">(optional)</span>
        </legend>
        <p className="font-body text-xs text-warmgrau/60 mb-3">
          Hilft mir zu sehen, ob Brief-nach-Berlin Menschen zum ersten Mal zum Schreiben bringt.
        </p>
        <div
          role="radiogroup"
          aria-label="Bisherige Briefe an Politiker:innen"
          className="grid grid-cols-2 gap-2"
        >
          {LETTER_HISTORY_VALUES.map((value, index) => (
            <SurveyChoice
              key={value}
              checked={letterHistory === value}
              onSelect={() => selectLetterHistory(value)}
              label={LETTER_HISTORY_LABELS[value]}
              wide={index === LETTER_HISTORY_VALUES.length - 1}
            />
          ))}
        </div>
      </fieldset>

      {needsPriorContactQuestion(letterHistory) ? (
        <fieldset className="animate-feedback-in">
          <legend className="block font-body text-sm font-semibold text-warmgrau mb-3">
            Hattest du davor schon mal anders Kontakt zu Politiker:innen, z. B.
            per Mail oder Anruf?{" "}
            <span className="font-normal text-warmgrau/60">(optional)</span>
          </legend>
          <div
            role="radiogroup"
            aria-label="Früherer anderer Kontakt zu Politiker:innen"
            className="grid grid-cols-2 gap-2"
          >
            <SurveyChoice
              checked={priorOtherContact === true}
              onSelect={() => setPriorOtherContact(true)}
              label="Ja"
            />
            <SurveyChoice
              checked={priorOtherContact === false}
              onSelect={() => setPriorOtherContact(false)}
              label="Nein"
            />
          </div>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className="block font-body text-sm font-semibold text-warmgrau mb-3">
          Wie oft kennst du das: Du liest, siehst oder hörst etwas Politisches,
          das dich beschäftigt, aber weißt nicht, was du konkret tun kannst?{" "}
          <span className="font-normal text-warmgrau/60">(optional)</span>
        </legend>
        <div
          role="radiogroup"
          aria-label="Häufigkeit politischer Ohnmacht"
          className="grid grid-cols-2 gap-2"
        >
          {POLITICAL_POWERLESSNESS_FREQUENCY_VALUES.map((value) => (
            <SurveyChoice
              key={value}
              checked={politicalPowerlessnessFrequency === value}
              onSelect={() => setPoliticalPowerlessnessFrequency(value)}
              label={POLITICAL_POWERLESSNESS_FREQUENCY_LABELS[value]}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="block font-body text-sm font-semibold text-warmgrau mb-1">
          Wie alt bist du?{" "}
          <span className="font-normal text-warmgrau/60">(optional)</span>
        </legend>
        <p className="font-body text-xs text-warmgrau/60 mb-3">
          Hilft mir zu verstehen, wer Brief nach Berlin nutzt und wen ich noch nicht erreiche.
        </p>
        <div
          role="radiogroup"
          aria-label="Altersgruppe"
          className="grid grid-cols-2 gap-2"
        >
          {AGE_GROUP_VALUES.map((value) => (
            <SurveyChoice
              key={value}
              checked={ageGroup === value}
              onSelect={() => setAgeGroup(value)}
              label={AGE_GROUP_LABELS[value]}
            />
          ))}
        </div>
      </fieldset>

      {/* Optionale Felder hinter „Mehr sagen" einklappbar */}
      <div>
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-waldgruen hover:text-waldgruen-dark cursor-pointer"
        >
          Mehr sagen
          <span
            aria-hidden="true"
            className={`text-[10px] transition-transform duration-300 ${moreOpen ? "rotate-180" : ""}`}
          >
            ▾
          </span>
        </button>

        <div
          className={`grid transition-all duration-300 ease-out ${
            moreOpen ? "grid-rows-[1fr] opacity-100 mt-4" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="space-y-6 pt-1">
              {/* Kommentar */}
              <div>
                <label
                  htmlFor="body"
                  className="block font-body text-sm font-semibold text-warmgrau mb-2"
                >
                  Was hat dir gefallen, was nicht?{" "}
                  <span className="font-normal text-warmgrau/60">(optional)</span>
                </label>
                <textarea
                  id="body"
                  value={body}
                  onChange={(e) => setBody(e.target.value.slice(0, COMMENT_MAX))}
                  maxLength={COMMENT_MAX}
                  rows={4}
                  placeholder="z.B. ‚Hat super geklappt, nur der Ton war etwas zu höflich für mein Anliegen.'"
                  className="bg-creme border border-warmgrau/25 rounded-lg px-4 py-3 text-base font-body text-warmgrau w-full focus:outline-none focus:ring-2 focus:ring-waldgruen focus:border-waldgruen resize-y"
                />
                <p className="text-xs text-warmgrau/60 mt-1 text-right">
                  {body.length} / {COMMENT_MAX}
                </p>
              </div>

              {/* Name */}
              <div>
                <label
                  htmlFor="displayName"
                  className="block font-body text-sm font-semibold text-warmgrau mb-2"
                >
                  Dein Name oder Pseudonym{" "}
                  <span className="font-normal text-warmgrau/60">(optional)</span>
                </label>
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.slice(0, NAME_MAX))}
                  maxLength={NAME_MAX}
                  placeholder="z.B. Anna aus Bremen"
                  className="bg-creme border border-warmgrau/25 rounded-lg px-4 py-3 text-base font-body text-warmgrau w-full focus:outline-none focus:ring-2 focus:ring-waldgruen focus:border-waldgruen"
                />
                <p className="text-xs text-warmgrau/60 mt-1">
                  Wird nur mit deiner Zustimmung gezeigt. Leer lassen = anonym.
                </p>
              </div>

              {/* Public-Display Consent */}
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-warmgrau/40 text-waldgruen focus:ring-waldgruen accent-waldgruen cursor-pointer"
                />
                <span className="font-body text-sm text-warmgrau leading-relaxed">
                  Meine Bewertung darf später anonymisiert auf brief-nach-berlin.de
                  gezeigt werden, auch der Initiative hinter einer Kampagne. Deine E-Mail-Adresse wird niemals öffentlich gezeigt.
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

        </>
      ) : null}

      {showRecoveryOffer ? (
        <div
          className="rounded-xl border border-waldgruen/25 bg-waldgruen/5 px-4 py-4 animate-feedback-in"
          role="group"
          aria-label="Brief verbessern als Alternative"
        >
          <p className="font-body text-sm font-semibold text-waldgruen-dark mb-1 leading-snug">
            Erst den Brief verbessern? Dauert ~1 Minute.
          </p>
          <p className="font-body text-sm text-warmgrau leading-relaxed mb-3">
            Aus deinem Feedback entsteht ein Prompt, der die Schwächen direkt fixt. Du kannst danach neu bewerten.
          </p>
          <a
            href={improveHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              trackReviewImprovementClick({ token, rating, mailSeq })
            }
            className="inline-flex items-center justify-center gap-2 w-full bg-creme border border-waldgruen text-waldgruen font-semibold text-sm px-4 py-2.5 rounded-lg hover:bg-waldgruen hover:text-creme transition-colors cursor-pointer min-h-[40px]"
          >
            <span>Brief jetzt verbessern</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 3h6v6" />
              <path d="M10 14 21 3" />
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
            <span className="sr-only">(öffnet in neuem Tab)</span>
          </a>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-airmail-rot/30 bg-airmail-rot/5 px-4 py-3 text-sm text-airmail-rot"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="space-y-3">
        <button
          type="submit"
          disabled={pending}
          className={[
            "bg-waldgruen text-creme font-semibold text-base px-8 py-4 rounded-xl",
            "transition-all min-h-[44px] w-full",
            "inline-flex items-center justify-center gap-2",
            pending
              ? "opacity-60 cursor-not-allowed"
              : "hover:bg-waldgruen-dark hover:shadow-md cursor-pointer",
          ].join(" ")}
        >
          {pending ? (
            "Wird gesendet…"
          ) : (
            <>
              <span>{rating}/5</span>
              <span aria-hidden="true" className="text-[#D4A017]">★</span>
              <span>Bewertung absenden</span>
            </>
          )}
        </button>
        {!youth ? (
          <p className="font-body text-xs text-warmgrau/60 text-center leading-relaxed">
            Thomas könnte dich bei Rückfragen zu deiner Bewertung per E-Mail kontaktieren.
          </p>
        ) : null}
      </div>

      <PrivacyDisclosure youth={youth} />
    </form>
  );
}

function buildImproveHref(
  feedbackTags: FeedbackTagSlug[],
  body: string
): string {
  const usableTags = feedbackTags.filter((tag) =>
    ALLOWED_HINT_TAGS.has(tag)
  );
  const notiz = body.trim().slice(0, NOTIZ_MAX);
  const params = new URLSearchParams();
  if (usableTags.length > 0) {
    params.set("gruende", usableTags.join(","));
  }
  if (notiz) {
    params.set("notiz", notiz);
  }
  const query = params.toString();
  return query ? `/brief-verbessern?${query}` : "/brief-verbessern";
}

export function ThankYouCard({
  onSkip,
  youth = false,
  rating,
  feedbackTags,
  body,
  token,
  mailSeq,
}: {
  onSkip: () => void;
  youth?: boolean;
  rating: number;
  feedbackTags: FeedbackTagSlug[];
  body: string;
  token: string;
  mailSeq?: 1 | 2;
}) {
  // Pausable auto-redirect. Hovering or focusing either button stops the
  // countdown so users have time to read and decide; the bar visibly pauses
  // with them, then resumes from the same spot when they move away.
  const [paused, setPaused] = useState(false);
  const elapsedRef = useRef(0);
  // Set inside the effect to keep the render phase pure; the effect always
  // overwrites this on its first non-paused run anyway.
  const runStartRef = useRef<number>(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // After submit the form unmounts in place; on mobile the viewport stays
  // wherever the user was on the (taller) form, often hiding the "Danke!"
  // headline. Scroll back to the top so the thank-you state is actually seen.
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const showRecoveryCard = !youth && rating <= 3;
  const autoRedirect = !youth && rating <= 3;

  useEffect(() => {
    if (!autoRedirect) return;
    if (paused) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      elapsedRef.current += Date.now() - runStartRef.current;
      return;
    }
    runStartRef.current = Date.now();
    const remaining = Math.max(0, REDIRECT_MS - elapsedRef.current);
    timeoutRef.current = setTimeout(onSkip, remaining);
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [autoRedirect, paused, onSkip]);

  const improveHref = buildImproveHref(feedbackTags, body);
  const hasMappableFeedback =
    feedbackTags.some((tag) => ALLOWED_HINT_TAGS.has(tag)) || body.trim() !== "";

  return (
    <div className="relative bg-white border border-waldgruen/20 rounded-2xl px-6 py-14 sm:px-10 sm:py-16 text-center shadow-sm overflow-hidden animate-thank-you-in">
      <Sparkles />
      <div className="relative z-10">
        <p className="font-handwriting text-7xl sm:text-8xl text-waldgruen mb-4 leading-none animate-danke-pop">
          Danke!
        </p>
        <p className="font-body text-warmgrau mb-2 text-lg">
          Deine Bewertung ist gespeichert.
        </p>
        <p className="font-body text-sm text-warmgrau/70 max-w-sm mx-auto mb-6 leading-relaxed">
          {youth
            ? "Das hilft mir wirklich. Viel Erfolg mit deinem Brief ✌️"
            : "Das hilft mir wirklich. Briefe wirken am stärksten, wenn mehrere Stimmen zum selben Thema zusammenkommen. In ein paar Monaten frage ich dich vielleicht noch einmal, was aus deinem Brief geworden ist. Danach ist Schluss, versprochen ✌️"}
        </p>
        {showRecoveryCard ? (
          <div
            className="rounded-lg border border-waldgruen/25 bg-waldgruen/5 px-4 py-4 text-left max-w-sm mx-auto mb-8 animate-feedback-in"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <p className="font-body text-sm font-semibold text-waldgruen-dark leading-snug mb-1">
              {hasMappableFeedback
                ? "Dein Feedback ist da und steckt schon im Verbesserungs-Prompt."
                : "Du kannst deinen Brief mit dem Verbesserungs-Prompt verbessern."}
            </p>
            <p className="font-body text-sm text-warmgrau leading-relaxed mb-3">
              Damit machst du in 2 Minuten aus dem Entwurf den Brief, den du
              wirklich abschicken willst.
            </p>
            <Link
              href={improveHref}
              onClick={() =>
                trackReviewImprovementClick({ token, rating, mailSeq })
              }
              className="inline-flex items-center justify-center bg-waldgruen text-creme font-semibold px-4 py-2.5 rounded-lg hover:bg-waldgruen-dark transition-colors cursor-pointer text-sm w-full"
            >
              Brief jetzt verbessern →
            </Link>
            <p className="font-body text-xs text-warmgrau/70 mt-3 text-center">
              Lieber neu anfangen?{" "}
              <Link
                href="/app"
                className="text-warmgrau hover:text-waldgruen-dark underline underline-offset-2 decoration-warmgrau/40 hover:decoration-waldgruen transition-colors"
              >
                Neuen Brief schreiben
              </Link>
            </p>
          </div>
        ) : youth ? null : (
          <DonationCard
            titleId="feedback-support-title"
            title={SUPPORT_CONTENT.feedbackDonation.headline}
            body={SUPPORT_CONTENT.feedbackDonation.text}
            className="mx-auto max-w-md text-left animate-feedback-in"
          />
        )}
        {autoRedirect && (
          <p className="font-body text-xs text-warmgrau/50 mt-6">
            {paused
              ? "Pausiert. Nimm dir Zeit."
              : "Du wirst gleich automatisch weitergeleitet."}
          </p>
        )}
      </div>
      {/* Redirect progress: keyframe scaleX 0 → 1 over REDIRECT_MS. Pausing
          freezes the CSS animation at its current frame and resumes from
          there, mirroring the JS timer. */}
      {autoRedirect && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-1 bg-waldgruen/10"
        >
          <div
            className="h-full bg-waldgruen origin-left animate-progress"
            style={{ animationPlayState: paused ? "paused" : "running" }}
          />
        </div>
      )}
    </div>
  );
}

function Sparkles() {
  // Six absolutely-positioned stars at hand-picked offsets, each with its own
  // animation delay so the twinkle feels organic instead of metronomic.
  const positions: Array<{
    top: string;
    left?: string;
    right?: string;
    delay: string;
    size: string;
  }> = [
    { top: "10%", left: "10%", delay: "0s", size: "text-3xl" },
    { top: "18%", right: "12%", delay: "0.35s", size: "text-2xl" },
    { top: "55%", left: "6%", delay: "0.7s", size: "text-xl" },
    { top: "62%", right: "9%", delay: "0.2s", size: "text-3xl" },
    { top: "28%", left: "48%", delay: "1.0s", size: "text-sm" },
    { top: "78%", left: "42%", delay: "1.2s", size: "text-base" },
  ];
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
      {positions.map((p, i) => (
        <span
          key={i}
          className={`absolute text-[#D4A017] ${p.size} animate-twinkle`}
          style={{
            top: p.top,
            left: p.left,
            right: p.right,
            animationDelay: p.delay,
          }}
        >
          ★
        </span>
      ))}
    </div>
  );
}
