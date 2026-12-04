import { describe, expect, it } from "vitest";
import {
  defaultPinVisibleToPlayers,
  resolvePinVisibleToPlayers,
  sanitizePublicPinSummary,
} from "./pin-visibility";

describe("Story & Map Pin Visibility Rules", () => {
  it("defaults NPC, Location/Map, and Combat pins to Public (visible to players)", () => {
    expect(defaultPinVisibleToPlayers("npc")).toBe(true);
    expect(defaultPinVisibleToPlayers("location")).toBe(true);
    expect(defaultPinVisibleToPlayers("combat")).toBe(true);
  });

  it("defaults Trap, Loot, and secret pins to DM-only (hidden from players)", () => {
    expect(defaultPinVisibleToPlayers("trap")).toBe(false);
    expect(defaultPinVisibleToPlayers("loot")).toBe(false);
    expect(defaultPinVisibleToPlayers("secret")).toBe(false);
  });

  it("respects explicit DM visibility overrides over type defaults", () => {
    expect(
      resolvePinVisibleToPlayers({ pinType: "trap", visibleToPlayers: true }),
    ).toBe(true);
    expect(
      resolvePinVisibleToPlayers({ pinType: "npc", visibleToPlayers: false }),
    ).toBe(false);
    expect(
      resolvePinVisibleToPlayers({ pinType: "location", isDmOnly: true }),
    ).toBe(false);
    expect(
      resolvePinVisibleToPlayers({ pinType: "loot", isDmOnly: false }),
    ).toBe(true);
  });

  it("sanitizes mechanical DC and trigger syntax from player-facing pin descriptions", () => {
    expect(
      sanitizePublicPinSummary("Patung kuno [[tr_1|berlumut]] dengan DC 15 untuk dibuka."),
    ).toBe("Patung kuno dengan untuk dibuka.");
  });
});
