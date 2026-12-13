/**
 * Comprehensive D&D 5e (SRD 5.1 & 5.2) Weapons & Armor Handbook Catalog
 * + Monster SRD Weapon Resolver for DM Combat & Monster Builder.
 */

import { getWeaponRangeSquares } from "@/game/rules/grid-units";

export type SrdWeaponCategory =
  | "Simple Melee"
  | "Simple Ranged"
  | "Martial Melee"
  | "Martial Ranged";

export interface SrdWeaponEntry {
  id: string;
  name: string;
  category: SrdWeaponCategory;
  damageDice: string;
  damageType: string;
  rangeSq: number;
  isRanged: boolean;
  isFinesse: boolean;
  properties: string[];
  costGp: number;
  weightLb: number;
}

export type SrdArmorCategory = "Light" | "Medium" | "Heavy" | "Shield";

export interface SrdArmorEntry {
  id: string;
  name: string;
  category: SrdArmorCategory;
  acBase: number;
  acFormula: string;
  stealthDisadvantage: boolean;
  strReq: number | null;
  costGp: number;
  weightLb: number;
}

export interface SrdAmmunitionEntry {
  id: string;
  name: string;
  inventoryName: string;
  packQty: number;
  costCp: number;
  weightLb: number;
  descriptionId: string;
  descriptionEn: string;
}

export const SRD_AMMUNITION_CATALOG: readonly SrdAmmunitionEntry[] = [
  {
    id: "arrows-20",
    name: "Arrows (20)",
    inventoryName: "Arrows",
    packQty: 20,
    costCp: 100, // 1 GP
    weightLb: 1,
    descriptionId: "1 tabung berisi 20 anak panah standar untuk Shortbow & Longbow.",
    descriptionEn: "Quiver bundle of 20 standard arrows for Shortbows & Longbows.",
  },
  {
    id: "crossbow-bolts-20",
    name: "Crossbow Bolts (20)",
    inventoryName: "Crossbow Bolts",
    packQty: 20,
    costCp: 100, // 1 GP
    weightLb: 1.5,
    descriptionId: "1 wadah berisi 20 baut panah baja untuk Light, Heavy, & Hand Crossbow.",
    descriptionEn: "Case of 20 steel bolts for Light, Heavy, and Hand Crossbows.",
  },
  {
    id: "sling-bullets-20",
    name: "Sling Bullets (20)",
    inventoryName: "Sling Bullets",
    packQty: 20,
    costCp: 4, // 4 CP
    weightLb: 1.5,
    descriptionId: "1 kantong berisi 20 peluru batu/timah bulat untuk Sling.",
    descriptionEn: "Pouch of 20 rounded lead/stone bullets for Slings.",
  },
  {
    id: "blowgun-needles-50",
    name: "Blowgun Needles (50)",
    inventoryName: "Blowgun Needles",
    packQty: 50,
    costCp: 100, // 1 GP
    weightLb: 1,
    descriptionId: "1 kotak berisi 50 jarum sumpit tajam untuk Blowgun.",
    descriptionEn: "Case of 50 sharp needles for Blowguns.",
  },
];

export const SRD_WEAPONS_CATALOG: readonly SrdWeaponEntry[] = [
  // Simple Melee
  { id: "club", name: "Club", category: "Simple Melee", damageDice: "1d4", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Light"], costGp: 0.1, weightLb: 2 },
  { id: "dagger", name: "Dagger", category: "Simple Melee", damageDice: "1d4", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: true, properties: ["Finesse", "Light", "Thrown (2/6 sq)"], costGp: 2, weightLb: 1 },
  { id: "greatclub", name: "Greatclub", category: "Simple Melee", damageDice: "1d8", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Two-Handed"], costGp: 0.2, weightLb: 10 },
  { id: "handaxe", name: "Handaxe", category: "Simple Melee", damageDice: "1d6", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Light", "Thrown (2/6 sq)"], costGp: 5, weightLb: 2 },
  { id: "javelin", name: "Javelin", category: "Simple Melee", damageDice: "1d6", damageType: "piercing", rangeSq: 3, isRanged: false, isFinesse: false, properties: ["Thrown (3/6 sq)"], costGp: 0.5, weightLb: 2 },
  { id: "light-hammer", name: "Light Hammer", category: "Simple Melee", damageDice: "1d4", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Light", "Thrown (2/6 sq)"], costGp: 2, weightLb: 2 },
  { id: "mace", name: "Mace", category: "Simple Melee", damageDice: "1d6", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: [], costGp: 5, weightLb: 4 },
  { id: "quarterstaff", name: "Quarterstaff", category: "Simple Melee", damageDice: "1d6", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Versatile (1d8)"], costGp: 0.2, weightLb: 4 },
  { id: "sickle", name: "Sickle", category: "Simple Melee", damageDice: "1d4", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Light"], costGp: 1, weightLb: 2 },
  { id: "spear", name: "Spear", category: "Simple Melee", damageDice: "1d6", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Thrown (2/6 sq)", "Versatile (1d8)"], costGp: 1, weightLb: 3 },

  // Simple Ranged (All Bows & Crossbows unified at 6 sq per Codex Arcana tactical grid!)
  { id: "light-crossbow", name: "Light Crossbow", category: "Simple Ranged", damageDice: "1d8", damageType: "piercing", rangeSq: 6, isRanged: true, isFinesse: false, properties: ["Ammunition", "Loading", "Ranged", "Two-Handed"], costGp: 25, weightLb: 5 },
  { id: "dart", name: "Dart", category: "Simple Ranged", damageDice: "1d4", damageType: "piercing", rangeSq: 3, isRanged: true, isFinesse: true, properties: ["Finesse", "Ranged", "Thrown (2/6 sq)"], costGp: 0.05, weightLb: 0.25 },
  { id: "shortbow", name: "Shortbow", category: "Simple Ranged", damageDice: "1d6", damageType: "piercing", rangeSq: 6, isRanged: true, isFinesse: false, properties: ["Ammunition", "Ranged", "Two-Handed"], costGp: 25, weightLb: 2 },
  { id: "sling", name: "Sling", category: "Simple Ranged", damageDice: "1d4", damageType: "bludgeoning", rangeSq: 3, isRanged: true, isFinesse: false, properties: ["Ammunition", "Ranged"], costGp: 0.1, weightLb: 0 },

  // Martial Melee
  { id: "battleaxe", name: "Battleaxe", category: "Martial Melee", damageDice: "1d8", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Versatile (1d10)"], costGp: 10, weightLb: 4 },
  { id: "flail", name: "Flail", category: "Martial Melee", damageDice: "1d8", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: [], costGp: 10, weightLb: 2 },
  { id: "glaive", name: "Glaive", category: "Martial Melee", damageDice: "1d10", damageType: "slashing", rangeSq: 2, isRanged: false, isFinesse: false, properties: ["Heavy", "Reach", "Two-Handed"], costGp: 20, weightLb: 6 },
  { id: "greataxe", name: "Greataxe", category: "Martial Melee", damageDice: "1d12", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Heavy", "Two-Handed"], costGp: 30, weightLb: 7 },
  { id: "greatsword", name: "Greatsword", category: "Martial Melee", damageDice: "2d6", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Heavy", "Two-Handed"], costGp: 50, weightLb: 6 },
  { id: "halberd", name: "Halberd", category: "Martial Melee", damageDice: "1d10", damageType: "slashing", rangeSq: 2, isRanged: false, isFinesse: false, properties: ["Heavy", "Reach", "Two-Handed"], costGp: 20, weightLb: 6 },
  { id: "longsword", name: "Longsword", category: "Martial Melee", damageDice: "1d8", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Versatile (1d10)"], costGp: 15, weightLb: 3 },
  { id: "maul", name: "Maul", category: "Martial Melee", damageDice: "2d6", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Heavy", "Two-Handed"], costGp: 10, weightLb: 10 },
  { id: "morningstar", name: "Morningstar", category: "Martial Melee", damageDice: "1d8", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: false, properties: [], costGp: 15, weightLb: 4 },
  { id: "pike", name: "Pike", category: "Martial Melee", damageDice: "1d10", damageType: "piercing", rangeSq: 2, isRanged: false, isFinesse: false, properties: ["Heavy", "Reach", "Two-Handed"], costGp: 5, weightLb: 18 },
  { id: "rapier", name: "Rapier", category: "Martial Melee", damageDice: "1d8", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: true, properties: ["Finesse"], costGp: 25, weightLb: 2 },
  { id: "scimitar", name: "Scimitar", category: "Martial Melee", damageDice: "1d6", damageType: "slashing", rangeSq: 1, isRanged: false, isFinesse: true, properties: ["Finesse", "Light"], costGp: 25, weightLb: 3 },
  { id: "shortsword", name: "Shortsword", category: "Martial Melee", damageDice: "1d6", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: true, properties: ["Finesse", "Light"], costGp: 10, weightLb: 2 },
  { id: "trident", name: "Trident", category: "Martial Melee", damageDice: "1d8", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Thrown (2/6 sq)", "Versatile (1d10)"], costGp: 5, weightLb: 4 },
  { id: "war-pick", name: "War Pick", category: "Martial Melee", damageDice: "1d8", damageType: "piercing", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Versatile (1d10)"], costGp: 5, weightLb: 2 },
  { id: "warhammer", name: "Warhammer", category: "Martial Melee", damageDice: "1d8", damageType: "bludgeoning", rangeSq: 1, isRanged: false, isFinesse: false, properties: ["Versatile (1d10)"], costGp: 15, weightLb: 5 },
  { id: "whip", name: "Whip", category: "Martial Melee", damageDice: "1d4", damageType: "slashing", rangeSq: 2, isRanged: false, isFinesse: true, properties: ["Finesse", "Reach"], costGp: 2, weightLb: 3 },

  // Martial Ranged
  { id: "blowgun", name: "Blowgun", category: "Martial Ranged", damageDice: "1", damageType: "piercing", rangeSq: 5, isRanged: true, isFinesse: false, properties: ["Ammunition", "Loading", "Ranged"], costGp: 10, weightLb: 1 },
  { id: "hand-crossbow", name: "Hand Crossbow", category: "Martial Ranged", damageDice: "1d6", damageType: "piercing", rangeSq: 6, isRanged: true, isFinesse: false, properties: ["Ammunition", "Light", "Loading", "Ranged"], costGp: 75, weightLb: 3 },
  { id: "heavy-crossbow", name: "Heavy Crossbow", category: "Martial Ranged", damageDice: "1d10", damageType: "piercing", rangeSq: 6, isRanged: true, isFinesse: false, properties: ["Ammunition", "Heavy", "Loading", "Ranged", "Two-Handed"], costGp: 50, weightLb: 18 },
  { id: "longbow", name: "Longbow", category: "Martial Ranged", damageDice: "1d8", damageType: "piercing", rangeSq: 6, isRanged: true, isFinesse: false, properties: ["Ammunition", "Heavy", "Ranged", "Two-Handed"], costGp: 50, weightLb: 2 },
];

export const SRD_ARMOR_CATALOG: readonly SrdArmorEntry[] = [
  // Light
  { id: "padded", name: "Padded Armor", category: "Light", acBase: 11, acFormula: "11 + DEX", stealthDisadvantage: true, strReq: null, costGp: 5, weightLb: 8 },
  { id: "leather", name: "Leather Armor", category: "Light", acBase: 11, acFormula: "11 + DEX", stealthDisadvantage: false, strReq: null, costGp: 10, weightLb: 10 },
  { id: "studded-leather", name: "Studded Leather Armor", category: "Light", acBase: 12, acFormula: "12 + DEX", stealthDisadvantage: false, strReq: null, costGp: 45, weightLb: 13 },
  // Medium
  { id: "hide", name: "Hide Armor", category: "Medium", acBase: 12, acFormula: "12 + DEX (maks +2)", stealthDisadvantage: false, strReq: null, costGp: 10, weightLb: 12 },
  { id: "chain-shirt", name: "Chain Shirt", category: "Medium", acBase: 13, acFormula: "13 + DEX (maks +2)", stealthDisadvantage: false, strReq: null, costGp: 50, weightLb: 20 },
  { id: "scale-mail", name: "Scale Mail", category: "Medium", acBase: 14, acFormula: "14 + DEX (maks +2)", stealthDisadvantage: true, strReq: null, costGp: 50, weightLb: 45 },
  { id: "breastplate", name: "Breastplate", category: "Medium", acBase: 14, acFormula: "14 + DEX (maks +2)", stealthDisadvantage: false, strReq: null, costGp: 400, weightLb: 20 },
  { id: "half-plate", name: "Half Plate", category: "Medium", acBase: 15, acFormula: "15 + DEX (maks +2)", stealthDisadvantage: true, strReq: null, costGp: 750, weightLb: 40 },
  // Heavy
  { id: "ring-mail", name: "Ring Mail", category: "Heavy", acBase: 14, acFormula: "14 (tetap)", stealthDisadvantage: true, strReq: null, costGp: 30, weightLb: 40 },
  { id: "chain-mail", name: "Chain Mail", category: "Heavy", acBase: 16, acFormula: "16 (tetap)", stealthDisadvantage: true, strReq: 13, costGp: 75, weightLb: 55 },
  { id: "splint", name: "Splint Armor", category: "Heavy", acBase: 17, acFormula: "17 (tetap)", stealthDisadvantage: true, strReq: 15, costGp: 200, weightLb: 60 },
  { id: "plate", name: "Plate Armor", category: "Heavy", acBase: 18, acFormula: "18 (tetap)", stealthDisadvantage: true, strReq: 15, costGp: 1500, weightLb: 65 },
  // Shield
  { id: "shield", name: "Shield", category: "Shield", acBase: 2, acFormula: "+2 AC", stealthDisadvantage: false, strReq: null, costGp: 10, weightLb: 6 },
];

export interface MonsterCombatWeaponOption {
  id: string;
  name: string;
  attackBonus: number;
  damageDice: string;
  damageType: string;
  rangeSq: number;
  isRanged: boolean;
}

const SRD_WEAPON_BY_ID = new Map(SRD_WEAPONS_CATALOG.map((w) => [w.id, w]));

const MONSTER_DEFAULT_SRD_LOADOUTS: Array<{
  pattern: RegExp;
  weaponIds: string[];
}> = [
  { pattern: /\b(archer|pemanah|marksman|sniper|ranger)\b/i, weaponIds: ["longbow", "shortsword"] },
  { pattern: /\b(scout|pengintai)\b/i, weaponIds: ["longbow", "shortsword"] },
  { pattern: /\b(goblin)\b/i, weaponIds: ["scimitar", "shortbow"] },
  { pattern: /\b(skeleton|tengkorak)\b/i, weaponIds: ["shortsword", "shortbow"] },
  { pattern: /\b(bandit captain|kapten bandit)\b/i, weaponIds: ["scimitar", "dagger"] },
  { pattern: /\b(bandit|perampok|thug|cultist)\b/i, weaponIds: ["scimitar", "light-crossbow"] },
  { pattern: /\b(guard|penjaga|soldier|prajurit)\b/i, weaponIds: ["spear", "shortsword"] },
  { pattern: /\b(knight|ksatria|veteran|paladin)\b/i, weaponIds: ["greatsword", "heavy-crossbow"] },
  { pattern: /\b(orc|ork)\b/i, weaponIds: ["greataxe", "javelin"] },
  { pattern: /\b(hobgoblin)\b/i, weaponIds: ["longsword", "longbow"] },
  { pattern: /\b(bugbear)\b/i, weaponIds: ["morningstar", "javelin"] },
  { pattern: /\b(kobold)\b/i, weaponIds: ["dagger", "sling"] },
  { pattern: /\b(ogre|hill giant)\b/i, weaponIds: ["greatclub", "javelin"] },
  { pattern: /\b(assassin|spy)\b/i, weaponIds: ["shortsword", "hand-crossbow"] },
  { pattern: /\b(zombie)\b/i, weaponIds: ["club"] },
];

/**
 * Formats an SRD weapon as a monster action entry so DM can insert it directly
 * inside the Create/Edit Monster form.
 */
export function buildMonsterActionFromSrdWeapon(
  weapon: SrdWeaponEntry,
  attackBonus = 4,
  damageBonus = 2,
): { name: string; description: string } {
  const hitSign = attackBonus >= 0 ? `+${attackBonus}` : `${attackBonus}`;
  const dmgFormula =
    damageBonus === 0
      ? weapon.damageDice
      : damageBonus > 0
        ? `${weapon.damageDice}+${damageBonus}`
        : `${weapon.damageDice}${damageBonus}`;
  const rangeKind = weapon.isRanged
    ? `Ranged Weapon Attack (${weapon.rangeSq} sq)`
    : `Melee Weapon Attack (${weapon.rangeSq} sq)`;
  return {
    name: weapon.name,
    description: `${rangeKind}: ${hitSign} to hit, hit: ${dmgFormula} ${weapon.damageType} damage.`,
  };
}

/**
 * Resolves actionable SRD weapon attacks for a Monster combatant on the Battle Map:
 * 1. Parses any structured attack actions from `monster.actions` JSON (extracting +hit, dice, & range)
 * 2. Augments with authentic SRD default loadouts (e.g., Archer -> Longbow 6 sq + Shortsword 1 sq)
 * 3. Falls back cleanly to a Melee Strike (1 sq) if monster is a beast/custom without weapon text.
 */
export function resolveMonsterSrdWeapons(input: {
  monsterName: string;
  monsterSlug?: string | null;
  actionsJson?: unknown;
  strMod?: number;
  dexMod?: number;
  challengeRating?: number;
}): MonsterCombatWeaponOption[] {
  const strMod = input.strMod ?? 1;
  const dexMod = input.dexMod ?? 1;
  const pb =
    (input.challengeRating ?? 0.5) >= 9
      ? 4
      : (input.challengeRating ?? 0.5) >= 5
        ? 3
        : 2;

  const results: MonsterCombatWeaponOption[] = [];
  const seenNames = new Set<string>();

  // 1. Parse structured actions JSON from monster statblock
  if (Array.isArray(input.actionsJson)) {
    for (const raw of input.actionsJson) {
      if (!raw || typeof raw !== "object") continue;
      const name = String((raw as { name?: unknown }).name ?? "").trim();
      const desc = String((raw as { description?: unknown; desc?: unknown }).description ?? (raw as { desc?: unknown }).desc ?? "").trim();
      if (!name || /multiattack/i.test(name)) continue;

      const hitMatch = desc.match(/([+-]\d+)\s*to\s*hit/i);
      const diceMatch = desc.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)/i);
      const isRanged =
        /ranged/i.test(desc) ||
        getWeaponRangeSquares(name, false).maxSq > 1;
      const rangeSpec = getWeaponRangeSquares(name, isRanged);
      const matchedCatalog = SRD_WEAPONS_CATALOG.find(
        (w) => w.name.toLowerCase() === name.toLowerCase(),
      );
      const abilMod =
        matchedCatalog?.isRanged
          ? dexMod
          : matchedCatalog?.isFinesse
            ? Math.max(strMod, dexMod)
            : strMod;

      const parsedHit = hitMatch
        ? Number.parseInt(hitMatch[1]!, 10)
        : abilMod + pb;
      const defaultDice = matchedCatalog
        ? abilMod > 0
          ? `${matchedCatalog.damageDice}+${abilMod}`
          : abilMod < 0
            ? `${matchedCatalog.damageDice}${abilMod}`
            : matchedCatalog.damageDice
        : "1d6+2";
      const parsedDice = diceMatch
        ? diceMatch[1]!.replace(/\s+/g, "")
        : defaultDice;

      seenNames.add(name.toLowerCase());
      results.push({
        id: `action:${name.toLowerCase().replace(/\s+/g, "-")}`,
        name,
        attackBonus: Number.isFinite(parsedHit) ? parsedHit : 4,
        damageDice: parsedDice,
        damageType: matchedCatalog?.damageType ?? "slashing",
        rangeSq: matchedCatalog?.rangeSq ?? rangeSpec.maxSq,
        isRanged: matchedCatalog?.isRanged ?? isRanged,
      });
    }
  }

  // 2. Augment with built-in SRD monster loadouts (Archer, Guard, Bandit, Skeleton, Goblin, etc.)
  const haystack = `${input.monsterName} ${input.monsterSlug ?? ""}`;
  for (const preset of MONSTER_DEFAULT_SRD_LOADOUTS) {
    if (!preset.pattern.test(haystack)) continue;
    for (const wId of preset.weaponIds) {
      const w = SRD_WEAPON_BY_ID.get(wId);
      if (!w || seenNames.has(w.name.toLowerCase())) continue;
      const abilMod = w.isRanged
        ? dexMod
        : w.isFinesse
          ? Math.max(strMod, dexMod)
          : strMod;
      const dmg =
        abilMod > 0
          ? `${w.damageDice}+${abilMod}`
          : abilMod < 0
            ? `${w.damageDice}${abilMod}`
            : w.damageDice;
      seenNames.add(w.name.toLowerCase());
      results.push({
        id: `srd:${w.id}`,
        name: w.name,
        attackBonus: abilMod + pb,
        damageDice: dmg,
        damageType: w.damageType,
        rangeSq: w.rangeSq,
        isRanged: w.isRanged,
      });
    }
    break;
  }

  // 3. Guaranteed fallback melee strike so DM can always 1-tap attack
  if (results.length === 0) {
    const abilMod = Math.max(strMod, dexMod);
    results.push({
      id: "fallback:melee",
      name: "Serangan Melee",
      attackBonus: abilMod + pb,
      damageDice: abilMod > 0 ? `1d6+${abilMod}` : "1d6",
      damageType: "bludgeoning",
      rangeSq: 1,
      isRanged: false,
    });
  }

  return results;
}
