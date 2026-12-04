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

/**
 * Throws when a Supabase query errors or returns an empty array so Next.js `unstable_cache`
 * NEVER poisons the 1-hour cache with empty or failed results.
 */
function assertNonEmptySrdRows<T>(
  label: string,
  data: T[] | null,
  error: { message: string } | null,
): T[] {
  if (error) {
    throw new Error(`[SRD cache:${label}] ${error.message}`);
  }
  if (!data || data.length === 0) {
    throw new Error(`[SRD cache:${label}] Empty result set (skipping cache)`);
  }
  return data;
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

export function getCachedSrdItems(rulesetId?: string): Promise<ItemRow[]> {
  return safeSrdCacheRead(() => _cachedSrdItems(rulesetId));
}

export function getCachedSrdSpells(rulesetId?: string): Promise<SpellRow[]> {
  return safeSrdCacheRead(() => _cachedSrdSpells(rulesetId));
}

export function getCachedSrdOfficialMonsters(): Promise<MonsterRow[]> {
  return safeSrdCacheRead(() => _cachedSrdOfficialMonsters());
}
