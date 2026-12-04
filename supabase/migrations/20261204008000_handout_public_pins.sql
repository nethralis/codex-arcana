-- =============================================================================
-- Migration 0080: Public Interactive Pins on Projected Handouts
-- =============================================================================
-- Stores strictly player-safe sanitized pins (x, y, label, pinType, portraitUrl, summary)
-- for Scene Illustrations and Maps presented to Players. Zero DM secrets or DCs.

ALTER TABLE public.campaign_handouts
  ADD COLUMN IF NOT EXISTS pins jsonb NOT NULL DEFAULT '[]'::jsonb;
