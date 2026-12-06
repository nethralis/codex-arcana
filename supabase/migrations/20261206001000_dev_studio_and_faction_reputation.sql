-- =============================================================================
-- Codex Arcana v1.21.0: Dev Studio (/admin) Global Catalogs & Faction Reputation
-- Safe & 100% Idempotent for Coolify Self-Hosted PostgreSQL 17 / Supabase
-- =============================================================================

-- 1. Dual Dev Admin column on profiles (paired with DEV_ADMIN_EMAILS env failsafe)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_dev BOOLEAN NOT NULL DEFAULT false;

-- 2. Global Item Icon URL on items & Global Monster Token Image URL on monsters
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS icon_url TEXT;

ALTER TABLE public.monsters
  ADD COLUMN IF NOT EXISTS token_image_url TEXT;

-- 3. Faction Reputation Tier (-2..+2) & optional Hostile Shop Lock on factions
ALTER TABLE public.factions
  ADD COLUMN IF NOT EXISTS reputation_tier SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE public.factions
  ADD COLUMN IF NOT EXISTS shop_locked BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'factions_reputation_tier_check'
  ) THEN
    ALTER TABLE public.factions
      ADD CONSTRAINT factions_reputation_tier_check
      CHECK (reputation_tier BETWEEN -2 AND 2);
  END IF;
END $$;

-- 4. Global Race Portraits Table (Unlimited portraits per race for Character Creator)
CREATE TABLE IF NOT EXISTS public.global_race_portraits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  species_slug TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'masculine'
    CHECK (gender IN ('masculine', 'feminine', 'androgynous')),
  label TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_global_race_portraits_species
  ON public.global_race_portraits (species_slug, sort_order, created_at);

ALTER TABLE public.global_race_portraits ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'global_race_portraits'
      AND policyname = 'global_race_portraits_read_authenticated'
  ) THEN
    CREATE POLICY global_race_portraits_read_authenticated
      ON public.global_race_portraits
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'global_race_portraits'
      AND policyname = 'global_race_portraits_write_dev'
  ) THEN
    CREATE POLICY global_race_portraits_write_dev
      ON public.global_race_portraits
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.is_dev = true
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.is_dev = true
        )
      );
  END IF;
END $$;

-- 5. Global Asset Gallery Table (Battle Maps, Scenery, World Maps, Monster Tokens, Item Icons)
CREATE TABLE IF NOT EXISTS public.global_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL
    CHECK (category IN ('battle_map', 'scene', 'world_map', 'token', 'item')),
  biome TEXT NOT NULL DEFAULT 'Umum',
  image_url TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_global_assets_category
  ON public.global_assets (category, biome, title);

ALTER TABLE public.global_assets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'global_assets'
      AND policyname = 'global_assets_read_authenticated'
  ) THEN
    CREATE POLICY global_assets_read_authenticated
      ON public.global_assets
      FOR SELECT
      TO authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'global_assets'
      AND policyname = 'global_assets_write_dev'
  ) THEN
    CREATE POLICY global_assets_write_dev
      ON public.global_assets
      FOR ALL
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.is_dev = true
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.is_dev = true
        )
      );
  END IF;
END $$;

-- 6. Dedicated Public Storage Bucket for Dev Studio Assets (safe no-op if storage schema differs)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('dev-assets', 'dev-assets', true)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

-- 7. Update purchase_shop_item RPC to honor Faction Reputation pricing & hostile shop lock
CREATE OR REPLACE FUNCTION public.purchase_shop_item(
  p_campaign_id uuid,
  p_character_id uuid,
  p_item_id text,
  p_quantity integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_char record;
  v_is_dm boolean;
  v_shop_open boolean;
  v_is_in_campaign boolean;
  v_shop_item jsonb;
  v_shop_faction_id uuid;
  v_rep_tier smallint := 0;
  v_shop_locked boolean := false;
  v_price_mult numeric := 1.0;
  v_item_name text;
  v_category public.item_category;
  v_rarity public.item_rarity;
  v_weight numeric;
  v_description text;
  v_cost_cp integer;
  v_unit_adjusted_cp integer;
  v_total_cost integer;
  v_total_cp integer;
  v_remaining integer;
  v_new_pp integer;
  v_new_gp integer;
  v_new_sp integer;
  v_new_cp integer;
  v_existing_inv_id uuid;
  v_existing_qty integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 20 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 20';
  END IF;

  IF p_item_id IS NULL OR char_length(trim(p_item_id)) = 0 THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;

  v_is_dm := public.is_campaign_dm(p_campaign_id);

  SELECT c.shop_open
  INTO v_shop_open
  FROM public.campaigns c
  WHERE c.id = p_campaign_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign not found';
  END IF;

  IF NOT v_is_dm AND NOT coalesce(v_shop_open, false) THEN
    RAISE EXCEPTION 'SHOP_CLOSED';
  END IF;

  -- Check Faction Reputation modifier & optional Hostile shop lock
  SELECT NULLIF(cs.story_data->'shop'->>'factionId', '')::uuid
  INTO v_shop_faction_id
  FROM public.campaign_stories cs
  WHERE cs.campaign_id = p_campaign_id;

  IF v_shop_faction_id IS NOT NULL THEN
    SELECT coalesce(f.reputation_tier, 0), coalesce(f.shop_locked, false)
    INTO v_rep_tier, v_shop_locked
    FROM public.factions f
    WHERE f.id = v_shop_faction_id AND f.campaign_id = p_campaign_id;
  ELSE
    SELECT coalesce(f.reputation_tier, 0), coalesce(f.shop_locked, false)
    INTO v_rep_tier, v_shop_locked
    FROM public.factions f
    WHERE f.campaign_id = p_campaign_id
      AND f.is_dm_only = false
      AND (f.reputation_tier <> 0 OR f.shop_locked = true)
    ORDER BY f.shop_locked DESC, abs(f.reputation_tier) DESC, f.updated_at DESC
    LIMIT 1;
  END IF;

  v_rep_tier := coalesce(v_rep_tier, 0);
  v_shop_locked := coalesce(v_shop_locked, false);

  IF NOT v_is_dm AND v_rep_tier <= -2 AND v_shop_locked THEN
    RAISE EXCEPTION 'FACTION_SHOP_LOCKED';
  END IF;

  v_price_mult := CASE v_rep_tier
    WHEN 2 THEN 0.85
    WHEN 1 THEN 0.90
    WHEN -1 THEN 1.15
    WHEN -2 THEN 1.30
    ELSE 1.00
  END;

  SELECT id, owner_id, campaign_id, name, pp, gp, ep, sp, cp
  INTO v_char
  FROM public.characters
  WHERE id = p_character_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Character not found';
  END IF;

  IF v_char.owner_id <> auth.uid() AND NOT v_is_dm THEN
    RAISE EXCEPTION 'Only the character owner or campaign DM can purchase items for this character';
  END IF;

  SELECT (
    v_char.campaign_id = p_campaign_id
    OR EXISTS (
      SELECT 1
      FROM public.campaign_members cm
      WHERE cm.campaign_id = p_campaign_id
        AND cm.character_id = p_character_id
    )
  )
  INTO v_is_in_campaign;

  IF NOT v_is_in_campaign THEN
    RAISE EXCEPTION 'Character does not belong to this campaign';
  END IF;

  SELECT elem
  INTO v_shop_item
  FROM public.campaign_stories cs,
       jsonb_array_elements(coalesce(cs.story_data->'shop'->'items', '[]'::jsonb)) AS elem
  WHERE cs.campaign_id = p_campaign_id
    AND elem->>'id' = trim(p_item_id)
  LIMIT 1;

  IF v_shop_item IS NULL THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;

  v_item_name := coalesce(
    nullif(trim(v_shop_item->>'inventoryName'), ''),
    nullif(trim(v_shop_item->'name'->>'id'), ''),
    nullif(trim(v_shop_item->'name'->>'en'), ''),
    'Shop Item'
  );
  v_category := coalesce(nullif(v_shop_item->>'category', ''), 'gear')::public.item_category;
  v_rarity := coalesce(nullif(v_shop_item->>'rarity', ''), 'common')::public.item_rarity;
  v_weight := greatest(0, coalesce((v_shop_item->>'weight')::numeric, 0));
  v_description := coalesce(
    v_shop_item->'description'->>'id',
    v_shop_item->'description'->>'en',
    ''
  );
  v_cost_cp := coalesce((v_shop_item->>'costCp')::integer, -1);

  IF v_cost_cp < 0 THEN
    RAISE EXCEPTION 'Invalid catalog item cost';
  END IF;

  v_unit_adjusted_cp := CASE
    WHEN v_cost_cp = 0 THEN 0
    ELSE greatest(1, round(v_cost_cp * v_price_mult)::integer)
  END;

  v_total_cost := v_unit_adjusted_cp * p_quantity;
  v_total_cp :=
    coalesce(v_char.pp, 0) * 1000 +
    coalesce(v_char.gp, 0) * 100 +
    coalesce(v_char.ep, 0) * 50 +
    coalesce(v_char.sp, 0) * 10 +
    coalesce(v_char.cp, 0);

  IF v_total_cp < v_total_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_FUNDS';
  END IF;

  v_remaining := v_total_cp - v_total_cost;
  v_new_pp := v_remaining / 1000;
  v_remaining := v_remaining % 1000;
  v_new_gp := v_remaining / 100;
  v_remaining := v_remaining % 100;
  v_new_sp := v_remaining / 10;
  v_new_cp := v_remaining % 10;

  UPDATE public.characters
  SET pp = v_new_pp,
      gp = v_new_gp,
      ep = 0,
      sp = v_new_sp,
      cp = v_new_cp,
      updated_at = now()
  WHERE id = p_character_id;

  SELECT id, quantity
  INTO v_existing_inv_id, v_existing_qty
  FROM public.character_inventory
  WHERE character_id = p_character_id
    AND lower(name) = lower(v_item_name)
  LIMIT 1;

  IF v_existing_inv_id IS NOT NULL THEN
    UPDATE public.character_inventory
    SET quantity = v_existing_qty + p_quantity
    WHERE id = v_existing_inv_id;
  ELSE
    INSERT INTO public.character_inventory (
      character_id,
      name,
      category,
      rarity,
      quantity,
      weight,
      equipped,
      attuned,
      notes
    ) VALUES (
      p_character_id,
      v_item_name,
      v_category,
      v_rarity,
      p_quantity,
      v_weight,
      false,
      false,
      v_description
    );
  END IF;

  RETURN jsonb_build_object(
    'character_name', v_char.name,
    'item_name', v_item_name,
    'quantity', p_quantity,
    'spent_cp', v_total_cost,
    'reputation_tier', v_rep_tier,
    'pp', v_new_pp,
    'gp', v_new_gp,
    'sp', v_new_sp,
    'cp', v_new_cp
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.purchase_shop_item(uuid, uuid, text, integer) TO authenticated;
