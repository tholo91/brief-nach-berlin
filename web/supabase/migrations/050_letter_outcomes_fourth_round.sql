-- Fourth "Rückmeldung" wave (cohort lastcall_2027_01, letters of November 2026).
-- Superset of 046 and 047: one more cohort in the CHECK, in the submit_letter_outcome
-- allowlist and in the windows of letter_outcome_levels. Nothing else changes.
-- The windows mirror LASTCALL_ROUND_CONFIG in src/lib/rueckmeldung/cohort.ts (Jest drift test).
-- DEPENDS ON 047 (the guard aborts otherwise; function bodies are those of 046 and 047).
-- Apply BEFORE sending: until then January answers fail at the old allowlist.
-- Being a superset, applying it early is safe. No new table, so no new table grants.
-- Not run by any agent.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.letter_outcomes'::regclass
      AND tgname = 'letter_outcomes_fill_levels'
      AND NOT tgisinternal
  ) OR to_regprocedure('public.letter_outcome_levels(text,text)') IS NULL THEN
    RAISE EXCEPTION 'migration 047 (letter_outcome_levels and its trigger) must be applied before 050';
  END IF;
END $$;

ALTER TABLE public.letter_outcomes DROP CONSTRAINT letter_outcomes_cohort_allowed;

ALTER TABLE public.letter_outcomes ADD CONSTRAINT letter_outcomes_cohort_allowed CHECK (cohort IN ('lastcall_2026_10', 'lastcall_2026_11', 'lastcall_2026_12', 'lastcall_2027_01'));

CREATE OR REPLACE FUNCTION public.submit_letter_outcome(
  p_mode text,
  p_email text,
  p_cohort text,
  p_entry_choice text,
  p_answers jsonb,
  p_processing_consent boolean,
  p_last_step text,
  p_body text,
  p_consent boolean,
  p_display_name text,
  p_call_ok boolean,
  p_ip_hash text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing public.letter_outcomes%ROWTYPE;
BEGIN
  IF p_mode NOT IN ('initial', 'progress', 'full')
     OR p_cohort NOT IN ('lastcall_2026_10', 'lastcall_2026_11', 'lastcall_2026_12', 'lastcall_2027_01')
     OR p_entry_choice NOT IN ('yes', 'no', 'not_sent') THEN
    RAISE EXCEPTION 'invalid outcome request';
  END IF;
  IF p_mode <> 'initial' AND p_processing_consent IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'processing consent required';
  END IF;

  IF p_mode = 'initial' THEN
    INSERT INTO public.letter_outcomes (email, cohort, entry_choice, ip_hash)
    VALUES (lower(trim(p_email)), p_cohort, p_entry_choice, p_ip_hash)
    ON CONFLICT (email, cohort) DO NOTHING;
    RETURN;
  END IF;

  INSERT INTO public.letter_outcomes (email, cohort, entry_choice, ip_hash)
  VALUES (lower(trim(p_email)), p_cohort, p_entry_choice, p_ip_hash)
  ON CONFLICT (email, cohort) DO NOTHING;

  SELECT * INTO v_existing FROM public.letter_outcomes
  WHERE email = lower(trim(p_email)) AND cohort = p_cohort FOR UPDATE;
  IF v_existing.completed AND p_mode <> 'full' THEN RETURN; END IF;

  UPDATE public.letter_outcomes SET
    letter_sent = NULLIF(p_answers->>'letterSent', 'null'),
    not_sent_reason = NULLIF(p_answers->>'notSentReason', 'null'),
    reply_channels = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_answers->'replyChannels', '[]'::jsonb))),
    reply_addressed = NULLIF(p_answers->>'replyAddressed', 'null'),
    reply_feeling = NULLIF(p_answers->>'replyFeeling', 'null'),
    issue_scope = NULLIF(p_answers->>'issueScope', 'null'),
    expectation = NULLIF(p_answers->>'expectation', 'null'),
    political_self_efficacy = NULLIF(p_answers->>'politicalSelfEfficacy', 'null'),
    write_again = NULLIF(p_answers->>'writeAgain', 'null'),
    last_step = p_last_step,
    ip_hash = p_ip_hash,
    body = CASE WHEN p_mode = 'full' THEN p_body ELSE body END,
    processing_consent = true,
    processing_consented_at = COALESCE(processing_consented_at, now()),
    consent = CASE WHEN p_mode = 'full' THEN COALESCE(p_consent, false) ELSE consent END,
    display_name = CASE WHEN p_mode = 'full' THEN p_display_name ELSE display_name END,
    call_ok = CASE WHEN p_mode = 'full' THEN COALESCE(p_call_ok, false) ELSE call_ok END,
    completed = (p_mode = 'full'),
    completed_at = CASE WHEN p_mode = 'full' THEN COALESCE(completed_at, now()) ELSE NULL END,
    updated_at = now()
  WHERE email = lower(trim(p_email)) AND cohort = p_cohort AND (completed = false OR p_mode = 'full');
END;
$$;

REVOKE ALL ON FUNCTION public.submit_letter_outcome(text,text,text,text,jsonb,boolean,text,text,boolean,text,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_letter_outcome(text,text,text,text,jsonb,boolean,text,text,boolean,text,boolean,text) TO service_role;

CREATE OR REPLACE FUNCTION public.letter_outcome_levels(p_email text, p_cohort text)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH windows(cohort, from_utc, before_utc) AS (VALUES
    ('lastcall_2026_10', NULL::timestamptz, '2026-08-12T22:00:00.000Z'::timestamptz),
    ('lastcall_2026_11', '2026-08-12T22:00:00.000Z', '2026-09-30T22:00:00.000Z'),
    ('lastcall_2026_12', '2026-09-30T22:00:00.000Z', '2026-10-31T23:00:00.000Z'),
    ('lastcall_2027_01', '2026-10-31T23:00:00.000Z', '2026-11-30T23:00:00.000Z')
  ),
  review_levels AS (
    SELECT CASE
      WHEN r.debug_payload->>'representativeLevel' IN ('Bund', 'Land', 'Kommune')
        THEN r.debug_payload->>'representativeLevel'
      WHEN r.debug_payload->>'selectedLevel' IN ('Bund', 'Land', 'Kommune')
        THEN r.debug_payload->>'selectedLevel'
      WHEN r.debug_payload->>'politicalLevel' IN ('Bund', 'Land', 'Kommune')
        THEN r.debug_payload->>'politicalLevel'
      ELSE NULL
    END AS level
    FROM windows w
    JOIN public.reviews r
      ON lower(btrim(r.email)) = lower(btrim(p_email))
     AND (w.from_utc IS NULL OR r.created_at >= w.from_utc)
     AND r.created_at < w.before_utc
    WHERE w.cohort = p_cohort
  )
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM windows w WHERE w.cohort = p_cohort) THEN NULL::text[]
    ELSE COALESCE(
      (
        SELECT array_agg(d.level ORDER BY array_position(ARRAY['Bund', 'Land', 'Kommune']::text[], d.level))
        FROM (SELECT DISTINCT level FROM review_levels WHERE level IS NOT NULL) d
      ),
      '{}'::text[]
    )
  END;
$$;

REVOKE ALL ON FUNCTION public.letter_outcome_levels(text,text) FROM PUBLIC, anon, authenticated;

-- Assertions: the transaction rolls back if anything is inconsistent.
DO $$
DECLARE
  v_cohort_checks integer;
  v_cohort_def text;
BEGIN
  SELECT count(*), max(pg_get_constraintdef(oid)) INTO v_cohort_checks, v_cohort_def
  FROM pg_constraint
  WHERE conrelid = 'public.letter_outcomes'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%cohort%';
  IF v_cohort_checks <> 1 THEN
    RAISE EXCEPTION 'expected exactly one cohort CHECK, found %', v_cohort_checks;
  END IF;
  IF v_cohort_def NOT LIKE '%''lastcall_2026_10''%'
     OR v_cohort_def NOT LIKE '%''lastcall_2026_11''%'
     OR v_cohort_def NOT LIKE '%''lastcall_2026_12''%'
     OR v_cohort_def NOT LIKE '%''lastcall_2027_01''%' THEN
    RAISE EXCEPTION 'cohort CHECK does not allow all four cohorts: %', v_cohort_def;
  END IF;

  IF pg_get_functiondef('public.submit_letter_outcome(text,text,text,text,jsonb,boolean,text,text,boolean,text,boolean,text)'::regprocedure)
     NOT LIKE '%lastcall_2027_01%' THEN
    RAISE EXCEPTION 'submit_letter_outcome does not allow lastcall_2027_01';
  END IF;

  IF has_function_privilege('anon', 'public.letter_outcome_levels(text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.letter_outcome_levels(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'letter_outcome_levels must not be executable by anon or authenticated';
  END IF;
  IF public.letter_outcome_levels('nobody@example.invalid', 'lastcall_2027_01') IS DISTINCT FROM '{}'::text[] THEN
    RAISE EXCEPTION 'helper must know the window of lastcall_2027_01';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
