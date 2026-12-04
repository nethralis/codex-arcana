-- Full Customizable Campaign & Story Builder Persistence
-- Stores editable per-campaign story data (chapters, narrative, triggers, class options,
-- custom map URL, click-to-place pins, portraits, items, shop catalog) cleanly in Supabase
-- while keeping the 3 built-in starter adventure packs immutable as templates.

create table if not exists public.campaign_stories (
  campaign_id uuid primary key references public.campaigns(id) on delete cascade,
  base_pack_id text,
  story_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.campaign_stories enable row level security;

-- Strictly DM-only access so players can NEVER read DM secrets, hidden pins, or story notes
create policy "campaign_stories_dm_select"
  on public.campaign_stories
  for select
  to authenticated
  using (public.is_campaign_dm(campaign_id));

create policy "campaign_stories_dm_insert"
  on public.campaign_stories
  for insert
  to authenticated
  with check (public.is_campaign_dm(campaign_id));

create policy "campaign_stories_dm_update"
  on public.campaign_stories
  for update
  to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

create policy "campaign_stories_dm_delete"
  on public.campaign_stories
  for delete
  to authenticated
  using (public.is_campaign_dm(campaign_id));

drop trigger if exists campaign_stories_updated_at on public.campaign_stories;
create trigger campaign_stories_updated_at
  before update on public.campaign_stories
  for each row execute function public.set_updated_at();

-- Safe member-scoped RPC exposing ONLY the player-safe Village/Tavern Shop catalog
-- from a campaign's custom story (zero DM secrets leaked!)
create or replace function public.get_campaign_shop(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shop jsonb;
begin
  if auth.uid() is null then
    return null;
  end if;

  if not public.is_campaign_member(p_campaign_id) then
    return null;
  end if;

  select cs.story_data->'shop'
  into v_shop
  from public.campaign_stories cs
  where cs.campaign_id = p_campaign_id;

  return v_shop;
end;
$$;

grant execute on function public.get_campaign_shop(uuid) to authenticated;
