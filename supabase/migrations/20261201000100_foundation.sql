-- =============================================================================
-- D&D Companion — Migration 0001: Foundation
-- Rulesets & content sources, profiles, campaigns, membership, characters (core),
-- campaign sessions, activity feed, dice roll history, storage buckets, RLS.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Utilities
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------
create type public.campaign_role as enum ('dm', 'player');
create type public.campaign_status as enum ('planning', 'active', 'on_hold', 'completed', 'archived');
create type public.campaign_difficulty as enum ('casual', 'standard', 'hard', 'deadly');
create type public.member_availability as enum ('available', 'tentative', 'unavailable');
create type public.character_status as enum ('active', 'retired', 'deceased');
create type public.session_status as enum ('scheduled', 'completed', 'cancelled');
create type public.activity_visibility as enum ('party', 'dm');
create type public.roll_visibility as enum ('public', 'dm', 'private');
create type public.roll_mode as enum ('normal', 'advantage', 'disadvantage');

-- -----------------------------------------------------------------------------
-- Rulesets & content sources (licensing metadata; seeded in seed.sql)
-- -----------------------------------------------------------------------------
create table public.rulesets (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null,
  short_name text not null,
  edition_year int not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.content_sources (
  id text primary key check (id ~ '^[a-z0-9.-]+$'),
  name text not null,
  publisher text not null,
  version text not null,
  ruleset_id text not null references public.rulesets (id) on delete restrict,
  license text not null,
  license_url text,
  attribution text not null,
  source_url text,
  is_official boolean not null default false,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text check (username is null or username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_path text,
  bio text check (bio is null or char_length(bio) <= 500),
  preferred_ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id),
  active_campaign_id uuid,
  notifications_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_username_key on public.profiles (lower(username)) where username is not null;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Campaigns & membership
-- -----------------------------------------------------------------------------
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  code text := '';
  bytes bytea := extensions.gen_random_bytes(8);
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end;
$$;

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (description is null or char_length(description) <= 4000),
  cover_path text,
  setting text check (setting is null or char_length(setting) <= 120),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id),
  difficulty public.campaign_difficulty not null default 'standard',
  status public.campaign_status not null default 'planning',
  current_session_number int not null default 0 check (current_session_number >= 0),
  start_date date,
  invite_code text not null unique default public.generate_invite_code()
    check (invite_code ~ '^[A-Z2-9]{8}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index campaigns_owner_idx on public.campaigns (owner_id);
create trigger campaigns_updated_at before update on public.campaigns
  for each row execute function public.set_updated_at();

alter table public.profiles
  add constraint profiles_active_campaign_fk
  foreign key (active_campaign_id) references public.campaigns (id) on delete set null;

create table public.campaign_members (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.campaign_role not null default 'player',
  availability public.member_availability not null default 'available',
  character_id uuid,
  joined_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create index campaign_members_user_idx on public.campaign_members (user_id);

-- -----------------------------------------------------------------------------
-- Characters (core columns; the character system phase extends this table)
-- -----------------------------------------------------------------------------
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id),
  name text not null check (char_length(name) between 1 and 80),
  portrait_path text,
  level int not null default 1 check (level between 1 and 20),
  experience_points int not null default 0 check (experience_points >= 0),
  class_name text check (class_name is null or char_length(class_name) <= 60),
  subclass_name text check (subclass_name is null or char_length(subclass_name) <= 60),
  species_name text check (species_name is null or char_length(species_name) <= 60),
  background_name text check (background_name is null or char_length(background_name) <= 60),
  alignment text check (alignment is null or char_length(alignment) <= 30),
  hit_points_max int not null default 1 check (hit_points_max >= 1),
  hit_points_current int not null default 1,
  hit_points_temp int not null default 0 check (hit_points_temp >= 0),
  armor_class int not null default 10 check (armor_class between 0 and 40),
  speed int not null default 30 check (speed between 0 and 200),
  status public.character_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint characters_hp_bounds check (hit_points_current between -hit_points_max and hit_points_max)
);

create index characters_owner_idx on public.characters (owner_id);
create index characters_campaign_idx on public.characters (campaign_id);
create trigger characters_updated_at before update on public.characters
  for each row execute function public.set_updated_at();

alter table public.campaign_members
  add constraint campaign_members_character_fk
  foreign key (character_id) references public.characters (id) on delete set null;

-- -----------------------------------------------------------------------------
-- Campaign sessions (schedule + player-visible recap; DM notes live elsewhere)
-- -----------------------------------------------------------------------------
create table public.campaign_sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  session_number int not null check (session_number >= 1),
  title text not null check (char_length(title) between 1 and 160),
  scheduled_at timestamptz,
  status public.session_status not null default 'scheduled',
  recap text check (recap is null or char_length(recap) <= 20000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, session_number)
);

create index campaign_sessions_schedule_idx on public.campaign_sessions (campaign_id, scheduled_at);
create trigger campaign_sessions_updated_at before update on public.campaign_sessions
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Activity feed (written only by triggers / security-definer functions)
-- -----------------------------------------------------------------------------
create table public.activity_log (
  id bigint generated always as identity primary key,
  campaign_id uuid references public.campaigns (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  verb text not null check (verb ~ '^[a-z_.]+$'),
  entity_type text not null,
  entity_id uuid,
  summary text not null check (char_length(summary) <= 300),
  visibility public.activity_visibility not null default 'party',
  created_at timestamptz not null default now()
);

create index activity_log_campaign_idx on public.activity_log (campaign_id, created_at desc);
create index activity_log_actor_idx on public.activity_log (actor_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Dice roll history (written server-side only: results are authoritative)
-- -----------------------------------------------------------------------------
create table public.dice_rolls (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  expression text not null check (char_length(expression) <= 200),
  notation text not null check (char_length(notation) <= 200),
  mode public.roll_mode not null default 'normal',
  label text check (label is null or char_length(label) <= 80),
  total int not null,
  natural_d20 int check (natural_d20 is null or natural_d20 between 1 and 20),
  is_critical_hit boolean not null default false,
  is_critical_fail boolean not null default false,
  breakdown text not null,
  terms jsonb not null,
  visibility public.roll_visibility not null default 'private',
  created_at timestamptz not null default now()
);

create index dice_rolls_user_idx on public.dice_rolls (user_id, created_at desc);
create index dice_rolls_campaign_idx on public.dice_rolls (campaign_id, created_at desc) where campaign_id is not null;

-- =============================================================================
-- Authorization helpers (SECURITY DEFINER to avoid recursive RLS evaluation)
-- =============================================================================
create or replace function public.is_campaign_member(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaign_members m
    where m.campaign_id = p_campaign_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_campaign_dm(p_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaign_members m
    where m.campaign_id = p_campaign_id and m.user_id = auth.uid() and m.role = 'dm'
  );
$$;

create or replace function public.shares_campaign_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.campaign_members mine
    join public.campaign_members theirs on theirs.campaign_id = mine.campaign_id
    where mine.user_id = auth.uid() and theirs.user_id = p_user_id
  );
$$;

-- =============================================================================
-- Triggers: profile bootstrap, campaign ownership, activity
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'Adventurer'), '@', 1)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.log_activity(
  p_campaign_id uuid,
  p_actor_id uuid,
  p_verb text,
  p_entity_type text,
  p_entity_id uuid,
  p_summary text,
  p_visibility public.activity_visibility default 'party'
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.activity_log (campaign_id, actor_id, verb, entity_type, entity_id, summary, visibility)
  values (p_campaign_id, p_actor_id, p_verb, p_entity_type, p_entity_id, left(p_summary, 300), p_visibility);
$$;

-- Not callable by clients: activity is derived from real data changes only.
revoke execute on function public.log_activity from public, anon, authenticated;

create or replace function public.handle_new_campaign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.campaign_members (campaign_id, user_id, role)
  values (new.id, new.owner_id, 'dm');

  perform public.log_activity(new.id, new.owner_id, 'campaign.created', 'campaign', new.id,
    'founded the campaign "' || new.name || '"');
  return new;
end;
$$;

create trigger on_campaign_created
  after insert on public.campaigns
  for each row execute function public.handle_new_campaign();

create or replace function public.guard_campaign_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  remaining_dms int;
begin
  -- A member may only link a character they own.
  if tg_op in ('INSERT', 'UPDATE') and new.character_id is not null then
    if not exists (
      select 1 from public.characters c where c.id = new.character_id and c.owner_id = new.user_id
    ) then
      raise exception 'Character must belong to the campaign member' using errcode = '42501';
    end if;
  end if;

  -- Every campaign keeps at least one Dungeon Master.
  if (tg_op = 'DELETE' and old.role = 'dm')
     or (tg_op = 'UPDATE' and old.role = 'dm' and new.role <> 'dm') then
    if exists (select 1 from public.campaigns c where c.id = old.campaign_id) then
      select count(*) into remaining_dms
      from public.campaign_members m
      where m.campaign_id = old.campaign_id and m.role = 'dm' and m.user_id <> old.user_id;
      if remaining_dms = 0 then
        raise exception 'A campaign must keep at least one Dungeon Master' using errcode = 'P0001';
      end if;
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger campaign_members_guard
  before insert or update or delete on public.campaign_members
  for each row execute function public.guard_campaign_members();

create or replace function public.handle_member_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.role = 'player' then
    perform public.log_activity(new.campaign_id, new.user_id, 'member.joined', 'campaign_member', null,
      'joined the party');
  elsif tg_op = 'DELETE' and exists (select 1 from public.campaigns c where c.id = old.campaign_id) then
    perform public.log_activity(old.campaign_id, old.user_id, 'member.left', 'campaign_member', null,
      'left the party');
  end if;
  return null;
end;
$$;

create trigger campaign_members_activity
  after insert or delete on public.campaign_members
  for each row execute function public.handle_member_change();

create or replace function public.handle_session_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.campaign_id, auth.uid(), 'session.scheduled', 'campaign_session', new.id,
      'scheduled session ' || new.session_number || ': ' || new.title);
  elsif tg_op = 'UPDATE' and old.status <> 'completed' and new.status = 'completed' then
    perform public.log_activity(new.campaign_id, auth.uid(), 'session.completed', 'campaign_session', new.id,
      'completed session ' || new.session_number || ': ' || new.title);
    update public.campaigns
      set current_session_number = greatest(current_session_number, new.session_number)
      where id = new.campaign_id;
  end if;
  return null;
end;
$$;

create trigger campaign_sessions_activity
  after insert or update on public.campaign_sessions
  for each row execute function public.handle_session_change();

create or replace function public.handle_character_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_id is not null
     and (tg_op = 'INSERT' or old.campaign_id is distinct from new.campaign_id) then
    perform public.log_activity(new.campaign_id, new.owner_id, 'character.joined', 'character', new.id,
      'brought ' || new.name || ' into the campaign');
  end if;
  return null;
end;
$$;

create trigger characters_activity
  after insert or update of campaign_id on public.characters
  for each row execute function public.handle_character_change();

-- Characters may only be attached to campaigns their owner belongs to.
create or replace function public.guard_character_campaign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_id is not null and not exists (
    select 1 from public.campaign_members m
    where m.campaign_id = new.campaign_id and m.user_id = new.owner_id
  ) then
    raise exception 'Character owner is not a member of that campaign' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger characters_campaign_guard
  before insert or update of campaign_id, owner_id on public.characters
  for each row execute function public.guard_character_campaign();

-- =============================================================================
-- RPCs (validated, permission-checked operations)
-- =============================================================================
create or replace function public.join_campaign(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign_id uuid;
  v_code text := upper(regexp_replace(coalesce(p_invite_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if v_code !~ '^[A-Z2-9]{8}$' then
    raise exception 'Invalid invitation code' using errcode = '22023';
  end if;

  select c.id into v_campaign_id
  from public.campaigns c
  where c.invite_code = v_code and c.status <> 'archived';

  if v_campaign_id is null then
    raise exception 'No campaign found for that invitation code' using errcode = 'P0002';
  end if;

  insert into public.campaign_members (campaign_id, user_id, role)
  values (v_campaign_id, auth.uid(), 'player')
  on conflict (campaign_id, user_id) do nothing;

  return v_campaign_id;
end;
$$;

create or replace function public.regenerate_invite_code(p_campaign_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_campaign_dm(p_campaign_id) then
    raise exception 'Only the Dungeon Master can do that' using errcode = '42501';
  end if;
  loop
    v_code := public.generate_invite_code();
    begin
      update public.campaigns set invite_code = v_code where id = p_campaign_id;
      exit;
    exception when unique_violation then
      -- extremely unlikely collision; try again
    end;
  end loop;
  return v_code;
end;
$$;

create or replace function public.set_member_role(
  p_campaign_id uuid,
  p_user_id uuid,
  p_role public.campaign_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_campaign_dm(p_campaign_id) then
    raise exception 'Only the Dungeon Master can change roles' using errcode = '42501';
  end if;
  update public.campaign_members
    set role = p_role
    where campaign_id = p_campaign_id and user_id = p_user_id;
  if not found then
    raise exception 'Member not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.join_campaign from public, anon;
revoke execute on function public.regenerate_invite_code from public, anon;
revoke execute on function public.set_member_role from public, anon;
grant execute on function public.join_campaign to authenticated;
grant execute on function public.regenerate_invite_code to authenticated;
grant execute on function public.set_member_role to authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.rulesets enable row level security;
alter table public.content_sources enable row level security;
alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;
alter table public.characters enable row level security;
alter table public.campaign_sessions enable row level security;
alter table public.activity_log enable row level security;
alter table public.dice_rolls enable row level security;

-- Reference data: readable by everyone, writable by nobody through the API.
create policy "rulesets are public" on public.rulesets for select using (true);
create policy "content sources are public" on public.content_sources for select using (true);

-- Profiles
create policy "read own or fellow campaign members' profiles" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_campaign_with(id));
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Campaigns
create policy "members read campaigns" on public.campaigns
  for select to authenticated
  using (owner_id = auth.uid() or public.is_campaign_member(id));
create policy "users create campaigns they own" on public.campaigns
  for insert to authenticated
  with check (owner_id = auth.uid());
create policy "dms update campaigns" on public.campaigns
  for update to authenticated
  using (public.is_campaign_dm(id)) with check (public.is_campaign_dm(id));
create policy "owners delete campaigns" on public.campaigns
  for delete to authenticated
  using (owner_id = auth.uid());

-- Membership: joining goes through join_campaign(); role changes through set_member_role().
create policy "members read membership" on public.campaign_members
  for select to authenticated
  using (public.is_campaign_member(campaign_id));
create policy "members update own row, dms update any" on public.campaign_members
  for update to authenticated
  using (user_id = auth.uid() or public.is_campaign_dm(campaign_id))
  with check (user_id = auth.uid() or public.is_campaign_dm(campaign_id));
create policy "members leave, dms remove" on public.campaign_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_campaign_dm(campaign_id));

revoke insert, update on public.campaign_members from anon, authenticated;
grant update (availability, character_id) on public.campaign_members to authenticated;

-- Characters: owners have full control; campaign members can view the party sheet basics.
create policy "owners and party read characters" on public.characters
  for select to authenticated
  using (
    owner_id = auth.uid()
    or (campaign_id is not null and public.is_campaign_member(campaign_id))
  );
create policy "owners create characters" on public.characters
  for insert to authenticated
  with check (owner_id = auth.uid());
create policy "owners update characters" on public.characters
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owners delete characters" on public.characters
  for delete to authenticated
  using (owner_id = auth.uid());

-- Sessions: party reads, DM writes.
create policy "members read sessions" on public.campaign_sessions
  for select to authenticated
  using (public.is_campaign_member(campaign_id));
create policy "dms create sessions" on public.campaign_sessions
  for insert to authenticated
  with check (public.is_campaign_dm(campaign_id));
create policy "dms update sessions" on public.campaign_sessions
  for update to authenticated
  using (public.is_campaign_dm(campaign_id)) with check (public.is_campaign_dm(campaign_id));
create policy "dms delete sessions" on public.campaign_sessions
  for delete to authenticated
  using (public.is_campaign_dm(campaign_id));

-- Activity: party sees party events, DMs also see DM events. No client writes.
create policy "read campaign activity" on public.activity_log
  for select to authenticated
  using (
    (campaign_id is null and actor_id = auth.uid())
    or (
      campaign_id is not null
      and public.is_campaign_member(campaign_id)
      and (visibility = 'party' or public.is_campaign_dm(campaign_id))
    )
  );

-- Dice rolls: inserted by the server (service role) only, so results cannot be forged.
create policy "read own and visible campaign rolls" on public.dice_rolls
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      campaign_id is not null
      and public.is_campaign_member(campaign_id)
      and (visibility = 'public' or (visibility = 'dm' and public.is_campaign_dm(campaign_id)))
    )
  );
revoke insert, update, delete on public.dice_rolls from anon, authenticated;

-- Defense in depth: the anonymous role never needs user tables.
revoke all on public.profiles, public.campaigns, public.campaign_members, public.characters,
  public.campaign_sessions, public.activity_log, public.dice_rolls from anon;

-- =============================================================================
-- Storage buckets (public-read images stored under "<user_id>/...")
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('portraits', 'portraits', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('campaign-covers', 'campaign-covers', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "users upload images to their own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'portraits', 'campaign-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "users update their own images" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('avatars', 'portraits', 'campaign-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "users delete their own images" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('avatars', 'portraits', 'campaign-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
