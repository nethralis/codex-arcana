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
 * Cookie-free public anon client strictly for reading immutable official SRD reference rows
 * inside `unstable_cache` (Next.js forbids calling `cookies()` inside `unstable_cache`).
 */
function createPublicSrdReadClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  return createClient<Database>(url, anonKey, {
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

export const getCachedSrdSpecies = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<SpeciesRow[]> => {
    const supabase = createPublicSrdReadClient();
    const { data } = await supabase
      .from("species")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return data ?? [];
  },
  ["srd-species"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

export const getCachedSrdClasses = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<ClassRow[]> => {
    const supabase = createPublicSrdReadClient();
    const { data } = await supabase
      .from("classes")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return data ?? [];
  },
  ["srd-classes"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

export const getCachedSrdSubclasses = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<SubclassRow[]> => {
    const supabase = createPublicSrdReadClient();
    const { data } = await supabase
      .from("subclasses")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return data ?? [];
  },
  ["srd-subclasses"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

export const getCachedSrdBackgrounds = unstable_cache(
  async (rulesetId = "dnd5e-2024"): Promise<BackgroundRow[]> => {
    const supabase = createPublicSrdReadClient();
    const { data } = await supabase
      .from("backgrounds")
      .select("*")
      .eq("ruleset_id", rulesetId)
      .order("name");
    return data ?? [];
  },
  ["srd-backgrounds"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

export const getCachedSrdItems = unstable_cache(
  async (rulesetId?: string): Promise<ItemRow[]> => {
    const supabase = createPublicSrdReadClient();
    let query = supabase.from("items").select("*");
    if (rulesetId) {
      query = query.eq("ruleset_id", rulesetId);
    }
    const { data } = await query.order("category").order("name");
    return data ?? [];
  },
  ["srd-items"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

export const getCachedSrdSpells = unstable_cache(
  async (rulesetId?: string): Promise<SpellRow[]> => {
    const supabase = createPublicSrdReadClient();
    let query = supabase.from("spells").select("*");
    if (rulesetId) {
      query = query.eq("ruleset_id", rulesetId);
    }
    const { data } = await query.order("level").order("name");
    return data ?? [];
  },
  ["srd-spells"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);

/**
 * Caches ONLY official static SRD monsters (`owner_id IS NULL`).
 * User-created custom monsters are queried separately per authenticated user and merged.
 */
export const getCachedSrdOfficialMonsters = unstable_cache(
  async (): Promise<MonsterRow[]> => {
    const supabase = createPublicSrdReadClient();
    const { data } = await supabase
      .from("monsters")
      .select("*")
      .is("owner_id", null)
      .order("challenge_rating", { ascending: true })
      .order("name", { ascending: true });
    return data ?? [];
  },
  ["srd-official-monsters"],
  { revalidate: SRD_REVALIDATE_SECONDS, tags: ["srd-reference"] },
);
