import { BUILTIN_ASSETS } from "@/game/adventures/custom-story";
import { MONSTER_SPRITE_GALLERY } from "@/components/monsters/monster-sprites";

export type AssetGalleryTabKey =
  | "battle_map"
  | "scene"
  | "world_map"
  | "token"
  | "item";

export type AssetBiome =
  | "Dungeon"
  | "Gunung Api"
  | "Hutan"
  | "Kota"
  | "Pesisir"
  | "Tavern"
  | "Peta Dunia"
  | "Token Monster"
  | "Token NPC"
  | "Item & Loot";

export interface CatalogAssetEntry {
  label: string;
  url: string;
  category: AssetGalleryTabKey;
  biome: AssetBiome;
  isPixel?: boolean;
}

/** Strict 90-degree Top-Down Battle Maps designed for 16x9 tactical combat grids. */
export const TOP_DOWN_BATTLE_MAPS: CatalogAssetEntry[] = [
  {
    label: "Ruang Makam Batu (Top-Down)",
    url: "/battle-maps/dungeon-stone-crypt.jpg",
    category: "battle_map",
    biome: "Dungeon",
  },
  {
    label: "Jembatan Lava Basalt (Top-Down)",
    url: "/battle-maps/gunung-lava-bridge.jpg",
    category: "battle_map",
    biome: "Gunung Api",
  },
  {
    label: "Lapangan Hutan Pinus (Top-Down)",
    url: "/battle-maps/hutan-pine-clearing.jpg",
    category: "battle_map",
    biome: "Hutan",
  },
  {
    label: "Alun-Alun Kota Batu (Top-Down)",
    url: "/battle-maps/kota-cobble-square.jpg",
    category: "battle_map",
    biome: "Kota",
  },
  {
    label: "Dermaga Pelabuhan Kayu (Top-Down)",
    url: "/battle-maps/pesisir-harbor-dock.jpg",
    category: "battle_map",
    biome: "Pesisir",
  },
  {
    label: "Interior Kedai Lentera (Top-Down)",
    url: "/battle-maps/tavern-lantern-inn.jpg",
    category: "battle_map",
    biome: "Tavern",
  },
];

/** Atmospheric Location Illustrations (Scenery) for Story Guide & Live Handouts. */
export const SCENERY_LOCATION_ASSETS: CatalogAssetEntry[] = [
  {
    label: "Gerbang Makam Lembah",
    url: "/scenes/makam-gerbang.jpg",
    category: "scene",
    biome: "Dungeon",
  },
  {
    label: "Gerbang Tambang Basalt",
    url: "/scenes/bara-gerbang.jpg",
    category: "scene",
    biome: "Dungeon",
  },
  {
    label: "Lorong Relik & Kapel",
    url: "/scenes/makam-lorong.jpg",
    category: "scene",
    biome: "Dungeon",
  },
  {
    label: "Ruang Sarkofagus Boss",
    url: "/scenes/makam-boss.jpg",
    category: "scene",
    biome: "Dungeon",
  },
  {
    label: "Ruang Sel Dasar Mercusuar",
    url: "/scenes/mercusuar-sel.jpg",
    category: "scene",
    biome: "Dungeon",
  },
  {
    label: "Aula Basalt Khaz-Raka",
    url: "/scenes/bara-aula.jpg",
    category: "scene",
    biome: "Gunung Api",
  },
  {
    label: "Jembatan Rantai Lava",
    url: "/scenes/bara-jembatan.jpg",
    category: "scene",
    biome: "Gunung Api",
  },
  {
    label: "Kawah Sarang Naga",
    url: "/scenes/bara-boss.jpg",
    category: "scene",
    biome: "Gunung Api",
  },
  {
    label: "Hutan Hangus Abu",
    url: "/scenes/bara-hutan.jpg",
    category: "scene",
    biome: "Hutan",
  },
  {
    label: "Hutan Pinus Bukit Makam",
    url: "/scenes/makam-hutan.jpg",
    category: "scene",
    biome: "Hutan",
  },
  {
    label: "Dermaga Tanjung Kelabu",
    url: "/scenes/mercusuar-dermaga.jpg",
    category: "scene",
    biome: "Pesisir",
  },
  {
    label: "Gua Pantai Air Surut",
    url: "/scenes/mercusuar-gua.jpg",
    category: "scene",
    biome: "Pesisir",
  },
  {
    label: "Puncak Lentera Mercusuar",
    url: "/scenes/mercusuar-boss.jpg",
    category: "scene",
    biome: "Pesisir",
  },
  {
    label: "Kedai Lentera Abu",
    url: "/scenes/makam-kedai.jpg",
    category: "scene",
    biome: "Tavern",
  },
];

/** Regional & World Atlas Maps. */
export const WORLD_MAP_ASSETS: CatalogAssetEntry[] = [
  {
    label: "Peta Desa & Makam Kelabu",
    url: "/maps/menara-obsidian.jpg",
    category: "world_map",
    biome: "Peta Dunia",
  },
  {
    label: "Peta Pegunungan Puncak Bara",
    url: "/maps/puncak-bara.jpg",
    category: "world_map",
    biome: "Peta Dunia",
  },
  {
    label: "Peta Tanjung & Mercusuar",
    url: "/maps/benteng-kabut-abu.jpg",
    category: "world_map",
    biome: "Peta Dunia",
  },
];

export function getTokenAssets(): CatalogAssetEntry[] {
  const monsters: CatalogAssetEntry[] = MONSTER_SPRITE_GALLERY.map((m) => ({
    label: m.label,
    url: m.url,
    category: "token",
    biome: "Token Monster",
    isPixel: m.url.startsWith("/sprites/"),
  }));
  const npcs: CatalogAssetEntry[] = BUILTIN_ASSETS.portraits.map((p) => ({
    label: p.label,
    url: p.url,
    category: "token",
    biome: "Token NPC",
    isPixel: false,
  }));
  return [...monsters, ...npcs];
}

export function getItemAssets(): CatalogAssetEntry[] {
  return BUILTIN_ASSETS.items.map((it) => ({
    label: it.label,
    url: it.url,
    category: "item",
    biome: "Item & Loot",
    isPixel: it.url.endsWith(".png"),
  }));
}

export function getCatalogAssetsForTab(
  tab: AssetGalleryTabKey,
): CatalogAssetEntry[] {
  switch (tab) {
    case "battle_map":
      return TOP_DOWN_BATTLE_MAPS;
    case "scene":
      return SCENERY_LOCATION_ASSETS;
    case "world_map":
      return WORLD_MAP_ASSETS;
    case "token":
      return getTokenAssets();
    case "item":
      return getItemAssets();
  }
}

export interface GroupedBiomeAssets {
  biome: AssetBiome;
  items: CatalogAssetEntry[];
}

/**
 * Groups assets cleanly by Biome/Theme (sorted A-Z) and sorts items alphabetically A-Z inside each group.
 */
export function groupAssetsByBiomeAlphabetical(
  assets: readonly CatalogAssetEntry[],
  opts?: { biomeFilter?: string; searchQuery?: string },
): GroupedBiomeAssets[] {
  const q = opts?.searchQuery?.trim().toLowerCase() ?? "";
  const biomeFilter = opts?.biomeFilter && opts.biomeFilter !== "ALL"
    ? opts.biomeFilter
    : null;

  const map = new Map<AssetBiome, CatalogAssetEntry[]>();
  for (const item of assets) {
    if (biomeFilter && item.biome !== biomeFilter) continue;
    if (
      q &&
      !item.label.toLowerCase().includes(q) &&
      !item.biome.toLowerCase().includes(q)
    ) {
      continue;
    }
    const list = map.get(item.biome) ?? [];
    list.push(item);
    map.set(item.biome, list);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b, "id"))
    .map(([biome, items]) => ({
      biome,
      items: [...items].sort((a, b) => a.label.localeCompare(b.label, "id")),
    }));
}

export function resolveDefaultGalleryTabForKind(
  kind: "scene" | "map" | "battle_map" | "portrait" | "monster" | "item",
): AssetGalleryTabKey {
  if (kind === "battle_map") return "battle_map";
  if (kind === "scene") return "scene";
  if (kind === "map") return "world_map";
  if (kind === "item") return "item";
  return "token";
}
