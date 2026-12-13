import { describe, expect, it } from "vitest";
import { computeConditionAttackModifiers } from "./combat/engine";
import { classifyCombatSpell } from "./combat/spell-mechanics";
import {
  mergeUserNotesPreservingSystemTags,
  readClassFeatureUses,
  readFavoredEnemyUsed,
  readShieldRefundWindow,
  writeClassFeatureUses,
  writeFavoredEnemyUsed,
  writeShieldRefundWindow,
} from "./combat/spell-duration";
import { collectAutoBonusDamageParts } from "./combat/buff-auto-roll";
import { formatTwoStageCombatLog } from "./combat/duel-rules";

describe("v1.34.0.1 QA Audit Regression Fixes", () => {
  describe("CB-10: computeConditionAttackModifiers (5e official Adv/Dis)", () => {
    it("grants melee Advantage and ranged Disadvantage vs Prone target", () => {
      const melee = computeConditionAttackModifiers({
        targetConditions: ["Prone"],
        isMelee: true,
      });
      expect(melee.effectiveMode).toBe("advantage");

      const ranged = computeConditionAttackModifiers({
        targetConditions: ["Prone"],
        isMelee: false,
      });
      expect(ranged.effectiveMode).toBe("disadvantage");
    });

    it("applies Disadvantage for ranged attack when adjacent hostile is within 1 sq", () => {
      const res = computeConditionAttackModifiers({
        isMelee: false,
        hasAdjacentHostile: true,
      });
      expect(res.effectiveMode).toBe("disadvantage");
    });

    it("cancels Advantage + Disadvantage to normal even with multiple sources", () => {
      const res = computeConditionAttackModifiers({
        attackerConditions: ["Invisible", "Poisoned"],
        targetConditions: ["Dodging"],
        isMelee: false,
        hasAdjacentHostile: true,
      });
      expect(res.effectiveMode).toBe("normal");
    });

    it("handles Invisible, Petrified, Faerie Fire, and Innate Sorcery", () => {
      expect(
        computeConditionAttackModifiers({
          targetConditions: ["Petrified"],
          isMelee: true,
        }).effectiveMode,
      ).toBe("advantage");

      expect(
        computeConditionAttackModifiers({
          targetConditions: ["Faerie Fire"],
          isMelee: false,
        }).effectiveMode,
      ).toBe("advantage");

      expect(
        computeConditionAttackModifiers({
          hasInnateSorcery: true,
          isMelee: false,
        }).effectiveMode,
      ).toBe("advantage");

      expect(
        computeConditionAttackModifiers({
          targetConditions: ["Invisible"],
          isMelee: true,
        }).effectiveMode,
      ).toBe("disadvantage");
    });
  });

  describe("CB-7: classifyCombatSpell explicit buff conditions", () => {
    it("maps Bless, Guidance, Shield of Faith, Invisibility, and Spare the Dying", () => {
      expect(
        classifyCombatSpell({ name: "Bless", level: 1, description: "" }).appliesCondition,
      ).toBe("Bless");
      expect(
        classifyCombatSpell({ name: "Guidance", level: 0, description: "" }).appliesCondition,
      ).toBe("Guidance");
      expect(
        classifyCombatSpell({ name: "Shield of Faith", level: 1, description: "" }).appliesCondition,
      ).toBe("Shield of Faith (+2 AC)");
      expect(
        classifyCombatSpell({ name: "Invisibility", level: 2, description: "" }).appliesCondition,
      ).toBe("Invisible");
      expect(
        classifyCombatSpell({ name: "Spare the Dying", level: 0, description: "" }).appliesCondition,
      ).toBe("Stabilized");
    });
  });

  describe("CB-13 & CB-20: system note tags preservation + Shield isCrit flag", () => {
    it("preserves [FE], [CF], and [SHW] (with isCrit) across note updates", () => {
      const futureExp = Date.now() + 60_000;
      let notes = writeFavoredEnemyUsed("Catatan awal DM", 2);
      notes = writeClassFeatureUses(notes, { monk_focus_points: 1 });
      notes = writeShieldRefundWindow(notes, {
        attackTotal: 25,
        targetAc: 15,
        damageTotal: 9,
        hpBefore: 20,
        hpTempBefore: 0,
        wasConcentrating: false,
        deathSuccessesBefore: 0,
        deathFailuresBefore: 0,
        isCrit: true,
        exp: futureExp,
      });

      // Updating CF or FE must not drop SHW
      notes = writeClassFeatureUses(notes, { monk_focus_points: 2 });
      expect(readShieldRefundWindow(notes)?.isCrit).toBe(true);
      expect(readFavoredEnemyUsed(notes)).toBe(2);

      // Updating human notes must preserve all system tags
      const merged = mergeUserNotesPreservingSystemTags(notes, "Catatan baru DM");
      expect(merged).toContain("Catatan baru DM");
      expect(readFavoredEnemyUsed(merged)).toBe(2);
      expect(readClassFeatureUses(merged)).toEqual({ monk_focus_points: 2 });
      expect(readShieldRefundWindow(merged)?.isCrit).toBe(true);
    });
  });

  describe("CB-1 & CB-16: Hunter's Mark & Hex owner + target-only scoping", () => {
    it("does NOT trigger Hunter's Mark from attackerConditions on unmarked enemies", () => {
      const res = collectAutoBonusDamageParts({
        attackerConditions: ["Hunter's Mark"],
        targetConditions: [],
        isMelee: true,
        isCrit: false,
        attackerId: "ranger-1",
      });
      expect(res.bonusDamageParts).toHaveLength(0);
    });

    it("triggers Hunter's Mark and Hex separately on marked target and respects casterId", () => {
      const fx = JSON.stringify([
        {
          condition: "Hunter's Mark",
          spellName: "Hunter's Mark",
          casterId: "ranger-1",
          casterName: "Yolan",
          durationKind: "rounds",
          remainingRounds: 10,
          totalRounds: 10,
          concentration: true,
        },
        {
          condition: "Hex",
          spellName: "Hex",
          casterId: "warlock-1",
          casterName: "Malrik",
          durationKind: "rounds",
          remainingRounds: 10,
          totalRounds: 10,
          concentration: true,
        },
      ]);
      const targetNotes = `[FX:${fx}]`;

      const rangerRes = collectAutoBonusDamageParts({
        attackerConditions: [],
        targetConditions: ["Hunter's Mark", "Hex"],
        isMelee: false,
        isCrit: false,
        attackerId: "ranger-1",
        targetNotes,
      });
      expect(rangerRes.bonusDamageParts.map((p) => p.label)).toEqual(["Hunter's Mark"]);

      const warlockRes = collectAutoBonusDamageParts({
        attackerConditions: [],
        targetConditions: ["Hunter's Mark", "Hex"],
        isMelee: false,
        isCrit: true,
        attackerId: "warlock-1",
        targetNotes,
      });
      expect(warlockRes.bonusDamageParts).toEqual([{ label: "Hex", dice: "2d6" }]);
    });
  });

  describe("CB-9: formatTwoStageCombatLog includes Bless breakdown", () => {
    it("renders Bless 1d4 in transparent 2-stage combat log", () => {
      const log = formatTwoStageCombatLog({
        hitNaturalD20: 11,
        hitBonus: 4,
        blessBonus: 3,
        hitTotal: 18,
        targetAc: 16,
        damageBreakdown: "1d8(6)+3",
        damageTotal: 9,
        damageType: "Piercing",
      });
      expect(log).toBe(
        "[Hit: d20(11)+4 + Bless 1d4(3)=18 vs AC 16 | Dmg: 1d8(6)+3 = 9 Piercing]",
      );
    });
  });
});
