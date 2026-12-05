import { describe, expect, it } from "vitest";
import { sequenceRandom } from "../dice";
import {
  computeCharacterCheckModifier,
  formatCheckWithModifier,
  resolveSkillCheckLabel,
  resolveSkillCheckRoll,
  sanitizeSkillCheckForViewer,
} from "./check-engine";

const SAMPLE_ABILITIES = {
  str: 16, // +3
  dex: 14, // +2
  con: 12, // +1
  int: 10, // +0
  wis: 14, // +2
  cha: 8, // -1
};

describe("computeCharacterCheckModifier", () => {
  it("computes skill modifiers for none, proficient, and expertise", () => {
    // Level 5 -> Proficiency Bonus = +3
    // Animal Handling uses WIS (+2):
    // - none: +2
    // - proficient: +5
    // - expertise: +8
    expect(
      computeCharacterCheckModifier({
        checkType: "skill",
        skillKey: "animal_handling",
        level: 5,
        abilities: SAMPLE_ABILITIES,
        skillProficiencies: {},
      }),
    ).toBe(2);

    expect(
      computeCharacterCheckModifier({
        checkType: "skill",
        skillKey: "animal_handling",
        level: 5,
        abilities: SAMPLE_ABILITIES,
        skillProficiencies: { animal_handling: "proficient" },
      }),
    ).toBe(5);

    expect(
      computeCharacterCheckModifier({
        checkType: "skill",
        skillKey: "animal_handling",
        level: 5,
        abilities: SAMPLE_ABILITIES,
        skillProficiencies: { animal_handling: "expertise" },
      }),
    ).toBe(8);
  });

  it("computes saving throw and raw ability check modifiers accurately", () => {
    // Level 1 -> PB = +2; STR = 16 (+3)
    expect(
      computeCharacterCheckModifier({
        checkType: "saving_throw",
        skillKey: "str",
        level: 1,
        abilities: SAMPLE_ABILITIES,
        savingThrowProficiencies: ["str", "con"],
      }),
    ).toBe(5);

    expect(
      computeCharacterCheckModifier({
        checkType: "saving_throw",
        skillKey: "cha",
        level: 1,
        abilities: SAMPLE_ABILITIES,
        savingThrowProficiencies: ["str", "con"],
      }),
    ).toBe(-1);

    expect(
      computeCharacterCheckModifier({
        checkType: "ability",
        skillKey: "dex",
        level: 9,
        abilities: SAMPLE_ABILITIES,
      }),
    ).toBe(2);
  });

  it("supports Initiative (DEX) check label and modifier", () => {
    expect(resolveSkillCheckLabel("ability", "initiative")).toBe(
      "Initiative (DEX)",
    );
    expect(
      computeCharacterCheckModifier({
        checkType: "ability",
        skillKey: "initiative",
        level: 5,
        abilities: SAMPLE_ABILITIES, // DEX 14 -> +2
      }),
    ).toBe(2);
  });
});

describe("resolveSkillCheckRoll", () => {
  it("resolves success and failure deterministically against DC", () => {
    const pass = resolveSkillCheckRoll(
      { modifier: 4, dc: 15, mode: "normal" },
      sequenceRandom([11]),
    );
    expect(pass.naturalD20).toBe(11);
    expect(pass.total).toBe(15);
    expect(pass.isSuccess).toBe(true);
    expect(pass.breakdown).toBe("[11] + 4 = 15");

    const fail = resolveSkillCheckRoll(
      { modifier: 4, dc: 15, mode: "normal" },
      sequenceRandom([10]),
    );
    expect(fail.total).toBe(14);
    expect(fail.isSuccess).toBe(false);
  });

  it("returns isSuccess = null when DM omits DC", () => {
    const openCheck = resolveSkillCheckRoll(
      { modifier: -1, dc: null, mode: "normal" },
      sequenceRandom([20]),
    );
    expect(openCheck.total).toBe(19);
    expect(openCheck.isSuccess).toBeNull();
    expect(openCheck.isNat20).toBe(true);
    expect(openCheck.breakdown).toBe("[20] - 1 = 19");
  });

  it("supports advantage and disadvantage modes", () => {
    const adv = resolveSkillCheckRoll(
      { modifier: 3, dc: 14, mode: "advantage" },
      sequenceRandom([5, 16]),
    );
    expect(adv.d20Rolls).toEqual([5, 16]);
    expect(adv.naturalD20).toBe(16);
    expect(adv.total).toBe(19);
    expect(adv.isSuccess).toBe(true);
  });
});

describe("sanitizeSkillCheckForViewer & labels", () => {
  it("hides DC from non-DM players when hide_dc is true, while exposing it to DM", () => {
    const hiddenReq = { id: "r1", dc: 16, hide_dc: true };
    expect(sanitizeSkillCheckForViewer(hiddenReq, false).dc).toBeNull();
    expect(sanitizeSkillCheckForViewer(hiddenReq, true).dc).toBe(16);

    const visibleReq = { id: "r2", dc: 12, hide_dc: false };
    expect(sanitizeSkillCheckForViewer(visibleReq, false).dc).toBe(12);
  });

  it("formats skill labels with signed modifiers", () => {
    expect(resolveSkillCheckLabel("skill", "animal_handling")).toBe(
      "Animal Handling",
    );
    expect(resolveSkillCheckLabel("saving_throw", "dex")).toBe(
      "Dexterity Saving Throw",
    );
    expect(formatCheckWithModifier("Animal Handling", 4)).toBe(
      "Animal Handling (+4)",
    );
  });
});
