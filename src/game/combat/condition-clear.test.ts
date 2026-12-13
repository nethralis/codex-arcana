import { describe, expect, it } from "vitest";
import {
  normalizeConditionList,
  pruneActiveSpellEffectsForConditions,
  readActiveSpellEffects,
  readFavoredEnemyUsed,
  stripCombatantSystemNotes,
  upsertActiveSpellEffect,
  writeFavoredEnemyUsed,
} from "./spell-duration";

describe("v1.30.0.1 — DM Condition Removal & FX Pruning", () => {
  it("deduplicates conditions case-insensitively while preserving display casing", () => {
    expect(
      normalizeConditionList(["Frightened", " frightened ", "Poisoned", "", "POISONED"]),
    ).toEqual(["Frightened", "Poisoned"]);
  });

  it("prunes removed [FX:...] entries while keeping remaining FX, [FE:N], and DM notes intact", () => {
    let notes: string | null = "Catatan DM penting";
    notes = writeFavoredEnemyUsed(notes, 1);
    notes = upsertActiveSpellEffect(notes, {
      condition: "Frightened",
      spellName: "Cause Fear",
      casterId: "m1",
      casterName: "Necromancer",
      durationKind: "rounds",
      remainingRounds: 8,
      totalRounds: 10,
      concentration: true,
    });
    notes = upsertActiveSpellEffect(notes, {
      condition: "Poisoned",
      spellName: "Ray of Sickness",
      casterId: "m1",
      casterName: "Necromancer",
      durationKind: "rounds",
      remainingRounds: 2,
      totalRounds: 2,
      concentration: false,
    });

    // DM turns off Frightened (keeping Poisoned)
    const afterSingle = pruneActiveSpellEffectsForConditions(notes, ["Poisoned"]);
    expect(afterSingle.removedCount).toBe(1);
    expect(readActiveSpellEffects(afterSingle.notes).map((e) => e.condition)).toEqual([
      "Poisoned",
    ]);
    expect(stripCombatantSystemNotes(afterSingle.notes)).toBe("Catatan DM penting");
    expect(readFavoredEnemyUsed(afterSingle.notes)).toBe(1);

    // DM clicks "Bersihkan Semua Status" -> []
    const afterClearAll = pruneActiveSpellEffectsForConditions(afterSingle.notes, []);
    expect(afterClearAll.removedCount).toBe(1);
    expect(readActiveSpellEffects(afterClearAll.notes)).toEqual([]);
    expect(stripCombatantSystemNotes(afterClearAll.notes)).toBe("Catatan DM penting");
    expect(readFavoredEnemyUsed(afterClearAll.notes)).toBe(1);
  });
});
