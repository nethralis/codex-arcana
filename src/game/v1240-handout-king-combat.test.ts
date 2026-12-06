import { describe, expect, it } from "vitest";
import {
  mergeHandoutPinsAndTokens,
  splitHandoutPinsAndTokens,
} from "./handouts/handout-tokens";
import {
  computeKingStepCells,
  willMoveTriggerOpportunityAttack,
} from "./rules/grid-units";
import {
  detectOpportunityAttackers,
  type OpportunityAttackCandidate,
} from "./combat/official-rules";
import {
  buildEquippedArmorInputs,
  calculateArmorClass,
} from "./character/calculations";
import { DND_GLOSSARY } from "./rules/glossary";

describe("v1.24.0 Handout Party Tokens, King Tap-to-Move, OA, Shield & Glossary", () => {
  it("round-trips public handout pins, DM party tokens, and token scale cleanly", () => {
    const merged = mergeHandoutPinsAndTokens(
      [
        {
          id: "pin-1",
          label: "Menara Utara",
          pinType: "location",
          summary: "Menara pengawas tua di sisi utara.",
          x: 32,
          y: 48,
        },
      ],
      [
        {
          id: "tok-1",
          name: "Lyra",
          x: 55,
          y: 60,
          portraitUrl: "/portraits/elf.png",
        },
      ],
      "large",
    );

    const parsed = splitHandoutPinsAndTokens(merged);
    expect(parsed.pins).toHaveLength(1);
    expect(parsed.pins[0]?.label).toBe("Menara Utara");
    expect(parsed.partyTokens).toHaveLength(1);
    expect(parsed.partyTokens[0]?.name).toBe("Lyra");
    expect(parsed.partyTokens[0]?.x).toBe(55);
    expect(parsed.tokenScale).toBe("large");
  });

  it("computes strictly 8 surrounding King-step cells, excludes enemy-occupied cells, and flags OA squares", () => {
    const originCell = { col: 5, row: 4 };
    const enemyCells = [{ col: 6, row: 4 }]; // Adjacent enemy on the right

    const cells = computeKingStepCells({
      originCell,
      enemyCells,
      isDisengaged: false,
    });

    // 8 surrounding cells minus 1 occupied by enemy = 7
    expect(cells).toHaveLength(7);
    expect(cells.some((c) => c.col === 6 && c.row === 4)).toBe(false);

    // Moving straight left (4, 4) leaves the enemy's 1 sq reach -> triggers OA!
    const leftCell = cells.find((c) => c.col === 4 && c.row === 4);
    expect(leftCell?.triggersOpportunityAttack).toBe(true);

    // Stepping diagonally next to the enemy (5, 3) stays within 1 sq -> no OA
    const stayAdj = cells.find((c) => c.col === 5 && c.row === 3);
    expect(stayAdj?.triggersOpportunityAttack).toBe(false);

    // Disengaged clears all OA flags
    const disengagedCells = computeKingStepCells({
      originCell,
      enemyCells,
      isDisengaged: true,
    });
    expect(disengagedCells.every((c) => !c.triggersOpportunityAttack)).toBe(
      true,
    );

    expect(
      willMoveTriggerOpportunityAttack({
        originCell,
        targetCell: { col: 4, row: 4 },
        enemyCells,
        isDisengaged: false,
      }),
    ).toBe(true);
  });

  it("detects Opportunity Attack triggers both ways (PC leaving monster & monster leaving PC)", () => {
    const combatants: OpportunityAttackCandidate[] = [
      {
        id: "pc-1",
        name: "Arannis",
        kind: "pc",
        hp_current: 24,
        reaction_used: false,
        token_x: 34.4, // col 5
        token_y: 50, // row 4
      },
      {
        id: "mon-1",
        name: "Goblin Scout",
        kind: "monster",
        hp_current: 7,
        reaction_used: false,
        token_x: 40.6, // col 6
        token_y: 50, // row 4
      },
    ];

    // PC moving far left triggers monster OA
    const pcLeaving = detectOpportunityAttackers({
      moverId: "pc-1",
      moverKind: "pc",
      moverConditions: [],
      fromX: 34.4,
      fromY: 50,
      toX: 20,
      toY: 50,
      combatants,
    });
    expect(pcLeaving.map((t) => t.enemyId)).toEqual(["mon-1"]);

    // Monster moving far right triggers PC OA!
    const monsterLeaving = detectOpportunityAttackers({
      moverId: "mon-1",
      moverKind: "monster",
      moverConditions: [],
      fromX: 40.6,
      fromY: 50,
      toX: 70,
      toY: 50,
      combatants,
    });
    expect(monsterLeaving.map((t) => t.enemyId)).toEqual(["pc-1"]);
  });

  it("adds +2 AC for an equipped physical Shield even when stored under generic category", () => {
    const armorInputs = buildEquippedArmorInputs([
      {
        name: "Chain Shirt",
        category: "armor",
        equipped: true,
        armor_class_base: 13,
        dex_cap: 2,
      },
      {
        name: "Wooden Shield",
        category: "gear",
        equipped: true,
        armor_class_base: null,
        dex_cap: null,
      },
    ]);

    const ac = calculateArmorClass(
      { dex: 14, con: 12, wis: 10 },
      armorInputs,
    );
    // Chain Shirt (13 + 2 DEX) + Shield (+2) = 17
    expect(ac).toBe(17);
  });

  it("includes complete glossary entries for movement, opportunity_attack, shield, and polyhedral dice", () => {
    const requiredKeys = [
      "movement",
      "action",
      "bonus_action",
      "reaction",
      "opportunity_attack",
      "shield",
      "ac",
      "d4",
      "d6",
      "d8",
      "d10",
      "d12",
      "d20",
    ];
    for (const key of requiredKeys) {
      expect(DND_GLOSSARY[key], `Missing glossary entry: ${key}`).toBeDefined();
      expect(DND_GLOSSARY[key]!.summary.id.length).toBeGreaterThan(5);
    }
  });
});
