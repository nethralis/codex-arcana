/**
 * Ruleset abstraction.
 *
 * Game rules live here as data + pure functions, never inside UI components.
 * Each ruleset maps to an SRD release so content and mechanics never mix
 * editions accidentally. Campaigns and characters store a `ruleset_id`
 * matching one of these keys.
 */

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_NAMES: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

export interface SkillDefinition {
  key: string;
  name: string;
  ability: Ability;
}

export interface RulesetDefinition {
  id: RulesetId;
  name: string;
  shortName: string;
  sourceKey: string;
  skills: SkillDefinition[];
  standardArray: readonly number[];
  pointBuy: { budget: number; min: number; max: number; costs: Record<number, number> };
  abilityScoreLimits: { min: number; max: number };
  maxLevel: number;
  /** Carrying capacity in pounds for a Medium creature. */
  carryingCapacity: (strength: number) => number;
  /** Cumulative XP thresholds; index = level - 1. */
  xpThresholds: readonly number[];
  /** Term used for "race" in this edition. */
  speciesTerm: "Race" | "Species";
}

const SHARED_SKILLS: SkillDefinition[] = [
  { key: "acrobatics", name: "Acrobatics", ability: "dex" },
  { key: "animal_handling", name: "Animal Handling", ability: "wis" },
  { key: "arcana", name: "Arcana", ability: "int" },
  { key: "athletics", name: "Athletics", ability: "str" },
  { key: "deception", name: "Deception", ability: "cha" },
  { key: "history", name: "History", ability: "int" },
  { key: "insight", name: "Insight", ability: "wis" },
  { key: "intimidation", name: "Intimidation", ability: "cha" },
  { key: "investigation", name: "Investigation", ability: "int" },
  { key: "medicine", name: "Medicine", ability: "wis" },
  { key: "nature", name: "Nature", ability: "int" },
  { key: "perception", name: "Perception", ability: "wis" },
  { key: "performance", name: "Performance", ability: "cha" },
  { key: "persuasion", name: "Persuasion", ability: "cha" },
  { key: "religion", name: "Religion", ability: "int" },
  { key: "sleight_of_hand", name: "Sleight of Hand", ability: "dex" },
  { key: "stealth", name: "Stealth", ability: "dex" },
  { key: "survival", name: "Survival", ability: "wis" },
];

const POINT_BUY_COSTS: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000,
  225000, 265000, 305000, 355000,
] as const;

export const RULESETS = {
  "dnd5e-2024": {
    id: "dnd5e-2024",
    name: "D&D 5e (2024 revision) — SRD 5.2",
    shortName: "5e 2024",
    sourceKey: "srd-5.2",
    skills: SHARED_SKILLS,
    standardArray: [15, 14, 13, 12, 10, 8],
    pointBuy: { budget: 27, min: 8, max: 15, costs: POINT_BUY_COSTS },
    abilityScoreLimits: { min: 1, max: 20 },
    maxLevel: 20,
    carryingCapacity: (strength: number) => strength * 15,
    xpThresholds: XP_THRESHOLDS,
    speciesTerm: "Species",
  },
  "dnd5e-2014": {
    id: "dnd5e-2014",
    name: "D&D 5e (2014) — SRD 5.1",
    shortName: "5e 2014",
    sourceKey: "srd-5.1",
    skills: SHARED_SKILLS,
    standardArray: [15, 14, 13, 12, 10, 8],
    pointBuy: { budget: 27, min: 8, max: 15, costs: POINT_BUY_COSTS },
    abilityScoreLimits: { min: 1, max: 20 },
    maxLevel: 20,
    carryingCapacity: (strength: number) => strength * 15,
    xpThresholds: XP_THRESHOLDS,
    speciesTerm: "Race",
  },
} as const satisfies Record<string, Omit<RulesetDefinition, "id"> & { id: string }>;

export type RulesetId = keyof typeof RULESETS;
export const RULESET_IDS = Object.keys(RULESETS) as RulesetId[];
export const DEFAULT_RULESET: RulesetId = "dnd5e-2024";

export function isRulesetId(value: unknown): value is RulesetId {
  return typeof value === "string" && value in RULESETS;
}

export function getRuleset(id: string | null | undefined): RulesetDefinition {
  return RULESETS[isRulesetId(id) ? id : DEFAULT_RULESET] as RulesetDefinition;
}
