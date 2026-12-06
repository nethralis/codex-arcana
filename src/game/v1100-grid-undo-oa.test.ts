import { describe, expect, it } from "vitest";
import {
  FEET_PER_SQUARE,
  feetToSquares,
  formatRangeFeetTooltip,
  getSpellRangeSquares,
  getWeaponRangeSquares,
  gridCellToPercent,
  squaresToFeet,
} from "@/game/rules/grid-units";
import { DND_GLOSSARY } from "@/game/rules/glossary";
import {
  detectOpportunityAttackers,
  pushFullTurnHistory,
  redoFullTurnHistory,
  undoFullTurnHistory,
  type FullTurnHistoryState,
  type FullTurnUndoSnapshot,
} from "@/game/combat/official-rules";

describe("v1.10.0 — 1 sq = 10 ft Balance, Full Turn Undo & Opportunity Attack", () => {
  it("balances grid scale to 1 sq = 10 ft across speed, Dash, weapons, spells, and glossary", () => {
    expect(FEET_PER_SQUARE).toBe(10);
    expect(feetToSquares(30)).toBe(3); // Normal 30 ft = 3 sq
    expect(feetToSquares(60)).toBe(6); // Dash 60 ft = 6 sq
    expect(feetToSquares(35)).toBe(4); // 35 ft rounds to 4 sq
    expect(feetToSquares(5)).toBe(1); // Minimum 1 sq for > 0 ft
    expect(squaresToFeet(3)).toBe(30);

    // Melee & Touch stay 1 sq
    expect(getWeaponRangeSquares("Longsword", false).normalSq).toBe(1);
    expect(getSpellRangeSquares("Touch").normalSq).toBe(1);

    // Bows & Crossbows are unified to 6 sq; spells follow round(ft / 10)
    expect(getWeaponRangeSquares("Shortbow", true).normalSq).toBe(6);
    expect(getSpellRangeSquares("120 feet").normalSq).toBe(12);
    expect(getSpellRangeSquares("60 ft").normalSq).toBe(6);

    // Glossary & tooltip explain 1 sq = 10 ft
    expect(DND_GLOSSARY.sq.summary.id).toContain("10 ft");
    expect(DND_GLOSSARY.sq.summary.id).toContain("30 ft = 3 sq");
    expect(formatRangeFeetTooltip("120 feet", "id")).toContain("1 sq = 10 ft");
  });

  it("detectOpportunityAttackers: triggers when non-Disengaged PC leaves 1 sq reach of an alive enemy with reaction unused", () => {
    const startPos = gridCellToPercent(4, 4);
    const leavePos = gridCellToPercent(2, 4); // 3 sq away from enemy at (5, 4)
    const stillAdjacentPos = gridCellToPercent(4, 5);
    const enemyPos = gridCellToPercent(5, 4);

    const combatants = [
      {
        id: "pc-1",
        name: "Qeifry",
        kind: "pc" as const,
        hp_current: 24,
        token_x: startPos.x,
        token_y: startPos.y,
      },
      {
        id: "mon-1",
        name: "Goblin Scout",
        kind: "monster" as const,
        hp_current: 10,
        reaction_used: false,
        token_x: enemyPos.x,
        token_y: enemyPos.y,
      },
      {
        id: "mon-used-rx",
        name: "Spent Goblin",
        kind: "monster" as const,
        hp_current: 10,
        reaction_used: true,
        token_x: enemyPos.x,
        token_y: enemyPos.y,
      },
      {
        id: "mon-dead",
        name: "Dead Goblin",
        kind: "monster" as const,
        hp_current: 0,
        reaction_used: false,
        token_x: enemyPos.x,
        token_y: enemyPos.y,
      },
    ];

    // Leaving reach without Disengage triggers mon-1 ONLY (not spent reaction or dead monster)
    const triggered = detectOpportunityAttackers({
      moverId: "pc-1",
      moverKind: "pc",
      moverConditions: [],
      fromX: startPos.x,
      fromY: startPos.y,
      toX: leavePos.x,
      toY: leavePos.y,
      combatants,
    });
    expect(triggered).toEqual([{ enemyId: "mon-1", enemyName: "Goblin Scout" }]);

    // Moving while staying within 1 sq does NOT trigger
    expect(
      detectOpportunityAttackers({
        moverId: "pc-1",
        moverKind: "pc",
        moverConditions: [],
        fromX: startPos.x,
        fromY: startPos.y,
        toX: stillAdjacentPos.x,
        toY: stillAdjacentPos.y,
        combatants,
      }),
    ).toHaveLength(0);

    // Leaving reach WITH Disengage does NOT trigger Opportunity Attack
    expect(
      detectOpportunityAttackers({
        moverId: "pc-1",
        moverKind: "pc",
        moverConditions: ["Disengaged"],
        fromX: startPos.x,
        fromY: startPos.y,
        toX: leavePos.x,
        toY: leavePos.y,
        combatants,
      }),
    ).toHaveLength(0);
  });

  it("Full Turn Undo & Redo restores token position, Dash/action economy, target HP, and spell slots together", () => {
    const beforeSnap: FullTurnUndoSnapshot = {
      label: "Mantra (Qeifry)",
      combatants: [
        {
          combatantId: "pc-1",
          token_x: 20,
          token_y: 50,
          movement_used: 0,
          action_used: false,
          bonus_action_used: false,
          reaction_used: false,
          conditions: [],
          hp_current: 24,
          hp_temp: 0,
          is_concentrating: false,
          death_save_successes: 0,
          death_save_failures: 0,
        },
        {
          combatantId: "mon-1",
          token_x: 60,
          token_y: 50,
          movement_used: 0,
          action_used: false,
          bonus_action_used: false,
          reaction_used: false,
          conditions: [],
          hp_current: 18,
          hp_temp: 0,
          is_concentrating: false,
          death_save_successes: 0,
          death_save_failures: 0,
        },
      ],
      spellSlots: [{ characterId: "char-1", spellSlots: { "1": { max: 2, used: 0 } } }],
    };

    const afterSnap: FullTurnUndoSnapshot = {
      label: "Saat ini",
      combatants: [
        {
          ...beforeSnap.combatants[0]!,
          token_x: 35,
          movement_used: 20,
          action_used: true,
          conditions: ["Dashing"],
        },
        {
          ...beforeSnap.combatants[1]!,
          hp_current: 6,
        },
      ],
      spellSlots: [{ characterId: "char-1", spellSlots: { "1": { max: 2, used: 1 } } }],
    };

    let hist: FullTurnHistoryState = { past: [], future: [] };
    hist = pushFullTurnHistory(hist, beforeSnap);
    expect(hist.past).toHaveLength(1);

    const undone = undoFullTurnHistory(hist, afterSnap);
    expect(undone.restore?.combatants[0]?.action_used).toBe(false);
    expect(undone.restore?.combatants[0]?.conditions).toEqual([]);
    expect(undone.restore?.combatants[1]?.hp_current).toBe(18);
    expect(undone.restore?.spellSlots[0]?.spellSlots["1"]?.used).toBe(0);

    const redone = redoFullTurnHistory(undone.nextHistory, beforeSnap);
    expect(redone.restore?.combatants[1]?.hp_current).toBe(6);
    expect(redone.restore?.spellSlots[0]?.spellSlots["1"]?.used).toBe(1);
  });
});
