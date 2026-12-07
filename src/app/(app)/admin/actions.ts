"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isMasterDevEmail, requireDevAdminAction } from "@/lib/auth/dev-admin";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import {
  broadcastSystemAnnouncementServer,
  type SystemAnnouncementTone,
} from "@/lib/realtime/system-broadcast";
import { getPortraitsForSpecies } from "@/components/characters/appearance-types";
import {
  buildBuiltinGlobalAssetSeedRows,
  buildBuiltinRacePortraitSeedRows,
  filterMissingSeedAssets,
  filterMissingSeedPortraits,
} from "@/lib/data/dev-studio-seeds";
import type {
  GlobalAssetRow,
  GlobalRacePortraitRow,
  ItemCategory,
  ItemRarity,
  ItemRow,
  MonsterRow,
  SpellRow,
  SpellSchool,
} from "@/types/database";

export interface DevActionResult<T = undefined> {
  ok: boolean;
  status?: number;
  error?: string;
  data?: T;
}

function slugify(raw: string): string {
  return (
    raw
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || `entry-${Date.now()}`
  );
}

function stripCacheBuster(url: string): string {
  return url.replace(/[?&]v=\d+/g, "").replace(/\?$/, "");
}

function appendCacheBuster(url: string): string {
  const clean = stripCacheBuster(url.trim());
  if (!clean) return clean;
  const sep = clean.includes("?") ? "&" : "?";
  return `${clean}${sep}v=${Date.now()}`;
}

function revalidateGlobalCatalogPaths() {
  revalidatePath("/admin");
  revalidatePath("/characters");
  revalidatePath("/characters/new");
  revalidatePath("/combat");
  revalidatePath("/compendium");
  revalidatePath("/monsters");
  revalidatePath("/spells");
  revalidatePath("/campaigns");
  revalidatePath("/world");
  revalidatePath("/party");
}

// =============================================================================
// 0. Shared Supabase Storage Upload for Dev Studio (with cache-buster `?v=ts`)
// =============================================================================

export async function devUploadAssetImageAction(
  formData: FormData,
): Promise<DevActionResult<{ url: string; bucket: string; path: string }>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const file = formData.get("file");
  const folder = String(formData.get("folder") ?? "general")
    .replace(/[^a-z0-9_-]/gi, "")
    .toLowerCase();

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "File gambar tidak ditemukan atau kosong." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "Ukuran file maksimal 10 MB." };
  }

  const allowedMime = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
    "image/avif",
  ];
  if (file.type && !allowedMime.includes(file.type)) {
    return {
      ok: false,
      error: "Format gambar harus PNG, JPG, WEBP, GIF, atau AVIF.",
    };
  }

  const ext =
    file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const baseName = slugify(file.name.replace(/\.[^.]+$/, ""));
  const storagePath = `dev-studio/${folder}/${Date.now()}-${baseName}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminSupabaseClient();

  // Try dedicated `dev-assets` bucket first; auto-create or fallback cleanly to `world-maps` / `portraits`
  const candidateBuckets =
    folder === "portraits" || folder === "items" || folder === "monsters"
      ? ["dev-assets", "portraits", "world-maps"]
      : ["dev-assets", "world-maps", "portraits"];

  let lastError = "Gagal mengunggah ke Supabase Storage.";
  for (const bucket of candidateBuckets) {
    if (bucket === "dev-assets") {
      await admin.storage
        .createBucket("dev-assets", { public: true })
        .catch(() => null);
    }
    const { error } = await admin.storage
      .from(bucket)
      .upload(storagePath, buffer, {
        contentType: file.type || "image/png",
        upsert: true,
        cacheControl: "60",
      });
    if (!error) {
      const { data: pub } = admin.storage
        .from(bucket)
        .getPublicUrl(storagePath);
      return {
        ok: true,
        data: {
          url: appendCacheBuster(pub.publicUrl),
          bucket,
          path: storagePath,
        },
      };
    }
    lastError = error.message;
  }

  return { ok: false, error: lastError };
}

// =============================================================================
// 1. TAB 1: Portrait Ras (Character Creator) — Unlimited + Live Sync + Fallback
// =============================================================================

const racePortraitSchema = z.object({
  id: z.string().uuid().optional(),
  speciesSlug: z.string().trim().min(1).max(60),
  gender: z.enum(["masculine", "feminine", "androgynous"]).default("masculine"),
  label: z.string().trim().min(1, "Label portrait wajib diisi").max(120),
  imageUrl: z.string().trim().min(1, "URL/Gambar portrait wajib diisi").max(1200),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});

export async function devUpsertRacePortraitAction(
  input: z.input<typeof racePortraitSchema>,
): Promise<DevActionResult<{ portrait: GlobalRacePortraitRow; syncedCharacters: number }>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = racePortraitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data portrait tidak valid.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const versionedUrl = appendCacheBuster(d.imageUrl);
  let syncedCharacters = 0;

  if (d.id) {
    const { data: existing } = await admin
      .from("global_race_portraits")
      .select("id, image_url")
      .eq("id", d.id)
      .maybeSingle();

    const { data: updated, error } = await admin
      .from("global_race_portraits")
      .update({
        species_slug: d.speciesSlug.toLowerCase(),
        gender: d.gender,
        label: d.label,
        image_url: versionedUrl,
        sort_order: d.sortOrder,
        updated_at: new Date().toISOString(),
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error || !updated) {
      return { ok: false, error: error?.message ?? "Gagal memperbarui portrait." };
    }

    // Real-time player sync: update every character using the previous portrait URL!
    if (existing?.image_url) {
      const oldClean = stripCacheBuster(existing.image_url);
      const { data: matchedChars } = await admin
        .from("characters")
        .select("id, portrait_path")
        .or(`portrait_path.eq.${existing.image_url},portrait_path.like.${oldClean}%`);

      const charIds = (matchedChars ?? [])
        .filter((c) => c.portrait_path && stripCacheBuster(c.portrait_path) === oldClean)
        .map((c) => c.id);

      if (charIds.length > 0) {
        await admin
          .from("characters")
          .update({ portrait_path: versionedUrl })
          .in("id", charIds);
        syncedCharacters = charIds.length;
      }
    }

    revalidateGlobalCatalogPaths();
    return { ok: true, data: { portrait: updated, syncedCharacters } };
  }

  const { data: inserted, error } = await admin
    .from("global_race_portraits")
    .insert({
      species_slug: d.speciesSlug.toLowerCase(),
      gender: d.gender,
      label: d.label,
      image_url: versionedUrl,
      sort_order: d.sortOrder,
      is_active: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error || !inserted) {
    return { ok: false, error: error?.message ?? "Gagal menambahkan portrait." };
  }

  revalidateGlobalCatalogPaths();
  return { ok: true, data: { portrait: inserted, syncedCharacters: 0 } };
}

export async function devDeleteRacePortraitAction(
  id: string,
): Promise<DevActionResult<{ fallbackUrl: string; migratedCharacters: number }>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { data: target } = await admin
    .from("global_race_portraits")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!target) return { ok: false, error: "Portrait tidak ditemukan." };

  // Find Portrait #1 fallback for this species (other DB portrait first, else built-in preset #1)
  const { data: siblings } = await admin
    .from("global_race_portraits")
    .select("id, image_url")
    .eq("species_slug", target.species_slug)
    .eq("is_active", true)
    .neq("id", id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(1);

  const builtinGender =
    target.gender === "feminine" ? "feminine" : "masculine";
  const builtinFallback =
    getPortraitsForSpecies(target.species_slug, builtinGender)[0]?.src ??
    "/portraits/hd/human/Character1_face1.png";
  const fallbackUrl = siblings?.[0]?.image_url ?? builtinFallback;

  // Migrate any player characters using this deleted portrait so zero broken images ever occur!
  const oldClean = stripCacheBuster(target.image_url);
  const { data: affected } = await admin
    .from("characters")
    .select("id, portrait_path")
    .or(`portrait_path.eq.${target.image_url},portrait_path.like.${oldClean}%`);

  const affectedIds = (affected ?? [])
    .filter((c) => c.portrait_path && stripCacheBuster(c.portrait_path) === oldClean)
    .map((c) => c.id);

  if (affectedIds.length > 0) {
    await admin
      .from("characters")
      .update({ portrait_path: fallbackUrl })
      .in("id", affectedIds);
  }

  const { error } = await admin
    .from("global_race_portraits")
    .delete()
    .eq("id", id);

  if (error) return { ok: false, error: error.message };

  revalidateGlobalCatalogPaths();
  return {
    ok: true,
    data: { fallbackUrl, migratedCharacters: affectedIds.length },
  };
}

/**
 * Idempotently re-seeds any missing built-in Race Portraits (60 presets)
 * into `global_race_portraits` without duplicating existing records.
 */
export async function devSeedBuiltinPortraitsAction(): Promise<
  DevActionResult<{
    addedCount: number;
    totalCount: number;
    portraits: GlobalRacePortraitRow[];
  }>
> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { data: existing, error: fetchErr } = await admin
    .from("global_race_portraits")
    .select("species_slug, image_url");

  if (fetchErr) return { ok: false, error: fetchErr.message };

  const candidates = buildBuiltinRacePortraitSeedRows();
  const missing = filterMissingSeedPortraits(existing ?? [], candidates);

  if (missing.length > 0) {
    const { error: insertErr } = await admin
      .from("global_race_portraits")
      .insert(missing.map((m) => ({ ...m, created_by: auth.userId })));
    if (insertErr) return { ok: false, error: insertErr.message };
  }

  const { data: allRows, error: reloadErr } = await admin
    .from("global_race_portraits")
    .select("*")
    .order("species_slug", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (reloadErr) return { ok: false, error: reloadErr.message };

  revalidateGlobalCatalogPaths();
  return {
    ok: true,
    data: {
      addedCount: missing.length,
      totalCount: (allRows ?? []).length,
      portraits: allRows ?? [],
    },
  };
}

// =============================================================================
// 2. TAB 2: Ikon & Katalog Item Global CRUD
// =============================================================================

const ITEM_CATEGORIES = [
  "weapon",
  "armor",
  "shield",
  "gear",
  "tool",
  "consumable",
  "magic",
  "treasure",
  "custom",
] as const;

const ITEM_RARITIES = [
  "common",
  "uncommon",
  "rare",
  "very_rare",
  "legendary",
  "artifact",
] as const;

const globalItemSchema = z.object({
  id: z.string().uuid().optional(),
  rulesetId: z.string().trim().default("dnd5e-2024"),
  name: z.string().trim().min(1, "Nama item wajib diisi").max(140),
  category: z.enum(ITEM_CATEGORIES).default("gear"),
  rarity: z.enum(ITEM_RARITIES).default("common"),
  costGp: z.number().min(0).max(999999).default(0),
  weight: z.number().min(0).max(9999).default(0),
  damageDice: z.string().trim().max(40).nullable().optional(),
  damageType: z.string().trim().max(40).nullable().optional(),
  armorClassBase: z.number().int().min(0).max(30).nullable().optional(),
  magicBonus: z.number().int().min(-5).max(10).default(0),
  weaponRanged: z.boolean().default(false),
  weaponFinesse: z.boolean().default(false),
  properties: z.array(z.string().trim().min(1)).default([]),
  description: z.string().trim().max(4000).default(""),
  iconUrl: z.string().trim().max(1200).nullable().optional(),
});

export async function devUpsertGlobalItemAction(
  input: z.input<typeof globalItemSchema>,
): Promise<DevActionResult<ItemRow>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = globalItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data item tidak valid.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const cleanIcon = d.iconUrl?.trim() ? d.iconUrl.trim() : null;

  if (d.id) {
    const { data, error } = await admin
      .from("items")
      .update({
        name: d.name,
        category: d.category as ItemCategory,
        rarity: d.rarity as ItemRarity,
        cost_gp: d.costGp,
        weight: d.weight,
        damage_dice: d.damageDice || null,
        damage_type: d.damageType || null,
        armor_class_base: d.armorClassBase ?? null,
        magic_bonus: d.magicBonus,
        weapon_ranged: d.weaponRanged,
        weapon_finesse: d.weaponFinesse,
        properties: d.properties,
        description: d.description,
        icon_url: cleanIcon,
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Gagal memperbarui item." };
    }
    revalidateGlobalCatalogPaths();
    return { ok: true, data };
  }

  const baseSlug = slugify(d.name);
  const { data: dup } = await admin
    .from("items")
    .select("id")
    .eq("ruleset_id", d.rulesetId)
    .eq("slug", baseSlug)
    .maybeSingle();
  const finalSlug = dup ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const { data, error } = await admin
    .from("items")
    .insert({
      ruleset_id: d.rulesetId,
      slug: finalSlug,
      name: d.name,
      category: d.category as ItemCategory,
      rarity: d.rarity as ItemRarity,
      cost_gp: d.costGp,
      weight: d.weight,
      damage_dice: d.damageDice || null,
      damage_type: d.damageType || null,
      armor_class_base: d.armorClassBase ?? null,
      magic_bonus: d.magicBonus,
      weapon_ranged: d.weaponRanged,
      weapon_finesse: d.weaponFinesse,
      properties: d.properties,
      description: d.description,
      icon_url: cleanIcon,
      source_id: "srd-5.2",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal membuat item global." };
  }
  revalidateGlobalCatalogPaths();
  return { ok: true, data };
}

export async function devDeleteGlobalItemAction(
  id: string,
): Promise<DevActionResult> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("items").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateGlobalCatalogPaths();
  return { ok: true };
}

// =============================================================================
// 3. TAB 3: Galeri Aset Global CRUD
// =============================================================================

const globalAssetSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Nama aset wajib diisi").max(140),
  category: z.enum(["battle_map", "scene", "world_map", "token", "item"]),
  biome: z.string().trim().min(1).max(60).default("Umum"),
  imageUrl: z.string().trim().min(1, "Gambar aset wajib diisi").max(1200),
  tags: z.array(z.string().trim().min(1)).default([]),
});

export async function devUpsertGlobalAssetAction(
  input: z.input<typeof globalAssetSchema>,
): Promise<DevActionResult<GlobalAssetRow>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = globalAssetSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data aset tidak valid.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const versionedUrl = appendCacheBuster(d.imageUrl);

  if (d.id) {
    const { data, error } = await admin
      .from("global_assets")
      .update({
        title: d.title,
        category: d.category,
        biome: d.biome,
        image_url: versionedUrl,
        tags: d.tags,
        updated_at: new Date().toISOString(),
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Gagal memperbarui aset." };
    }
    revalidateGlobalCatalogPaths();
    return { ok: true, data };
  }

  const { data, error } = await admin
    .from("global_assets")
    .insert({
      title: d.title,
      category: d.category,
      biome: d.biome,
      image_url: versionedUrl,
      tags: d.tags,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal menambah aset global." };
  }
  revalidateGlobalCatalogPaths();
  return { ok: true, data };
}

export async function devDeleteGlobalAssetAction(
  id: string,
): Promise<DevActionResult> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("global_assets").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateGlobalCatalogPaths();
  return { ok: true };
}

/**
 * Idempotently re-seeds any missing built-in Gallery Assets (Battle Map Top-Down,
 * Scenery, World Map, Monster/NPC Tokens, Item Icons) into `global_assets`.
 */
export async function devSeedBuiltinAssetsAction(): Promise<
  DevActionResult<{
    addedCount: number;
    totalCount: number;
    assets: GlobalAssetRow[];
  }>
> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { data: existing, error: fetchErr } = await admin
    .from("global_assets")
    .select("category, image_url");

  if (fetchErr) return { ok: false, error: fetchErr.message };

  const candidates = buildBuiltinGlobalAssetSeedRows();
  const missing = filterMissingSeedAssets(existing ?? [], candidates);

  if (missing.length > 0) {
    const { error: insertErr } = await admin
      .from("global_assets")
      .insert(missing.map((m) => ({ ...m, created_by: auth.userId })));
    if (insertErr) return { ok: false, error: insertErr.message };
  }

  const { data: allRows, error: reloadErr } = await admin
    .from("global_assets")
    .select("*")
    .order("category", { ascending: true })
    .order("biome", { ascending: true })
    .order("title", { ascending: true });

  if (reloadErr) return { ok: false, error: reloadErr.message };

  revalidateGlobalCatalogPaths();
  return {
    ok: true,
    data: {
      addedCount: missing.length,
      totalCount: (allRows ?? []).length,
      assets: allRows ?? [],
    },
  };
}

// =============================================================================
// 4. TAB 4: Katalog Monster & Spell Global CRUD
// =============================================================================

const globalMonsterSchema = z.object({
  id: z.string().uuid().optional(),
  rulesetId: z.string().trim().default("dnd5e-2024"),
  name: z.string().trim().min(1, "Nama monster wajib diisi").max(140),
  size: z.string().trim().default("Medium"),
  creatureType: z.string().trim().default("Humanoid"),
  alignment: z.string().trim().default("Unaligned"),
  challengeRating: z.number().min(0).max(30).default(1),
  xp: z.number().int().min(0).max(500000).default(200),
  armorClass: z.number().int().min(1).max(30).default(12),
  hitPoints: z.number().int().min(1).max(2000).default(20),
  hitDice: z.string().trim().max(40).default("3d8+6"),
  speed: z.string().trim().max(80).default("30 ft."),
  str: z.number().int().min(1).max(30).default(10),
  dex: z.number().int().min(1).max(30).default(10),
  con: z.number().int().min(1).max(30).default(10),
  int: z.number().int().min(1).max(30).default(10),
  wis: z.number().int().min(1).max(30).default(10),
  cha: z.number().int().min(1).max(30).default(10),
  senses: z.string().trim().max(160).default("Passive Perception 10"),
  languages: z.string().trim().max(160).default("Common"),
  description: z.string().trim().max(4000).default(""),
  tokenImageUrl: z.string().trim().max(1200).nullable().optional(),
});

export async function devUpsertGlobalMonsterAction(
  input: z.input<typeof globalMonsterSchema>,
): Promise<DevActionResult<MonsterRow>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = globalMonsterSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data monster tidak valid.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const cleanToken = d.tokenImageUrl?.trim() ? d.tokenImageUrl.trim() : null;

  if (d.id) {
    const { data, error } = await admin
      .from("monsters")
      .update({
        name: d.name,
        size: d.size,
        creature_type: d.creatureType,
        alignment: d.alignment,
        challenge_rating: d.challengeRating,
        xp: d.xp,
        armor_class: d.armorClass,
        hit_points: d.hitPoints,
        hit_dice: d.hitDice,
        speed: d.speed,
        str: d.str,
        dex: d.dex,
        con: d.con,
        int: d.int,
        wis: d.wis,
        cha: d.cha,
        senses: d.senses,
        languages: d.languages,
        description: d.description,
        token_image_url: cleanToken,
        updated_at: new Date().toISOString(),
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Gagal memperbarui monster." };
    }
    revalidateGlobalCatalogPaths();
    return { ok: true, data };
  }

  const baseSlug = slugify(d.name);
  const { data: dup } = await admin
    .from("monsters")
    .select("id")
    .eq("ruleset_id", d.rulesetId)
    .eq("slug", baseSlug)
    .maybeSingle();
  const finalSlug = dup ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const { data, error } = await admin
    .from("monsters")
    .insert({
      ruleset_id: d.rulesetId,
      slug: finalSlug,
      name: d.name,
      size: d.size,
      creature_type: d.creatureType,
      alignment: d.alignment,
      challenge_rating: d.challengeRating,
      xp: d.xp,
      armor_class: d.armorClass,
      hit_points: d.hitPoints,
      hit_dice: d.hitDice,
      speed: d.speed,
      str: d.str,
      dex: d.dex,
      con: d.con,
      int: d.int,
      wis: d.wis,
      cha: d.cha,
      senses: d.senses,
      languages: d.languages,
      description: d.description,
      token_image_url: cleanToken,
      source_id: "srd-5.2",
      owner_id: null,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal membuat monster global." };
  }
  revalidateGlobalCatalogPaths();
  return { ok: true, data };
}

export async function devDeleteGlobalMonsterAction(
  id: string,
): Promise<DevActionResult> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("monsters").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateGlobalCatalogPaths();
  return { ok: true };
}

const SPELL_SCHOOLS = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
] as const;

const globalSpellSchema = z.object({
  id: z.string().uuid().optional(),
  rulesetId: z.string().trim().default("dnd5e-2024"),
  name: z.string().trim().min(1, "Nama spell wajib diisi").max(140),
  level: z.number().int().min(0).max(9).default(0),
  school: z.enum(SPELL_SCHOOLS).default("Evocation"),
  castingTime: z.string().trim().min(1).max(80).default("1 Action"),
  rangeText: z.string().trim().min(1).max(80).default("60 feet"),
  components: z.string().trim().max(120).default("V, S"),
  duration: z.string().trim().max(80).default("Instantaneous"),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  classes: z.array(z.string().trim().min(1)).default(["wizard"]),
  description: z.string().trim().min(1, "Deskripsi spell wajib diisi").max(8000),
  higherLevel: z.string().trim().max(2000).nullable().optional(),
});

export async function devUpsertGlobalSpellAction(
  input: z.input<typeof globalSpellSchema>,
): Promise<DevActionResult<SpellRow>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = globalSpellSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data spell tidak valid.",
    };
  }
  const d = parsed.data;
  const admin = createAdminSupabaseClient();

  if (d.id) {
    const { data, error } = await admin
      .from("spells")
      .update({
        name: d.name,
        level: d.level,
        school: d.school as SpellSchool,
        casting_time: d.castingTime,
        range_text: d.rangeText,
        components: d.components,
        duration: d.duration,
        concentration: d.concentration,
        ritual: d.ritual,
        classes: d.classes.map((c) => c.toLowerCase()),
        description: d.description,
        higher_level: d.higherLevel || null,
      })
      .eq("id", d.id)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Gagal memperbarui spell." };
    }
    revalidateGlobalCatalogPaths();
    return { ok: true, data };
  }

  const baseSlug = slugify(d.name);
  const { data: dup } = await admin
    .from("spells")
    .select("id")
    .eq("ruleset_id", d.rulesetId)
    .eq("slug", baseSlug)
    .maybeSingle();
  const finalSlug = dup ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const { data, error } = await admin
    .from("spells")
    .insert({
      ruleset_id: d.rulesetId,
      slug: finalSlug,
      name: d.name,
      level: d.level,
      school: d.school as SpellSchool,
      casting_time: d.castingTime,
      range_text: d.rangeText,
      components: d.components,
      duration: d.duration,
      concentration: d.concentration,
      ritual: d.ritual,
      classes: d.classes.map((c) => c.toLowerCase()),
      description: d.description,
      higher_level: d.higherLevel || null,
      source_id: "srd-5.2",
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal membuat spell global." };
  }
  revalidateGlobalCatalogPaths();
  return { ok: true, data };
}

export async function devDeleteGlobalSpellAction(
  id: string,
): Promise<DevActionResult> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const admin = createAdminSupabaseClient();
  const { error } = await admin.from("spells").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateGlobalCatalogPaths();
  return { ok: true };
}

// =============================================================================
// 6. GLOBAL SYSTEM ANNOUNCEMENT BROADCAST (UPDATE / MAINTENANCE BANNER)
// =============================================================================

const systemAnnouncementSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Pesan pengumuman minimal 2 karakter.")
    .max(320, "Pesan pengumuman maksimal 320 karakter."),
  tone: z.enum(["warning", "update", "info"]).default("warning"),
});

export async function devBroadcastSystemAnnouncementAction(input: {
  message: string;
  tone?: SystemAnnouncementTone;
}): Promise<DevActionResult<{ id: string }>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = systemAnnouncementSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Pesan pengumuman tidak valid.",
    };
  }

  const id = `announce-${Date.now()}`;
  const sent = await broadcastSystemAnnouncementServer({
    id,
    message: parsed.data.message,
    tone: parsed.data.tone,
    clear: false,
    createdAt: Date.now(),
  });

  if (!sent.ok) {
    return { ok: false, error: sent.error ?? "Gagal mengirim pengumuman." };
  }

  return { ok: true, data: { id } };
}

export async function devClearSystemAnnouncementAction(): Promise<DevActionResult> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const sent = await broadcastSystemAnnouncementServer({
    id: `clear-${Date.now()}`,
    message: "",
    tone: "info",
    clear: true,
    createdAt: Date.now(),
  });

  if (!sent.ok) {
    return { ok: false, error: sent.error ?? "Gagal menutup pengumuman." };
  }

  return { ok: true };
}

// =============================================================================
// 7. KELOLA AKSES DEV (GRANT / REVOKE `profiles.is_dev` WITH MASTER DEV LOCK)
// =============================================================================

const setDevRoleSchema = z.object({
  targetUserId: z.string().uuid("User ID tidak valid."),
  isDev: z.boolean(),
});

export async function devSetUserDevRoleAction(input: {
  targetUserId: string;
  isDev: boolean;
}): Promise<DevActionResult<{ targetUserId: string; isDev: boolean }>> {
  const auth = await requireDevAdminAction();
  if (!auth.ok) return { ok: false, status: auth.status, error: auth.error };

  const parsed = setDevRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Permintaan tidak valid.",
    };
  }

  const admin = createAdminSupabaseClient();
  const targetAuthRes = await admin.auth.admin
    .getUserById(parsed.data.targetUserId)
    .catch(() => ({ data: { user: null }, error: null }));

  const targetEmail = targetAuthRes.data?.user?.email ?? null;

  // Permanent Master Dev Protection: DEV_ADMIN_EMAILS accounts can NEVER be revoked!
  if (isMasterDevEmail(targetEmail) && !parsed.data.isDev) {
    return {
      ok: false,
      status: 403,
      error:
        "👑 Master Dev terkunci permanen (DEV_ADMIN_EMAILS) dan tidak dapat dicabut aksesnya oleh siapa pun.",
    };
  }

  const { error } = await admin
    .from("profiles")
    .update({ is_dev: parsed.data.isDev })
    .eq("id", parsed.data.targetUserId);

  if (error) {
    return {
      ok: false,
      error: error.message ?? "Gagal memperbarui akses Dev akun tersebut.",
    };
  }

  revalidatePath("/admin");
  return {
    ok: true,
    data: {
      targetUserId: parsed.data.targetUserId,
      isDev: parsed.data.isDev,
    },
  };
}
