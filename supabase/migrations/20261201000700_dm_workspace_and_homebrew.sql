-- =============================================================================
-- D&D Companion — Migration 0007: Phase 5 DM Workspace & Homebrew Workshop
-- Adds hierarchical Locations, Factions, NPCs + strictly DM-only npc_dm_secrets,
-- Quests + Quest Objectives, and isolated Homebrew Content authoring.
-- =============================================================================

-- 1. Hierarchical World Locations (with normalized 0..100 atlas pin coordinates)
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  parent_location_id uuid references public.locations (id) on delete set null,
  name text not null check (char_length(name) between 1 and 140),
  location_type text not null default 'region'
    check (location_type in (
      'continent', 'kingdom', 'region', 'city', 'town',
      'village', 'dungeon', 'tavern', 'landmark', 'wilderness', 'plane'
    )),
  summary text not null default '' check (char_length(summary) <= 4000),
  lore text not null default '' check (char_length(lore) <= 20000),
  map_x numeric(5, 2) check (map_x is null or (map_x >= 0 and map_x <= 100)),
  map_y numeric(5, 2) check (map_y is null or (map_y >= 0 and map_y <= 100)),
  image_path text,
  is_dm_only boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists locations_campaign_idx
  on public.locations (campaign_id, name);
create index if not exists locations_parent_idx
  on public.locations (parent_location_id);

create trigger locations_updated_at
  before update on public.locations
  for each row execute function public.set_updated_at();

-- 2. Factions & Organizations
create table if not exists public.factions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  headquarters_location_id uuid references public.locations (id) on delete set null,
  name text not null check (char_length(name) between 1 and 140),
  alignment text not null default '' check (char_length(alignment) <= 40),
  standing text not null default 'neutral'
    check (standing in ('allied', 'friendly', 'neutral', 'wary', 'hostile')),
  goals text not null default '' check (char_length(goals) <= 4000),
  description text not null default '' check (char_length(description) <= 12000),
  is_dm_only boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists factions_campaign_idx
  on public.factions (campaign_id, name);

create trigger factions_updated_at
  before update on public.factions
  for each row execute function public.set_updated_at();

-- 3. NPCs (party-visible metadata) + strictly isolated DM-only secrets table
create table if not exists public.npcs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  location_id uuid references public.locations (id) on delete set null,
  faction_id uuid references public.factions (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  title_role text not null default '' check (char_length(title_role) <= 120),
  species text not null default '' check (char_length(species) <= 60),
  alignment text not null default '' check (char_length(alignment) <= 40),
  disposition text not null default 'neutral'
    check (disposition in ('ally', 'friendly', 'neutral', 'suspicious', 'hostile', 'deceased')),
  appearance text not null default '' check (char_length(appearance) <= 2000),
  personality text not null default '' check (char_length(personality) <= 2000),
  motivation text not null default '' check (char_length(motivation) <= 2000),
  portrait_url text,
  is_dm_only boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists npcs_campaign_idx
  on public.npcs (campaign_id, name);

create trigger npcs_updated_at
  before update on public.npcs
  for each row execute function public.set_updated_at();

create table if not exists public.npc_dm_secrets (
  npc_id uuid primary key references public.npcs (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  secrets text not null default '' check (char_length(secrets) <= 20000),
  plot_hooks text not null default '' check (char_length(plot_hooks) <= 10000),
  statblock_notes text not null default '' check (char_length(statblock_notes) <= 4000),
  updated_at timestamptz not null default now()
);

create index if not exists npc_dm_secrets_campaign_idx
  on public.npc_dm_secrets (campaign_id);

create trigger npc_dm_secrets_updated_at
  before update on public.npc_dm_secrets
  for each row execute function public.set_updated_at();

-- 4. Quests & Quest Objectives
create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  quest_giver_npc_id uuid references public.npcs (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  summary text not null default '' check (char_length(summary) <= 8000),
  status text not null default 'active'
    check (status in ('available', 'active', 'completed', 'failed')),
  priority text not null default 'main'
    check (priority in ('main', 'side', 'personal', 'urgent')),
  reward_summary text not null default '' check (char_length(reward_summary) <= 1000),
  is_dm_only boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quests_campaign_idx
  on public.quests (campaign_id, status, updated_at desc);

create trigger quests_updated_at
  before update on public.quests
  for each row execute function public.set_updated_at();

create table if not exists public.quest_objectives (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists quest_objectives_quest_idx
  on public.quest_objectives (quest_id, sort_order, created_at);

-- 5. Homebrew Workshop Content (strictly tagged under source_id = 'homebrew')
create table if not exists public.homebrew_content (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id),
  source_id text not null default 'homebrew'
    references public.content_sources (id)
    check (source_id = 'homebrew'),
  category text not null
    check (category in (
      'class', 'subclass', 'species', 'background',
      'spell', 'monster', 'item', 'feat', 'rule'
    )),
  name text not null check (char_length(name) between 1 and 140),
  summary text not null default '' check (char_length(summary) <= 2000),
  body text not null default '' check (char_length(body) <= 30000),
  visibility text not null default 'private'
    check (visibility in ('private', 'campaign', 'shared')),
  tags text[] not null default '{}',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists homebrew_content_owner_idx
  on public.homebrew_content (owner_id, updated_at desc);
create index if not exists homebrew_content_campaign_idx
  on public.homebrew_content (campaign_id, category);
create index if not exists homebrew_content_visibility_idx
  on public.homebrew_content (visibility, category);

create trigger homebrew_content_updated_at
  before update on public.homebrew_content
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Row Level Security — Strict DM vs Player & Homebrew Visibility Isolation
-- =============================================================================
alter table public.locations enable row level security;
alter table public.factions enable row level security;
alter table public.npcs enable row level security;
alter table public.npc_dm_secrets enable row level security;
alter table public.quests enable row level security;
alter table public.quest_objectives enable row level security;
alter table public.homebrew_content enable row level security;

-- Locations
create policy "members read visible locations" on public.locations
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "dms manage locations" on public.locations
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Factions
create policy "members read visible factions" on public.factions
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "dms manage factions" on public.factions
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- NPCs
create policy "members read visible npcs" on public.npcs
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "dms manage npcs" on public.npcs
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- NPC DM Secrets (strictly DM-only)
create policy "dms manage npc dm secrets" on public.npc_dm_secrets
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Quests
create policy "members read visible quests" on public.quests
  for select to authenticated
  using (
    public.is_campaign_member(campaign_id)
    and (not is_dm_only or public.is_campaign_dm(campaign_id))
  );

create policy "dms manage quests" on public.quests
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Quest Objectives (inherits parent quest DM-only visibility)
create policy "members read visible quest objectives" on public.quest_objectives
  for select to authenticated
  using (
    exists (
      select 1
      from public.quests q
      where q.id = quest_objectives.quest_id
        and public.is_campaign_member(q.campaign_id)
        and (not q.is_dm_only or public.is_campaign_dm(q.campaign_id))
    )
  );

create policy "dms manage quest objectives" on public.quest_objectives
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Homebrew Content
create policy "users read permitted homebrew" on public.homebrew_content
  for select to authenticated
  using (
    owner_id = auth.uid()
    or visibility = 'shared'
    or (
      visibility = 'campaign'
      and campaign_id is not null
      and public.is_campaign_member(campaign_id)
    )
  );

create policy "users create own homebrew" on public.homebrew_content
  for insert to authenticated
  with check (
    owner_id = auth.uid()
    and source_id = 'homebrew'
    and (campaign_id is null or public.is_campaign_member(campaign_id))
  );

create policy "owners update own homebrew" on public.homebrew_content
  for update to authenticated
  using (owner_id = auth.uid())
  with check (
    owner_id = auth.uid()
    and source_id = 'homebrew'
    and (campaign_id is null or public.is_campaign_member(campaign_id))
  );

create policy "owners delete own homebrew" on public.homebrew_content
  for delete to authenticated
  using (owner_id = auth.uid());

revoke all on
  public.locations,
  public.factions,
  public.npcs,
  public.npc_dm_secrets,
  public.quests,
  public.quest_objectives,
  public.homebrew_content
from anon;
