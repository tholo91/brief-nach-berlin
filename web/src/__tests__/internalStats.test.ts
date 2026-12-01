import { aggregateInternalStats, type InternalLetterSignalRow, type InternalReviewRow } from "@/lib/internalStats/aggregate";

function row(overrides: Partial<InternalReviewRow> = {}): InternalReviewRow {
  return {
    letter_id: null,
    created_at: "2026-08-01T10:00:00Z",
    rating: 5,
    letter_sent: null,
    full_feedback_submitted: false,
    feedback_tags: null,
    political_self_efficacy: null,
    political_powerlessness_frequency: null,
    debug_payload: { politicalLevel: "Bund" },
    ...overrides,
  };
}

function signal(overrides: Partial<InternalLetterSignalRow> = {}): InternalLetterSignalRow {
  return {
    letter_id: "11111111-1111-4111-8111-111111111111",
    created_at: "2026-08-01T10:00:00Z",
    consented_at: "2026-08-01T10:00:00Z",
    generated_at: "2026-08-01T12:00:00Z",
    topic_categories: ["bildung"],
    topic_labels: ["Schulwege"],
    political_level: "Bund",
    bundesland_key: "HB",
    plz_prefix: "28",
    campaign_slug: null,
    ...overrides,
  };
}

describe("aggregateInternalStats", () => {
  it("keeps sent, not sent, and unanswered feedback separate", () => {
    const stats = aggregateInternalStats([
      row({ letter_sent: true, full_feedback_submitted: true }),
      row({ letter_sent: false, rating: 2 }),
      row({ letter_sent: null, rating: 3 }),
    ], 1787, "2026-08-30T12:00:00Z");

    expect(stats.sentCount).toBe(1);
    expect(stats.notSentCount).toBe(1);
    expect(stats.noAnswerCount).toBe(1);
    expect(stats.knownSendCount).toBe(2);
    expect(stats.sendRatePercent).toBe(50);
    expect(stats.fullFeedbackCount).toBe(1);
    expect(stats.quickRatingCount).toBe(2);
    expect(stats.letterCount).toBe(1787);
  });

  it("partitions filtered reviews into submitted forms and quick ratings", () => {
    const stats = aggregateInternalStats(
      [
        row({ full_feedback_submitted: true }),
        row({ full_feedback_submitted: false }),
        row({ full_feedback_submitted: null }),
        row({ created_at: "2026-06-01T10:00:00Z", full_feedback_submitted: true }),
      ],
      0,
      "2026-08-30T12:00:00Z",
      [],
      { timeRange: 30, source: { kind: "all" } },
    );

    expect(stats.reviewCount).toBe(3);
    expect(stats.fullFeedbackCount).toBe(1);
    expect(stats.quickRatingCount).toBe(2);
    expect(stats.fullFeedbackCount + stats.quickRatingCount).toBe(stats.reviewCount);
  });

  it("aggregates ratings and both current and legacy level fields", () => {
    const stats = aggregateInternalStats([
      row({ debug_payload: { selectedLevel: "Land" }, rating: 4 }),
      row({ debug_payload: { politicalLevel: "Kommune" }, rating: 1 }),
      row({ debug_payload: { politicalLevel: "unknown" }, rating: 7 }),
      row({ debug_payload: null, rating: null }),
    ], 0);

    expect(stats.averageRating).toBe(2.5);
    expect(stats.ratingDistribution).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 0 });
    expect(stats.levelCounts).toEqual({ Bund: 0, Land: 1, Kommune: 1 });
    expect(stats.resolvedLevelCount).toBe(2);
    expect(stats.unknownLevelCount).toBe(2);
  });

  it("prefers the actual recipient level over the classifier guess", () => {
    const stats = aggregateInternalStats([
      row({ debug_payload: { representativeLevel: "Bund", politicalLevel: "Kommune" }, rating: 4 }),
      row({ debug_payload: { representativeLevel: "Fixed", selectedLevel: "Land", politicalLevel: "Kommune" }, rating: 4 }),
    ], 0);

    expect(stats.levelCounts).toEqual({ Bund: 1, Land: 1, Kommune: 0 });
  });

  it("returns safe zero values for an empty dataset", () => {
    const stats = aggregateInternalStats([], 12);

    expect(stats).toMatchObject({
      reviewCount: 0,
      sendRatePercent: 0,
      averageRating: 0,
      oldestReviewAt: null,
      newestReviewAt: null,
    });
  });

  it("connects ratings and feedback tags with send intention", () => {
    const stats = aggregateInternalStats([
      row({ rating: 1, letter_sent: false, feedback_tags: ["anliegen_verfehlt"] }),
      row({ rating: 2, letter_sent: false, feedback_tags: ["zu_generisch"] }),
      row({ rating: 4, letter_sent: true, feedback_tags: ["sofort_verschickbar", "argumente_stark"] }),
      row({ rating: 5, letter_sent: true, feedback_tags: ["sofort_verschickbar"] }),
      row({ rating: 5, letter_sent: null, feedback_tags: ["zu_generisch"] }),
    ], 0);

    expect(stats.sendByRating[1]).toMatchObject({ sent: 0, notSent: 1, known: 1, ratePercent: 0 });
    expect(stats.sendByRating[5]).toMatchObject({ sent: 1, notSent: 0, noAnswer: 1, known: 1, ratePercent: 100 });
    expect(stats.feedbackTagStats.anliegen_verfehlt).toMatchObject({ total: 1, sent: 0, notSent: 1, ratePercent: 0 });
    expect(stats.feedbackTagStats.sofort_verschickbar).toMatchObject({ total: 2, sent: 2, known: 2, ratePercent: 100 });
    expect(stats.feedbackTagStats.zu_generisch).toMatchObject({ total: 2, sent: 0, notSent: 1, noAnswer: 1, known: 1, ratePercent: 0 });
  });

  it("aggregates political efficacy, unanswered rows, and the powerlessness comparison", () => {
    const stats = aggregateInternalStats([
      row({
        letter_sent: true,
        full_feedback_submitted: true,
        political_self_efficacy: "clearly_yes",
        political_powerlessness_frequency: "often",
      }),
      row({
        letter_sent: true,
        full_feedback_submitted: true,
        political_self_efficacy: "rather_yes",
        political_powerlessness_frequency: "often",
      }),
      row({
        letter_sent: true,
        full_feedback_submitted: true,
        political_self_efficacy: "rather_no",
        political_powerlessness_frequency: "sometimes",
      }),
      row({
        letter_sent: true,
        full_feedback_submitted: true,
        political_self_efficacy: "unsure",
        political_powerlessness_frequency: "sometimes",
      }),
      row({
        letter_sent: true,
        full_feedback_submitted: true,
        political_powerlessness_frequency: "rarely",
      }),
      row({ letter_sent: false, full_feedback_submitted: true }),
    ], 0);

    expect(stats.politicalActivation).toMatchObject({
      selfEfficacyAnswerCount: 4,
      selfEfficacyNoAnswerCount: 1,
      selfEfficacyDirectionalCount: 3,
      selfEfficacyPositiveCount: 2,
      selfEfficacyPositiveRatePercent: 66.7,
      powerlessnessAnswerCount: 5,
      powerlessnessNoAnswerCount: 1,
    });
    expect(stats.politicalActivation.selfEfficacyDistribution).toEqual({
      clearly_yes: 1,
      rather_yes: 1,
      rather_no: 1,
      no: 0,
      unsure: 1,
    });
    expect(stats.politicalActivation.efficacyByPowerlessness.often).toMatchObject({
      answered: 2,
      directional: 2,
      positive: 2,
      negative: 0,
      unsure: 0,
      positiveRatePercent: 100,
    });
    expect(stats.politicalActivation.efficacyByPowerlessness.sometimes).toMatchObject({
      answered: 2,
      directional: 1,
      positive: 0,
      negative: 1,
      unsure: 1,
      positiveRatePercent: 0,
    });
  });

  it("aggregates generated signals without exposing full postcodes", () => {
    const stats = aggregateInternalStats(
      [row({ letter_id: "11111111-1111-4111-8111-111111111111", rating: 5, letter_sent: true })],
      0,
      undefined,
      [signal()],
    );
    expect(stats.letterSignals.signalCount).toBe(1);
    expect(stats.letterSignals.categoryCounts.bildung).toBe(1);
    expect(stats.letterSignals.plzPrefixCounts).toEqual({ "28": 1 });
    expect(stats.letterSignals.plzPrefixCounts["28195"]).toBeUndefined();
    expect(stats.letterSignals.reviewByCategory.bildung).toMatchObject({ ratings: 1, sent: 1, knownSent: 1 });
  });

  it("keeps signal aggregates empty when there are no generated signals or linked reviews", () => {
    const stats = aggregateInternalStats([], 0, undefined, [signal({ letter_id: "22222222-2222-4222-8222-222222222222" })]);
    expect(stats.letterSignals.signalCount).toBe(1);
    expect(stats.letterSignals.reviewByCategory).toEqual({});
  });

  it("uses one deterministic preferred review when resend tokens share a letter_id", () => {
    const letterId = "11111111-1111-4111-8111-111111111111";
    const stats = aggregateInternalStats(
      [
        row({ letter_id: letterId, created_at: "2026-08-03T10:00:00Z", rating: 1, letter_sent: false }),
        row({ letter_id: letterId, created_at: "2026-08-02T10:00:00Z", rating: 5, letter_sent: true, full_feedback_submitted: true }),
      ],
      0,
      undefined,
      [signal({ letter_id: letterId })],
    );

    expect(stats.letterSignals.reviewByCategory.bildung).toMatchObject({
      ratings: 1,
      ratingSum: 5,
      sent: 1,
      notSent: 0,
    });
  });

  it("filters reviews and signals by a 30-day time window using created_at", () => {
    const inWindow = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const tooOld = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const stats = aggregateInternalStats(
      [
        row({ letter_id: inWindow, created_at: "2026-08-15T10:00:00Z" }),
        row({ letter_id: tooOld, created_at: "2026-06-01T10:00:00Z" }),
      ],
      0,
      "2026-08-30T12:00:00Z",
      [
        signal({ letter_id: inWindow, created_at: "2026-08-16T10:00:00Z" }),
        signal({ letter_id: tooOld, created_at: "2026-06-01T10:00:00Z" }),
      ],
      { timeRange: 30, source: { kind: "all" } },
    );

    expect(stats.reviewCount).toBe(1);
    expect(stats.letterSignals.signalCount).toBe(1);
    expect(stats.letterSignals.sourceCounts).toMatchObject({ free: 1, campaign: {} });
  });

  it("filters reviews and signals by a 90-day time window using created_at", () => {
    const inWindow = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const tooOld = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const stats = aggregateInternalStats(
      [
        row({ letter_id: inWindow, created_at: "2026-06-15T10:00:00Z" }),
        row({ letter_id: tooOld, created_at: "2026-03-01T10:00:00Z" }),
      ],
      0,
      "2026-08-30T12:00:00Z",
      [
        signal({ letter_id: inWindow, created_at: "2026-06-16T10:00:00Z" }),
        signal({ letter_id: tooOld, created_at: "2026-03-01T10:00:00Z" }),
      ],
      { timeRange: 90, source: { kind: "all" } },
    );

    expect(stats.reviewCount).toBe(1);
    expect(stats.letterSignals.signalCount).toBe(1);
  });

  it("classifies review sources via the linked letter signal and filters by source", () => {
    const campaignLetter = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const freeLetter = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const signals = [
      signal({ letter_id: campaignLetter, campaign_slug: "kampagne-a" }),
      signal({ letter_id: freeLetter, campaign_slug: null }),
    ];
    const reviews = [
      row({ letter_id: campaignLetter, created_at: "2026-08-02T10:00:00Z" }),
      row({ letter_id: freeLetter, created_at: "2026-08-02T10:00:00Z" }),
      row({ letter_id: null, created_at: "2026-08-02T10:00:00Z" }),
    ];

    const all = aggregateInternalStats(reviews, 0, "2026-08-30T12:00:00Z", signals, {
      timeRange: "all",
      source: { kind: "all" },
    });
    expect(all.reviewCount).toBe(3);
    expect(all.reviewSourceCounts).toMatchObject({ free: 1, unknown: 1 });
    expect(all.reviewSourceCounts.campaign).toEqual({ "kampagne-a": 1 });

    const freeOnly = aggregateInternalStats(reviews, 0, "2026-08-30T12:00:00Z", signals, {
      timeRange: "all",
      source: { kind: "free" },
    });
    expect(freeOnly.reviewCount).toBe(1);
    expect(freeOnly.letterSignals.signalCount).toBe(1);
    expect(freeOnly.letterSignals.sourceCounts).toMatchObject({ free: 1, campaign: {} });

    const campaignOnly = aggregateInternalStats(reviews, 0, "2026-08-30T12:00:00Z", signals, {
      timeRange: "all",
      source: { kind: "campaign" },
    });
    expect(campaignOnly.reviewCount).toBe(1);
    expect(campaignOnly.letterSignals.signalCount).toBe(1);
    expect(campaignOnly.letterSignals.sourceCounts.campaign).toEqual({ "kampagne-a": 1 });

    const specific = aggregateInternalStats(reviews, 0, "2026-08-30T12:00:00Z", signals, {
      timeRange: "all",
      source: { kind: "campaign", campaignSlug: "kampagne-a" },
    });
    expect(specific.reviewCount).toBe(1);
    expect(specific.letterSignals.signalCount).toBe(1);
  });

  it("builds the signal timeline from created_at and keeps signals without generated_at", () => {
    const stats = aggregateInternalStats(
      [],
      0,
      "2026-08-30T12:00:00Z",
      [
        signal({ letter_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", generated_at: null, created_at: "2026-08-10T00:00:00Z" }),
        signal({ created_at: "2026-08-01T00:00:00Z" }),
      ],
      { timeRange: "all", source: { kind: "all" } },
    );

    expect(stats.letterSignals.signalTimelineDayCounts).toEqual({ "2026-08-01": 1, "2026-08-10": 1 });
  });

  it("counts multiple categories per signal separately so shares can exceed 100 percent", () => {
    const stats = aggregateInternalStats([], 0, undefined, [
      signal({ topic_categories: ["bildung", "klima_umwelt"], topic_labels: ["Schulwege", "Klima"] }),
    ]);

    expect(stats.letterSignals.signalCount).toBe(1);
    expect(stats.letterSignals.categoryCounts).toEqual({ bildung: 1, klima_umwelt: 1 });
    const totalAssignments = Object.values(stats.letterSignals.categoryCounts).reduce((a, b) => a + b, 0);
    expect(totalAssignments).toBeGreaterThan(stats.letterSignals.signalCount);
  });

  it("separates answered and unanswered send questions per category", () => {
    const letterId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const stats = aggregateInternalStats(
      [row({ letter_id: letterId, rating: 4, letter_sent: null, full_feedback_submitted: true })],
      0,
      undefined,
      [signal({ letter_id: letterId })],
    );

    expect(stats.letterSignals.reviewByCategory.bildung).toMatchObject({
      signals: 1,
      reviews: 1,
      ratings: 1,
      ratingSum: 4,
      sent: 0,
      notSent: 0,
      knownSent: 0,
      noAnswer: 1,
    });
  });

  it("records a review timeline from created_at", () => {
    const stats = aggregateInternalStats([row({ created_at: "2026-08-03T10:00:00Z" })], 0);
    expect(stats.reviewTimelineDayCounts).toEqual({ "2026-08-03": 1 });
  });
});

describe("age groups", () => {
  it("counts only valid age answers and uses them as percent base", () => {
    const stats = aggregateInternalStats([
      row({ age_group: "under_20" }),
      row({ age_group: "under_20" }),
      row({ age_group: "20_29" }),
      row({ age_group: null }),
      row({}),
      row({ age_group: "legacy_value" }),
    ], 0, "2026-08-30T12:00:00Z");

    expect(stats.ageGroups.distribution).toEqual({
      under_20: 2,
      "20_29": 1,
      "30_44": 0,
      "45_59": 0,
      "60_74": 0,
      "75_plus": 0,
    });
    expect(stats.ageGroups.answerCount).toBe(3);
  });

  it("applies the time range filter", () => {
    const stats = aggregateInternalStats(
      [
        row({ age_group: "45_59", created_at: "2026-07-01T10:00:00Z" }),
        row({ age_group: "60_74", created_at: "2026-08-20T10:00:00Z" }),
      ],
      0,
      "2026-08-30T12:00:00Z",
      [],
      { timeRange: 30, source: { kind: "all" } },
    );

    expect(stats.ageGroups.distribution["45_59"]).toBe(0);
    expect(stats.ageGroups.distribution["60_74"]).toBe(1);
    expect(stats.ageGroups.answerCount).toBe(1);
  });

  it("returns zeros for an empty dataset", () => {
    const stats = aggregateInternalStats([], 0, "2026-08-30T12:00:00Z");

    expect(stats.ageGroups.distribution).toEqual({
      under_20: 0,
      "20_29": 0,
      "30_44": 0,
      "45_59": 0,
      "60_74": 0,
      "75_plus": 0,
    });
    expect(stats.ageGroups.answerCount).toBe(0);
  });

  describe("answer rate", () => {
    const rateRows = [
      row({ created_at: "2026-06-01T10:00:00Z", full_feedback_submitted: true }),
      row({ created_at: "2026-07-01T10:00:00Z", full_feedback_submitted: true, age_group: "45_59" }),
      row({ created_at: "2026-08-10T10:00:00Z", full_feedback_submitted: true }),
      row({ created_at: "2026-08-12T10:00:00Z", full_feedback_submitted: true, age_group: "under_20" }),
      row({ created_at: "2026-08-15T10:00:00Z", full_feedback_submitted: false }),
    ];

    it("counts the rate from the first age answer onward", () => {
      const stats = aggregateInternalStats(rateRows, 0, "2026-08-30T12:00:00Z");

      expect(stats.ageGroups.answeredSince).toBe("2026-07-01T10:00:00Z");
      expect(stats.ageGroups.rateBase).toBe(3);
      expect(stats.ageGroups.rateAnswerCount).toBe(2);
      expect(stats.ageGroups.ratePercent).toBe(66.7);
    });

    it("keeps the global start date under a time range filter", () => {
      const stats = aggregateInternalStats(
        rateRows,
        0,
        "2026-08-30T12:00:00Z",
        [],
        { timeRange: 30, source: { kind: "all" } },
      );

      expect(stats.ageGroups.answeredSince).toBe("2026-07-01T10:00:00Z");
      expect(stats.ageGroups.rateBase).toBe(2);
      expect(stats.ageGroups.rateAnswerCount).toBe(1);
      expect(stats.ageGroups.ratePercent).toBe(50);
    });

    it("returns zeros and no start date for an empty dataset", () => {
      const stats = aggregateInternalStats([], 0, "2026-08-30T12:00:00Z");

      expect(stats.ageGroups.answeredSince).toBeNull();
      expect(stats.ageGroups.rateBase).toBe(0);
      expect(stats.ageGroups.rateAnswerCount).toBe(0);
      expect(stats.ageGroups.ratePercent).toBe(0);
    });
  });
});

describe("letterHistory", () => {
  const answered = (
    letter_history: string,
    overrides: Partial<InternalReviewRow> = {},
  ) => row({ full_feedback_submitted: true, letter_history, ...overrides });

  it("returns empty values without NaN when nobody answered", () => {
    const { letterHistory } = aggregateInternalStats([row()], 0);

    expect(letterHistory.answerCount).toBe(0);
    expect(letterHistory.answeredSince).toBeNull();
    expect(letterHistory.distribution).toEqual({ first: 0, bnb_only: 0, before: 0 });
    expect(letterHistory.neverBeforePercent).toBeNull();
    expect(letterHistory.repeatPercent).toBeNull();
    expect(letterHistory.noPriorContactPercent).toBeNull();
    expect(letterHistory.efficacyFirstTimers.positivePercent).toBeNull();
    expect(letterHistory.efficacyExperienced.positivePercent).toBeNull();
  });

  it("computes distribution and shares, ignoring unknown values", () => {
    const { letterHistory } = aggregateInternalStats([
      answered("first", { created_at: "2026-09-02T10:00:00Z" }),
      answered("first", { created_at: "2026-09-01T10:00:00Z" }),
      answered("bnb_only"),
      answered("before"),
      answered("bogus"),
      row(),
    ], 0);

    expect(letterHistory.distribution).toEqual({ first: 2, bnb_only: 1, before: 1 });
    expect(letterHistory.answerCount).toBe(4);
    expect(letterHistory.answeredSince).toBe("2026-08-01T10:00:00Z");
    expect(letterHistory.neverBeforeCount).toBe(3);
    expect(letterHistory.neverBeforePercent).toBe(75);
    expect(letterHistory.repeatCount).toBe(1);
    expect(letterHistory.repeatPercent).toBe(25);
  });

  it("bases the no-contact share on follow-up answers of first and bnb_only only", () => {
    const { letterHistory } = aggregateInternalStats([
      answered("first", { prior_other_contact: false }),
      answered("first", { prior_other_contact: false }),
      answered("bnb_only", { prior_other_contact: true }),
      answered("first"),
      answered("before", { prior_other_contact: false }),
    ], 0);

    expect(letterHistory.priorContactAnswerCount).toBe(3);
    expect(letterHistory.noPriorContactCount).toBe(2);
    expect(letterHistory.noPriorContactPercent).toBe(66.7);
  });

  it("compares positive efficacy of first-timers with people who wrote before", () => {
    const { letterHistory } = aggregateInternalStats([
      answered("first", { political_self_efficacy: "clearly_yes" }),
      answered("bnb_only", { political_self_efficacy: "rather_yes" }),
      answered("first", { political_self_efficacy: "unsure" }),
      answered("first", { political_self_efficacy: "no" }),
      answered("first"),
      answered("before", { political_self_efficacy: "rather_no" }),
      answered("before", { political_self_efficacy: "clearly_yes" }),
      row({ political_self_efficacy: "clearly_yes" }),
    ], 0);

    expect(letterHistory.efficacyFirstTimers).toEqual({
      answered: 4,
      positive: 2,
      positivePercent: 50,
    });
    expect(letterHistory.efficacyExperienced).toEqual({
      answered: 2,
      positive: 1,
      positivePercent: 50,
    });
  });

  it("respects the filter for counts but not for the since date", () => {
    const { letterHistory } = aggregateInternalStats(
      [
        answered("first", { created_at: "2026-06-01T10:00:00Z" }),
        answered("before", { created_at: "2026-08-20T10:00:00Z" }),
      ],
      0,
      "2026-08-30T12:00:00Z",
      [],
      { timeRange: 30, source: { kind: "all" } },
    );

    expect(letterHistory.answerCount).toBe(1);
    expect(letterHistory.distribution.first).toBe(0);
    expect(letterHistory.answeredSince).toBe("2026-06-01T10:00:00Z");
  });
});
