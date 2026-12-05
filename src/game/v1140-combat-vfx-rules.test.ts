import { describe, expect, it } from "vitest";
import { getFilteredAttackTargets } from "./combat/engine";
import {
  evaluateTargetOptionRange,
  inspectWeaponForDmRequest,
} from "./rules/grid-units";
import {
  computeOfficialSpellLimits,
  evaluateSpellLearnEligibility,
} from "./character/spell-limits";
import { classifyFloatingCombatFeedback } from "./combat/floating-feedback";

describe("v1.14.0 Anti Friendly-Fire & Range Validation", () => {
  const combatants = [
    { id: "pc-1", name: "Qeifry", kind: "pc" as const, is_hidden: false, hp_current: 20 },
    { id: "pc-2", name: "Inryuu", kind: "pc" as const, is_hidden: false, hp_current: 20 },
    { id: "npc-1", name: "Wolf Companion", kind: "npc" as const, is_hidden: false, hp_current: 15 },
    { id: "mob-1", name: "Goblin Scout", kind: "monster" as const, is_hidden: false, hp_current: 12 },
    { id: "mob-2", name: "Hidden Assassin", kind: "monster" as const, is_hidden: true, hp_current: 25 },
  ];

  it("blocks players from targeting fellow PCs or allied NPCs (Anti Friendly-Fire)", () => {
    const res = getFilteredAttackTargets(combatants[0]!, combatants, false);
    expect(res.targets.map((t) => t.id)).toEqual(["mob-1"]);
    expect(res.defaultTarget?.id).toBe("mob-1");
  });

  it("allows DM to target any combatant (including hidden monsters, PCs, and NPCs)", () => {
    const res = getFilteredAttackTargets(combatants[3]!, combatants, true);
    expect(res.targets.map((t) => t.id)).toEqual(["pc-1", "pc-2", "npc-1", "mob-2"]);
    expect(res.defaultTarget?.id).toBe("pc-1");
  });

  it("disables out-of-range melee targets for Players but keeps them enabled for DM", () => {
    const longsword = inspectWeaponForDmRequest({ weaponName: "Longsword" });
    // Cell (0,0) -> (3.125%, 5.55%), Cell (8,0) -> (53.125%, 5.55%) => 8 sq away
    const playerEval = evaluateTargetOptionRange({
      attackerX: 3.125,
      attackerY: 5.55,
      targetX: 53.125,
      targetY: 5.55,
      isDm: false,
      spec: longsword,
    });
    expect(playerEval.distanceSq).toBe(8);
    expect(playerEval.disabled).toBe(true);
    expect(playerEval.suffixLabel).toContain("Di luar jangkauan");

    const dmEval = evaluateTargetOptionRange({
      attackerX: 3.125,
      attackerY: 5.55,
      targetX: 53.125,
      targetY: 5.55,
      isDm: true,
      spec: longsword,
    });
    expect(dmEval.disabled).toBe(false);
    expect(dmEval.distanceSq).toBe(8);
  });

  it("handles Thrown weapons (Handaxe) with 1-2 sq Normal, 3-6 sq Disadvantage, >6 sq disabled for Player", () => {
    const handaxe = inspectWeaponForDmRequest({ weaponName: "Handaxe" });
    expect(handaxe.isThrown).toBe(true);
    expect(handaxe.thrownNormalSq).toBe(2);
    expect(handaxe.maxSq).toBe(6);

    // 2 sq away -> Normal throw
    const normalThrow = evaluateTargetOptionRange({
      attackerX: 3.125,
      attackerY: 5.55,
      targetX: 15.625,
      targetY: 5.55,
      isDm: false,
      spec: handaxe,
    });
    expect(normalThrow.disabled).toBe(false);
    expect(normalThrow.isLongRangeDisadvantage).toBe(false);
    expect(normalThrow.suffixLabel).toContain("Lempar");

    // 5 sq away -> Disadvantage throw
    const longThrow = evaluateTargetOptionRange({
      attackerX: 3.125,
      attackerY: 5.55,
      targetX: 34.375,
      targetY: 5.55,
      isDm: false,
      spec: handaxe,
    });
    expect(longThrow.disabled).toBe(false);
    expect(longThrow.isLongRangeDisadvantage).toBe(true);
    expect(longThrow.suffixLabel).toContain("Disadvantage");

    // 8 sq away -> Out of range
    const outOfRange = evaluateTargetOptionRange({
      attackerX: 3.125,
      attackerY: 5.55,
      targetX: 53.125,
      targetY: 5.55,
      isDm: false,
      spec: handaxe,
    });
    expect(outOfRange.disabled).toBe(true);
  });
});

describe("v1.14.0 Official D&D 5e Spell Limits & Combat Lock", () => {
  it("computes official Level 1 Cleric limits (WIS +3 -> 3 cantrips, 4 spells, max Lv 1)", () => {
    const limits = computeOfficialSpellLimits({
      classSlug: "cleric",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: { "1": { max: 2, used: 0 } },
    });
    expect(limits.maxSpellSlotLevel).toBe(1);
    expect(limits.maxCantrips).toBe(3);
    expect(limits.maxLeveledSpells).toBe(4);
  });

  it("blocks spells above maxSpellSlotLevel, when quota is full, or during active combat", () => {
    const limits = computeOfficialSpellLimits({
      classSlug: "cleric",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: { "1": { max: 2, used: 0 } },
    });

    const tooHigh = evaluateSpellLearnEligibility({
      spellLevel: 3,
      currentCantrips: 2,
      currentLeveledSpells: 2,
      limits,
      hasActiveCombat: false,
      isDm: false,
      allowHomebrew: false,
    });
    expect(tooHigh.allowed).toBe(false);
    expect(tooHigh.blockCode).toBe("slot_level");
    expect(tooHigh.reasonLabel).toBe("Butuh Slot Lv 3");

    const quotaFull = evaluateSpellLearnEligibility({
      spellLevel: 1,
      currentCantrips: 2,
      currentLeveledSpells: 4,
      limits,
      hasActiveCombat: false,
      isDm: false,
      allowHomebrew: false,
    });
    expect(quotaFull.allowed).toBe(false);
    expect(quotaFull.blockCode).toBe("spell_quota");

    const combatLocked = evaluateSpellLearnEligibility({
      spellLevel: 1,
      currentCantrips: 1,
      currentLeveledSpells: 1,
      limits,
      hasActiveCombat: true,
      isDm: false,
      allowHomebrew: false,
    });
    expect(combatLocked.allowed).toBe(false);
    expect(combatLocked.blockCode).toBe("combat_locked");

    // DM / Homebrew bypasses restrictions cleanly
    const dmAllowed = evaluateSpellLearnEligibility({
      spellLevel: 3,
      currentCantrips: 3,
      currentLeveledSpells: 4,
      limits,
      hasActiveCombat: true,
      isDm: true,
      allowHomebrew: false,
    });
    expect(dmAllowed.allowed).toBe(true);
  });
});

describe("v1.14.0 Floating Combat Text & Token Shake/Flash Classifier", () => {
  it("classifies Critical Hit + Downed as dramatic heavy shake specs", () => {
    const specs = classifyFloatingCombatFeedback({
      kind: "attack",
      isHit: true,
      isCrit: true,
      damageTotal: 16,
      prevHp: 12,
      targetHpAfter: 0,
    });
    expect(specs.length).toBe(2);
    expect(specs[0]).toMatchObject({
      text: "💥 CRIT -16!",
      tone: "crit",
      dramatic: true,
      shake: "heavy",
      flash: "red",
    });
    expect(specs[1]).toMatchObject({
      text: "💀 TUMBANG!",
      tone: "downed",
      dramatic: true,
      shake: "heavy",
    });
  });

  it("classifies Miss, Heal, Revive, and Conditions with correct colors", () => {
    expect(
      classifyFloatingCombatFeedback({
        kind: "attack",
        isHit: false,
        isCrit: false,
        damageTotal: 0,
      })[0],
    ).toMatchObject({ text: "MISS", tone: "miss", shake: "none" });

    expect(
      classifyFloatingCombatFeedback({
        kind: "hp_change",
        prevHp: 5,
        nextHp: 12,
      })[0],
    ).toMatchObject({ text: "+7 HP", tone: "heal", flash: "green" });

    expect(
      classifyFloatingCombatFeedback({
        kind: "hp_change",
        prevHp: 0,
        nextHp: 6,
      })[0],
    ).toMatchObject({ text: "✨ BANGUN! +6 HP", tone: "revive", flash: "gold" });

    expect(
      classifyFloatingCombatFeedback({ kind: "condition", condition: "Poisoned" })[0],
    ).toMatchObject({ tone: "condition_purple", flash: "purple", shake: "normal" });

    expect(
      classifyFloatingCombatFeedback({ kind: "condition", condition: "Stunned" })[0],
    ).toMatchObject({ tone: "condition_yellow", flash: "yellow", shake: "normal" });

    expect(
      classifyFloatingCombatFeedback({ kind: "condition", condition: "Frightened" })[0],
    ).toMatchObject({ tone: "condition_orange", flash: "orange", shake: "normal" });

    // Benign turn buff emits no negative shake
    expect(
      classifyFloatingCombatFeedback({ kind: "condition", condition: "Dashing" }),
    ).toEqual([]);
  });
});
