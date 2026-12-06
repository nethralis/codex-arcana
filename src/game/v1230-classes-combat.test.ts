import { describe, expect, it } from "vitest";
import {
  CLASS_PROFILES_5E2024,
  detectNeededAmmoForItems,
  getActiveCombatClassFeatures,
  getNewlyUnlockedSkillsAtLevel,
  getSubclassMechanicSummary,
  isWeaponProficientForClass,
} from "@/game/character/class-profiles";
import { computeOfficialSpellLimits } from "@/game/character/spell-limits";

describe("v1.23.0 — Official D&D 5e 2024 Creator, Spell Quotas & Class Combat Features", () => {
  it("provides pros, cons, and spellcaster/martial badges for all 12 core classes", () => {
    const core12 = [
      "barbarian",
      "bard",
      "cleric",
      "druid",
      "fighter",
      "monk",
      "paladin",
      "ranger",
      "rogue",
      "sorcerer",
      "warlock",
      "wizard",
    ];
    for (const slug of core12) {
      const p = CLASS_PROFILES_5E2024[slug];
      expect(p).toBeDefined();
      expect(p!.pros.length).toBeGreaterThanOrEqual(2);
      expect(p!.cons.length).toBeGreaterThanOrEqual(2);
    }
    expect(CLASS_PROFILES_5E2024.fighter!.isSpellcaster).toBe(false);
    expect(CLASS_PROFILES_5E2024.fighter!.martialSpotlight).toBeTruthy();
    expect(CLASS_PROFILES_5E2024.wizard!.isSpellcaster).toBe(true);
  });

  it("enforces official D&D 5e 2024 Level 1 Cantrip & Prepared Spell quotas", () => {
    const wiz = computeOfficialSpellLimits({
      classSlug: "wizard",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: null,
    });
    expect(wiz).toMatchObject({ maxCantrips: 3, maxLeveledSpells: 4, isSpellcaster: true });

    const sorc = computeOfficialSpellLimits({
      classSlug: "sorcerer",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: null,
    });
    expect(sorc).toMatchObject({ maxCantrips: 4, maxLeveledSpells: 2, isSpellcaster: true });

    const cleric = computeOfficialSpellLimits({
      classSlug: "cleric",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: null,
    });
    expect(cleric).toMatchObject({ maxCantrips: 3, maxLeveledSpells: 4, isSpellcaster: true });

    const warlock = computeOfficialSpellLimits({
      classSlug: "warlock",
      level: 1,
      castingAbilityMod: 3,
      spellSlots: null,
    });
    expect(warlock).toMatchObject({ maxCantrips: 2, maxLeveledSpells: 2, isSpellcaster: true });

    const fighter = computeOfficialSpellLimits({
      classSlug: "fighter",
      level: 1,
      castingAbilityMod: 0,
      spellSlots: null,
    });
    expect(fighter).toMatchObject({ maxCantrips: 0, maxLeveledSpells: 0, isSpellcaster: false });
  });

  it("hides ⭐ class combat tray for Rogue Lv 1 and unlocks Cunning Action at Lv 2", () => {
    expect(getActiveCombatClassFeatures("rogue", 1)).toEqual([]);
    const rogueLv2 = getActiveCombatClassFeatures("rogue", 2);
    expect(rogueLv2.map((f) => f.id)).toContain("rogue_cunning_dash");
    expect(rogueLv2.map((f) => f.id)).toContain("rogue_cunning_disengage");

    const unlockedLv2 = getNewlyUnlockedSkillsAtLevel("rogue", 2);
    expect(unlockedLv2).toContain("Cunning Dash");

    const fighterLv1 = getActiveCombatClassFeatures("fighter", 1);
    expect(fighterLv1.map((f) => f.id)).toEqual(["fighter_second_wind"]);
    const fighterLv2 = getActiveCombatClassFeatures("fighter", 2);
    expect(fighterLv2.map((f) => f.id)).toContain("fighter_action_surge");
  });

  it("evaluates weapon proficiency, subclass summaries, and smart ammo highlighting", () => {
    expect(
      isWeaponProficientForClass(
        { name: "Greatsword", slug: "greatsword", category: "weapon" },
        ["Simple weapons", "Martial weapons"],
        "fighter",
      ),
    ).toBe(true);
    expect(
      isWeaponProficientForClass(
        { name: "Greatsword", slug: "greatsword", category: "weapon" },
        ["Simple weapons"],
        "wizard",
      ),
    ).toBe(false);

    expect(detectNeededAmmoForItems([{ name: "Longbow", slug: "longbow" }])).toEqual({
      needsArrows: true,
      needsBolts: false,
    });
    expect(
      detectNeededAmmoForItems([{ name: "Light Crossbow", slug: "light-crossbow" }]),
    ).toEqual({
      needsArrows: false,
      needsBolts: true,
    });

    const champ = getSubclassMechanicSummary("champion");
    expect(champ.features[0]).toContain("19–20");
  });
});
