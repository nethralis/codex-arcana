import { describe, expect, it } from "vitest";
import {
  pushTokenMoveHistory,
  redoTokenMoveHistory,
  undoTokenMoveHistory,
  type TokenMoveHistoryState,
} from "@/game/combat/official-rules";
import { DM_FOCUS_NAV_GROUPS } from "@/config/navigation";

describe("v1.8.0 — Per-Turn Token Undo/Redo History & DM Focus Sidebar", () => {
  it("pushes, undoes, and redoes per-turn token moves with accurate movementUsed restoration", () => {
    let history: TokenMoveHistoryState = { past: [], future: [] };

    // Move 1: from (10, 20, 0 ft) -> (25, 20, 10 ft)
    history = pushTokenMoveHistory(history, {
      combatantId: "pc-1",
      x: 10,
      y: 20,
      movementUsed: 0,
    });
    // Move 2: from (25, 20, 10 ft) -> (40, 20, 20 ft)
    history = pushTokenMoveHistory(history, {
      combatantId: "pc-1",
      x: 25,
      y: 20,
      movementUsed: 10,
    });

    expect(history.past).toHaveLength(2);
    expect(history.future).toHaveLength(0);

    // Undo Move 2 -> restores (25, 20, 10 ft)
    const u1 = undoTokenMoveHistory(history, {
      combatantId: "pc-1",
      x: 40,
      y: 20,
      movementUsed: 20,
    });
    expect(u1.restore).toEqual({
      combatantId: "pc-1",
      x: 25,
      y: 20,
      movementUsed: 10,
    });
    expect(u1.nextHistory.past).toHaveLength(1);
    expect(u1.nextHistory.future).toHaveLength(1);

    // Undo Move 1 -> restores (10, 20, 0 ft)
    const u2 = undoTokenMoveHistory(u1.nextHistory, u1.restore!);
    expect(u2.restore).toEqual({
      combatantId: "pc-1",
      x: 10,
      y: 20,
      movementUsed: 0,
    });
    expect(u2.nextHistory.past).toHaveLength(0);
    expect(u2.nextHistory.future).toHaveLength(2);

    // Redo Move 1 -> restores (25, 20, 10 ft)
    const r1 = redoTokenMoveHistory(u2.nextHistory, u2.restore!);
    expect(r1.restore).toEqual({
      combatantId: "pc-1",
      x: 25,
      y: 20,
      movementUsed: 10,
    });
    expect(r1.nextHistory.past).toHaveLength(1);
    expect(r1.nextHistory.future).toHaveLength(1);
  });

  it("arranges DM Focus Sidebar with Party in core play and Characters/Spells/Monsters in collapsible Referensi & Alat", () => {
    const playGroup = DM_FOCUS_NAV_GROUPS.find((g) => g.id === "play");
    const toolsGroup = DM_FOCUS_NAV_GROUPS.find((g) => g.id === "tools");

    expect(playGroup?.items.map((i) => i.key)).toContain("party");
    expect(playGroup?.items.map((i) => i.key)).not.toContain("characters");

    expect(toolsGroup?.collapsible).toBe(true);
    const toolKeys = toolsGroup?.items.map((i) => i.key) ?? [];
    expect(toolKeys).toContain("characters");
    expect(toolKeys).toContain("spells");
    expect(toolKeys).toContain("monsters");
  });
});
