-- Targeted Party Rest (p_character_ids) & Targeted Live Handouts (target_user_ids)

-- 1. Add target_user_ids to public.campaign_handouts (NULL = all campaign members)
alter table public.campaign_handouts
  add column if not exists target_user_ids uuid[] default null;

-- Update SELECT RLS policy so players ONLY see handouts targeted to everyone (NULL)
-- or explicitly including their own auth.uid(); DM always sees all handouts.
drop policy if exists "campaign_handouts_select_member" on public.campaign_handouts;

create policy "campaign_handouts_select_member"
  on public.campaign_handouts
  for select
  to authenticated
  using (
    public.is_campaign_dm(campaign_id)
    or (
      public.is_campaign_member(campaign_id)
      and (target_user_ids is null or auth.uid() = any(target_user_ids))
    )
  );

-- 2. Upgrade apply_party_rest RPC to accept optional p_character_ids uuid[] default null
-- Drop previous 2-arg overload so PostgREST resolves cleanly without ambiguity
drop function if exists public.apply_party_rest(uuid, text);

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
    select distinct c.id, c.name, c.level, c.hit_die, c.hit_points_current,
      c.hit_points_max, c.hit_dice_used, c.spellcaster_progression, c.spell_slots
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

grant execute on function public.apply_party_rest(uuid, text, uuid[]) to authenticated;
