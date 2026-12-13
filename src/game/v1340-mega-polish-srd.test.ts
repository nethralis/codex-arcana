import { describe, expect, it } from "vitest";
import {
  buildBeginnerSpellGuide,
  findBeginnerGlossaryCard,
} from "@/game/rules/glossary-guide";
import {
  ALL_CLASS_COMBAT_FEATURES,
  formatClassFeatureQuotaBadge,
  getClassFeatureMaxUses,
  shouldResetClassFeatureOnRest,
} from "@/game/character/class-profiles";
import {
  collectAutoBonusDamageParts,
  formatAttackRollWithBlessBreakdown,
  rollBlessAttackBonus,
  rollGuidanceSkillBonus,
} from "@/game/combat/buff-auto-roll";
import { isUsableInventoryItem } from "@/game/items/inventory-history";
import {
  readEncounterPendingAttackRequests,
  stripEncounterSystemTags,
  writeEncounterSystemMeta,
} from "@/game/combat/duel-rules";
import {
  buildEncounterLootClaimKey,
  hasEncounterLootClaim,
} from "@/game/combat/boss-victory";
import {
  buildCrLootPackageItems,
  CR_LOOT_PACKAGES,
  DMG_MAGIC_RARITY_PRICE_GP,
  formatOfficialPriceGp,
  OFFICIAL_SRD_UNIFIED_CATALOG,
} from "@/game/items/official-srd-catalog";
import { resolveItemIconUrl } from "@/game/items/rare-loot-catalog";

describe("v1.34.0 Mega Polish & Official SRD Alignment", () => {
  describe("1. Beginner 4-Row Glossary Guides", () => {
    it("provides 4-row cards for key class features, statuses, actions, and skills", () => {
      const terms = [
        "Arcane Recovery",
        "Action Surge",
        "Second Wind",
        "Favored Enemy",
        "Focus Points",
        "Channel Divinity",
        "Wild Shape",
        "Rage",
        "Lay on Hands",
        "Bardic Inspiration",
        "Sorcery Points",
        "Cunning Action",
        "Sneak Attack",
        "Hunter's Mark",
        "Bless",
        "Guidance",
        "Dodging",
        "Frightened",
        "Prone",
        "Poisoned",
        "Concentration",
        "Dash",
        "Disengage",
        "Dodge",
        "Help",
        "Stealth",
        "Perception",
      ];
      for (const term of terms) {
        const card = findBeginnerGlossaryCard(term);
        expect(card, `Expected 4-row guide for "${term}"`).not.toBeNull();
        expect(card!.whatIsIt.length).toBeGreaterThan(10);
        expect(card!.costAndReset.length).toBeGreaterThan(3);
        expect(card!.mainEffect.length).toBeGreaterThan(8);
        expect(card!.tip.length).toBeGreaterThan(10);
      }
    });

    it("builds a complete 4-row guide for any SRD or Homebrew spell", () => {
      const guide = buildBeginnerSpellGuide({
        name: "Arcane Bolt Homebrew",
        level: 1,
        castingTime: "1 action",
        rangeText: "60 feet",
        duration: "Instantaneous",
        concentration: false,
        ritual: false,
        description:
          "Make a ranged spell attack against a target. On a hit, the target takes 2d8 force damage.",
      });
      expect(guide.whatIsIt).toContain("Make a ranged spell attack");
      expect(guide.costAndReset).toContain("1 Spell Slot Lv 1");
      expect(guide.mainEffect).toContain("2d8");
      expect(guide.tip.length).toBeGreaterThan(10);
    });
  });

  describe("2. Official Class Feature Schedules & Quota Badges", () => {
    it("matches official D&D 5e Short vs Long Rest reset schedules", () => {
      const byId = new Map(ALL_CLASS_COMBAT_FEATURES.map((f) => [f.id, f]));

      // Short/Long Rest features
      for (const id of [
        "fighter_second_wind",
        "fighter_action_surge",
        "monk_flurry_of_blows",
        "monk_patient_defense",
        "cleric_channel_divinity",
        "druid_wild_shape",
      ] as const) {
        expect(shouldResetClassFeatureOnRest(byId.get(id)!, 3, "short")).toBe(true);
        expect(shouldResetClassFeatureOnRest(byId.get(id)!, 3, "long")).toBe(true);
      }

      // Long Rest only features
      for (const id of [
        "wizard_arcane_recovery",
        "barbarian_rage",
        "paladin_lay_on_hands",
        "sorcerer_innate_sorcery",
        "ranger_hunters_mark",
      ] as const) {
        expect(shouldResetClassFeatureOnRest(byId.get(id)!, 3, "short")).toBe(false);
        expect(shouldResetClassFeatureOnRest(byId.get(id)!, 3, "long")).toBe(true);
      }

      // Bardic Inspiration: Long Rest Lv 1-4; Short/Long Rest Lv 5+
      const bardSpec = byId.get("bard_inspiration")!;
      expect(shouldResetClassFeatureOnRest(bardSpec, 4, "short")).toBe(false);
      expect(shouldResetClassFeatureOnRest(bardSpec, 4, "long")).toBe(true);
      expect(shouldResetClassFeatureOnRest(bardSpec, 5, "short")).toBe(true);

      // No Rest quota features
      for (const id of [
        "rogue_cunning_dash",
        "rogue_cunning_disengage",
        "rogue_sneak_attack",
      ] as const) {
        expect(getClassFeatureMaxUses(id, 5)).toBeNull();
        expect(shouldResetClassFeatureOnRest(byId.get(id)!, 5, "long")).toBe(false);
      }
    });

    it("formats active quota and exhausted Terpakai (0/1) badges accurately", () => {
      const ar = ALL_CLASS_COMBAT_FEATURES.find(
        (f) => f.id === "wizard_arcane_recovery",
      )!;
      const fresh = formatClassFeatureQuotaBadge(ar, 1, 0);
      expect(fresh.exhausted).toBe(false);
      expect(fresh.label).toBe("Sisa 1/1 · Long Rest");

      const spent = formatClassFeatureQuotaBadge(ar, 1, 1);
      expect(spent.exhausted).toBe(true);
      expect(spent.label).toBe("Terpakai (0/1)");

      const hm = ALL_CLASS_COMBAT_FEATURES.find(
        (f) => f.id === "ranger_hunters_mark",
      )!;
      expect(formatClassFeatureQuotaBadge(hm, 1, 0).label).toBe(
        "Sisa 2/2 Gratis · Long Rest",
      );
      expect(getClassFeatureMaxUses("ranger_hunters_mark", 5)).toBe(3);
    });
  });

  describe("3. Auto-Roll Active Buffs (Bless, Guidance, Hunter's Mark, Rage, Sneak Attack)", () => {
    it("auto-rolls +1d4 Bless on Attack Roll and formats readable breakdown", () => {
      const bless = rollBlessAttackBonus(["Bless"], () => 3);
      expect(bless.applied).toBe(true);
      expect(bless.bonus).toBe(3);
      expect(
        formatAttackRollWithBlessBreakdown({
          naturalD20: 12,
          attackBonus: 5,
          bless,
          total: 20,
        }),
      ).toBe("d20(12) + 5 + Bless 1d4(3) = 20");
    });

    it("auto-rolls +1d4 Guidance on Skill Check only when active", () => {
      expect(rollGuidanceSkillBonus([]).applied).toBe(false);
      const res = rollGuidanceSkillBonus(["Guidance"], () => 4);
      expect(res.applied).toBe(true);
      expect(res.bonus).toBe(4);
      expect(res.fragment).toBe("Guidance 1d4(4)");
    });

    it("collects Hunter's Mark, Rage, and Sneak Attack bonus damage automatically", () => {
      const { bonusDamageParts } = collectAutoBonusDamageParts({
        attackerConditions: ["Rage (+2 DMG)", "Sneak Attack (+2d6)"],
        targetConditions: ["Hunter's Mark"],
        isMelee: true,
        isCrit: false,
      });
      expect(bonusDamageParts.map((p) => `${p.label}:${p.dice}`)).toEqual([
        "Hunter's Mark:1d6",
        "Rage:2",
        "Sneak Attack:2d6",
      ]);

      const critRes = collectAutoBonusDamageParts({
        attackerConditions: ["Sneak Attack (+2d6)"],
        targetConditions: ["Hunter's Mark"],
        isMelee: false,
        isCrit: true,
      });
      expect(critRes.bonusDamageParts.map((p) => `${p.label}:${p.dice}`)).toEqual([
        "Hunter's Mark:2d6",
        "Sneak Attack:4d6",
      ]);
    });
  });

  describe("4. Avatar Hub Consumable Filter", () => {
    it("only allows Pakai on consumables, potions, scrolls, rations, and ammo", () => {
      expect(isUsableInventoryItem({ category: "consumable", name: "Potion of Healing" })).toBe(true);
      expect(isUsableInventoryItem({ category: "gear", name: "Rations (1 day)" })).toBe(true);
      expect(isUsableInventoryItem({ category: "gear", name: "Arrows (20)" })).toBe(true);
      expect(isUsableInventoryItem({ category: "weapon", name: "Longsword" })).toBe(false);
      expect(isUsableInventoryItem({ category: "armor", name: "Chain Mail" })).toBe(false);
      expect(isUsableInventoryItem({ category: "shield", name: "Shield" })).toBe(false);
      expect(isUsableInventoryItem({ category: "gear", name: "Backpack" })).toBe(false);
    });
  });

  describe("5. Persisted DM Pending Attack Requests (Anti-Tab-Switch Loss)", () => {
    it("roundtrips [ATK_REQ] inside encounters.description and strips cleanly", () => {
      const req = {
        requestId: "atkreq-abc",
        campaignId: "camp-1",
        encounterId: "enc-1",
        requesterUserId: "user-1",
        attackerId: "pc-1",
        attackerName: "Yolan",
        targetId: "mon-1",
        targetName: "Goblin",
        weaponName: "Longbow",
        inventoryItemId: null,
        createdAt: new Date().toISOString(),
        exp: Date.now() + 60_000,
      };
      const encoded = writeEncounterSystemMeta("Pertarungan Hutan", {
        pendingAttackRequests: [req],
      });
      expect(encoded).toContain("[ATK_REQ:");
      const decoded = readEncounterPendingAttackRequests(encoded);
      expect(decoded).toHaveLength(1);
      expect(decoded[0]!.requestId).toBe("atkreq-abc");
      expect(stripEncounterSystemTags(encoded)).toBe("Pertarungan Hutan");
    });
  });

  describe("6. Per-Encounter Loot Claim Scope", () => {
    it("scopes shared claims by encounter_id + character_id + loot_item_id", () => {
      const claimKeyEnc1CharA = buildEncounterLootClaimKey("enc-1", "char-a", "loot-sword");
      const claimedKeys = [claimKeyEnc1CharA];

      // Same encounter & same character -> blocked
      expect(
        hasEncounterLootClaim({
          claimedKeys,
          encounterId: "enc-1",
          characterId: "char-a",
          lootItemId: "loot-sword",
          mvpOnly: false,
        }),
      ).toBe(true);

      // Same encounter, DIFFERENT character -> allowed for shared loot
      expect(
        hasEncounterLootClaim({
          claimedKeys,
          encounterId: "enc-1",
          characterId: "char-b",
          lootItemId: "loot-sword",
          mvpOnly: false,
        }),
      ).toBe(false);

      // NEW encounter, SAME character & SAME loot ID -> 100% fresh & allowed!
      expect(
        hasEncounterLootClaim({
          claimedKeys,
          encounterId: "enc-2",
          characterId: "char-a",
          lootItemId: "loot-sword",
          mvpOnly: false,
        }),
      ).toBe(false);

      // MVP-exclusive item stays single-claim within the SAME encounter only
      expect(
        hasEncounterLootClaim({
          claimedKeys,
          encounterId: "enc-1",
          characterId: "char-b",
          lootItemId: "loot-sword",
          mvpOnly: true,
        }),
      ).toBe(true);
      expect(
        hasEncounterLootClaim({
          claimedKeys,
          encounterId: "enc-2",
          characterId: "char-a",
          lootItemId: "loot-sword",
          mvpOnly: true,
        }),
      ).toBe(false);
    });
  });

  describe("7. Official SRD/DMG Pricing, Custom PNG Resolution & CR Loot Packages", () => {
    it("matches exact D&D 5e SRD & DMG pricing benchmarks", () => {
      const findPrice = (name: string) =>
        OFFICIAL_SRD_UNIFIED_CATALOG.find(
          (i) => i.name.toLowerCase() === name.toLowerCase(),
        )?.costGp;

      expect(findPrice("Longsword")).toBe(15);
      expect(findPrice("Potion of Healing")).toBe(50);
      expect(findPrice("Chain Mail")).toBe(75);
      expect(findPrice("Plate Armor")).toBe(1500);
      expect(findPrice("Arrows (20)")).toBe(1);

      expect(DMG_MAGIC_RARITY_PRICE_GP.common).toBe(100);
      expect(DMG_MAGIC_RARITY_PRICE_GP.uncommon).toBe(400);
      expect(DMG_MAGIC_RARITY_PRICE_GP.rare).toBe(2500);
      expect(DMG_MAGIC_RARITY_PRICE_GP.very_rare).toBe(20000);
      expect(formatOfficialPriceGp(1500)).toBe("1.500 GP");
      expect(formatOfficialPriceGp(0.5)).toBe("5 SP");
    });

    it("resolves uploaded custom PNG property tag and falls back to RPG icons", () => {
      expect(
        resolveItemIconUrl("Relic Blade", "weapon", [
          "img:https://cdn.example.com/relic.png",
        ]),
      ).toBe("https://cdn.example.com/relic.png");
      expect(resolveItemIconUrl("Unknown Relic", "magic")).toMatch(/^\/items\/srd\/.+\.png$/);
    });

    it("builds balanced CR 0-4, CR 5-10, and CR 11+ loot packages", () => {
      expect(CR_LOOT_PACKAGES.map((p) => p.id)).toEqual([
        "cr_0_4",
        "cr_5_10",
        "cr_11_plus",
      ]);
      for (const pkg of CR_LOOT_PACKAGES) {
        const { lootPool } = buildCrLootPackageItems(pkg.id, "test");
        expect(lootPool.length).toBeGreaterThanOrEqual(4);
        expect(lootPool.some((it) => it.mvpOnly)).toBe(true);
        expect(lootPool.every((it) => it.iconUrl.startsWith("/items/srd/"))).toBe(true);
      }
    });
  });
});
