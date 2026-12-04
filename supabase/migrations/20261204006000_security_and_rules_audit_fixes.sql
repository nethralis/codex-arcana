-- =============================================================================
-- Security (Anti-Cheat) & D&D 5e Rules Audit Fixes
-- 1. DM-triggered shop (campaigns.shop_open) + authoritative, FOR UPDATE locked purchase_shop_item RPC
-- 2. DM-assigned roll_mode on skill_check_requests + zero-leak skill_check_request_secrets table
-- 3. apply_party_rest: 2024 Long Rest full Hit Dice recovery + never resurrect dead characters
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. DM-Triggered Shop Control & Authoritative purchase_shop_item RPC
-- -----------------------------------------------------------------------------
alter table public.campaigns
  add column if not exists shop_open boolean not null default false;

create or replace function public.get_campaign_shop(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop jsonb;
  v_shop_open boolean;
  v_is_dm boolean;
begin
  if auth.uid() is null then
    return null;
  end if;

  if not public.is_campaign_member(p_campaign_id) then
    return null;
  end if;

  v_is_dm := public.is_campaign_dm(p_campaign_id);

  select c.shop_open
  into v_shop_open
  from public.campaigns c
  where c.id = p_campaign_id;

  -- Players can only access the shop when the DM explicitly opens it
  if not v_is_dm and not coalesce(v_shop_open, false) then
    return null;
  end if;

  select cs.story_data->'shop'
  into v_shop
  from public.campaign_stories cs
  where cs.campaign_id = p_campaign_id;

  return v_shop;
end;
$$;

grant execute on function public.get_campaign_shop(uuid) to authenticated;

-- Drop legacy 9-argument overload that trusted client-supplied p_cost_cp & item fields!
drop function if exists public.purchase_shop_item(
  uuid, uuid, text, public.item_category, public.item_rarity, numeric, text, integer, integer
);

create or replace function public.purchase_shop_item(
  p_campaign_id uuid,
  p_character_id uuid,
  p_item_id text,
  p_quantity integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_char record;
  v_is_dm boolean;
  v_shop_open boolean;
  v_is_in_campaign boolean;
  v_shop_item jsonb;
  v_item_name text;
  v_category public.item_category;
  v_rarity public.item_rarity;
  v_weight numeric;
  v_description text;
  v_cost_cp integer;
  v_total_cost integer;
  v_total_cp integer;
  v_remaining integer;
  v_new_pp integer;
  v_new_gp integer;
  v_new_sp integer;
  v_new_cp integer;
  v_existing_inv_id uuid;
  v_existing_qty integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Quantity must be between 1 and 20';
  end if;

  if p_item_id is null or char_length(trim(p_item_id)) = 0 then
    raise exception 'ITEM_NOT_FOUND';
  end if;

  v_is_dm := public.is_campaign_dm(p_campaign_id);

  select c.shop_open
  into v_shop_open
  from public.campaigns c
  where c.id = p_campaign_id;

  if not found then
    raise exception 'Campaign not found';
  end if;

  -- Non-DM players may only buy while the DM has opened the shop
  if not v_is_dm and not coalesce(v_shop_open, false) then
    raise exception 'SHOP_CLOSED';
  end if;

  -- Lock the character row atomically (FOR UPDATE) to prevent rapid double-spend race conditions
  select id, owner_id, campaign_id, name, pp, gp, ep, sp, cp
  into v_char
  from public.characters
  where id = p_character_id
  for update;

  if not found then
    raise exception 'Character not found';
  end if;

  if v_char.owner_id <> auth.uid() and not v_is_dm then
    raise exception 'Only the character owner or campaign DM can purchase items for this character';
  end if;

  -- Strict character-level campaign membership check (no cross-campaign character loophole)
  select (
    v_char.campaign_id = p_campaign_id
    or exists (
      select 1
      from public.campaign_members cm
      where cm.campaign_id = p_campaign_id
        and cm.character_id = p_character_id
    )
  )
  into v_is_in_campaign;

  if not v_is_in_campaign then
    raise exception 'Character does not belong to this campaign';
  end if;

  -- Authoritatively look up item & price from the campaign's persisted shop catalog (never trust client price!)
  select elem
  into v_shop_item
  from public.campaign_stories cs,
       jsonb_array_elements(coalesce(cs.story_data->'shop'->'items', '[]'::jsonb)) as elem
  where cs.campaign_id = p_campaign_id
    and elem->>'id' = trim(p_item_id)
  limit 1;

  if v_shop_item is null then
    raise exception 'ITEM_NOT_FOUND';
  end if;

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

  if v_cost_cp < 0 then
    raise exception 'Invalid catalog item cost';
  end if;

  v_total_cost := v_cost_cp * p_quantity;
  v_total_cp :=
    coalesce(v_char.pp, 0) * 1000 +
    coalesce(v_char.gp, 0) * 100 +
    coalesce(v_char.ep, 0) * 50 +
    coalesce(v_char.sp, 0) * 10 +
    coalesce(v_char.cp, 0);

  if v_total_cp < v_total_cost then
    raise exception 'INSUFFICIENT_FUNDS';
  end if;

  v_remaining := v_total_cp - v_total_cost;
  v_new_pp := least(coalesce(v_char.pp, 0), floor(v_remaining / 1000.0)::integer);
  v_remaining := v_remaining - (v_new_pp * 1000);
  v_new_gp := floor(v_remaining / 100.0)::integer;
  v_remaining := v_remaining - (v_new_gp * 100);
  v_new_sp := floor(v_remaining / 10.0)::integer;
  v_new_cp := v_remaining - (v_new_sp * 10);

  update public.characters
  set
    pp = v_new_pp,
    gp = v_new_gp,
    ep = 0,
    sp = v_new_sp,
    cp = v_new_cp
  where id = p_character_id;

  -- Stack consumable/gear/tool/treasure/custom items cleanly
  if v_category not in ('weapon', 'armor', 'shield') then
    select id, quantity
    into v_existing_inv_id, v_existing_qty
    from public.character_inventory
    where character_id = p_character_id
      and lower(name) = lower(v_item_name)
      and equipped = false
    limit 1;
  end if;

  if v_existing_inv_id is not null then
    update public.character_inventory
    set quantity = least(9999, v_existing_qty + p_quantity)
    where id = v_existing_inv_id;
  else
    insert into public.character_inventory (
      character_id,
      name,
      category,
      rarity,
      quantity,
      weight,
      equipped,
      description
    ) values (
      p_character_id,
      v_item_name,
      v_category,
      v_rarity,
      p_quantity,
      v_weight,
      false,
      v_description
    );
  end if;

  return jsonb_build_object(
    'character_name', v_char.name,
    'item_name', v_item_name,
    'quantity', p_quantity,
    'spent_cp', v_total_cost,
    'pp', v_new_pp,
    'gp', v_new_gp,
    'sp', v_new_sp,
    'cp', v_new_cp
  );
end;
$$;

grant execute on function public.purchase_shop_item(uuid, uuid, text, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Skill Check Requests: DM-controlled roll_mode + Strictly Isolated Secret DC
-- -----------------------------------------------------------------------------
alter table public.skill_check_requests
  add column if not exists roll_mode text not null default 'normal';

alter table public.skill_check_requests
  drop constraint if exists skill_check_requests_roll_mode_check;

alter table public.skill_check_requests
  add constraint skill_check_requests_roll_mode_check
  check (roll_mode in ('normal', 'advantage', 'disadvantage'));

-- DM-only companion table for secret DCs (never exposed via member RLS or Realtime!)
create table if not exists public.skill_check_request_secrets (
  request_id uuid primary key references public.skill_check_requests(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  secret_dc integer not null check (secret_dc >= 1 and secret_dc <= 40),
  created_at timestamptz not null default now()
);

create index if not exists skill_check_request_secrets_campaign_idx
  on public.skill_check_request_secrets (campaign_id);

alter table public.skill_check_request_secrets enable row level security;
revoke all on public.skill_check_request_secrets from anon;

drop policy if exists "dms manage skill check secrets" on public.skill_check_request_secrets;
create policy "dms manage skill check secrets"
  on public.skill_check_request_secrets
  for all
  to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Migrate any existing hidden DCs into the DM-only secrets table and null out the public dc column
insert into public.skill_check_request_secrets (request_id, campaign_id, secret_dc)
select id, campaign_id, dc
from public.skill_check_requests
where hide_dc = true and dc is not null
on conflict (request_id) do nothing;

update public.skill_check_requests
set dc = null
where hide_dc = true and dc is not null;

-- Physical DB invariant: a row with hide_dc = true can NEVER store a non-null dc in the member-readable table
alter table public.skill_check_requests
  drop constraint if exists skill_check_requests_hide_dc_invariant;

alter table public.skill_check_requests
  add constraint skill_check_requests_hide_dc_invariant
  check (not hide_dc or dc is null);

-- -----------------------------------------------------------------------------
-- 3. apply_party_rest: 2024 Full Hit Dice Recovery & Skip Dead Characters
-- -----------------------------------------------------------------------------
create or replace function public.apply_party_rest(
  p_campaign_id uuid,
  p_rest_type text,
  p_character_ids uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_char record;
  v_con integer;
  v_con_mod integer;
  v_heal integer;
  v_next_hp integer;
  v_next_hd_used integer;
  v_recovered_hd integer;
  v_new_slots jsonb;
  v_key text;
  v_pool jsonb;
  v_count integer := 0;
  v_summary jsonb := '[]'::jsonb;
  v_skipped_dead jsonb := '[]'::jsonb;
  v_filter_active boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_campaign_dm(p_campaign_id) then
    raise exception 'Only the campaign DM can trigger a party rest';
  end if;

  if p_rest_type not in ('short', 'long') then
    raise exception 'Invalid rest type: %', p_rest_type;
  end if;

  v_filter_active := (p_character_ids is not null and coalesce(array_length(p_character_ids, 1), 0) > 0);

  for v_char in
    select distinct c.id, c.name, c.level, c.ruleset_id, c.hit_die, c.hit_points_current,
      c.hit_points_max, c.hit_dice_used, c.death_save_failures, c.spellcaster_progression, c.spell_slots
    from public.characters c
    where (
      c.campaign_id = p_campaign_id
      or c.id in (
        select cm.character_id
        from public.campaign_members cm
        where cm.campaign_id = p_campaign_id
          and cm.character_id is not null
      )
    )
    and (not v_filter_active or c.id = any(p_character_ids))
  loop
    -- Never resurrect dead characters (0 HP and >= 3 death save failures) via Short/Long Rest!
    if coalesce(v_char.hit_points_current, 0) <= 0 and coalesce(v_char.death_save_failures, 0) >= 3 then
      v_skipped_dead := v_skipped_dead || jsonb_build_array(
        jsonb_build_object(
          'id', v_char.id,
          'name', v_char.name,
          'reason', 'dead'
        )
      );
      continue;
    end if;

    v_count := v_count + 1;

    if p_rest_type = 'long' then
      -- 2024 rules (SRD 5.2): Long Rest restores ALL spent Hit Dice!
      -- 2014 rules (SRD 5.1): Long Rest restores up to half total Hit Dice (min 1).
      if v_char.ruleset_id = 'dnd5e-2024' then
        v_next_hd_used := 0;
      else
        v_recovered_hd := greatest(1, floor(v_char.level / 2.0)::integer);
        v_next_hd_used := greatest(0, coalesce(v_char.hit_dice_used, 0) - v_recovered_hd);
      end if;

      v_new_slots := '{}'::jsonb;
      if v_char.spell_slots is not null and jsonb_typeof(v_char.spell_slots) = 'object' then
        for v_key, v_pool in select * from jsonb_each(v_char.spell_slots)
        loop
          if jsonb_typeof(v_pool) = 'object' and (v_pool ? 'max') then
            v_new_slots := v_new_slots || jsonb_build_object(
              v_key,
              jsonb_build_object('max', (v_pool->>'max')::integer, 'used', 0)
            );
          end if;
        end loop;
      end if;

      update public.characters
      set
        hit_points_current = v_char.hit_points_max,
        hit_points_temp = 0,
        hit_dice_used = v_next_hd_used,
        spell_slots = v_new_slots,
        death_save_successes = 0,
        death_save_failures = 0
      where id = v_char.id;

      v_summary := v_summary || jsonb_build_array(
        jsonb_build_object(
          'id', v_char.id,
          'name', v_char.name,
          'hp', v_char.hit_points_max,
          'hp_max', v_char.hit_points_max,
          'healed', greatest(0, v_char.hit_points_max - v_char.hit_points_current),
          'hit_dice_used', v_next_hd_used
        )
      );
    else
      -- Short Rest: spend 1 available Hit Die if wounded + refresh Pact Magic slots
      select coalesce(ca.con, 10) into v_con
      from public.character_abilities ca
      where ca.character_id = v_char.id;

      v_con := coalesce(v_con, 10);
      v_con_mod := floor((v_con - 10) / 2.0)::integer;
      v_heal := 0;
      v_next_hp := v_char.hit_points_current;
      v_next_hd_used := coalesce(v_char.hit_dice_used, 0);

      if v_char.hit_points_current < v_char.hit_points_max and v_next_hd_used < v_char.level then
        v_heal := greatest(1, floor(coalesce(v_char.hit_die, 8) / 2.0)::integer + 1 + v_con_mod);
        v_next_hp := least(v_char.hit_points_max, v_char.hit_points_current + v_heal);
        v_heal := v_next_hp - v_char.hit_points_current;
        v_next_hd_used := v_next_hd_used + 1;
      end if;

      v_new_slots := coalesce(v_char.spell_slots, '{}'::jsonb);
      if v_char.spellcaster_progression = 'pact' and jsonb_typeof(v_new_slots) = 'object' then
        v_new_slots := '{}'::jsonb;
        for v_key, v_pool in select * from jsonb_each(v_char.spell_slots)
        loop
          if jsonb_typeof(v_pool) = 'object' and (v_pool ? 'max') then
            v_new_slots := v_new_slots || jsonb_build_object(
              v_key,
              jsonb_build_object('max', (v_pool->>'max')::integer, 'used', 0)
            );
          end if;
        end loop;
      end if;

      update public.characters
      set
        hit_points_current = v_next_hp,
        hit_dice_used = v_next_hd_used,
        spell_slots = v_new_slots,
        death_save_successes = case when v_next_hp > 0 then 0 else death_save_successes end,
        death_save_failures = case when v_next_hp > 0 then 0 else death_save_failures end
      where id = v_char.id;

      v_summary := v_summary || jsonb_build_array(
        jsonb_build_object(
          'id', v_char.id,
          'name', v_char.name,
          'hp', v_next_hp,
          'hp_max', v_char.hit_points_max,
          'healed', v_heal,
          'hit_dice_used', v_next_hd_used
        )
      );
    end if;
  end loop;

  return jsonb_build_object(
    'rested_count', v_count,
    'rest_type', p_rest_type,
    'characters', v_summary,
    'skipped_dead', v_skipped_dead
  );
end;
$$;

grant execute on function public.apply_party_rest(uuid, text, uuid[]) to authenticated;
