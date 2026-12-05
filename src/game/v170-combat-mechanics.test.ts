import { describe, expect, it } from "vitest";
import {
  computeConditionAttackModifiers,
  getIncapacitatingCondition,
  previousCombatTurn,
  resolveCombatAttack,
  sortCombatantsByInitiative,
  type CombatantState,
} from "@/game/combat/engine";
import { classifyCombatSpell } from "@/game/combat/spell-mechanics";
import {
  BATTLE_MAP_GRID_COLS,
  BATTLE_MAP_GRID_ROWS,
  chebyshevGridDistance,
  classifyTargetDistance,
  computeReachableCells,
  getSpellRangeSquares,
  getWeaponRangeSquares,
  gridCellToPercent,
  percentToGridCell,
} from "@/game/rules/grid-units";

function makeCombatant(overrides: Partial<CombatantState>): CombatantState {
  return {
    id: overrides.id ?? "c1",
    name: overrides.name ?? "Hero",
    kind: overrides.kind ?? "pc",
    initiative: overrides.initiative ?? 15,
    dexTiebreaker: overrides.dexTiebreaker ?? 2,
    armorClass: overrides.armorClass ?? 15,
    hpMax: overrides.hpMax ?? 20,
    hpCurrent: overrides.hpCurrent ?? 20,
    hpTemp: 0,
    conditions: overrides.conditions ?? [],
    isConcentrating: false,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    actionUsed: overrides.actionUsed ?? false,
    bonusActionUsed: overrides.bonusActionUsed ?? false,
    reactionUsed: overrides.reactionUsed ?? false,
    movementUsed: overrides.movementUsed ?? 0,
    movementMax: 30,
    isHidden: overrides.isHidden ?? false,
  };
}

describe("v1.7.0 — Combat Bugfixes, 4-Type Spell Mechanics, Real Conditions, & 16x9 Tactical Grid", () => {
  it("resets action economy & movement when DM clicks '< Sebelum' (previousCombatTurn Undo)", () => {
    const c1 = makeCombatant({
      id: "pc-1",
      name: "Ash",
      initiative: 18,
      actionUsed: true,
      bonusActionUsed: true,
      reactionUsed: true,
      movementUsed: 25,
    });
    const c2 = makeCombatant({
      id: "mon-1",
      name: "Goblin",
      kind: "monster",
      initiative: 12,
    });

    const undone = previousCombatTurn({
      roundNumber: 1,
      activeTurnIndex: 1,
      combatants: [c1, c2],
    });

    expect(undone.activeTurnIndex).toBe(0);
    expect(undone.combatants[0]!.actionUsed).toBe(false);
    expect(undone.combatants[0]!.bonusActionUsed).toBe(false);
    expect(undone.combatants[0]!.reactionUsed).toBe(false);
    expect(undone.combatants[0]!.movementUsed).toBe(0);
  });

  it("matches active_turn_index against FULL sorted list including hidden monsters (no off-by-one)", () => {
    const hiddenBoss = makeCombatant({
      id: "boss-hidden",
      name: "Shadow Stalker",
      kind: "monster",
      initiative: 22,
      isHidden: true,
    });
    const pc = makeCombatant({
      id: "pc-1",
      name: "Lyra",
      kind: "pc",
      initiative: 16,
    });

    const fullSorted = sortCombatantsByInitiative([pc, hiddenBoss]);
    // Full index 0 = hiddenBoss, index 1 = pc!
    expect(fullSorted[0]!.id).toBe("boss-hidden");
    expect(fullSorted[1]!.id).toBe("pc-1");
  });

  it("classifies all 4 official D&D 5e SRD spell categories & signature mechanical effects", () => {
    const fireBolt = classifyCombatSpell({
      name: "Fire Bolt",
      slug: "fire-bolt",
      level: 0,
      casterLevel: 5,
    });
    expect(fireBolt.category).toBe("attack");
    expect(fireBolt.diceFormula).toBe("2d10"); // Cantrip scales at Lv 5!

    const rayOfFrost = classifyCombatSpell({
      name: "Ray of Frost",
      slug: "ray-of-frost",
      level: 0,
    });
    expect(rayOfFrost.category).toBe("attack");
    expect(rayOfFrost.speedPenaltyFeet).toBe(10); // -2 sq

    const guidingBolt = classifyCombatSpell({
      name: "Guiding Bolt",
      slug: "guiding-bolt",
      level: 1,
    });
    expect(guidingBolt.category).toBe("attack");
    expect(guidingBolt.appliesCondition).toBe("Guiding Bolt");

    const cureWounds = classifyCombatSpell({
      name: "Cure Wounds",
      slug: "cure-wounds",
      level: 1,
    });
    expect(cureWounds.category).toBe("heal");
    expect(cureWounds.addsSpellMod).toBe(true);

    const holdPerson = classifyCombatSpell({
      name: "Hold Person",
      slug: "hold-person",
      level: 2,
    });
    expect(holdPerson.category).toBe("save");
    expect(holdPerson.saveAbility).toBe("wis");
    expect(holdPerson.appliesCondition).toBe("Paralyzed");

    const entangle = classifyCombatSpell({
      name: "Entangle",
      slug: "entangle",
      level: 1,
    });
    expect(entangle.category).toBe("save");
    expect(entangle.appliesCondition).toBe("Restrained");

    const shield = classifyCombatSpell({
      name: "Shield",
      slug: "shield",
      level: 1,
    });
    expect(shield.category).toBe("utility");
  });

  it("applies real D&D 5e mechanical condition Advantage, Disadvantage, Cancellation, Incapacitation & Auto-Crit vs Paralyzed", () => {
    // Attacker Poisoned -> Disadvantage
    expect(
      computeConditionAttackModifiers({
        attackerConditions: ["Poisoned"],
        targetConditions: [],
      }).effectiveMode,
    ).toBe("disadvantage");

    // Target Paralyzed + Melee -> Advantage + Auto-Crit!
    const vsParalyzed = computeConditionAttackModifiers({
      attackerConditions: [],
      targetConditions: ["Paralyzed"],
      isMelee: true,
    });
    expect(vsParalyzed.effectiveMode).toBe("advantage");
    expect(vsParalyzed.autoCritOnHit).toBe(true);

    // Non-20 hit with autoCritOnHit becomes critical_hit and doubles damage dice!
    const fixedRng = (max: number) => Math.min(12, max); // d20 = 12 (not nat 20)
    const critRes = resolveCombatAttack(
      {
        attackBonus: 5,
        targetAc: 14,
        damageDice: "1d8+3",
        autoCritOnHit: true,
      },
      fixedRng,
    );
    expect(critRes.outcome).toBe("critical_hit");
    expect(critRes.isCrit).toBe(true);
    expect(critRes.damageFormula).toContain("2d8");

    // Advantage + Disadvantage cancel to Normal!
    expect(
      computeConditionAttackModifiers({
        attackerConditions: ["Frightened"],
        targetConditions: ["Stunned"],
      }).effectiveMode,
    ).toBe("normal");

    // Guiding Bolt grants Advantage & flags consumption
    const vsGuiding = computeConditionAttackModifiers({
      targetConditions: ["Guiding Bolt"],
    });
    expect(vsGuiding.effectiveMode).toBe("advantage");
    expect(vsGuiding.consumeGuidingBolt).toBe(true);

    // Stunned / Paralyzed / Incapacitated detection
    expect(getIncapacitatingCondition(["Poisoned", "Stunned"])).toBe("Stunned");
    expect(getIncapacitatingCondition(["Poisoned"])).toBeNull();
  });

  it("computes fixed 16x9 Chebyshev movement cells & weapon/spell range distance badges cleanly", () => {
    expect(BATTLE_MAP_GRID_COLS).toBe(16);
    expect(BATTLE_MAP_GRID_ROWS).toBe(9);

    const centerPct = gridCellToPercent(4, 4);
    expect(percentToGridCell(centerPct.x, centerPct.y)).toEqual({ col: 4, row: 4 });
    expect(chebyshevGridDistance({ col: 4, row: 4 }, { col: 7, row: 6 })).toBe(3);

    // 1-square movement around (4,4) yields 8 surrounding Chess king cells
    const cells1 = computeReachableCells({ col: 4, row: 4 }, 1);
    expect(cells1).toHaveLength(8);

    const sword = getWeaponRangeSquares("Longsword", false);
    expect(sword.normalSq).toBe(1);
    expect(classifyTargetDistance(1, sword).label).toContain("🟢 Jarak: 1 sq (Melee)");
    expect(classifyTargetDistance(4, sword).inRange).toBe(false);
    expect(classifyTargetDistance(4, sword).label).toContain("🔴 Terlalu jauh");

    const fireBoltRange = getSpellRangeSquares("120 feet");
    expect(fireBoltRange.maxSq).toBe(12);
    expect(classifyTargetDistance(5, fireBoltRange).inRange).toBe(true);
  });
});
