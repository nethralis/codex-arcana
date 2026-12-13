import {
  applyHpDelta,
  calculateWeaponAttack,
  type AbilityScores,
  type WeaponAttackInput,
} from "../character/calculations";
import {
  getDefaultWeaponProficienciesForClass,
  isWeaponProficientForClass,
} from "../character/class-profiles";
import { abilityModifier, proficiencyBonus } from "../rules/core";
import { isRulesetId, type RulesetId } from "../rulesets";
import {
  evaluate,
  formatTerms,
  parseDice,
  secureRandom,
  type RandomSource,
  type RollMode,
} from "../dice";

export type CombatantKind = "pc" | "monster" | "npc";
export type EncounterStatus = "prep" | "active" | "completed";
export type EncounterDifficulty =
  | "trivial"
  | "easy"
  | "medium"
  | "hard"
  | "deadly"
  | "low"
  | "moderate"
  | "high";

export interface CombatantState {
  id: string;
  name: string;
  kind: CombatantKind;
  initiative: number;
  dexTiebreaker: number;
  armorClass: number;
  hpMax: number;
  hpCurrent: number;
  hpTemp: number;
  conditions: string[];
  isConcentrating: boolean;
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  actionUsed: boolean;
  bonusActionUsed: boolean;
  reactionUsed: boolean;
  movementUsed: number;
  movementMax: number;
  isHidden: boolean;
}

export interface CombatTurnState {
  roundNumber: number;
  activeTurnIndex: number;
  combatants: CombatantState[];
}

/**
 * Deterministic initiative sorting:
 * 1. Highest initiative first
 * 2. Highest DEX tiebreaker first
 * 3. Player characters before monsters/NPCs
 * 4. Alphabetical by name
 */
export function sortCombatantsByInitiative<
  T extends Pick<CombatantState, "initiative" | "dexTiebreaker" | "kind" | "name">,
>(combatants: readonly T[]): T[] {
  return [...combatants].sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (b.dexTiebreaker !== a.dexTiebreaker) {
      return b.dexTiebreaker - a.dexTiebreaker;
    }
    if (a.kind !== b.kind) {
      if (a.kind === "pc") return -1;
      if (b.kind === "pc") return 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/** Advances to the next combatant's turn, incrementing the round and resetting their action economy. */
export function advanceCombatTurn(state: CombatTurnState): CombatTurnState {
  if (state.combatants.length === 0) return state;

  const nextIndex = (state.activeTurnIndex + 1) % state.combatants.length;
  const wrapped = nextIndex === 0;
  const nextRound = wrapped ? state.roundNumber + 1 : state.roundNumber;

  const updatedCombatants = state.combatants.map((c, idx) =>
    idx === nextIndex
      ? {
          ...c,
          actionUsed: false,
          bonusActionUsed: false,
          reactionUsed: false,
          movementUsed: 0,
        }
      : c,
  );

  return {
    roundNumber: nextRound,
    activeTurnIndex: nextIndex,
    combatants: updatedCombatants,
  };
}

/**
 * Steps back to the previous combatant's turn (Undo turn) without dropping below Round 1,
 * AND resets the previous combatant's action economy (action, bonus, reaction, movement)
 * so the player can immediately act and move again!
 */
export function previousCombatTurn(state: CombatTurnState): CombatTurnState {
  if (state.combatants.length === 0) return state;

  let nextRound = state.roundNumber;
  let nextIndex = state.activeTurnIndex;

  if (state.activeTurnIndex > 0) {
    nextIndex = state.activeTurnIndex - 1;
  } else if (state.roundNumber > 1) {
    nextRound = state.roundNumber - 1;
    nextIndex = state.combatants.length - 1;
  } else {
    // Already at Round 1, index 0 — still reset their action economy cleanly
    nextIndex = 0;
  }

  const updatedCombatants = state.combatants.map((c, idx) =>
    idx === nextIndex
      ? {
          ...c,
          actionUsed: false,
          bonusActionUsed: false,
          reactionUsed: false,
          movementUsed: 0,
        }
      : c,
  );

  return {
    roundNumber: nextRound,
    activeTurnIndex: nextIndex,
    combatants: updatedCombatants,
  };
}

/**
 * Applies damage (negative delta) or healing (positive delta) to a combatant.
 * - Computes Concentration save DC: max(10, floor(damage / 2)).
 * - Massive Damage (Instant Death): if overflow damage past 0 HP >= hpMax, sets deathSaveFailures = 3 & instantDeath = true.
 * - Damage at 0 HP (PCs): adds +1 death save failure (+2 on critical hit), capped at 3.
 */
export function applyCombatantHpDelta(
  combatant: Pick<
    CombatantState,
    | "hpCurrent"
    | "hpMax"
    | "hpTemp"
    | "isConcentrating"
    | "deathSaveSuccesses"
    | "deathSaveFailures"
  > & { kind?: CombatantKind },
  delta: number,
  options?: { isCriticalHit?: boolean },
): {
  hpCurrent: number;
  hpTemp: number;
  isConcentrating: boolean;
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  concentrationCheckDc: number | null;
  instantDeath: boolean;
} {
  const next = applyHpDelta(
    {
      current: combatant.hpCurrent,
      max: combatant.hpMax,
      temp: combatant.hpTemp,
    },
    delta,
  );

  const damageTaken = delta < 0 ? Math.abs(Math.trunc(delta)) : 0;
  const absorbedByTemp = Math.min(Math.max(0, combatant.hpTemp), damageTaken);
  const remainingAfterTemp = Math.max(0, damageTaken - absorbedByTemp);
  const overflowDamage = Math.max(
    0,
    remainingAfterTemp - Math.max(0, combatant.hpCurrent),
  );

  const isPc = (combatant.kind ?? "pc") === "pc";
  const droppedToZero = next.current === 0 && damageTaken > 0;
  const concentrationCheckDc =
    damageTaken > 0 && combatant.isConcentrating && !droppedToZero
      ? Math.max(10, Math.floor(damageTaken / 2))
      : null;

  let nextDeathSuccesses = next.current > 0 ? 0 : combatant.deathSaveSuccesses;
  let nextDeathFailures = next.current > 0 ? 0 : combatant.deathSaveFailures;
  let instantDeath = false;

  if (damageTaken > 0 && next.current === 0) {
    // Massive Damage rule: remaining damage after reaching 0 HP >= hpMax -> Instant Death
    if (combatant.hpMax > 0 && overflowDamage >= combatant.hpMax) {
      instantDeath = true;
      nextDeathFailures = 3;
      nextDeathSuccesses = 0;
    } else if (isPc && combatant.hpCurrent === 0 && remainingAfterTemp > 0) {
      // Taking damage while already at 0 HP causes 1 death save failure (2 on Critical Hit)
      const addedFailures = options?.isCriticalHit ? 2 : 1;
      nextDeathFailures = Math.min(3, combatant.deathSaveFailures + addedFailures);
    }
  }

  return {
    hpCurrent: next.current,
    hpTemp: next.temp,
    isConcentrating: droppedToZero ? false : combatant.isConcentrating,
    deathSaveSuccesses: nextDeathSuccesses,
    deathSaveFailures: nextDeathFailures,
    concentrationCheckDc,
    instantDeath,
  };
}

// 2014 SRD 5.1 XP thresholds per character level [easy, medium, hard, deadly]
const LEVEL_XP_THRESHOLDS_2014: readonly [number, number, number, number][] = [
  [25, 50, 75, 100], // 1
  [50, 100, 150, 200], // 2
  [75, 150, 225, 400], // 3
  [125, 250, 375, 500], // 4
  [250, 500, 750, 1100], // 5
  [300, 600, 900, 1400], // 6
  [350, 750, 1100, 1700], // 7
  [450, 900, 1400, 2100], // 8
  [550, 1100, 1600, 2400], // 9
  [600, 1200, 1900, 2800], // 10
  [800, 1600, 2400, 3600], // 11
  [1000, 2000, 3000, 4500], // 12
  [1100, 2200, 3400, 5100], // 13
  [1250, 2500, 3800, 5700], // 14
  [1400, 2800, 4300, 6400], // 15
  [1600, 3200, 4800, 7200], // 16
  [2000, 3900, 5900, 8800], // 17
  [2100, 4200, 6300, 9500], // 18
  [2400, 4900, 7300, 10900], // 19
  [2800, 5700, 8500, 12700], // 20
];

// 2024 DMG / SRD 5.2 XP Budgets per character level [low, moderate, high] (NO monster count multiplier)
const LEVEL_XP_BUDGETS_2024: readonly [number, number, number][] = [
  [50, 75, 100], // 1
  [100, 150, 200], // 2
  [150, 225, 400], // 3
  [250, 375, 500], // 4
  [500, 750, 1100], // 5
  [600, 1000, 1400], // 6
  [750, 1300, 1700], // 7
  [1000, 1700, 2100], // 8
  [1300, 2000, 2600], // 9
  [1600, 2300, 3100], // 10
  [1900, 2900, 4100], // 11
  [2200, 3700, 4700], // 12
  [2600, 4200, 5400], // 13
  [2900, 4900, 6200], // 14
  [3300, 5400, 7800], // 15
  [3800, 6100, 9800], // 16
  [4500, 7200, 11700], // 17
  [5000, 8700, 14200], // 18
  [5500, 10700, 17200], // 19
  [6400, 13200, 22000], // 20
];

function monsterCountMultiplier(count: number): number {
  if (count <= 1) return 1;
  if (count === 2) return 1.5;
  if (count <= 6) return 2;
  if (count <= 10) return 2.5;
  if (count <= 14) return 3;
  return 4;
}

/**
 * Estimates encounter difficulty from party levels, monster XP values, and ruleset.
 * - dnd5e-2024: Uses 2024 Low / Moderate / High XP budgets with NO monster count multiplier.
 * - dnd5e-2014: Uses 2014 Easy / Medium / Hard / Deadly thresholds WITH monster count multiplier.
 */
export function estimateEncounterDifficulty(
  partyLevels: readonly number[],
  monsterXpValues: readonly number[],
  rulesetId: string = "dnd5e-2014",
): {
  difficulty: EncounterDifficulty;
  rulesetId: RulesetId;
  totalMonsterXp: number;
  adjustedXp: number;
  thresholds: { easy: number; medium: number; hard: number; deadly: number };
  budgets2024?: { low: number; moderate: number; high: number };
} {
  const effectiveRuleset: RulesetId = isRulesetId(rulesetId)
    ? rulesetId
    : "dnd5e-2014";
  const effectiveLevels = partyLevels.length > 0 ? partyLevels : [1, 1, 1, 1];
  const totalMonsterXp = monsterXpValues.reduce((s, x) => s + Math.max(0, x), 0);

  if (effectiveRuleset === "dnd5e-2024") {
    const budgets = { low: 0, moderate: 0, high: 0 };
    for (const rawLvl of effectiveLevels) {
      const idx = Math.min(Math.max(Math.trunc(rawLvl), 1), 20) - 1;
      const [l, m, h] = LEVEL_XP_BUDGETS_2024[idx]!;
      budgets.low += l;
      budgets.moderate += m;
      budgets.high += h;
    }

    let difficulty: EncounterDifficulty = "trivial";
    if (totalMonsterXp >= budgets.high) difficulty = "high";
    else if (totalMonsterXp >= budgets.moderate) difficulty = "moderate";
    else if (totalMonsterXp >= budgets.low) difficulty = "low";

    return {
      difficulty,
      rulesetId: "dnd5e-2024",
      totalMonsterXp,
      adjustedXp: totalMonsterXp,
      thresholds: {
        easy: budgets.low,
        medium: budgets.moderate,
        hard: budgets.high,
        deadly: budgets.high,
      },
      budgets2024: budgets,
    };
  }

  const thresholds = { easy: 0, medium: 0, hard: 0, deadly: 0 };
  for (const rawLvl of effectiveLevels) {
    const idx = Math.min(Math.max(Math.trunc(rawLvl), 1), 20) - 1;
    const [e, m, h, d] = LEVEL_XP_THRESHOLDS_2014[idx]!;
    thresholds.easy += e;
    thresholds.medium += m;
    thresholds.hard += h;
    thresholds.deadly += d;
  }

  const adjustedXp = Math.round(
    totalMonsterXp * monsterCountMultiplier(monsterXpValues.length),
  );

  let difficulty: EncounterDifficulty = "trivial";
  if (adjustedXp >= thresholds.deadly) difficulty = "deadly";
  else if (adjustedXp >= thresholds.hard) difficulty = "hard";
  else if (adjustedXp >= thresholds.medium) difficulty = "medium";
  else if (adjustedXp >= thresholds.easy) difficulty = "easy";

  return {
    difficulty,
    rulesetId: "dnd5e-2014",
    totalMonsterXp,
    adjustedXp,
    thresholds,
  };
}

/**
 * Server-authoritative player attack computation (anti-cheat):
 * Computes exact to-hit modifier and damage dice from a character's real sheet & weapon
 * so players can never forge arbitrary +30 to-hit or 99d12 damage values.
 */
export function computeAuthoritativePlayerAttack(input: {
  level: number;
  classSlug?: string | null;
  abilities: Pick<AbilityScores, "str" | "dex">;
  weapon?: WeaponAttackInput | null;
}): {
  weaponName: string;
  attackBonus: number;
  damageDice: string;
} {
  if (input.weapon && input.weapon.damageDice.trim().length > 0) {
    const proficient =
      input.weapon.proficient !== undefined
        ? input.weapon.proficient
        : input.classSlug
          ? isWeaponProficientForClass(
              { name: input.weapon.name, category: "weapon" },
              getDefaultWeaponProficienciesForClass(input.classSlug),
              input.classSlug,
            )
          : true;
    const computed = calculateWeaponAttack(
      { ...input.weapon, proficient },
      input.abilities,
      input.level,
    );
    return {
      weaponName: computed.name,
      attackBonus: computed.toHitModifier,
      damageDice: computed.damageNotation,
    };
  }

  // Fallback: Unarmed Strike (Monk uses Martial Arts die & max(STR, DEX); others use 1d4+STR or 1+STR)
  const strMod = abilityModifier(input.abilities.str);
  const dexMod = abilityModifier(input.abilities.dex);
  const pb = proficiencyBonus(input.level);
  const isMonk = input.classSlug?.toLowerCase() === "monk";
  const abilMod = isMonk ? Math.max(strMod, dexMod) : strMod;
  const baseDie = isMonk
    ? input.level >= 17
      ? "1d12"
      : input.level >= 11
        ? "1d10"
        : input.level >= 5
          ? "1d8"
          : "1d6"
    : "1d4";
  const damageDice =
    abilMod === 0
      ? baseDie
      : abilMod > 0
        ? `${baseDie}+${abilMod}`
        : `${baseDie}${abilMod}`;

  return {
    weaponName: isMonk ? "Serangan Tangan Kosong (Martial Arts)" : "Serangan Tangan Kosong",
    attackBonus: abilMod + pb,
    damageDice,
  };
}

/** Formats Challenge Rating numbers (0.125 -> "1/8", 0.25 -> "1/4", 0.5 -> "1/2"). */
export function formatChallengeRating(cr: number): string {
  if (cr === 0.125) return "1/8";
  if (cr === 0.25) return "1/4";
  if (cr === 0.5) return "1/2";
  return String(cr);
}

export type AttackOutcome = "critical_hit" | "hit" | "miss" | "critical_miss";

export interface ResolveCombatAttackInput {
  attackBonus: number;
  targetAc: number;
  damageDice: string;
  mode?: RollMode;
  /** Official D&D 5e rule: melee hit against a Paralyzed/Unconscious target is an automatic Critical Hit! */
  autoCritOnHit?: boolean;
}

export interface ConditionAttackModifiers {
  effectiveMode: RollMode;
  autoCritOnHit: boolean;
  reasons: string[];
  consumeGuidingBolt: boolean;
  consumeHelped: boolean;
}

const ATTACKER_DISADVANTAGE_CONDITIONS = new Set([
  "poisoned",
  "blinded",
  "frightened",
  "restrained",
  "prone",
]);

const TARGET_ADVANTAGE_CONDITIONS = new Set([
  "stunned",
  "paralyzed",
  "unconscious",
  "restrained",
  "blinded",
  "petrified",
  "faerie fire",
  "faerie_fire",
  "guiding bolt",
  "guiding_bolt",
]);

const INCAPACITATING_CONDITIONS = new Set([
  "stunned",
  "paralyzed",
  "incapacitated",
  "unconscious",
  "petrified",
]);

/**
 * Returns the incapacitating condition label if the combatant cannot take Actions/Reactions
 * on their turn (Stunned, Paralyzed, Incapacitated, Unconscious, Petrified).
 */
export function getIncapacitatingCondition(
  conditions: readonly string[] | null | undefined,
): string | null {
  for (const cond of conditions ?? []) {
    if (INCAPACITATING_CONDITIONS.has(cond.trim().toLowerCase())) {
      return cond;
    }
  }
  return null;
}

/**
 * Computes real D&D 5e mechanical Advantage / Disadvantage / Auto-Crit from active conditions:
 * - Attacker Poisoned / Blinded / Frightened / Restrained / Prone -> Disadvantage
 * - Attacker Invisible / Helped / Reckless (melee) / Innate Sorcery (spell) -> Advantage
 * - Target Stunned / Paralyzed / Unconscious / Restrained / Blinded / Petrified / Faerie Fire / Guiding Bolt -> Advantage
 * - Target Prone -> Advantage for Melee, Disadvantage for Ranged
 * - Target Dodging / Invisible -> Disadvantage
 * - Ranged attack with living hostile within 1 sq -> Disadvantage
 * - Melee attack vs Paralyzed / Unconscious target -> Automatic Critical Hit on hit!
 * - Official 5e cancellation: if ANY Advantage AND ANY Disadvantage apply -> Normal!
 */
export function computeConditionAttackModifiers(input: {
  baseMode?: RollMode;
  attackerConditions?: readonly string[] | null;
  targetConditions?: readonly string[] | null;
  isMelee?: boolean;
  hasAdjacentHostile?: boolean;
  hasInnateSorcery?: boolean;
}): ConditionAttackModifiers {
  let hasAdv = input.baseMode === "advantage";
  let hasDis = input.baseMode === "disadvantage";
  const reasons: string[] = [];
  let autoCritOnHit = false;
  let consumeGuidingBolt = false;
  let consumeHelped = false;

  if (input.hasInnateSorcery) {
    hasAdv = true;
    reasons.push("Innate Sorcery (Advantage)");
  }
  if (!input.isMelee && input.hasAdjacentHostile) {
    hasDis = true;
    reasons.push("Serangan jarak jauh dekat musuh 1 sq (Disadvantage)");
  }

  for (const raw of input.attackerConditions ?? []) {
    const key = raw.trim().toLowerCase();
    if (ATTACKER_DISADVANTAGE_CONDITIONS.has(key)) {
      hasDis = true;
      reasons.push(`Pelaku ${raw} (Disadvantage)`);
    }
    if (key === "invisible") {
      hasAdv = true;
      reasons.push("Pelaku Invisible (Advantage)");
    }
    if (key === "dibantu (advantage)" || key === "helped") {
      hasAdv = true;
      consumeHelped = true;
      reasons.push("Dibantu (Advantage)");
    }
    if (key.startsWith("reckless") && input.isMelee) {
      hasAdv = true;
      reasons.push("Reckless Attack (Advantage)");
    }
  }

  for (const raw of input.targetConditions ?? []) {
    const key = raw.trim().toLowerCase();
    if (TARGET_ADVANTAGE_CONDITIONS.has(key)) {
      hasAdv = true;
      reasons.push(`Target ${raw} (Advantage)`);
      if (key === "guiding bolt" || key === "guiding_bolt") {
        consumeGuidingBolt = true;
      }
    }
    if (key === "prone") {
      if (input.isMelee) {
        hasAdv = true;
        reasons.push("Melee vs Target Prone (Advantage)");
      } else {
        hasDis = true;
        reasons.push("Ranged vs Target Prone (Disadvantage)");
      }
    }
    if (key === "invisible") {
      hasDis = true;
      reasons.push("Target Invisible (Disadvantage)");
    }
    if (key.startsWith("reckless")) {
      hasAdv = true;
      reasons.push("Target Reckless (Advantage)");
    }
    if (key === "dodging") {
      hasDis = true;
      reasons.push("Target Dodging (Disadvantage)");
    }
    if ((key === "paralyzed" || key === "unconscious") && input.isMelee) {
      autoCritOnHit = true;
      reasons.push(`Melee vs ${raw} (Auto Crit!)`);
    }
  }

  const effectiveMode: RollMode =
    hasAdv && hasDis ? "normal" : hasAdv ? "advantage" : hasDis ? "disadvantage" : "normal";

  return {
    effectiveMode,
    autoCritOnHit,
    reasons,
    consumeGuidingBolt,
    consumeHelped,
  };
}

export interface CombatAttackResolution {
  outcome: AttackOutcome;
  isHit: boolean;
  isCrit: boolean;
  isFumble: boolean;
  mode: RollMode;
  d20Rolls: number[];
  naturalD20: number;
  attackBonus: number;
  attackTotal: number;
  targetAc: number;
  damageFormula: string;
  damageBreakdown: string | null;
  damageTotal: number;
  /** Optional formatted hit breakdown when active buff dice apply (e.g. "d20(12) + 5 + Bless 1d4(3) = 20") */
  attackBreakdown?: string | null;
  blessBonus?: number;
}

/**
 * Deterministic D&D 5e attack resolution using CSPRNG (or injectable RandomSource for tests):
 * - Rolls 1d20 (normal / advantage / disadvantage) + attackBonus against targetAc.
 * - Natural 20 = Critical Hit (always hits, doubles all damage dice counts; flat modifiers unchanged).
 * - Natural 1 = Critical Miss (always misses).
 * - Otherwise attackTotal >= targetAc = Hit; attackTotal < targetAc = Miss / Evaded.
 */
export function resolveCombatAttack(
  input: ResolveCombatAttackInput,
  random: RandomSource = secureRandom,
): CombatAttackResolution {
  const mode: RollMode = input.mode ?? "normal";
  const attackBonus = Math.trunc(input.attackBonus);
  const targetAc = Math.max(1, Math.trunc(input.targetAc));
  const parsedDamage = parseDice(input.damageDice);

  const attackRoll = evaluate(parseDice("1d20"), { mode }, random);
  const firstTerm = attackRoll.terms[0];
  const d20Rolls =
    firstTerm && firstTerm.kind === "dice"
      ? firstTerm.dice.map((d) => d.value)
      : [attackRoll.total];
  const naturalD20 = attackRoll.naturalD20 ?? attackRoll.total;
  const attackTotal = naturalD20 + attackBonus;

  let outcome: AttackOutcome;
  if (naturalD20 === 20) {
    outcome = "critical_hit";
  } else if (naturalD20 === 1) {
    outcome = "critical_miss";
  } else if (attackTotal >= targetAc) {
    outcome = input.autoCritOnHit ? "critical_hit" : "hit";
  } else {
    outcome = "miss";
  }

  const isCrit = outcome === "critical_hit";
  const isFumble = outcome === "critical_miss";
  const isHit = outcome === "hit" || isCrit;

  if (!isHit) {
    return {
      outcome,
      isHit: false,
      isCrit: false,
      isFumble,
      mode,
      d20Rolls,
      naturalD20,
      attackBonus,
      attackTotal,
      targetAc,
      damageFormula: formatTerms(parsedDamage.terms),
      damageBreakdown: null,
      damageTotal: 0,
    };
  }

  const effectiveDamageTerms = isCrit
    ? parsedDamage.terms.map((term) =>
        term.kind === "dice" ? { ...term, count: term.count * 2 } : term,
      )
    : parsedDamage.terms;

  const damageNotation = formatTerms(effectiveDamageTerms);
  const damageRoll = evaluate(
    { terms: effectiveDamageTerms, notation: damageNotation },
    { mode: "normal" },
    random,
  );

  return {
    outcome,
    isHit: true,
    isCrit,
    isFumble: false,
    mode,
    d20Rolls,
    naturalD20,
    attackBonus,
    attackTotal,
    targetAc,
    damageFormula: damageNotation,
    damageBreakdown: damageRoll.breakdown,
    damageTotal: Math.max(0, damageRoll.total),
  };
}

/**
 * Player-safe monster health summary: never leaks literal HP numbers (`5/13`).
 * Returns percentage + descriptive combat status in Bahasa Indonesia.
 */
export function formatEnemyHealthForPlayer(
  hpCurrent: number,
  hpMax: number,
): { pct: number; status: string; label: string } {
  const safeMax = Math.max(1, hpMax);
  const safeCur = Math.max(0, hpCurrent);
  const pct = Math.max(0, Math.min(100, Math.round((safeCur / safeMax) * 100)));

  if (safeCur <= 0 || pct <= 0) {
    return { pct: 0, status: "Tewas", label: "0% · Tewas" };
  }
  if (pct <= 25) {
    return { pct, status: "Sekarat", label: `~${pct}% · Sekarat` };
  }
  if (pct <= 50) {
    return { pct, status: "Berdarah", label: `~${pct}% · Berdarah` };
  }
  if (pct < 90) {
    return { pct, status: "Terluka", label: `~${pct}% · Terluka` };
  }
  return { pct, status: "Sehat", label: `${pct}% · Sehat` };
}

export interface TargetableCombatant {
  id: string;
  kind: "pc" | "npc" | "monster";
  hp_current: number;
  is_hidden: boolean;
}

/**
 * Filters valid attack targets and selects a smart non-friendly-fire default:
 * - Monster attackers default to alive PC / allied NPC targets (never fellow monsters).
 * - PC attackers hide fellow PC party members (preventing accidental friendly fire)
 *   and default to alive Monster targets.
 */
export function getFilteredAttackTargets<T extends TargetableCombatant>(
  attacker: T,
  combatants: T[],
  isDm: boolean,
): { targets: T[]; defaultTarget: T | null } {
  const visibleOthers = combatants.filter(
    (c) => c.id !== attacker.id && (isDm || !c.is_hidden),
  );

  // Anti Friendly-Fire: Players (!isDm) can ONLY attack Monsters (hide fellow PCs & allied NPCs/companions).
  // DM (isDm) retains full freedom over all combatants.
  const targets = !isDm
    ? visibleOthers.filter((c) => c.kind === "monster")
    : visibleOthers;

  const isOpposing = (c: T) =>
    attacker.kind === "monster"
      ? c.kind === "pc" || c.kind === "npc"
      : c.kind === "monster";

  const defaultTarget =
    targets.find((c) => isOpposing(c) && c.hp_current > 0) ??
    targets.find((c) => c.hp_current > 0) ??
    targets[0] ??
    null;

  return { targets, defaultTarget };
}

/** Curated combat conditions that DM can optionally attach when a monster attack hits. */
export const ATTACK_CONDITION_OPTIONS = [
  "Poisoned",
  "Prone",
  "Frightened",
  "Restrained",
  "Stunned",
  "Blinded",
] as const;

export type AttackConditionOption = (typeof ATTACK_CONDITION_OPTIONS)[number];

export function isAttackConditionOption(
  value: string,
): value is AttackConditionOption {
  return (ATTACK_CONDITION_OPTIONS as readonly string[]).includes(value);
}

/**
 * Hybrid smart default for the DM "Efek jika kena" dropdown when a monster attacks.
 * Always optional & editable by the DM before rolling.
 */
export function suggestMonsterAttackCondition(
  attackerName: string,
  monsterSlug?: string | null,
): AttackConditionOption | "" {
  const haystack = `${attackerName} ${monsterSlug ?? ""}`.toLowerCase();

  if (
    /(spider|snake|viper|scorpion|cobra|adder|wyvern|venom|poison|ghoul|ghast|ettercap|centipede|imp|quasit|mummy)/.test(
      haystack,
    )
  ) {
    return "Poisoned";
  }
  if (/(web|vine|shambling|entangle|mimic|otyugh|roper|kraken|octopus|toad|constrictor)/.test(haystack)) {
    return "Restrained";
  }
  if (/(wolf|worg|boar|lion|tiger|panther|mastiff|elk|goat|giant_frog|warhorse|bull)/.test(haystack)) {
    return "Prone";
  }
  if (/(dragon|wraith|specter|banshee|ghost|lich|mummy_lord|vampire|pit_fiend)/.test(haystack)) {
    return "Frightened";
  }
  if (/(mind_flayer|illithid|cockatrice|medusa|basilisk|carrion|harpy)/.test(haystack)) {
    return "Stunned";
  }
  return "";
}
