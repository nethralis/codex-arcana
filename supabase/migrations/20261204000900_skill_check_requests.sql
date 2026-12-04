-- =============================================================================
-- D&D Companion — Migration 0009: DM-Approved Real-Time Skill Check Requests
-- 1. Creates public.skill_check_requests with strict RLS policies
-- 2. Enables Supabase Realtime publication for live Player & DM updates
-- =============================================================================

create table if not exists public.skill_check_requests (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  target_user_id uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  check_type text not null check (check_type in ('skill', 'saving_throw', 'ability')),
  skill_key text not null check (char_length(trim(skill_key)) between 2 and 40),
  label text not null check (char_length(trim(label)) between 2 and 80),
  dc integer check (dc is null or (dc >= 1 and dc <= 40)),
  hide_dc boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'completed', 'cancelled')),
  roll_total integer,
  roll_breakdown text check (roll_breakdown is null or char_length(roll_breakdown) <= 200),
  is_success boolean,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists skill_check_requests_campaign_idx
  on public.skill_check_requests (campaign_id, created_at desc);

create index if not exists skill_check_requests_target_status_idx
  on public.skill_check_requests (target_user_id, status, created_at desc);

alter table public.skill_check_requests enable row level security;

revoke all on public.skill_check_requests from anon;

-- Campaign DMs can create, read, update, and cancel skill check requests
create policy "dms manage skill check requests" on public.skill_check_requests
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Campaign members can read requests in their campaign
-- Note: Server loaders & actions strip `dc` for non-DMs whenever hide_dc = true,
-- and players cannot directly INSERT/UPDATE/DELETE rows (rolling runs server-side via CSPRNG).
create policy "members read campaign skill check requests" on public.skill_check_requests
  for select to authenticated
  using (public.is_campaign_member(campaign_id));

-- Enable Supabase Realtime publication for live Skill Check push notifications
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'skill_check_requests'
    ) then
      alter publication supabase_realtime add table public.skill_check_requests;
    end if;
  end if;
end
$$;
