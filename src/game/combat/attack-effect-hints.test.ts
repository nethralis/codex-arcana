import { describe, expect, it } from "vitest";
import { evaluateCombatAttackEffects } from "./attack-effect-hints";
import { getHelpEligibleAllies } from "./official-rules";
import { snapPercentToGridCenter } from "../rules/grid-units";

describe("evaluateCombatAttackEffects", () => {
  it("flags attacker Helped + Hunter's Mark and recommends Advantage", () => {
    const res = evaluateCombatAttackEffects({
      attacker: {
        conditions: ["Dibantu (Advantage)"],
        concentration_spell: "Hunter's Mark",
      },
      target: { conditions: [] },
    });
    expect(res.hints.map((h) => h.id)).toEqual(
      expect.arrayContaining(["atk_helped", "atk_hunters_mark"]),
    );
    expect(res.recommendedRollMode).toBe("advantage");
  });

  it("flags target Dodging + Shield (+5 AC) and recommends Disadvantage", () => {
    const res = evaluateCombatAttackEffects({
      attacker: { conditions: [] },
      target: { conditions: ["Dodging", "Shield (+5 AC)"] },
    });
    expect(res.hints.map((h) => h.id)).toEqual(
      expect.arrayContaining(["tgt_dodging", "tgt_shield"]),
    );
    expect(res.recommendedRollMode).toBe("disadvantage");
  });

  it("cancels Advantage + Disadvantage back to Normal per D&D 5e rules", () => {
    const res = evaluateCombatAttackEffects({
      attacker: { conditions: ["Helped", "Poisoned"] },
      target: { conditions: [] },
    });
    expect(res.hints.map((h) => h.id)).toEqual(
      expect.arrayContaining(["atk_helped", "atk_poisoned"]),
    );
    expect(res.recommendedRollMode).toBe("normal");
  });
});

describe("getHelpEligibleAllies strict 1 sq rule", () => {
  it("only returns allies within 1 sq in strict mode (even if an enemy is adjacent)", () => {
    const pHelper = snapPercentToGridCenter(30, 50);
    const pNear = snapPercentToGridCenter(36, 50); // 1 sq right
    const pFar = snapPercentToGridCenter(80, 50); // far away
    const pEnemyNear = snapPercentToGridCenter(24, 50); // 1 sq left

    const res = getHelpEligibleAllies(
      { id: "h", name: "Helper", kind: "pc", hp_current: 12, token_x: pHelper.x, token_y: pHelper.y },
      [
        { id: "h", name: "Helper", kind: "pc", hp_current: 12, token_x: pHelper.x, token_y: pHelper.y },
        { id: "a1", name: "Near Ally", kind: "pc", hp_current: 10, token_x: pNear.x, token_y: pNear.y },
        { id: "a2", name: "Far Ally", kind: "pc", hp_current: 10, token_x: pFar.x, token_y: pFar.y },
        { id: "m1", name: "Goblin", kind: "monster", hp_current: 7, token_x: pEnemyNear.x, token_y: pEnemyNear.y },
      ],
      false,
    );

    expect(res.allies.map((a) => a.id)).toEqual(["a1"]);
    expect(res.allies[0]?.distanceSq).toBeLessThanOrEqual(1);
  });
});
