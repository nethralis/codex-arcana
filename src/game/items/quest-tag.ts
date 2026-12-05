import type { ItemRow } from "@/types/database";
import { isUnpackablePack } from "./equipment-packs";

export const QUEST_ITEM_PROPERTY = "Quest";

/**
 * Checks whether an inventory row was granted as a story/NPC Quest item
 * (keeps its true D&D category such as Gear, Consumable, Weapon, or Treasure).
 */
export function isQuestInventoryItem(item: {
  properties?: string[] | null;
  description?: string | null;
}): boolean {
  if (
    Array.isArray(item.properties) &&
    item.properties.some((p) => p.trim().toLowerCase() === "quest")
  ) {
    return true;
  }
  const desc = (item.description ?? "").trim();
  return desc.startsWith("[Quest]") || desc.includes("(Item Quest)");
}

export type SrdModalCategoryTab =
  | "all"
  | "weapon"
  | "armor_shield"
  | "pack"
  | "ammo_gear"
  | "consumable"
  | "tool";

export const SRD_MODAL_CATEGORY_TABS: {
  id: SrdModalCategoryTab;
  label: string;
}[] = [
  { id: "all", label: "Semua" },
  { id: "weapon", label: "Senjata" },
  { id: "armor_shield", label: "Zirah & Perisai" },
  { id: "pack", label: "Paket" },
  { id: "ammo_gear", label: "Amunisi & Gear" },
  { id: "consumable", label: "Ramuan / Habis Pakai" },
  { id: "tool", label: "Alat" },
];

export function matchesSrdModalCategory(
  item: Pick<ItemRow, "name" | "category">,
  tab: SrdModalCategoryTab,
): boolean {
  if (tab === "all") return true;
  if (tab === "weapon") return item.category === "weapon";
  if (tab === "armor_shield") {
    return item.category === "armor" || item.category === "shield";
  }
  if (tab === "pack") return isUnpackablePack(item.name);
  if (tab === "consumable") return item.category === "consumable";
  if (tab === "tool") return item.category === "tool";
  if (tab === "ammo_gear") {
    return (
      (item.category === "gear" ||
        item.category === "treasure" ||
        item.category === "magic") &&
      !isUnpackablePack(item.name)
    );
  }
  return true;
}
