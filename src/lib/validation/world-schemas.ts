import { z } from "zod";

export const WORLD_LOCATION_TYPE_VALUES = [
  "continent",
  "kingdom",
  "region",
  "city",
  "town",
  "village",
  "dungeon",
  "tavern",
  "landmark",
  "wilderness",
  "plane",
] as const;

export const WORLD_FACTION_STANDING_VALUES = [
  "allied",
  "friendly",
  "neutral",
  "wary",
  "hostile",
] as const;

export const WORLD_NPC_DISPOSITION_VALUES = [
  "ally",
  "friendly",
  "neutral",
  "suspicious",
  "hostile",
  "deceased",
] as const;

export const WORLD_QUEST_STATUS_VALUES = [
  "available",
  "active",
  "completed",
  "failed",
] as const;

export const WORLD_QUEST_PRIORITY_VALUES = [
  "main",
  "side",
  "personal",
  "urgent",
] as const;

export const updateLocationSchema = z.object({
  locationId: z.string().uuid(),
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "Nama lokasi wajib diisi").max(140),
  locationType: z.enum(WORLD_LOCATION_TYPE_VALUES),
  parentLocationId: z.string().uuid().nullable().optional(),
  summary: z.string().trim().max(4000).default(""),
  lore: z.string().trim().max(20000).default(""),
  isVisibleToPlayers: z.boolean().optional(),
  isDmOnly: z.boolean().optional(),
});

export const updateFactionSchema = z.object({
  factionId: z.string().uuid(),
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "Nama fraksi wajib diisi").max(140),
  headquartersLocationId: z.string().uuid().nullable().optional(),
  alignment: z.string().trim().max(40).default(""),
  standing: z.enum(WORLD_FACTION_STANDING_VALUES).default("neutral"),
  goals: z.string().trim().max(4000).default(""),
  description: z.string().trim().max(12000).default(""),
  isVisibleToPlayers: z.boolean().optional(),
  isDmOnly: z.boolean().optional(),
});

export const updateNpcSchema = z.object({
  npcId: z.string().uuid(),
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "Nama NPC wajib diisi").max(120),
  titleRole: z.string().trim().max(120).default(""),
  species: z.string().trim().max(60).default(""),
  alignment: z.string().trim().max(40).default(""),
  disposition: z.enum(WORLD_NPC_DISPOSITION_VALUES).default("neutral"),
  locationId: z.string().uuid().nullable().optional(),
  factionId: z.string().uuid().nullable().optional(),
  appearance: z.string().trim().max(2000).default(""),
  personality: z.string().trim().max(2000).default(""),
  motivation: z.string().trim().max(2000).default(""),
  portraitUrl: z.string().trim().max(1000).nullable().optional(),
  isVisibleToPlayers: z.boolean().optional(),
  isDmOnly: z.boolean().optional(),
  dmSecrets: z.string().trim().max(20000).optional(),
  dmPlotHooks: z.string().trim().max(10000).optional(),
  dmStatblockNotes: z.string().trim().max(4000).optional(),
});

export const updateQuestSchema = z.object({
  questId: z.string().uuid(),
  campaignId: z.string().uuid(),
  title: z.string().trim().min(1, "Judul quest wajib diisi").max(160),
  summary: z.string().trim().max(8000).default(""),
  status: z.enum(WORLD_QUEST_STATUS_VALUES).default("active"),
  priority: z.enum(WORLD_QUEST_PRIORITY_VALUES).default("main"),
  rewardSummary: z.string().trim().max(1000).default(""),
  questGiverNpcId: z.string().uuid().nullable().optional(),
  locationId: z.string().uuid().nullable().optional(),
  isVisibleToPlayers: z.boolean().optional(),
  isDmOnly: z.boolean().optional(),
});

export const pinLocationSchema = z.object({
  locationId: z.string().uuid(),
  mapX: z.number().min(0).max(100).nullable(),
  mapY: z.number().min(0).max(100).nullable(),
});

/** Resolves DB `is_dm_only` boolean from either `isVisibleToPlayers` or `isDmOnly`. */
export function resolveIsDmOnly(input: {
  isVisibleToPlayers?: boolean;
  isDmOnly?: boolean;
}): boolean {
  if (typeof input.isVisibleToPlayers === "boolean") {
    return !input.isVisibleToPlayers;
  }
  return Boolean(input.isDmOnly);
}

/** Computes clamped `(x%, y%)` coordinates relative to a map surface DOMRect (works accurately at any zoom/pan). */
export function computeRelativeMapPercent(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): { mapX: number; mapY: number } {
  const safeW = rect.width > 0 ? rect.width : 1;
  const safeH = rect.height > 0 ? rect.height : 1;
  const rawX = ((clientX - rect.left) / safeW) * 100;
  const rawY = ((clientY - rect.top) / safeH) * 100;
  return {
    mapX: Number(Math.min(98, Math.max(2, rawX)).toFixed(2)),
    mapY: Number(Math.min(98, Math.max(2, rawY)).toFixed(2)),
  };
}
