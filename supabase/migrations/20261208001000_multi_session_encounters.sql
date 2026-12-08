-- Multi-Session / Episode Campaign Encounters (v1.30.0)
-- 100% idempotent & backward-compatible for Postgres / VPS Coolify.
-- Existing encounters automatically belong to Session 1 (`session_number = 1`).

ALTER TABLE public.encounters
  ADD COLUMN IF NOT EXISTS session_number INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'encounters_session_number_positive'
      AND conrelid = 'public.encounters'::regclass
  ) THEN
    ALTER TABLE public.encounters
      ADD CONSTRAINT encounters_session_number_positive
      CHECK (session_number >= 1);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_encounters_campaign_session
  ON public.encounters (campaign_id, session_number, updated_at DESC);
