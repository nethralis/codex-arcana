import { beforeEach, describe, expect, it } from "vitest";
import { useDiceOverlayStore } from "@/stores/dice-overlay-store";
import {
  clearDismissedNamespace,
  getDismissedIds,
  isIdDismissed,
  markIdsDismissed,
  unmarkIdDismissed,
} from "./dismissed-ids";

describe("v1.31.0.1 — Modal close & anti-reopen guards", () => {
  beforeEach(() => {
    useDiceOverlayStore.getState().resetDismissedRolls();
    clearDismissedNamespace("skill_check_results");
    clearDismissedNamespace("player_skill_check_modal");
  });

  it("records dismissed roll IDs and blocks realtime/polling re-open for the same roll ID", () => {
    const store = useDiceOverlayStore.getState();

    store.triggerRoll({
      id: "skill-check-abc123",
      title: "Perception",
      naturalD20: 1,
      modifier: 2,
      total: 3,
      outcomeLabel: "LEMPARAN SELESAI",
      outcomeTone: "fumble",
    });
    expect(useDiceOverlayStore.getState().activeRoll?.id).toBe(
      "skill-check-abc123",
    );

    // User closes via ×, LEMPARAN SELESAI, Escape, or backdrop tap
    useDiceOverlayStore.getState().dismissRoll();
    expect(useDiceOverlayStore.getState().activeRoll).toBeNull();
    expect(
      useDiceOverlayStore.getState().isRollDismissed("skill-check-abc123"),
    ).toBe(true);

    // Duplicate realtime/polling event tries to re-trigger the exact same roll ID -> blocked!
    useDiceOverlayStore.getState().triggerRoll({
      id: "skill-check-abc123",
      title: "Perception",
      naturalD20: 1,
      modifier: 2,
      total: 3,
      outcomeLabel: "LEMPARAN SELESAI",
      outcomeTone: "fumble",
    });
    expect(useDiceOverlayStore.getState().activeRoll).toBeNull();

    // A brand-new roll ID still opens normally
    useDiceOverlayStore.getState().triggerRoll({
      id: "skill-check-xyz789",
      title: "Stealth",
      naturalD20: 20,
      modifier: 4,
      total: 24,
      outcomeLabel: "BERHASIL!",
      outcomeTone: "crit",
    });
    expect(useDiceOverlayStore.getState().activeRoll?.id).toBe(
      "skill-check-xyz789",
    );
  });

  it("tracks and unmarks dismissed skill check notification IDs cleanly", () => {
    expect(getDismissedIds("skill_check_results")).toEqual([]);
    markIdsDismissed("skill_check_results", ["req-1", "req-2", "req-1"]);
    expect(isIdDismissed("skill_check_results", "req-1")).toBe(true);
    expect(isIdDismissed("skill_check_results", "req-2")).toBe(true);
    expect(getDismissedIds("skill_check_results")).toHaveLength(2);

    unmarkIdDismissed("skill_check_results", "req-1");
    expect(isIdDismissed("skill_check_results", "req-1")).toBe(false);
    expect(isIdDismissed("skill_check_results", "req-2")).toBe(true);
  });
});
