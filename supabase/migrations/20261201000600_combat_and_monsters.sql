-- =============================================================================
-- D&D Companion — Migration 0006: Phase 4 Combat Tracker & Monster Compendium
-- Normalized monsters (SRD 5.2 + custom user monsters), encounters, and
-- encounter_combatants with strict campaign DM / party Row Level Security.
-- =============================================================================

create type public.encounter_status as enum ('prep', 'active', 'completed');
create type public.combatant_kind as enum ('pc', 'monster', 'npc');

-- -----------------------------------------------------------------------------
-- Monsters (SRD + User Custom Monsters)
-- -----------------------------------------------------------------------------
create table public.monsters (
  id uuid primary key default gen_random_uuid(),
  ruleset_id text not null default 'dnd5e-2024' references public.rulesets (id) on delete cascade,
  source_id text not null default 'srd-5.2' references public.content_sources (id) on delete restrict,
  owner_id uuid references public.profiles (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 120),
  creature_type text not null,
  size text not null default 'Medium'
    check (size in ('Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan')),
  alignment text not null default 'Unaligned',
  armor_class int not null check (armor_class between 1 and 35),
  armor_note text,
  hit_points int not null check (hit_points >= 1),
  hit_dice text not null default '2d8',
  speed text not null default '30 ft.',
  str int not null default 10 check (str between 1 and 30),
  dex int not null default 10 check (dex between 1 and 30),
  con int not null default 10 check (con between 1 and 30),
  int int not null default 10 check (int between 1 and 30),
  wis int not null default 10 check (wis between 1 and 30),
  cha int not null default 10 check (cha between 1 and 30),
  saving_throws text,
  skills text,
  resistances text,
  immunities text,
  vulnerabilities text,
  senses text not null default 'Passive Perception 10',
  languages text not null default '—',
  challenge_rating numeric(6, 3) not null default 0.25 check (challenge_rating >= 0),
  xp int not null default 50 check (xp >= 0),
  environment text[] not null default '{}',
  traits jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  bonus_actions jsonb not null default '[]'::jsonb,
  reactions jsonb not null default '[]'::jsonb,
  legendary_actions jsonb not null default '[]'::jsonb,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index monsters_official_slug_idx
  on public.monsters (ruleset_id, slug) where owner_id is null;
create index monsters_cr_type_idx on public.monsters (challenge_rating, creature_type);
create index monsters_name_idx on public.monsters (lower(name));
create trigger monsters_updated_at before update on public.monsters
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Encounters & Combatants
-- -----------------------------------------------------------------------------
create table public.encounters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 140),
  description text check (description is null or char_length(description) <= 4000),
  status public.encounter_status not null default 'prep',
  round_number int not null default 1 check (round_number >= 1),
  active_turn_index int not null default 0 check (active_turn_index >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index encounters_campaign_idx on public.encounters (campaign_id, updated_at desc);
create trigger encounters_updated_at before update on public.encounters
  for each row execute function public.set_updated_at();

create table public.encounter_combatants (
  id uuid primary key default gen_random_uuid(),
  encounter_id uuid not null references public.encounters (id) on delete cascade,
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  kind public.combatant_kind not null default 'monster',
  character_id uuid references public.characters (id) on delete set null,
  monster_id uuid references public.monsters (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  initiative int not null default 10,
  dex_tiebreaker int not null default 0,
  armor_class int not null default 12 check (armor_class between 1 and 40),
  hp_max int not null default 10 check (hp_max >= 1),
  hp_current int not null default 10 check (hp_current >= 0),
  hp_temp int not null default 0 check (hp_temp >= 0),
  conditions text[] not null default '{}',
  is_concentrating boolean not null default false,
  death_save_successes int not null default 0 check (death_save_successes between 0 and 3),
  death_save_failures int not null default 0 check (death_save_failures between 0 and 3),
  action_used boolean not null default false,
  bonus_action_used boolean not null default false,
  reaction_used boolean not null default false,
  movement_used int not null default 0 check (movement_used >= 0),
  movement_max int not null default 30 check (movement_max >= 0),
  is_hidden boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index encounter_combatants_enc_idx on public.encounter_combatants (encounter_id);
create trigger encounter_combatants_updated_at before update on public.encounter_combatants
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.monsters enable row level security;
alter table public.encounters enable row level security;
alter table public.encounter_combatants enable row level security;

-- Monsters: SRD monsters readable by all; custom monsters owned by creator
create policy "read official or own monsters" on public.monsters
  for select using (owner_id is null or owner_id = auth.uid());
create policy "users create custom monsters" on public.monsters
  for insert to authenticated
  with check (owner_id = auth.uid() and source_id = 'homebrew');
create policy "users update own monsters" on public.monsters
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "users delete own monsters" on public.monsters
  for delete to authenticated
  using (owner_id = auth.uid());

-- Encounters: DMs manage all; players see active/completed encounters in their campaign
create policy "members read visible encounters" on public.encounters
  for select to authenticated
  using (
    public.is_campaign_dm(campaign_id)
    or (public.is_campaign_member(campaign_id) and status <> 'prep')
  );
create policy "dms manage encounters" on public.encounters
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

-- Combatants: DMs manage all; players see non-hidden combatants of active/completed encounters
create policy "members read visible combatants" on public.encounter_combatants
  for select to authenticated
  using (
    public.is_campaign_dm(campaign_id)
    or (
      public.is_campaign_member(campaign_id)
      and not is_hidden
      and exists (
        select 1 from public.encounters e
        where e.id = encounter_id and e.status <> 'prep'
      )
    )
  );
create policy "dms manage combatants" on public.encounter_combatants
  for all to authenticated
  using (public.is_campaign_dm(campaign_id))
  with check (public.is_campaign_dm(campaign_id));

revoke all on public.encounters, public.encounter_combatants from anon;

-- =============================================================================
-- Seed 24 Legal SRD 5.2 Monsters (CR 1/8 through CR 21)
-- =============================================================================
insert into public.monsters
  (ruleset_id, source_id, owner_id, slug, name, creature_type, size, alignment,
   armor_class, armor_note, hit_points, hit_dice, speed,
   str, dex, con, int, wis, cha, saving_throws, skills, resistances, immunities, vulnerabilities,
   senses, languages, challenge_rating, xp, environment,
   traits, actions, bonus_actions, reactions, legendary_actions, description)
values
  ('dnd5e-2024', 'srd-5.2', null, 'kobold', 'Kobold Warrior', 'Dragon', 'Small', 'Neutral',
   14, 'Natural', 7, '3d6-3', '30 ft.', 7, 15, 9, 8, 7, 8, null, null, null, null, null,
   'Darkvision 60 ft., Passive Perception 8', 'Common, Draconic', 0.125, 25,
   array['Underdark', 'Hill', 'Mountain', 'Forest'],
   '[{"name":"Pack Tactics","desc":"Advantage on attack rolls against a creature if at least one unincapacitated ally is within 5 ft."},{"name":"Sunlight Sensitivity","desc":"Disadvantage on attack rolls and sight Perception checks in direct sunlight."}]'::jsonb,
   '[{"name":"Dagger","desc":"Melee or Ranged Attack: +4 to hit, reach 5 ft. or range 20/60 ft. Hit: 4 (1d4 + 2) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Cunning, trap-laying reptilian delvers who fight in coordinated packs.'),

  ('dnd5e-2024', 'srd-5.2', null, 'bandit', 'Bandit', 'Humanoid', 'Medium', 'Neutral',
   12, 'Leather Armor', 11, '2d8+2', '30 ft.', 11, 12, 12, 10, 10, 10, null, null, null, null, null,
   'Passive Perception 10', 'Common, Thieves'' Cant', 0.125, 25,
   array['Urban', 'Forest', 'Grassland', 'Coastal'],
   '[]'::jsonb,
   '[{"name":"Scimitar","desc":"Melee Attack: +3 to hit, reach 5 ft. Hit: 4 (1d6 + 1) Slashing damage."},{"name":"Light Crossbow","desc":"Ranged Attack: +3 to hit, range 80/320 ft. Hit: 5 (1d8 + 1) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Highwaymen, pirates, and cutthroats preying on unguarded caravans.'),

  ('dnd5e-2024', 'srd-5.2', null, 'goblin', 'Goblin Warrior', 'Fey', 'Small', 'Chaotic Neutral',
   15, 'Leather Armor, Shield', 10, '3d6', '30 ft.', 8, 15, 10, 10, 8, 8, null, 'Stealth +6', null, null, null,
   'Darkvision 60 ft., Passive Perception 9', 'Common, Goblin', 0.25, 50,
   array['Forest', 'Hill', 'Underdark', 'Grassland'],
   '[]'::jsonb,
   '[{"name":"Scimitar","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage."},{"name":"Shortbow","desc":"Ranged Attack: +4 to hit, range 80/320 ft. Hit: 5 (1d6 + 2) Piercing damage."}]'::jsonb,
   '[{"name":"Nimble Escape","desc":"Takes the Disengage or Hide action as a Bonus Action."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb,
   'Agile ambushers who dart from shadows and vanish before retaliation strikes.'),

  ('dnd5e-2024', 'srd-5.2', null, 'skeleton', 'Skeleton', 'Undead', 'Medium', 'Lawful Evil',
   14, 'Armor Scraps', 13, '2d8+4', '30 ft.', 10, 16, 15, 6, 8, 5, null, null, null, 'Poison; Exhaustion, Poisoned', 'Bludgeoning',
   'Darkvision 60 ft., Passive Perception 9', 'Understands creator''s languages', 0.25, 50,
   array['Dungeon', 'Underdark', 'Urban'],
   '[]'::jsonb,
   '[{"name":"Shortsword","desc":"Melee Attack: +5 to hit, reach 5 ft. Hit: 6 (1d6 + 3) Piercing damage."},{"name":"Shortbow","desc":"Ranged Attack: +5 to hit, range 80/320 ft. Hit: 6 (1d6 + 3) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Rattling bones animated by necromantic wards to guard ancient crypts.'),

  ('dnd5e-2024', 'srd-5.2', null, 'wolf', 'Wolf', 'Beast', 'Medium', 'Unaligned',
   12, 'Natural', 11, '2d8+2', '40 ft.', 14, 15, 12, 3, 12, 6, null, 'Perception +5, Stealth +4', null, null, null,
   'Darkvision 60 ft., Passive Perception 15', '—', 0.25, 50,
   array['Forest', 'Grassland', 'Hill', 'Arctic'],
   '[{"name":"Pack Tactics","desc":"Advantage on attack rolls when an unincapacitated ally is within 5 ft. of the target."}]'::jsonb,
   '[{"name":"Bite","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage; Medium or smaller target is knocked Prone."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Relentless pack hunters that flank stragglers across timberlands and steppes.'),

  ('dnd5e-2024', 'srd-5.2', null, 'zombie', 'Zombie', 'Undead', 'Medium', 'Neutral Evil',
   8, null, 15, '2d8+6', '20 ft.', 13, 6, 16, 3, 6, 5, 'WIS +0', null, null, 'Poison; Exhaustion, Poisoned', null,
   'Darkvision 60 ft., Passive Perception 8', 'Understands languages it knew in life', 0.25, 50,
   array['Dungeon', 'Swamp', 'Urban'],
   '[{"name":"Undead Fortitude","desc":"If damage reduces the zombie to 0 HP (not Radiant or Critical Hit), CON save DC 5 + damage taken to drop to 1 HP instead."}]'::jsonb,
   '[{"name":"Slam","desc":"Melee Attack: +3 to hit, reach 5 ft. Hit: 5 (1d8 + 1) Bludgeoning damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Shambling corpses driven by dark energy that refuse to fall easily.'),

  ('dnd5e-2024', 'srd-5.2', null, 'hobgoblin', 'Hobgoblin Warrior', 'Fey', 'Medium', 'Lawful Evil',
   18, 'Half Plate, Shield', 11, '2d8+2', '30 ft.', 13, 12, 12, 10, 10, 9, null, null, null, null, null,
   'Darkvision 60 ft., Passive Perception 10', 'Common, Goblin', 0.5, 100,
   array['Grassland', 'Hill', 'Mountain', 'Underdark'],
   '[{"name":"Pack Tactics","desc":"Advantage on attack rolls when an ally is within 5 ft. of the target."}]'::jsonb,
   '[{"name":"Longsword","desc":"Melee Attack: +3 to hit, reach 5 ft. Hit: 12 (2d10 + 1) Slashing damage (includes martial advantage)."},{"name":"Longbow","desc":"Ranged Attack: +3 to hit, range 150/600 ft. Hit: 12 (2d10 + 1) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Disciplined legions who fight in lockstep shield walls with tactical precision.'),

  ('dnd5e-2024', 'srd-5.2', null, 'tough-warrior', 'Mercenary Tough', 'Humanoid', 'Medium', 'Neutral',
   12, 'Leather Armor', 32, '5d8+10', '30 ft.', 15, 12, 14, 10, 10, 11, null, null, null, null, null,
   'Passive Perception 10', 'Common', 0.5, 100,
   array['Urban', 'Coastal', 'Grassland'],
   '[{"name":"Pack Tactics","desc":"Advantage on attack rolls when an ally is within 5 ft. of the target."}]'::jsonb,
   '[{"name":"Mace","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 5 (1d6 + 2) Bludgeoning damage."},{"name":"Heavy Crossbow","desc":"Ranged Attack: +3 to hit, range 100/400 ft. Hit: 6 (1d10 + 1) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Seasoned sellswords, enforcers, and dockside bruisers.'),

  ('dnd5e-2024', 'srd-5.2', null, 'bugbear', 'Bugbear Warrior', 'Fey', 'Medium', 'Chaotic Evil',
   14, 'Hide Armor', 33, '6d8+6', '30 ft.', 15, 14, 13, 8, 11, 9, null, 'Stealth +6, Survival +2', null, null, null,
   'Darkvision 60 ft., Passive Perception 10', 'Common, Goblin', 1, 200,
   array['Forest', 'Underdark', 'Grassland'],
   '[{"name":"Abduct","desc":"Doesn''t spend extra movement to move a creature it is grappling."}]'::jsonb,
   '[{"name":"Grab","desc":"Melee Attack: +4 to hit, reach 10 ft. Hit: 9 (2d6 + 2) Bludgeoning damage and target is Grappled (escape DC 12)."},{"name":"Light Hammer","desc":"Melee or Ranged Attack: +4 to hit, reach 10 ft. or range 20/60 ft. Hit: 9 (3d4 + 2) Bludgeoning damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Looming shadowy stalkers with unnervingly long reach.'),

  ('dnd5e-2024', 'srd-5.2', null, 'ghoul', 'Ghoul', 'Undead', 'Medium', 'Chaotic Evil',
   12, null, 22, '5d8', '30 ft.', 13, 15, 10, 7, 10, 6, null, null, null, 'Poison; Charmed, Exhaustion, Poisoned', null,
   'Darkvision 60 ft., Passive Perception 10', 'Common', 1, 200,
   array['Dungeon', 'Swamp', 'Underdark', 'Urban'],
   '[]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Bite attacks, or one Bite and one Claw attack."},{"name":"Bite","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 5 (1d6 + 2) Piercing damage."},{"name":"Claw","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 4 (1d4 + 2) Slashing damage; non-Elf/Undead makes DC 10 CON save or is Paralyzed until end of its next turn."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Ravenous tomb scavengers whose frost-cold claws paralyze the living.'),

  ('dnd5e-2024', 'srd-5.2', null, 'giant-spider', 'Giant Spider', 'Beast', 'Large', 'Unaligned',
   14, 'Natural Armor', 26, '4d10+4', '30 ft., Climb 30 ft.', 14, 16, 12, 2, 11, 4, null, 'Perception +4, Stealth +7', null, null, null,
   'Darkvision 60 ft., Passive Perception 14', '—', 1, 200,
   array['Forest', 'Underdark', 'Swamp', 'Dungeon'],
   '[{"name":"Spider Climb","desc":"Climbs difficult surfaces, including upside down on ceilings, without checks."},{"name":"Web Walker","desc":"Ignores movement restrictions caused by webs."}]'::jsonb,
   '[{"name":"Bite","desc":"Melee Attack: +5 to hit, reach 5 ft. Hit: 7 (1d8 + 3) Piercing damage plus 7 (2d6) Poison damage."},{"name":"Web (Recharge 5-6)","desc":"DEX Save DC 13, 60 ft. Failure: target is Restrained by webbing (escape DC 12)."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Silent arachnid predators nesting in vaulted caverns and tangled canopies.'),

  ('dnd5e-2024', 'srd-5.2', null, 'gargoyle', 'Gargoyle', 'Elemental', 'Medium', 'Chaotic Evil',
   15, 'Natural Armor', 67, '9d8+27', '30 ft., Fly 60 ft.', 15, 11, 16, 6, 11, 7, null, 'Stealth +4', null, 'Poison; Exhaustion, Petrified, Poisoned', null,
   'Darkvision 60 ft., Passive Perception 10', 'Primordial (Terran)', 2, 450,
   array['Mountain', 'Urban', 'Dungeon'],
   '[{"name":"Flyby","desc":"Doesn''t provoke Opportunity Attacks when it flies out of an enemy''s reach."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Claw attacks."},{"name":"Claw","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 7 (2d4 + 2) Slashing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Winged stone sentinels that perch motionless on cathedral spires until prey passes.'),

  ('dnd5e-2024', 'srd-5.2', null, 'mimic', 'Mimic', 'Monstrosity', 'Medium', 'Neutral',
   12, 'Natural Armor', 58, '9d8+18', '20 ft.', 17, 12, 15, 5, 13, 8, null, 'Stealth +5', null, 'Acid; Prone', null,
   'Darkvision 60 ft., Passive Perception 11', '—', 2, 450,
   array['Dungeon', 'Underdark', 'Urban'],
   '[{"name":"Adhesive","desc":"Adheres to anything it touches in object form; creatures touching it are Grappled (escape DC 13)."}]'::jsonb,
   '[{"name":"Bite","desc":"Melee Attack: +5 to hit, reach 5 ft. Hit: 7 (1d8 + 3) Piercing plus 4 (1d8) Acid damage."},{"name":"Pseudopod","desc":"Melee Attack: +5 to hit, reach 5 ft. Hit: 7 (1d8 + 3) Bludgeoning plus 4 (1d8) Acid damage and target is Grappled."}]'::jsonb,
   '[{"name":"Shape-Shift","desc":"Polymorphs into a Medium object or back to amorphous form."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb,
   'Shapeshifting dungeon ambushers disguised as treasure chests, doors, or tables.'),

  ('dnd5e-2024', 'srd-5.2', null, 'ogre', 'Ogre', 'Giant', 'Large', 'Chaotic Evil',
   11, 'Hide Armor', 68, '8d10+24', '40 ft.', 19, 8, 16, 5, 7, 7, null, null, null, null, null,
   'Darkvision 60 ft., Passive Perception 8', 'Common, Giant', 2, 450,
   array['Hill', 'Mountain', 'Swamp', 'Grassland'],
   '[]'::jsonb,
   '[{"name":"Greatclub","desc":"Melee Attack: +6 to hit, reach 5 ft. Hit: 13 (2d8 + 4) Bludgeoning damage."},{"name":"Javelin","desc":"Melee or Ranged Attack: +6 to hit, reach 5 ft. or range 30/120 ft. Hit: 11 (2d6 + 4) Piercing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Hulking brute raiders driven by gluttony and sheer crushing strength.'),

  ('dnd5e-2024', 'srd-5.2', null, 'owlbear', 'Owlbear', 'Monstrosity', 'Large', 'Unaligned',
   13, 'Natural Armor', 59, '7d10+21', '40 ft.', 20, 12, 17, 3, 12, 7, null, 'Perception +5', null, null, null,
   'Darkvision 60 ft., Passive Perception 15', '—', 3, 700,
   array['Forest', 'Hill'],
   '[]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Rend attacks."},{"name":"Rend","desc":"Melee Attack: +7 to hit, reach 5 ft. Hit: 14 (2d8 + 5) Slashing damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Ferocious feathered apex beasts combining ursine fury with owl-like keenness.'),

  ('dnd5e-2024', 'srd-5.2', null, 'basilisk', 'Basilisk', 'Monstrosity', 'Medium', 'Unaligned',
   15, 'Natural Armor', 52, '8d8+16', '20 ft.', 16, 8, 15, 2, 8, 7, null, null, null, null, null,
   'Darkvision 60 ft., Passive Perception 9', '—', 3, 700,
   array['Mountain', 'Underdark', 'Desert'],
   '[]'::jsonb,
   '[{"name":"Bite","desc":"Melee Attack: +5 to hit, reach 5 ft. Hit: 10 (2d6 + 3) Piercing plus 7 (2d6) Poison damage."}]'::jsonb,
   '[{"name":"Petrifying Gaze","desc":"CON Save DC 12 against a creature within 30 ft. Failure: Restrained, then Petrified on a second failed save."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb,
   'Eight-legged reptiles whose emerald gaze turns living flesh into brittle stone.'),

  ('dnd5e-2024', 'srd-5.2', null, 'wight', 'Wight', 'Undead', 'Medium', 'Neutral Evil',
   14, 'Studded Leather', 82, '11d8+33', '30 ft.', 15, 14, 16, 10, 13, 15, null, 'Perception +3, Stealth +4', 'Necrotic', 'Poison; Exhaustion, Poisoned', null,
   'Darkvision 60 ft., Passive Perception 13', 'Common plus one other language', 3, 700,
   array['Dungeon', 'Swamp', 'Urban', 'Underdark'],
   '[{"name":"Sunlight Sensitivity","desc":"Disadvantage on attack rolls and sight Perception checks in sunlight."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Necrotic Sword or Necrotic Bow attacks (can replace one with Life Drain)."},{"name":"Necrotic Sword","desc":"Melee Attack: +4 to hit, reach 5 ft. Hit: 6 (1d8 + 2) Slashing plus 4 (1d8) Necrotic damage."},{"name":"Life Drain","desc":"CON Save DC 13, reach 5 ft. Failure: 6 (1d8 + 2) Necrotic damage and HP maximum reduced by same amount."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Spiteful barrow-lords wielding life-draining steel and commanding lesser undead.'),

  ('dnd5e-2024', 'srd-5.2', null, 'troll', 'Troll', 'Giant', 'Large', 'Chaotic Evil',
   15, 'Natural Armor', 94, '9d10+45', '30 ft.', 18, 13, 20, 7, 9, 7, null, 'Perception +5', null, null, null,
   'Darkvision 60 ft., Passive Perception 15', 'Giant', 5, 1800,
   array['Swamp', 'Forest', 'Mountain', 'Underdark'],
   '[{"name":"Regeneration","desc":"Regains 15 HP at the start of its turn unless it took Acid or Fire damage since its last turn."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes three Rend attacks."},{"name":"Rend","desc":"Melee Attack: +7 to hit, reach 10 ft. Hit: 11 (2d6 + 4) Slashing damage."}]'::jsonb,
   '[{"name":"Charge","desc":"Moves up to half its Speed straight toward an enemy it can see."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb,
   'Lanky, regenerating horrors that can only be felled permanently by fire or acid.'),

  ('dnd5e-2024', 'srd-5.2', null, 'wraith', 'Wraith', 'Undead', 'Medium', 'Neutral Evil',
   13, null, 67, '9d8+27', '5 ft., Fly 60 ft. (hover)', 6, 16, 16, 12, 14, 15, null, null, 'Acid, Bludgeoning, Cold, Fire, Piercing, Slashing', 'Necrotic, Poison; Charmed, Exhaustion, Grappled, Paralyzed, Petrified, Poisoned, Prone, Restrained', null,
   'Darkvision 60 ft., Passive Perception 12', 'Common plus two languages', 5, 1800,
   array['Dungeon', 'Underdark', 'Swamp'],
   '[{"name":"Incorporeal Movement","desc":"Moves through creatures and objects as Difficult Terrain."}]'::jsonb,
   '[{"name":"Life Drain","desc":"Melee Attack: +6 to hit, reach 5 ft. Hit: 21 (4d8 + 3) Necrotic damage; DC 14 CON save or HP max reduced by damage taken."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Bitter incorporeal shadows that extinguish warmth and raise fallen foes as specters.'),

  ('dnd5e-2024', 'srd-5.2', null, 'hill-giant', 'Hill Giant', 'Giant', 'Huge', 'Chaotic Evil',
   13, 'Natural Armor', 105, '10d12+40', '40 ft.', 21, 8, 19, 5, 9, 6, null, 'Perception +2', null, null, null,
   'Passive Perception 12', 'Giant', 5, 1800,
   array['Hill', 'Grassland', 'Mountain'],
   '[]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Tree Club or Trash Lob attacks."},{"name":"Tree Club","desc":"Melee Attack: +8 to hit, reach 10 ft. Hit: 18 (3d8 + 5) Bludgeoning damage; Huge or smaller target knocked Prone."},{"name":"Trash Lob","desc":"Ranged Attack: +8 to hit, range 60/240 ft. Hit: 16 (2d10 + 5) Bludgeoning damage."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Towering raiders who uproot entire pines as clubs and demand tribute from villages.'),

  ('dnd5e-2024', 'srd-5.2', null, 'young-red-dragon', 'Young Red Dragon', 'Dragon', 'Large', 'Chaotic Evil',
   18, 'Natural Armor', 178, '17d10+85', '40 ft., Climb 40 ft., Fly 80 ft.', 23, 10, 21, 14, 11, 19, 'DEX +4, WIS +4', 'Perception +8, Stealth +4', null, 'Fire', null,
   'Blindsight 30 ft., Darkvision 120 ft., Passive Perception 18', 'Common, Draconic', 10, 5900,
   array['Mountain', 'Hill'],
   '[]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes three Rend attacks."},{"name":"Rend","desc":"Melee Attack: +10 to hit, reach 10 ft. Hit: 13 (2d6 + 6) Slashing plus 3 (1d6) Fire damage."},{"name":"Fire Breath (Recharge 5-6)","desc":"DEX Save DC 17, 30-ft Cone. Failure: 56 (16d6) Fire damage, or half on success."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb, '[]'::jsonb,
   'Imperious crimson wyrms obsessed with gold hoards and volcanic dominion.'),

  ('dnd5e-2024', 'srd-5.2', null, 'vampire', 'Vampire', 'Undead', 'Medium', 'Lawful Evil',
   16, 'Natural Armor', 195, '23d8+92', '40 ft., Climb 40 ft.', 18, 18, 18, 17, 15, 18, 'DEX +9, CON +9, WIS +7, CHA +9', 'Perception +12, Stealth +9', 'Necrotic', null, null,
   'Darkvision 120 ft., Passive Perception 22', 'Common plus two languages', 13, 10000,
   array['Urban', 'Dungeon', 'Mountain'],
   '[{"name":"Legendary Resistance (3/Day)","desc":"Can choose to succeed on a failed saving throw."},{"name":"Misty Escape","desc":"Turns to mist instead of falling unconscious at 0 HP outside sunlight/running water."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes two Grave Strike attacks and uses Bite."},{"name":"Grave Strike","desc":"Melee Attack: +9 to hit, reach 5 ft. Hit: 8 (1d8 + 4) Bludgeoning plus 7 (2d6) Necrotic damage; target can be Grappled."},{"name":"Bite","desc":"CON Save DC 17 against willing, Grappled, or Incapacitated target: 6 (1d4 + 4) Piercing plus 13 (3d8) Necrotic; Vampire regains HP."}]'::jsonb,
   '[{"name":"Charm","desc":"WIS Save DC 17, 30 ft. Charmed for 24 hours."}]'::jsonb,
   '[]'::jsonb,
   '[{"name":"Deathless Strike","desc":"Moves up to half Speed and makes one Grave Strike attack."},{"name":"Beguile","desc":"Casts Command (save DC 17) on one creature it can see."}]'::jsonb,
   'Aristocratic lords of the night commanding mist, wolves, and shadowed keeps.'),

  ('dnd5e-2024', 'srd-5.2', null, 'adult-black-dragon', 'Adult Black Dragon', 'Dragon', 'Huge', 'Chaotic Evil',
   19, 'Natural Armor', 195, '17d12+85', '40 ft., Fly 80 ft., Swim 40 ft.', 23, 14, 21, 14, 13, 19, 'DEX +7, WIS +6', 'Perception +11, Stealth +7', null, 'Acid', null,
   'Blindsight 60 ft., Darkvision 120 ft., Passive Perception 21', 'Common, Draconic', 14, 11500,
   array['Swamp', 'Dungeon'],
   '[{"name":"Amphibious","desc":"Can breathe air and water."},{"name":"Legendary Resistance (3/Day)","desc":"Can choose to succeed on a failed saving throw."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes three Rend attacks."},{"name":"Rend","desc":"Melee Attack: +11 to hit, reach 10 ft. Hit: 13 (2d6 + 6) Slashing plus 4 (1d8) Acid damage."},{"name":"Acid Breath (Recharge 5-6)","desc":"DEX Save DC 18, 60-ft Line (5 ft. wide). Failure: 54 (12d8) Acid damage, half on success."}]'::jsonb,
   '[]'::jsonb, '[]'::jsonb,
   '[{"name":"Pounce","desc":"Moves up to half Speed and makes one Rend attack."},{"name":"Cloud of Insects","desc":"DEX Save DC 17, 20-ft radius cloud dealing 22 (4d10) Poison damage."}]'::jsonb,
   'Cruel swamp sovereigns whose corrosive breath dissolves stone ruins and armor alike.'),

  ('dnd5e-2024', 'srd-5.2', null, 'lich', 'Lich', 'Undead', 'Medium', 'Neutral Evil',
   20, 'Natural Armor', 315, '42d8+126', '30 ft.', 11, 16, 16, 21, 14, 16, 'DEX +10, CON +10, INT +12, WIS +9', 'Arcana +19, History +12, Insight +9, Perception +9', null, 'Cold, Lightning, Necrotic, Poison; Charmed, Exhaustion, Frightened, Paralyzed, Poisoned', null,
   'Truesight 120 ft., Passive Perception 19', 'All languages', 21, 33000,
   array['Dungeon', 'Underdark'],
   '[{"name":"Legendary Resistance (4/Day)","desc":"Can choose to succeed on a failed saving throw."},{"name":"Spirit Jar","desc":"Reforms beside its phylactery in 1d10 days if destroyed."}]'::jsonb,
   '[{"name":"Multiattack","desc":"Makes three Eldritch Burst attacks (can replace one with Spellcasting)."},{"name":"Eldritch Burst","desc":"Melee or Ranged Spell Attack: +12 to hit, reach 5 ft. or range 120 ft. Hit: 31 (4d12 + 5) Force damage."},{"name":"Spellcasting","desc":"Save DC 20, +12 to hit. Casts Finger of Death, Disintegrate, Fireball, Power Word Kill, and Counterspell."}]'::jsonb,
   '[]'::jsonb,
   '[{"name":"Protective Magic","desc":"Casts Counterspell or Shield in response to spells or attacks."}]'::jsonb,
   '[{"name":"Deathly Teleport","desc":"Teleports up to 60 ft. to an unoccupied space it can see."},{"name":"Disrupt Life","desc":"CON Save DC 20, 20-ft emanation: 31 (9d6) Necrotic damage, half on success."}]'::jsonb,
   'Undying archmages who bound their souls to arcane phylacteries in pursuit of eternity.')
on conflict (ruleset_id, slug) where owner_id is null do update set
  name = excluded.name,
  armor_class = excluded.armor_class,
  hit_points = excluded.hit_points,
  challenge_rating = excluded.challenge_rating,
  xp = excluded.xp,
  traits = excluded.traits,
  actions = excluded.actions,
  bonus_actions = excluded.bonus_actions,
  reactions = excluded.reactions,
  legendary_actions = excluded.legendary_actions,
  description = excluded.description;
