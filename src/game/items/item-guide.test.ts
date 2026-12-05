import { describe, expect, it } from "vitest";
import { resolveItemGuide } from "./item-guide";

describe("D&D Item Detail Guide (resolveItemGuide)", () => {
  it("provides practical beginner guide & quick rules for Torch / Obor in ID & EN", () => {
    const idGuide = resolveItemGuide({ name: "Torch", category: "gear", weight: 1 }, "id");
    expect(idGuide.rule).toContain("20 ft");
    expect(idGuide.rule).toContain("1 jam");
    expect(idGuide.weightLabel).toBe("1 lb");

    const enGuide = resolveItemGuide({ name: "Obor", category: "gear", weight: 1 }, "en");
    expect(enGuide.rule).toContain("20 ft bright light");
  });

  it("resolves Potion of Healing and Shortsword stats cleanly", () => {
    const potion = resolveItemGuide(
      { name: "Potion of Healing", category: "consumable", weight: 0.5 },
      "id",
    );
    expect(potion.rule).toContain("2d4 + 2 HP");

    const sword = resolveItemGuide(
      {
        name: "Shortsword",
        category: "weapon",
        damageDice: "1d6",
        damageType: "piercing",
        weaponFinesse: true,
        weight: 2,
      },
      "id",
    );
    expect(sword.rule).toContain("1d6 piercing");
    expect(sword.rule).toContain("Finesse");
  });

  it("provides a clean fallback guide for custom/homebrew items", () => {
    const relic = resolveItemGuide(
      {
        name: "Cincin Segel Aldren",
        category: "treasure",
        rarity: "rare",
        description: "Membuka segel makam kuno di Lembah Batu Kelabu.",
      },
      "id",
    );
    expect(relic.purpose).toContain("Membuka segel makam kuno");
    expect(relic.categoryLabel).toBe("Harta / Artefak");
    expect(relic.rarityLabel).toBe("Rare");
  });

  it("resolves Arrows, Kunci Gudang, and Lencana Penjaga guides cleanly", () => {
    const arrows = resolveItemGuide({ name: "Arrows (Anak Panah)", category: "gear" }, "id");
    expect(arrows.purpose).toContain("Amunisi");

    const key = resolveItemGuide({ name: "Kunci Gudang", category: "gear" }, "id");
    expect(key.purpose).toContain("membuka pintu");

    const badge = resolveItemGuide({ name: "Lencana Penjaga", category: "treasure" }, "id");
    expect(badge.purpose).toContain("Tanda pengenal");
  });
});
