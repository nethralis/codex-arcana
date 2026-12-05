import { describe, expect, it } from "vitest";
import {
  feetToSquares,
  formatSquaresLabel,
  snapPercentToGridCenter,
  squaresToFeet,
} from "@/game/rules/grid-units";
import { DND_GLOSSARY, isGlossaryKey } from "@/game/rules/glossary";
import {
  canPlayerClaimVictoryLoot,
  checkCarryCapacityForLoot,
  computeCombatMvp,
  createEmptyPlayerCombatStats,
} from "@/game/combat/boss-victory";
import {
  buildSuggestedBossLoot,
  OFFICIAL_RARE_LOOT_CATALOG,
  resolveItemIconUrl,
} from "@/game/items/rare-loot-catalog";
import {
  MONSTER_SPRITE_BY_SLUG,
  MONSTER_SPRITE_GALLERY,
  resolveCombatantVisual,
} from "@/components/monsters/monster-sprites";
import { COMPANION_PRESETS } from "@/game/adventures/companion-presets";

describe("v1.5.0 Tactical Grid, Boss Victory & Asset Expansion", () => {
  describe("Grid Units (1 sq = 10 ft) & Mandatory Snap-to-Grid", () => {
    it("converts D&D feet to Battle Map squares and back cleanly", () => {
      expect(feetToSquares(30)).toBe(3);
      expect(feetToSquares(35)).toBe(4);
      expect(feetToSquares(0)).toBe(0);
      expect(squaresToFeet(3)).toBe(30);
      expect(formatSquaresLabel(30)).toBe("3 sq");
      expect(formatSquaresLabel(35)).toBe("4 sq");
      expect(isGlossaryKey("sq")).toBe(true);
      expect(DND_GLOSSARY.sq.summary.id).toContain("10 ft");
    });

    it("snaps free coordinates squarely to the nearest 16×9 grid cell center", () => {
      const topLeft = snapPercentToGridCenter(1.2, 2.5);
      expect(topLeft.col).toBe(0);
      expect(topLeft.row).toBe(0);
      expect(topLeft.x).toBe(3.13);
      expect(topLeft.y).toBe(5.56);

      const mid = snapPercentToGridCenter(52, 49);
      expect(mid.col).toBe(8);
      expect(mid.row).toBe(4);
      expect(mid.x).toBe(53.13);
      expect(mid.y).toBe(50);

      // Clamps out-of-bounds coordinates safely inside grid
      const clamped = snapPercentToGridCenter(120, -10);
      expect(clamped.col).toBe(15);
      expect(clamped.row).toBe(0);
    });
  });

  describe("Boss Victory MVP, Fair Loot Claim & Carry Capacity (STR × 15 lb)", () => {
    it("selects the MVP accurately from player combat statistics", () => {
      const p1 = {
        ...createEmptyPlayerCombatStats({
          characterId: "c1",
          userId: "u1",
          characterName: "Kaelen",
        }),
        damageDealt: 48,
        hits: 4,
        criticalHits: 1,
      };
      const p2 = {
        ...createEmptyPlayerCombatStats({
          characterId: "c2",
          userId: "u2",
          characterName: "Lyra",
        }),
        damageDealt: 18,
        hits: 2,
        totalHeal: 24,
        utilitySuccesses: 2,
      };
      expect(computeCombatMvp([p2, p1])?.characterId).toBe("c1");
    });

    it("enforces 1 MVP-exclusive Rare item while allowing all players to claim shared loot", () => {
      const mvpItem = { lootId: "mvp-flame-tongue", mvpOnly: true };
      const sharedItem = { lootId: "shared-potion", mvpOnly: false };

      // Non-MVP blocked from MVP item
      expect(
        canPlayerClaimVictoryLoot({
          item: mvpItem,
          characterId: "c2",
          mvpCharacterId: "c1",
          claimedLootIds: [],
        }),
      ).toEqual({ allowed: false, reason: "mvp_only" });

      // MVP allowed to claim MVP item once
      expect(
        canPlayerClaimVictoryLoot({
          item: mvpItem,
          characterId: "c1",
          mvpCharacterId: "c1",
          claimedLootIds: [],
        }),
      ).toEqual({ allowed: true });

      // Non-MVP allowed to claim shared item
      expect(
        canPlayerClaimVictoryLoot({
          item: sharedItem,
          characterId: "c2",
          mvpCharacterId: "c1",
          claimedLootIds: [],
        }),
      ).toEqual({ allowed: true });

      // Already claimed item blocked
      expect(
        canPlayerClaimVictoryLoot({
          item: sharedItem,
          characterId: "c2",
          mvpCharacterId: "c1",
          claimedLootIds: ["shared-potion"],
        }),
      ).toEqual({ allowed: false, reason: "already_claimed" });
    });

    it("detects overweight claims accurately against STR × 15 lb capacity", () => {
      // STR 10 -> 150 lb capacity
      const overweight = checkCarryCapacityForLoot({
        strengthScore: 10,
        currentCarriedWeightLb: 147,
        incomingItemWeightLb: 6,
      });
      expect(overweight.canCarry).toBe(false);
      expect(overweight.capacityLb).toBe(150);
      expect(overweight.overByLb).toBe(3);

      // After dropping 5 lb item -> 142 + 6 = 148 <= 150
      const ok = checkCarryCapacityForLoot({
        strengthScore: 10,
        currentCarriedWeightLb: 142,
        incomingItemWeightLb: 6,
      });
      expect(ok.canCarry).toBe(true);
      expect(ok.overByLb).toBe(0);
    });
  });

  describe("Expanded SRD Rare Loot, Monster/Boss & Companion Assets", () => {
    it("includes iconic Uncommon/Rare/Very Rare SRD magic items with extracted icons", () => {
      const slugs = new Set(OFFICIAL_RARE_LOOT_CATALOG.map((i) => i.slug));
      for (const req of [
        "flame-tongue",
        "ring-of-protection",
        "wand-of-magic-missiles",
        "boots-of-elvenkind",
        "gauntlets-of-ogre-power",
        "amulet-of-health",
        "potion-of-greater-healing",
        "longsword-plus-1",
        "longsword-plus-2",
        "plate-armor-plus-1",
      ]) {
        expect(slugs.has(req)).toBe(true);
      }

      const midLoot = buildSuggestedBossLoot(5);
      expect(midLoot.mvpRareItem.rarity).toBe("rare");
      expect(midLoot.sharedItems.length).toBeGreaterThanOrEqual(2);
      expect(resolveItemIconUrl("Flame Tongue", "weapon")).toBe(
        "/items/srd/flame-tongue.png",
      );
    });

    it("registers newly extracted mob, mythic boss, and companion sprites", () => {
      expect(MONSTER_SPRITE_BY_SLUG["gargoyle"]).toBe(
        "/sprites/monsters/gargoyle.png",
      );
      expect(MONSTER_SPRITE_BY_SLUG["demon-overlord"]).toBe(
        "/sprites/monsters/demon-overlord.png",
      );
      expect(MONSTER_SPRITE_BY_SLUG["mythic-chimera"]).toBe(
        "/sprites/monsters/mythic-chimera.png",
      );
      expect(
        resolveCombatantVisual({ name: "BOSS: Demon Warlord", kind: "monster" })
          .src,
      ).toBe("/sprites/monsters/demon-overlord.png");
      expect(MONSTER_SPRITE_GALLERY.length).toBeGreaterThanOrEqual(50);

      const compImages = COMPANION_PRESETS.map((c) => c.imageUrl);
      expect(compImages).toContain("/sprites/companions/companion-fox.png");
      expect(compImages).toContain("/sprites/companions/companion-wisp.png");
      expect(compImages).toContain("/sprites/companions/companion-hound.png");
    });
  });
});
