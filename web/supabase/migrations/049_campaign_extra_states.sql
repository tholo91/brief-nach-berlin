-- 049: Zusatz-Länder für Landeskampagnen.
-- extra_states: Länder (Bundesland-Kürzel wie 'BY'), deren Landesregierung bzw.
--   Regierungsspitze eine Landeskampagne zusätzlich zum eigenen Land der PLZ anbietet.
-- excluded_states: Länder, deren eigene Landesregierung die Kampagne nicht anbietet.
--   Wer dort wohnt, kann nur an die Zusatz-Länder schreiben.
-- Apply manually in Supabase Studio SQL Editor. Der Code liest die Spalten per select *
-- und toleriert fehlende Spalten, die Reihenfolge zum Deploy ist also frei.
--
-- Beide Spalten liegen nur auf campaigns (nicht in den Revisionen); Thomas setzt sie per SQL.
-- approve_campaign und publishCampaignEdits schreiben explizite Spaltenlisten und
-- lassen sie unberührt (wie target_parties in 045).
-- Keine neue Tabelle, daher kein REVOKE/GRANT; RLS und Rechte bleiben unverändert.
--
-- Die Listen gelten nur für Landeskampagnen mit land_recipient institution oder head,
-- weil nur dafür eine Landesregierung ausgewählt werden kann. Bei Minister-Kampagnen
-- wären sie tote Konfiguration.

BEGIN;

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS extra_states text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS excluded_states text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.campaigns
  DROP CONSTRAINT IF EXISTS campaigns_land_states_require_land_head;

ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_land_states_require_land_head
  CHECK (
    (cardinality(extra_states) = 0 AND cardinality(excluded_states) = 0)
    OR (target_level = 'Land' AND land_recipient IN ('institution', 'head'))
  );

ALTER TABLE public.campaigns
  DROP CONSTRAINT IF EXISTS campaigns_land_states_valid_keys;

ALTER TABLE public.campaigns
  ADD CONSTRAINT campaigns_land_states_valid_keys
  CHECK (
    extra_states <@ ARRAY['BW','BY','BE','BB','HB','HH','HE','MV','NI','NW','RP','SL','SN','ST','SH','TH']::text[]
    AND excluded_states <@ ARRAY['BW','BY','BE','BB','HB','HH','HE','MV','NI','NW','RP','SL','SN','ST','SH','TH']::text[]
    AND NOT (extra_states && excluded_states)
  );

COMMIT;

-- Konfiguration für pruefungsverfahren-bundesrat: siehe die lokale, nicht
-- eingecheckte SQL-Datei unter .planning/local/. Sie wird erst nach dieser
-- Migration im SQL Editor ausgeführt.
