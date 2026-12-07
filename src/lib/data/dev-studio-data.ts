import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { isMasterDevEmail } from "@/lib/auth/dev-admin";
import {
  buildBuiltinGlobalAssetSeedRows,
  buildBuiltinRacePortraitSeedRows,
} from "./dev-studio-seeds";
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

export interface DevAccessUserRow {
  id: string;
  email: string | null;
  displayName: string;
  isDev: boolean;
  isMasterDev: boolean;
  createdAt: string;
}

export interface DevStudioWorkspaceData {
  racePortraits: GlobalRacePortraitRow[];
  globalAssets: GlobalAssetRow[];
  items: ItemRow[];
  monsters: MonsterRow[];
  spells: SpellRow[];
  species: Pick<SpeciesRow, "slug" | "name">[];
  devUsers: DevAccessUserRow[];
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

  let racePortraits: GlobalRacePortraitRow[] = portraitsRes.error
    ? []
    : (portraitsRes.data ?? []);
  let globalAssets: GlobalAssetRow[] = assetsRes.error
    ? []
    : (assetsRes.data ?? []);

  // Auto-seed all 60 built-in Race Portraits once when table is empty (idempotent)
  if (!portraitsRes.error && racePortraits.length === 0) {
    const seedRows = buildBuiltinRacePortraitSeedRows();
    if (seedRows.length > 0) {
      const { data: insertedPortraits } = await admin
        .from("global_race_portraits")
        .insert(seedRows)
        .select("*")
        .order("species_slug", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (insertedPortraits) {
        racePortraits = insertedPortraits;
      }
    }
  }

  // Auto-seed all built-in Gallery Assets once when table is empty (idempotent)
  if (!assetsRes.error && globalAssets.length === 0) {
    const seedAssetRows = buildBuiltinGlobalAssetSeedRows();
    if (seedAssetRows.length > 0) {
      const { data: insertedAssets } = await admin
        .from("global_assets")
        .insert(seedAssetRows)
        .select("*")
        .order("category", { ascending: true })
        .order("biome", { ascending: true })
        .order("title", { ascending: true });
      if (insertedAssets) {
        globalAssets = insertedAssets;
      }
    }
  }

  // Load profiles + auth emails for the "👥 Kelola Akses Dev" tab
  const [profilesRes, authUsersRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, display_name, is_dev, created_at")
      .order("created_at", { ascending: true })
      .limit(300),
    admin.auth.admin.listUsers({ page: 1, perPage: 300 }).catch(() => ({
      data: { users: [] as Array<{ id: string; email?: string | null; created_at?: string }> },
      error: null,
    })),
  ]);

  const emailByUserId = new Map<string, string | null>();
  for (const u of authUsersRes.data?.users ?? []) {
    emailByUserId.set(u.id, u.email ?? null);
  }

  const devUsers: DevAccessUserRow[] = (profilesRes.data ?? [])
    .map((p) => {
      const email = emailByUserId.get(p.id) ?? null;
      const isMaster = isMasterDevEmail(email);
      return {
        id: p.id,
        email,
        displayName:
          (p.display_name && p.display_name.trim()) ||
          email?.split("@")[0] ||
          "Pengguna",
        isDev: isMaster || Boolean((p as { is_dev?: boolean | null }).is_dev),
        isMasterDev: isMaster,
        createdAt: p.created_at,
      };
    })
    .sort((a, b) => {
      if (a.isMasterDev !== b.isMasterDev) return a.isMasterDev ? -1 : 1;
      if (a.isDev !== b.isDev) return a.isDev ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });

  return {
    racePortraits,
    globalAssets,
    items: itemsRes.data ?? [],
    monsters: monstersRes.data ?? [],
    spells: spellsRes.data ?? [],
    species: speciesList,
    devUsers,
    defaultRulesetId: "dnd5e-2024",
  };
}
