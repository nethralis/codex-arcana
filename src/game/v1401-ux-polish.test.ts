import { describe, expect, it } from "vitest";
import { sortSkillItems } from "@/game/skills/skill-sort";
import {
  translateCastingTime,
  translateDuration,
  translateRangeText,
  translateSpellDesc,
  translateSpellHigherLevel,
} from "@/lib/i18n/srd-id";
import {
  computeTokenPopoverPlacement,
  formatCompactTokenName,
} from "@/components/combat/battle-map-panel";

describe("v1.4.0.1 UX Polish Suite", () => {
  describe("Skills Quick Sort (Tertinggi, Per Ability, A-Z)", () => {
    const sample = [
      { key: "stealth", name: "Stealth", ability: "dex" as const, modifier: 5 },
      { key: "athletics", name: "Athletics", ability: "str" as const, modifier: 2 },
      { key: "persuasion", name: "Persuasion", ability: "cha" as const, modifier: 6 },
      { key: "acrobatics", name: "Acrobatics", ability: "dex" as const, modifier: 5 },
      { key: "arcana", name: "Arcana", ability: "int" as const, modifier: 1 },
    ];

    it("sorts by highest modifier descending with alphabetical tie-breaker", () => {
      const sorted = sortSkillItems(sample, "highest");
      expect(sorted.map((s) => s.key)).toEqual([
        "persuasion",
        "acrobatics",
        "stealth",
        "athletics",
        "arcana",
      ]);
    });

    it("groups by STR -> DEX -> CON -> INT -> WIS -> CHA order", () => {
      const sorted = sortSkillItems(sample, "ability");
      expect(sorted.map((s) => s.key)).toEqual([
        "athletics",
        "acrobatics",
        "stealth",
        "arcana",
        "persuasion",
      ]);
    });

    it("sorts alphabetically A-Z", () => {
      const sorted = sortSkillItems(sample, "alpha");
      expect(sorted.map((s) => s.key)).toEqual([
        "acrobatics",
        "arcana",
        "athletics",
        "persuasion",
        "stealth",
      ]);
    });
  });

  describe("Indonesian Spell Translations Preserving Familiar RPG Terms", () => {
    it("translates Cure Wounds description & higher-level text naturally while keeping Touch, Heal, Hit Points, and Spell Slot", () => {
      const desc = translateSpellDesc(
        "cure-wounds",
        "A creature you touch regains Hit Points equal to 2d8 + your spellcasting ability modifier.",
        "id",
      );
      const higher = translateSpellHigherLevel(
        "cure-wounds",
        "Healing increases by 2d8 for each spell slot level above 1.",
        "id",
      );

      expect(desc).toContain("Touch");
      expect(desc).toContain("Heal");
      expect(desc).toContain("Hit Points");
      expect(higher).toContain("Spell Slot");
      expect(higher).toContain("+2d8");
    });

    it("keeps Action/Bonus Action/Touch while translating Indonesian duration & fallback descriptions", () => {
      expect(translateCastingTime("Action", "id")).toBe("Action");
      expect(translateCastingTime("Bonus Action", "id")).toBe("Bonus Action");
      expect(translateRangeText("Touch", "id")).toContain("Touch");
      expect(translateDuration("Instantaneous", "id")).toBe("Seketika");

      const fallbackHigher = translateSpellHigherLevel(
        "custom-heal-spell",
        "Healing increases by 1d8 for each spell slot level above 2.",
        "id",
      );
      expect(fallbackHigher).toContain("Spell Slot");
      expect(fallbackHigher).toContain("+1d8");
    });
  });

  describe("Battle Map Compact Token Labels & Edge-Aware Floating Popover", () => {
    it("keeps short names intact and compacts long names to 12 chars with ellipsis", () => {
      expect(formatCompactTokenName("Goblin #1", 12)).toBe("Goblin #1");
      expect(formatCompactTokenName("Serigala Gunung Kelabu", 12)).toBe(
        "Serigala Gu…",
      );
    });

    it("flips popover above/below and aligns left/center/right to prevent edge clipping", () => {
      expect(computeTokenPopoverPlacement(12, 18)).toEqual({
        vertical: "below",
        horizontal: "left",
      });
      expect(computeTokenPopoverPlacement(85, 80)).toEqual({
        vertical: "above",
        horizontal: "right",
      });
      expect(computeTokenPopoverPlacement(50, 40)).toEqual({
        vertical: "below",
        horizontal: "center",
      });
    });
  });
});
