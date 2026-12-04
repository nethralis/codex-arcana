"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

export async function pinLocationAction(input: {
  locationId: string;
  mapX: number | null;
  mapY: number | null;
}) {
  const schema = z.object({
    locationId: z.string().uuid(),
    mapX: z.number().min(0).max(100).nullable(),
    mapY: z.number().min(0).max(100).nullable(),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid pin coordinates" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("locations")
    .update({ map_x: parsed.data.mapX, map_y: parsed.data.mapY })
    .eq("id", parsed.data.locationId);

  if (error) return { error: error.message };
  revalidatePath("/world");
  return { ok: true };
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
