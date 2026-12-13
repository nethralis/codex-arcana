/**
 * Automatic Bonus Dice Roller for Active Buffs (v1.34.0):
 * Zero extra buttons required — automatically rolls and annotates:
 * - Bless (+1d4 on Attack Rolls)
 * - Guidance (+1d4 on Skill / Ability Checks)
 * - Hunter's Mark / Hex (+1d6, 2d6 on Crit), Rage (+2/+3/+4 melee), Sneak Attack (+Xd6) on Damage Rolls
 */

import { roll } from "@/game/dice";
import type { PendingDamageBonusPart } from "@/game/combat/duel-rules";
import { readActiveSpellEffects } from "@/game/combat/spell-duration";

export type ActiveBuffKind =
  | "bless"
  | "guidance"
  | "hunters_mark"
  | "hex"
  | "rage"
  | "sneak_attack";

export function hasBuffCondition(
  conditions: string[] | null | undefined,
  kind: ActiveBuffKind,
): boolean {
  if (!Array.isArray(conditions) || conditions.length === 0) return false;
  return conditions.some((raw) => {
    const c = raw.trim().toLowerCase();
    switch (kind) {
      case "bless":
        return c === "bless" || c === "blessed" || c.startsWith("bless ") || c.startsWith("bless(");
      case "guidance":
        return c === "guidance" || c.startsWith("guidance ") || c.startsWith("guidance(");
      case "hunters_mark":
        return c === "hunter's mark" || c.startsWith("hunter's mark") || c === "hunters mark";
      case "hex":
        return c === "hex" || c.startsWith("hex ") || c.startsWith("hex(");
      case "rage":
        return c === "rage" || /^rage\b/i.test(c);
      case "sneak_attack":
        return c.startsWith("sneak attack");
    }
  });
}

export interface AutoBuffDiceResult {
  applied: boolean;
  bonus: number;
  label: string;
  formula: string;
  fragment: string;
}

export function rollBlessAttackBonus(
  attackerConditions: string[] | null | undefined,
  rollD4?: () => number,
): AutoBuffDiceResult {
  if (!hasBuffCondition(attackerConditions, "bless")) {
    return { applied: false, bonus: 0, label: "Bless", formula: "1d4", fragment: "" };
  }
  const value = rollD4 ? Math.max(1, Math.min(4, Math.trunc(rollD4()))) : Math.max(1, roll("1d4").total);
  return {
    applied: true,
    bonus: value,
    label: "Bless",
    formula: "1d4",
    fragment: `Bless 1d4(${value})`,
  };
}

export function rollGuidanceSkillBonus(
  conditions: string[] | null | undefined,
  rollD4?: () => number,
): AutoBuffDiceResult {
  if (!hasBuffCondition(conditions, "guidance")) {
    return { applied: false, bonus: 0, label: "Guidance", formula: "1d4", fragment: "" };
  }
  const value = rollD4 ? Math.max(1, Math.min(4, Math.trunc(rollD4()))) : Math.max(1, roll("1d4").total);
  return {
    applied: true,
    bonus: value,
    label: "Guidance",
    formula: "1d4",
    fragment: `Guidance 1d4(${value})`,
  };
}

export function formatAttackRollWithBlessBreakdown(input: {
  naturalD20: number;
  attackBonus: number;
  bless?: AutoBuffDiceResult | null;
  total: number;
}): string {
  const modPart =
    input.attackBonus >= 0 ? `+ ${input.attackBonus}` : `- ${Math.abs(input.attackBonus)}`;
  if (input.bless?.applied) {
    return `d20(${input.naturalD20}) ${modPart} + ${input.bless.fragment} = ${input.total}`;
  }
  return `d20(${input.naturalD20}) ${modPart} = ${input.total}`;
}

export function collectAutoBonusDamageParts(input: {
  attackerConditions: string[] | null | undefined;
  targetConditions: string[] | null | undefined;
  isMelee: boolean;
  isCrit: boolean;
  attackerLevel?: number;
  attackerId?: string | null;
  targetNotes?: string | null;
}): {
  bonusTags: string[];
  bonusDamageParts: PendingDamageBonusPart[];
} {
  const bonusTags: string[] = [];
  const bonusDamageParts: PendingDamageBonusPart[] = [];
  const atkConds = input.attackerConditions ?? [];
  const tgtConds = input.targetConditions ?? [];
  const lvl = Math.max(1, Math.floor(input.attackerLevel ?? 1));
  const activeFx = input.targetNotes ? readActiveSpellEffects(input.targetNotes) : [];

  const matchesMarkOwner = (labelLower: string): boolean => {
    if (!input.attackerId) return true;
    const fx = activeFx.find(
      (e) =>
        (e.condition.trim().toLowerCase() === labelLower ||
          e.spellName.trim().toLowerCase() === labelLower) &&
        Boolean(e.casterId),
    );
    return !fx || fx.casterId === input.attackerId;
  };

  // 1a. Hunter's Mark (+1d6 on marked target enemy, doubled on Critical Hit)
  if (hasBuffCondition(tgtConds, "hunters_mark") && matchesMarkOwner("hunter's mark")) {
    const markDice = input.isCrit ? "2d6" : "1d6";
    bonusTags.push(`Hunter's Mark +${markDice}`);
    bonusDamageParts.push({ label: "Hunter's Mark", dice: markDice });
  }

  // 1b. Hex (+1d6 Necrotic on hexed target enemy, doubled on Critical Hit)
  if (hasBuffCondition(tgtConds, "hex") && matchesMarkOwner("hex")) {
    const hexDice = input.isCrit ? "2d6" : "1d6";
    bonusTags.push(`Hex +${hexDice}`);
    bonusDamageParts.push({ label: "Hex", dice: hexDice });
  }

  // 2. Barbarian Rage (+2 / +3 / +4 flat melee damage)
  if (input.isMelee && hasBuffCondition(atkConds, "rage")) {
    let rageBonus = lvl >= 16 ? 4 : lvl >= 9 ? 3 : 2;
    for (const raw of atkConds) {
      const m = raw.match(/^Rage\s*\(\+(\d+)\s*DMG\)$/i);
      if (m?.[1]) {
        rageBonus = Number.parseInt(m[1], 10) || rageBonus;
        break;
      }
    }
    bonusTags.push(`Rage +${rageBonus}`);
    bonusDamageParts.push({ label: "Rage", dice: String(rageBonus) });
  }

  // 3. Rogue Sneak Attack (+Xd6, doubled on Crit, consumed on hit)
  for (const raw of atkConds) {
    const sneakMatch = raw.match(/^Sneak Attack\s*\(\+(\d+)d6\)$/i);
    if (sneakMatch?.[1]) {
      const cnt = Math.max(1, Number.parseInt(sneakMatch[1], 10) || 1);
      const sDice = `${input.isCrit ? cnt * 2 : cnt}d6`;
      bonusTags.push(`Sneak Attack +${sDice}`);
      bonusDamageParts.push({
        label: "Sneak Attack",
        dice: sDice,
        consumeCondition: raw,
      });
      break;
    }
    if (raw.trim().toLowerCase() === "sneak attack") {
      const cnt = Math.max(1, Math.ceil(lvl / 2));
      const sDice = `${input.isCrit ? cnt * 2 : cnt}d6`;
      bonusTags.push(`Sneak Attack +${sDice}`);
      bonusDamageParts.push({
        label: "Sneak Attack",
        dice: sDice,
        consumeCondition: raw,
      });
      break;
    }
  }

  // 4. Paladin Divine Smite (+2d8 Radiant on melee, doubled on Crit, consumed on hit)
  if (input.isMelee) {
    for (const raw of atkConds) {
      const smiteMatch = raw.match(/^Divine Smite\s*\(\+(\d+)d8\)$/i);
      if (smiteMatch?.[1]) {
        const cnt = Math.max(2, Number.parseInt(smiteMatch[1], 10) || 2);
        const smDice = `${input.isCrit ? cnt * 2 : cnt}d8`;
        bonusTags.push(`Divine Smite +${smDice} Radiant`);
        bonusDamageParts.push({
          label: "Divine Smite",
          dice: smDice,
          consumeCondition: raw,
        });
        break;
      }
    }
  }

  return { bonusTags, bonusDamageParts };
}
