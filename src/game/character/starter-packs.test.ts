import { describe, expect, it } from "vitest";
import {
  getClassStarterPackItems,
  getRecommendedStarterSpellIds,
  type SpellLite,
} from "./starter-packs";

const SAMPLE_SPELLS: SpellLite[] = [
  { id: "s-eb", slug: "eldritch-blast", level: 0, classes: ["warlock"] },
  { id: "s-fb", slug: "fire-bolt", level: 0, classes: ["sorcerer", "wizard"] },
  { id: "s-gd", slug: "guidance", level: 0, classes: ["cleric", "druid"] },
  { id: "s-lt", slug: "light", level: 0, classes: ["bard", "cleric", "sorcerer", "wizard"] },
  { id: "s-mh", slug: "mage-hand", level: 0, classes: ["bard", "sorcerer", "warlock", "wizard"] },
  { id: "s-pr", slug: "prestidigitation", level: 0, classes: ["bard", "sorcerer", "warlock", "wizard"] },
  { id: "s-sf", slug: "sacred-flame", level: 0, classes: ["cleric"] },
  { id: "s-vm", slug: "vicious-mockery", level: 0, classes: ["bard"] },
  { id: "s-bl", slug: "bless", level: 1, classes: ["cleric", "paladin"] },
  { id: "s-cw", slug: "cure-wounds", level: 1, classes: ["bard", "cleric", "druid", "paladin", "ranger"] },
  { id: "s-dm", slug: "detect-magic", level: 1, classes: ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"] },
  { id: "s-ff", slug: "faerie-fire", level: 1, classes: ["bard", "druid"] },
  { id: "s-gb", slug: "guiding-bolt", level: 1, classes: ["cleric"] },
  { id: "s-hw", slug: "healing-word", level: 1, classes: ["bard", "cleric", "druid"] },
  { id: "s-hx", slug: "hex", level: 1, classes: ["warlock"] },
  { id: "s-hm", slug: "hunters-mark", level: 1, classes: ["ranger"] },
  { id: "s-ma", slug: "mage-armor", level: 1, classes: ["sorcerer", "wizard"] },
  { id: "s-mm", slug: "magic-missile", level: 1, classes: ["sorcerer", "wizard"] },
  { id: "s-sh", slug: "shield-spell", level: 1, classes: ["sorcerer", "wizard"] },
];

describe("Class Starting Equipment Packs", () => {
  it("gives universal survival essentials + Arrows 20x to Ranger", () => {
    const pack = getClassStarterPackItems("ranger");
    const byKey = new Map(pack.map((p) => [p.key, p]));
    expect(byKey.get("torch")?.quantity).toBe(10);
    expect(byKey.get("rations")?.quantity).toBe(5);
    expect(byKey.get("hempen-rope")?.quantity).toBe(1);
    expect(byKey.get("waterskin")?.quantity).toBe(1);
    expect(byKey.get("arrows")?.quantity).toBe(20);
  });

  it("gives Thieves' Tools to Rogue unless already selected from SRD", () => {
    const withoutSrd = getClassStarterPackItems("rogue");
    expect(withoutSrd.some((i) => i.key === "thieves-tools")).toBe(true);
    expect(withoutSrd.some((i) => i.key === "arrows")).toBe(true);

    const withSrd = getClassStarterPackItems("rogue", {
      selectedItemSlugs: ["thieves-tools"],
      existingItemNames: ["Thieves' Tools"],
    });
    expect(withSrd.some((i) => i.key === "thieves-tools")).toBe(false);
  });

  it("gives Holy Symbol to Cleric/Paladin and Arcane Focus to Wizard/Sorcerer/Warlock", () => {
    expect(
      getClassStarterPackItems("cleric").some((i) => i.key === "holy-symbol"),
    ).toBe(true);
    expect(
      getClassStarterPackItems("paladin").some((i) => i.key === "holy-symbol"),
    ).toBe(true);

    const wizPack = getClassStarterPackItems("wizard");
    expect(wizPack.some((i) => i.key === "arcane-focus")).toBe(true);
    expect(wizPack.some((i) => i.key === "spellbook")).toBe(true);
    expect(
      getClassStarterPackItems("warlock").some((i) => i.key === "arcane-focus"),
    ).toBe(true);
  });

  it("auto-grants 20x Arrows for Shortbow/Longbow and 20x Crossbow Bolts for Light/Heavy Crossbow", () => {
    const withLongbow = getClassStarterPackItems("cleric", {
      selectedItemSlugs: ["longbow"],
    });
    expect(withLongbow.find((i) => i.key === "arrows")?.quantity).toBe(20);
    expect(withLongbow.some((i) => i.key === "crossbow-bolts")).toBe(false);

    const withHeavyXbow = getClassStarterPackItems("wizard", {
      selectedItemSlugs: ["heavy-crossbow"],
    });
    expect(withHeavyXbow.find((i) => i.key === "crossbow-bolts")?.quantity).toBe(
      20,
    );
    expect(withHeavyXbow.some((i) => i.key === "arrows")).toBe(false);
  });
});

describe("Recommended Starter Spells per Class", () => {
  it("auto-selects Cantrips & Level 1 Spells for all 8 spellcaster classes", () => {
    const casters = [
      "wizard",
      "cleric",
      "druid",
      "bard",
      "sorcerer",
      "warlock",
      "paladin",
      "ranger",
    ];
    for (const cls of casters) {
      const ids = getRecommendedStarterSpellIds(cls, SAMPLE_SPELLS);
      expect(ids.length).toBeGreaterThan(0);
    }

    expect(getRecommendedStarterSpellIds("wizard", SAMPLE_SPELLS)).toContain("s-fb");
    expect(getRecommendedStarterSpellIds("wizard", SAMPLE_SPELLS)).toContain("s-mm");
    expect(getRecommendedStarterSpellIds("cleric", SAMPLE_SPELLS)).toContain("s-cw");
    expect(getRecommendedStarterSpellIds("warlock", SAMPLE_SPELLS)).toContain("s-eb");
    expect(getRecommendedStarterSpellIds("warlock", SAMPLE_SPELLS)).toContain("s-hx");
    expect(getRecommendedStarterSpellIds("ranger", SAMPLE_SPELLS)).toContain("s-hm");
  });

  it("returns empty list for non-spellcasting martial classes", () => {
    expect(getRecommendedStarterSpellIds("fighter", SAMPLE_SPELLS)).toEqual([]);
    expect(getRecommendedStarterSpellIds("rogue", SAMPLE_SPELLS)).toEqual([]);
    expect(getRecommendedStarterSpellIds("barbarian", SAMPLE_SPELLS)).toEqual([]);
  });
});
