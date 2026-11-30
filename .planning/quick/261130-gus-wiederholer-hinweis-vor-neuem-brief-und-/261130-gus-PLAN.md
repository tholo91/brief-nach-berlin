---
phase: quick-261130-gus
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - web/src/lib/repeatLetterHint.ts
  - web/src/components/wizard/RepeatLetterHintDialog.tsx
  - web/src/components/wizard/WizardShell.tsx
  - web/src/components/wizard/Step3Success.tsx
  - web/src/__tests__/repeatLetterHint.test.ts
  - web/src/lib/email/buildEmailHtml.ts
  - web/src/__tests__/emailVariantCta.test.ts
  - web/src/__tests__/__snapshots__/letterEmailAdultSnapshot.test.ts.snap
  - web/src/app/(site)/brief-verbessern/page.tsx
  - web/src/lib/improve/feedbackHints.ts
  - web/src/__tests__/briefVerbessernPage.test.ts
autonomous: true
requirements: [QUICK-261130-gus]

estimate:
  tokens: 90000
  raw_tokens: 90000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "After a normal adult wizard letter succeeds (no campaign, not youth, not PDF class link), localStorage holds exactly one marker whose value is only a millisecond timestamp; youth, campaign (incl. schreib-merz) and PDF letters write nothing (per D-01)"
    - "A German-locale visitor in the normal flow whose marker is younger than 48 hours sees the repeat-letter dialog when clicking 'Weiter' on the PLZ/E-Mail step, before the wizard advances; 'Brief anpassen' opens /brief/anpassen, 'Neuen Brief schreiben' continues to Ton & Länge with the entered PLZ and e-mail (per D-01)"
    - "ESC, the close button and a backdrop click close the dialog and keep the visitor on the PLZ/E-Mail step; initial focus sits on the primary action and the background is inert while open (per D-01)"
    - "The dialog appears at most once per browser tab; a throwing or missing localStorage/sessionStorage (Safari private mode, SSR) never shows the dialog and never blocks the wizard (per D-01)"
    - "Vercel Analytics receives repeat_hint_shown, repeat_hint_anpassen and repeat_hint_weiter as bare event names without any properties (per D-02)"
    - "The German letter e-mail shows 'Klingt nicht nach dir?' above a table-based outlined button '✏️ Brief anpassen' (#2D5016 border and text on white) pointing at the unchanged variantUrl; en/tr mails and the plain-text mail have no such CTA; the adult snapshot diff touches only that block (per D-03)"
    - "/brief-verbessern shows a hint box near the top linking to /brief/anpassen with the external-AI prompt below as the alternative; the prompt asks for about 200 to 280 words, keeps Anrede and Grußformel, invents nothing and returns only the letter; the two contradicting feedback hints are reworded; the closing box says 'So sehe ich' (per D-04)"
  artifacts:
    - path: web/src/lib/repeatLetterHint.ts
      provides: "Pure marker module: setMarker, shouldShowHint, hintAlreadyAsked, markHintAsked, browserStorage, REPEAT_HINT_WINDOW_MS"
    - path: web/src/components/wizard/RepeatLetterHintDialog.tsx
      provides: "Native <dialog> repeat hint following the CampaignReportDialog showModal pattern"
    - path: web/src/__tests__/repeatLetterHint.test.ts
      provides: "Unit tests for marker freshness, storage failures, timestamp-only payload, and dialog markup"
    - path: web/src/__tests__/briefVerbessernPage.test.ts
      provides: "Render test for the /brief-verbessern hint box, prompt rules, reworded hints and typo fix"
  key_links:
    - from: web/src/components/wizard/Step3Success.tsx
      to: web/src/lib/repeatLetterHint.ts
      via: "setMarker(browserStorage('local'), Date.now()) inside the letterText success branch of the generate-letter fetch"
      pattern: "setMarker"
    - from: web/src/components/wizard/WizardShell.tsx
      to: web/src/components/wizard/RepeatLetterHintDialog.tsx
      via: "handleStep2Complete gate stores the Step1Data, tracks repeat_hint_shown and mounts the dialog; continue runs the original contact-step continuation"
      pattern: "repeat_hint_shown"
    - from: web/src/lib/email/buildEmailHtml.ts
      to: web/src/app/(site)/brief/anpassen/page.tsx
      via: "variantUrl from buildVariantUrl (German only) as href of the outlined button"
      pattern: "Klingt nicht nach dir"
---

<objective>
Repeat writers who only want to polish the letter they just wrote get routed to the existing in-app rewrite at /brief/anpassen instead of generating a second letter, and both improvement paths (letter e-mail CTA, /brief-verbessern page) point there clearly.

Decision map (all LOCKED with Thomas, do not revisit):
- D-01 = decision 1: localStorage timestamp marker written on normal adult success in Step3Success, 48-hour window, dialog before the wizard advances, primary to /brief/anpassen, secondary "Neuen Brief schreiben", dismissible, at most once per tab, try/catch-safe storage, read only after mount, pure module in web/src/lib with Jest test, no Datenschutz text change.
- D-02 = decision 2: `track` from "@vercel/analytics" with events repeat_hint_shown, repeat_hint_anpassen, repeat_hint_weiter and no properties.
- D-03 = decision 3: letter e-mail CTA becomes "Klingt nicht nach dir?" plus an e-mail-safe outlined button "✏️ Brief anpassen", German only, snapshots updated and reviewed.
- D-04 = decision 4: /brief-verbessern hint box to /brief/anpassen, prompt rule fixes, feedbackHints contradictions removed, typo fixed, FeedbackForm.tsx link unchanged.

Claude's discretion (documented choices):
- Gate placement: the dialog hooks into the PLZ/E-Mail step's "Weiter" (WizardShell handleStep2Complete). Reason: the German label "Weiter" belongs to that step (uiCatalog `contact.next`; the issue step says "Starten"), and landing handoffs start the wizard directly at step 2 (`entryStepForHandoff` in web/src/lib/wizard-handoff.ts), so this is the one "Weiter" every normal-flow visitor clicks after the Anliegen exists, and it still comes before any Mistral call.
- Locale: the dialog only appears for locale "de", because /brief/anpassen is German-only (same reason the e-mail CTA is German-only via `variantUrl`).
- Dialog copy lives in the component as German literals (like CampaignReportDialog), not in uiCatalog, because it is German-only.
- No shared modal component exists in web/src/components (Step1Form's e-mail suggestion overlay and CampaignReportDialog / ContributionMapDialog are feature-specific). The new dialog reuses the native `<dialog>` + `showModal()` pattern of web/src/components/campaigns/CampaignReportDialog.tsx and the visual classes of the Step1Form suggestion overlay instead of adding a library.

Copy rules for every user-facing string in this plan: German, du-form toward users, "ich" never "wir", no em dash or en dash as punctuation, brand spelled "Brief-nach-Berlin", no AI-sounding phrasing (no triads, no "einfach nur", no hype words).

Output: marker module + dialog wired into the wizard, new e-mail button, reworked /brief-verbessern page; three local commits, no push.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@web/AGENTS.md
@web/src/components/wizard/WizardShell.tsx
@web/src/components/campaigns/CampaignReportDialog.tsx
@web/src/lib/landing-draft.ts
@web/src/__tests__/wizardHandoff.test.ts
@web/src/__tests__/emailVariantCta.test.ts
@web/src/app/(site)/brief-verbessern/page.tsx
@web/src/lib/improve/feedbackHints.ts
@web/src/__tests__/rueckmeldungPage.test.ts

Facts verified during planning (HEAD f879d7d):
- WizardShell renders Step1Form at step 2 with `onNext={handleStep2Complete}`; handleStep2Complete merges data, calls ensureRoutingPrefetch, clears plzError and navigates to "2b".
- Step3Success imports `track` from "@vercel/analytics" already (line 42). The letter success branch is the `.then((data) => { if (data.letterText) { setLetterText; setLetterReady(true); youth track ... } })` inside the generate-letter useEffect (around lines 784-797). That effect intentionally omits wizardData from its deps (eslint-disable comment around line 847); keep the deps array untouched.
- `isYouthWizard` lives in web/src/components/wizard/youthMode.ts; campaign letters carry `wizardData.campaign` (schreib-merz is a campaign slug).
- buildEmailHtml.ts line 688: `variantUrl = locale === "de" ? buildVariantUrl(...) : null`; the CTA row is the `${variantUrl ? ... : ""}` block around lines 775-780. buildLetterEmailText (plain text, line 106) has no variant CTA today, so the plain-text mail needs no change.
- letterEmailAdultSnapshot.test.ts.snap contains the CTA row three times (lines ~74-77, ~357-360, ~634-637). No other snapshot contains it.
- elternYouthGermanSnapshot.test.ts renders WizardShell via renderToStaticMarkup, so the dialog must only mount while it is open (otherwise that snapshot changes).
- No existing test asserts FEEDBACK_HINT_BY_TAG strings. On the page, "So sehen" and "ich" are split across two JSX lines, so a plain grep for the typo returns 0; the render test is the real gate.
- Jest only picks up `src/__tests__/**/*.test.ts` (testEnvironment node). Component tests use `createElement` + `renderToStaticMarkup`, never .tsx test files.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Wiederholer-Hinweis end-to-end: marker on success, dialog at the contact-step "Weiter", analytics</name>
  <files>web/src/lib/repeatLetterHint.ts, web/src/__tests__/repeatLetterHint.test.ts, web/src/components/wizard/RepeatLetterHintDialog.tsx, web/src/components/wizard/WizardShell.tsx, web/src/components/wizard/Step3Success.tsx</files>
  <read_first>
    - web/src/lib/landing-draft.ts (try/catch storage style to mirror, per D-01)
    - web/src/__tests__/wizardHandoff.test.ts (Map-backed storage mock pattern)
    - web/src/components/campaigns/CampaignReportDialog.tsx (native dialog: showModal, backdrop-click bounds check, onClose)
    - web/src/components/wizard/Step1Form.tsx lines 248-340 (visual classes of the existing suggestion dialog to reuse)
    - web/src/components/wizard/WizardShell.tsx lines 140-190, 330-345, 700-730
    - web/src/components/wizard/Step3Success.tsx lines 380-395 and 780-800
    - web/src/__tests__/elternYouthGermanSnapshot.test.ts lines 10-19 (next/link mock)
  </read_first>
  <behavior>
    - setMarker(storage, now) writes exactly one key whose value matches /^\d+$/ and equals String(now); nothing else is stored (per D-01).
    - shouldShowHint returns true for a marker 1 hour old and 47h59m old; false at exactly 48h, older, missing, non-numeric, or in the future (now earlier than marker).
    - shouldShowHint returns false and setMarker does not throw when storage is null or getItem/setItem throw.
    - hintAlreadyAsked is false on a fresh session store and true after markHintAsked; both survive a throwing or null store (asked = false, mark = no-op).
    - browserStorage("local") and browserStorage("session") return null when the global is undefined or its getter throws.
    - Dialog markup (renderToStaticMarkup with next/link mocked as in elternYouthGermanSnapshot.test.ts lines 15-19) contains href="/brief/anpassen", the title, "Neuen Brief schreiben", a close control labelled "Schließen", aria-labelledby pointing at the title id, and no em dash or en dash and no standalone "wir".
  </behavior>
  <action>
Write the failing test file first, then implement. Before writing the dialog markup, invoke the frontend-design skill (Skill tool, `frontend-design:frontend-design`) and stay inside the existing creme/waldgrün patterns named below; do not introduce new colors, fonts or a modal library.

1. web/src/lib/repeatLetterHint.ts (new, no React imports, per D-01). Export `REPEAT_HINT_WINDOW_MS` (48 hours in ms), a `StorageLike` type (Pick of Storage getItem/setItem), and:
   - `browserStorage(kind: "local" | "session"): StorageLike | null`, returning `window.localStorage` / `window.sessionStorage` inside try/catch, null when `typeof window === "undefined"` or access throws.
   - `setMarker(storage, now)`: writes `String(now)` under localStorage key `bnb-last-letter-at`; swallow all errors; never write letter text, e-mail, PLZ or anything else.
   - `shouldShowHint(storage, now)`: parse the marker with Number; true only when finite and `0 <= now - marker < REPEAT_HINT_WINDOW_MS`; any error or null storage gives false.
   - `hintAlreadyAsked(session)` / `markHintAsked(session)`: sessionStorage key `bnb-repeat-hint-asked` with value "1"; errors give false / no-op.
   Add a short German header comment in the style of landing-draft.ts explaining: only a timestamp, try/catch because Safari private mode throws.

2. web/src/__tests__/repeatLetterHint.test.ts (new): cover every bullet in `<behavior>` with a Map-backed mock plus a mock whose methods throw. For the browserStorage null case, temporarily define a global `window` whose localStorage getter throws via Object.defineProperty and restore it afterwards. For the dialog markup case, mock next/link exactly like elternYouthGermanSnapshot.test.ts lines 15-19 and render `RepeatLetterHintDialog` with jest.fn() callbacks via createElement + renderToStaticMarkup.

3. web/src/components/wizard/RepeatLetterHintDialog.tsx (new, "use client"). Props: `onAdapt`, `onContinue`, `onDismiss` (all `() => void`). The parent mounts it only while it should be open. Implementation follows CampaignReportDialog: a `<dialog>` ref; a mount effect calls `showModal()` only when `!dialog.open` (StrictMode runs effects twice, a second showModal on an open dialog would throw) and then focuses the primary link via a ref; the effect cleanup must NOT call close (that would fire onClose and dismiss under StrictMode). `onClose={onDismiss}` covers ESC (native cancel), the close button and the backdrop. Backdrop click: reuse the getBoundingClientRect bounds check from CampaignReportDialog and call `dialogRef.current?.close()`. Use `useId` for title and description ids, `aria-labelledby` and `aria-describedby` on the dialog.
   Content (German literals, per D-01 copy): eyebrow-free; h2 "Hast du gerade schon einen Brief geschrieben?"; paragraph "Wenn du ihn nur verbessern willst, geht das hier schneller. Du fügst einfach den Entwurf aus deiner Mail ein." Primary: next/link `Link` to "/brief/anpassen" labelled "Brief anpassen" with `onClick={onAdapt}`. Secondary: `<button type="button" onClick={onContinue}>` labelled "Neuen Brief schreiben". Close: icon button "×" with `aria-label="Schließen"` that calls `dialogRef.current?.close()`.
   Styling: dialog classes like CampaignReportDialog (`fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-waldgruen/20 bg-creme p-5 md:p-6 text-waldgruen-dark shadow-xl backdrop:bg-waldgruen-dark/45 backdrop:backdrop-blur-sm`); title `font-typewriter text-2xl font-bold leading-tight text-waldgruen-dark pr-10`; body `font-body text-sm leading-relaxed text-warmgrau/75`; actions in a `grid gap-2` stack, both `min-h-11 w-full`, primary `bg-waldgruen text-creme hover:bg-waldgruen-dark rounded-lg font-semibold`, secondary `text-waldgruen hover:bg-waldgruen/8 rounded-lg font-semibold`, close button copied from the Step1Form suggestion overlay. Every focusable element gets a visible focus style (`focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-waldgruen`). No entrance animation.

4. web/src/components/wizard/WizardShell.tsx (per D-01, D-02): import `track` from "@vercel/analytics", the four helpers from "@/lib/repeatLetterHint" and the dialog. Rename the current handleStep2Complete body into a `continueFromContact` useCallback with the same deps and behavior. Add state `repeatHintData` (Step1Data or null). New `handleStep2Complete(data)`: when `locale === "de"`, `!wizardData.campaign`, `!isYouthWizard(wizardData)`, `!hintAlreadyAsked(browserStorage("session"))` and `shouldShowHint(browserStorage("local"), Date.now())`, then call `markHintAsked(browserStorage("session"))`, `track("repeat_hint_shown")`, store `data` in repeatHintData and return; otherwise call `continueFromContact(data)`. Storage is read only inside this click handler, never during render (no hydration mismatch). Render `{repeatHintData && <RepeatLetterHintDialog ... />}` once, after the `wizard-step-stage` div: onAdapt tracks "repeat_hint_anpassen" (navigation happens through the Link); onContinue tracks "repeat_hint_weiter", clears repeatHintData and calls `continueFromContact` with the stored data; onDismiss only clears repeatHintData (no event, visitor stays on step 2; the next "Weiter" proceeds because the tab is marked as asked). All three track calls pass the event name only, no second argument. Do not touch Step1Form.tsx.

5. web/src/components/wizard/Step3Success.tsx (per D-01): import `setMarker` and `browserStorage`. In the generate-letter success branch, right after `setLetterReady(true)`, call `setMarker(browserStorage("local"), Date.now())` only when `!isYouthWizard(wizardData) && !wizardData.campaign && !pdfDelivery`. Leave the effect's deps array and its eslint-disable comment exactly as they are. Do not change any Datenschutz text (Thomas's decision).

Commit locally: `feat(wizard): Hinweis auf Brief anpassen für Wiederholer:innen` with the attribution trailer from the session. Do not push.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/repeatLetterHint.test.ts src/__tests__/elternYouthGermanSnapshot.test.ts src/__tests__/successPageExperience.test.ts src/__tests__/wizardHandoff.test.ts src/__tests__/youthClient.test.ts && npx tsc --noEmit && npx eslint src/lib/repeatLetterHint.ts src/components/wizard/RepeatLetterHintDialog.tsx src/components/wizard/WizardShell.tsx src/components/wizard/Step3Success.tsx src/__tests__/repeatLetterHint.test.ts && grep -q 'repeat_hint_shown' src/components/wizard/WizardShell.tsx && grep -q 'repeat_hint_weiter' src/components/wizard/WizardShell.tsx && grep -q 'repeat_hint_anpassen' src/components/wizard/WizardShell.tsx && grep -q 'setMarker(browserStorage("local")' src/components/wizard/Step3Success.tsx</automated>
  </verify>
  <done>
    - repeatLetterHint.test.ts is green and was red before the module existed; elternYouthGermanSnapshot passes without `-u` (dialog not in closed-state markup).
    - The three event names appear in WizardShell.tsx and each `track(` call for them has exactly one argument (baseline at HEAD: 0 occurrences of `repeat_hint_` in src).
    - tsc and eslint clean for the touched files; Step1Form.tsx unchanged; one local commit, nothing pushed.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Letter e-mail: "Klingt nicht nach dir?" with outlined "✏️ Brief anpassen" button</name>
  <files>web/src/lib/email/buildEmailHtml.ts, web/src/__tests__/emailVariantCta.test.ts, web/src/__tests__/__snapshots__/letterEmailAdultSnapshot.test.ts.snap</files>
  <read_first>
    - web/src/lib/email/buildEmailHtml.ts lines 28-36 and 680-690 and 770-782
    - web/src/__tests__/emailVariantCta.test.ts lines 108-131
  </read_first>
  <behavior>
    - German mail HTML contains "Klingt nicht nach dir?", the label "&#9999;&#65039; Brief anpassen", a `role="presentation"` table cell with `border:2px solid #2D5016` and `bgcolor="#ffffff"`, and the anchor href "https://www.brief-nach-berlin.de/brief/anpassen#email=test%2Bvariant%40example.com" (per D-03).
    - German mail HTML no longer contains "Briefentwurf schnell anpassen" or "Nicht ganz dein Ton?".
    - en and tr mail HTML contain neither "Brief anpassen" nor "/brief/anpassen".
    - The existing hash assertions (originalToneLevel, no briefText=/letterText=) keep passing.
  </behavior>
  <action>
Update the test first (red), then the template (green), then the snapshot.

1. web/src/__tests__/emailVariantCta.test.ts: in "links to the no-storage variant flow with email only in the hash", replace the three assertions on the old link copy with the `<behavior>` assertions for German. Add one `it.each(["en", "tr"])` case asserting the CTA is absent for those locales (per D-03, German only).

2. web/src/lib/email/buildEmailHtml.ts, inside the existing `${variantUrl ? ... : ""}` block only (per D-03): keep the outer `<tr><td colspan="7" class="bnb-pad" ...>` row and the "only for German" HTML comment. Replace the single paragraph (with its bnb-desk / bnb-mob spans) by: a centered paragraph "Klingt nicht nach dir?" in the same Georgia 14px #4A4A4A style with `margin:0 0 8px`; then a bulletproof button: `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-collapse:separate;">` with one `<td align="center" bgcolor="#ffffff">` styled `border:2px solid #2D5016;border-radius:6px;background-color:#ffffff;mso-padding-alt:8px 18px;`, containing `<a href="${variantUrl}" target="_blank" rel="noopener noreferrer">` styled `display:inline-block;padding:8px 18px;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;line-height:1.4;color:#2D5016;text-decoration:none;border-radius:6px;` with the text `&#9999;&#65039; Brief anpassen` (HTML entities so the emoji survives any encoding). The explicit white bgcolor plus inline color keeps contrast in Outlook and in clients that force dark mode. Do not quote the old link copy in any HTML or code comment. Do not touch buildVariantUrl, buildLetterEmailText (it has no variant CTA, verified) or any other block.

3. Run `npx jest src/__tests__/letterEmailAdultSnapshot.test.ts -u`, then review the snapshot diff against the plan base commit f879d7d (`git diff -U0 f879d7d -- web/src/__tests__/__snapshots__/letterEmailAdultSnapshot.test.ts.snap`, capture it in a variable before counting): every changed line must belong to the three CTA rows (expected 3 hunks starting with `@@`). If anything else changed, revert the snapshot and fix the template instead.

Commit locally: `feat(email): Brief-anpassen-Button statt Textlink in der Brief-Mail`. Do not push.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/emailVariantCta.test.ts src/__tests__/letterEmailAdultSnapshot.test.ts src/__tests__/elternYouthGermanSnapshot.test.ts src/__tests__/letterEmailYouth.test.ts src/__tests__/buildEmailHtmlRecipients.test.ts src/__tests__/emailLocalization.test.ts && npx tsc --noEmit && SNAPDIFF=$(git diff -U0 f879d7d -- src/__tests__/__snapshots__/letterEmailAdultSnapshot.test.ts.snap) && test -n "$SNAPDIFF" && test "$(printf '%s\n' "$SNAPDIFF" | grep -c '^@@')" -le 3</automated>
  </verify>
  <done>
    - The German mail shows the outlined button with the lead line; en/tr mails unchanged; plain-text mail unchanged.
    - Snapshot diff limited to the three CTA rows; elternYouthGermanSnapshot unchanged; one local commit, nothing pushed.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: /brief-verbessern: in-app path first, prompt rules fixed, feedback hints consistent</name>
  <files>web/src/app/(site)/brief-verbessern/page.tsx, web/src/lib/improve/feedbackHints.ts, web/src/__tests__/briefVerbessernPage.test.ts</files>
  <read_first>
    - web/src/app/(site)/brief-verbessern/page.tsx (whole file)
    - web/src/lib/improve/feedbackHints.ts (whole file)
    - web/src/__tests__/rueckmeldungPage.test.ts lines 1-20 (async page render pattern)
  </read_first>
  <behavior>
    - Rendering the page with empty searchParams returns markup containing href="/brief/anpassen", and that link appears before the first prompt line "Du hast große Erfahrung" (per D-04).
    - The prompt contains "200 bis 280 Wörter", a rule keeping "Anrede und Grußformel" unchanged, an "Erfinde nichts" rule naming Zahlen, Fakten, Ausschüsse and Positionen, and "Gib nur den fertigen Brief aus"; the old rule "Verändere die Länge des Briefes möglichst wenig" is gone.
    - Rendering with gruende "klingt_nicht_nach_mir,mdb_passt_nicht" contains "Sie-Form" and "Anrede" in the hint bullets, contains "So sehe ich", and contains neither "So sehen ich", "nicht förmlich" nor "ohne sie persönlich zu adressieren".
    - FEEDBACK_HINT_BY_TAG values and the hint-box text contain no em dash or en dash and no "wir".
  </behavior>
  <action>
Test first (red), then page and hints (green). Before writing the hint box markup, invoke the frontend-design skill (Skill tool, `frontend-design:frontend-design`) and reuse the page's existing box styles. The page only gains markup and a next/link Link; no app-router API changes, so no Next.js docs lookup is needed.

1. web/src/__tests__/briefVerbessernPage.test.ts (new): import the default export from "@/app/(site)/brief-verbessern/page", await it with `{ searchParams: Promise.resolve({...}) }` and render with renderToStaticMarkup (rueckmeldungPage.test.ts pattern). Mock next/link like elternYouthGermanSnapshot.test.ts lines 15-19. Also import FEEDBACK_HINT_BY_TAG directly for the value assertions. Cover every `<behavior>` bullet.

2. web/src/lib/improve/feedbackHints.ts (per D-04): reword only two values. `klingt_nicht_nach_mir`: "Streiche Sätze, die generisch klingen. Schreib so, wie ich klinge: persönlicher und alltagsnäher, aber weiter höflich in Sie-Form." `mdb_passt_nicht`: "Lass im Brieftext den direkten Bezug zur angeschriebenen Person weg und bleib beim Thema. Anrede und Grußformel bleiben, wie sie sind." Keys and all other values stay unchanged (slugs must match feedbackTags.ts).

3. web/src/app/(site)/brief-verbessern/page.tsx (per D-04):
   - PROMPT_HEADER rule list becomes, in this order: "Formaler Briefstil, durchgehend Sie-Form"; "Ziel sind etwa 200 bis 280 Wörter, also eine handgeschriebene Seite"; "Anrede und Grußformel mit Namen bleiben genau so, wie sie im Entwurf stehen"; "Erfinde nichts dazu: keine neuen Zahlen, Fakten, Ausschüsse oder Positionen, die weder im Entwurf noch in meinen Anmerkungen stehen"; "Kein KI-Jargon, keine Floskeln, keine leeren Phrasen"; "Wenn ich eine konkrete Änderung nenne, setze sie direkt um"; "Was ich nicht erwähne, behalte so wie es ist"; "Gib nur den fertigen Brief aus, ohne Erklärungen und ohne Varianten". The previous length rule is replaced by the word-count rule.
   - Insert a hint box directly after the handwriting intro paragraph and before the `hasFeedback` box: container `mb-10 rounded-lg border-2 border-waldgruen/40 bg-waldgruen/10 px-5 py-5`; eyebrow `font-typewriter text-xs font-bold uppercase tracking-widest text-waldgruen/70` "Am schnellsten"; text `font-body text-base leading-relaxed text-waldgruen-dark` "Du kannst deinen Brief direkt bei Brief-nach-Berlin anpassen. Du fügst den Entwurf aus deiner Mail ein, wählst einen Ton und bekommst eine umformulierte Fassung."; a `Link href="/brief/anpassen"` styled as primary button (`mt-4 inline-flex min-h-11 items-center rounded-lg bg-waldgruen px-5 font-body text-base font-semibold text-creme transition-colors hover:bg-waldgruen-dark` plus the focus-visible outline classes) labelled "Brief hier anpassen"; small line `mt-3 font-body text-sm text-warmgrau/75` "Du nutzt lieber Mistral, ChatGPT oder eine andere KI? Dann nimm den Prompt weiter unten."
   - Rename the h2 "So funktioniert es" to "Oder mit deiner eigenen KI" so the prompt reads as the alternative.
   - Fix the closing box sentence to "So sehe ich, ob der Verbesserungs-Prompt funktioniert hat."
   - Leave metadata, JSON-LD, FAQ items and web/src/app/(site)/feedback/FeedbackForm.tsx untouched (its low-rating card keeps linking to /brief-verbessern).

Commit locally: `fix(brief-verbessern): Anpassen-Weg zuerst, Prompt-Regeln und Hinweise ohne Widerspruch`. Do not push.
  </action>
  <verify>
    <automated>cd web && npx jest src/__tests__/briefVerbessernPage.test.ts src/__tests__/internalStatsPage.test.ts && npx tsc --noEmit && npx eslint "src/app/(site)/brief-verbessern/page.tsx" src/lib/improve/feedbackHints.ts src/__tests__/briefVerbessernPage.test.ts</automated>
  </verify>
  <done>
    - briefVerbessernPage.test.ts green (red before the page change); hint box links to /brief/anpassen above the prompt.
    - Prompt carries the four new rules; both hints reworded; typo fixed; FeedbackForm.tsx unchanged; one local commit, nothing pushed.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser storage -> wizard | localStorage/sessionStorage values are user-controlled and may throw (Safari private mode) |
| wizard -> Vercel Analytics | custom events leave the browser; must carry no content |
| URL query -> /brief-verbessern render | gruende/notiz are untrusted; already filtered by filterAllowedTags/sanitizeNotiz |
| e-mail HTML -> mail clients | variantUrl carries the recipient e-mail in the hash (existing behavior) |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261130gus-01 | Information disclosure | repeatLetterHint.setMarker / Step3Success | medium | mitigate | Marker stores only String(Date.now()) under one key; test asserts a single key with a digits-only value; no letter text, e-mail or PLZ |
| T-261130gus-02 | Information disclosure | WizardShell track calls | medium | mitigate | track("repeat_hint_*") with the event name only, no properties; existing AnalyticsWrapper beforeSend still strips URLs |
| T-261130gus-03 | Denial of service | storage access in the wizard | medium | mitigate | browserStorage/shouldShowHint/markHintAsked wrapped in try/catch; any failure returns false and the wizard continues via continueFromContact |
| T-261130gus-04 | Tampering | localStorage marker edited by the user | low | accept | Only toggles a hint; no server effect, no cost |
| T-261130gus-05 | Information disclosure | e-mail button href | low | accept | Same variantUrl as today (e-mail in the hash only, never sent to the server); unchanged by this plan |
| T-261130gus-06 | Tampering | /brief-verbessern query rendering | low | accept | Unchanged filterAllowedTags + sanitizeNotiz; React escapes output |
| T-261130gus-SC | Tampering | npm installs | low | accept | No packages installed in this plan |
</threat_model>

<verification>
From the checkout root, after all three tasks:
- `cd web && npx jest src/__tests__/repeatLetterHint.test.ts src/__tests__/emailVariantCta.test.ts src/__tests__/letterEmailAdultSnapshot.test.ts src/__tests__/elternYouthGermanSnapshot.test.ts src/__tests__/briefVerbessernPage.test.ts src/__tests__/successPageExperience.test.ts src/__tests__/wizardHandoff.test.ts src/__tests__/youthClient.test.ts src/__tests__/letterEmailYouth.test.ts src/__tests__/emailLocalization.test.ts src/__tests__/internalStatsPage.test.ts` (all suites mock or never reach Mistral; never call real generateLetter)
- `cd web && npm run lint && npx tsc --noEmit`
- `git log --oneline origin/main..HEAD` shows exactly three new commits; `git status` clean; nothing pushed.
- Manual smoke (optional, report as not run if skipped): with `npm run dev`, in DevTools run `localStorage.setItem("bnb-last-letter-at", String(Date.now()))`, open /app, enter an Anliegen, PLZ and e-mail, click "Weiter": dialog appears; ESC keeps step 2; "Weiter" again proceeds without dialog in the same tab.
</verification>

<success_criteria>
- Normal-flow repeat writers within 48 hours are offered /brief/anpassen once per tab before the wizard advances; youth, campaign and English/Turkish flows are unaffected (D-01).
- Three content-free analytics events exist (D-02).
- German letter mail shows the outlined "✏️ Brief anpassen" button under "Klingt nicht nach dir?" (D-03).
- /brief-verbessern leads with the in-app path, and its prompt and hints no longer contradict each other (D-04).
- All targeted Jest suites, lint and tsc green; three local commits; nothing pushed; nothing private committed.
</success_criteria>

<output>
Create `.planning/quick/261130-gus-wiederholer-hinweis-vor-neuem-brief-und-/261130-gus-SUMMARY.md` when done
</output>
