import { describe, expect, it } from "vitest";
import {
  applyHpDelta,
  buildEquippedArmorInputs,
  buildSpellSlots,
  calculateArmorClass,
  calculateInventorySummary,
  calculateMaxHp,
  calculatePerLevelHpBonus,
  calculatePointBuySpent,
  calculateWeaponAttack,
  computeLevelUpPreview,
  initiativeModifier,
  passivePerception,
  savingThrowModifier,
  skillModifier,
  spellAttackBonus,
  spellSaveDc,
  validateAbilityAllocation,
} from "./calculations";

describe("ability score allocation", () => {
  it("validates standard array permutations", () => {
    expect(
      validateAbilityAllocation(
        { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
        "standard_array",
      ).valid,
    ).toBe(true);

    expect(
      validateAbilityAllocation(
        { str: 15, dex: 15, con: 13, int: 12, wis: 10, cha: 8 },
        "standard_array",
      ).valid,
    ).toBe(false);
  });

  it("tracks point-buy budget accurately", () => {
    const exact = calculatePointBuySpent({
      str: 15,
      dex: 15,
      con: 15,
      int: 8,
      wis: 8,
      cha: 8,
    });
    expect(exact).toEqual({ spent: 27, budget: 27, remaining: 0, valid: true });

    const over = validateAbilityAllocation(
      { str: 15, dex: 15, con: 15, int: 10, wis: 8, cha: 8 },
      "point_buy",
    );
    expect(over.valid).toBe(false);
  });

  it("enforces manual bounds 1..20", () => {
    expect(
      validateAbilityAllocation(
        { str: 20, dex: 16, con: 14, int: 10, wis: 12, cha: 8 },
        "manual",
      ).valid,
    ).toBe(true);
    expect(
      validateAbilityAllocation(
        { str: 24, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        "manual",
      ).valid,
    ).toBe(false);
  });
});

describe("skills, saves, passive perception, and initiative", () => {
  it("calculates none, proficient, and expertise skill modifiers", () => {
    // DEX 16 (+3) at level 5 (PB +3)
    expect(skillModifier(16, 5, "none")).toBe(3);
    expect(skillModifier(16, 5, "proficient")).toBe(6);
    expect(skillModifier(16, 5, "expertise")).toBe(9);
  });

  it("calculates saving throws and passive perception", () => {
    expect(savingThrowModifier(14, 1, true)).toBe(4);
    expect(savingThrowModifier(14, 1, false)).toBe(2);
    expect(passivePerception(14, 1, "proficient")).toBe(14);
    expect(initiativeModifier(16, 2)).toBe(5);
  });
});

describe("HP and AC calculations", () => {
  it("computes fixed class max HP by level", () => {
    // Fighter d10, CON 14 (+2): Lv1 = 12, Lv2 = 12 + (6+2) = 20, Lv5 = 12 + 4*8 = 44
    expect(calculateMaxHp(10, 1, 14)).toBe(12);
    expect(calculateMaxHp(10, 2, 14)).toBe(20);
    expect(calculateMaxHp(10, 5, 14)).toBe(44);
  });

  it("absorbs damage with temporary HP first and caps healing at max HP", () => {
    const afterHit = applyHpDelta({ current: 20, max: 24, temp: 5 }, -12);
    expect(afterHit).toEqual({ current: 13, max: 24, temp: 0 });

    const afterHeal = applyHpDelta(afterHit, 50);
    expect(afterHeal).toEqual({ current: 24, max: 24, temp: 0 });

    const lethal = applyHpDelta({ current: 6, max: 24, temp: 0 }, -20);
    expect(lethal.current).toBe(0);
  });

  it("calculates AC across unarmored, light, medium, heavy, shield, Monk, and Barbarian", () => {
    const scores = { dex: 16, con: 14, wis: 16 }; // +3, +2, +3
    // Unarmored normal: 10 + 3 = 13
    expect(calculateArmorClass(scores, [])).toBe(13);
    // Barbarian unarmored + shield: 10 + 3 + 2 + 2 = 17
    expect(
      calculateArmorClass(
        scores,
        [{ category: "shield", armorClassBase: 2, dexCap: null }],
        "barbarian",
      ),
    ).toBe(17);
    // Monk unarmored (no shield): 10 + 3 + 3 = 16
    expect(calculateArmorClass(scores, [], "monk")).toBe(16);
    // Medium armor (Scale Mail 14, cap 2) + shield = 18
    expect(
      calculateArmorClass(scores, [
        { category: "armor", armorClassBase: 14, dexCap: 2 },
        { category: "shield", armorClassBase: 2, dexCap: null },
      ]),
    ).toBe(18);
    // Heavy armor (Chain Mail 16, cap 0) ignores DEX
    expect(
      calculateArmorClass(scores, [
        { category: "armor", armorClassBase: 16, dexCap: 0 },
      ]),
    ).toBe(16);
  });

  it("includes magic bonus on armor, shield, and Cloak of Protection via buildEquippedArmorInputs", () => {
    const scores = { dex: 14, con: 12, wis: 10 }; // DEX +2
    const equipped = buildEquippedArmorInputs([
      {
        name: "Leather Armor +1",
        category: "armor",
        equipped: true,
        armor_class_base: 11,
        dex_cap: null,
        magic_bonus: 1,
      },
      {
        name: "Shield",
        category: "shield",
        equipped: true,
        armor_class_base: null, // defaults cleanly to +2
        dex_cap: null,
        magic_bonus: 0,
      },
      {
        name: "Cloak of Protection",
        category: "magic",
        equipped: true,
        armor_class_base: null,
        dex_cap: null,
        magic_bonus: 1,
      },
      {
        name: "Plate Armor",
        category: "armor",
        equipped: false, // ignored because unequipped
        armor_class_base: 18,
        dex_cap: 0,
        magic_bonus: 0,
      },
    ]);
    // 11 + 1 (magic) + 2 (DEX) + 2 (Shield) + 1 (Cloak) = 17
    expect(calculateArmorClass(scores, equipped, "fighter")).toBe(17);
  });

  it("applies Dwarf & Draconic per-level HP bonus consistently during level up", () => {
    expect(calculatePerLevelHpBonus("dwarf", null, 1)).toBe(1);
    expect(calculatePerLevelHpBonus("human", "draconic", 2)).toBe(0);
    expect(calculatePerLevelHpBonus("human", "draconic", 3)).toBe(1);

    // Dwarf Fighter Lv1 -> Lv2 (d10, CON 14 = +2, Dwarf +1):
    // Lv1 = 10 + 2 + 1 = 13; Lv2 = 13 + (6 + 2 + 1) = 22 -> gain = 9
    const preview = computeLevelUpPreview({
      level: 1,
      experiencePoints: 300,
      hitDie: 10,
      hitPointsCurrent: 13,
      hitPointsMax: 13,
      conScore: 14,
      spellcasterProgression: "none",
      speciesSlug: "dwarf",
    });
    expect(preview?.hpGain).toBe(9);
    expect(preview?.newMaxHp).toBe(22);
  });
});

describe("weapon attacks", () => {
  it("uses higher of STR or DEX for finesse weapons and DEX for ranged", () => {
    const rapier = calculateWeaponAttack(
      { name: "Rapier", damageDice: "1d8", damageType: "piercing", finesse: true },
      { str: 10, dex: 16 },
      1,
    );
    expect(rapier.abilityUsed).toBe("dex");
    expect(rapier.toHitModifier).toBe(5); // +3 DEX +2 PB
    expect(rapier.attackRollNotation).toBe("1d20+5");
    expect(rapier.damageNotation).toBe("1d8+3");

    const longsword = calculateWeaponAttack(
      { name: "Longsword", damageDice: "1d8", damageType: "slashing", magicBonus: 1 },
      { str: 16, dex: 12 },
      5,
    );
    expect(longsword.toHitModifier).toBe(7); // +3 STR +3 PB +1 magic
    expect(longsword.damageNotation).toBe("1d8+4");
  });
});

describe("spellcasting and slots", () => {
  it("computes spell save DC and spell attack bonus", () => {
    expect(spellSaveDc(18, 5)).toBe(15); // 8 + 3 + 4
    expect(spellAttackBonus(18, 5)).toBe(7); // 3 + 4
  });

  it("tracks full, half (2024 vs 2014), and pact caster slots while clamping expended slots", () => {
    const wizard5 = buildSpellSlots("full", 5, { "1": { max: 4, used: 2 } });
    expect(wizard5).toEqual({
      "1": { max: 4, used: 2 },
      "2": { max: 3, used: 0 },
      "3": { max: 2, used: 0 },
    });

    // 2024 Paladin Lv1 gets 2 Lv1 slots; 2014 Paladin Lv1 gets none
    expect(buildSpellSlots("half", 1, {}, "dnd5e-2024")).toEqual({
      "1": { max: 2, used: 0 },
    });
    expect(buildSpellSlots("half", 1, {}, "dnd5e-2014")).toEqual({});

    // 2014 Half-Caster SRD 5.1 progression (Paladin/Ranger): ceil(level / 2) starting at Lv 2
    expect(buildSpellSlots("half", 2, {}, "dnd5e-2014")).toEqual({
      "1": { max: 2, used: 0 },
    });
    expect(buildSpellSlots("half", 3, {}, "dnd5e-2014")).toEqual({
      "1": { max: 3, used: 0 },
    });
    expect(buildSpellSlots("half", 5, {}, "dnd5e-2014")).toEqual({
      "1": { max: 4, used: 0 },
      "2": { max: 2, used: 0 },
    });
    expect(buildSpellSlots("half", 9, {}, "dnd5e-2014")).toEqual({
      "1": { max: 4, used: 0 },
      "2": { max: 3, used: 0 },
      "3": { max: 2, used: 0 },
    });

    const warlock5 = buildSpellSlots("pact", 5);
    expect(warlock5).toEqual({ "3": { max: 2, used: 0 } });
  });
});

describe("inventory weight and currency", () => {
  it("sums weight, detects encumbrance, and converts coins to GP", () => {
    const summary = calculateInventorySummary(
      [
        { quantity: 1, weight: 55 },
        { quantity: 20, weight: 0.05 },
      ],
      10, // capacity 150 lb
      { cp: 100, sp: 20, ep: 2, gp: 15, pp: 1 },
    );
    expect(summary.carriedWeightLb).toBe(56);
    expect(summary.capacityLb).toBe(150);
    expect(summary.encumbered).toBe(false);
    // 1 + 2 + 1 + 15 + 10 = 29 gp
    expect(summary.totalWealthGp).toBe(29);
  });
});

describe("character level up preview", () => {
  it("computes XP eligibility, HP gain, Proficiency Bonus, and Spell Slots cleanly", () => {
    // Wizard Lv1 (d6, CON 14 => +2) with 300 XP -> eligible for Lv2 (+4+2 = +6 HP, Lv1 slots 2 -> 3)
    const lv1To2 = computeLevelUpPreview({
      level: 1,
      experiencePoints: 300,
      hitDie: 6,
      hitPointsCurrent: 5,
      hitPointsMax: 8,
      conScore: 14,
      spellcasterProgression: "full",
      currentSpellSlots: { "1": { max: 2, used: 1 } },
      rulesetId: "dnd5e-2024",
    });
    expect(lv1To2).not.toBeNull();
    expect(lv1To2!.canLevelUpByXp).toBe(true);
    expect(lv1To2!.nextLevel).toBe(2);
    expect(lv1To2!.oldProfBonus).toBe(2);
    expect(lv1To2!.newProfBonus).toBe(2);
    expect(lv1To2!.hpGain).toBe(6);
    expect(lv1To2!.newMaxHp).toBe(14);
    expect(lv1To2!.newCurrentHp).toBe(11);
    expect(lv1To2!.newSpellSlots["1"]).toEqual({ max: 3, used: 1 });

    // Fighter Lv4 -> Lv5 crosses Proficiency Bonus (+2 -> +3)
    const lv4To5 = computeLevelUpPreview({
      level: 4,
      experiencePoints: 6400,
      hitDie: 10,
      hitPointsCurrent: 30,
      hitPointsMax: 36,
      conScore: 14,
      spellcasterProgression: "none",
      rulesetId: "dnd5e-2024",
    });
    expect(lv4To5!.canLevelUpByXp).toBe(false); // needs 6500 XP
    expect(lv4To5!.newProfBonus).toBe(3);
    expect(lv4To5!.hpGain).toBe(8); // d10 avg 6 + 2 CON

    // Level 20 returns null
    expect(
      computeLevelUpPreview({
        level: 20,
        experiencePoints: 999999,
        hitDie: 10,
        hitPointsCurrent: 180,
        hitPointsMax: 180,
        conScore: 14,
        spellcasterProgression: "none",
      }),
    ).toBeNull();
  });
});
