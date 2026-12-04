-- =============================================================================
-- D&D Companion — Migration 0003: Character System, Inventory & Spellbook
-- Normalized compendium tables (species, classes, subclasses, backgrounds,
-- spells, items) and character relational tables with Row Level Security.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Enumerations
-- -----------------------------------------------------------------------------
create type public.skill_proficiency_level as enum ('proficient', 'expertise');
create type public.item_category as enum (
  'weapon', 'armor', 'shield', 'gear', 'tool', 'consumable', 'magic', 'treasure', 'custom'
);
create type public.item_rarity as enum (
  'common', 'uncommon', 'rare', 'very_rare', 'legendary', 'artifact'
);
create type public.spell_school as enum (
  'Abjuration', 'Conjuration', 'Divination', 'Enchantment',
  'Evocation', 'Illusion', 'Necromancy', 'Transmutation'
);
create type public.spellcaster_progression as enum ('none', 'full', 'half', 'pact');

-- -----------------------------------------------------------------------------
-- Compendium Reference Tables (SRD & official sources)
-- -----------------------------------------------------------------------------
create table public.species (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  size text not null default 'Medium' check (size in ('Small', 'Medium', 'Large')),
  speed int not null default 30 check (speed between 0 and 120),
  languages text[] not null default array['Common'],
  traits jsonb not null default '[]'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug)
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  hit_die int not null check (hit_die in (6, 8, 10, 12)),
  primary_abilities text[] not null default '{}',
  saving_throw_proficiencies text[] not null default '{}',
  armor_proficiencies text[] not null default '{}',
  weapon_proficiencies text[] not null default '{}',
  skill_choice_count int not null default 2 check (skill_choice_count between 1 and 6),
  skill_options text[] not null default '{}',
  expertise_count int not null default 0 check (expertise_count between 0 and 4),
  spellcasting_ability text check (spellcasting_ability in ('int', 'wis', 'cha')),
  spellcaster_progression public.spellcaster_progression not null default 'none',
  starting_gold int not null default 100 check (starting_gold >= 0),
  starting_equipment_slugs text[] not null default '{}',
  features jsonb not null default '[]'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug)
);

create table public.subclasses (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  class_slug text not null,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  unlock_level int not null default 3 check (unlock_level between 1 and 20),
  features jsonb not null default '[]'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug),
  foreign key (ruleset_id, class_slug) references public.classes (ruleset_id, slug) on delete cascade
);

create table public.backgrounds (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  skill_proficiencies text[] not null default '{}',
  tool_proficiencies text[] not null default '{}',
  starting_gold int not null default 15 check (starting_gold >= 0),
  starting_equipment text[] not null default '{}',
  feature_name text not null,
  feature_description text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug)
);

create table public.spells (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  level int not null check (level between 0 and 9),
  school public.spell_school not null,
  casting_time text not null,
  range_text text not null,
  components text not null,
  duration text not null,
  concentration boolean not null default false,
  ritual boolean not null default false,
  classes text[] not null default '{}',
  description text not null,
  higher_level text,
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug)
);

create index spells_level_school_idx on public.spells (level, school);
create index spells_classes_gin_idx on public.spells using gin (classes);
create index spells_name_idx on public.spells (lower(name));

create table public.items (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  category public.item_category not null,
  rarity public.item_rarity not null default 'common',
  weight numeric(8, 2) not null default 0 check (weight >= 0),
  cost_gp numeric(10, 2) not null default 0 check (cost_gp >= 0),
  armor_class_base int check (armor_class_base is null or armor_class_base between 1 and 30),
  dex_cap int check (dex_cap is null or dex_cap between 0 and 10),
  damage_dice text,
  damage_type text,
  weapon_finesse boolean not null default false,
  weapon_ranged boolean not null default false,
  magic_bonus int not null default 0 check (magic_bonus between 0 and 5),
  properties text[] not null default '{}',
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (ruleset_id, slug)
);

create index items_category_idx on public.items (category);
create index items_name_idx on public.items (lower(name));

-- -----------------------------------------------------------------------------
-- Extend Characters Table
-- -----------------------------------------------------------------------------
alter table public.characters
  add column gender_presentation text check (gender_presentation is null or char_length(gender_presentation) <= 60),
  add column age text check (age is null or char_length(age) <= 40),
  add column appearance text check (appearance is null or char_length(appearance) <= 2000),
  add column personality_traits text check (personality_traits is null or char_length(personality_traits) <= 2000),
  add column backstory text check (backstory is null or char_length(backstory) <= 8000),
  add column species_slug text,
  add column class_slug text,
  add column subclass_slug text,
  add column background_slug text,
  add column size text not null default 'Medium' check (size in ('Small', 'Medium', 'Large')),
  add column hit_die int not null default 8 check (hit_die in (6, 8, 10, 12)),
  add column hit_dice_used int not null default 0 check (hit_dice_used >= 0),
  add column saving_throw_proficiencies text[] not null default '{}',
  add column tool_proficiencies text[] not null default '{}',
  add column languages text[] not null default array['Common'],
  add column spellcasting_ability text check (spellcasting_ability is null or spellcasting_ability in ('int', 'wis', 'cha')),
  add column spellcaster_progression public.spellcaster_progression not null default 'none',
  add column spell_slots jsonb not null default '{}'::jsonb,
  add column active_conditions text[] not null default '{}',
  add column death_save_successes int not null default 0 check (death_save_successes between 0 and 3),
  add column death_save_failures int not null default 0 check (death_save_failures between 0 and 3),
  add column cp int not null default 0 check (cp >= 0),
  add column sp int not null default 0 check (sp >= 0),
  add column ep int not null default 0 check (ep >= 0),
  add column gp int not null default 0 check (gp >= 0),
  add column pp int not null default 0 check (pp >= 0);

-- -----------------------------------------------------------------------------
-- Normalized Character Relational Sub-Tables
-- -----------------------------------------------------------------------------
create table public.character_abilities (
  character_id uuid primary key references public.characters (id) on delete cascade,
  str int not null default 10 check (str between 1 and 30),
  dex int not null default 10 check (dex between 1 and 30),
  con int not null default 10 check (con between 1 and 30),
  int int not null default 10 check (int between 1 and 30),
  wis int not null default 10 check (wis between 1 and 30),
  cha int not null default 10 check (cha between 1 and 30),
  updated_at timestamptz not null default now()
);

create trigger character_abilities_updated_at before update on public.character_abilities
  for each row execute function public.set_updated_at();

-- Backfill abilities for any existing characters and auto-create on future inserts
insert into public.character_abilities (character_id)
select id from public.characters
on conflict (character_id) do nothing;

create or replace function public.handle_new_character_abilities()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.character_abilities (character_id)
  values (new.id)
  on conflict (character_id) do nothing;
  return new;
end;
$$;

create trigger on_character_created_abilities
  after insert on public.characters
  for each row execute function public.handle_new_character_abilities();

create table public.character_skills (
  character_id uuid not null references public.characters (id) on delete cascade,
  skill_key text not null check (skill_key ~ '^[a-z_]+$'),
  proficiency public.skill_proficiency_level not null default 'proficient',
  primary key (character_id, skill_key)
);

create table public.character_features (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  source text not null default 'Class' check (char_length(source) <= 80),
  level_gained int not null default 1 check (level_gained between 1 and 20),
  description text not null default '' check (char_length(description) <= 4000),
  created_at timestamptz not null default now()
);

create index character_features_char_idx on public.character_features (character_id, level_gained);

create table public.character_inventory (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  item_id uuid references public.items (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  category public.item_category not null default 'gear',
  rarity public.item_rarity not null default 'common',
  quantity int not null default 1 check (quantity >= 1),
  weight numeric(8, 2) not null default 0 check (weight >= 0),
  equipped boolean not null default false,
  armor_class_base int check (armor_class_base is null or armor_class_base between 1 and 30),
  dex_cap int check (dex_cap is null or dex_cap between 0 and 10),
  damage_dice text,
  damage_type text,
  weapon_finesse boolean not null default false,
  weapon_ranged boolean not null default false,
  magic_bonus int not null default 0 check (magic_bonus between 0 and 5),
  properties text[] not null default '{}',
  description text not null default '' check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index character_inventory_char_idx on public.character_inventory (character_id);
create trigger character_inventory_updated_at before update on public.character_inventory
  for each row execute function public.set_updated_at();

create table public.character_spells (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  spell_id uuid not null references public.spells (id) on delete cascade,
  is_prepared boolean not null default false,
  is_favorite boolean not null default false,
  always_prepared boolean not null default false,
  created_at timestamptz not null default now(),
  unique (character_id, spell_id)
);

create index character_spells_char_idx on public.character_spells (character_id);

-- Private character notes: strictly isolated to the character owner only!
create table public.character_private_notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  notes text not null default '' check (char_length(notes) <= 20000),
  updated_at timestamptz not null default now()
);

create trigger character_private_notes_updated_at before update on public.character_private_notes
  for each row execute function public.set_updated_at();

-- User-level spell favorites in the global Spellbook
create table public.user_favorite_spells (
  user_id uuid not null references public.profiles (id) on delete cascade,
  spell_id uuid not null references public.spells (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, spell_id)
);

-- -----------------------------------------------------------------------------
-- Authorization Helpers for Character Sub-Tables
-- -----------------------------------------------------------------------------
create or replace function public.owns_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters c
    where c.id = p_character_id and c.owner_id = auth.uid()
  );
$$;

create or replace function public.can_read_character(p_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.characters c
    where c.id = p_character_id
      and (
        c.owner_id = auth.uid()
        or (c.campaign_id is not null and public.is_campaign_member(c.campaign_id))
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.species enable row level security;
alter table public.classes enable row level security;
alter table public.subclasses enable row level security;
alter table public.backgrounds enable row level security;
alter table public.spells enable row level security;
alter table public.items enable row level security;

alter table public.character_abilities enable row level security;
alter table public.character_skills enable row level security;
alter table public.character_features enable row level security;
alter table public.character_inventory enable row level security;
alter table public.character_spells enable row level security;
alter table public.character_private_notes enable row level security;
alter table public.user_favorite_spells enable row level security;

-- Official SRD compendium tables: readable by everyone, no client mutations
create policy "species are public" on public.species for select using (true);
create policy "classes are public" on public.classes for select using (true);
create policy "subclasses are public" on public.subclasses for select using (true);
create policy "backgrounds are public" on public.backgrounds for select using (true);
create policy "spells are public" on public.spells for select using (true);
create policy "items are public" on public.items for select using (true);

revoke insert, update, delete on
  public.species, public.classes, public.subclasses,
  public.backgrounds, public.spells, public.items
from anon, authenticated;

-- Character Abilities
create policy "party reads character abilities" on public.character_abilities
  for select to authenticated using (public.can_read_character(character_id));
create policy "owner writes character abilities" on public.character_abilities
  for all to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- Character Skills
create policy "party reads character skills" on public.character_skills
  for select to authenticated using (public.can_read_character(character_id));
create policy "owner writes character skills" on public.character_skills
  for all to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- Character Features
create policy "party reads character features" on public.character_features
  for select to authenticated using (public.can_read_character(character_id));
create policy "owner writes character features" on public.character_features
  for all to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- Character Inventory
create policy "party reads character inventory" on public.character_inventory
  for select to authenticated using (public.can_read_character(character_id));
create policy "owner writes character inventory" on public.character_inventory
  for all to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- Character Spells
create policy "party reads character spells" on public.character_spells
  for select to authenticated using (public.can_read_character(character_id));
create policy "owner writes character spells" on public.character_spells
  for all to authenticated
  using (public.owns_character(character_id))
  with check (public.owns_character(character_id));

-- Character Private Notes: STRICTLY OWNER ONLY (never visible to party or DM!)
create policy "owner only private character notes" on public.character_private_notes
  for all to authenticated
  using (owner_id = auth.uid() and public.owns_character(character_id))
  with check (owner_id = auth.uid() and public.owns_character(character_id));

-- User Favorite Spells
create policy "owner manages favorite spells" on public.user_favorite_spells
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on
  public.character_abilities, public.character_skills, public.character_features,
  public.character_inventory, public.character_spells, public.character_private_notes,
  public.user_favorite_spells
from anon;
