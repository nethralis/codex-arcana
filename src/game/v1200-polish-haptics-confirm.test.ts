import { describe, expect, it } from "vitest";
import {
  classifyFloatingCombatFeedback,
  resolveCombatHapticPattern,
} from "@/game/combat/floating-feedback";
import { parseConfirmMessageLines } from "@/stores/confirm-dialog-store";
import {
  RESUME_RESYNC_COOLDOWN_MS,
  RESUME_RESYNC_DEBOUNCE_MS,
} from "@/lib/realtime/campaign-realtime-bus";

describe("v1.20.0 mobile landscape polish, haptics, confirm modal & auto-resync", () => {
  it("resolves distinct haptic vibration patterns for hit, heal/condition, crit/K.O., and miss", () => {
    const hitSpecs = classifyFloatingCombatFeedback({
      kind: "attack",
      isHit: true,
      isCrit: false,
      damageTotal: 7,
      prevHp: 20,
      targetHpAfter: 13,
    });
    expect(resolveCombatHapticPattern(hitSpecs)).toBe(60);

    const critSpecs = classifyFloatingCombatFeedback({
      kind: "attack",
      isHit: true,
      isCrit: true,
      damageTotal: 18,
      prevHp: 20,
      targetHpAfter: 2,
    });
    expect(resolveCombatHapticPattern(critSpecs)).toEqual([100, 40, 140]);

    const koSpecs = classifyFloatingCombatFeedback({
      kind: "hp_change",
      prevHp: 5,
      nextHp: 0,
    });
    expect(resolveCombatHapticPattern(koSpecs)).toEqual([100, 40, 140]);

    const healSpecs = classifyFloatingCombatFeedback({
      kind: "hp_change",
      prevHp: 5,
      nextHp: 12,
    });
    expect(resolveCombatHapticPattern(healSpecs)).toBe(35);

    const condSpecs = classifyFloatingCombatFeedback({
      kind: "condition",
      condition: "Poisoned",
    });
    expect(resolveCombatHapticPattern(condSpecs)).toBe(35);

    const missSpecs = classifyFloatingCombatFeedback({
      kind: "attack",
      isHit: false,
      isCrit: false,
      damageTotal: 0,
    });
    expect(resolveCombatHapticPattern(missSpecs)).toBeNull();
  });

  it("parses multi-line confirmation messages into structured intro + bullet points", () => {
    const parsed = parseConfirmMessageLines(
      "Reset encounter?\n\n• Kembali ke Fase Formasi\n• HP monster penuh\n- Kondisi dibersihkan",
    );
    expect(parsed.intro).toBe("Reset encounter?");
    expect(parsed.bullets).toEqual([
      "Kembali ke Fase Formasi",
      "HP monster penuh",
      "Kondisi dibersihkan",
    ]);
  });

  it("uses safe non-spamming debounce & cooldown intervals for visibility/focus auto-resync", () => {
    expect(RESUME_RESYNC_DEBOUNCE_MS).toBeGreaterThanOrEqual(200);
    expect(RESUME_RESYNC_COOLDOWN_MS).toBeGreaterThanOrEqual(2000);
  });
});
