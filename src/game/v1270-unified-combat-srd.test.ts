import { describe, expect, it } from "vitest";
import {
  computeKingStepCells,
  evaluateDmRequestRangeBadge,
  evaluateTargetOptionRange,
  getSpellRangeSquares,
} from "./rules/grid-units";
import { calculateWeaponAttack } from "./character/calculations";
import { resolveCombatAttack } from "./combat/engine";
import {
  getClassProgressionTimeline,
  getRangerFavoredEnemyFreeCasts,
} from "./character/class-progression";
import {
  readFavoredEnemyUsed,
  stripCombatantSystemNotes,
  writeFavoredEnemyUsed,
} from "./combat/spell-duration";
import {
  buildMonsterActionFromSrdWeapon,
  resolveMonsterSrdWeapons,
  SRD_ARMOR_CATALOG,
  SRD_WEAPONS_CATALOG,
} from "./items/srd-equipment-catalog";
import { getGlossaryEntry } from "./rules/glossary";

describe("v1.27.0: Unified Combat, Strict Occupancy, Lv 1 Damage Audit, Ranger Favored Enemy & SRD Catalog", () => {
  it("blocks BOTH enemy AND ally occupied squares in King-style 8-cell Tap-to-Move (zero stacking)", () => {
    const cells = computeKingStepCells({
      originCell: { col: 5, row: 4 },
      enemyCells: [{ col: 6, row: 4 }],
      occupiedCells: [
        { col: 6, row: 4 }, // enemy
        { col: 4, row: 4 }, // ally!
      ],
      isDisengaged: false,
    });
    expect(cells).toHaveLength(6); // 8 surrounding - 1 enemy - 1 ally = 6
    expect(cells.some((c) => c.col === 6 && c.row === 4)).toBe(false);
    expect(cells.some((c) => c.col === 4 && c.row === 4)).toBe(false);
  });

  it("audits Level 1 weapon damage: never double-counts ability modifiers and doubles ONLY dice on Nat 20 Crit", () => {
    // Even if an item stored "1d8+3" instead of "1d8", calculateWeaponAttack strips trailing +3 before applying DEX/STR mod!
    const computed = calculateWeaponAttack(
      {
        name: "Longbow",
        damageDice: "1d8+3",
        damageType: "piercing",
        ranged: true,
        proficient: true,
      },
      { str: 10, dex: 16 }, // +3 DEX
      1, // PB +2
    );
    expect(computed.toHitModifier).toBe(5);
    expect(computed.damageNotation).toBe("1d8+3"); // NOT 1d8+3+3!

    // Nat 20 Critical Hit doubles dice (2d8+3), NOT the flat +3 modifier!
    const critFixed = resolveCombatAttack(
      {
        attackBonus: computed.toHitModifier,
        targetAc: 15,
        damageDice: computed.damageNotation,
      },
      (sides) => sides, // rolls max face: d20=20, 2×d8 = 8+8 = 16, +3 = 19
    );
    expect(critFixed.isCrit).toBe(true);
    expect(critFixed.damageFormula).toBe("2d8+3");
    expect(critFixed.damageTotal).toBe(19);
  });

  it("tracks Ranger Favored Enemy free Hunter's Mark casts & full Class Progression with Glossary entries", () => {
    expect(getRangerFavoredEnemyFreeCasts("ranger", 1)).toBe(2);
    expect(getRangerFavoredEnemyFreeCasts("ranger", 5)).toBe(3);
    expect(getRangerFavoredEnemyFreeCasts("fighter", 5)).toBe(0);

    const savedNotes = writeFavoredEnemyUsed("Pengintai Hutan", 1);
    expect(readFavoredEnemyUsed(savedNotes)).toBe(1);
    expect(stripCombatantSystemNotes(savedNotes)).toBe("Pengintai Hutan");

    const rangerTimeline = getClassProgressionTimeline("ranger");
    expect(rangerTimeline.some((f) => f.name === "Favored Enemy")).toBe(true);
    expect(rangerTimeline.some((f) => f.name === "Extra Attack")).toBe(true);
    for (const feat of rangerTimeline) {
      expect(
        getGlossaryEntry(feat.glossaryKey),
        `Missing glossary entry for ${feat.glossaryKey}`,
      ).not.toBeNull();
    }
  });

  it("resolves SRD weapons for monsters (e.g. Archer -> Longbow 6 sq + Shortsword 1 sq) and provides full Weapons & Armor Handbook", () => {
    expect(SRD_WEAPONS_CATALOG.length).toBeGreaterThanOrEqual(30);
    expect(SRD_ARMOR_CATALOG.length).toBeGreaterThanOrEqual(12);

    const archerWeapons = resolveMonsterSrdWeapons({
      monsterName: "Archer",
      monsterSlug: "archer",
      strMod: 0,
      dexMod: 3,
      challengeRating: 3,
    });
    const longbow = archerWeapons.find((w) => w.name === "Longbow");
    const shortsword = archerWeapons.find((w) => w.name === "Shortsword");
    expect(longbow).toBeDefined();
    expect(longbow?.rangeSq).toBe(6);
    expect(shortsword).toBeDefined();
    expect(shortsword?.rangeSq).toBe(1);

    const built = buildMonsterActionFromSrdWeapon(
      SRD_WEAPONS_CATALOG.find((w) => w.id === "longbow")!,
      5,
      3,
    );
    expect(built.name).toBe("Longbow");
    expect(built.description).toContain("6 sq");
    expect(built.description).toContain("1d8+3");
  });

  it("v1.27.0.1: formats out-of-range badges concisely as 'Kurang X sq' and computes true spell range (Eldritch Blast 120 ft = 12 sq)", () => {
    const eldritchRange = getSpellRangeSquares("120 feet");
    expect(eldritchRange.normalSq).toBe(12);
    expect(eldritchRange.maxSq).toBe(12);

    const spellSpec = {
      normalSq: eldritchRange.normalSq,
      maxSq: eldritchRange.maxSq,
      isThrown: false,
    };

    const inRange = evaluateDmRequestRangeBadge(7, spellSpec);
    expect(inRange.status).toBe("in_range");

    const outRangeSpell = evaluateDmRequestRangeBadge(15, spellSpec);
    expect(outRangeSpell.status).toBe("out_of_range");
    expect(outRangeSpell.label).toBe("🔴 Kurang 3 sq");

    // 6 sq apart on 16×9 grid (col 1 -> col 7) with 1 sq melee weapon -> Kurang 5 sq
    const meleeOut = evaluateTargetOptionRange({
      attackerX: ((1 + 0.5) / 16) * 100,
      attackerY: ((4 + 0.5) / 9) * 100,
      targetX: ((7 + 0.5) / 16) * 100,
      targetY: ((4 + 0.5) / 9) * 100,
      isDm: false,
      spec: { normalSq: 1, maxSq: 1, isThrown: false },
    });
    expect(meleeOut.disabled).toBe(true);
    expect(meleeOut.suffixLabel).toBe(" · Kurang 5 sq");
  });
});
