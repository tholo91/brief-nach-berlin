-- Quick 261201-lai: political level (Bund, Land, Kommune) of the letters behind each "Rückmeldung".
-- No new question: the level comes from the person's own reviews. Every last-call recipient was
-- exported from public.reviews, and reviews.debug_payload holds the signed feedback payload with
-- the letter's level.
--  * letter_outcomes.letter_levels text[]: distinct levels in the order Bund, Land, Kommune.
--    NULL = not determined (cohort without a window, or the lookup failed).
--    Empty array = the person has no review with a level inside the round's window.
--  * Level per review: representativeLevel, else selectedLevel, else politicalLevel (only Bund,
--    Land or Kommune count). representativeLevel is the actual recipient's level in every era;
--    politicalLevel was the classifier's guess before the Land/Kommune rollout (a May 2026
--    review carries politicalLevel Kommune for a letter that went to an MdB).
--  * public.letter_outcome_levels(email, cohort) reads reviews.email (case- and space-insensitive)
--    inside the round's review window. The windows mirror LASTCALL_ROUND_CONFIG in
--    src/lib/rueckmeldung/cohort.ts (a Jest drift test compares them). A new round must replace
--    this function with one more window row.
--  * Trigger letter_outcomes_fill_levels fills the column on INSERT. The writer RPC and all app
--    write code stay unchanged; the trigger swallows every error so a save never fails.
--  * Existing rows are backfilled in the same transaction; the last SELECT shows counts only.
-- DEPENDS ON 046 (the guard aborts otherwise).
-- Apply BEFORE the push: /stats/intern selects letter_levels. Applying early is safe.
-- Not run by any agent.
BEGIN;

DO $$
BEGIN
  IF (
    SELECT count(*) FROM pg_constraint
    WHERE conrelid = 'public.letter_outcomes'::regclass
      AND conname = 'letter_outcomes_cohort_allowed'
      AND pg_get_constraintdef(oid) LIKE '%lastcall_2026_12%'
  ) <> 1 THEN
    RAISE EXCEPTION 'migration 046 (cohort CHECK with lastcall_2026_12) must be applied before 047';
  END IF;
END $$;

ALTER TABLE public.letter_outcomes ADD COLUMN letter_levels text[];

ALTER TABLE public.letter_outcomes ADD CONSTRAINT letter_outcomes_letter_levels_allowed CHECK (
  letter_levels IS NULL OR (
    letter_levels <@ ARRAY['Bund', 'Land', 'Kommune']::text[]
    AND array_position(letter_levels, NULL::text) IS NULL
  )
);

-- Level helper. SECURITY INVOKER: only the migration and the trigger (definer) call it.
CREATE FUNCTION public.letter_outcome_levels(p_email text, p_cohort text)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH windows(cohort, from_utc, before_utc) AS (VALUES
    ('lastcall_2026_10', NULL::timestamptz, '2026-08-12T22:00:00.000Z'::timestamptz),
    ('lastcall_2026_11', '2026-08-12T22:00:00.000Z', '2026-09-30T22:00:00.000Z'),
    ('lastcall_2026_12', '2026-09-30T22:00:00.000Z', '2026-10-31T23:00:00.000Z')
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

-- Trigger function: runs inside every insert of the writer RPC. The RPC inserts with
-- ON CONFLICT DO NOTHING on every progress save, and BEFORE INSERT fires before the conflict
-- check, so the lookup only runs when no row for (email, cohort) exists yet.
CREATE FUNCTION public.letter_outcomes_fill_levels()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.letter_levels IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.letter_outcomes lo
    WHERE lo.email = NEW.email AND lo.cohort = NEW.cohort
  ) THEN
    BEGIN
      NEW.letter_levels := public.letter_outcome_levels(NEW.email, NEW.cohort);
    EXCEPTION WHEN OTHERS THEN
      NEW.letter_levels := NULL;
    END;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.letter_outcomes_fill_levels() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER letter_outcomes_fill_levels
  BEFORE INSERT ON public.letter_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.letter_outcomes_fill_levels();

-- Backfill in the same transaction. No error swallowing here: a broken helper fails the migration.
UPDATE public.letter_outcomes
SET letter_levels = public.letter_outcome_levels(email, cohort)
WHERE letter_levels IS NULL;

-- Assertions: the transaction rolls back if anything is inconsistent.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'letter_outcomes' AND column_name = 'letter_levels'
  ) THEN
    RAISE EXCEPTION 'column letter_levels is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.letter_outcomes'::regclass
      AND conname = 'letter_outcomes_letter_levels_allowed'
  ) THEN
    RAISE EXCEPTION 'CHECK letter_outcomes_letter_levels_allowed is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.letter_outcomes'::regclass
      AND tgname = 'letter_outcomes_fill_levels'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'trigger letter_outcomes_fill_levels is missing';
  END IF;

  IF has_function_privilege('anon', 'public.letter_outcome_levels(text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.letter_outcome_levels(text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.letter_outcomes_fill_levels()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.letter_outcomes_fill_levels()', 'EXECUTE') THEN
    RAISE EXCEPTION 'level functions must not be executable by anon or authenticated';
  END IF;

  IF public.letter_outcome_levels('nobody@example.invalid', 'lastcall_2026_12') IS DISTINCT FROM '{}'::text[] THEN
    RAISE EXCEPTION 'helper must return an empty array for an unknown address';
  END IF;
  IF public.letter_outcome_levels('nobody@example.invalid', 'lastcall_1999_01') IS NOT NULL THEN
    RAISE EXCEPTION 'helper must return NULL for a cohort without a window';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Read-only result: counts per cohort and level group, no addresses.
SELECT
  cohort,
  count(*) AS total,
  count(*) FILTER (WHERE letter_levels = ARRAY['Bund']::text[]) AS nur_bund,
  count(*) FILTER (WHERE letter_levels = ARRAY['Land']::text[]) AS nur_land,
  count(*) FILTER (WHERE letter_levels = ARRAY['Kommune']::text[]) AS nur_kommune,
  count(*) FILTER (WHERE cardinality(letter_levels) > 1) AS mehrere,
  count(*) FILTER (WHERE letter_levels IS NULL OR cardinality(letter_levels) = 0) AS unbekannt
FROM public.letter_outcomes
GROUP BY cohort
ORDER BY cohort;
