import { RPG_PORTRAIT_PRESETS } from "@/components/characters/appearance-types";
import {
  getCatalogAssetsForTab,
  type AssetGalleryTabKey,
} from "@/game/adventures/asset-catalog";

export function normalizeSeedUrl(url: string): string {
  return url.trim().replace(/[?&]v=\d+/g, "").replace(/\?$/, "").toLowerCase();
}

export interface BuiltinRacePortraitSeedRow {
  species_slug: string;
  gender: "masculine" | "feminine" | "androgynous";
  label: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

/**
 * Collects all 60 built-in HD race portrait presets from `RPG_PORTRAIT_PRESETS`
 * into idempotent DB rows for `global_race_portraits`.
 */
export function buildBuiltinRacePortraitSeedRows(): BuiltinRacePortraitSeedRow[] {
  const seen = new Set<string>();
  const perSpeciesOrder = new Map<string, number>();
  const rows: BuiltinRacePortraitSeedRow[] = [];

  for (const preset of RPG_PORTRAIT_PRESETS) {
    const slug = preset.speciesSlug.toLowerCase().trim();
    const key = `${slug}::${normalizeSeedUrl(preset.src)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const sortOrder = perSpeciesOrder.get(slug) ?? 0;
    perSpeciesOrder.set(slug, sortOrder + 1);

    rows.push({
      species_slug: slug,
      gender: preset.gender,
      label: preset.label,
      image_url: preset.src,
      sort_order: sortOrder,
      is_active: true,
    });
  }

  return rows;
}

export interface BuiltinGlobalAssetSeedRow {
  title: string;
  category: AssetGalleryTabKey;
  biome: string;
  image_url: string;
  tags: string[];
}

const SEED_GALLERY_TABS: readonly AssetGalleryTabKey[] = [
  "battle_map",
  "scene",
  "world_map",
  "token",
  "item",
];

/**
 * Collects all built-in Battle Map, Scenery, World Map, Monster/NPC Token,
 * and Item Gallery assets into idempotent DB rows for `global_assets`.
 */
export function buildBuiltinGlobalAssetSeedRows(): BuiltinGlobalAssetSeedRow[] {
  const seen = new Set<string>();
  const rows: BuiltinGlobalAssetSeedRow[] = [];

  for (const tab of SEED_GALLERY_TABS) {
    const entries = getCatalogAssetsForTab(tab);
    for (const entry of entries) {
      const key = `${tab}::${normalizeSeedUrl(entry.url)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      rows.push({
        title: entry.label,
        category: tab,
        biome: entry.biome || "Umum",
        image_url: entry.url,
        tags: [entry.biome.toLowerCase(), tab],
      });
    }
  }

  return rows;
}

/** Filters out portrait seeds that already exist in DB (matches normalized `species_slug::url` without `?v=`). */
export function filterMissingSeedPortraits(
  existing: ReadonlyArray<{ species_slug: string; image_url: string }>,
  candidates: readonly BuiltinRacePortraitSeedRow[],
): BuiltinRacePortraitSeedRow[] {
  const existingKeys = new Set(
    existing.map(
      (row) => `${row.species_slug.toLowerCase().trim()}::${normalizeSeedUrl(row.image_url)}`,
    ),
  );
  return candidates.filter(
    (c) => !existingKeys.has(`${c.species_slug}::${normalizeSeedUrl(c.image_url)}`),
  );
}

/** Filters out asset seeds that already exist in DB (matches normalized `category::url` without `?v=`). */
export function filterMissingSeedAssets(
  existing: ReadonlyArray<{ category: string; image_url: string }>,
  candidates: readonly BuiltinGlobalAssetSeedRow[],
): BuiltinGlobalAssetSeedRow[] {
  const existingKeys = new Set(
    existing.map(
      (row) => `${row.category.toLowerCase().trim()}::${normalizeSeedUrl(row.image_url)}`,
    ),
  );
  return candidates.filter(
    (c) => !existingKeys.has(`${c.category}::${normalizeSeedUrl(c.image_url)}`),
  );
}
