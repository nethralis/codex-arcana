"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdventurePack } from "@/game/adventures/packs";
import { buildStoryFromAdventurePack } from "@/game/adventures/custom-story";
import { formatAdventurePackMarker } from "@/game/adventures/story-parser";
import type { Json } from "@/types/database";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const loadPackSchema = z.object({
  packId: z.string().min(1),
  targetCampaignId: z.string().uuid().nullable().optional(),
});

export interface LoadAdventurePackResult {
  ok: boolean;
  error?: string;
  campaignId?: string;
  stats?: {
    locations: number;
    factions: number;
    npcs: number;
    quests: number;
    encounters: number;
  };
}

/**
 * 1-Klik memuat seluruh paket cerita D&D (Peta, Lokasi + Pin, Faksi, NPC + Rahasia DM,
 * Quest + Objektif, Encounter + Boss, Panduan DM, Sesi Pembuka, & Linimasa) ke campaign baru
 * atau campaign aktif tempat pengguna menjadi DM.
 */
export async function loadAdventurePackAction(
  input: z.infer<typeof loadPackSchema>,
): Promise<LoadAdventurePackResult> {
  const parsed = loadPackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Parameter paket cerita tidak valid." };
  }

  const pack = getAdventurePack(parsed.data.packId);
  if (!pack) {
    return { ok: false, error: "Paket cerita tidak ditemukan." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Silakan masuk terlebih dahulu." };
  }

  let campaignId = parsed.data.targetCampaignId ?? null;
  let nextSessionNumber = 1;

  if (campaignId) {
    // Pastikan pengguna adalah DM di campaign target
    const { data: membership } = await supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership || membership.role !== "dm") {
      return {
        ok: false,
        error: "Hanya Dungeon Master yang dapat memuat paket cerita ke campaign ini.",
      };
    }

    // Perbarui peta dunia & setting campaign jika belum ada atau ingin menimpa peta paket
    const { error: updateErr } = await supabase
      .from("campaigns")
      .update({
        world_map_path: pack.worldMapPath,
        setting: pack.setting,
      })
      .eq("id", campaignId);

    if (updateErr) {
      return { ok: false, error: updateErr.message };
    }

    const { data: latestSess } = await supabase
      .from("campaign_sessions")
      .select("session_number")
      .eq("campaign_id", campaignId)
      .order("session_number", { ascending: false })
      .limit(1)
      .maybeSingle();
    nextSessionNumber = (latestSess?.session_number ?? 0) + 1;
  } else {
    // Buat campaign baru siap main dari paket cerita
    const { data: createdCampaign, error: campErr } = await supabase
      .from("campaigns")
      .insert({
        owner_id: user.id,
        name: pack.title,
        setting: pack.setting,
        description: `${pack.hookSummary}\n\n(${pack.levelRange} · ${pack.durationEstimate})`,
        ruleset_id: "dnd5e-2024",
        difficulty: pack.difficulty,
        status: "active",
        start_date: new Date().toISOString().slice(0, 10),
        world_map_path: pack.worldMapPath,
      })
      .select("id")
      .single();

    if (campErr || !createdCampaign) {
      return {
        ok: false,
        error: campErr?.message ?? "Gagal membuat campaign baru dari paket cerita.",
      };
    }

    campaignId = createdCampaign.id;

    // Jadikan campaign baru ini sebagai campaign aktif
    await supabase
      .from("profiles")
      .update({ active_campaign_id: campaignId })
      .eq("id", user.id);
  }

  // 1. Insert Locations + Map Pins
  const locationIdBySlug = new Map<string, string>();
  for (const loc of pack.locations) {
    const parentId = loc.parentSlug ? (locationIdBySlug.get(loc.parentSlug) ?? null) : null;
    const { data: insertedLoc, error: locErr } = await supabase
      .from("locations")
      .insert({
        campaign_id: campaignId,
        parent_location_id: parentId,
        name: loc.name,
        location_type: loc.locationType,
        summary: loc.summary,
        lore: loc.lore,
        map_x: loc.mapX,
        map_y: loc.mapY,
        is_dm_only: loc.isDmOnly ?? false,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (locErr || !insertedLoc) {
      return { ok: false, error: `Gagal membuat lokasi ${loc.name}: ${locErr?.message ?? ""}` };
    }
    locationIdBySlug.set(loc.slug, insertedLoc.id);
  }

  // 2. Insert Factions
  const factionIdBySlug = new Map<string, string>();
  for (const fac of pack.factions) {
    const { data: insertedFac, error: facErr } = await supabase
      .from("factions")
      .insert({
        campaign_id: campaignId,
        name: fac.name,
        headquarters_location_id: fac.hqLocationSlug
          ? (locationIdBySlug.get(fac.hqLocationSlug) ?? null)
          : null,
        alignment: fac.alignment,
        standing: fac.standing,
        goals: fac.goals,
        description: fac.description,
        is_dm_only: fac.isDmOnly ?? false,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (facErr || !insertedFac) {
      return { ok: false, error: `Gagal membuat faksi ${fac.name}: ${facErr?.message ?? ""}` };
    }
    factionIdBySlug.set(fac.slug, insertedFac.id);
  }

  // 3. Insert NPCs + Strictly DM-Only Secrets
  const npcIdBySlug = new Map<string, string>();
  for (const npc of pack.npcs) {
    const { data: insertedNpc, error: npcErr } = await supabase
      .from("npcs")
      .insert({
        campaign_id: campaignId,
        name: npc.name,
        title_role: npc.titleRole,
        species: npc.species,
        alignment: npc.alignment,
        disposition: npc.disposition,
        location_id: npc.locationSlug ? (locationIdBySlug.get(npc.locationSlug) ?? null) : null,
        faction_id: npc.factionSlug ? (factionIdBySlug.get(npc.factionSlug) ?? null) : null,
        appearance: npc.appearance,
        personality: npc.personality,
        motivation: npc.motivation,
        is_dm_only: npc.isDmOnly ?? false,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (npcErr || !insertedNpc) {
      return { ok: false, error: `Gagal membuat NPC ${npc.name}: ${npcErr?.message ?? ""}` };
    }
    npcIdBySlug.set(npc.slug, insertedNpc.id);

    await supabase.from("npc_dm_secrets").upsert({
      npc_id: insertedNpc.id,
      campaign_id: campaignId,
      secrets: npc.dmSecrets,
      plot_hooks: npc.dmPlotHooks,
      statblock_notes: npc.dmStatblockNotes,
    });
  }

  // 4. Insert Quests + Objectives
  for (const quest of pack.quests) {
    const { data: insertedQuest, error: qErr } = await supabase
      .from("quests")
      .insert({
        campaign_id: campaignId,
        title: quest.title,
        summary: quest.summary,
        status: quest.status,
        priority: quest.priority,
        reward_summary: quest.rewardSummary,
        quest_giver_npc_id: quest.questGiverSlug
          ? (npcIdBySlug.get(quest.questGiverSlug) ?? null)
          : null,
        location_id: quest.locationSlug
          ? (locationIdBySlug.get(quest.locationSlug) ?? null)
          : null,
        is_dm_only: quest.isDmOnly ?? false,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (qErr || !insertedQuest) {
      return { ok: false, error: `Gagal membuat quest ${quest.title}: ${qErr?.message ?? ""}` };
    }

    if (quest.objectives.length > 0) {
      await supabase.from("quest_objectives").insert(
        quest.objectives.map((title, idx) => ({
          quest_id: insertedQuest.id,
          campaign_id: campaignId!,
          title,
          sort_order: idx,
          is_completed: false,
        })),
      );
    }
  }

  // 5. Insert Encounters (including Boss Encounter) in 'prep' mode (DM-only until started!)
  for (const enc of pack.encounters) {
    const { data: insertedEnc, error: encErr } = await supabase
      .from("encounters")
      .insert({
        campaign_id: campaignId,
        created_by: user.id,
        name: enc.name,
        description: enc.description,
        status: "prep",
        round_number: 1,
        active_turn_index: 0,
      })
      .select("id")
      .single();

    if (encErr || !insertedEnc) {
      return {
        ok: false,
        error: `Gagal membuat encounter ${enc.name}: ${encErr?.message ?? ""}`,
      };
    }

    const sortedCombatants = [...enc.combatants].sort((a, b) =>
      b.initiative !== a.initiative
        ? b.initiative - a.initiative
        : b.dexTiebreaker - a.dexTiebreaker,
    );

    const combatantInserts: Database["public"]["Tables"]["encounter_combatants"]["Insert"][] =
      sortedCombatants.map((c) => ({
        encounter_id: insertedEnc.id,
        campaign_id: campaignId!,
        kind: c.kind,
        name: c.name,
        initiative: c.initiative,
        dex_tiebreaker: c.dexTiebreaker,
        armor_class: c.armorClass,
        hp_max: c.hpMax,
        hp_current: c.hpMax,
        hp_temp: 0,
        movement_max: c.movementMax,
        is_hidden: c.isHidden ?? false,
        notes: c.notes,
      }));

    if (combatantInserts.length > 0) {
      await supabase.from("encounter_combatants").insert(combatantInserts);
    }
  }

  // 6. Insert Complete DM Guide + Pack Marker into campaign_notes (strictly DM-only via RLS)
  const improvSummary = [
    "CONTEKAN CEPAT IMPROVISASI DM (TABEL DC)",
    ...pack.improvCheatSheet.dcTable.map(
      (row) => `• ${row.difficulty.id}: ${row.whenToUse.id} (Contoh: ${row.example.id})`,
    ),
    "",
    "DIALOG KHAS & REAKSI NPC",
    ...pack.improvCheatSheet.npcReactions.map(
      (r) =>
        `• ${r.npcName} (${r.role.id}): ${r.catchphrase.id}\n  - Ramah: ${r.ifFriendly.id}\n  - Curiga: ${r.ifSuspicious.id}\n  - Diancam: ${r.ifThreatened.id}`,
    ),
  ].join("\n");

  await supabase.from("campaign_notes").insert({
    campaign_id: campaignId,
    author_id: user.id,
    title: pack.dmGuideTitle,
    category: "lore",
    content: `${formatAdventurePackMarker(pack.id)}\n${pack.dmGuideContent}\n\n${improvSummary}`,
    is_dm_only: true,
  });

  // 7. Insert Opening Session #1 + DM-only Session Prep Notes
  const { data: insertedSession } = await supabase
    .from("campaign_sessions")
    .insert({
      campaign_id: campaignId,
      session_number: nextSessionNumber,
      title: pack.openingSession.title,
      status: "scheduled",
      location_summary: pack.openingSession.locationSummary,
      recap: pack.openingSession.recap,
      events: pack.openingSession.events,
      decisions: [],
      npcs_met: [],
      loot: [],
      created_by: user.id,
    })
    .select("id")
    .single();

  if (insertedSession) {
    await supabase.from("session_dm_notes").upsert({
      session_id: insertedSession.id,
      campaign_id: campaignId,
      private_notes: pack.openingSession.dmPrivateNotes,
    });
  }

  // 8. Insert Initial Timeline Milestones
  if (pack.timeline.length > 0) {
    const today = new Date().toISOString().slice(0, 10);
    await supabase.from("campaign_timeline_events").insert(
      pack.timeline.map((ev) => ({
        campaign_id: campaignId!,
        in_world_date: ev.inWorldDate,
        title: ev.title,
        description: ev.description,
        event_date: today,
        is_dm_only: ev.isDmOnly ?? false,
        created_by: user.id,
      })),
    );
  }

  // 9. Clone editable story copy into public.campaign_stories (keeps starter packs immutable!)
  const clonedStory = buildStoryFromAdventurePack(pack);
  await supabase.from("campaign_stories").upsert(
    {
      campaign_id: campaignId,
      base_pack_id: pack.id,
      story_data: clonedStory as unknown as NonNullable<Json>,
    },
    { onConflict: "campaign_id" },
  );

  revalidatePath("/", "layout");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/world");
  revalidatePath("/combat");
  revalidatePath("/journal");
  revalidatePath("/dashboard");

  return {
    ok: true,
    campaignId,
    stats: {
      locations: pack.locations.length,
      factions: pack.factions.length,
      npcs: pack.npcs.length,
      quests: pack.quests.length,
      encounters: pack.encounters.length,
    },
  };
}
