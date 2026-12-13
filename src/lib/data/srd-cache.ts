import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type {
  BackgroundRow,
  ClassRow,
  Database,
  ItemRow,
  MonsterRow,
  SpeciesRow,
  SpellRow,
  SubclassRow,
} from "@/types/database";
import { getPublicSupabaseEnv } from "@/lib/env";
import { SERVER_QUERY_TIMEOUT_MS } from "@/lib/supabase/server";
import { mergeEssentialSrdItems } from "@/game/items/essential-srd-items";
import { assertNonEmptySrdRows } from "./srd-cache-guard";

const SRD_REVALIDATE_SECONDS = 3600; // 1 hour cache for static SRD D&D reference tables

/**
 * Cookie-free Supabase client strictly for reading immutable official SRD reference rows
 * inside `unstable_cache` (Next.js forbids calling `cookies()` inside `unstable_cache`).
 * Prefers service role key on server when configured so RLS/role quirks never yield empty arrays.
 */
function createSrdReadClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || anonKey;
  return createClient<Database>(url, key, {
    global: {
      fetch: (input, init) => {
        const timeoutSignal = AbortSignal.timeout(SERVER_QUERY_TIMEOUT_MS);
        const signal =
          init?.signal && typeof AbortSignal.any === "function"
            ? AbortSignal.any([init.signal, timeoutSignal])
            : timeoutSignal;
        return fetch(input, { ...init, signal });
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

const _cachedSrdSpecies = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<SpeciesRow[]> => {
    const supabase = createSrdReadClient();
    const { data, error } = await supabase
      .from("species")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return assertNonEmptySrdRows("species", data, error);
  },
  ["srd-v2-species"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdClasses = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<ClassRow[]> => {
    const supabase = createSrdReadClient();
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return assertNonEmptySrdRows("classes", data, error);
  },
  ["srd-v2-classes"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdSubclasses = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<SubclassRow[]> => {
    const supabase = createSrdReadClient();
    const { data, error } = await supabase
      .from("subclasses")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return assertNonEmptySrdRows("subclasses", data, error);
  },
  ["srd-v2-subclasses"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdBackgrounds = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<BackgroundRow[]> => {
    const supabase = createSrdReadClient();
    const { data, error } = await supabase
      .from("backgrounds")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return assertNonEmptySrdRows("backgrounds", data, error);
  },
  ["srd-v2-backgrounds"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdItems = unstable_cache(
  async (rulesetId?: string): Promise<ItemRow[]> => {
    const supabase = createSrdReadClient();
    let query = supabase.from("items").select("*");
    if (rulesetId) {
      query = query.eq("ruleset_id", rulesetId);
    }
    const { data, error } = await query.order("category").order("name");
    return assertNonEmptySrdRows("items", data, error);
  },
  ["srd-v2-items"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdSpells = unstable_cache(
  async (rulesetId?: string): Promise<SpellRow[]> => {
    const supabase = createSrdReadClient();
    let query = supabase.from("spells").select("*");
    if (rulesetId) {
      query = query.eq("ruleset_id", rulesetId);
    }
    const { data, error } = await query.order("level").order("name");
    return assertNonEmptySrdRows("spells", data, error);
  },
  ["srd-v2-spells"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

const _cachedSrdOfficialMonsters = unstable_cache(
  async (): Promise<MonsterRow[]> => {
    const supabase = createSrdReadClient();
    const { data, error } = await supabase
      .from("monsters")
      .select("*")
      .is("owner_id", null)
      .order("challenge_rating", { ascending: true })
      .order("name", { ascending: true });
    return assertNonEmptySrdRows("monsters", data, error);
  },
  ["srd-v2-official-monsters"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

async function safeSrdCacheRead<T>(fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn();
  } catch (err) {
    console.error(err);
    return [];
  }
}

export function getCachedSrdSpecies(rulesetId = "dnd5e-2024"): Promise<SpeciesRow[]> {
  return safeSrdCacheRead(() => _cachedSrdSpecies(rulesetId));
}

export function getCachedSrdClasses(rulesetId = "dnd5e-2024"): Promise<ClassRow[]> {
  return safeSrdCacheRead(() => _cachedSrdClasses(rulesetId));
}

export function getCachedSrdSubclasses(rulesetId = "dnd5e-2024"): Promise<SubclassRow[]> {
  return safeSrdCacheRead(() => _cachedSrdSubclasses(rulesetId));
}

export function getCachedSrdBackgrounds(rulesetId = "dnd5e-2024"): Promise<BackgroundRow[]> {
  return safeSrdCacheRead(() => _cachedSrdBackgrounds(rulesetId));
}

export async function getCachedSrdItems(rulesetId?: string): Promise<ItemRow[]> {
  const rows = await safeSrdCacheRead(() => _cachedSrdItems(rulesetId));
  return mergeEssentialSrdItems(rows, rulesetId ?? "dnd5e-2024");
}

async function fetchLiveHomebrewSpells(rulesetId?: string): Promise<SpellRow[]> {
  try {
    const supabase = createSrdReadClient();
    let query = supabase
      .from("spells")
      .select("*")
      .eq("source_id", "homebrew");
    if (rulesetId) {
      query = query.eq("ruleset_id", rulesetId);
    }
    const { data, error } = await query.order("level").order("name");
    if (error) {
      console.error("[srd-cache] homebrew spells query failed:", error.message);
      return [];
    }
    return data ?? [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

export async function getCachedSrdSpells(rulesetId?: string): Promise<SpellRow[]> {
  const [cachedRows, homebrewRows] = await Promise.all([
    safeSrdCacheRead(() => _cachedSrdSpells(rulesetId)),
    fetchLiveHomebrewSpells(rulesetId),
  ]);
  if (homebrewRows.length === 0) return cachedRows;

  // Keep official SRD rows from cache and overlay fresh live homebrew rows (0ms delay on create/delete)
  const merged = new Map<string, SpellRow>();
  for (const sp of cachedRows) {
    if (sp.source_id !== "homebrew") {
      merged.set(sp.id, sp);
    }
  }
  for (const hb of homebrewRows) {
    merged.set(hb.id, hb);
  }
  return Array.from(merged.values()).sort(
    (a, b) => a.level - b.level || a.name.localeCompare(b.name),
  );
}

export function getCachedSrdOfficialMonsters(): Promise<MonsterRow[]> {
  return safeSrdCacheRead(() => _cachedSrdOfficialMonsters());
}
