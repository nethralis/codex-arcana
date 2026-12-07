import {
  ABILITIES,
  getRuleset,
  type Ability,
  type RulesetId,
} from "../rulesets";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
  xpForNextLevel,
} from "../rules/core";

export type AbilityScores = Record<Ability, number>;
export type SkillProficiencyLevel = "none" | "proficient" | "expertise";
export type AbilityAllocationMethod = "standard_array" | "point_buy" | "manual";
export type SpellcasterProgression = "none" | "full" | "half" | "pact";

export interface EquippedArmorInput {
  category: "armor" | "shield" | "magic";
  armorClassBase: number;
  /** null = uncapped DEX (light armor), 2 = medium armor, 0 = heavy armor */
  dexCap: number | null;
  /** Optional magical enhancement bonus (+1, +2, etc.) */
  magicBonus?: number;
}

export interface WeaponAttackInput {
  name: string;
  damageDice: string;
  damageType: string;
  finesse?: boolean;
  ranged?: boolean;
  proficient?: boolean;
  magicBonus?: number;
}

export interface ComputedWeaponAttack {
  name: string;
  abilityUsed: Ability;
  toHitModifier: number;
  toHitFormatted: string;
  attackRollNotation: string;
  damageNotation: string;
  damageType: string;
}

export interface SpellSlotPool {
  max: number;
  used: number;
}

export type SpellSlotsMap = Record<string, SpellSlotPool>;

export interface InventoryEntryWeight {
  quantity: number;
  weight: number;
}

export interface CurrencyPouch {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export const DEFAULT_ABILITY_SCORES: AbilityScores = {
  str: 10,
  dex: 10,
  con: 10,
  int: 10,
  wis: 10,
  cha: 10,
};

export const DND_CONDITIONS = [
  "Blinded",
  "Charmed",
  "Deafened",
  "Exhaustion",
  "Frightened",
  "Grappled",
  "Incapacitated",
  "Invisible",
  "Paralyzed",
  "Petrified",
  "Poisoned",
  "Prone",
  "Restrained",
  "Stunned",
  "Unconscious",
] as const;

export type DndCondition = (typeof DND_CONDITIONS)[number];

/** Calculates total point-buy points spent across all six ability scores. */
export function calculatePointBuySpent(
  scores: AbilityScores,
  rulesetId: RulesetId = "dnd5e-2024",
): { spent: number; budget: number; remaining: number; valid: boolean } {
  const { pointBuy } = getRuleset(rulesetId);
  let spent = 0;
  let valid = true;

  for (const ability of ABILITIES) {
    const score = scores[ability];
    const cost = pointBuy.costs[score];
    if (cost === undefined) {
      valid = false;
    } else {
      spent += cost;
    }
  }

  if (spent > pointBuy.budget) valid = false;
  return {
    spent,
    budget: pointBuy.budget,
    remaining: pointBuy.budget - spent,
    valid,
  };
}

/** Validates ability score allocation according to the chosen method. */
export function validateAbilityAllocation(
  scores: AbilityScores,
  method: AbilityAllocationMethod,
  rulesetId: RulesetId = "dnd5e-2024",
): { valid: boolean; error?: string } {
  const ruleset = getRuleset(rulesetId);

  for (const ability of ABILITIES) {
    const val = scores[ability];
    if (!Number.isInteger(val)) {
      return { valid: false, error: `${ability.toUpperCase()} must be a whole number.` };
    }
    if (val < ruleset.abilityScoreLimits.min || val > ruleset.abilityScoreLimits.max) {
      return {
        valid: false,
        error: `Ability scores must be between ${ruleset.abilityScoreLimits.min} and ${ruleset.abilityScoreLimits.max}.`,
      };
    }
  }

  if (method === "standard_array") {
    const expected = [...ruleset.standardArray].sort((a, b) => a - b);
    const actual = ABILITIES.map((a) => scores[a]).sort((a, b) => a - b);
    const matches =
      expected.length === actual.length &&
      expected.every((v, idx) => v === actual[idx]);
    if (!matches) {
      return {
        valid: false,
        error: `Standard Array requires assigning each of [${ruleset.standardArray.join(", ")}] once.`,
      };
    }
  } else if (method === "point_buy") {
    for (const ability of ABILITIES) {
      const s = scores[ability];
      if (s < ruleset.pointBuy.min || s > ruleset.pointBuy.max) {
        return {
          valid: false,
          error: `Point Buy base scores must stay between ${ruleset.pointBuy.min} and ${ruleset.pointBuy.max}.`,
        };
      }
    }
    const pb = calculatePointBuySpent(scores, rulesetId);
    if (!pb.valid) {
      return {
        valid: false,
        error: `Point Buy exceeds budget (${pb.spent}/${pb.budget} spent).`,
      };
    }
  }

  return { valid: true };
}

/** Skill check modifier: ability mod + (0 | 1x | 2x proficiency bonus). */
export function skillModifier(
  abilityScore: number,
  level: number,
  proficiency: SkillProficiencyLevel = "none",
): number {
  const base = abilityModifier(abilityScore);
  const pb = proficiencyBonus(level);
  if (proficiency === "expertise") return base + pb * 2;
  if (proficiency === "proficient") return base + pb;
  return base;
}

/** Saving throw modifier: ability mod + proficiency bonus (if proficient). */
export function savingThrowModifier(
  abilityScore: number,
  level: number,
  isProficient: boolean,
): number {
  return abilityModifier(abilityScore) + (isProficient ? proficiencyBonus(level) : 0);
}

/** Passive Perception = 10 + Perception skill modifier. */
export function passivePerception(
  wisdomScore: number,
  level: number,
  perceptionProficiency: SkillProficiencyLevel = "none",
): number {
  return 10 + skillModifier(wisdomScore, level, perceptionProficiency);
}

/** Initiative modifier (DEX mod + optional feature override/bonus). */
export function initiativeModifier(dexScore: number, bonus = 0): number {
  return abilityModifier(dexScore) + bonus;
}

/**
 * Calculates Maximum Hit Points using 5e fixed progression:
 * Level 1: hitDie + CON mod (minimum 1)
 * Each level > 1: (floor(hitDie / 2) + 1) + CON mod (minimum 1 per level)
 */
export function calculateMaxHp(
  hitDie: number,
  level: number,
  conScore: number,
  perLevelBonus = 0,
): number {
  const clampedLevel = Math.min(Math.max(Math.trunc(level), 1), 20);
  const conMod = abilityModifier(conScore);
  const levelOneHp = Math.max(1, hitDie + conMod + perLevelBonus);
  if (clampedLevel === 1) return levelOneHp;

  const avgPerLevel = Math.floor(hitDie / 2) + 1;
  const gainPerLevel = Math.max(1, avgPerLevel + conMod + perLevelBonus);
  return levelOneHp + (clampedLevel - 1) * gainPerLevel;
}

/**
 * Species/Subclass per-level bonus HP (e.g. Dwarf Toughness +1/lvl, Draconic Bloodline +1/lvl at Lv3+).
 */
export function calculatePerLevelHpBonus(
  speciesSlug?: string | null,
  subclassSlug?: string | null,
  level = 1,
): number {
  const sp = (speciesSlug ?? "").toLowerCase();
  const sc = (subclassSlug ?? "").toLowerCase();
  return (sp === "dwarf" ? 1 : 0) + (sc === "draconic" && level >= 3 ? 1 : 0);
}

/**
 * Extracts normalized `EquippedArmorInput[]` from inventory rows so Wizard,
 * Character Sheet, and Server Actions share one exact AC calculation source of truth.
 */
export function buildEquippedArmorInputs(
  items: {
    name?: string | null;
    category: string;
    equipped?: boolean | null;
    armor_class_base?: number | null;
    dex_cap?: number | null;
    magic_bonus?: number | null;
  }[],
): EquippedArmorInput[] {
  let armorSeen = false;
  let shieldSeen = false;
  const result: EquippedArmorInput[] = [];

  for (const item of items) {
    if (item.equipped === false) continue;
    const magicBonus = typeof item.magic_bonus === "number" ? item.magic_bonus : 0;

    if (
      item.category === "armor" &&
      !/\b(shield|perisai)\b/i.test(item.name ?? "") &&
      !armorSeen &&
      typeof item.armor_class_base === "number" &&
      item.armor_class_base > 0
    ) {
      armorSeen = true;
      result.push({
        category: "armor",
        armorClassBase: item.armor_class_base,
        dexCap: item.dex_cap ?? null,
        magicBonus,
      });
    } else if (
      (item.category === "shield" || /\b(shield|perisai)\b/i.test(item.name ?? "")) &&
      !shieldSeen
    ) {
      shieldSeen = true;
      result.push({
        category: "shield",
        armorClassBase:
          typeof item.armor_class_base === "number" && item.armor_class_base > 0
            ? item.armor_class_base
            : 2,
        dexCap: null,
        magicBonus,
      });
    } else if (item.category === "magic") {
      const lowerName = (item.name ?? "").toLowerCase();
      const acBonus =
        typeof item.armor_class_base === "number" && item.armor_class_base > 0
          ? item.armor_class_base
          : lowerName.includes("cloak of protection") ||
              lowerName.includes("ring of protection")
            ? Math.max(1, magicBonus)
            : 0;
      if (acBonus > 0) {
        result.push({
          category: "magic",
          armorClassBase: acBonus,
          dexCap: null,
          magicBonus: 0,
        });
      }
    }
  }

  return result;
}

/**
 * Calculates Armor Class from equipped body armor, shield, magic AC bonuses, and class unarmored defense.
 */
export function calculateArmorClass(
  scores: Pick<AbilityScores, "dex" | "con" | "wis">,
  equippedItems: EquippedArmorInput[],
  classSlug?: string | null,
): number {
  const dexMod = abilityModifier(scores.dex);
  const bodyArmor = equippedItems.find((i) => i.category === "armor");
  const shield = equippedItems.find((i) => i.category === "shield");
  const hasShield = Boolean(shield);
  const shieldBonus = shield
    ? (shield.armorClassBase > 0 ? shield.armorClassBase : 2) +
      (shield.magicBonus ?? 0)
    : 0;
  const miscMagicBonus = equippedItems
    .filter((i) => i.category === "magic")
    .reduce((sum, i) => sum + i.armorClassBase + (i.magicBonus ?? 0), 0);

  if (bodyArmor) {
    const appliedDex =
      bodyArmor.dexCap === null
        ? dexMod
        : bodyArmor.dexCap === 0
          ? 0
          : Math.min(dexMod, bodyArmor.dexCap);
    return (
      bodyArmor.armorClassBase +
      (bodyArmor.magicBonus ?? 0) +
      appliedDex +
      shieldBonus +
      miscMagicBonus
    );
  }

  // Unarmored Defense (Barbarian: 10 + DEX + CON + shield; Monk: 10 + DEX + WIS without shield)
  const slug = (classSlug ?? "").toLowerCase();
  if (slug === "barbarian") {
    return 10 + dexMod + abilityModifier(scores.con) + shieldBonus + miscMagicBonus;
  }
  if (slug === "monk" && !hasShield) {
    return 10 + dexMod + abilityModifier(scores.wis) + miscMagicBonus;
  }

  return 10 + dexMod + shieldBonus + miscMagicBonus;
}

/** Computes weapon attack roll bonus and damage dice string. */
export function calculateWeaponAttack(
  weapon: WeaponAttackInput,
  scores: Pick<AbilityScores, "str" | "dex">,
  level: number,
): ComputedWeaponAttack {
  const strMod = abilityModifier(scores.str);
  const dexMod = abilityModifier(scores.dex);

  let abilityUsed: Ability = "str";
  if (weapon.ranged && !weapon.finesse) {
    abilityUsed = "dex";
  } else if (weapon.finesse) {
    abilityUsed = dexMod >= strMod ? "dex" : "str";
  }

  const abilMod = abilityUsed === "dex" ? dexMod : strMod;
  const prof = weapon.proficient !== false ? proficiencyBonus(level) : 0;
  const magic = weapon.magicBonus ?? 0;

  const toHitModifier = abilMod + prof + magic;
  const dmgMod = abilMod + magic;

  const attackRollNotation =
    toHitModifier === 0
      ? "1d20"
      : toHitModifier > 0
        ? `1d20+${toHitModifier}`
        : `1d20${toHitModifier}`;

  // Audit Level 1 Damage Fix: strip any pre-baked flat modifier (e.g. "1d8+3" -> "1d8")
  // before applying `dmgMod` so ability modifiers are NEVER double-counted!
  const rawDice = weapon.damageDice.trim();
  const baseDamageDice = /^\d+d\d+/i.test(rawDice)
    ? rawDice.replace(/\s*[+-]\s*\d+\s*$/, "").trim()
    : rawDice;

  const damageNotation =
    dmgMod === 0
      ? baseDamageDice
      : dmgMod > 0
        ? `${baseDamageDice}+${dmgMod}`
        : `${baseDamageDice}${dmgMod}`;

  return {
    name: weapon.name,
    abilityUsed,
    toHitModifier,
    toHitFormatted: formatModifier(toHitModifier),
    attackRollNotation,
    damageNotation,
    damageType: weapon.damageType,
  };
}

// Standard 5e Full Caster slot matrix (levels 1..20 -> spell levels 1..9)
const FULL_CASTER_SLOTS: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

// Warlock Pact Magic: [slotCount, slotLevel] for levels 1..20
const PACT_MAGIC_SLOTS: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 1],
  [2, 2],
  [2, 2],
  [2, 3],
  [2, 3],
  [2, 4],
  [2, 4],
  [2, 5],
  [2, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [3, 5],
  [4, 5],
  [4, 5],
  [4, 5],
  [4, 5],
];

/** Builds spell slot pools for a class progression and character level, preserving used counts. */
export function buildSpellSlots(
  progression: SpellcasterProgression,
  level: number,
  existing: SpellSlotsMap = {},
  rulesetId: RulesetId = "dnd5e-2024",
): SpellSlotsMap {
  const clamped = Math.min(Math.max(Math.trunc(level), 1), 20);
  if (progression === "none") return {};

  if (progression === "pact") {
    const [count, slotLevel] = PACT_MAGIC_SLOTS[clamped - 1]!;
    const key = String(slotLevel);
    const prevUsed = existing[key]?.used ?? 0;
    return {
      [key]: { max: count, used: Math.min(Math.max(prevUsed, 0), count) },
    };
  }

  let effectiveLevel = clamped;
  if (progression === "half") {
    // In 2024 SRD 5.2, Paladin & Ranger gain spellcasting at level 1 (ceil(level/2)).
    // In 2014 SRD 5.1, they gain spellcasting starting at level 2, ALSO scaling by ceil(level/2)
    // (Lv2 -> 2xL1, Lv3 -> 3xL1, Lv5 -> 4xL1 + 2xL2, etc.).
    if (rulesetId === "dnd5e-2014" && clamped < 2) return {};
    effectiveLevel = Math.ceil(clamped / 2);
  }

  const row = FULL_CASTER_SLOTS[effectiveLevel - 1] ?? [];
  const next: SpellSlotsMap = {};
  row.forEach((max, idx) => {
    if (max > 0) {
      const key = String(idx + 1);
      const prevUsed = existing[key]?.used ?? 0;
      next[key] = { max, used: Math.min(Math.max(prevUsed, 0), max) };
    }
  });
  return next;
}

export function spellSaveDc(abilityScore: number, level: number): number {
  return 8 + proficiencyBonus(level) + abilityModifier(abilityScore);
}

export function spellAttackBonus(abilityScore: number, level: number): number {
  return proficiencyBonus(level) + abilityModifier(abilityScore);
}

/** Applies damage (negative delta) or healing (positive delta), respecting Temporary HP. */
export function applyHpDelta(
  state: { current: number; max: number; temp: number },
  delta: number,
): { current: number; max: number; temp: number } {
  const amount = Math.trunc(delta);
  if (amount === 0) return { ...state };

  if (amount > 0) {
    return {
      current: Math.min(state.max, Math.max(0, state.current) + amount),
      max: state.max,
      temp: state.temp,
    };
  }

  let remainingDamage = Math.abs(amount);
  let nextTemp = state.temp;
  if (nextTemp > 0) {
    const absorbed = Math.min(nextTemp, remainingDamage);
    nextTemp -= absorbed;
    remainingDamage -= absorbed;
  }

  const nextCurrent = Math.max(0, state.current - remainingDamage);
  return {
    current: nextCurrent,
    max: state.max,
    temp: nextTemp,
  };
}

/** Computes total carried weight, carrying capacity, encumbrance, and coin value in GP. */
export function calculateInventorySummary(
  items: InventoryEntryWeight[],
  strengthScore: number,
  currency: CurrencyPouch,
  rulesetId: RulesetId = "dnd5e-2024",
): {
  carriedWeightLb: number;
  capacityLb: number;
  encumbered: boolean;
  totalWealthGp: number;
} {
  const ruleset = getRuleset(rulesetId);
  const itemWeight = items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.weight),
    0,
  );
  const carriedWeightLb = Math.round(itemWeight * 100) / 100;
  const capacityLb = ruleset.carryingCapacity(strengthScore);

  const totalWealthGp =
    Math.round(
      (currency.cp * 0.01 +
        currency.sp * 0.1 +
        currency.ep * 0.5 +
        currency.gp +
        currency.pp * 10) *
        100,
    ) / 100;

  return {
    carriedWeightLb,
    capacityLb,
    encumbered: carriedWeightLb > capacityLb,
    totalWealthGp,
  };
}

export interface LevelUpPreview {
  currentLevel: number;
  nextLevel: number;
  nextLevelXp: number | null;
  canLevelUpByXp: boolean;
  oldProfBonus: number;
  newProfBonus: number;
  oldMaxHp: number;
  newMaxHp: number;
  hpGain: number;
  oldCurrentHp: number;
  newCurrentHp: number;
  oldSpellSlots: SpellSlotsMap;
  newSpellSlots: SpellSlotsMap;
  spellSlotChanges: { spellLevel: string; oldMax: number; newMax: number }[];
}

/**
 * Pure D&D 5e Level Up computation:
 * Computes next level, proficiency bonus, HP gain via `calculateMaxHp` (Hit Die + CON mod),
 * current HP delta, and updated spell slots via `buildSpellSlots` (preserving spent slots).
 */
export function computeLevelUpPreview(input: {
  level: number;
  experiencePoints: number;
  hitDie: number;
  hitPointsCurrent: number;
  hitPointsMax: number;
  conScore: number;
  spellcasterProgression: SpellcasterProgression;
  currentSpellSlots?: unknown;
  rulesetId?: RulesetId;
  speciesSlug?: string | null;
  subclassSlug?: string | null;
}): LevelUpPreview | null {
  if (input.level >= 20) return null;

  const rulesetId: RulesetId = input.rulesetId ?? "dnd5e-2024";
  const currentLevel = Math.max(1, Math.trunc(input.level));
  const nextLevel = Math.min(20, currentLevel + 1);
  const nextLevelXp = xpForNextLevel(currentLevel, rulesetId);
  const canLevelUpByXp =
    nextLevelXp !== null && input.experiencePoints >= nextLevelXp;

  const oldProfBonus = proficiencyBonus(currentLevel);
  const newProfBonus = proficiencyBonus(nextLevel);

  const oldBonus = calculatePerLevelHpBonus(
    input.speciesSlug,
    input.subclassSlug,
    currentLevel,
  );
  const newBonus = calculatePerLevelHpBonus(
    input.speciesSlug,
    input.subclassSlug,
    nextLevel,
  );
  const oldCalcHp = calculateMaxHp(input.hitDie, currentLevel, input.conScore, oldBonus);
  const newCalcHp = calculateMaxHp(input.hitDie, nextLevel, input.conScore, newBonus);
  const hpGain = Math.max(1, newCalcHp - oldCalcHp);
  const oldMaxHp = Math.max(1, input.hitPointsMax);
  const newMaxHp = oldMaxHp + hpGain;
  const oldCurrentHp = Math.max(0, input.hitPointsCurrent);
  const newCurrentHp = Math.min(newMaxHp, oldCurrentHp + hpGain);

  const rawOldSlots =
    input.currentSpellSlots &&
    typeof input.currentSpellSlots === "object" &&
    !Array.isArray(input.currentSpellSlots)
      ? (input.currentSpellSlots as SpellSlotsMap)
      : {};

  const mergedNewSlots = buildSpellSlots(
    input.spellcasterProgression,
    nextLevel,
    rawOldSlots,
    rulesetId,
  );

  const allKeys = Array.from(
    new Set([...Object.keys(rawOldSlots), ...Object.keys(mergedNewSlots)]),
  ).sort((a, b) => Number(a) - Number(b));

  const spellSlotChanges = allKeys
    .map((spellLevel) => ({
      spellLevel,
      oldMax: rawOldSlots[spellLevel]?.max ?? 0,
      newMax: mergedNewSlots[spellLevel]?.max ?? 0,
    }))
    .filter((ch) => ch.oldMax !== ch.newMax || ch.newMax > 0);

  return {
    currentLevel,
    nextLevel,
    nextLevelXp,
    canLevelUpByXp,
    oldProfBonus,
    newProfBonus,
    oldMaxHp,
    newMaxHp,
    hpGain,
    oldCurrentHp,
    newCurrentHp,
    oldSpellSlots: rawOldSlots,
    newSpellSlots: mergedNewSlots,
    spellSlotChanges,
  };
}
