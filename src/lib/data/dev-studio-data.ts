import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import type {
  GlobalAssetRow,
  GlobalRacePortraitRow,
  ItemRow,
  MonsterRow,
  SpeciesRow,
  SpellRow,
} from "@/types/database";

export async function getGlobalRacePortraits(): Promise<GlobalRacePortraitRow[]> {
  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("global_race_portraits")
      .select("*")
      .eq("is_active", true)
      .order("species_slug", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getGlobalAssetsCatalog(): Promise<GlobalAssetRow[]> {
  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("global_assets")
      .select("*")
      .order("category", { ascending: true })
      .order("biome", { ascending: true })
      .order("title", { ascending: true });
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export interface DevStudioWorkspaceData {
  racePortraits: GlobalRacePortraitRow[];
  globalAssets: GlobalAssetRow[];
  items: ItemRow[];
  monsters: MonsterRow[];
  spells: SpellRow[];
  species: Pick<SpeciesRow, "slug" | "name">[];
  defaultRulesetId: string;
}

export async function getDevStudioWorkspaceData(): Promise<DevStudioWorkspaceData> {
  const admin = createAdminSupabaseClient();

  const [
    portraitsRes,
    assetsRes,
    itemsRes,
    monstersRes,
    spellsRes,
    speciesRes,
  ] = await Promise.all([
    admin
      .from("global_race_portraits")
      .select("*")
      .order("species_slug", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("global_assets")
      .select("*")
      .order("category", { ascending: true })
      .order("biome", { ascending: true })
      .order("title", { ascending: true }),
    admin
      .from("items")
      .select("*")
      .order("category", { ascending: true })
      .order("name", { ascending: true })
      .limit(500),
    admin
      .from("monsters")
      .select("*")
      .order("challenge_rating", { ascending: true })
      .order("name", { ascending: true })
      .limit(400),
    admin
      .from("spells")
      .select("*")
      .order("level", { ascending: true })
      .order("name", { ascending: true })
      .limit(500),
    admin
      .from("species")
      .select("slug, name")
      .eq("ruleset_id", "dnd5e-2024")
      .order("name", { ascending: true }),
  ]);

  // Deduplicate species by slug
  const seenSlugs = new Set<string>();
  const speciesList: Pick<SpeciesRow, "slug" | "name">[] = [];
  for (const sp of speciesRes.data ?? []) {
    if (!seenSlugs.has(sp.slug)) {
      seenSlugs.add(sp.slug);
      speciesList.push(sp);
    }
  }

  return {
    racePortraits: portraitsRes.error ? [] : (portraitsRes.data ?? []),
    globalAssets: assetsRes.error ? [] : (assetsRes.data ?? []),
    items: itemsRes.data ?? [],
    monsters: monstersRes.data ?? [],
    spells: spellsRes.data ?? [],
    species: speciesList,
    defaultRulesetId: "dnd5e-2024",
  };
}
