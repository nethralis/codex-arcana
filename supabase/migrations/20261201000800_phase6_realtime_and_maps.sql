-- =============================================================================
-- D&D Companion — Migration 0008: Phase 6 Realtime Sync & Custom World Maps
-- 1. Adds world_map_path on public.campaigns + world-maps Storage bucket
-- 2. Enables Supabase Realtime (postgres_changes) for live Combat & Dice sync
-- =============================================================================

-- 1. Custom campaign world map image URL/path
alter table public.campaigns
  add column if not exists world_map_path text
    check (world_map_path is null or char_length(world_map_path) <= 1000);

-- 2. Storage bucket for DM-uploaded campaign world maps (up to 10 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'world-maps',
  'world-maps',
  true,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

create policy "users upload world maps to their own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'world-maps'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users update their own world maps" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'world-maps'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users delete their own world maps" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'world-maps'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Enable Supabase Realtime publication for live Combat Tracker & Dice Feed
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'encounters'
    ) then
      alter publication supabase_realtime add table public.encounters;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'encounter_combatants'
    ) then
      alter publication supabase_realtime add table public.encounter_combatants;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'dice_rolls'
    ) then
      alter publication supabase_realtime add table public.dice_rolls;
    end if;
  end if;
end
$$;
