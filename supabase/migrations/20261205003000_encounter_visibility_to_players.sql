-- =============================================================================
-- v1.7.0: Per-Encounter Player Visibility Control (`is_visible_to_players`)
-- Prevents prep-phase encounter spoilers while allowing DM to explicitly open
-- Formation Phase ("Buka Formasi ke Pemain") for a prep encounter.
-- Hidden monsters (`is_hidden = true`) always remain invisible to players.
-- =============================================================================

alter table public.encounters
  add column if not exists is_visible_to_players boolean not null default false;

drop policy if exists "members read visible encounters" on public.encounters;
create policy "members read visible encounters" on public.encounters
  for select to authenticated
  using (
    public.is_campaign_dm(campaign_id)
    or (
      public.is_campaign_member(campaign_id)
      and (
        status in ('active', 'completed')
        or (status = 'prep' and is_visible_to_players = true)
      )
    )
  );

drop policy if exists "members read visible combatants" on public.encounter_combatants;
create policy "members read visible combatants" on public.encounter_combatants
  for select to authenticated
  using (
    public.is_campaign_dm(campaign_id)
    or (
      public.is_campaign_member(campaign_id)
      and not is_hidden
      and exists (
        select 1 from public.encounters e
        where e.id = encounter_id
          and (
            e.status in ('active', 'completed')
            or (e.status = 'prep' and e.is_visible_to_players = true)
          )
      )
    )
  );
