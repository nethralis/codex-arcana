import { evaluate, formatTerms, parseDice, roll } from "@/game/dice";
import type { CombatAttackResolution } from "@/game/combat/engine";

/**
 * Secret server-side bad-luck protection (anti-apes RNG).
 * Strictly internal to server actions — NEVER surfaced in any API field, toast, or UI.
 *
 * Rules:
 * - Streak 0 -> normal roll; if miss, streak becomes 1.
 * - Streak 1 (1 consecutive miss) -> ~80% chance to nudge a miss into a genuine hit.
 * - Streak 2+ (2 consecutive misses) -> 100% guaranteed hit on the 3rd attack.
 * - Any hit immediately resets streak to 0.
 * - Nudged hits NEVER forge a Nat 20 (capped at 19) so Critical Hits stay authentic.
 */
const secretMissStreakMap = new Map<string, number>();

export function getSecretPityStreak(combatantId: string): number {
  return secretMissStreakMap.get(combatantId) ?? 0;
}

export function resetSecretPityStreak(combatantId: string): void {
  secretMissStreakMap.delete(combatantId);
}

export function applySecretPityToAttack(opts: {
  combatantId: string;
  resolution: CombatAttackResolution;
  attackBonus: number;
  targetAc: number;
  damageDice: string;
  autoCritOnHit?: boolean;
  /** Injectable RNG (0..1) for deterministic unit testing */
  randomFn?: () => number;
}): CombatAttackResolution {
  const { combatantId, resolution, attackBonus, targetAc, damageDice } = opts;
  const rng = opts.randomFn ?? Math.random;

  if (resolution.isHit) {
    secretMissStreakMap.set(combatantId, 0);
    return resolution;
  }

  const streak = secretMissStreakMap.get(combatantId) ?? 0;
  const shouldNudge =
    streak >= 2 ? true : streak === 1 ? rng() < 0.8 : false;

  if (!shouldNudge) {
    secretMissStreakMap.set(combatantId, streak + 1);
    return resolution;
  }

  // Compute the minimum non-crit d20 face (2..19) that meets or beats target AC
  const minNeeded = Math.max(2, Math.min(19, targetAc - attackBonus));
  // If even 19 + attackBonus < targetAc (extreme AC), pick 19 and still treat as clean hit on pity
  const headRoom = Math.max(0, 19 - minNeeded);
  const nudgedD20 =
    headRoom > 0
      ? minNeeded + Math.floor(rng() * Math.min(headRoom + 1, 4))
      : 19;
  const attackTotal = Math.max(targetAc, nudgedD20 + attackBonus);
  const isCrit = Boolean(opts.autoCritOnHit);

  let dmgTotal = 1;
  let dmgBreakdown = damageDice;
  try {
    if (isCrit) {
      // Official D&D 5e Critical Hit: double ONLY the dice count, NEVER flat ability/magic modifiers!
      const parsedDamage = parseDice(damageDice);
      const critTerms = parsedDamage.terms.map((term) =>
        term.kind === "dice" ? { ...term, count: term.count * 2 } : term,
      );
      const critFormula = formatTerms(critTerms);
      const critRoll = evaluate(
        { terms: critTerms, notation: critFormula },
        { mode: "normal" },
      );
      dmgTotal = Math.max(1, critRoll.total);
      dmgBreakdown = `${critRoll.breakdown} (${critFormula} Crit)`;
    } else {
      const dmg = roll(damageDice);
      dmgTotal = Math.max(1, dmg.total);
      dmgBreakdown = dmg.breakdown;
    }
  } catch {
    dmgTotal = 1;
    dmgBreakdown = "1";
  }

  secretMissStreakMap.set(combatantId, 0);

  return {
    ...resolution,
    naturalD20: nudgedD20,
    d20Rolls:
      resolution.mode === "normal"
        ? [nudgedD20]
        : resolution.mode === "advantage"
          ? [Math.max(2, nudgedD20 - 3), nudgedD20]
          : [nudgedD20, Math.min(19, nudgedD20 + 2)],
    attackTotal,
    isHit: true,
    isCrit,
    isFumble: false,
    outcome: isCrit ? "critical_hit" : "hit",
    damageTotal: dmgTotal,
    damageBreakdown: dmgBreakdown,
  };
}

/**
 * Strips K.O.-only conditions (`Unconscious`, `Incapacitated`, `Stabilized`)
 * whenever a combatant wakes up from 0 HP to > 0 HP.
 */
export function stripKoConditionsOnRevive(
  prevHp: number,
  nextHp: number,
  conditions: readonly string[] | null | undefined,
): string[] {
  const list = Array.isArray(conditions) ? [...conditions] : [];
  if (prevHp <= 0 && nextHp > 0) {
    return list.filter((c) => {
      const lower = c.trim().toLowerCase();
      return (
        lower !== "unconscious" &&
        lower !== "incapacitated" &&
        lower !== "stabilized"
      );
    });
  }
  return list;
}

/**
 * Beginner-friendly Bahasa Indonesia explanation of a dice formula (e.g. `1d8+3` or `2d6-1`).
 */
export function explainDiceFormulaForBeginners(formula: string): string {
  const clean = formula.trim().replace(/\s+/g, "");
  const match = clean.match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if (!match) {
    return `Rumus damage ${clean}: hasil lemparan dadu ditambah bonus seranganmu.`;
  }
  const count = Number(match[1]);
  const sides = Number(match[2]);
  const mod = match[3] ? Number(match[3]) : 0;
  const minVal = Math.max(1, count + mod);
  const maxVal = Math.max(minVal, count * sides + mod);
  const modText =
    mod > 0
      ? `, lalu tambah +${mod} bonus stat`
      : mod < 0
        ? `, lalu kurangi ${Math.abs(mod)}`
        : "";
  return `Lempar ${count} dadu bersisi ${sides} (angka 1–${sides})${modText}. Perkiraan damage: ${minVal}–${maxVal} HP.`;
}
