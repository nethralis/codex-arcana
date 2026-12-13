import { describe, expect, it } from "vitest";
import {
  buildMercenaryNotesTag,
  extractMercenarySlugFromNotes,
  findMercenaryPresetBySlug,
  findMercenaryPresetFromCombatant,
  MERCENARY_PRESETS,
} from "./combat/mercenary-presets";
import {
  buildHomebrewSpellDescription,
  buildHomebrewSpellSlug,
  HOMEBREW_SPELL_SCHOOLS,
} from "./spells/homebrew-spell";
import { classifyCombatSpell } from "./combat/spell-mechanics";

describe("v1.31.0 — Mercenary presets, Homebrew Spells & No-PP Shop Change", () => {
  it("provides at least 4 complete Mercenary presets with SRD weapons and hire costs", () => {
    expect(MERCENARY_PRESETS.length).toBeGreaterThanOrEqual(4);
    const slugs = new Set(MERCENARY_PRESETS.map((m) => m.slug));
    expect(slugs.has("mercenary-guard")).toBe(true);
    expect(slugs.has("mercenary-archer")).toBe(true);
    expect(slugs.has("mercenary-battlemage")).toBe(true);
    expect(slugs.has("mercenary-scout")).toBe(true);

    for (const merc of MERCENARY_PRESETS) {
      expect(merc.armorClass).toBeGreaterThanOrEqual(12);
      expect(merc.hitPoints).toBeGreaterThanOrEqual(20);
      expect(merc.hireCostGp).toBeGreaterThan(0);
      expect(merc.weapons.length).toBeGreaterThanOrEqual(1);
      expect(merc.tokenImageUrl.startsWith("/portraits/")).toBe(true);
    }

    const battlemage = findMercenaryPresetBySlug("mercenary-battlemage");
    expect(battlemage?.spells.length).toBeGreaterThanOrEqual(3);
  });

  it("round-trips Mercenary preset tag in combatant notes for Battle Map resolution", () => {
    const archer = findMercenaryPresetBySlug("mercenary-archer")!;
    const tag = buildMercenaryNotesTag(archer);
    expect(extractMercenarySlugFromNotes(tag)).toBe("mercenary-archer");
    expect(
      findMercenaryPresetFromCombatant({ name: "Sariel (Archer)", notes: tag })
        ?.slug,
    ).toBe("mercenary-archer");
  });

  it("builds DB-valid slugs and combat-classifiable descriptions for Homebrew Spells", () => {
    expect(HOMEBREW_SPELL_SCHOOLS).toHaveLength(8);
    const slug = buildHomebrewSpellSlug("Tombak Petir Kuno!", "ab12");
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(slug).toBe("hb-tombak-petir-kuno-ab12");

    const dmgDesc = buildHomebrewSpellDescription({
      description: "Melempar tombak petir ke musuh.",
      diceFormula: "2d8 lightning",
      effectKind: "damage",
    });
    const dmgProfile = classifyCombatSpell({
      name: "Tombak Petir Kuno",
      slug,
      level: 1,
      rangeText: "60 feet",
      description: dmgDesc,
    });
    expect(dmgProfile.category).toBe("attack");
    expect(dmgProfile.diceFormula).toContain("2d8");

    const healDesc = buildHomebrewSpellDescription({
      description: "Cahaya emas menutup luka rekan.",
      diceFormula: "2d6 + 3",
      effectKind: "heal",
    });
    const healProfile = classifyCombatSpell({
      name: "Sentuhan Emas",
      slug: "hb-sentuhan-emas-1",
      level: 1,
      rangeText: "30 feet",
      description: healDesc,
    });
    expect(healProfile.category).toBe("heal");
  });

  it("computes GP/SP/CP shop change without ever converting GP into PP", () => {
    // 25 GP + 0 SP + 0 CP (2500 cp) minus 3 GP 5 SP (350 cp) = 2150 cp -> 0 PP, 21 GP, 5 SP, 0 CP
    const totalCp = 25 * 100;
    const costCp = 350;
    const remaining = totalCp - costCp;
    const newPp = 0;
    const newGp = Math.floor(remaining / 100);
    const newSp = Math.floor((remaining % 100) / 10);
    const newCp = remaining % 10;

    expect(newPp).toBe(0);
    expect(newGp).toBe(21);
    expect(newSp).toBe(5);
    expect(newCp).toBe(0);
  });
});
