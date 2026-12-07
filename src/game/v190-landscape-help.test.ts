import { describe, expect, it } from "vitest";
import {
  HELPED_CONDITION_LABEL,
  getHelpEligibleAllies,
  type HelpCandidateCombatant,
} from "@/game/combat/official-rules";
import { computeConditionAttackModifiers } from "@/game/combat/engine";
import {
  LANDSCAPE_COMPACT_DIALOG_CLASSES,
  LANDSCAPE_COMPACT_MENU_CLASSES,
  LANDSCAPE_COMPACT_POPOVER_CLASSES,
  LANDSCAPE_COMPACT_TOAST_CLASSES,
} from "@/components/ui/portal-container-context";
import { gridCellToPercent } from "@/game/rules/grid-units";

function makeCombatant(
  id: string,
  name: string,
  kind: "pc" | "npc" | "monster",
  col: number,
  row: number,
  hp = 20,
): HelpCandidateCombatant {
  const pos = gridCellToPercent(col, row);
  return {
    id,
    name,
    kind,
    hp_current: hp,
    token_x: pos.x,
    token_y: pos.y,
  };
}

describe("v1.9.0 — Official D&D 5e Help Action & Global Landscape Compact Rules", () => {
  it("getHelpEligibleAllies: allows adjacent ally within 1 sq in strict mode", () => {
    const helper = makeCombatant("h1", "Qeifry", "pc", 4, 4);
    const nearAlly = makeCombatant("a1", "Inryuu", "pc", 5, 4);
    const farAlly = makeCombatant("a2", "Liora", "pc", 10, 4);
    const farEnemy = makeCombatant("m1", "Goblin", "monster", 12, 4);

    const res = getHelpEligibleAllies(helper, [helper, nearAlly, farAlly, farEnemy], false);
    expect(res.hasAdjacentEnemy).toBe(false);
    expect(res.allies.map((a) => a.id)).toEqual(["a1"]);
    expect(res.allies[0]?.distanceSq).toBe(1);
    expect(res.allies[0]?.isAdjacentToHelper).toBe(true);
  });

  it("getHelpEligibleAllies: enforces strict 1 sq ally range even when an enemy is adjacent", () => {
    const helper = makeCombatant("h1", "Qeifry", "pc", 4, 4);
    const farAlly = makeCombatant("a2", "Liora", "pc", 11, 4);
    const deadAlly = makeCombatant("a3", "Downed", "pc", 5, 4, 0);
    const adjEnemy = makeCombatant("m1", "Goblin", "monster", 5, 5);

    const res = getHelpEligibleAllies(helper, [helper, farAlly, deadAlly, adjEnemy], false);
    expect(res.hasAdjacentEnemy).toBe(true);
    expect(res.allies).toEqual([]);
  });

  it("getHelpEligibleAllies: returns empty in strict mode when nobody is within 1 sq, and all alive allies in free mode", () => {
    const helper = makeCombatant("h1", "Qeifry", "pc", 1, 1);
    const farAlly = makeCombatant("a1", "Inryuu", "pc", 8, 5);
    const deadAlly = makeCombatant("a2", "Fallen", "pc", 2, 1, 0);
    const farEnemy = makeCombatant("m1", "Orc", "monster", 12, 7);

    const strictRes = getHelpEligibleAllies(helper, [helper, farAlly, deadAlly, farEnemy], false);
    expect(strictRes.allies).toHaveLength(0);

    const freeRes = getHelpEligibleAllies(helper, [helper, farAlly, deadAlly, farEnemy], true);
    expect(freeRes.allies.map((a) => a.id)).toEqual(["a1"]);
  });

  it("computeConditionAttackModifiers: Dibantu (Advantage) grants Advantage and marks consumeHelped", () => {
    const res = computeConditionAttackModifiers({
      attackerConditions: [HELPED_CONDITION_LABEL],
      targetConditions: [],
      isMelee: true,
      baseMode: "normal",
    });
    expect(res.effectiveMode).toBe("advantage");
    expect(res.consumeHelped).toBe(true);

    // Cancels cleanly with Disadvantage (e.g., Poisoned attacker)
    const cancelled = computeConditionAttackModifiers({
      attackerConditions: [HELPED_CONDITION_LABEL, "Poisoned"],
      targetConditions: [],
      isMelee: true,
      baseMode: "normal",
    });
    expect(cancelled.effectiveMode).toBe("normal");
    expect(cancelled.consumeHelped).toBe(true);
  });

  it("Global Landscape compact overlay classes enforce compact sizing, 88% max height, and smooth touch scroll", () => {
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("!p-3");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("!gap-2");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("text-xs");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("!max-h-[88%]");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("overflow-y-auto");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("overscroll-contain");
    expect(LANDSCAPE_COMPACT_DIALOG_CLASSES).toContain("touch-pan-y");

    expect(LANDSCAPE_COMPACT_POPOVER_CLASSES).toContain("overflow-y-auto");
    expect(LANDSCAPE_COMPACT_POPOVER_CLASSES).toContain("text-xs");
    expect(LANDSCAPE_COMPACT_MENU_CLASSES).toContain("overflow-y-auto");
    expect(LANDSCAPE_COMPACT_TOAST_CLASSES).toContain("!rounded-full");
    expect(LANDSCAPE_COMPACT_TOAST_CLASSES).toContain("pointer-events-none");
  });
});
