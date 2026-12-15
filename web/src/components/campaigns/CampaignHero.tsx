import { BUNDESLAND_NAMES, type Campaign } from "@/lib/campaigns/schema";
import { CampaignBackground } from "./CampaignBackground";
import { CampaignIssueStarter } from "./CampaignIssueStarter";
import { PUBLIC_LETTER_COUNT_MIN } from "@/lib/campaigns/display";
import { CampaignLogo } from "./CampaignLogo";
import { getLandesregierungRecipient } from "@/lib/lookup/landesregierungRecipient";
import { getCampaignFixedRecipient } from "@/lib/lookup/campaignFixedRecipient";
import { CampaignFixedRecipientBadge } from "./CampaignFixedRecipientBadge";
import { CampaignReportDialog } from "./CampaignReportDialog";

type PublicCampaign = Pick<
  Campaign,
  | "slug"
  | "title"
  | "issueText"
  | "issueTextAlternatives"
  | "issueTextAlternativesBase"
  | "personalHooks"
  | "description"
  | "creatorName"
  | "externalUrl"
  | "logoPath"
  | "letterCount"
  | "targetLevel"
  | "targetState"
  | "landRecipient"
  | "targetRecipient"
  | "targetPoliticianIds"
>;

const COMMON_FAQ_ITEMS = [
  {
    question: "Was ist anders als bei einer Online-Petition?",
    answer:
      "Online-Petitionen sammeln viele Stimmen an einem Ort. Ein persönlicher Brief bringt das eigene Anliegen als einzelnes Schreiben an eine politische Adresse.",
  },
  {
    question: "Muss ich den Kampagnentext übernehmen?",
    answer:
      "Nein. Die Vorlage ist ein Startpunkt. Änder alles, was nicht zu dir passt, bevor daraus dein Brief wird.",
  },
];

const TRUST_ITEMS = [
  "Kostenlos",
  "Ohne Account",
  "Vorbefüllt",
];

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      viewBox="0 0 16 16"
    >
      <path
        d="M3 8l3.2 3.2L13 4.8"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-waldgruen transition-transform duration-200"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.3"
      />
    </svg>
  );
}

function formatHostname(url: string | null): string | null {
  if (!url) return null;

  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function CampaignHero({ campaign, preview = false }: { campaign: PublicCampaign; preview?: boolean }) {
  const attribution = campaign.creatorName?.trim();
  const formattedLetterCount = new Intl.NumberFormat("de-DE").format(
    campaign.letterCount
  );
  const sourceName = attribution || "Kampagnenersteller:in";
  const sourceHostname = formatHostname(campaign.externalUrl);
  const isLandCampaign = campaign.targetLevel === "Land";
  const isFixedCampaign = campaign.targetLevel === "Fixed";
  const hasTargetMdbs = campaign.targetPoliticianIds.length > 0;
  const targetStateName = campaign.targetState
    ? BUNDESLAND_NAMES[campaign.targetState] ?? null
    : null;
  const governmentRecipient = campaign.targetState
    ? getLandesregierungRecipient(campaign.targetState)
    : null;
  const fixedRecipient = getCampaignFixedRecipient(campaign);
  const landScope = targetStateName ? `in ${targetStateName}` : "deines Bundeslands";
  const landRecipient = campaign.landRecipient === "bildung"
    ? `das Bildungsressort ${landScope}`
    : campaign.landRecipient === "inneres"
      ? `das Innenressort ${landScope}`
      : campaign.landRecipient === "head"
        ? `die Regierungsspitze ${landScope}`
        : null;
  const heroRecipient = isFixedCampaign && fixedRecipient
    ? fixedRecipient.label
    : !isLandCampaign
    ? hasTargetMdbs
      ? "ein ausgewähltes Mitglied des Bundestags"
      : "dein Mitglied des Bundestags"
    : landRecipient ?? (governmentRecipient
      ? `${governmentRecipient.article} ${governmentRecipient.label}`
      : "die Landesregierung deines Bundeslands");
  const faqItems = [
    {
      question: "Warum eine Briefkampagne?",
      answer: isFixedCampaign && fixedRecipient
        ? `Jede Person formuliert und versendet ihren eigenen Brief. Der Empfänger ${fixedRecipient.label} ist für diese Kampagne festgelegt.`
        : landRecipient
        ? `Jede Person schreibt ihren eigenen Brief an ${landRecipient}.`
        : isLandCampaign
        ? "Ein persönlicher Brief bekommt eine klare amtliche Empfängeradresse bei der Landesregierung oder dem Senat. Jede Person formuliert und versendet ihren eigenen Brief."
        : "Ein persönlicher Brief geht mit Adresse und Wahlkreisbezug an ein konkretes Mitglied des Bundestags. Jede Person formuliert und versendet ihren eigenen Brief.",
    },
    ...COMMON_FAQ_ITEMS,
  ];
  const mobileHeaderClass =
    "mt-3 inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-waldgruen/20 bg-waldgruen/10 px-2 py-1 font-body text-[11px] font-semibold leading-tight text-waldgruen-dark sm:hidden";
  const mobileHeaderContent = (
    <>
      {!isFixedCampaign && <span className="max-w-36 shrink-0 truncate">
        {targetStateName
          ? `Landeskampagne · ${targetStateName}`
          : "Landeskampagne"}
      </span>}
      {!isFixedCampaign && <span aria-hidden="true" className="h-4 border-l border-waldgruen/20" />}
      <span className="min-w-0 truncate" title={sourceName}>
        {preview ? "Vorschlag für" : "von"} {sourceName}
      </span>
      <CampaignLogo
        logoPath={campaign.logoPath}
        name={sourceName}
        size="xs"
      />
    </>
  );

  return (
    <CampaignBackground>
      <div className="relative z-10 mx-auto grid max-sm:grid-cols-1 max-w-6xl gap-8 px-5 py-8 sm:px-6 sm:py-10 lg:grid-cols-[0.92fr_1.08fr] lg:grid-rows-[auto_auto] lg:gap-x-12 lg:gap-y-6 lg:py-14">
        <div className="flex flex-col justify-center lg:col-start-1 lg:row-start-1">
          <p className="font-typewriter text-xs font-bold uppercase tracking-widest text-waldgruen/65 sm:text-sm">
            {preview ? "Pausierter Kampagnenentwurf" : "Öffentliche Briefkampagne"}
          </p>
          <h1 className="mt-3 max-w-xl text-balance font-body text-4xl font-bold leading-tight tracking-tight text-waldgruen-dark sm:text-5xl">
            {campaign.title}
          </h1>
          {(isLandCampaign || isFixedCampaign) && (
            <>
              {isFixedCampaign && <CampaignFixedRecipientBadge recipient={fixedRecipient} />}
              {campaign.description ? (
                <a
                  href="#campaign-description"
                  aria-label={`${isFixedCampaign ? "Kampagne mit festem Empfänger" : `Landeskampagne${targetStateName ? ` in ${targetStateName}` : ""}`} von ${sourceName}; zur Beschreibung`}
                  className={mobileHeaderClass}
                >
                  {mobileHeaderContent}
                </a>
              ) : (
                <span className={mobileHeaderClass}>{mobileHeaderContent}</span>
              )}
              {!isFixedCampaign && (
                <span className="mt-3 hidden w-fit items-center rounded-full border border-waldgruen/20 bg-waldgruen/10 px-3 py-1 font-body text-xs font-semibold text-waldgruen-dark sm:inline-flex">
                  {targetStateName ? `Landeskampagne · ${targetStateName}` : "Landeskampagne"}
                </span>
              )}
            </>
          )}
          {hasTargetMdbs && (
            <span className="mt-3 inline-flex w-fit items-center rounded-full border border-waldgruen/20 bg-waldgruen/10 px-3 py-1 font-body text-xs font-semibold text-waldgruen-dark">
              Kampagne mit ausgewählten MdBs
            </span>
          )}
          <p className="mt-5 max-w-xl font-body text-lg leading-relaxed text-warmgrau/75">
            {preview
              ? `Vorschau zur Abstimmung.${campaign.landRecipient ? ` Nach der Freigabe gehen die Briefe an ${heroRecipient}.` : ""}`
              : `Brief-nach-Berlin macht aus diesem vorbereiteten Anliegen einen persönlichen Brief an ${heroRecipient}. Du ergänzt, was dir wichtig ist, prüfst den Text und kannst den Brief abschicken.`}
          </p>
          <div className="mt-5 flex flex-nowrap items-center gap-x-2 font-body text-[11px] font-semibold leading-tight text-waldgruen sm:gap-x-4 sm:text-sm">
            {TRUST_ITEMS.map((item) => (
              <span key={item} className="inline-flex shrink-0 items-center gap-1">
                <CheckIcon />
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {preview ? (
            <section className="rounded-lg border border-waldgruen/20 bg-creme p-5 sm:p-8">
              <h2 className="font-typewriter text-lg font-bold text-waldgruen-dark">Anliegen</h2>
              <p className="mt-4 whitespace-pre-line font-body leading-relaxed text-warmgrau">{campaign.issueText}</p>
              {campaign.issueTextAlternatives?.map((text) => (
                <details key={text} className="mt-4 border-t border-waldgruen/15 pt-3 font-body text-warmgrau">
                  <summary className="cursor-pointer font-semibold">Weitere Textvariante</summary>
                  <p className="mt-3 whitespace-pre-line leading-relaxed">{text}</p>
                </details>
              ))}
            </section>
          ) : (
            <CampaignIssueStarter
              slug={campaign.slug}
              title={campaign.title}
              initialIssueText={campaign.issueText}
              issueTextAlternatives={campaign.issueTextAlternatives}
              issueTextAlternativesBase={campaign.issueTextAlternativesBase}
              personalHooks={campaign.personalHooks}
              creatorName={campaign.creatorName}
              externalUrl={campaign.externalUrl}
              logoPath={campaign.logoPath}
              targetLevel={campaign.targetLevel}
              targetState={campaign.targetState}
            />
          )}
        </div>

        <div className="rounded-md border border-waldgruen/15 bg-surface/70 p-4 shadow-sm backdrop-blur-sm lg:col-start-1 lg:row-start-2">
          <div className="flex items-center gap-4">
            <CampaignLogo
              logoPath={campaign.logoPath}
              name={sourceName}
              size="md"
            />
            <div className="min-w-0">
              <p className="font-typewriter text-xs font-bold uppercase tracking-widest text-waldgruen/60">
                {preview ? "Vorgesehener Absender" : "Kampagne von"}
              </p>
              <p className="mt-1 truncate font-body text-base font-semibold leading-tight text-waldgruen-dark">
                {sourceName}
              </p>
              {campaign.externalUrl && sourceHostname && (
                <a
                  href={campaign.externalUrl}
                  className="mt-1 inline-block max-w-full truncate font-body text-sm text-waldgruen underline decoration-waldgruen/30 underline-offset-4 transition-colors hover:text-waldgruen-dark"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {sourceHostname}
                </a>
              )}
            </div>
          </div>
          {campaign.description && (
            <p
              id="campaign-description"
              className="mt-4 scroll-mt-6 border-t border-warmgrau/10 pt-4 font-body text-sm leading-relaxed text-warmgrau/70"
            >
              {campaign.description}
            </p>
          )}
          <div className="mt-4 grid gap-1 border-t border-warmgrau/10 pt-3 font-body text-sm leading-relaxed text-warmgrau/60">
            {campaign.letterCount > PUBLIC_LETTER_COUNT_MIN && (
              <p>
                <span className="font-semibold text-waldgruen-dark">
                  {formattedLetterCount} Briefe
                </span>{" "}
                bisher geschrieben
              </p>
            )}
            <p>
              Diese Kampagne ist selbst für ihren Inhalt verantwortlich. Brief-nach-Berlin bietet
              dafür die Infrastruktur.
            </p>
          </div>
        </div>
      </div>
      <section className="relative z-10 mx-auto w-full max-w-3xl px-5 pb-16 sm:px-6 lg:pb-20">
        <p className="font-typewriter text-xs font-bold uppercase tracking-widest text-waldgruen/60 sm:text-sm">
          Warum Briefkampagne?
        </p>
        <h2 className="mt-2 font-body text-2xl font-bold tracking-tight text-waldgruen-dark sm:text-3xl">
          Weniger Klick, mehr Gewicht
        </h2>
        <div className="mt-7 divide-y divide-waldgruen/15 border-y border-waldgruen/15">
          {faqItems.map((item) => (
            <details
              key={item.question}
              className="group -mx-3 rounded-lg px-3 transition-colors duration-150 [&[open]]:bg-waldgruen/[0.03] [&[open]_svg]:rotate-180"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-body text-base font-semibold text-waldgruen-dark transition-colors duration-150 group-open:text-waldgruen [&::-webkit-details-marker]:hidden sm:text-lg">
                <span>{item.question}</span>
                <ChevronIcon />
              </summary>
              <p className="pb-6 pr-8 font-body text-base leading-relaxed text-warmgrau/75">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
        <CampaignReportDialog slug={campaign.slug} />
      </section>
    </CampaignBackground>
  );
}
