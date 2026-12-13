import type { MonsterSpellEntry } from "./monster-spells";
import type { MonsterCombatWeaponOption } from "@/game/items/srd-equipment-catalog";
import { abilityModifier } from "@/game/rules/core";

export interface MercenaryPreset {
  slug: string;
  name: string;
  roleLabel: string;
  roleEmoji: string;
  hireCostGp: number;
  hireCostUnit: string;
  size: "Medium";
  creatureType: "Humanoid";
  alignment: string;
  armorClass: number;
  armorLabel: string;
  hitPoints: number;
  hitDice: string;
  speedFt: number;
  challengeRating: number;
  xp: number;
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  tokenImageUrl: string;
  description: string;
  traits: Array<{ name: string; desc: string }>;
  weapons: MonsterCombatWeaponOption[];
  spells: MonsterSpellEntry[];
}

export const MERCENARY_PRESETS: readonly MercenaryPreset[] = [
  {
    slug: "mercenary-guard",
    name: "Mercenary Guard (Tank)",
    roleLabel: "Tank / Pengawal Garis Depan",
    roleEmoji: "🛡️",
    hireCostGp: 6,
    hireCostUnit: "hari",
    size: "Medium",
    creatureType: "Humanoid",
    alignment: "Lawful Neutral",
    armorClass: 18,
    armorLabel: "Chain Mail & Shield",
    hitPoints: 32,
    hitDice: "5d8+10",
    speedFt: 30,
    challengeRating: 1,
    xp: 200,
    str: 16,
    dex: 12,
    con: 15,
    int: 10,
    wis: 12,
    cha: 11,
    tokenImageUrl: "/portraits/hd/dwarf/Character1_face1.png",
    description:
      "Pengawal bayaran berbaju zirah rantai dan perisai baja. Terlatih menahan serangan musuh di garis depan sambil melindungi anggota party yang lebih rapuh.",
    traits: [
      {
        name: "Formasi Perisai",
        desc: "Terbiasa berdiri di jarak 1 sq dari sekutu untuk memblokir jalur musuh dan memancing serangan ke arah dirinya.",
      },
    ],
    weapons: [
      {
        id: "longsword",
        name: "Longsword",
        attackBonus: 5,
        damageDice: "1d8+3",
        damageType: "slashing",
        rangeSq: 1,
        isRanged: false,
      },
      {
        id: "javelin",
        name: "Javelin",
        attackBonus: 5,
        damageDice: "1d6+3",
        damageType: "piercing",
        rangeSq: 6,
        isRanged: true,
      },
    ],
    spells: [],
  },
  {
    slug: "mercenary-archer",
    name: "Mercenary Archer",
    roleLabel: "Pemanah Jarak Jauh",
    roleEmoji: "🏹",
    hireCostGp: 8,
    hireCostUnit: "hari",
    size: "Medium",
    creatureType: "Humanoid",
    alignment: "Neutral",
    armorClass: 15,
    armorLabel: "Studded Leather",
    hitPoints: 26,
    hitDice: "4d8+8",
    speedFt: 30,
    challengeRating: 1,
    xp: 200,
    str: 11,
    dex: 16,
    con: 14,
    int: 11,
    wis: 14,
    cha: 10,
    tokenImageUrl: "/portraits/hd/elf/Character1_face1.png",
    description:
      "Penembak jitu bayaran bersenjata Longbow jarak 6 sq. Efektif melemahkan musuh dari belakang barisan party dan membawa Shortsword untuk pertahanan jarak dekat.",
    traits: [
      {
        name: "Mata Elang",
        desc: "Unggul menembak target hingga jarak 6 sq dari posisi aman di belakang tank.",
      },
    ],
    weapons: [
      {
        id: "longbow",
        name: "Longbow",
        attackBonus: 5,
        damageDice: "1d8+3",
        damageType: "piercing",
        rangeSq: 6,
        isRanged: true,
      },
      {
        id: "shortsword",
        name: "Shortsword",
        attackBonus: 5,
        damageDice: "1d6+3",
        damageType: "piercing",
        rangeSq: 1,
        isRanged: false,
      },
    ],
    spells: [],
  },
  {
    slug: "mercenary-battlemage",
    name: "Mercenary Battlemage",
    roleLabel: "Penyihir Tempur & Support",
    roleEmoji: "🔮",
    hireCostGp: 15,
    hireCostUnit: "hari",
    size: "Medium",
    creatureType: "Humanoid",
    alignment: "Neutral Good",
    armorClass: 14,
    armorLabel: "Mage Armor",
    hitPoints: 24,
    hitDice: "4d8+4",
    speedFt: 30,
    challengeRating: 2,
    xp: 450,
    str: 10,
    dex: 13,
    con: 12,
    int: 16,
    wis: 14,
    cha: 12,
    tokenImageUrl: "/portraits/hd/human/Character3_face1.png",
    description:
      "Penyihir sewaan akademi perang yang sanggup menembakkan sihir ofensif (Fire Bolt & Magic Missile), melindungi diri dengan Shield, serta memulihkan rekan dengan Cure Wounds.",
    traits: [
      {
        name: "Arcane Versatility",
        desc: "Dapat merapal Spell serangan jarak jauh maupun Cure Wounds (1 sq) untuk menyelamatkan anggota party yang tumbang.",
      },
    ],
    weapons: [
      {
        id: "quarterstaff",
        name: "Quarterstaff",
        attackBonus: 2,
        damageDice: "1d6",
        damageType: "bludgeoning",
        rangeSq: 1,
        isRanged: false,
      },
    ],
    spells: [
      {
        spellId: "merc-fire-bolt",
        slug: "fire-bolt",
        name: "Fire Bolt",
        level: 0,
        school: "Evocation",
        castingTime: "1 Action",
        rangeText: "120 feet",
        duration: "Instantaneous",
        concentration: false,
        description:
          "You hurl a mote of fire at a creature or object within range. Make a ranged spell attack against the target. On a hit, the target takes 1d10 fire damage.",
      },
      {
        spellId: "merc-magic-missile",
        slug: "magic-missile",
        name: "Magic Missile",
        level: 1,
        school: "Evocation",
        castingTime: "1 Action",
        rangeText: "120 feet",
        duration: "Instantaneous",
        concentration: false,
        description:
          "You create three glowing darts of magical force. Each dart hits a creature of your choice that you can see within range. A dart deals 1d4 + 1 force damage to its target.",
      },
      {
        spellId: "merc-cure-wounds",
        slug: "cure-wounds",
        name: "Cure Wounds",
        level: 1,
        school: "Abjuration",
        castingTime: "1 Action",
        rangeText: "Touch",
        duration: "Instantaneous",
        concentration: false,
        description:
          "A creature you touch regains a number of hit points equal to 1d8 + 3.",
      },
      {
        spellId: "merc-shield",
        slug: "shield",
        name: "Shield",
        level: 1,
        school: "Abjuration",
        castingTime: "1 Reaction",
        rangeText: "Self",
        duration: "1 round",
        concentration: false,
        description:
          "An invisible barrier of magical force appears and protects you, granting a +5 bonus to AC until the start of your next turn.",
      },
    ],
  },
  {
    slug: "mercenary-scout",
    name: "Mercenary Scout",
    roleLabel: "Pengintai & Skirmisher",
    roleEmoji: "🗡️",
    hireCostGp: 7,
    hireCostUnit: "hari",
    size: "Medium",
    creatureType: "Humanoid",
    alignment: "Chaotic Neutral",
    armorClass: 15,
    armorLabel: "Leather Armor",
    hitPoints: 28,
    hitDice: "5d8+5",
    speedFt: 35,
    challengeRating: 1,
    xp: 200,
    str: 12,
    dex: 16,
    con: 13,
    int: 12,
    wis: 15,
    cha: 11,
    tokenImageUrl: "/portraits/hd/human/Character5_face1.png",
    description:
      "Pengintai gesit berkecepatan 35 ft (7 sq) yang mahir mengapit musuh, membuka jalur pengintaian, dan bertarung fleksibel dengan Shortbow maupun Shortsword.",
    traits: [
      {
        name: "Langkah Cepat (35 ft)",
        desc: "Memiliki kecepatan gerak 7 petak (35 ft) per giliran untuk bermanuver ke sisi musuh dengan cepat.",
      },
    ],
    weapons: [
      {
        id: "shortbow",
        name: "Shortbow",
        attackBonus: 5,
        damageDice: "1d6+3",
        damageType: "piercing",
        rangeSq: 6,
        isRanged: true,
      },
      {
        id: "shortsword",
        name: "Shortsword",
        attackBonus: 5,
        damageDice: "1d6+3",
        damageType: "piercing",
        rangeSq: 1,
        isRanged: false,
      },
      {
        id: "dagger",
        name: "Dagger",
        attackBonus: 5,
        damageDice: "1d4+3",
        damageType: "piercing",
        rangeSq: 1,
        isRanged: false,
      },
    ],
    spells: [],
  },
] as const;

export function findMercenaryPresetBySlug(slug?: string | null): MercenaryPreset | null {
  if (!slug) return null;
  const clean = slug.trim().toLowerCase();
  return MERCENARY_PRESETS.find((m) => m.slug === clean) ?? null;
}

export function buildMercenaryNotesTag(preset: MercenaryPreset): string {
  return `[MERC:${preset.slug}] ${preset.roleLabel} · Sewa ${preset.hireCostGp} GP/${preset.hireCostUnit}`;
}

export function extractMercenarySlugFromNotes(notes?: string | null): string | null {
  if (!notes) return null;
  const match = notes.match(/\[MERC:([a-z0-9-]+)\]/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function findMercenaryPresetFromCombatant(comb: {
  name?: string | null;
  notes?: string | null;
}): MercenaryPreset | null {
  const fromTag = findMercenaryPresetBySlug(extractMercenarySlugFromNotes(comb.notes));
  if (fromTag) return fromTag;
  const lowerName = (comb.name ?? "").trim().toLowerCase();
  if (!lowerName) return null;
  return (
    MERCENARY_PRESETS.find((m) => lowerName.startsWith(m.name.toLowerCase())) ??
    MERCENARY_PRESETS.find((m) => lowerName.includes(m.slug.replace("mercenary-", "mercenary "))) ??
    null
  );
}

export function computeMercenaryDexMod(preset: MercenaryPreset): number {
  return abilityModifier(preset.dex);
}
