import { describe, expect, it } from "vitest";
import {
  evaluateSpellCastEligibility,
  formatSpellQuickSummary,
  getSpellActionEconomy,
  hasAnyEligibleSpellForTurn,
  isBonusActionItemOrFeature,
} from "@/game/combat/spell-mechanics";

describe("v1.19.0 D&D 5e Bonus Action Spell Economy & Quick Summary", () => {
  it("classifies Bonus Action, Action, and Reaction spells accurately", () => {
    expect(getSpellActionEconomy("1 bonus action", "Healing Word")).toBe("bonus_action");
    expect(getSpellActionEconomy("1 bonus action", "Hunter's Mark")).toBe("bonus_action");
    expect(getSpellActionEconomy("", "Misty Step")).toBe("bonus_action");
    expect(getSpellActionEconomy("", "Hex")).toBe("bonus_action");
    expect(getSpellActionEconomy("", "Spiritual Weapon")).toBe("bonus_action");

    expect(getSpellActionEconomy("1 action", "Eldritch Blast")).toBe("action");
    expect(getSpellActionEconomy("1 action", "Cure Wounds")).toBe("action");
    expect(getSpellActionEconomy("1 action", "Fireball")).toBe("action");

    expect(getSpellActionEconomy("1 reaction", "Shield")).toBe("reaction");
    expect(isBonusActionItemOrFeature("Potion of Healing")).toBe(true);
    expect(isBonusActionItemOrFeature("Cunning Action")).toBe(true);
    expect(isBonusActionItemOrFeature("Longsword")).toBe(false);
  });

  it("locks 1-Action spells when actionUsed=true while keeping Bonus Action spells castable", () => {
    const eldritch = evaluateSpellCastEligibility({
      castingTime: "1 action",
      spellName: "Eldritch Blast",
      spellLevel: 0,
      actionUsed: true,
      bonusActionUsed: false,
    });
    expect(eligFalse(eldritch)).toBe(true);
    expect(eldritch.reason).toContain("Action sudah terpakai");

    const healingWord = evaluateSpellCastEligibility({
      castingTime: "1 bonus action",
      spellName: "Healing Word",
      spellLevel: 1,
      actionUsed: true,
      bonusActionUsed: false,
      spellSlots: { "1": { max: 2, used: 0 } },
    });
    expect(healingWord.allowed).toBe(true);
    expect(healingWord.economy).toBe("bonus_action");
  });

  it("disables Mantra button when Action is spent and character has no Bonus Action spells", () => {
    const actionOnlySpells = [
      { name: "Eldritch Blast", level: 0, castingTime: "1 action" },
      { name: "Fireball", level: 3, castingTime: "1 action" },
    ];
    expect(
      hasAnyEligibleSpellForTurn({
        spells: actionOnlySpells,
        actionUsed: true,
        bonusActionUsed: false,
      }),
    ).toBe(false);

    const mixedSpells = [
      ...actionOnlySpells,
      { name: "Hex", level: 1, castingTime: "1 bonus action" },
    ];
    expect(
      hasAnyEligibleSpellForTurn({
        spells: mixedSpells,
        actionUsed: true,
        bonusActionUsed: false,
        spellSlots: { "1": { max: 2, used: 0 } },
      }),
    ).toBe(true);
  });

  it("formats concise 1-line spell summary for Battle Map spell bar", () => {
    const summary = formatSpellQuickSummary(
      {
        name: "Healing Word",
        level: 1,
        castingTime: "1 bonus action",
        rangeText: "60 feet",
      },
      { rangeSqLabel: "6 sq" },
    );
    expect(summary.castingLabel).toBe("Bonus Action");
    expect(summary.rangeLabel).toBe("6 sq");
    expect(summary.effectLabel).toContain("2d4");
  });
});

function eligFalse(res: { allowed: boolean }): boolean {
  return res.allowed === false;
}
