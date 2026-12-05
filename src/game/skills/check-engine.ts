import {
  ABILITIES,
  ABILITY_NAMES,
  getRuleset,
  isRulesetId,
  type Ability,
  type RulesetId,
} from "../rulesets";
import { abilityModifier, formatModifier } from "../rules/core";
import {
  initiativeModifier,
  savingThrowModifier,
  skillModifier,
  type AbilityScores,
  type SkillProficiencyLevel,
} from "../character/calculations";
import {
  evaluate,
  parseDice,
  secureRandom,
  type RandomSource,
  type RollMode,
} from "../dice";

export type SkillCheckType = "skill" | "saving_throw" | "ability";
export type SkillCheckStatus = "pending" | "completed" | "cancelled";

export interface ComputeCheckModifierInput {
  checkType: SkillCheckType;
  skillKey: string;
  level: number;
  abilities: AbilityScores;
  skillProficiencies?: Record<string, SkillProficiencyLevel>;
  savingThrowProficiencies?: readonly string[];
  rulesetId?: string;
}

export interface ResolveSkillCheckRollInput {
  modifier: number;
  dc?: number | null;
  mode?: RollMode;
}

export interface SkillCheckRollResolution {
  mode: RollMode;
  d20Rolls: number[];
  naturalD20: number;
  modifier: number;
  total: number;
  breakdown: string;
  isSuccess: boolean | null;
  isNat20: boolean;
  isNat1: boolean;
}

function isAbilityKey(key: string): key is Ability {
  return (ABILITIES as readonly string[]).includes(key);
}

/** Resolves a human-readable label for a Skill, Saving Throw, Ability Check, or Initiative. */
export function resolveSkillCheckLabel(
  checkType: SkillCheckType,
  skillKey: string,
  rulesetId: string = "dnd5e-2024",
): string {
  if (skillKey.toLowerCase() === "initiative") {
    return "Initiative (DEX)";
  }

  const rsId: RulesetId = isRulesetId(rulesetId) ? rulesetId : "dnd5e-2024";
  const ruleset = getRuleset(rsId);

  if (checkType === "skill") {
    const found = ruleset.skills.find((s) => s.key === skillKey);
    if (found) return found.name;
    return skillKey
      .split("_")
      .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ""))
      .join(" ");
  }

  const abName = isAbilityKey(skillKey)
    ? ABILITY_NAMES[skillKey]
    : skillKey.toUpperCase();
  if (checkType === "saving_throw") {
    return `${abName} Saving Throw`;
  }
  return `Cek ${abName}`;
}

/**
 * Computes the deterministic D&D 5e modifier for a character's Skill Check,
 * Saving Throw, raw Ability Check, or Initiative (DEX).
 */
export function computeCharacterCheckModifier(
  input: ComputeCheckModifierInput,
): number {
  if (input.skillKey.toLowerCase() === "initiative") {
    return initiativeModifier(input.abilities.dex);
  }

  const rsId: RulesetId = isRulesetId(input.rulesetId ?? "")
    ? (input.rulesetId as RulesetId)
    : "dnd5e-2024";
  const ruleset = getRuleset(rsId);
  const level = Math.min(Math.max(Math.trunc(input.level || 1), 1), 20);

  if (input.checkType === "skill") {
    const skillDef = ruleset.skills.find((s) => s.key === input.skillKey);
    const ability: Ability = skillDef?.ability ?? "wis";
    const prof: SkillProficiencyLevel =
      input.skillProficiencies?.[input.skillKey] ?? "none";
    return skillModifier(input.abilities[ability], level, prof);
  }

  const ability: Ability = isAbilityKey(input.skillKey)
    ? input.skillKey
    : "str";
  if (input.checkType === "saving_throw") {
    const isProf = Boolean(
      input.savingThrowProficiencies
        ?.map((p) => p.toLowerCase())
        .includes(ability),
    );
    return savingThrowModifier(input.abilities[ability], level, isProf);
  }

  return abilityModifier(input.abilities[ability]);
}

/**
 * Resolves a DM-approved Skill Check / Saving Throw / Ability Check roll using CSPRNG
 * (or an injectable deterministic RandomSource in unit tests).
 */
export function resolveSkillCheckRoll(
  input: ResolveSkillCheckRollInput,
  random: RandomSource = secureRandom,
): SkillCheckRollResolution {
  const mode: RollMode = input.mode ?? "normal";
  const modifier = Math.trunc(input.modifier);
  const rolled = evaluate(parseDice("1d20"), { mode }, random);
  const firstTerm = rolled.terms[0];
  const d20Rolls =
    firstTerm && firstTerm.kind === "dice"
      ? firstTerm.dice.map((d) => d.value)
      : [rolled.total];
  const naturalD20 = rolled.naturalD20 ?? rolled.total;
  const total = naturalD20 + modifier;

  const d20Display =
    mode === "normal"
      ? `[${naturalD20}]`
      : `[${d20Rolls
          .map((v, idx) => {
            const keptIdx =
              mode === "advantage"
                ? d20Rolls[0]! >= d20Rolls[1]!
                  ? 0
                  : 1
                : d20Rolls[0]! <= d20Rolls[1]!
                  ? 0
                  : 1;
            return idx === keptIdx ? String(v) : `(${v})`;
          })
          .join(", ")}]`;

  const modPart =
    modifier === 0
      ? ""
      : modifier > 0
        ? ` + ${modifier}`
        : ` - ${Math.abs(modifier)}`;
  const breakdown = `${d20Display}${modPart} = ${total}`;

  const hasDc = typeof input.dc === "number" && Number.isFinite(input.dc);
  const isSuccess = hasDc ? total >= Math.trunc(input.dc!) : null;

  return {
    mode,
    d20Rolls,
    naturalD20,
    modifier,
    total,
    breakdown,
    isSuccess,
    isNat20: naturalD20 === 20,
    isNat1: naturalD20 === 1,
  };
}

/**
 * Strips the secret DC when sending a skill check request to a non-DM viewer
 * whenever `hide_dc` is true. Never leak hidden DCs to players!
 */
export function sanitizeSkillCheckForViewer<
  T extends { dc: number | null; hide_dc: boolean },
>(row: T, isDm: boolean): T {
  if (isDm || !row.hide_dc) return row;
  return {
    ...row,
    dc: null,
  };
}

/** Formats a skill label with its signed modifier, e.g. "Animal Handling (+4)". */
export function formatCheckWithModifier(label: string, modifier: number): string {
  return `${label} (${formatModifier(modifier)})`;
}
