import { describe, expect, it } from "vitest";
import { canPlayerMoveToken } from "./combat/official-rules";
import { classifyCombatSpell } from "./combat/spell-mechanics";
import { getWeaponRangeSquares } from "./rules/grid-units";
import {
  applySecretPityToAttack,
  explainDiceFormulaForBeginners,
  getSecretPityStreak,
  resetSecretPityStreak,
  stripKoConditionsOnRevive,
} from "./combat/pity-rng";
import { resolveConditionMeta } from "./combat/condition-meta";
import {
  getDefaultWeaponProficienciesForClass,
  isWeaponProficientForClass,
} from "./character/class-profiles";
import type { CombatAttackResolution } from "./combat/engine";

describe("v1.25.0 Playtest Fixes: Prep Lock, Spells, Bow 6 sq, K.O. Wake, Pity RNG, Condition Badges & Proficiency", () => {
  it("locks token movement for players in Fase Formasi (prep) while allowing DM", () => {
    const playerInPrep = canPlayerMoveToken({
      isDm: false,
      isOwnedToken: true,
      encounterStatus: "prep",
      isActiveTurn: false,
    });
    expect(playerInPrep.allowed).toBe(false);

    const dmInPrep = canPlayerMoveToken({
      isDm: true,
      isOwnedToken: false,
      encounterStatus: "prep",
      isActiveTurn: false,
    });
    expect(dmInPrep.allowed).toBe(true);
  });

  it("classifies Magic Missile as Auto-Hit 3× 1d4+1 Force and Hunter's Mark / Hex / Bane as enemy-targeted", () => {
    const mm = classifyCombatSpell({
      name: "Magic Missile",
      slug: "magic-missile",
      level: 1,
      rangeText: "120 feet",
    });
    expect(mm.category).toBe("attack");
    expect(mm.targetKind).toBe("enemy");
    expect(mm.autoHitDarts).toEqual({
      baseCount: 3,
      dieSides: 4,
      bonusPerDart: 1,
    });

    const hm = classifyCombatSpell({
      name: "Hunter's Mark",
      slug: "hunters-mark",
      level: 1,
      rangeText: "90 feet",
    });
    expect(hm.targetKind).toBe("enemy");
    expect(hm.appliesCondition).toBe("Hunter's Mark");

    const hex = classifyCombatSpell({
      name: "Hex",
      slug: "hex",
      level: 1,
      rangeText: "90 feet",
    });
    expect(hex.targetKind).toBe("enemy");
    expect(hex.appliesCondition).toBe("Hex");

    const bane = classifyCombatSpell({
      name: "Bane",
      slug: "bane",
      level: 1,
      rangeText: "30 feet",
    });
    expect(bane.category).toBe("save");
    expect(bane.targetKind).toBe("enemy");
    expect(bane.appliesCondition).toBe("Bane");
  });

  it("unifies all Bows and Crossbows to 6 sq range", () => {
    for (const w of [
      "Shortbow",
      "Longbow",
      "Light Crossbow",
      "Heavy Crossbow",
      "Hand Crossbow",
    ]) {
      const spec = getWeaponRangeSquares(w, true);
      expect(spec.maxSq, `Expected 6 sq for ${w}`).toBe(6);
      expect(spec.normalSq, `Expected 6 sq normal for ${w}`).toBe(6);
    }
  });

  it("strips Unconscious, Incapacitated, and Stabilized when waking from 0 HP -> > 0 HP", () => {
    const afterWake = stripKoConditionsOnRevive(0, 7, [
      "Unconscious",
      "Incapacitated",
      "Stabilized",
      "Poisoned",
    ]);
    expect(afterWake).toEqual(["Poisoned"]);

    // Does not strip if still at 0 HP
    const stillDown = stripKoConditionsOnRevive(0, 0, ["Unconscious"]);
    expect(stillDown).toEqual(["Unconscious"]);
  });

  it("applies secret Pity System silently: 1st miss normal, 2nd miss ~80% hit, 3rd miss 100% hit, resets on hit", () => {
    const cid = "test-pity-pc-1";
    resetSecretPityStreak(cid);

    const baseMiss: CombatAttackResolution = {
      mode: "normal",
      d20Rolls: [3],
      naturalD20: 3,
      attackBonus: 5,
      attackTotal: 8,
      targetAc: 14,
      outcome: "miss",
      isHit: false,
      isCrit: false,
      isFumble: false,
      damageTotal: 0,
      damageFormula: "1d8+3",
      damageBreakdown: null,
    };

    // 1st miss -> stays miss, streak becomes 1
    const r1 = applySecretPityToAttack({
      combatantId: cid,
      resolution: baseMiss,
      attackBonus: 5,
      targetAc: 14,
      damageDice: "1d8+3",
      randomFn: () => 0.95,
    });
    expect(r1.isHit).toBe(false);
    expect(getSecretPityStreak(cid)).toBe(1);

    // 2nd miss with unlucky rng (0.9 >= 0.8) -> streak becomes 2
    const r2 = applySecretPityToAttack({
      combatantId: cid,
      resolution: baseMiss,
      attackBonus: 5,
      targetAc: 14,
      damageDice: "1d8+3",
      randomFn: () => 0.9,
    });
    expect(r2.isHit).toBe(false);
    expect(getSecretPityStreak(cid)).toBe(2);

    // 3rd consecutive miss -> GUARANTEED 100% HIT (non-crit <= 19) & streak resets to 0!
    const r3 = applySecretPityToAttack({
      combatantId: cid,
      resolution: baseMiss,
      attackBonus: 5,
      targetAc: 14,
      damageDice: "1d8+3",
      randomFn: () => 0.99,
    });
    expect(r3.isHit).toBe(true);
    expect(r3.naturalD20).toBeLessThanOrEqual(19);
    expect(r3.attackTotal).toBeGreaterThanOrEqual(14);
    expect(getSecretPityStreak(cid)).toBe(0);

    // 2nd miss with lucky pity rng (< 0.8) -> hits on 2nd try & resets streak!
    applySecretPityToAttack({
      combatantId: cid,
      resolution: baseMiss,
      attackBonus: 5,
      targetAc: 14,
      damageDice: "1d8+3",
      randomFn: () => 0.5,
    });
    const r2Lucky = applySecretPityToAttack({
      combatantId: cid,
      resolution: baseMiss,
      attackBonus: 5,
      targetAc: 14,
      damageDice: "1d8+3",
      randomFn: () => 0.4,
    });
    expect(r2Lucky.isHit).toBe(true);
    expect(getSecretPityStreak(cid)).toBe(0);
  });

  it("explains dice formulas cleanly for beginners, resolves condition metadata, and checks class weapon proficiency", () => {
    const exp = explainDiceFormulaForBeginners("1d8+3");
    expect(exp).toContain("1 dadu bersisi 8");
    expect(exp).toContain("+3");

    const hmMeta = resolveConditionMeta("Hunter's Mark");
    expect(hmMeta.emoji).toBe("🎯");
    expect(hmMeta.effectId).toContain("+1d6");

    const wizardProfs = getDefaultWeaponProficienciesForClass("wizard");
    expect(
      isWeaponProficientForClass({ name: "Dagger", category: "weapon" }, wizardProfs, "wizard"),
    ).toBe(true);
    expect(
      isWeaponProficientForClass({ name: "Greataxe", category: "weapon" }, wizardProfs, "wizard"),
    ).toBe(false);
  });
});
