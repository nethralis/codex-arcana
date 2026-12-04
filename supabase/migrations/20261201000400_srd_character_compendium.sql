-- =============================================================================
-- D&D Companion — Migration 0004: Official SRD Compendium Seed
-- Legally distributable SRD 5.2 (CC-BY-4.0) Species, Classes, Subclasses,
-- Backgrounds, Equipment Items, and Spells.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Species (SRD 5.2)
-- -----------------------------------------------------------------------------
insert into public.species (ruleset_id, source_id, slug, name, size, speed, languages, traits, description)
values
  (
    'dnd5e-2024', 'srd-5.2', 'human', 'Human', 'Medium', 30,
    array['Common', 'One language of choice'],
    '[{"name":"Resourceful","summary":"Gain Heroic Inspiration whenever you finish a Long Rest."},{"name":"Skillful","summary":"Gain proficiency in one skill of your choice."},{"name":"Versatile","summary":"Gain an Origin feat of your choice."}]'::jsonb,
    'Adaptable, ambitious mortals found across every realm and culture.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'elf', 'Elf', 'Medium', 30,
    array['Common', 'Elvish'],
    '[{"name":"Darkvision","summary":"See in dim light within 60 feet as bright light, and in darkness as dim light."},{"name":"Fey Ancestry","summary":"Advantage on saving throws to avoid or end the Charmed condition."},{"name":"Keen Senses","summary":"Proficiency in Insight, Perception, or Survival."},{"name":"Trance","summary":"Finish a Long Rest in 4 hours of meditative reverie."}]'::jsonb,
    'Graceful beings of Fey lineage attuned to magic, nature, and long memory.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'dwarf', 'Dwarf', 'Medium', 30,
    array['Common', 'Dwarvish'],
    '[{"name":"Darkvision","summary":"Darkvision out to 120 feet."},{"name":"Dwarven Resilience","summary":"Resistance to Poison damage and Advantage on saves against the Poisoned condition."},{"name":"Dwarven Toughness","summary":"Hit Point maximum increases by 1 per character level."},{"name":"Stonecunning","summary":"Gain Tremorsense 60 ft on stone surfaces as a Bonus Action."}]'::jsonb,
    'Stout artisans, wardens, and delvers forged in mountain strongholds.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'halfling', 'Halfling', 'Small', 30,
    array['Common', 'Halfling'],
    '[{"name":"Brave","summary":"Advantage on saving throws to avoid or end the Frightened condition."},{"name":"Halfling Nimbleness","summary":"Move through the space of any creature at least one size larger than you."},{"name":"Luck","summary":"When you roll a 1 on the d20 of a D20 Test, you can reroll the die and must use the new roll."},{"name":"Naturally Stealthy","summary":"Take the Hide action even when obscured only by a creature one size larger."}]'::jsonb,
    'Clever, nimble folk blessed with uncanny luck and quiet courage.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'dragonborn', 'Dragonborn', 'Medium', 30,
    array['Common', 'Draconic'],
    '[{"name":"Draconic Ancestry","summary":"Choose a draconic lineage governing your Breath Weapon and Damage Resistance."},{"name":"Breath Weapon","summary":"Exhale destructive energy in a 15-ft cone or 30-ft line (1d10 scaling with level)."},{"name":"Damage Resistance","summary":"Resistance to the damage type of your Draconic Ancestry."},{"name":"Darkvision","summary":"Darkvision out to 60 feet."}]'::jsonb,
    'Proud kin of dragons carrying elemental breath and scaled resilience.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'gnome', 'Gnome', 'Small', 30,
    array['Common', 'Gnomish'],
    '[{"name":"Darkvision","summary":"Darkvision out to 60 feet."},{"name":"Gnomish Cunning","summary":"Advantage on Intelligence, Wisdom, and Charisma saving throws."},{"name":"Gnomish Lineage","summary":"Forest or Rock Gnome minor arcane traits."}]'::jsonb,
    'Inventive scholars, illusionists, and tinkerers brimming with curiosity.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'orc', 'Orc', 'Medium', 30,
    array['Common', 'Orc'],
    '[{"name":"Adrenaline Rush","summary":"Take the Dash action as a Bonus Action and gain Temporary Hit Points equal to your Proficiency Bonus."},{"name":"Darkvision","summary":"Darkvision out to 120 feet."},{"name":"Relentless Endurance","summary":"When reduced to 0 HP without dying outright, drop to 1 HP instead once per Long Rest."}]'::jsonb,
    'Indomitable wanderers and warriors renowned for endurance in battle.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'tiefling', 'Tiefling', 'Medium', 30,
    array['Common', 'Infernal'],
    '[{"name":"Darkvision","summary":"Darkvision out to 60 feet."},{"name":"Fiendish Legacy","summary":"Abyssal, Chthonic, or Infernal resistance and innate cantrip/spells."},{"name":"Otherworldly Presence","summary":"Know the Thaumaturgy cantrip."}]'::jsonb,
    'Mortals touched by lower-planar heritage who forge their own destiny.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'goliath', 'Goliath', 'Medium', 35,
    array['Common', 'Giant'],
    '[{"name":"Giant Ancestry","summary":"Invoke a supernatural boon inherited from Cloud, Fire, Frost, Hill, Stone, or Storm giants."},{"name":"Large Form","summary":"At level 5, grow to Large size for 10 minutes with Advantage on Strength checks."},{"name":"Powerful Build","summary":"Advantage to end Grappled and count as one size larger for carrying capacity."}]'::jsonb,
    'Towering descendants of giants at home on windswept crags and high peaks.'
  )
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  size = excluded.size,
  speed = excluded.speed,
  languages = excluded.languages,
  traits = excluded.traits,
  description = excluded.description;

-- -----------------------------------------------------------------------------
-- Classes (SRD 5.2 — all 12 core classes)
-- -----------------------------------------------------------------------------
insert into public.classes
  (ruleset_id, source_id, slug, name, hit_die, primary_abilities, saving_throw_proficiencies,
   armor_proficiencies, weapon_proficiencies, skill_choice_count, skill_options, expertise_count,
   spellcasting_ability, spellcaster_progression, starting_gold, starting_equipment_slugs, features, description)
values
  (
    'dnd5e-2024', 'srd-5.2', 'barbarian', 'Barbarian', 12,
    array['str'], array['str', 'con'],
    array['Light armor', 'Medium armor', 'Shields'], array['Simple weapons', 'Martial weapons'],
    2, array['animal_handling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'], 0,
    null, 'none', 75, array['greataxe', 'handaxe', 'explorers-pack'],
    '[{"level":1,"name":"Rage","description":"Enter a primal Rage as a Bonus Action: resistance to Bludgeoning, Piercing, and Slashing damage, bonus melee STR damage, and Advantage on STR checks and saves."},{"level":1,"name":"Unarmored Defense","description":"While wearing no armor, AC equals 10 + DEX modifier + CON modifier (shields allowed)."},{"level":1,"name":"Weapon Mastery","description":"Use mastery properties of two melee weapons."}]'::jsonb,
    'Fierce warriors who channel primal fury and shrug off punishing blows.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'bard', 'Bard', 8,
    array['cha'], array['dex', 'cha'],
    array['Light armor'], array['Simple weapons'],
    3, array['acrobatics', 'animal_handling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight_of_hand', 'stealth', 'survival'], 0,
    'cha', 'full', 90, array['rapier', 'leather-armor', 'dagger'],
    '[{"level":1,"name":"Bardic Inspiration","description":"Grant a d6 Bardic Inspiration die as a Bonus Action (uses equal to CHA modifier, minimum 1)."},{"level":1,"name":"Spellcasting","description":"Cast prepared Bard spells using Charisma as your spellcasting ability."}]'::jsonb,
    'Wandering chroniclers and weavers of music, words, and arcane resonance.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'cleric', 'Cleric', 8,
    array['wis'], array['wis', 'cha'],
    array['Light armor', 'Medium armor', 'Shields'], array['Simple weapons'],
    2, array['history', 'insight', 'medicine', 'persuasion', 'religion'], 0,
    'wis', 'full', 110, array['mace', 'scale-mail', 'shield', 'priests-pack'],
    '[{"level":1,"name":"Spellcasting","description":"Prepare and cast Cleric spells using Wisdom."},{"level":1,"name":"Divine Order","description":"Choose Protector (heavy armor & martial weapons) or Thaumaturge (extra cantrip & Arcana/Religion bonus)."}]'::jsonb,
    'Conduits of sacred power who mend allies and smite enemies of their faith.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'druid', 'Druid', 8,
    array['wis'], array['int', 'wis'],
    array['Light armor', 'Shields'], array['Simple weapons'],
    2, array['arcana', 'animal_handling', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'], 0,
    'wis', 'full', 50, array['quarterstaff', 'leather-armor', 'shield', 'herbalism-kit', 'explorers-pack'],
    '[{"level":1,"name":"Druidic","description":"Know the secret Druidic language and always have Speak with Animals prepared."},{"level":1,"name":"Primal Order","description":"Choose Magician or Warden."},{"level":1,"name":"Spellcasting","description":"Prepare and cast Druid spells using Wisdom."}]'::jsonb,
    'Guardians of the wild who command elemental storms and beastly forms.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'fighter', 'Fighter', 10,
    array['str', 'dex'], array['str', 'con'],
    array['Light armor', 'Medium armor', 'Heavy armor', 'Shields'], array['Simple weapons', 'Martial weapons'],
    2, array['acrobatics', 'animal_handling', 'athletics', 'history', 'insight', 'intimidation', 'persuasion', 'perception', 'survival'], 0,
    null, 'none', 155, array['chain-mail', 'longsword', 'shield', 'light-crossbow', 'explorers-pack'],
    '[{"level":1,"name":"Fighting Style","description":"Gain a Fighting Style feat such as Defense, Dueling, or Great Weapon Fighting."},{"level":1,"name":"Second Wind","description":"As a Bonus Action, regain 1d10 + Fighter level Hit Points."},{"level":1,"name":"Weapon Mastery","description":"Master three kinds of Simple or Martial weapons."}]'::jsonb,
    'Masters of martial arms, battlefield tactics, and disciplined steel.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'monk', 'Monk', 8,
    array['dex', 'wis'], array['str', 'dex'],
    array[]::text[], array['Simple weapons', 'Martial light weapons'],
    2, array['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'], 0,
    null, 'none', 50, array['quarterstaff', 'dagger', 'explorers-pack'],
    '[{"level":1,"name":"Martial Arts","description":"Use DEX for unarmed strikes and Monk weapons, roll d6 Martial Arts die, and make an Unarmed Strike as a Bonus Action."},{"level":1,"name":"Unarmored Defense","description":"While wearing no armor and wielding no shield, AC equals 10 + DEX modifier + WIS modifier."}]'::jsonb,
    'Ascetic martial artists who harness inner focus for swift, precise strikes.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'paladin', 'Paladin', 10,
    array['str', 'cha'], array['wis', 'cha'],
    array['Light armor', 'Medium armor', 'Heavy armor', 'Shields'], array['Simple weapons', 'Martial weapons'],
    2, array['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'], 0,
    'cha', 'half', 150, array['chain-mail', 'longsword', 'shield', 'priests-pack'],
    '[{"level":1,"name":"Lay on Hands","description":"Replenish a healing pool equal to 5 × Paladin level to restore HP or remove Poisoned."},{"level":1,"name":"Spellcasting","description":"Prepare and cast Paladin spells using Charisma."},{"level":1,"name":"Weapon Mastery","description":"Use mastery properties of two weapons."}]'::jsonb,
    'Sworn champions bound by sacred oaths to stand against darkness.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'ranger', 'Ranger', 10,
    array['dex', 'wis'], array['str', 'dex'],
    array['Light armor', 'Medium armor', 'Shields'], array['Simple weapons', 'Martial weapons'],
    3, array['animal_handling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'], 0,
    'wis', 'half', 150, array['studded-leather', 'shortsword', 'longbow', 'explorers-pack'],
    '[{"level":1,"name":"Spellcasting","description":"Prepare and cast Ranger spells using Wisdom."},{"level":1,"name":"Favored Enemy","description":"Always have Hunter''s Mark prepared and cast it twice without expending a spell slot per Long Rest."},{"level":1,"name":"Weapon Mastery","description":"Use mastery properties of two weapons."}]'::jsonb,
    'Relentless trackers and horizon wardens who blend archery, steel, and nature magic.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'rogue', 'Rogue', 8,
    array['dex'], array['dex', 'int'],
    array['Light armor'], array['Simple weapons', 'Martial finesse or light weapons'],
    4, array['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'persuasion', 'sleight_of_hand', 'stealth'], 2,
    null, 'none', 100, array['leather-armor', 'shortsword', 'dagger', 'shortbow', 'thieves-tools', 'burglars-pack'],
    '[{"level":1,"name":"Expertise","description":"Double your Proficiency Bonus in two proficient skills of your choice."},{"level":1,"name":"Sneak Attack","description":"Deal extra 1d6 damage once per turn with a Finesse or Ranged weapon when you have Advantage or an ally adjacent to the target."},{"level":1,"name":"Thieves'' Cant","description":"Know Thieves'' Cant and one additional language."}]'::jsonb,
    'Shadow-walkers, infiltrators, and precision strikers who turn cunning into lethality.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'sorcerer', 'Sorcerer', 6,
    array['cha'], array['con', 'cha'],
    array[]::text[], array['Simple weapons'],
    2, array['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'], 0,
    'cha', 'full', 50, array['quarterstaff', 'dagger', 'explorers-pack'],
    '[{"level":1,"name":"Spellcasting","description":"Cast Sorcerer spells using innate Charisma magic."},{"level":1,"name":"Innate Sorcery","description":"Unleash arcane surge as a Bonus Action for 1 minute: +1 Sorcerer spell save DC and Advantage on Sorcerer spell attacks."}]'::jsonb,
    'Wielders of raw, bloodline-born arcane power shaped by sheer willpower.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'warlock', 'Warlock', 8,
    array['cha'], array['wis', 'cha'],
    array['Light armor'], array['Simple weapons'],
    2, array['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'], 0,
    'cha', 'pact', 100, array['leather-armor', 'dagger', 'quarterstaff', 'scholars-pack'],
    '[{"level":1,"name":"Eldritch Invocations","description":"Learn an Eldritch Invocation such as Pact of the Blade, Pact of the Tome, or Agonizing Blast."},{"level":1,"name":"Pact Magic","description":"Cast Warlock spells using Charisma; Pact Magic slots recharge on Short or Long Rest."}]'::jsonb,
    'Seekers of forbidden pacts who wield invocations and fast-recovering Pact Magic.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'wizard', 'Wizard', 6,
    array['int'], array['int', 'wis'],
    array[]::text[], array['Simple weapons'],
    2, array['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'], 0,
    'int', 'full', 55, array['quarterstaff', 'scholars-pack'],
    '[{"level":1,"name":"Spellcasting","description":"Maintain a spellbook and prepare Wizard spells using Intelligence."},{"level":1,"name":"Ritual Adept","description":"Cast any ritual spell in your spellbook without having it prepared."},{"level":1,"name":"Arcane Recovery","description":"Once per day after a Short Rest, recover expended spell slots totaling up to half your Wizard level (rounded up)."}]'::jsonb,
    'Disciplined arcane scholars who master the deepest mysteries of spellcraft.'
  )
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  hit_die = excluded.hit_die,
  primary_abilities = excluded.primary_abilities,
  saving_throw_proficiencies = excluded.saving_throw_proficiencies,
  armor_proficiencies = excluded.armor_proficiencies,
  weapon_proficiencies = excluded.weapon_proficiencies,
  skill_choice_count = excluded.skill_choice_count,
  skill_options = excluded.skill_options,
  expertise_count = excluded.expertise_count,
  spellcasting_ability = excluded.spellcasting_ability,
  spellcaster_progression = excluded.spellcaster_progression,
  starting_gold = excluded.starting_gold,
  starting_equipment_slugs = excluded.starting_equipment_slugs,
  features = excluded.features,
  description = excluded.description;

-- -----------------------------------------------------------------------------
-- Subclasses (SRD 5.2 — 12 iconic SRD subclasses)
-- -----------------------------------------------------------------------------
insert into public.subclasses (ruleset_id, source_id, class_slug, slug, name, unlock_level, features, description)
values
  ('dnd5e-2024', 'srd-5.2', 'barbarian', 'berserker', 'Path of the Berserker', 3,
   '[{"level":3,"name":"Frenzy","description":"Deal extra d6s equal to your Rage Damage bonus on your first Reckless hit each turn."}]'::jsonb,
   'Channel untamed battle fury into devastating reckless blows.'),
  ('dnd5e-2024', 'srd-5.2', 'bard', 'lore', 'College of Lore', 3,
   '[{"level":3,"name":"Bonus Proficiencies","description":"Gain proficiency with three skills of your choice."},{"level":3,"name":"Cutting Words","description":"Use a Reaction and Bardic Inspiration die to subtract from an enemy''s attack, ability check, or damage roll."}]'::jsonb,
   'Collectors of secrets, scholarship, and sharp-tongued wit.'),
  ('dnd5e-2024', 'srd-5.2', 'cleric', 'life-domain', 'Life Domain', 3,
   '[{"level":3,"name":"Disciple of Life","description":"Healing spells you cast with a spell slot restore additional HP equal to 2 + the spell slot level."},{"level":3,"name":"Preserve Life","description":"Expend Channel Divinity to distribute healing equal to 5 × Cleric level."}]'::jsonb,
   'Devoted healers who channel radiant vitality to sustain the fallen.'),
  ('dnd5e-2024', 'srd-5.2', 'druid', 'circle-of-the-land', 'Circle of the Land', 3,
   '[{"level":3,"name":"Circle Spells","description":"Attune to Arid, Polar, Temperate, or Tropical land spells after each Long Rest."},{"level":3,"name":"Land''s Aid","description":"Expend Wild Shape to bloom healing thorns in a 10-ft sphere."}]'::jsonb,
   'Mystics bound to ancient biomes and leylines of the natural world.'),
  ('dnd5e-2024', 'srd-5.2', 'fighter', 'champion', 'Champion', 3,
   '[{"level":3,"name":"Improved Critical","description":"Your weapon and unarmed attack rolls score a Critical Hit on a roll of 19 or 20."},{"level":3,"name":"Remarkable Athlete","description":"Advantage on Initiative and Athletics checks."}]'::jsonb,
   'Relentless physical paragons who strike with deadly precision.'),
  ('dnd5e-2024', 'srd-5.2', 'monk', 'open-hand', 'Warrior of the Open Hand', 3,
   '[{"level":3,"name":"Open Hand Technique","description":"Flurry of Blows hits can Addle, Push 15 ft, or Topple targets Prone."}]'::jsonb,
   'Unarmed masters who control combat flow with pressure strikes and throws.'),
  ('dnd5e-2024', 'srd-5.2', 'paladin', 'devotion', 'Oath of Devotion', 3,
   '[{"level":3,"name":"Sacred Weapon","description":"Expend Channel Divinity as part of Attack to imbue a melee weapon with +CHA modifier to attack rolls and radiant light."}]'::jsonb,
   'Exemplars of honor, justice, and radiant resolve.'),
  ('dnd5e-2024', 'srd-5.2', 'ranger', 'hunter', 'Hunter', 3,
   '[{"level":3,"name":"Hunter''s Prey","description":"Choose Colossus Slayer (+1d8 to wounded foes) or Horde Breaker (extra attack against adjacent foe)."}]'::jsonb,
   'Adaptable monster slayers who study and exploit every quarry.'),
  ('dnd5e-2024', 'srd-5.2', 'rogue', 'thief', 'Thief', 3,
   '[{"level":3,"name":"Fast Hands","description":"Use Cunning Action for Sleight of Hand, disarming traps, or taking the Utilize/Magic item action."},{"level":3,"name":"Second-Story Work","description":"Gain a Climb Speed equal to your Speed and DEX-boosted jumps."}]'::jsonb,
   'Acrobatic delves specialists, relic hunters, and nimble opportunists.'),
  ('dnd5e-2024', 'srd-5.2', 'sorcerer', 'draconic', 'Draconic Sorcery', 3,
   '[{"level":3,"name":"Draconic Resilience","description":"HP maximum increases by 3 (+1 per Sorcerer level), and unarmored AC equals 10 + DEX + CHA."}]'::jsonb,
   'Arcane casters whose magic manifests draconic scales and elemental might.'),
  ('dnd5e-2024', 'srd-5.2', 'warlock', 'fiend', 'Fiend Patron', 3,
   '[{"level":3,"name":"Dark One''s Blessing","description":"Gain Temporary HP equal to CHA modifier + Warlock level when an enemy within 10 ft drops to 0 HP."}]'::jsonb,
   'Pact-bearers empowered by infernal resilience and hellfire spells.'),
  ('dnd5e-2024', 'srd-5.2', 'wizard', 'evoker', 'Evoker', 3,
   '[{"level":3,"name":"Potent Cantrip","description":"Targets that succeed on saves against your damaging cantrips still take half damage."},{"level":3,"name":"Sculpt Spells","description":"Protect allies from your Evocation area-of-effect spells."}]'::jsonb,
   'Battle-mages who sculpt destructive elemental blasts with surgical control.')
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  unlock_level = excluded.unlock_level,
  features = excluded.features,
  description = excluded.description;

-- -----------------------------------------------------------------------------
-- Backgrounds (SRD 5.2)
-- -----------------------------------------------------------------------------
insert into public.backgrounds
  (ruleset_id, source_id, slug, name, skill_proficiencies, tool_proficiencies,
   starting_gold, starting_equipment, feature_name, feature_description, description)
values
  (
    'dnd5e-2024', 'srd-5.2', 'acolyte', 'Acolyte',
    array['insight', 'religion'], array['Calligrapher''s Supplies'],
    8, array['Holy Symbol', 'Parchment (10 sheets)', 'Robe', 'Prayer Book'],
    'Temple Sanctuary', 'Clergy and shrines of your faith offer shelter, modest healing, and counsel.',
    'Devoted attendant trained in sacred rites, scripture, and temple lore.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'criminal', 'Criminal',
    array['sleight_of_hand', 'stealth'], array['Thieves'' Tools'],
    16, array['Crowbar', '2 Pouches', 'Traveler''s Clothes', '2 Daggers'],
    'Underworld Contact', 'Maintain a reliable liaison to fences, smugglers, and guild whispers.',
    'Veteran of back-alley syndicates, heists, and clandestine dealings.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'folk-hero', 'Folk Hero',
    array['animal_handling', 'survival'], array['Artisan''s Tools'],
    10, array['Shovel', 'Iron Pot', 'Common Clothes'],
    'Rustic Hospitality', 'Common folk shelter and shield you when you stand up for their communities.',
    'A champion risen from humble origins through courage in a moment of crisis.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'noble', 'Noble',
    array['history', 'persuasion'], array['Gaming Set'],
    29, array['Fine Clothes', 'Signet Ring', 'Perfume'],
    'Position of Privilege', 'High society welcomes you into courts and salons while commoners note your crest.',
    'Scion of an influential house versed in heraldry, statecraft, and etiquette.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'sage', 'Sage',
    array['arcana', 'history'], array['Calligrapher''s Supplies'],
    8, array['Quarterstaff', 'Book of Lore', 'Parchment (8 sheets)', 'Robe'],
    'Researcher', 'When you do not know a piece of lore, you know which archive, library, or scholar holds it.',
    'Keeper of ancient manuscripts, astral charts, and forgotten histories.'
  ),
  (
    'dnd5e-2024', 'srd-5.2', 'soldier', 'Soldier',
    array['athletics', 'intimidation'], array['Gaming Set'],
    14, array['Spear', 'Shortbow', '20 Arrows', 'Healer''s Kit', 'Traveler''s Clothes'],
    'Military Rank', 'Veterans and garrison troops recognize your former rank and extend camp courtesy.',
    'Battle-tested campaigner drilled in formation warfare, watch duty, and grit.'
  )
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  skill_proficiencies = excluded.skill_proficiencies,
  tool_proficiencies = excluded.tool_proficiencies,
  starting_gold = excluded.starting_gold,
  starting_equipment = excluded.starting_equipment,
  feature_name = excluded.feature_name,
  feature_description = excluded.feature_description,
  description = excluded.description;

-- -----------------------------------------------------------------------------
-- Equipment & Items (SRD 5.2)
-- -----------------------------------------------------------------------------
insert into public.items
  (ruleset_id, source_id, slug, name, category, rarity, weight, cost_gp,
   armor_class_base, dex_cap, damage_dice, damage_type, weapon_finesse, weapon_ranged, magic_bonus, properties, description)
values
  -- Weapons
  ('dnd5e-2024', 'srd-5.2', 'dagger', 'Dagger', 'weapon', 'common', 1, 2, null, null, '1d4', 'piercing', true, false, 0, array['Finesse', 'Light', 'Thrown (20/60)'], 'Balanced double-edged blade suited for close quarters or throwing.'),
  ('dnd5e-2024', 'srd-5.2', 'handaxe', 'Handaxe', 'weapon', 'common', 2, 5, null, null, '1d6', 'slashing', false, false, 0, array['Light', 'Thrown (20/60)'], 'Compact single-handed axe balanced for melee or hurling.'),
  ('dnd5e-2024', 'srd-5.2', 'mace', 'Mace', 'weapon', 'common', 4, 5, null, null, '1d6', 'bludgeoning', false, false, 0, array['Simple'], 'Flanged iron head mounted on a reinforced haft.'),
  ('dnd5e-2024', 'srd-5.2', 'quarterstaff', 'Quarterstaff', 'weapon', 'common', 4, 0.2, null, null, '1d6', 'bludgeoning', false, false, 0, array['Versatile (1d8)'], 'Hardwood staff favored by travelers, monks, and arcanists.'),
  ('dnd5e-2024', 'srd-5.2', 'shortsword', 'Shortsword', 'weapon', 'common', 2, 10, null, null, '1d6', 'piercing', true, false, 0, array['Finesse', 'Light'], 'Nimble thrusting blade prized by skirmishers and rogues.'),
  ('dnd5e-2024', 'srd-5.2', 'rapier', 'Rapier', 'weapon', 'common', 2, 25, null, null, '1d8', 'piercing', true, false, 0, array['Finesse'], 'Slender dueling blade engineered for swift, precise thrusts.'),
  ('dnd5e-2024', 'srd-5.2', 'longsword', 'Longsword', 'weapon', 'common', 3, 15, null, null, '1d8', 'slashing', false, false, 0, array['Versatile (1d10)'], 'Cruciform knightly blade wielded in one or two hands.'),
  ('dnd5e-2024', 'srd-5.2', 'greatsword', 'Greatsword', 'weapon', 'common', 6, 50, null, null, '2d6', 'slashing', false, false, 0, array['Heavy', 'Two-Handed'], 'Two-handed warblade capable of cleaving through heavy opposition.'),
  ('dnd5e-2024', 'srd-5.2', 'greataxe', 'Greataxe', 'weapon', 'common', 7, 30, null, null, '1d12', 'slashing', false, false, 0, array['Heavy', 'Two-Handed'], 'Massive crescent war-axe built for devastating swings.'),
  ('dnd5e-2024', 'srd-5.2', 'shortbow', 'Shortbow', 'weapon', 'common', 2, 25, null, null, '1d6', 'piercing', false, true, 0, array['Ammunition (80/320)', 'Two-Handed'], 'Compact recurve bow suited for mobile scouts.'),
  ('dnd5e-2024', 'srd-5.2', 'longbow', 'Longbow', 'weapon', 'common', 2, 50, null, null, '1d8', 'piercing', false, true, 0, array['Ammunition (150/600)', 'Heavy', 'Two-Handed'], 'Tall yew warbow with commanding range.'),
  ('dnd5e-2024', 'srd-5.2', 'light-crossbow', 'Light Crossbow', 'weapon', 'common', 5, 25, null, null, '1d8', 'piercing', false, true, 0, array['Ammunition (80/320)', 'Loading', 'Two-Handed'], 'Lever-cocked crossbow firing heavy quarrels.'),

  -- Armor & Shields
  ('dnd5e-2024', 'srd-5.2', 'leather-armor', 'Leather Armor', 'armor', 'common', 10, 10, 11, null, null, null, false, false, 0, array['Light Armor'], 'Boiled leather cuirass and shoulders allowing unrestricted agility.'),
  ('dnd5e-2024', 'srd-5.2', 'studded-leather', 'Studded Leather Armor', 'armor', 'common', 13, 45, 12, null, null, null, false, false, 0, array['Light Armor'], 'Supple leather reinforced with close-set steel rivets.'),
  ('dnd5e-2024', 'srd-5.2', 'chain-shirt', 'Chain Shirt', 'armor', 'common', 20, 50, 13, 2, null, null, false, false, 0, array['Medium Armor'], 'Interlocking steel rings worn between layers of cloth.'),
  ('dnd5e-2024', 'srd-5.2', 'scale-mail', 'Scale Mail', 'armor', 'common', 45, 50, 14, 2, null, null, false, false, 0, array['Medium Armor', 'Stealth Disadvantage'], 'Overlapping metal scales backed with leather.'),
  ('dnd5e-2024', 'srd-5.2', 'breastplate', 'Breastplate', 'armor', 'common', 20, 400, 14, 2, null, null, false, false, 0, array['Medium Armor'], 'Fitted steel cuirass protecting vital organs without hindering stealth.'),
  ('dnd5e-2024', 'srd-5.2', 'half-plate', 'Half Plate Armor', 'armor', 'common', 40, 750, 15, 2, null, null, false, false, 0, array['Medium Armor', 'Stealth Disadvantage'], 'Shaped steel plates over mail greaves and gauntlets.'),
  ('dnd5e-2024', 'srd-5.2', 'chain-mail', 'Chain Mail', 'armor', 'common', 55, 75, 16, 0, null, null, false, false, 0, array['Heavy Armor', 'STR 13', 'Stealth Disadvantage'], 'Full hauberk of interlocking rings over quilted padding.'),
  ('dnd5e-2024', 'srd-5.2', 'plate-armor', 'Plate Armor', 'armor', 'common', 65, 1500, 18, 0, null, null, false, false, 0, array['Heavy Armor', 'STR 15', 'Stealth Disadvantage'], 'Full harness of articulated steel plates.'),
  ('dnd5e-2024', 'srd-5.2', 'shield', 'Shield', 'shield', 'common', 6, 10, 2, null, null, null, false, false, 0, array['+2 AC'], 'Wood or steel shield strapped to the forearm (+2 AC).'),

  -- Gear, Packs, Tools, Consumables, Magic Items
  ('dnd5e-2024', 'srd-5.2', 'explorers-pack', 'Explorer''s Pack', 'gear', 'common', 55, 10, null, null, null, null, false, false, 0, array['Pack'], 'Includes backpack, bedroll, mess kit, tinderbox, 10 torches, 10 days of rations, waterskin, and 50 ft hempen rope.'),
  ('dnd5e-2024', 'srd-5.2', 'burglars-pack', 'Burglar''s Pack', 'gear', 'common', 42, 16, null, null, null, null, false, false, 0, array['Pack'], 'Includes backpack, ball bearings, bell, 5 candles, crowbar, hooded lantern, oil flasks, rations, tinderbox, waterskin, and rope.'),
  ('dnd5e-2024', 'srd-5.2', 'priests-pack', 'Priest''s Pack', 'gear', 'common', 29, 33, null, null, null, null, false, false, 0, array['Pack'], 'Includes backpack, blanket, holy water, lamp, 7 days of rations, robe, and tinderbox.'),
  ('dnd5e-2024', 'srd-5.2', 'scholars-pack', 'Scholar''s Pack', 'gear', 'common', 22, 40, null, null, null, null, false, false, 0, array['Pack'], 'Includes backpack, book, ink, ink pen, lamp, 10 flasks of oil, 10 sheets of parchment, and tinderbox.'),
  ('dnd5e-2024', 'srd-5.2', 'thieves-tools', 'Thieves'' Tools', 'tool', 'common', 1, 25, null, null, null, null, false, false, 0, array['DEX Check'], 'Lockpicks, small mirror, narrow-bladed scissors, and pliers for disarming traps and picking locks.'),
  ('dnd5e-2024', 'srd-5.2', 'herbalism-kit', 'Herbalism Kit', 'tool', 'common', 3, 5, null, null, null, null, false, false, 0, array['Tool'], 'Pouches, clippers, mortar and pestle for identifying plants and brewing remedies.'),
  ('dnd5e-2024', 'srd-5.2', 'healers-kit', 'Healer''s Kit', 'gear', 'common', 3, 5, null, null, null, null, false, false, 0, array['10 Uses'], 'Bandages, salves, and splints allowing stabilization of a 0-HP creature without a Medicine check.'),
  ('dnd5e-2024', 'srd-5.2', 'potion-of-healing', 'Potion of Healing', 'consumable', 'common', 0.5, 50, null, null, '2d4+2', 'healing', false, false, 0, array['Bonus Action'], 'Ruby-red draught that restores 2d4 + 2 Hit Points when consumed.'),
  ('dnd5e-2024', 'srd-5.2', 'longsword-plus-1', 'Longsword +1', 'magic', 'uncommon', 3, 500, null, null, '1d8', 'slashing', false, false, 1, array['Versatile (1d10)', '+1 Attack & Damage'], 'Finely runed blade granting a +1 bonus to attack and damage rolls.'),
  ('dnd5e-2024', 'srd-5.2', 'bag-of-holding', 'Bag of Holding', 'magic', 'uncommon', 5, 400, null, null, null, null, false, false, 0, array['Extradimensional'], 'Holds up to 500 pounds in a 64-cubic-foot interior while weighing only 5 pounds.'),
  ('dnd5e-2024', 'srd-5.2', 'cloak-of-protection', 'Cloak of Protection', 'magic', 'uncommon', 1, 500, null, null, null, null, false, false, 0, array['Attunement'], 'Grants a +1 bonus to Armor Class and saving throws while attuned.')
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  category = excluded.category,
  rarity = excluded.rarity,
  weight = excluded.weight,
  cost_gp = excluded.cost_gp,
  armor_class_base = excluded.armor_class_base,
  dex_cap = excluded.dex_cap,
  damage_dice = excluded.damage_dice,
  damage_type = excluded.damage_type,
  weapon_finesse = excluded.weapon_finesse,
  weapon_ranged = excluded.weapon_ranged,
  magic_bonus = excluded.magic_bonus,
  properties = excluded.properties,
  description = excluded.description;

-- -----------------------------------------------------------------------------
-- Spells (SRD 5.2 — Cantrips through Level 5 across all caster classes)
-- -----------------------------------------------------------------------------
insert into public.spells
  (ruleset_id, source_id, slug, name, level, school, casting_time, range_text, components,
   duration, concentration, ritual, classes, description, higher_level)
values
  -- Cantrips (Level 0)
  ('dnd5e-2024', 'srd-5.2', 'eldritch-blast', 'Eldritch Blast', 0, 'Evocation', 'Action', '120 feet', 'V, S',
   'Instantaneous', false, false, array['warlock'],
   'Hurl a beam of crackling force energy. Make a ranged spell attack against one creature or object within range; on a hit, the target takes 1d10 Force damage.',
   'Creates additional beams at higher character levels: two beams at level 5, three at level 11, and four at level 17.'),
  ('dnd5e-2024', 'srd-5.2', 'fire-bolt', 'Fire Bolt', 0, 'Evocation', 'Action', '120 feet', 'V, S',
   'Instantaneous', false, false, array['sorcerer', 'wizard'],
   'Launch a mote of flame at a creature or object within range. Make a ranged spell attack; on a hit, the target takes 1d10 Fire damage.',
   'Damage increases by 1d10 at levels 5 (2d10), 11 (3d10), and 17 (4d10).'),
  ('dnd5e-2024', 'srd-5.2', 'guidance', 'Guidance', 0, 'Divination', 'Action', 'Touch', 'V, S',
   'Up to 1 minute', true, false, array['cleric', 'druid'],
   'Touch a willing creature and choose one skill. Until the spell ends, the creature adds 1d4 to any ability check using the chosen skill.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'light', 'Light', 0, 'Evocation', 'Action', 'Touch', 'V, M (a firefly or phosphorescent moss)',
   '1 hour', false, false, array['bard', 'cleric', 'sorcerer', 'wizard'],
   'Touch one Large or smaller object that is not worn or carried by an unwilling creature. The object sheds Bright Light in a 20-foot radius and Dim Light for an additional 20 feet.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'mage-hand', 'Mage Hand', 0, 'Conjuration', 'Action', '30 feet', 'V, S',
   '1 minute', false, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'A spectral floating hand appears at a point within range. It can manipulate an object, open unlocked doors or containers, stow or retrieve items, or pour out vials (up to 10 lb); it cannot attack.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'prestidigitation', 'Prestidigitation', 0, 'Transmutation', 'Action', '10 feet', 'V, S',
   'Up to 1 hour', false, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'Perform minor arcane tricks: harmless sensory effects, light or snuff a candle/torch, clean or soil an object, chill/warm/flavor material, or conjure a brief trinket.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'sacred-flame', 'Sacred Flame', 0, 'Evocation', 'Action', '60 feet', 'V, S',
   'Instantaneous', false, false, array['cleric'],
   'Flame-like radiance descends on a creature you can see within range. The target must succeed on a Dexterity saving throw (ignoring cover) or take 1d8 Radiant damage.',
   'Damage increases by 1d8 at levels 5 (2d8), 11 (3d8), and 17 (4d8).'),
  ('dnd5e-2024', 'srd-5.2', 'vicious-mockery', 'Vicious Mockery', 0, 'Enchantment', 'Action', '60 feet', 'V',
   'Instantaneous', false, false, array['bard'],
   'Unleash a string of enchanted insults at a creature that can hear you. On a failed Wisdom save, it takes 1d6 Psychic damage and has Disadvantage on its next attack roll before the end of its next turn.',
   'Damage increases by 1d6 at levels 5 (2d6), 11 (3d6), and 17 (4d6).'),

  -- Level 1
  ('dnd5e-2024', 'srd-5.2', 'bless', 'Bless', 1, 'Enchantment', 'Action', '30 feet', 'V, S, M (holy water)',
   'Up to 1 minute', true, false, array['cleric', 'paladin'],
   'Bless up to three creatures within range. Whenever a target makes an attack roll or saving throw before the spell ends, it adds 1d4 to the roll.',
   'Target one additional creature for each spell slot level above 1.'),
  ('dnd5e-2024', 'srd-5.2', 'cure-wounds', 'Cure Wounds', 1, 'Abjuration', 'Action', 'Touch', 'V, S',
   'Instantaneous', false, false, array['bard', 'cleric', 'druid', 'paladin', 'ranger'],
   'A creature you touch regains Hit Points equal to 2d8 + your spellcasting ability modifier.',
   'Healing increases by 2d8 for each spell slot level above 1.'),
  ('dnd5e-2024', 'srd-5.2', 'detect-magic', 'Detect Magic', 1, 'Divination', 'Action', 'Self (30-ft aura)', 'V, S',
   'Up to 10 minutes', true, true, array['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'],
   'Sense the presence of magical effects within 30 feet and take a Magic action to discern faint auras and schools of magic.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'faerie-fire', 'Faerie Fire', 1, 'Evocation', 'Action', '60 feet', 'V',
   'Up to 1 minute', true, false, array['bard', 'druid'],
   'Objects and creatures in a 20-foot Cube are outlined in blue, green, or violet light on a failed Dexterity save. Attack rolls against affected targets have Advantage, and they cannot benefit from being Invisible.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'guiding-bolt', 'Guiding Bolt', 1, 'Evocation', 'Action', '120 feet', 'V, S',
   '1 round', false, false, array['cleric'],
   'A flash of radiant light streaks toward a creature. Make a ranged spell attack; on a hit, the target takes 4d6 Radiant damage and the next attack roll against it before the end of your next turn has Advantage.',
   'Damage increases by 1d6 for each spell slot level above 1.'),
  ('dnd5e-2024', 'srd-5.2', 'healing-word', 'Healing Word', 1, 'Abjuration', 'Bonus Action', '60 feet', 'V',
   'Instantaneous', false, false, array['bard', 'cleric', 'druid'],
   'A creature of your choice that you can see within range regains Hit Points equal to 2d4 + your spellcasting ability modifier.',
   'Healing increases by 2d4 for each spell slot level above 1.'),
  ('dnd5e-2024', 'srd-5.2', 'hex', 'Hex', 1, 'Enchantment', 'Bonus Action', '90 feet', 'V, S, M (petrified eye of a newt)',
   'Up to 1 hour', true, false, array['warlock'],
   'Place a curse on a creature within range: deal an extra 1d6 Necrotic damage whenever you hit it with an attack roll, and impose Disadvantage on ability checks made with one chosen ability.',
   'Duration extends to 4 hours with a level 2 slot, 8 hours at level 3–4, or 24 hours at level 5+.'),
  ('dnd5e-2024', 'srd-5.2', 'hunters-mark', 'Hunter''s Mark', 1, 'Divination', 'Bonus Action', '90 feet', 'V',
   'Up to 1 hour', true, false, array['ranger'],
   'Mystically mark a quarry within range. Deal an extra 1d6 Force damage whenever you hit it with an attack roll, and gain Advantage on Wisdom (Perception or Survival) checks to find it.',
   'Duration extends up to 8 hours with a level 3–4 slot, or 24 hours with a level 5+ slot.'),
  ('dnd5e-2024', 'srd-5.2', 'mage-armor', 'Mage Armor', 1, 'Abjuration', 'Action', 'Touch', 'V, S, M (piece of cured leather)',
   '8 hours', false, false, array['sorcerer', 'wizard'],
   'Touch a willing unarmored creature; its base Armor Class becomes 13 + its Dexterity modifier until the spell ends or it dons armor.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'magic-missile', 'Magic Missile', 1, 'Evocation', 'Action', '120 feet', 'V, S',
   'Instantaneous', false, false, array['sorcerer', 'wizard'],
   'Create three glowing darts of magical force. Each dart automatically hits a creature of your choice that you can see within range, dealing 1d4 + 1 Force damage.',
   'Creates one additional dart for each spell slot level above 1.'),
  ('dnd5e-2024', 'srd-5.2', 'shield-spell', 'Shield', 1, 'Abjuration', 'Reaction', 'Self', 'V, S',
   '1 round', false, false, array['sorcerer', 'wizard'],
   'Reaction when hit by an attack roll or targeted by Magic Missile: gain a +5 bonus to AC (including against the triggering attack) and take no damage from Magic Missile until the start of your next turn.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'sleep', 'Sleep', 1, 'Enchantment', 'Action', '60 feet', 'V, S, M (pinch of fine sand)',
   'Up to 1 minute', true, false, array['bard', 'sorcerer', 'wizard'],
   'Creatures of your choice in a 5-foot-radius Sphere must succeed on a Wisdom save or become Incapacitated until the end of their next turn, then fall Unconscious on a second failed save.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'thunderwave', 'Thunderwave', 1, 'Evocation', 'Action', 'Self (15-ft cube)', 'V, S',
   'Instantaneous', false, false, array['bard', 'druid', 'sorcerer', 'wizard'],
   'A wave of concussive force sweeps out in a 15-foot Cube. Creatures make a Constitution save, taking 2d8 Thunder damage and being pushed 10 feet on a failure, or half damage on a success.',
   'Damage increases by 1d8 for each spell slot level above 1.'),

  -- Level 2
  ('dnd5e-2024', 'srd-5.2', 'hold-person', 'Hold Person', 2, 'Enchantment', 'Action', '60 feet', 'V, S, M (small straight piece of iron)',
   'Up to 1 minute', true, false, array['bard', 'cleric', 'druid', 'sorcerer', 'warlock', 'wizard'],
   'Choose a Humanoid you can see within range. The target must succeed on a Wisdom saving throw or have the Paralyzed condition for the duration (repeating the save at the end of each of its turns).',
   'Target one additional Humanoid for each spell slot level above 2.'),
  ('dnd5e-2024', 'srd-5.2', 'invisibility', 'Invisibility', 2, 'Illusion', 'Action', 'Touch', 'V, S, M (eyelash encased in gum arabic)',
   'Up to 1 hour', true, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'A creature you touch has the Invisible condition until the spell ends. The spell ends early immediately after the target makes an attack roll, deals damage, or casts a spell.',
   'Target one additional creature for each spell slot level above 2.'),
  ('dnd5e-2024', 'srd-5.2', 'lesser-restoration', 'Lesser Restoration', 2, 'Abjuration', 'Bonus Action', 'Touch', 'V, S',
   'Instantaneous', false, false, array['bard', 'cleric', 'druid', 'paladin', 'ranger'],
   'Touch a creature and end one condition on it: Blinded, Deafened, Paralyzed, or Poisoned.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'misty-step', 'Misty Step', 2, 'Conjuration', 'Bonus Action', 'Self', 'V',
   'Instantaneous', false, false, array['sorcerer', 'warlock', 'wizard'],
   'Briefly surrounded by silvery mist, you teleport up to 30 feet to an unoccupied space you can see.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'scorching-ray', 'Scorching Ray', 2, 'Evocation', 'Action', '120 feet', 'V, S',
   'Instantaneous', false, false, array['sorcerer', 'wizard'],
   'Hurl three rays of fire at targets within range. Make a ranged spell attack for each ray; on a hit, the target takes 2d6 Fire damage.',
   'Create one additional ray for each spell slot level above 2.'),
  ('dnd5e-2024', 'srd-5.2', 'shatter', 'Shatter', 2, 'Evocation', 'Action', '60 feet', 'V, S, M (chip of mica)',
   'Instantaneous', false, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'A ringing burst erupts in a 10-foot-radius Sphere. Creatures make a Constitution save, taking 3d8 Thunder damage on a failure or half as much on a success.',
   'Damage increases by 1d8 for each spell slot level above 2.'),
  ('dnd5e-2024', 'srd-5.2', 'spiritual-weapon', 'Spiritual Weapon', 2, 'Evocation', 'Bonus Action', '60 feet', 'V, S',
   'Up to 1 minute', true, false, array['cleric'],
   'Create a floating spectral force weapon that makes a melee spell attack on cast and as a Bonus Action on later turns, dealing 1d8 + your spellcasting ability modifier Force damage.',
   'Damage increases by 1d8 for every slot level above 2.'),
  ('dnd5e-2024', 'srd-5.2', 'web', 'Web', 2, 'Conjuration', 'Action', '60 feet', 'V, S, M (bit of spiderweb)',
   'Up to 1 hour', true, false, array['sorcerer', 'wizard'],
   'Conjure thick, sticky webbing filling a 20-foot Cube of Difficult Terrain that Lightly Obscures the area and Restrains creatures that fail a Dexterity save.',
   null),

  -- Level 3
  ('dnd5e-2024', 'srd-5.2', 'counterspell', 'Counterspell', 3, 'Abjuration', 'Reaction', '60 feet', 'S',
   'Instantaneous', false, false, array['sorcerer', 'warlock', 'wizard'],
   'Reaction when you see a creature within 60 feet casting a spell with Verbal, Somatic, or Material components: the target makes a Constitution save; on a failure, the spell dissipates with no effect (slot not expended).',
   null),
  ('dnd5e-2024', 'srd-5.2', 'dispel-magic', 'Dispel Magic', 3, 'Abjuration', 'Action', '120 feet', 'V, S',
   'Instantaneous', false, false, array['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'],
   'Choose one creature, object, or magical effect within range. Ongoing spells of level 3 or lower on the target end immediately; for higher-level spells, make a spellcasting ability check (DC 10 + spell level).',
   'Automatically ends spells of a level less than or equal to the slot expended.'),
  ('dnd5e-2024', 'srd-5.2', 'fireball', 'Fireball', 3, 'Evocation', 'Action', '150 feet', 'V, S, M (tiny ball of bat guano and sulfur)',
   'Instantaneous', false, false, array['sorcerer', 'wizard'],
   'A bright streak flashes from your finger to a point within range and blossoms into a 20-foot-radius Sphere of flame. Creatures make a Dexterity save, taking 8d6 Fire damage on a failure or half on a success.',
   'Damage increases by 1d6 for each spell slot level above 3.'),
  ('dnd5e-2024', 'srd-5.2', 'fly', 'Fly', 3, 'Transmutation', 'Action', 'Touch', 'V, S, M (wing feather)',
   'Up to 10 minutes', true, false, array['sorcerer', 'warlock', 'wizard'],
   'Touch a willing creature; for the duration, the target gains a Fly Speed of 60 feet and can hover.',
   'Target one additional creature for each spell slot level above 3.'),
  ('dnd5e-2024', 'srd-5.2', 'haste', 'Haste', 3, 'Transmutation', 'Action', '30 feet', 'V, S, M (shaving of licorice root)',
   'Up to 1 minute', true, false, array['sorcerer', 'wizard'],
   'A willing creature''s Speed is doubled, it gains +2 AC, Advantage on Dexterity saves, and an additional action each turn (one weapon attack, Dash, Disengage, Hide, or Utilize). A wave of lethargy follows when the spell ends.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'hypnotic-pattern', 'Hypnotic Pattern', 3, 'Illusion', 'Action', '120 feet', 'S, M (glowing stick of incense)',
   'Up to 1 minute', true, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'Weave a twisting pattern of colors inside a 30-foot Cube. Creatures that see it make a Wisdom save; on a failure, they become Charmed, Incapacitated, and have Speed 0 until shaken or damaged.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'revivify', 'Revivify', 3, 'Necromancy', 'Action', 'Touch', 'V, S, M (diamonds worth 300+ GP, consumed)',
   'Instantaneous', false, false, array['cleric', 'druid', 'paladin', 'ranger'],
   'Touch a creature that has died within the last minute. That creature returns to life with 1 Hit Point.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'spirit-guardians', 'Spirit Guardians', 3, 'Conjuration', 'Action', 'Self (15-ft emanation)', 'V, S, M (holy symbol)',
   'Up to 10 minutes', true, false, array['cleric'],
   'Protective spirits surround you in a 15-foot Emanation, halving chosen foes'' Speed and dealing 3d8 Radiant or Necrotic damage on a failed Wisdom save (half on success).',
   'Damage increases by 1d8 for each spell slot level above 3.'),

  -- Level 4 & 5
  ('dnd5e-2024', 'srd-5.2', 'banishment', 'Banishment', 4, 'Abjuration', 'Action', '30 feet', 'V, S, M (distasteful item)',
   'Up to 1 minute', true, false, array['cleric', 'paladin', 'sorcerer', 'warlock', 'wizard'],
   'Attempt to banish one creature you can see to a harmless demiplane (or its home plane) on a failed Charisma saving throw.',
   'Target one additional creature for each spell slot level above 4.'),
  ('dnd5e-2024', 'srd-5.2', 'dimension-door', 'Dimension Door', 4, 'Conjuration', 'Action', '500 feet', 'V',
   'Instantaneous', false, false, array['bard', 'sorcerer', 'warlock', 'wizard'],
   'Teleport yourself and up to one willing Medium or smaller ally within 5 feet to any spot within 500 feet.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'polymorph', 'Polymorph', 4, 'Transmutation', 'Action', '60 feet', 'V, S, M (caterpillar cocoon)',
   'Up to 1 hour', true, false, array['bard', 'druid', 'sorcerer', 'wizard'],
   'Transform a creature within range (Wisdom save if unwilling) into a Beast with a Challenge Rating less than or equal to the target''s level or CR, granting Temporary HP equal to the Beast''s HP.',
   null),
  ('dnd5e-2024', 'srd-5.2', 'cone-of-cold', 'Cone of Cold', 5, 'Evocation', 'Action', 'Self (60-ft cone)', 'V, S, M (small crystal or glass cone)',
   'Instantaneous', false, false, array['druid', 'sorcerer', 'wizard'],
   'A blast of freezing air erupts in a 60-foot Cone. Each creature makes a Constitution save, taking 8d8 Cold damage on a failure or half as much on a success.',
   'Damage increases by 1d8 for each spell slot level above 5.'),
  ('dnd5e-2024', 'srd-5.2', 'greater-restoration', 'Greater Restoration', 5, 'Abjuration', 'Action', 'Touch', 'V, S, M (diamond dust worth 100+ GP, consumed)',
   'Instantaneous', false, false, array['bard', 'cleric', 'druid', 'paladin', 'ranger'],
   'Imbue a creature you touch with positive energy to end Exhaustion (-1 level), Charmed, Petrified, a curse, or any reduction to ability scores or HP maximum.',
   null)
on conflict (ruleset_id, slug) do update set
  name = excluded.name,
  level = excluded.level,
  school = excluded.school,
  casting_time = excluded.casting_time,
  range_text = excluded.range_text,
  components = excluded.components,
  duration = excluded.duration,
  concentration = excluded.concentration,
  ritual = excluded.ritual,
  classes = excluded.classes,
  description = excluded.description,
  higher_level = excluded.higher_level;
