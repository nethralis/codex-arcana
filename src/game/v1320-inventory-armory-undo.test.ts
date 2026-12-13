import { describe, expect, it } from "vitest";
import {
  isUsableInventoryItem,
  pushInventoryHistory,
  redoInventoryHistory,
  undoInventoryHistory,
  type InventoryHistoryState,
} from "./items/inventory-history";
import {
  findSrdArmoryShopItemById,
  mergeShopWithSrdArmory,
  SRD_ARMORY_SHOP_ITEMS,
  VILLAGE_SHOPS,
} from "./adventures/shops";
import type { CharacterInventoryRow } from "@/types/database";

const SAMPLE_POTION: CharacterInventoryRow = {
  id: "11111111-1111-1111-1111-111111111111",
  character_id: "22222222-2222-2222-2222-222222222222",
  item_id: null,
  name: "Potion of Healing",
  category: "consumable",
  rarity: "common",
  quantity: 2,
  weight: 0.5,
  equipped: false,
  attuned: false,
  armor_class_base: null,
  dex_cap: null,
  damage_dice: null,
  damage_type: null,
  weapon_finesse: false,
  weapon_ranged: false,
  magic_bonus: 0,
  properties: [],
  description: "Memulihkan 2d4+2 HP.",
  notes: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("v1.32.0 — Inventory Undo/Redo, Complete SRD Armory Shop & Battle Map Undo", () => {
  it("supports Inventory Undo & Redo history cleanly", () => {
    let state: InventoryHistoryState = { past: [], future: [] };
    state = pushInventoryHistory(state, {
      id: "e1",
      action: "consume",
      label: "Pakai 1× Potion of Healing",
      before: SAMPLE_POTION,
      after: { ...SAMPLE_POTION, quantity: 1 },
    });
    expect(state.past).toHaveLength(1);
    expect(state.future).toHaveLength(0);

    const undone = undoInventoryHistory(state);
    expect(undone.entry?.before.quantity).toBe(2);
    expect(undone.nextHistory.past).toHaveLength(0);
    expect(undone.nextHistory.future).toHaveLength(1);

    const redone = redoInventoryHistory(undone.nextHistory);
    expect(redone.entry?.after?.quantity).toBe(1);
    expect(redone.nextHistory.past).toHaveLength(1);
    expect(redone.nextHistory.future).toHaveLength(0);
  });

  it("shows Pakai button only for consumables, potions, and ammunition (never weapons/armor)", () => {
    expect(isUsableInventoryItem({ category: "consumable", name: "Potion of Healing" })).toBe(true);
    expect(isUsableInventoryItem({ category: "gear", name: "Arrows" })).toBe(true);
    expect(isUsableInventoryItem({ category: "gear", name: "Crossbow Bolts" })).toBe(true);
    expect(isUsableInventoryItem({ category: "weapon", name: "Longbow" })).toBe(false);
    expect(isUsableInventoryItem({ category: "armor", name: "Chain Mail" })).toBe(false);
    expect(isUsableInventoryItem({ category: "shield", name: "Shield" })).toBe(false);
  });

  it("exposes the complete SRD Weapons, Ammunition packs, Armor & Shield catalog in Senjata & Armor tab", () => {
    const names = new Set(SRD_ARMORY_SHOP_ITEMS.map((i) => i.name.id));

    // Key SRD Melee & Ranged Weapons
    for (const expected of [
      "Dagger",
      "Shortsword",
      "Rapier",
      "Scimitar",
      "Longsword",
      "Greatsword",
      "Battleaxe",
      "Greataxe",
      "Handaxe",
      "Javelin",
      "Spear",
      "Mace",
      "Warhammer",
      "Quarterstaff",
      "Shortbow",
      "Longbow",
      "Light Crossbow",
      "Heavy Crossbow",
      "Hand Crossbow",
      "Dart",
      "Sling",
      "Blowgun",
    ]) {
      expect(names.has(expected)).toBe(true);
    }

    // All 4 SRD Ammunition Packs with exact pack counts
    expect(findSrdArmoryShopItemById("srd-ammo-arrows-20")?.packQuantity).toBe(20);
    expect(findSrdArmoryShopItemById("srd-ammo-crossbow-bolts-20")?.packQuantity).toBe(20);
    expect(findSrdArmoryShopItemById("srd-ammo-sling-bullets-20")?.packQuantity).toBe(20);
    expect(findSrdArmoryShopItemById("srd-ammo-blowgun-needles-50")?.packQuantity).toBe(50);

    // All 13 SRD Armors & Shield
    for (const expectedArmor of [
      "Padded Armor",
      "Leather Armor",
      "Studded Leather Armor",
      "Hide Armor",
      "Chain Shirt",
      "Scale Mail",
      "Breastplate",
      "Half Plate",
      "Ring Mail",
      "Chain Mail",
      "Splint Armor",
      "Plate Armor",
      "Shield",
    ]) {
      expect(names.has(expectedArmor)).toBe(true);
    }

    // Merging with an existing village shop adds all armory items without duplicating
    const baseShop = VILLAGE_SHOPS[0]!;
    const merged = mergeShopWithSrdArmory(baseShop);
    const armoryCount = merged.items.filter((i) => i.group === "armory").length;
    expect(armoryCount).toBe(SRD_ARMORY_SHOP_ITEMS.length);
    const mergedAgain = mergeShopWithSrdArmory(merged);
    expect(mergedAgain.items.length).toBe(merged.items.length);
  });
});
