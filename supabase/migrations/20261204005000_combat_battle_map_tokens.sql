-- Battle Map visual support & Combatant token positioning/customization on /combat
alter table public.encounters
  add column if not exists battle_map_url text,
  add column if not exists show_grid boolean not null default false;

alter table public.encounter_combatants
  add column if not exists token_x numeric(5,2),
  add column if not exists token_y numeric(5,2),
  add column if not exists token_image text,
  add column if not exists token_size text not null default 'medium';

alter table public.encounter_combatants
  drop constraint if exists encounter_combatants_token_size_check;

alter table public.encounter_combatants
  add constraint encounter_combatants_token_size_check
  check (token_size in ('small', 'medium', 'large', 'huge'));
