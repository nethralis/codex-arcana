-- Story Reader Tabletop RPG Experience Upgrade:
-- 1. Allow 'item' handouts in public.campaign_handouts
-- 2. DM Story Progress (Auto-Bookmark + Chapter Objective Checklist)
-- 3. Permission-checked Party Short/Long Rest RPC
-- 4. Permission-checked Village/Tavern Shop Purchase RPC (auto Gold deduction + Inventory insert)

-- 1. Extend campaign_handouts.kind to include 'item'
alter table public.campaign_handouts
  drop constraint if exists campaign_handouts_kind_check;

alter table public.campaign_handouts
  add constraint campaign_handouts_kind_check
  check (kind in ('scene', 'portrait', 'map', 'item'));

-- 2. Campaign Story Progress (DM-Only auto-bookmark & objective checklists)
create table if not exists public.campaign_story_progress (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  pack_id text not null,
  last_scene_id text,
  completed_objectives jsonb not null default '[]'::jsonb,
  read_scenes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (campaign_id, pack_id)
);

alter table public.campaign_story_progress enable row level security;

create policy "campaign_story_progress_dm_select"
  on public.campaign_story_progress
  for select
  to authenticated
  using (public.is_campaign_dm(campaign_id));

create policy "campaign_story_progress_dm_insert"
  on public.campaign_story_progress
  for insert
  to authenticated
  with check (public.is_campaign_dm(campaign_id));

create policy "campaign_story_progress_dm_update"
  on public.campaign_story_progress
  for update
  to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

create policy "campaign_story_progress_dm_delete"
  on public.campaign_story_progress
  for delete
  to authenticated
  using (public.is_campaign_dm(campaign_id));

drop trigger if exists campaign_story_progress_updated_at on public.campaign_story_progress;
create trigger campaign_story_progress_updated_at
  before update on public.campaign_story_progress
  for each row execute function public.set_updated_at();

-- 3. Party Short Rest / Long Rest RPC (DM-Only)
create or replace function public.apply_party_rest(
  p_campaign_id uuid,
  p_rest_type text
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

  for v_char in
    select distinct c.id, c.name, c.level, c.hit_die, c.hit_points_current,
      c.hit_points_max, c.hit_dice_used, c.spellcaster_progression, c.spell_slots
    from public.characters c
    where c.campaign_id = p_campaign_id
       or c.id in (
         select cm.character_id
         from public.campaign_members cm
         where cm.campaign_id = p_campaign_id
           and cm.character_id is not null
       )
  loop
    v_count := v_count + 1;

    if p_rest_type = 'long' then
      v_recovered_hd := greatest(1, floor(v_char.level / 2.0)::integer);
      v_next_hd_used := greatest(0, coalesce(v_char.hit_dice_used, 0) - v_recovered_hd);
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
          'healed', greatest(0, v_char.hit_points_max - v_char.hit_points_current)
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
          'healed', v_heal
        )
      );
    end if;
  end loop;

  return jsonb_build_object(
    'rested_count', v_count,
    'rest_type', p_rest_type,
    'characters', v_summary
  );
end;
$$;

grant execute on function public.apply_party_rest(uuid, text) to authenticated;

-- 4. Village / Tavern Shop Purchase RPC (Character owner OR Campaign DM)
create or replace function public.purchase_shop_item(
  p_campaign_id uuid,
  p_character_id uuid,
  p_item_name text,
  p_category public.item_category,
  p_rarity public.item_rarity,
  p_weight numeric,
  p_description text,
  p_cost_cp integer,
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
  v_is_in_campaign boolean;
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

  if p_quantity < 1 or p_quantity > 99 then
    raise exception 'Quantity must be between 1 and 99';
  end if;

  if p_cost_cp < 0 then
    raise exception 'Item cost cannot be negative';
  end if;

  select id, owner_id, campaign_id, name, pp, gp, ep, sp, cp
  into v_char
  from public.characters
  where id = p_character_id;

  if not found then
    raise exception 'Character not found';
  end if;

  v_is_dm := public.is_campaign_dm(p_campaign_id);

  if v_char.owner_id <> auth.uid() and not v_is_dm then
    raise exception 'Only the character owner or campaign DM can purchase items for this character';
  end if;

  select exists (
    select 1
    from public.campaign_members cm
    where cm.campaign_id = p_campaign_id
      and (cm.character_id = p_character_id or cm.user_id = v_char.owner_id)
  ) or v_char.campaign_id = p_campaign_id
  into v_is_in_campaign;

  if not v_is_in_campaign then
    raise exception 'Character does not belong to this campaign';
  end if;

  v_total_cost := p_cost_cp * p_quantity;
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
  if p_category not in ('weapon', 'armor', 'shield') then
    select id, quantity
    into v_existing_inv_id, v_existing_qty
    from public.character_inventory
    where character_id = p_character_id
      and lower(name) = lower(trim(p_item_name))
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
      trim(p_item_name),
      p_category,
      p_rarity,
      p_quantity,
      greatest(0, coalesce(p_weight, 0)),
      false,
      coalesce(p_description, '')
    );
  end if;

  return jsonb_build_object(
    'character_name', v_char.name,
    'item_name', trim(p_item_name),
    'quantity', p_quantity,
    'spent_cp', v_total_cost,
    'pp', v_new_pp,
    'gp', v_new_gp,
    'sp', v_new_sp,
    'cp', v_new_cp
  );
end;
$$;

grant execute on function public.purchase_shop_item(
  uuid, uuid, text, public.item_category, public.item_rarity, numeric, text, integer, integer
) to authenticated;
