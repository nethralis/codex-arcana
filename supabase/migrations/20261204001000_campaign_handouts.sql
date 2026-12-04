-- Live DM-to-Player Visual Handout Projection ("Tampilkan ke Pemain")
-- Strictly stores only player-safe visual metadata (no DM notes, no secret pins).

create table if not exists public.campaign_handouts (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  presented_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  kind text not null default 'scene' check (kind in ('scene', 'portrait', 'map')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  dismissed_at timestamptz
);

create index if not exists campaign_handouts_campaign_active_idx
  on public.campaign_handouts (campaign_id, is_active, created_at desc);

alter table public.campaign_handouts enable row level security;

-- All members of the campaign can read handouts for their campaign
create policy "campaign_handouts_select_member"
  on public.campaign_handouts
  for select
  using (public.is_campaign_member(campaign_id));

-- Only the campaign DM can project, update, or dismiss handouts
create policy "campaign_handouts_insert_dm"
  on public.campaign_handouts
  for insert
  with check (
    public.is_campaign_dm(campaign_id)
    and presented_by = auth.uid()
  );

create policy "campaign_handouts_update_dm"
  on public.campaign_handouts
  for update
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

create policy "campaign_handouts_delete_dm"
  on public.campaign_handouts
  for delete
  using (public.is_campaign_dm(campaign_id));

-- Enable Supabase Realtime so handouts pop up live on all players' screens
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'campaign_handouts'
  ) then
    alter publication supabase_realtime add table public.campaign_handouts;
  end if;
end $$;
