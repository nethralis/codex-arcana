"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { RULESET_IDS } from "@/game/rulesets";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import type { CampaignRole } from "@/types/database";

export interface CampaignActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const updateCampaignSchema = z.object({
  campaignId: z.uuid(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  setting: z.string().trim().max(120).optional(),
  description: z.string().trim().max(4000).optional(),
  coverPath: z.string().trim().max(500).optional(),
  rulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
  difficulty: z.enum(["casual", "standard", "hard", "deadly"]),
  status: z.enum(["planning", "active", "on_hold", "completed", "archived"]),
  startDate: z.string().optional(),
});

export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;

export async function updateCampaignAction(
  input: UpdateCampaignInput,
): Promise<CampaignActionResult> {
  const parsed = updateCampaignSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid campaign fields.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaigns")
    .update({
      name: d.name,
      setting: d.setting || null,
      description: d.description || null,
      cover_path: d.coverPath || null,
      ruleset_id: d.rulesetId,
      difficulty: d.difficulty,
      status: d.status,
      start_date: d.startDate || null,
    })
    .eq("id", d.campaignId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  revalidatePath(`/campaigns/${d.campaignId}`);
  return { ok: true };
}

export async function deleteCampaignAction(
  campaignId: string,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaigns")
    .delete()
    .eq("id", campaignId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function regenerateCampaignInviteAction(
  campaignId: string,
): Promise<CampaignActionResult<{ inviteCode: string }>> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("regenerate_invite_code", {
    p_campaign_id: campaignId,
  });
  if (error || !data) {
    return { ok: false, error: error?.message ?? "Only a DM can regenerate codes." };
  }
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/campaigns");
  return { ok: true, data: { inviteCode: data } };
}

export async function setCampaignMemberRoleAction(
  campaignId: string,
  targetUserId: string,
  role: CampaignRole,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("set_member_role", {
    p_campaign_id: campaignId,
    p_user_id: targetUserId,
    p_role: role,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/party");
  return { ok: true };
}

export async function removeCampaignMemberAction(
  campaignId: string,
  targetUserId: string,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaign_members")
    .delete()
    .eq("campaign_id", campaignId)
    .eq("user_id", targetUserId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  revalidatePath(`/campaigns/${campaignId}`);
  return { ok: true };
}

/**
 * Cleanly removes the signed-in player/guest from a campaign:
 * - Prevents campaign owner from leaving (owner should delete campaign instead).
 * - Deletes membership row in `campaign_members`.
 * - Unlinks user's characters from this `campaign_id` (`campaign_id = null`).
 * - Switches `profiles.active_campaign_id` to next remaining campaign (or `null`) if needed.
 */
export async function leaveCampaignAction(
  campaignId: string,
): Promise<CampaignActionResult<{ nextActiveCampaignId: string | null }>> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Kamu harus masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: camp } = await admin
    .from("campaigns")
    .select("id, owner_id, name")
    .eq("id", campaignId)
    .maybeSingle();

  if (!camp) return { ok: false, error: "Campaign tidak ditemukan." };
  if (camp.owner_id === user.id) {
    return {
      ok: false,
      error:
        "Pembuat campaign tidak dapat keluar — gunakan Hapus Campaign jika ingin menutup campaign ini.",
    };
  }

  const { error: delErr } = await admin
    .from("campaign_members")
    .delete()
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id);

  if (delErr) return { ok: false, error: delErr.message };

  // Unlink user's characters from this campaign cleanly so they don't carry stale campaign_id
  await admin
    .from("characters")
    .update({ campaign_id: null })
    .eq("owner_id", user.id)
    .eq("campaign_id", campaignId);

  // Switch active_campaign_id to another remaining campaign (or null) if user just left their active campaign
  const { data: profile } = await admin
    .from("profiles")
    .select("active_campaign_id")
    .eq("id", user.id)
    .maybeSingle();

  let nextActiveCampaignId: string | null = profile?.active_campaign_id ?? null;
  if (profile?.active_campaign_id === campaignId) {
    const { data: remaining } = await admin
      .from("campaign_members")
      .select("campaign_id")
      .eq("user_id", user.id)
      .order("joined_at", { ascending: false })
      .limit(1);
    nextActiveCampaignId = remaining?.[0]?.campaign_id ?? null;
    await admin
      .from("profiles")
      .update({ active_campaign_id: nextActiveCampaignId })
      .eq("id", user.id);
  }

  revalidatePath("/", "layout");
  revalidatePath("/campaigns");
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/party");
  revalidatePath("/combat");
  return { ok: true, data: { nextActiveCampaignId } };
}

export async function linkCharacterToCampaignAction(
  campaignId: string,
  characterId: string | null,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  if (characterId) {
    await supabase
      .from("characters")
      .update({ campaign_id: campaignId })
      .eq("id", characterId)
      .eq("owner_id", user.id);
  }

  const { error } = await supabase
    .from("campaign_members")
    .update({ character_id: characterId })
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/party");
  revalidatePath("/dashboard");
  return { ok: true };
}

const campaignNoteSchema = z.object({
  id: z.uuid().optional(),
  campaignId: z.uuid(),
  title: z.string().trim().min(2, "Enter a note title").max(140),
  category: z.enum(["general", "lore", "npc", "quest", "secret", "rules"]),
  content: z.string().trim().max(20000),
  isDmOnly: z.boolean(),
});

export type CampaignNoteInput = z.infer<typeof campaignNoteSchema>;

export async function saveCampaignNoteAction(
  input: CampaignNoteInput,
): Promise<CampaignActionResult> {
  const parsed = campaignNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid note fields.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  if (d.id) {
    const { error } = await supabase
      .from("campaign_notes")
      .update({
        title: d.title,
        category: d.category,
        content: d.content,
        is_dm_only: d.isDmOnly,
      })
      .eq("id", d.id)
      .eq("campaign_id", d.campaignId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("campaign_notes").insert({
      campaign_id: d.campaignId,
      author_id: user.id,
      title: d.title,
      category: d.category,
      content: d.content,
      is_dm_only: d.isDmOnly,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath(`/campaigns/${d.campaignId}`);
  return { ok: true };
}

export async function deleteCampaignNoteAction(
  campaignId: string,
  noteId: string,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaign_notes")
    .delete()
    .eq("id", noteId)
    .eq("campaign_id", campaignId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${campaignId}`);
  return { ok: true };
}

const timelineEventSchema = z.object({
  campaignId: z.uuid(),
  inWorldDate: z.string().trim().max(80),
  title: z.string().trim().min(2, "Enter a milestone title").max(160),
  description: z.string().trim().max(4000),
  eventDate: z.string().optional(),
  isDmOnly: z.boolean(),
});

export type TimelineEventInput = z.infer<typeof timelineEventSchema>;

export async function createTimelineEventAction(
  input: TimelineEventInput,
): Promise<CampaignActionResult> {
  const parsed = timelineEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid timeline event.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const { error } = await supabase.from("campaign_timeline_events").insert({
    campaign_id: d.campaignId,
    in_world_date: d.inWorldDate,
    title: d.title,
    description: d.description,
    event_date: d.eventDate || new Date().toISOString().slice(0, 10),
    is_dm_only: d.isDmOnly,
    created_by: user.id,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${d.campaignId}`);
  return { ok: true };
}

export async function deleteTimelineEventAction(
  campaignId: string,
  eventId: string,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaign_timeline_events")
    .delete()
    .eq("id", eventId)
    .eq("campaign_id", campaignId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${campaignId}`);
  return { ok: true };
}

const richSessionSchema = z.object({
  id: z.uuid().optional(),
  campaignId: z.uuid(),
  sessionNumber: z.number().int().min(1).max(9999),
  title: z.string().trim().min(2, "Enter a session title").max(160),
  scheduledAt: z.string().optional(),
  status: z.enum(["scheduled", "completed", "cancelled"]),
  locationSummary: z.string().trim().max(200).optional(),
  recap: z.string().trim().max(20000).optional(),
  events: z.array(z.string().trim().max(240)).max(30),
  decisions: z.array(z.string().trim().max(240)).max(30),
  npcsMet: z.array(z.string().trim().max(120)).max(30),
  loot: z.array(z.string().trim().max(160)).max(30),
  questProgress: z.string().trim().max(4000).optional(),
  dmPrivateNotes: z.string().trim().max(20000).optional(),
});

export type RichSessionInput = z.infer<typeof richSessionSchema>;

export async function saveRichSessionAction(
  input: RichSessionInput,
): Promise<CampaignActionResult<{ id: string }>> {
  const parsed = richSessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid session fields.",
    };
  }
  const d = parsed.data;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not signed in." };

  const scheduledIso = d.scheduledAt ? new Date(d.scheduledAt).toISOString() : null;
  let sessionId = d.id;

  if (sessionId) {
    const { error } = await supabase
      .from("campaign_sessions")
      .update({
        session_number: d.sessionNumber,
        title: d.title,
        scheduled_at: scheduledIso,
        status: d.status,
        location_summary: d.locationSummary || null,
        recap: d.recap || null,
        events: d.events.filter(Boolean),
        decisions: d.decisions.filter(Boolean),
        npcs_met: d.npcsMet.filter(Boolean),
        loot: d.loot.filter(Boolean),
        quest_progress: d.questProgress || null,
      })
      .eq("id", sessionId)
      .eq("campaign_id", d.campaignId);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data: created, error } = await supabase
      .from("campaign_sessions")
      .insert({
        campaign_id: d.campaignId,
        session_number: d.sessionNumber,
        title: d.title,
        scheduled_at: scheduledIso,
        status: d.status,
        location_summary: d.locationSummary || null,
        recap: d.recap || null,
        events: d.events.filter(Boolean),
        decisions: d.decisions.filter(Boolean),
        npcs_met: d.npcsMet.filter(Boolean),
        loot: d.loot.filter(Boolean),
        quest_progress: d.questProgress || null,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error || !created) {
      return { ok: false, error: error?.message ?? "Only DMs can log sessions." };
    }
    sessionId = created.id;
  }

  if (d.dmPrivateNotes !== undefined) {
    await supabase.from("session_dm_notes").upsert({
      session_id: sessionId,
      campaign_id: d.campaignId,
      private_notes: d.dmPrivateNotes,
    });
  }

  revalidatePath(`/campaigns/${d.campaignId}`);
  revalidatePath("/journal");
  revalidatePath("/dashboard");
  return { ok: true, data: { id: sessionId } };
}

export async function deleteSessionAction(
  campaignId: string,
  sessionId: string,
): Promise<CampaignActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("campaign_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("campaign_id", campaignId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath("/journal");
  revalidatePath("/dashboard");
  return { ok: true };
}
