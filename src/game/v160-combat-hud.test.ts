import { describe, expect, it } from "vitest";
import {
  convertFeetTextToSquares,
  formatRangeFeetTooltip,
} from "@/game/rules/grid-units";
import { getGlossaryEntry } from "@/game/rules/glossary";
import {
  canPlayerCastSpellInCombat,
  canPlayerMoveToken,
  clampPinchZoom,
  COMBAT_BASIC_ACTIONS,
  resolveDeathSaveRoll,
} from "@/game/combat/official-rules";
import { resolveItemGuide } from "@/game/items/item-guide";

describe("v1.6.0 — Full sq Grid Units, 3 Combat Phases, Official Rules & Pinch-to-Zoom", () => {
  it("converts spell and weapon ft ranges to sq (1 sq = 10 ft) and keeps ft in tooltip", () => {
    expect(convertFeetTextToSquares("120 feet", "id")).toBe("12 sq");
    expect(convertFeetTextToSquares("60 ft", "id")).toBe("6 sq");
    expect(convertFeetTextToSquares("30 feet", "en")).toBe("3 sq");
    expect(convertFeetTextToSquares("Touch", "id")).toBe("Sentuh (1 sq)");
    expect(convertFeetTextToSquares("Touch", "en")).toBe("Touch (1 sq)");
    expect(convertFeetTextToSquares("80/320 ft", "id")).toBe("8/32 sq");
    expect(convertFeetTextToSquares("Self (15-ft cube)", "id")).toContain("2 sq");

    const tipId = formatRangeFeetTooltip("120 feet", "id");
    expect(tipId).toContain("12 sq");
    expect(tipId).toContain("120 feet");

    const daggerGuide = resolveItemGuide({ name: "Dagger", category: "weapon" }, "id");
    expect(daggerGuide.rule).toContain("2/6 sq");
  });

  it("provides glossary definitions for all 4 official basic combat actions", () => {
    expect(COMBAT_BASIC_ACTIONS.map((a) => a.type)).toEqual([
      "dash",
      "dodge",
      "disengage",
      "help",
    ]);
    for (const act of COMBAT_BASIC_ACTIONS) {
      const entry = getGlossaryEntry(act.glossaryKey);
      expect(entry).not.toBeNull();
      expect(entry?.summary.id.length).toBeGreaterThan(10);
      expect(entry?.summary.en.length).toBeGreaterThan(10);
    }
  });

  it("enforces official D&D 5e out-of-turn token movement lock during active combat", () => {
    // DM can always move any token
    expect(
      canPlayerMoveToken({
        isDm: true,
        isOwnedToken: false,
        encounterStatus: "active",
        isActiveTurn: false,
      }).allowed,
    ).toBe(true);

    // Player is locked during Phase 1 (prep / Fase Formasi — DM-only arrangement)
    expect(
      canPlayerMoveToken({
        isDm: false,
        isOwnedToken: true,
        encounterStatus: "prep",
        isActiveTurn: false,
      }).allowed,
    ).toBe(false);

    // Player CANNOT move own token outside their turn during active combat
    const outOfTurn = canPlayerMoveToken({
      isDm: false,
      isOwnedToken: true,
      encounterStatus: "active",
      isActiveTurn: false,
    });
    expect(outOfTurn.allowed).toBe(false);
    expect(outOfTurn.reason).toContain("Tunggu giliranmu");

    // Player CAN move own token on their active turn
    expect(
      canPlayerMoveToken({
        isDm: false,
        isOwnedToken: true,
        encounterStatus: "active",
        isActiveTurn: true,
      }).allowed,
    ).toBe(true);
  });

  it("locks non-Reaction spells out of turn during active combat but allows Reaction spells", () => {
    expect(
      canPlayerCastSpellInCombat({
        hasActiveCombat: true,
        isMyActiveCombatTurn: false,
        castingTime: "1 Action",
      }),
    ).toEqual({ allowed: false, isReaction: false });

    expect(
      canPlayerCastSpellInCombat({
        hasActiveCombat: true,
        isMyActiveCombatTurn: false,
        castingTime: "1 Reaction",
      }),
    ).toEqual({ allowed: true, isReaction: true });

    expect(
      canPlayerCastSpellInCombat({
        hasActiveCombat: true,
        isMyActiveCombatTurn: true,
        castingTime: "1 Action",
      }),
    ).toEqual({ allowed: true, isReaction: false });
  });

  it("resolves official D&D 5e Death Saving Throws accurately (Nat 20, Nat 1, 10-19, 2-9)", () => {
    // Nat 20 revives with 1 HP and resets saves
    expect(resolveDeathSaveRoll(20, 1, 2)).toEqual({
      naturalD20: 20,
      outcome: "nat20_revive",
      successes: 0,
      failures: 0,
      hpRestoredTo: 1,
      stabilized: false,
      dead: false,
    });

    // Nat 1 adds 2 failures
    expect(resolveDeathSaveRoll(1, 1, 0)).toMatchObject({
      outcome: "nat1_double_failure",
      failures: 2,
      dead: false,
    });
    expect(resolveDeathSaveRoll(1, 0, 1)).toMatchObject({
      outcome: "dead",
      failures: 3,
      dead: true,
    });

    // 10+ succeeds; 3rd success stabilizes
    expect(resolveDeathSaveRoll(10, 2, 1)).toMatchObject({
      outcome: "stabilized",
      successes: 3,
      stabilized: true,
    });

    // 2-9 fails; 3rd failure kills
    expect(resolveDeathSaveRoll(9, 1, 2)).toMatchObject({
      outcome: "dead",
      failures: 3,
      dead: true,
    });
  });

  it("clamps client-side pinch-to-zoom strictly between 100% (1.0) and 300% (3.0)", () => {
    expect(clampPinchZoom(0.4)).toBe(1.0);
    expect(clampPinchZoom(1.756)).toBe(1.76);
    expect(clampPinchZoom(4.2)).toBe(3.0);
    expect(clampPinchZoom(Number.NaN)).toBe(1.0);
  });
});
