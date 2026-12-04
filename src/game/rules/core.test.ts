import { describe, expect, it } from "vitest";
import { abilityModifier, formatModifier, levelForXp, proficiencyBonus, xpForNextLevel } from "./core";
import { getRuleset, isRulesetId, RULESETS } from "../rulesets";

describe("abilityModifier", () => {
  it.each([
    [1, -5],
    [3, -4],
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [12, 1],
    [15, 2],
    [18, 4],
    [20, 5],
    [30, 10],
  ])("score %i => %i", (score, mod) => expect(abilityModifier(score)).toBe(mod));

  it("rejects non-finite values", () => expect(() => abilityModifier(NaN)).toThrow());
});

describe("formatModifier", () => {
  it("adds explicit sign", () => {
    expect(formatModifier(3)).toBe("+3");
    expect(formatModifier(0)).toBe("+0");
    expect(formatModifier(-2)).toBe("-2");
  });
});

describe("proficiencyBonus", () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [12, 4],
    [13, 5],
    [16, 5],
    [17, 6],
    [20, 6],
  ])("level %i => +%i", (level, bonus) => expect(proficiencyBonus(level)).toBe(bonus));

  it("clamps out-of-range levels", () => {
    expect(proficiencyBonus(0)).toBe(2);
    expect(proficiencyBonus(25)).toBe(6);
  });
});

describe("level progression", () => {
  it.each([
    [0, 1],
    [299, 1],
    [300, 2],
    [899, 2],
    [900, 3],
    [6500, 5],
    [355000, 20],
    [999999, 20],
  ])("%i XP => level %i", (xp, level) => expect(levelForXp(xp)).toBe(level));

  it("returns next level threshold", () => {
    expect(xpForNextLevel(1)).toBe(300);
    expect(xpForNextLevel(4)).toBe(6500);
    expect(xpForNextLevel(20)).toBeNull();
  });
});

describe("rulesets", () => {
  it("defines 18 skills per ruleset", () => {
    for (const ruleset of Object.values(RULESETS)) expect(ruleset.skills).toHaveLength(18);
  });

  it("standard array point-buy costs fit the budget", () => {
    const ruleset = getRuleset("dnd5e-2024");
    // 15,14,13,12,10,8 => 9+7+5+4+2+0 = 27
    const cost = [15, 14, 13, 12, 10, 8].reduce((sum, score) => sum + ruleset.pointBuy.costs[score]!, 0);
    expect(cost).toBe(ruleset.pointBuy.budget);
  });

  it("falls back to the default ruleset for unknown ids", () => {
    expect(getRuleset("pathfinder").id).toBe("dnd5e-2024");
    expect(isRulesetId("dnd5e-2014")).toBe(true);
    expect(isRulesetId("dnd4e")).toBe(false);
  });

  it("uses edition-appropriate terminology", () => {
    expect(getRuleset("dnd5e-2014").speciesTerm).toBe("Race");
    expect(getRuleset("dnd5e-2024").speciesTerm).toBe("Species");
  });
});
