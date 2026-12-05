import { describe, expect, it } from "vitest";
import { DND_GLOSSARY, isGlossaryKey } from "@/game/rules/glossary";
import {
  COMPANION_PRESETS,
  findCompanionPresetForTrigger,
  getCompanionPresetById,
} from "@/game/adventures/companion-presets";
import {
  isQuestInventoryItem,
  matchesSrdModalCategory,
  QUEST_ITEM_PROPERTY,
  SRD_MODAL_CATEGORY_TABS,
} from "@/game/items/quest-tag";
import { resolveBroadcastEventName } from "@/lib/realtime/campaign-broadcast";

describe("v1.4.0 UX & DM Feature Suite", () => {
  describe("Comprehensive D&D Glossary Coverage", () => {
    const requiredKeys = [
      // 6 Abilities
      "str",
      "dex",
      "con",
      "int",
      "wis",
      "cha",
      // Core Stats & Mechanics
      "ac",
      "hp",
      "temp_hp",
      "hit_dice",
      "proficiency",
      "initiative",
      "speed",
      "saving_throw",
      "passive_perception",
      "death_saves",
      "advantage",
      "disadvantage",
      "dc",
      "critical_hit",
      "concentration",
      "short_rest",
      "long_rest",
      "action",
      "bonus_action",
      "reaction",
      // Magic & Character
      "cantrip",
      "spell_slot",
      "spell_save_dc",
      "spell_attack",
      "ritual",
      "subclass",
      "expertise",
      // All 18 Skills
      "acrobatics",
      "animal_handling",
      "arcana",
      "athletics",
      "deception",
      "history",
      "insight",
      "intimidation",
      "investigation",
      "medicine",
      "nature",
      "perception",
      "performance",
      "persuasion",
      "religion",
      "sleight_of_hand",
      "stealth",
      "survival",
      // Conditions
      "poisoned",
      "prone",
      "blinded",
      "frightened",
      "restrained",
      "stunned",
      "exhaustion",
    ] as const;

    it("provides bilingual ID/EN explanations for all core D&D terms, 18 skills, and conditions", () => {
      for (const key of requiredKeys) {
        expect(isGlossaryKey(key)).toBe(true);
        const entry = DND_GLOSSARY[key];
        expect(entry.title.id.length).toBeGreaterThan(1);
        expect(entry.title.en.length).toBeGreaterThan(1);
        expect(entry.summary.id.length).toBeGreaterThan(10);
        expect(entry.summary.en.length).toBeGreaterThan(10);
      }
    });
  });

  describe("Animal Companion Presets & Broadcast Event", () => {
    it("auto-detects wolf preset for built-in Makam Ksatria serigala_bukit trigger", () => {
      const preset = findCompanionPresetForTrigger(
        "serigala_bukit",
        "Tiga Serigala Gunung Kelabu",
      );
      expect(preset?.id).toBe("wolf");
      expect(preset?.ac).toBeGreaterThanOrEqual(12);
    });

    it("auto-detects ember-hound preset for built-in Bara Khaz-Raka satwa_abu trigger", () => {
      const preset = findCompanionPresetForTrigger(
        "satwa_abu",
        "Anjing Api Lereng",
      );
      expect(preset?.id).toBe("ember-hound");
    });

    it("prefers explicit companionPresetId when configured in Trigger Editor", () => {
      const preset = findCompanionPresetForTrigger(
        "custom_trigger",
        "Pendamping Rahasia",
        "owl",
      );
      expect(preset?.id).toBe("owl");
      expect(getCompanionPresetById("panther")?.species).toBe("Panther");
      expect(COMPANION_PRESETS.length).toBeGreaterThanOrEqual(6);
    });

    it("resolves character/companion_granted to canonical companion:granted broadcast event", () => {
      expect(
        resolveBroadcastEventName("character", "companion_granted"),
      ).toBe("companion:granted");
    });
  });

  describe("Quest Item Tag & Categorized SRD Modal Filters", () => {
    it("identifies Quest items from properties array without altering D&D category", () => {
      expect(
        isQuestInventoryItem({
          properties: [QUEST_ITEM_PROPERTY, "Hadiah: Tetua Boren"],
          description: "Kunci perak",
        }),
      ).toBe(true);
      expect(
        isQuestInventoryItem({
          properties: [],
          description: "[Quest] Kunci dari Penjaga Mercusuar",
        }),
      ).toBe(true);
      expect(
        isQuestInventoryItem({
          properties: [],
          description: "Standard iron dagger",
        }),
      ).toBe(false);
    });

    it("filters SRD items accurately across all 7 modal category tabs", () => {
      expect(SRD_MODAL_CATEGORY_TABS.map((t) => t.id)).toEqual([
        "all",
        "weapon",
        "armor_shield",
        "pack",
        "ammo_gear",
        "consumable",
        "tool",
      ]);

      const longsword = { name: "Longsword", category: "weapon" as const };
      const shield = { name: "Shield", category: "shield" as const };
      const pack = { name: "Explorer's Pack", category: "gear" as const };
      const arrows = { name: "Arrows (20)", category: "gear" as const };
      const potion = {
        name: "Potion of Healing",
        category: "consumable" as const,
      };
      const tools = { name: "Thieves' Tools", category: "tool" as const };

      expect(matchesSrdModalCategory(longsword, "weapon")).toBe(true);
      expect(matchesSrdModalCategory(shield, "armor_shield")).toBe(true);
      expect(matchesSrdModalCategory(pack, "pack")).toBe(true);
      expect(matchesSrdModalCategory(pack, "ammo_gear")).toBe(false);
      expect(matchesSrdModalCategory(arrows, "ammo_gear")).toBe(true);
      expect(matchesSrdModalCategory(potion, "consumable")).toBe(true);
      expect(matchesSrdModalCategory(tools, "tool")).toBe(true);
    });
  });
});
