"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdventurePack } from "@/game/adventures/packs";
import {
  buildStoryFromAdventurePack,
  campaignExportSchema,
  createBlankCustomStory,
  parseStoredCampaignStory,
  syncCurrentFieldsToActiveSession,
  type CampaignExportPayload,
  type CustomCampaignStory,
} from "@/game/adventures/custom-story";
import {
  characterTotalCopper,
  findSrdArmoryShopItemById,
  getShopById,
  type VillageShopCatalog,
  type VillageShopItem,
} from "@/game/adventures/shops";
import { computeReputationAdjustedPriceCp } from "@/game/world/faction-reputation";
import { extractLoadedPackIdFromNotes } from "@/game/adventures/story-parser";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import {
  ALL_CLASS_COMBAT_FEATURES,
  shouldResetClassFeatureOnRest,
} from "@/game/character/class-profiles";
import {
  readActiveSpellEffects,
  readClassFeatureUses,
  removeUntilRestEffects,
  writeActiveSpellEffects,
  writeClassFeatureUses,
  writeFavoredEnemyUsed,
} from "@/game/combat/spell-duration";
import type { ItemCategory, ItemRarity, Json } from "@/types/database";

export interface StoryActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const saveProgressSchema = z.object({
  campaignId: z.string().uuid(),
  packId: z.string().trim().min(1).max(120),
  lastSceneId: z.string().trim().max(120).nullable().optional(),
  completedObjectives: z.array(z.string().trim().max(120)).max(200).optional(),
  readScenes: z.array(z.string().trim().max(120)).max(60).optional(),
});

/**
 * DM-only: Persists auto-bookmark (last opened chapter), completed chapter objectives,
 * and read chapter flags per campaign & adventure pack.
 */
export async function saveStoryProgressAction(
  input: z.infer<typeof saveProgressSchema>,
): Promise<StoryActionResult> {
  const parsed = saveProgressSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data progres cerita tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const d = parsed.data;

  const { data: existing } = await supabase
    .from("campaign_story_progress")
    .select("last_scene_id, completed_objectives, read_scenes")
    .eq("campaign_id", d.campaignId)
    .eq("pack_id", d.packId)
    .maybeSingle();

  const nextLastSceneId =
    d.lastSceneId !== undefined
      ? d.lastSceneId
      : (existing?.last_scene_id ?? null);
  const nextObjectives =
    d.completedObjectives !== undefined
      ? d.completedObjectives
      : Array.isArray(existing?.completed_objectives)
        ? (existing.completed_objectives as string[])
        : [];
  const nextReadScenes =
    d.readScenes !== undefined
      ? d.readScenes
      : Array.isArray(existing?.read_scenes)
        ? (existing.read_scenes as string[])
        : [];

  const { error } = await supabase.from("campaign_story_progress").upsert(
    {
      campaign_id: d.campaignId,
      pack_id: d.packId,
      last_scene_id: nextLastSceneId,
      completed_objectives: nextObjectives as unknown as NonNullable<Json>,
      read_scenes: nextReadScenes as unknown as NonNullable<Json>,
    },
    { onConflict: "campaign_id,pack_id" },
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

/**
 * DM-only: Saves the full editable CustomCampaignStory JSONB document for a campaign
 * and syncs campaigns.world_map_path when the custom world map URL changes.
 */
export async function saveCampaignStoryAction(input: {
  campaignId: string;
  storyData: CustomCampaignStory;
  syncWorldMap?: boolean;
  broadcastSessionChange?: boolean;
}): Promise<StoryActionResult> {
  const idCheck = z.string().uuid().safeParse(input.campaignId);
  if (!idCheck.success) {
    return { ok: false, error: "Campaign ID tidak valid." };
  }
  if (!input.storyData || !Array.isArray(input.storyData.scenes) || input.storyData.scenes.length === 0) {
    return { ok: false, error: "Cerita harus memiliki minimal 1 babak." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const normalizedStory = syncCurrentFieldsToActiveSession(input.storyData);

  const { error } = await supabase.from("campaign_stories").upsert(
    {
      campaign_id: input.campaignId,
      base_pack_id: normalizedStory.basePackId ?? null,
      story_data: normalizedStory as unknown as NonNullable<Json>,
    },
    { onConflict: "campaign_id" },
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  if (
    input.syncWorldMap &&
    normalizedStory.worldMapUrl &&
    normalizedStory.worldMapUrl.length <= 1000
  ) {
    await supabase
      .from("campaigns")
      .update({ world_map_path: normalizedStory.worldMapUrl })
      .eq("id", input.campaignId);
  }

  if (input.broadcastSessionChange) {
    await broadcastCampaignEventServer(
      input.campaignId,
      "campaign",
      "session_changed",
      {
        activeSessionNumber: normalizedStory.activeSessionNumber ?? 1,
      },
    );
    revalidatePath("/combat");
    revalidatePath(`/campaigns/${input.campaignId}`);
  }

  return { ok: true };
}

const createCustomCampaignSchema = z.object({
  name: z.string().trim().min(2, "Nama campaign minimal 2 karakter").max(120),
  setting: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(2000).optional().default(""),
  rulesetId: z.string().trim().max(40).optional().default("dnd5e-2024"),
});

/**
 * Creates a brand-new Campaign + blank editable Custom Story from scratch ("+ Buat Cerita Custom").
 */
export async function createBlankCustomCampaignAction(
  input: z.infer<typeof createCustomCampaignSchema>,
): Promise<StoryActionResult<{ campaignId: string }>> {
  const parsed = createCustomCampaignSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data campaign tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const d = parsed.data;
  const blankStory = createBlankCustomStory(d.name, d.setting || null);

  const { data: created, error: cErr } = await supabase
    .from("campaigns")
    .insert({
      owner_id: user.id,
      name: d.name,
      setting: d.setting || "Wilayah Kustom",
      description: d.description || "Kampanye cerita kustom buatan DM.",
      ruleset_id: d.rulesetId,
      difficulty: "standard",
      status: "active",
      world_map_path: blankStory.worldMapUrl,
    })
    .select("id")
    .single();

  if (cErr || !created) {
    return { ok: false, error: cErr?.message ?? "Gagal membuat campaign kustom." };
  }

  await supabase.from("campaign_stories").upsert(
    {
      campaign_id: created.id,
      base_pack_id: null,
      story_data: blankStory as unknown as NonNullable<Json>,
    },
    { onConflict: "campaign_id" },
  );

  await supabase
    .from("profiles")
    .update({ active_campaign_id: created.id })
    .eq("id", user.id);

  revalidatePath("/", "layout");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${created.id}`);
  return { ok: true, data: { campaignId: created.id } };
}

/**
 * 1-Click Full Duplicate Campaign: deep-clones campaign metadata, custom story JSON,
 * world map, locations, factions, NPCs (+ DM secrets), quests (+ objectives),
 * encounters (+ combatants), notes, and timeline events into a brand-new campaign.
 */
export async function duplicateCampaignAction(
  sourceCampaignId: string,
): Promise<StoryActionResult<{ campaignId: string; name: string }>> {
  const idCheck = z.string().uuid().safeParse(sourceCampaignId);
  if (!idCheck.success) {
    return { ok: false, error: "Campaign ID tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", sourceCampaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat menduplikasi campaign.",
    };
  }

  const [
    campRes,
    storyRes,
    locRes,
    facRes,
    npcRes,
    npcSecretsRes,
    questRes,
    questObjRes,
    encRes,
    combRes,
    notesRes,
    tlRes,
  ] = await Promise.all([
    supabase.from("campaigns").select("*").eq("id", sourceCampaignId).single(),
    supabase
      .from("campaign_stories")
      .select("base_pack_id, story_data")
      .eq("campaign_id", sourceCampaignId)
      .maybeSingle(),
    supabase.from("locations").select("*").eq("campaign_id", sourceCampaignId),
    supabase.from("factions").select("*").eq("campaign_id", sourceCampaignId),
    supabase.from("npcs").select("*").eq("campaign_id", sourceCampaignId),
    supabase
      .from("npc_dm_secrets")
      .select("npc_id, secrets, plot_hooks, statblock_notes")
      .eq("campaign_id", sourceCampaignId),
    supabase.from("quests").select("*").eq("campaign_id", sourceCampaignId),
    supabase
      .from("quest_objectives")
      .select("*")
      .eq("campaign_id", sourceCampaignId)
      .order("sort_order", { ascending: true }),
    supabase.from("encounters").select("*").eq("campaign_id", sourceCampaignId),
    supabase
      .from("encounter_combatants")
      .select("*")
      .eq("campaign_id", sourceCampaignId),
    supabase.from("campaign_notes").select("*").eq("campaign_id", sourceCampaignId),
    supabase
      .from("campaign_timeline_events")
      .select("*")
      .eq("campaign_id", sourceCampaignId),
  ]);

  const src = campRes.data;
  if (!src) {
    return { ok: false, error: "Campaign sumber tidak ditemukan." };
  }

  const copyName = `${src.name} (Salinan)`.slice(0, 120);
  const { data: created, error: createErr } = await supabase
    .from("campaigns")
    .insert({
      owner_id: user.id,
      name: copyName,
      setting: src.setting,
      description: src.description,
      cover_path: src.cover_path,
      world_map_path: src.world_map_path,
      ruleset_id: src.ruleset_id,
      difficulty: src.difficulty,
      status: "active",
    })
    .select("id")
    .single();

  if (createErr || !created) {
    return {
      ok: false,
      error: createErr?.message ?? "Gagal membuat salinan campaign.",
    };
  }

  const newCampaignId = created.id;

  // 1. Copy campaign_stories (or synthesize from loaded pack marker if not stored yet)
  if (storyRes.data) {
    await supabase.from("campaign_stories").upsert(
      {
        campaign_id: newCampaignId,
        base_pack_id: storyRes.data.base_pack_id,
        story_data: storyRes.data.story_data,
      },
      { onConflict: "campaign_id" },
    );
  } else {
    const packId = extractLoadedPackIdFromNotes(notesRes.data ?? []);
    const pack = packId ? getAdventurePack(packId) : undefined;
    if (pack) {
      await supabase.from("campaign_stories").upsert(
        {
          campaign_id: newCampaignId,
          base_pack_id: pack.id,
          story_data: buildStoryFromAdventurePack(pack) as unknown as NonNullable<Json>,
        },
        { onConflict: "campaign_id" },
      );
    }
  }

  // 2. Copy locations (map oldId -> newId)
  const locIdMap = new Map<string, string>();
  for (const loc of locRes.data ?? []) {
    const { data: ins } = await supabase
      .from("locations")
      .insert({
        campaign_id: newCampaignId,
        name: loc.name,
        location_type: loc.location_type,
        summary: loc.summary,
        lore: loc.lore,
        image_path: loc.image_path,
        map_x: loc.map_x,
        map_y: loc.map_y,
        is_dm_only: loc.is_dm_only,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (ins) locIdMap.set(loc.id, ins.id);
  }

  // 3. Copy factions
  const facIdMap = new Map<string, string>();
  for (const fac of facRes.data ?? []) {
    const { data: ins } = await supabase
      .from("factions")
      .insert({
        campaign_id: newCampaignId,
        name: fac.name,
        alignment: fac.alignment,
        standing: fac.standing,
        description: fac.description,
        goals: fac.goals,
        headquarters_location_id: fac.headquarters_location_id
          ? (locIdMap.get(fac.headquarters_location_id) ?? null)
          : null,
        is_dm_only: fac.is_dm_only,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (ins) facIdMap.set(fac.id, ins.id);
  }

  // 4. Copy NPCs + DM Secrets
  const npcSecretByOldId = new Map(
    (npcSecretsRes.data ?? []).map((s) => [s.npc_id, s]),
  );
  const npcIdMap = new Map<string, string>();
  for (const npc of npcRes.data ?? []) {
    const { data: ins } = await supabase
      .from("npcs")
      .insert({
        campaign_id: newCampaignId,
        name: npc.name,
        title_role: npc.title_role,
        species: npc.species,
        alignment: npc.alignment,
        disposition: npc.disposition,
        location_id: npc.location_id ? (locIdMap.get(npc.location_id) ?? null) : null,
        faction_id: npc.faction_id ? (facIdMap.get(npc.faction_id) ?? null) : null,
        appearance: npc.appearance,
        personality: npc.personality,
        motivation: npc.motivation,
        is_dm_only: npc.is_dm_only,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (ins) {
      npcIdMap.set(npc.id, ins.id);
      const sec = npcSecretByOldId.get(npc.id);
      if (sec) {
        await supabase.from("npc_dm_secrets").upsert({
          npc_id: ins.id,
          campaign_id: newCampaignId,
          secrets: sec.secrets,
          plot_hooks: sec.plot_hooks,
          statblock_notes: sec.statblock_notes,
        });
      }
    }
  }

  // 5. Copy Quests + Objectives
  const objByOldQuest = new Map<string, typeof questObjRes.data>();
  for (const obj of questObjRes.data ?? []) {
    const arr = objByOldQuest.get(obj.quest_id) ?? [];
    arr.push(obj);
    objByOldQuest.set(obj.quest_id, arr);
  }
  for (const q of questRes.data ?? []) {
    const { data: ins } = await supabase
      .from("quests")
      .insert({
        campaign_id: newCampaignId,
        title: q.title,
        status: q.status,
        priority: q.priority,
        summary: q.summary,
        reward_summary: q.reward_summary,
        quest_giver_npc_id: q.quest_giver_npc_id
          ? (npcIdMap.get(q.quest_giver_npc_id) ?? null)
          : null,
        location_id: q.location_id ? (locIdMap.get(q.location_id) ?? null) : null,
        is_dm_only: q.is_dm_only,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (ins) {
      const objs = objByOldQuest.get(q.id) ?? [];
      if (objs.length > 0) {
        await supabase.from("quest_objectives").insert(
          objs.map((o) => ({
            quest_id: ins.id,
            campaign_id: newCampaignId,
            title: o.title,
            sort_order: o.sort_order,
            is_completed: o.is_completed,
          })),
        );
      }
    }
  }

  // 6. Copy Encounters + Combatants (reset to 'prep')
  const combByOldEnc = new Map<string, typeof combRes.data>();
  for (const c of combRes.data ?? []) {
    const arr = combByOldEnc.get(c.encounter_id) ?? [];
    arr.push(c);
    combByOldEnc.set(c.encounter_id, arr);
  }
  for (const enc of encRes.data ?? []) {
    const { data: ins } = await supabase
      .from("encounters")
      .insert({
        campaign_id: newCampaignId,
        created_by: user.id,
        name: enc.name,
        description: enc.description,
        status: "prep",
        round_number: 1,
        active_turn_index: 0,
      })
      .select("id")
      .single();
    if (ins) {
      const combs = combByOldEnc.get(enc.id) ?? [];
      if (combs.length > 0) {
        await supabase.from("encounter_combatants").insert(
          combs.map((c) => ({
            encounter_id: ins.id,
            campaign_id: newCampaignId,
            kind: c.kind,
            name: c.name,
            initiative: c.initiative,
            dex_tiebreaker: c.dex_tiebreaker,
            armor_class: c.armor_class,
            hp_max: c.hp_max,
            hp_current: c.hp_max,
            hp_temp: 0,
            movement_max: c.movement_max,
            is_hidden: c.is_hidden,
            notes: c.notes,
          })),
        );
      }
    }
  }

  // 7. Copy Notes & Timeline
  if ((notesRes.data ?? []).length > 0) {
    await supabase.from("campaign_notes").insert(
      (notesRes.data ?? []).map((n) => ({
        campaign_id: newCampaignId,
        author_id: user.id,
        title: n.title,
        category: n.category,
        content: n.content,
        is_dm_only: n.is_dm_only,
      })),
    );
  }
  if ((tlRes.data ?? []).length > 0) {
    await supabase.from("campaign_timeline_events").insert(
      (tlRes.data ?? []).map((ev) => ({
        campaign_id: newCampaignId,
        in_world_date: ev.in_world_date,
        title: ev.title,
        description: ev.description,
        event_date: ev.event_date,
        is_dm_only: ev.is_dm_only,
        created_by: user.id,
      })),
    );
  }

  await supabase
    .from("profiles")
    .update({ active_campaign_id: newCampaignId })
    .eq("id", user.id);

  revalidatePath("/", "layout");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${newCampaignId}`);
  return { ok: true, data: { campaignId: newCampaignId, name: copyName } };
}

/**
 * DM-only: Exports full campaign metadata + editable CustomCampaignStory as portable JSON.
 */
export async function exportCampaignJsonAction(
  campaignId: string,
): Promise<StoryActionResult<CampaignExportPayload>> {
  const idCheck = z.string().uuid().safeParse(campaignId);
  if (!idCheck.success) return { ok: false, error: "Campaign ID tidak valid." };

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return { ok: false, error: "Hanya DM yang dapat mengekspor campaign JSON." };
  }

  const [campRes, storyRes, notesRes] = await Promise.all([
    supabase.from("campaigns").select("*").eq("id", campaignId).single(),
    supabase
      .from("campaign_stories")
      .select("story_data")
      .eq("campaign_id", campaignId)
      .maybeSingle(),
    supabase
      .from("campaign_notes")
      .select("content, is_dm_only")
      .eq("campaign_id", campaignId),
  ]);

  const camp = campRes.data;
  if (!camp) return { ok: false, error: "Campaign tidak ditemukan." };

  let story = parseStoredCampaignStory(storyRes.data?.story_data);
  if (!story) {
    const packId = extractLoadedPackIdFromNotes(notesRes.data ?? []);
    const pack = packId ? getAdventurePack(packId) : undefined;
    story = pack
      ? buildStoryFromAdventurePack(pack)
      : createBlankCustomStory(camp.name, camp.setting);
  }

  return {
    ok: true,
    data: {
      format: "codex-arcana-campaign-v1",
      exportedAt: new Date().toISOString(),
      campaign: {
        name: camp.name,
        setting: camp.setting ?? "",
        description: camp.description ?? "",
        rulesetId: camp.ruleset_id,
        difficulty: camp.difficulty,
        coverPath: camp.cover_path,
        worldMapPath: camp.world_map_path ?? story.worldMapUrl,
      },
      story,
    },
  };
}

/**
 * Imports a Codex Arcana campaign JSON backup into a new DM-owned campaign.
 */
export async function importCampaignJsonAction(
  rawJson: string,
): Promise<StoryActionResult<{ campaignId: string; name: string }>> {
  let decoded: unknown;
  try {
    decoded = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "File JSON tidak valid atau rusak." };
  }

  const parsed = campaignExportSchema.safeParse(decoded);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Format JSON campaign Codex Arcana tidak sesuai.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { campaign: cMeta, story } = parsed.data;
  const importedName = cMeta.name.slice(0, 120);

  const { data: created, error: createErr } = await supabase
    .from("campaigns")
    .insert({
      owner_id: user.id,
      name: importedName,
      setting: cMeta.setting || null,
      description: cMeta.description || null,
      cover_path: cMeta.coverPath ?? null,
      world_map_path: cMeta.worldMapPath ?? story.worldMapUrl ?? null,
      ruleset_id: cMeta.rulesetId,
      difficulty: cMeta.difficulty,
      status: "active",
    })
    .select("id")
    .single();

  if (createErr || !created) {
    return {
      ok: false,
      error: createErr?.message ?? "Gagal mengimpor campaign.",
    };
  }

  await supabase.from("campaign_stories").upsert(
    {
      campaign_id: created.id,
      base_pack_id: story.basePackId ?? null,
      story_data: story as unknown as NonNullable<Json>,
    },
    { onConflict: "campaign_id" },
  );

  await supabase
    .from("profiles")
    .update({ active_campaign_id: created.id })
    .eq("id", user.id);

  revalidatePath("/", "layout");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${created.id}`);
  return { ok: true, data: { campaignId: created.id, name: importedName } };
}

const partyRestSchema = z.object({
  campaignId: z.string().uuid(),
  restType: z.enum(["short", "long"]),
  /** Optional character UUID subset; null/empty = all linked campaign characters */
  characterIds: z.array(z.string().uuid()).nullable().optional(),
});

export interface PartyRestResultData {
  restedCount: number;
  restType: "short" | "long";
  characters: {
    id: string;
    name: string;
    hp: number;
    hp_max: number;
    healed: number;
    hit_dice_used?: number;
  }[];
  skippedDead: {
    id: string;
    name: string;
    reason: string;
  }[];
}

/**
 * DM-only 1-click Party Short Rest / Long Rest via permission-checked PostgreSQL RPC.
 */
export async function applyPartyRestAction(
  input: z.infer<typeof partyRestSchema>,
): Promise<StoryActionResult<PartyRestResultData>> {
  const parsed = partyRestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Permintaan istirahat tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { campaignId, restType, characterIds } = parsed.data;
  const targetIds =
    characterIds && characterIds.length > 0 ? characterIds : undefined;
  const { data, error } = await supabase.rpc("apply_party_rest", {
    p_campaign_id: campaignId,
    p_rest_type: restType,
    p_character_ids: targetIds,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const raw = (data ?? {}) as {
    rested_count?: number;
    rest_type?: "short" | "long";
    characters?: PartyRestResultData["characters"];
    skipped_dead?: PartyRestResultData["skippedDead"];
  };

  const restedCount = raw.rested_count ?? 0;
  const skippedDead = Array.isArray(raw.skipped_dead) ? raw.skipped_dead : [];
  const restedNames = (Array.isArray(raw.characters) ? raw.characters : [])
    .map((c) => c.name)
    .join(", ");
  const deadSuffix =
    skippedDead.length > 0
      ? ` (Dilewati karena gugur: ${skippedDead.map((d) => d.name).join(", ")})`
      : "";

  const adminRestLog = createAdminSupabaseClient();
  await adminRestLog.from("activity_log").insert({
    campaign_id: campaignId,
    actor_id: user.id,
    entity_type: "campaign",
    entity_id: campaignId,
    verb: restType === "long" ? "party_long_rest" : "party_short_rest",
    summary: (
      restType === "long"
        ? `DM mengaktifkan Long Rest untuk ${restedCount} karakter${restedNames ? ` (${restedNames})` : ""}.${deadSuffix}`
        : `DM mengaktifkan Short Rest untuk ${restedCount} karakter${restedNames ? ` (${restedNames})` : ""}.${deadSuffix}`
    ).slice(0, 300),
  });

  // Reset class feature quotas, until_rest effects, concentration & sync Spell Slots across open encounters
  try {
    const admin = createAdminSupabaseClient();
    const restedCharList = Array.isArray(raw.characters) ? raw.characters : [];
    const restedCharIds = restedCharList
      .map((c) => c.id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);
    if (restedCharIds.length > 0) {
      const [{ data: charRows }, { data: encRows }] = await Promise.all([
        admin
          .from("characters")
          .select("id, level, class_slug, spell_slots, hit_points_current")
          .in("id", restedCharIds),
        admin
          .from("encounters")
          .select("id")
          .eq("campaign_id", campaignId)
          .in("status", ["prep", "active"]),
      ]);

      const charMetaById = new Map(
        (charRows ?? []).map((c) => [c.id, c]),
      );

      // Broadcast updated spell_slots for every rested character so Battle Map & Avatar Hub refresh instantly
      for (const ch of charRows ?? []) {
        if (ch.spell_slots) {
          await broadcastCampaignEventServer(campaignId, "combat", "slots_updated", {
            characterId: ch.id,
            spellSlots: ch.spell_slots,
          });
        }
      }

      const encIds = (encRows ?? []).map((e) => e.id);
      if (encIds.length > 0) {
        const { data: allEncCombs } = await admin
          .from("encounter_combatants")
          .select("id, encounter_id, character_id, notes, conditions, hp_current, is_concentrating")
          .in("encounter_id", encIds);

        const restedCharSet = new Set(restedCharIds);
        for (const comb of allEncCombs ?? []) {
          const isRestedPc = Boolean(
            comb.character_id && restedCharSet.has(comb.character_id),
          );
          let nextNotes = comb.notes;
          let nextConditions = comb.conditions ?? [];
          let nextHp = comb.hp_current;
          let nextConc = comb.is_concentrating;

          // Clear until_rest effects (Hunter's Mark, Hex, 1-hour spells) on all combatants in open encounters
          const restStripped = removeUntilRestEffects(
            readActiveSpellEffects(nextNotes),
          );
          if (restStripped.removedConditions.length > 0) {
            nextNotes = writeActiveSpellEffects(nextNotes, restStripped.remaining);
            const removedLower = new Set(
              restStripped.removedConditions.map((c) => c.trim().toLowerCase()),
            );
            nextConditions = nextConditions.filter(
              (c) => !removedLower.has(c.trim().toLowerCase()),
            );
          }

          if (isRestedPc && comb.character_id) {
            const chMeta = charMetaById.get(comb.character_id);
            const lvl = chMeta?.level ?? 1;
            const prevUses = readClassFeatureUses(nextNotes);
            const nextUses: Record<string, number> = {};
            for (const [featKey, count] of Object.entries(prevUses)) {
              const spec = ALL_CLASS_COMBAT_FEATURES.find((f) => f.id === featKey);
              if (!spec || !shouldResetClassFeatureOnRest(spec, lvl, restType)) {
                nextUses[featKey] = count;
              }
            }
            nextNotes = writeClassFeatureUses(nextNotes, nextUses);
            if (restType === "long") {
              nextNotes = writeFavoredEnemyUsed(nextNotes, 0);
              nextConc = false;
            }
            if (typeof chMeta?.hit_points_current === "number") {
              nextHp = chMeta.hit_points_current;
            }
          }

          const condChanged =
            JSON.stringify(nextConditions) !== JSON.stringify(comb.conditions ?? []);
          if (
            nextNotes !== comb.notes ||
            nextHp !== comb.hp_current ||
            nextConc !== comb.is_concentrating ||
            condChanged
          ) {
            const combPatch = {
              notes: nextNotes,
              conditions: nextConditions,
              hp_current: nextHp,
              is_concentrating: nextConc,
            };
            await admin
              .from("encounter_combatants")
              .update(combPatch)
              .eq("id", comb.id);
            await broadcastCampaignEventServer(campaignId, "combat", "fields_updated", {
              combatantId: comb.id,
              encounterId: comb.encounter_id,
              patch: combPatch,
            });
          }
        }
      }
    }
  } catch {
    // Best-effort live sync; rest RPC already succeeded
  }

  await broadcastCampaignEventServer(campaignId, "rest", restType, {
    restType: raw.rest_type ?? restType,
    restedCount,
    skippedDead,
  });
  await broadcastCampaignEventServer(campaignId, "character", "party_rest");
  await broadcastCampaignEventServer(campaignId, "combat", "party_rest");

  return {
    ok: true,
    data: {
      restedCount,
      restType: raw.rest_type ?? restType,
      characters: Array.isArray(raw.characters) ? raw.characters : [],
      skippedDead,
    },
  };
}

const toggleCampaignShopSchema = z.object({
  campaignId: z.string().uuid(),
  isOpen: z.boolean(),
});

/**
 * DM-only: Opens or closes the campaign's Village/Tavern Shop for players.
 * Default is closed so players cannot self-shop outside DM scenes.
 */
export async function toggleCampaignShopAction(input: {
  campaignId: string;
  isOpen: boolean;
  shopCatalog?: VillageShopCatalog;
}): Promise<StoryActionResult<{ shopOpen: boolean }>> {
  const parsed = toggleCampaignShopSchema.safeParse({
    campaignId: input.campaignId,
    isOpen: input.isOpen,
  });
  if (!parsed.success) {
    return { ok: false, error: "Parameter kontrol toko tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", parsed.data.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat membuka atau menutup toko.",
    };
  }

  // Ensure the campaign_stories row has an authoritative shop catalog in DB when opening
  if (parsed.data.isOpen && input.shopCatalog) {
    const { data: existingStory } = await supabase
      .from("campaign_stories")
      .select("story_data, base_pack_id")
      .eq("campaign_id", parsed.data.campaignId)
      .maybeSingle();

    const currentData =
      existingStory?.story_data &&
      typeof existingStory.story_data === "object" &&
      !Array.isArray(existingStory.story_data)
        ? (existingStory.story_data as Record<string, unknown>)
        : null;

    if (!currentData || !currentData.shop) {
      await supabase.from("campaign_stories").upsert(
        {
          campaign_id: parsed.data.campaignId,
          base_pack_id: existingStory?.base_pack_id ?? null,
          story_data: {
            ...(currentData ?? {}),
            shop: input.shopCatalog,
          } as unknown as NonNullable<Json>,
        },
        { onConflict: "campaign_id" },
      );
    }
  }

  const { error } = await supabase
    .from("campaigns")
    .update({ shop_open: parsed.data.isOpen })
    .eq("id", parsed.data.campaignId);

  if (error) {
    return { ok: false, error: error.message };
  }

  const adminShopLog = createAdminSupabaseClient();
  await adminShopLog.from("activity_log").insert({
    campaign_id: parsed.data.campaignId,
    actor_id: user.id,
    entity_type: "campaign",
    entity_id: parsed.data.campaignId,
    verb: parsed.data.isOpen ? "shop_opened" : "shop_closed",
    summary: parsed.data.isOpen
      ? "DM membuka Toko Desa / Kedai untuk seluruh party."
      : "DM menutup Toko Desa / Kedai.",
  });

  await broadcastCampaignEventServer(
    parsed.data.campaignId,
    "shop",
    parsed.data.isOpen ? "opened" : "closed",
    { shopOpen: parsed.data.isOpen },
  );

  return { ok: true, data: { shopOpen: parsed.data.isOpen } };
}

const purchaseShopItemSchema = z.object({
  campaignId: z.string().uuid(),
  characterId: z.string().uuid(),
  shopId: z.string().trim().min(1).max(80),
  itemId: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(20).default(1),
});

export interface ShopPurchaseResultData {
  characterName: string;
  itemName: string;
  quantity: number;
  spentCp: number;
  pp: number;
  gp: number;
  sp: number;
  cp: number;
}

/**
 * Character Owner (when DM opened the shop) or Campaign DM:
 * Authoritatively buys an item via PostgreSQL RPC using row locking (`FOR UPDATE`)
 * and DB-stored catalog pricing (zero client-supplied prices trusted!).
 */
export async function purchaseShopItemAction(
  input: z.infer<typeof purchaseShopItemSchema>,
): Promise<StoryActionResult<ShopPurchaseResultData>> {
  const parsed = purchaseShopItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data pembelian toko tidak valid.",
    };
  }

  const { campaignId, characterId, shopId, itemId, quantity } = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  // If the DM buys from a starter pack before saving campaign_stories, seed the authoritative shop catalog first
  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  const isDm = membership?.role === "dm";
  const admin = createAdminSupabaseClient();

  // Check if item is a DM-customized armory item OR built-in SRD Armory item (Weapons / Ammo / Armor / Shield)
  const { data: existingStory } = await admin
    .from("campaign_stories")
    .select("story_data, base_pack_id")
    .eq("campaign_id", campaignId)
    .maybeSingle();
  const storyObj =
    existingStory?.story_data &&
    typeof existingStory.story_data === "object" &&
    !Array.isArray(existingStory.story_data)
      ? (existingStory.story_data as Record<string, unknown>)
      : null;
  const storedShop =
    storyObj?.shop && typeof storyObj.shop === "object"
      ? (storyObj.shop as Partial<VillageShopCatalog> & { factionId?: string })
      : null;
  const storedShopItem = Array.isArray(storedShop?.items)
    ? (storedShop.items.find(
        (it): it is VillageShopItem =>
          Boolean(it) &&
          typeof it === "object" &&
          (it as VillageShopItem).id === itemId,
      ) ?? null)
    : null;
  const srdArmoryItem = findSrdArmoryShopItemById(itemId) ?? null;

  // Authoritative Armory / Pack purchase path (saves full weapon/armor stats, packQuantity like 20x Arrows, & GP/SP/CP-only change)
  const armoryPurchaseItem =
    storedShopItem &&
    (storedShopItem.group === "armory" ||
      (storedShopItem.packQuantity ?? 1) > 1 ||
      storedShopItem.damageDice ||
      storedShopItem.armorClassBase)
      ? storedShopItem
      : !storedShopItem && srdArmoryItem
        ? srdArmoryItem
        : null;

  if (armoryPurchaseItem) {
    const [campRes, charRes] = await Promise.all([
      admin
        .from("campaigns")
        .select("id, shop_open")
        .eq("id", campaignId)
        .maybeSingle(),
      admin
        .from("characters")
        .select("id, owner_id, campaign_id, name, pp, gp, ep, sp, cp")
        .eq("id", characterId)
        .maybeSingle(),
    ]);

    if (!campRes.data) {
      return { ok: false, error: "Campaign tidak ditemukan." };
    }
    if (!isDm && !campRes.data.shop_open) {
      return {
        ok: false,
        error: "Toko sedang ditutup. Tunggu Dungeon Master membuka toko terlebih dahulu.",
      };
    }
    if (!charRes.data) {
      return { ok: false, error: "Karakter tidak ditemukan." };
    }
    const buyer = charRes.data;
    if (buyer.owner_id !== user.id && !isDm) {
      return {
        ok: false,
        error: "Hanya pemilik karakter atau DM yang bisa membeli item untuk karakter ini.",
      };
    }
    if (buyer.campaign_id !== campaignId) {
      const { data: link } = await admin
        .from("campaign_members")
        .select("campaign_id")
        .eq("campaign_id", campaignId)
        .eq("character_id", characterId)
        .maybeSingle();
      if (!link) {
        return { ok: false, error: "Karakter tidak tergabung dalam campaign ini." };
      }
    }

    // Check Faction Reputation pricing & hostile shop lock
    let repTier = 0;
    let shopLocked = false;
    const shopFactionId =
      typeof storedShop?.factionId === "string" && storedShop.factionId
        ? storedShop.factionId
        : null;
    if (shopFactionId) {
      const { data: fac } = await admin
        .from("factions")
        .select("reputation_tier, shop_locked")
        .eq("id", shopFactionId)
        .eq("campaign_id", campaignId)
        .maybeSingle();
      repTier = fac?.reputation_tier ?? 0;
      shopLocked = Boolean(fac?.shop_locked);
    } else {
      const { data: fac } = await admin
        .from("factions")
        .select("reputation_tier, shop_locked")
        .eq("campaign_id", campaignId)
        .eq("is_dm_only", false)
        .or("reputation_tier.neq.0,shop_locked.eq.true")
        .order("shop_locked", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      repTier = fac?.reputation_tier ?? 0;
      shopLocked = Boolean(fac?.shop_locked);
    }

    if (!isDm && repTier <= -2 && shopLocked) {
      return {
        ok: false,
        error: "⚔️ Toko faksi ini sedang dikunci karena reputasi Musuhan (-2)!",
      };
    }

    const unitCostCp = computeReputationAdjustedPriceCp(
      armoryPurchaseItem.costCp,
      repTier,
    );
    const totalCostCp = unitCostCp * quantity;
    const totalOwnedCp = characterTotalCopper(buyer);

    if (totalOwnedCp < totalCostCp) {
      return {
        ok: false,
        error: "Koin (GP/SP/CP) karakter tidak cukup untuk membeli item ini.",
      };
    }

    // Break change strictly into GP, SP, and CP (NEVER convert GP -> PP)
    const remainingCp = totalOwnedCp - totalCostCp;
    const newPp = 0;
    const newGp = Math.floor(remainingCp / 100);
    const newSp = Math.floor((remainingCp % 100) / 10);
    const newCp = remainingCp % 10;

    // Optimistic compare-and-swap on coin balances to prevent concurrent double-spend!
    const { data: coinLocked, error: coinErr } = await admin
      .from("characters")
      .update({
        pp: newPp,
        gp: newGp,
        ep: 0,
        sp: newSp,
        cp: newCp,
        updated_at: new Date().toISOString(),
      })
      .eq("id", characterId)
      .eq("pp", buyer.pp)
      .eq("gp", buyer.gp)
      .eq("ep", buyer.ep)
      .eq("sp", buyer.sp)
      .eq("cp", buyer.cp)
      .select("id")
      .maybeSingle();

    if (coinErr) return { ok: false, error: coinErr.message };
    if (!coinLocked) {
      return {
        ok: false,
        error: "Saldo koin baru saja berubah — silakan ulangi pembelian.",
      };
    }

    const packMultiplier = Math.max(
      1,
      Math.trunc(armoryPurchaseItem.packQuantity ?? 1),
    );
    const grantedQty = quantity * packMultiplier;
    const invName =
      armoryPurchaseItem.inventoryName?.trim() ||
      armoryPurchaseItem.name.id ||
      armoryPurchaseItem.name.en;
    const invCategory = armoryPurchaseItem.category;
    const stackable =
      invCategory !== "weapon" &&
      invCategory !== "armor" &&
      invCategory !== "shield";

    if (stackable) {
      const { data: existingInv } = await admin
        .from("character_inventory")
        .select("id, quantity")
        .eq("character_id", characterId)
        .ilike("name", invName)
        .eq("equipped", false)
        .maybeSingle();

      if (existingInv) {
        const { error: upErr } = await admin
          .from("character_inventory")
          .update({ quantity: Math.min(9999, existingInv.quantity + grantedQty) })
          .eq("id", existingInv.id);
        if (upErr) return { ok: false, error: upErr.message };
      } else {
        const { error: insErr } = await admin.from("character_inventory").insert({
          character_id: characterId,
          name: invName,
          category: invCategory,
          rarity: armoryPurchaseItem.rarity,
          quantity: grantedQty,
          weight: armoryPurchaseItem.weight,
          equipped: false,
          description:
            armoryPurchaseItem.description.id ||
            armoryPurchaseItem.description.en ||
            "",
        });
        if (insErr) return { ok: false, error: insErr.message };
      }
    } else {
      const { error: insErr } = await admin.from("character_inventory").insert({
        character_id: characterId,
        name: invName,
        category: invCategory,
        rarity: armoryPurchaseItem.rarity,
        quantity: grantedQty,
        weight: armoryPurchaseItem.weight,
        equipped: false,
        damage_dice: armoryPurchaseItem.damageDice ?? null,
        damage_type: armoryPurchaseItem.damageType ?? null,
        weapon_finesse: Boolean(armoryPurchaseItem.weaponFinesse),
        weapon_ranged: Boolean(armoryPurchaseItem.weaponRanged),
        armor_class_base: armoryPurchaseItem.armorClassBase ?? null,
        dex_cap: armoryPurchaseItem.dexCap ?? null,
        properties: armoryPurchaseItem.properties ?? [],
        description:
          armoryPurchaseItem.description.id ||
          armoryPurchaseItem.description.en ||
          "",
      });
      if (insErr) return { ok: false, error: insErr.message };
    }

    await admin.from("activity_log").insert({
      campaign_id: campaignId,
      actor_id: user.id,
      entity_type: "character",
      entity_id: characterId,
      verb: "shop_purchase",
      summary: `${buyer.name} membeli ${grantedQty}× ${invName} di toko campaign.`,
    });

    await broadcastCampaignEventServer(campaignId, "character", "shop_purchase");
    revalidatePath(`/characters/${characterId}`);
    revalidatePath(`/campaigns/${campaignId}`);

    return {
      ok: true,
      data: {
        characterName: buyer.name,
        itemName: invName,
        quantity: grantedQty,
        spentCp: totalCostCp,
        pp: newPp,
        gp: newGp,
        sp: newSp,
        cp: newCp,
      },
    };
  }

  if (isDm && !storyObj?.shop) {
    const builtInShop = getShopById(shopId);
    if (builtInShop) {
      await supabase.from("campaign_stories").upsert(
        {
          campaign_id: campaignId,
          base_pack_id: existingStory?.base_pack_id ?? null,
          story_data: {
            ...(storyObj ?? {}),
            shop: builtInShop,
          } as unknown as NonNullable<Json>,
        },
        { onConflict: "campaign_id" },
      );
    }
  }

  const { data, error } = await supabase.rpc("purchase_shop_item", {
    p_campaign_id: campaignId,
    p_character_id: characterId,
    p_item_id: itemId,
    p_quantity: quantity,
  });

  if (error) {
    if (error.message.includes("SHOP_CLOSED")) {
      return {
        ok: false,
        error: "Toko sedang ditutup. Tunggu Dungeon Master membuka toko terlebih dahulu.",
      };
    }
    if (error.message.includes("FACTION_SHOP_LOCKED")) {
      return {
        ok: false,
        error: "⚔️ Toko faksi ini sedang dikunci karena reputasi Musuhan (-2)!",
      };
    }
    if (error.message.includes("ITEM_NOT_FOUND")) {
      return {
        ok: false,
        error: "Item tidak ditemukan di katalog toko campaign ini.",
      };
    }
    if (error.message.includes("INSUFFICIENT_FUNDS")) {
      return {
        ok: false,
        error: "Koin (GP/SP/CP) karakter tidak cukup untuk membeli item ini.",
      };
    }
    return { ok: false, error: error.message };
  }

  const raw = (data ?? {}) as {
    character_name?: string;
    item_name?: string;
    quantity?: number;
    spent_cp?: number;
    pp?: number;
    gp?: number;
    sp?: number;
    cp?: number;
  };

  const adminPurchaseLog = createAdminSupabaseClient();
  await adminPurchaseLog.from("activity_log").insert({
    campaign_id: campaignId,
    actor_id: user.id,
    entity_type: "character",
    entity_id: characterId,
    verb: "shop_purchase",
    summary: `${raw.character_name ?? "Karakter"} membeli ${quantity}× ${raw.item_name ?? itemId} di toko campaign.`.slice(0, 300),
  });

  await broadcastCampaignEventServer(campaignId, "character", "shop_purchase");

  return {
    ok: true,
    data: {
      characterName: raw.character_name ?? "Karakter",
      itemName: raw.item_name ?? itemId,
      quantity: raw.quantity ?? quantity,
      spentCp: raw.spent_cp ?? 0,
      pp: raw.pp ?? 0,
      gp: raw.gp ?? 0,
      sp: raw.sp ?? 0,
      cp: raw.cp ?? 0,
    },
  };
}

const grantNpcItemSchema = z.object({
  campaignId: z.string().uuid(),
  targetMode: z.enum(["single", "all"]),
  targetUserId: z.string().uuid().optional(),
  itemName: z.string().trim().min(1, "Masukkan nama item").max(120),
  quantity: z.number().int().min(1).max(99).default(1),
  category: z
    .enum([
      "weapon",
      "armor",
      "shield",
      "gear",
      "tool",
      "consumable",
      "magic",
      "treasure",
      "custom",
    ])
    .default("gear"),
  rarity: z
    .enum([
      "common",
      "uncommon",
      "rare",
      "very_rare",
      "legendary",
      "artifact",
    ])
    .default("common"),
  weight: z.number().min(0).max(500).default(1),
  description: z.string().trim().max(1000).optional().default(""),
  giverName: z.string().trim().min(1).max(120).default("Dungeon Master"),
});

export interface GrantNpcItemResultData {
  itemName: string;
  quantity: number;
  giverName: string;
  recipients: {
    userId: string;
    characterId: string;
    characterName: string;
  }[];
}

/**
 * DM-only: Grants an NPC/story item directly into the selected player's (or entire party's)
 * `character_inventory` and broadcasts a live pop-up notification to recipients' screens.
 */
export async function grantNpcItemToPlayersAction(
  input: z.infer<typeof grantNpcItemSchema>,
): Promise<StoryActionResult<GrantNpcItemResultData>> {
  const parsed = grantNpcItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data hadiah item tidak valid.",
    };
  }

  const d = parsed.data;
  if (d.targetMode === "single" && !d.targetUserId) {
    return { ok: false, error: "Pilih pemain tujuan terlebih dahulu." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", d.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memberikan item hadiah ke pemain.",
    };
  }

  // Strictly after DM verification, resolve target players & their linked campaign characters
  const admin = createAdminSupabaseClient();
  let memberQuery = admin
    .from("campaign_members")
    .select("user_id, character_id, role")
    .eq("campaign_id", d.campaignId);

  if (d.targetMode === "single" && d.targetUserId) {
    memberQuery = memberQuery.eq("user_id", d.targetUserId);
  } else {
    memberQuery = memberQuery.neq("role", "dm");
  }

  const [membersRes, campCharsRes] = await Promise.all([
    memberQuery,
    admin
      .from("characters")
      .select("id, owner_id, name")
      .eq("campaign_id", d.campaignId)
      .order("updated_at", { ascending: false }),
  ]);

  const targetMembers = membersRes.data ?? [];
  if (targetMembers.length === 0) {
    return {
      ok: false,
      error: "Tidak ada pemain di campaign ini yang dapat menerima item.",
    };
  }

  const linkedIds = targetMembers
    .map((m) => m.character_id)
    .filter((id): id is string => Boolean(id));

  const linkedCharsRes =
    linkedIds.length > 0
      ? await admin
          .from("characters")
          .select("id, owner_id, name")
          .in("id", linkedIds)
      : { data: [] };

  const linkedById = new Map((linkedCharsRes.data ?? []).map((c) => [c.id, c]));
  const fallbackByOwner = new Map<string, { id: string; name: string }>();
  for (const c of campCharsRes.data ?? []) {
    if (!fallbackByOwner.has(c.owner_id)) {
      fallbackByOwner.set(c.owner_id, { id: c.id, name: c.name });
    }
  }

  const recipients: {
    userId: string;
    characterId: string;
    characterName: string;
  }[] = [];

  for (const m of targetMembers) {
    const resolvedChar =
      (m.character_id ? linkedById.get(m.character_id) : null) ??
      fallbackByOwner.get(m.user_id) ??
      null;
    if (resolvedChar) {
      recipients.push({
        userId: m.user_id,
        characterId: resolvedChar.id,
        characterName: resolvedChar.name,
      });
    }
  }

  if (recipients.length === 0) {
    return {
      ok: false,
      error:
        "Pemain tujuan belum menautkan karakter ke campaign ini. Minta pemain memilih/membuat karakter terlebih dahulu.",
    };
  }

  const stackable =
    d.category !== "weapon" &&
    d.category !== "armor" &&
    d.category !== "shield";

  const recipientCharIds = recipients.map((r) => r.characterId);
  const { data: existingInv } = await admin
    .from("character_inventory")
    .select("id, character_id, name, quantity, equipped")
    .in("character_id", recipientCharIds);

  const normalizedName = d.itemName.toLowerCase();

  for (const rec of recipients) {
    const existingRow = stackable
      ? (existingInv ?? []).find(
          (row) =>
            row.character_id === rec.characterId &&
            !row.equipped &&
            row.name.trim().toLowerCase() === normalizedName,
        )
      : null;

    if (existingRow) {
      const { error: updErr } = await admin
        .from("character_inventory")
        .update({ quantity: Math.min(9999, existingRow.quantity + d.quantity) })
        .eq("id", existingRow.id);
      if (updErr) return { ok: false, error: updErr.message };
    } else {
      const { error: insErr } = await admin.from("character_inventory").insert({
        character_id: rec.characterId,
        item_id: null,
        name: d.itemName,
        category: d.category as ItemCategory,
        rarity: d.rarity as ItemRarity,
        quantity: d.quantity,
        weight: d.weight,
        equipped: false,
        description:
          d.description || `Diberikan oleh ${d.giverName} dalam petualangan.`,
        properties: ["Quest", `Hadiah: ${d.giverName}`],
      });
      if (insErr) return { ok: false, error: insErr.message };
    }
  }

  const recipientNames = recipients.map((r) => r.characterName).join(", ");
  await admin.from("activity_log").insert({
    campaign_id: d.campaignId,
    actor_id: user.id,
    entity_type: "campaign",
    entity_id: d.campaignId,
    verb: "npc.item_granted",
    summary: `${d.giverName} memberikan ${d.quantity}× ${d.itemName} kepada ${recipientNames} — masuk ke Inventory!`.slice(
      0,
      300,
    ),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    d.campaignId,
    "character",
    "item_granted",
    {
      giverName: d.giverName,
      itemName: d.itemName,
      quantity: d.quantity,
      category: d.category,
      rarity: d.rarity,
      description: d.description,
      isQuest: true,
      recipients,
    },
  );

  return {
    ok: true,
    data: {
      itemName: d.itemName,
      quantity: d.quantity,
      giverName: d.giverName,
      recipients,
    },
  };
}

const grantCompanionSchema = z.object({
  campaignId: z.string().uuid(),
  targetUserId: z.string().uuid(),
  companionName: z.string().trim().min(1, "Nama Companion wajib diisi").max(100),
  species: z.string().trim().min(1).max(60).default("Beast"),
  statsSummary: z.string().trim().max(240).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
});

export interface GrantCompanionResultData {
  companionName: string;
  characterId: string;
  characterName: string;
  targetUserId: string;
}

/**
 * DM-only: Grants an Animal Companion (e.g. via Animal Handling in Story Reader or `👑 Aksi DM`)
 * directly into the target player's character_features and broadcasts `companion:granted` live
 * so the player's Avatar HUD updates immediately with 0 refresh!
 */
export async function grantCompanionToPlayerAction(
  input: z.infer<typeof grantCompanionSchema>,
): Promise<StoryActionResult<GrantCompanionResultData>> {
  const parsed = grantCompanionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data companion tidak valid.",
    };
  }

  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", d.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memberikan Companion satwa.",
    };
  }

  const admin = createAdminSupabaseClient();

  const [memberRes, fallbackCharRes] = await Promise.all([
    admin
      .from("campaign_members")
      .select("user_id, character_id")
      .eq("campaign_id", d.campaignId)
      .eq("user_id", d.targetUserId)
      .maybeSingle(),
    admin
      .from("characters")
      .select("id, name")
      .eq("campaign_id", d.campaignId)
      .eq("owner_id", d.targetUserId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  let targetChar: { id: string; name: string } | null = null;
  if (memberRes.data?.character_id) {
    const { data: linked } = await admin
      .from("characters")
      .select("id, name")
      .eq("id", memberRes.data.character_id)
      .maybeSingle();
    if (linked) targetChar = linked;
  }
  if (!targetChar && fallbackCharRes.data) {
    targetChar = fallbackCharRes.data;
  }

  if (!targetChar) {
    return {
      ok: false,
      error:
        "Pemain tujuan belum menautkan karakter ke campaign ini. Minta pemain memilih/membuat karakter terlebih dahulu.",
    };
  }

  const fullName = d.companionName.includes("(")
    ? d.companionName
    : `${d.companionName} (${d.species})`;
  const fullDesc = [d.statsSummary.trim(), d.description.trim()]
    .filter(Boolean)
    .join(" — ");

  // Replace existing Companion feature if same name, else insert cleanly
  const { data: existingComp } = await admin
    .from("character_features")
    .select("id")
    .eq("character_id", targetChar.id)
    .eq("source", "Companion")
    .limit(1)
    .maybeSingle();

  if (existingComp) {
    const { error: updErr } = await admin
      .from("character_features")
      .update({
        name: fullName,
        description: fullDesc || "Companion satwa setia hasil petualangan.",
      })
      .eq("id", existingComp.id);
    if (updErr) return { ok: false, error: updErr.message };
  } else {
    const { error: insErr } = await admin.from("character_features").insert({
      character_id: targetChar.id,
      name: fullName,
      source: "Companion",
      level_gained: 1,
      description: fullDesc || "Companion satwa setia hasil petualangan.",
    });
    if (insErr) return { ok: false, error: insErr.message };
  }

  const summary = `🐾 ${fullName} resmi bergabung sebagai Companion milik ${targetChar.name}!`;
  await admin.from("activity_log").insert({
    campaign_id: d.campaignId,
    actor_id: user.id,
    entity_type: "character",
    entity_id: targetChar.id,
    verb: "companion.granted",
    summary: summary.slice(0, 300),
    visibility: "party",
  });

  await broadcastCampaignEventServer(
    d.campaignId,
    "character",
    "companion_granted",
    {
      targetUserId: d.targetUserId,
      characterId: targetChar.id,
      characterName: targetChar.name,
      companionName: fullName,
      species: d.species,
      statsSummary: d.statsSummary,
      description: fullDesc,
      summary,
    },
  );

  return {
    ok: true,
    data: {
      companionName: fullName,
      characterId: targetChar.id,
      characterName: targetChar.name,
      targetUserId: d.targetUserId,
    },
  };
}
