-- =============================================================================
-- Migration 0070: Full Realtime Publication & REPLICA IDENTITY FULL
-- =============================================================================
-- Ensures instant (<500ms) Realtime delivery for Skill Checks, Live Handouts,
-- DM-triggered Shop Open/Close, Battle Map token moves, Combat turns, and
-- Player Character HUD HP/Coin updates.
-- Note: `skill_check_request_secrets` is intentionally EXCLUDED so hidden DCs
-- are never streamed to players.

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'campaigns',
    'characters',
    'skill_check_requests',
    'campaign_handouts',
    'encounters',
    'encounter_combatants',
    'dice_rolls'
  ]
  LOOP
    -- Set REPLICA IDENTITY FULL so UPDATE/DELETE payloads include campaign_id & columns
    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);

    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;
