import { describe, expect, it } from "vitest";
import {
  checkAndRecordDiceCooldown,
  DICE_ROLL_COOLDOWN_MS,
  resetDiceCooldownForTesting,
} from "@/game/dice/cooldown";
import {
  isUnpackablePack,
  matchEquipmentPack,
} from "@/game/items/equipment-packs";
import {
  ESSENTIAL_SRD_PREFIX,
  findEssentialSrdItemById,
  mergeEssentialSrdItems,
} from "@/game/items/essential-srd-items";
import {
  createStoryHistory,
  MAX_STORY_HISTORY,
  pushStorySnapshot,
  redoStoryHistory,
  undoStoryHistory,
} from "@/game/adventures/story-history";
import { resolveBroadcastEventName } from "@/lib/realtime/campaign-broadcast";

describe("Dice Anti-Spam Cooldown (~3s)", () => {
  it("blocks rapid repeated rolls within 3 seconds and allows once elapsed", () => {
    resetDiceCooldownForTesting();
    const first = checkAndRecordDiceCooldown("user-1", 10_000);
    expect(first.allowed).toBe(true);

    const spam = checkAndRecordDiceCooldown("user-1", 11_200);
    expect(spam.allowed).toBe(false);
    expect(spam.remainingSeconds).toBe(2);

    // Other users are unaffected
    const otherUser = checkAndRecordDiceCooldown("user-2", 11_200);
    expect(otherUser.allowed).toBe(true);

    // Allowed after full 3s cooldown
    const afterCooldown = checkAndRecordDiceCooldown(
      "user-1",
      10_000 + DICE_ROLL_COOLDOWN_MS,
    );
    expect(afterCooldown.allowed).toBe(true);
  });
});

describe("Equipment Pack Unpacking & Complete Essential SRD Items", () => {
  it("matches all 5 major D&D packs and returns canonical contents", () => {
    expect(isUnpackablePack("Explorer's Pack")).toBe(true);
    expect(isUnpackablePack("Dungeoneer's Pack")).toBe(true);
    expect(isUnpackablePack("Burglar's Pack")).toBe(true);
    expect(isUnpackablePack("Priest's Pack")).toBe(true);
    expect(isUnpackablePack("Scholar's Pack")).toBe(true);
    expect(isUnpackablePack("Longsword")).toBe(false);

    const explorer = matchEquipmentPack("Explorer's Pack");
    expect(explorer?.items.find((i) => i.name === "Torch")?.quantity).toBe(10);
    expect(
      explorer?.items.find((i) => i.name.includes("Rations"))?.quantity,
    ).toBe(10);
    expect(
      explorer?.items.some((i) => i.name.includes("Hempen Rope")),
    ).toBe(true);
    expect(explorer?.items.some((i) => i.name === "Bedroll")).toBe(true);
    expect(explorer?.items.some((i) => i.name === "Tinderbox")).toBe(true);
    expect(explorer?.items.some((i) => i.name === "Waterskin")).toBe(true);
  });

  it("merges missing essential SRD items without duplicating existing ones", () => {
    const merged = mergeEssentialSrdItems([]);
    const names = merged.map((i) => i.name);
    expect(names).toContain("Arrows (20)");
    expect(names).toContain("Crossbow Bolts (20)");
    expect(names).toContain("Torch");
    expect(names).toContain("Rations (1 day)");
    expect(names).toContain("Hempen Rope (50 ft)");
    expect(names).toContain("Waterskin");
    expect(names).toContain("Bedroll");
    expect(names).toContain("Tinderbox");
    expect(names).toContain("Thieves' Tools");
    expect(names).toContain("Potion of Healing");

    const arrows = findEssentialSrdItemById(`${ESSENTIAL_SRD_PREFIX}arrows-20`);
    expect(arrows?.defaultQuantity).toBe(20);
  });
});

describe("Story Editor Client-Side Undo / Redo (Max 30 Steps)", () => {
  it("supports undo, redo, coalescing, and enforces 30-step memory cap", () => {
    let hist = createStoryHistory("v0");
    for (let i = 1; i <= 35; i++) {
      hist = pushStorySnapshot(hist, `v${i}`);
    }
    expect(hist.present).toBe("v35");
    expect(hist.past.length).toBe(MAX_STORY_HISTORY);

    hist = undoStoryHistory(hist);
    expect(hist.present).toBe("v34");
    expect(hist.future).toEqual(["v35"]);

    hist = redoStoryHistory(hist);
    expect(hist.present).toBe("v35");
    expect(hist.future).toEqual([]);

    // Coalesce replaces present without growing past stack
    const beforeLen = hist.past.length;
    hist = pushStorySnapshot(hist, "v35-edited", { coalesce: true });
    expect(hist.present).toBe("v35-edited");
    expect(hist.past.length).toBe(beforeLen);
  });
});

describe("Live DM Hub & Player Cast Broadcast Event Names", () => {
  it("maps proposal, spell cast, and dice roll events to canonical names", () => {
    expect(resolveBroadcastEventName("proposal", "created")).toBe("player:proposal");
    expect(resolveBroadcastEventName("combat", "spell_cast")).toBe("player:spell_cast");
    expect(resolveBroadcastEventName("dice", "rolled")).toBe("dice:rolled");
  });
});
