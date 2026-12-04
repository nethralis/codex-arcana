-- =============================================================================
-- D&D Companion — Migration 0005: Phase 3 Campaign System & RPG Appearance
-- Adds character appearance_config JSONB, rich session chronicle fields,
-- strictly DM-only session_dm_notes, campaign_notes, and campaign_timeline_events.
-- =============================================================================

-- 1. Structured RPG visual appearance configuration on characters
alter table public.characters
  add column if not exists appearance_config jsonb;

-- 2. Expand campaign_sessions with structured session chronicle fields
alter table public.campaign_sessions
  add column if not exists events text[] not null default '{}',
  add column if not exists decisions text[] not null default '{}',
  add column if not exists npcs_met text[] not null default '{}',
  add column if not exists loot text[] not null default '{}',
  add column if not exists quest_progress text check (quest_progress is null or char_length(quest_progress) <= 4000),
  add column if not exists location_summary text check (location_summary is null or char_length(location_summary) <= 200);

-- 3. Strictly DM-Only Session Notes (isolated table so players can NEVER SELECT)
create table if not exists public.session_dm_notes (
  session_id uuid primary key references public.campaign_sessions (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  private_notes text not null default '' check (char_length(private_notes) <= 20000),
  updated_at timestamptz not null default now()
);

create index if not exists session_dm_notes_campaign_idx
  on public.session_dm_notes (campaign_id);

create trigger session_dm_notes_updated_at
  before update on public.session_dm_notes
  for each row execute function public.set_updated_at();

-- 4. Campaign Notes (supports both party-visible notes and DM-only secret notes)
create table if not exists public.campaign_notes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  category text not null default 'general'
    check (category in ('general', 'lore', 'npc', 'quest', 'secret', 'rules')),
  content text not null default '' check (char_length(content) <= 20000),
  is_dm_only boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists campaign_notes_campaign_idx
  on public.campaign_notes (campaign_id, created_at desc);

create trigger campaign_notes_updated_at
  before update on public.campaign_notes
  for each row execute function public.set_updated_at();

-- 5. Campaign Timeline Events (chronological milestones, party or DM-only)
create table if not exists public.campaign_timeline_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  session_id uuid references public.campaign_sessions (id) on delete set null,
  in_world_date text not null default '' check (char_length(in_world_date) <= 80),
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  is_dm_only boolean not null default false,
  event_date date not null default current_date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists campaign_timeline_campaign_idx
  on public.campaign_timeline_events (campaign_id, event_date desc, created_at desc);

-- =============================================================================
-- Row Level Security — Strict DM vs Player Isolation
-- =============================================================================
alter table public.session_dm_notes enable row level security;
alter table public.campaign_notes enable row level security;
alter table public.campaign_timeline_events enable row level security;

-- session_dm_notes: ONLY campaign DMs can read or write
create policy "dms manage session dm notes" on public.session_dm_notes
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- campaign_notes: members read party notes; only DMs read/write DM-only notes
create policy "members read visible campaign notes" on public.campaign_notes
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "members create party notes and dms create any note" on public.campaign_notes
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "authors or dms update campaign notes" on public.campaign_notes
  for update to authenticated
  using (
    (author_id = auth.uid() or public.is_campaign_dm(campaign_id))
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  )
  with check (
    (author_id = auth.uid() or public.is_campaign_dm(campaign_id))
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "authors or dms delete campaign notes" on public.campaign_notes
  for delete to authenticated
  using (author_id = auth.uid() or public.is_campaign_dm(campaign_id));

-- campaign_timeline_events: members read party events; DMs manage all
create policy "members read visible timeline events" on public.campaign_timeline_events
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "dms manage timeline events" on public.campaign_timeline_events
  for insert to authenticated
  with check (public.is_campaign_dm(campaign_id));

create policy "dms update timeline events" on public.campaign_timeline_events
  for update to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

create policy "dms delete timeline events" on public.campaign_timeline_events
  for delete to authenticated
  using (public.is_campaign_dm(campaign_id));

revoke all on
  public.session_dm_notes,
  public.campaign_notes,
  public.campaign_timeline_events
from anon;
