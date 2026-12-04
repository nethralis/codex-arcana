-- =============================================================================
-- Migration 0090: 2-Way HP/Rest Combat Sync & Atomic Post-Combat Rewards RPC
-- =============================================================================

-- 1. Upgrade apply_party_rest to lock rows (freshest HP/HD) and sync healed HP
--    directly back to active/prep encounter_combatants!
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
  v_summary jsonb := '[]'::jsonb;
  v_skipped_dead jsonb := '[]'::jsonb;
  v_count integer := 0;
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
    select c.id, c.name, c.level, c.ruleset_id, c.hit_die, c.hit_points_current,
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
    for update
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

      -- 2-Way Sync: propagate full Long Rest HP to active/prep encounters
      update public.encounter_combatants ec
      set
        hp_current = v_char.hit_points_max,
        hp_max = v_char.hit_points_max,
        hp_temp = 0,
        death_save_successes = 0,
        death_save_failures = 0
      from public.encounters e
      where ec.encounter_id = e.id
        and ec.character_id = v_char.id
        and e.campaign_id = p_campaign_id
        and e.status <> 'completed';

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

      -- 2-Way Sync: propagate Short Rest HP to active/prep encounters
      update public.encounter_combatants ec
      set
        hp_current = v_next_hp,
        hp_max = v_char.hit_points_max,
        death_save_successes = case when v_next_hp > 0 then 0 else ec.death_save_successes end,
        death_save_failures = case when v_next_hp > 0 then 0 else ec.death_save_failures end
      from public.encounters e
      where ec.encounter_id = e.id
        and ec.character_id = v_char.id
        and e.campaign_id = p_campaign_id
        and e.status <> 'completed';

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

-- 2. Atomic DM-only Post-Combat Rewards RPC (XP, Gold/Coins, & Loot Items)
create or replace function public.distribute_combat_rewards(
  p_encounter_id uuid,
  p_character_ids uuid[],
  p_total_xp integer default 0,
  p_total_gp integer default 0,
  p_total_sp integer default 0,
  p_total_cp integer default 0,
  p_loot_items jsonb default '[]'::jsonb,
  p_complete_encounter boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign_id uuid;
  v_char record;
  v_valid_ids uuid[];
  v_count integer;
  v_xp_each integer;
  v_total_copper bigint;
  v_copper_each bigint;
  v_new_total_cp bigint;
  v_new_pp integer;
  v_new_gp integer;
  v_new_sp integer;
  v_new_cp integer;
  v_rem bigint;
  v_recipients jsonb := '[]'::jsonb;
  v_loot jsonb;
  v_loot_char_id uuid;
  v_loot_name text;
  v_loot_cat public.item_category;
  v_loot_rarity public.item_rarity;
  v_loot_qty integer;
  v_loot_desc text;
  v_existing_inv_id uuid;
  v_existing_qty integer;
  v_loot_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select campaign_id into v_campaign_id
  from public.encounters
  where id = p_encounter_id;

  if v_campaign_id is null then
    raise exception 'Encounter not found';
  end if;

  if not public.is_campaign_dm(v_campaign_id) then
    raise exception 'Only the campaign DM can distribute combat rewards';
  end if;

  if p_total_xp < 0 or p_total_gp < 0 or p_total_sp < 0 or p_total_cp < 0 then
    raise exception 'Reward values cannot be negative';
  end if;

  -- Lock & verify all selected characters belong to this campaign
  select array_agg(c.id)
  into v_valid_ids
  from public.characters c
  where c.id = any(coalesce(p_character_ids, '{}'::uuid[]))
    and (
      c.campaign_id = v_campaign_id
      or c.id in (
        select cm.character_id
        from public.campaign_members cm
        where cm.campaign_id = v_campaign_id
          and cm.character_id is not null
      )
    );

  v_count := coalesce(array_length(v_valid_ids, 1), 0);

  v_total_copper :=
    coalesce(p_total_gp, 0)::bigint * 100 +
    coalesce(p_total_sp, 0)::bigint * 10 +
    coalesce(p_total_cp, 0)::bigint;

  if v_count > 0 then
    v_xp_each := floor(coalesce(p_total_xp, 0)::numeric / v_count)::integer;
    v_copper_each := floor(v_total_copper::numeric / v_count)::bigint;

    for v_char in
      select id, name, experience_points, pp, gp, ep, sp, cp
      from public.characters
      where id = any(v_valid_ids)
      for update
    loop
      v_new_total_cp :=
        coalesce(v_char.pp, 0)::bigint * 1000 +
        coalesce(v_char.gp, 0)::bigint * 100 +
        coalesce(v_char.ep, 0)::bigint * 50 +
        coalesce(v_char.sp, 0)::bigint * 10 +
        coalesce(v_char.cp, 0)::bigint +
        v_copper_each;

      -- Preserve existing platinum, convert newly added copper cleanly into GP/SP/CP
      v_new_pp := coalesce(v_char.pp, 0);
      v_rem := greatest(0, v_new_total_cp - (v_new_pp::bigint * 1000));
      v_new_gp := floor(v_rem / 100.0)::integer;
      v_rem := v_rem - (v_new_gp::bigint * 100);
      v_new_sp := floor(v_rem / 10.0)::integer;
      v_new_cp := (v_rem - (v_new_sp::bigint * 10))::integer;

      update public.characters
      set
        experience_points = least(999999, coalesce(experience_points, 0) + v_xp_each),
        pp = v_new_pp,
        gp = v_new_gp,
        ep = 0,
        sp = v_new_sp,
        cp = v_new_cp
      where id = v_char.id;

      v_recipients := v_recipients || jsonb_build_array(
        jsonb_build_object(
          'id', v_char.id,
          'name', v_char.name,
          'xp_gained', v_xp_each,
          'xp_total', least(999999, coalesce(v_char.experience_points, 0) + v_xp_each),
          'copper_gained', v_copper_each
        )
      );
    end loop;
  else
    v_xp_each := 0;
    v_copper_each := 0;
  end if;

  -- Distribute optional loot items to specific campaign characters
  if p_loot_items is not null and jsonb_typeof(p_loot_items) = 'array' then
    for v_loot in select * from jsonb_array_elements(p_loot_items)
    loop
      v_loot_name := trim(coalesce(v_loot->>'name', ''));
      if v_loot_name = '' then
        continue;
      end if;

      begin
        v_loot_char_id := (v_loot->>'characterId')::uuid;
      exception when others then
        continue;
      end;

      if not exists (
        select 1
        from public.characters c
        where c.id = v_loot_char_id
          and (
            c.campaign_id = v_campaign_id
            or c.id in (
              select cm.character_id
              from public.campaign_members cm
              where cm.campaign_id = v_campaign_id
                and cm.character_id is not null
            )
          )
      ) then
        continue;
      end if;

      begin
        v_loot_cat := coalesce(nullif(v_loot->>'category', ''), 'treasure')::public.item_category;
      exception when others then
        v_loot_cat := 'treasure'::public.item_category;
      end;

      begin
        v_loot_rarity := coalesce(nullif(v_loot->>'rarity', ''), 'common')::public.item_rarity;
      exception when others then
        v_loot_rarity := 'common'::public.item_rarity;
      end;

      v_loot_qty := greatest(1, least(999, coalesce((v_loot->>'quantity')::integer, 1)));
      v_loot_desc := left(coalesce(v_loot->>'description', ''), 1000);

      v_existing_inv_id := null;
      if v_loot_cat not in ('weapon', 'armor', 'shield') then
        select id, quantity
        into v_existing_inv_id, v_existing_qty
        from public.character_inventory
        where character_id = v_loot_char_id
          and lower(name) = lower(v_loot_name)
          and equipped = false
        limit 1;
      end if;

      if v_existing_inv_id is not null then
        update public.character_inventory
        set quantity = least(9999, v_existing_qty + v_loot_qty)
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
          v_loot_char_id,
          left(v_loot_name, 140),
          v_loot_cat,
          v_loot_rarity,
          v_loot_qty,
          0,
          false,
          v_loot_desc
        );
      end if;

      v_loot_count := v_loot_count + 1;
    end loop;
  end if;

  if p_complete_encounter then
    update public.encounters
    set status = 'completed'
    where id = p_encounter_id;
  end if;

  return jsonb_build_object(
    'campaign_id', v_campaign_id,
    'recipient_count', v_count,
    'xp_each', v_xp_each,
    'copper_each', v_copper_each,
    'loot_count', v_loot_count,
    'recipients', v_recipients
  );
end;
$$;

grant execute on function public.distribute_combat_rewards(uuid, uuid[], integer, integer, integer, integer, jsonb, boolean) to authenticated;
