import { getRuleset, type RulesetId } from "../rulesets";

/** Ability modifier: floor((score - 10) / 2). */
export function abilityModifier(score: number): number {
  if (!Number.isFinite(score)) throw new RangeError("Ability score must be a finite number");
  return Math.floor((Math.trunc(score) - 10) / 2);
}

/** Formats a modifier with an explicit sign: +3, +0, -1. */
export function formatModifier(modifier: number): string {
  return modifier >= 0 ? `+${modifier}` : `${modifier}`;
}

/** Proficiency bonus by total character level (1-20): +2 at 1-4 … +6 at 17-20. */
export function proficiencyBonus(level: number): number {
  const clamped = Math.min(Math.max(Math.trunc(level), 1), 20);
  return Math.ceil(clamped / 4) + 1;
}

/** Character level for a given XP total. */
export function levelForXp(xp: number, rulesetId: RulesetId = "dnd5e-2024"): number {
  const thresholds = getRuleset(rulesetId).xpThresholds;
  let level = 1;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]!) level = i + 1;
  }
  return level;
}

/** XP required to reach the next level, or null at max level. */
export function xpForNextLevel(level: number, rulesetId: RulesetId = "dnd5e-2024"): number | null {
  const thresholds = getRuleset(rulesetId).xpThresholds;
  return level >= thresholds.length ? null : thresholds[level]!;
}
