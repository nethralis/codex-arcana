"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import {
  clampReputationTier,
  getReputationTierMeta,
} from "@/game/world/faction-reputation";
import {
  pinLocationSchema,
  resolveIsDmOnly,
  updateFactionSchema,
  updateLocationSchema,
  updateNpcSchema,
  updateQuestSchema,
} from "@/lib/validation/world-schemas";

async function requireWorldDmAccess(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  campaignId: string,
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: isDm, error } = await supabase.rpc("is_campaign_dm", {
    p_campaign_id: campaignId,
  });
  if (error || !isDm) {
    return {
      ok: false,
      error: "Hanya DM campaign yang memiliki izin mengubah data dunia.",
    };
  }
  return { ok: true, userId: user.id };
}

const locationSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "Location name is required").max(140),
  locationType: z.enum([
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
  ]),
  parentLocationId: z.string().uuid().nullable().optional(),
  summary: z.string().trim().max(4000).default(""),
  lore: z.string().trim().max(20000).default(""),
  mapX: z.number().min(0).max(100).nullable().optional(),
  mapY: z.number().min(0).max(100).nullable().optional(),
  isDmOnly: z.boolean().default(false),
});

export async function createLocationAction(input: z.infer<typeof locationSchema>) {
  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid location data" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const d = parsed.data;
  const { data, error } = await supabase
    .from("locations")
    .insert({
      campaign_id: d.campaignId,
      parent_location_id: d.parentLocationId ?? null,
      name: d.name,
      location_type: d.locationType,
      summary: d.summary,
      lore: d.lore,
      map_x: d.mapX ?? null,
      map_y: d.mapY ?? null,
      is_dm_only: d.isDmOnly,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { id: data.id };
}

export async function updateLocationAction(
  input: z.input<typeof updateLocationSchema>,
) {
  const parsed = updateLocationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data lokasi tidak valid.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const auth = await requireWorldDmAccess(supabase, d.campaignId);
  if (!auth.ok) return { error: auth.error };

  const parentId =
    d.parentLocationId && d.parentLocationId !== d.locationId
      ? d.parentLocationId
      : null;

  const { error } = await supabase
    .from("locations")
    .update({
      name: d.name,
      location_type: d.locationType,
      parent_location_id: parentId,
      summary: d.summary,
      lore: d.lore,
      is_dm_only: resolveIsDmOnly(d),
    })
    .eq("id", d.locationId)
    .eq("campaign_id", d.campaignId);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function pinLocationAction(input: {
  locationId: string;
  mapX: number | null;
  mapY: number | null;
}) {
  const parsed = pinLocationSchema.safeParse(input);
  if (!parsed.success) return { error: "Koordinat pin lokasi tidak valid." };

  const supabase = await createServerSupabaseClient();
  const { data: loc } = await supabase
    .from("locations")
    .select("id, campaign_id")
    .eq("id", parsed.data.locationId)
    .maybeSingle();
  if (!loc) return { error: "Lokasi tidak ditemukan." };

  const auth = await requireWorldDmAccess(supabase, loc.campaign_id);
  if (!auth.ok) return { error: auth.error };

  const nextX =
    parsed.data.mapX === null
      ? null
      : Number(Math.min(100, Math.max(0, parsed.data.mapX)).toFixed(2));
  const nextY =
    parsed.data.mapY === null
      ? null
      : Number(Math.min(100, Math.max(0, parsed.data.mapY)).toFixed(2));

  const { error } = await supabase
    .from("locations")
    .update({ map_x: nextX, map_y: nextY })
    .eq("id", loc.id)
    .eq("campaign_id", loc.campaign_id);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true, mapX: nextX, mapY: nextY };
}

export async function deleteLocationAction(locationId: string) {
  if (!z.string().uuid().safeParse(locationId).success) {
    return { error: "Invalid location ID" };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("locations").delete().eq("id", locationId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

const factionSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "Faction name is required").max(140),
  headquartersLocationId: z.string().uuid().nullable().optional(),
  alignment: z.string().trim().max(40).default(""),
  standing: z.enum(["allied", "friendly", "neutral", "wary", "hostile"]).default("neutral"),
  goals: z.string().trim().max(4000).default(""),
  description: z.string().trim().max(12000).default(""),
  isDmOnly: z.boolean().default(false),
});

export async function createFactionAction(input: z.infer<typeof factionSchema>) {
  const parsed = factionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid faction data" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const d = parsed.data;
  const { data, error } = await supabase
    .from("factions")
    .insert({
      campaign_id: d.campaignId,
      headquarters_location_id: d.headquartersLocationId ?? null,
      name: d.name,
      alignment: d.alignment,
      standing: d.standing,
      goals: d.goals,
      description: d.description,
      is_dm_only: d.isDmOnly,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { id: data.id };
}

export async function updateFactionAction(
  input: z.input<typeof updateFactionSchema>,
) {
  const parsed = updateFactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data fraksi tidak valid.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const auth = await requireWorldDmAccess(supabase, d.campaignId);
  if (!auth.ok) return { error: auth.error };

  const { error } = await supabase
    .from("factions")
    .update({
      name: d.name,
      headquarters_location_id: d.headquartersLocationId ?? null,
      alignment: d.alignment,
      standing: d.standing,
      goals: d.goals,
      description: d.description,
      is_dm_only: resolveIsDmOnly(d),
    })
    .eq("id", d.factionId)
    .eq("campaign_id", d.campaignId);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function adjustFactionReputationAction(input: {
  campaignId: string;
  factionId: string;
  reputationTier: number;
  shopLocked?: boolean;
}) {
  if (
    !z.string().uuid().safeParse(input.campaignId).success ||
    !z.string().uuid().safeParse(input.factionId).success
  ) {
    return { error: "ID campaign atau faksi tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const auth = await requireWorldDmAccess(supabase, input.campaignId);
  if (!auth.ok) return { error: auth.error };

  const nextTier = clampReputationTier(input.reputationTier);
  const meta = getReputationTierMeta(nextTier);
  const nextShopLocked = nextTier <= -2 ? Boolean(input.shopLocked) : false;

  const standingByTier: Record<number, string> = {
    2: "allied",
    1: "friendly",
    0: "neutral",
    [-1]: "suspicious",
    [-2]: "hostile",
  };

  const { error } = await supabase
    .from("factions")
    .update({
      reputation_tier: nextTier,
      shop_locked: nextShopLocked,
      standing: standingByTier[nextTier] ?? "neutral",
    })
    .eq("id", input.factionId)
    .eq("campaign_id", input.campaignId);

  if (error) return { error: error.message };

  await broadcastCampaignEventServer(
    input.campaignId,
    "campaign",
    "faction_reputation_updated",
    {
      factionId: input.factionId,
      reputationTier: nextTier,
      shopLocked: nextShopLocked,
      label: meta.labelId,
    },
  );

  revalidatePath("/world");
  revalidatePath("/party");
  revalidatePath("/characters");
  revalidatePath("/campaigns");
  return { ok: true, reputationTier: nextTier, shopLocked: nextShopLocked };
}

export async function deleteFactionAction(factionId: string) {
  if (!z.string().uuid().safeParse(factionId).success) {
    return { error: "Invalid faction ID" };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("factions").delete().eq("id", factionId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

const npcSchema = z.object({
  campaignId: z.string().uuid(),
  name: z.string().trim().min(1, "NPC name is required").max(120),
  titleRole: z.string().trim().max(120).default(""),
  species: z.string().trim().max(60).default(""),
  alignment: z.string().trim().max(40).default(""),
  disposition: z
    .enum(["ally", "friendly", "neutral", "suspicious", "hostile", "deceased"])
    .default("neutral"),
  locationId: z.string().uuid().nullable().optional(),
  factionId: z.string().uuid().nullable().optional(),
  appearance: z.string().trim().max(2000).default(""),
  personality: z.string().trim().max(2000).default(""),
  motivation: z.string().trim().max(2000).default(""),
  isDmOnly: z.boolean().default(false),
  dmSecrets: z.string().trim().max(20000).default(""),
  dmPlotHooks: z.string().trim().max(10000).default(""),
  dmStatblockNotes: z.string().trim().max(4000).default(""),
});

export async function createNpcAction(input: z.infer<typeof npcSchema>) {
  const parsed = npcSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid NPC data" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const d = parsed.data;
  const { data: npc, error } = await supabase
    .from("npcs")
    .insert({
      campaign_id: d.campaignId,
      location_id: d.locationId ?? null,
      faction_id: d.factionId ?? null,
      name: d.name,
      title_role: d.titleRole,
      species: d.species,
      alignment: d.alignment,
      disposition: d.disposition,
      appearance: d.appearance,
      personality: d.personality,
      motivation: d.motivation,
      is_dm_only: d.isDmOnly,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  if (d.dmSecrets || d.dmPlotHooks || d.dmStatblockNotes) {
    const { error: secErr } = await supabase.from("npc_dm_secrets").upsert({
      npc_id: npc.id,
      campaign_id: d.campaignId,
      secrets: d.dmSecrets,
      plot_hooks: d.dmPlotHooks,
      statblock_notes: d.dmStatblockNotes,
    });
    if (secErr) return { error: secErr.message };
  }

  revalidatePath("/world");
  return { id: npc.id };
}

export async function updateNpcAction(input: z.input<typeof updateNpcSchema>) {
  const parsed = updateNpcSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data NPC tidak valid." };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const auth = await requireWorldDmAccess(supabase, d.campaignId);
  if (!auth.ok) return { error: auth.error };

  const { error } = await supabase
    .from("npcs")
    .update({
      name: d.name,
      title_role: d.titleRole,
      species: d.species,
      alignment: d.alignment,
      disposition: d.disposition,
      location_id: d.locationId ?? null,
      faction_id: d.factionId ?? null,
      appearance: d.appearance,
      personality: d.personality,
      motivation: d.motivation,
      portrait_url: d.portraitUrl?.trim() || null,
      is_dm_only: resolveIsDmOnly(d),
    })
    .eq("id", d.npcId)
    .eq("campaign_id", d.campaignId);

  if (error) return { error: error.message };

  if (
    d.dmSecrets !== undefined ||
    d.dmPlotHooks !== undefined ||
    d.dmStatblockNotes !== undefined
  ) {
    const { error: secErr } = await supabase.from("npc_dm_secrets").upsert({
      npc_id: d.npcId,
      campaign_id: d.campaignId,
      secrets: d.dmSecrets ?? "",
      plot_hooks: d.dmPlotHooks ?? "",
      statblock_notes: d.dmStatblockNotes ?? "",
    });
    if (secErr) return { error: secErr.message };
  }

  revalidatePath("/world");
  return { ok: true };
}

export async function saveNpcSecretsAction(input: {
  npcId: string;
  campaignId: string;
  secrets: string;
  plotHooks: string;
  statblockNotes: string;
}) {
  const schema = z.object({
    npcId: z.string().uuid(),
    campaignId: z.string().uuid(),
    secrets: z.string().trim().max(20000),
    plotHooks: z.string().trim().max(10000),
    statblockNotes: z.string().trim().max(4000),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid NPC secrets data" };

  const supabase = await createServerSupabaseClient();
  const d = parsed.data;
  const { error } = await supabase.from("npc_dm_secrets").upsert({
    npc_id: d.npcId,
    campaign_id: d.campaignId,
    secrets: d.secrets,
    plot_hooks: d.plotHooks,
    statblock_notes: d.statblockNotes,
  });
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function deleteNpcAction(npcId: string) {
  if (!z.string().uuid().safeParse(npcId).success) {
    return { error: "Invalid NPC ID" };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("npcs").delete().eq("id", npcId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

const questSchema = z.object({
  campaignId: z.string().uuid(),
  title: z.string().trim().min(1, "Quest title is required").max(160),
  summary: z.string().trim().max(8000).default(""),
  status: z.enum(["available", "active", "completed", "failed"]).default("active"),
  priority: z.enum(["main", "side", "personal", "urgent"]).default("main"),
  rewardSummary: z.string().trim().max(1000).default(""),
  questGiverNpcId: z.string().uuid().nullable().optional(),
  locationId: z.string().uuid().nullable().optional(),
  isDmOnly: z.boolean().default(false),
  objectives: z.array(z.string().trim().min(1).max(240)).max(20).default([]),
});

export async function createQuestAction(input: z.infer<typeof questSchema>) {
  const parsed = questSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid quest data" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const d = parsed.data;
  const { data: quest, error } = await supabase
    .from("quests")
    .insert({
      campaign_id: d.campaignId,
      quest_giver_npc_id: d.questGiverNpcId ?? null,
      location_id: d.locationId ?? null,
      title: d.title,
      summary: d.summary,
      status: d.status,
      priority: d.priority,
      reward_summary: d.rewardSummary,
      is_dm_only: d.isDmOnly,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  if (d.objectives.length > 0) {
    const rows = d.objectives.map((title, idx) => ({
      quest_id: quest.id,
      campaign_id: d.campaignId,
      title,
      sort_order: idx,
    }));
    const { error: objErr } = await supabase.from("quest_objectives").insert(rows);
    if (objErr) return { error: objErr.message };
  }

  revalidatePath("/world");
  return { id: quest.id };
}

export async function updateQuestAction(
  input: z.input<typeof updateQuestSchema>,
) {
  const parsed = updateQuestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data quest tidak valid.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const auth = await requireWorldDmAccess(supabase, d.campaignId);
  if (!auth.ok) return { error: auth.error };

  const { error } = await supabase
    .from("quests")
    .update({
      title: d.title,
      summary: d.summary,
      status: d.status,
      priority: d.priority,
      reward_summary: d.rewardSummary,
      quest_giver_npc_id: d.questGiverNpcId ?? null,
      location_id: d.locationId ?? null,
      is_dm_only: resolveIsDmOnly(d),
    })
    .eq("id", d.questId)
    .eq("campaign_id", d.campaignId);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function updateQuestStatusAction(input: {
  questId: string;
  status: "available" | "active" | "completed" | "failed";
}) {
  const schema = z.object({
    questId: z.string().uuid(),
    status: z.enum(["available", "active", "completed", "failed"]),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid quest status" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("quests")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.questId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function addQuestObjectiveAction(input: {
  questId: string;
  campaignId: string;
  title: string;
}) {
  const schema = z.object({
    questId: z.string().uuid(),
    campaignId: z.string().uuid(),
    title: z.string().trim().min(1).max(240),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Objective title is required" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("quest_objectives").insert({
    quest_id: parsed.data.questId,
    campaign_id: parsed.data.campaignId,
    title: parsed.data.title,
  });
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function toggleQuestObjectiveAction(input: {
  objectiveId: string;
  isCompleted: boolean;
}) {
  const schema = z.object({
    objectiveId: z.string().uuid(),
    isCompleted: z.boolean(),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid objective update" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("quest_objectives")
    .update({ is_completed: parsed.data.isCompleted })
    .eq("id", parsed.data.objectiveId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function deleteQuestObjectiveAction(objectiveId: string) {
  if (!z.string().uuid().safeParse(objectiveId).success) {
    return { error: "Invalid objective ID" };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("quest_objectives")
    .delete()
    .eq("id", objectiveId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function deleteQuestAction(questId: string) {
  if (!z.string().uuid().safeParse(questId).success) {
    return { error: "Invalid quest ID" };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("quests").delete().eq("id", questId);
  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}

export async function updateCampaignWorldMapAction(input: {
  campaignId: string;
  worldMapPath: string | null;
}) {
  const schema = z.object({
    campaignId: z.string().uuid(),
    worldMapPath: z.string().trim().max(1000).nullable(),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid world map URL" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaigns")
    .update({ world_map_path: parsed.data.worldMapPath })
    .eq("id", parsed.data.campaignId);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
}
