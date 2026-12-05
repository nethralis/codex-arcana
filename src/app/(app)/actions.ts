"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { roll } from "@/game/dice";
import { checkAndRecordDiceCooldown } from "@/game/dice/cooldown";
import { RULESET_IDS } from "@/game/rulesets";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import {
  createCampaignSchema,
  joinCampaignSchema,
  profileUpdateSchema,
  rollDiceActionSchema,
  type CreateCampaignInput,
  type JoinCampaignInput,
  type ProfileUpdateInput,
  type RollDiceActionInput,
} from "@/lib/validation/schemas";
import type { DiceRollRow, Json } from "@/types/database";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function createCampaignAction(
  input: CreateCampaignInput,
): Promise<ActionResult<{ id: string; inviteCode: string }>> {
  const parsed = createCampaignSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid campaign details." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data: campaign, error } = await supabase
    .from("campaigns")
    .insert({
      owner_id: user.id,
      name: parsed.data.name,
      setting: parsed.data.setting || null,
      description: parsed.data.description || null,
      ruleset_id: parsed.data.rulesetId,
      difficulty: parsed.data.difficulty,
      status: "active",
      start_date: new Date().toISOString().slice(0, 10),
    })
    .select("id, invite_code")
    .single();

  if (error || !campaign) {
    return { ok: false, error: error?.message ?? "Failed to create campaign." };
  }

  await supabase
    .from("profiles")
    .update({ active_campaign_id: campaign.id })
    .eq("id", user.id);

  revalidatePath("/", "layout");
  return { ok: true, data: { id: campaign.id, inviteCode: campaign.invite_code } };
}

export async function joinCampaignAction(
  input: JoinCampaignInput,
): Promise<ActionResult<{ campaignId: string }>> {
  const parsed = joinCampaignSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid invitation code." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data: campaignId, error } = await supabase.rpc("join_campaign", {
    p_invite_code: parsed.data.inviteCode,
  });

  if (error || !campaignId) {
    return { ok: false, error: error?.message ?? "Could not join campaign with that code." };
  }

  await supabase
    .from("profiles")
    .update({ active_campaign_id: campaignId })
    .eq("id", user.id);

  revalidatePath("/", "layout");
  return { ok: true, data: { campaignId } };
}

export async function setActiveCampaignAction(
  campaignId: string | null,
): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  if (campaignId !== null) {
    const { data: membership } = await supabase
      .from("campaign_members")
      .select("campaign_id")
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!membership) {
      return { ok: false, error: "You are not a member of that campaign." };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({ active_campaign_id: campaignId })
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function rollDiceServerAction(
  input: RollDiceActionInput,
): Promise<ActionResult<{ row: DiceRollRow }>> {
  const parsed = rollDiceActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid dice expression." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in to record rolls." };

  const cooldown = checkAndRecordDiceCooldown(user.id);
  if (!cooldown.allowed) {
    return {
      ok: false,
      error: `Tunggu ${cooldown.remainingSeconds}d sebelum melempar dadu lagi.`,
    };
  }

  const campaignId = parsed.data.campaignId ?? null;
  if (campaignId) {
    const { data: membership } = await supabase
      .from("campaign_members")
      .select("campaign_id")
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!membership) {
      return { ok: false, error: "You are not a member of the selected campaign." };
    }
  }

  // Deterministic, cryptographically unbiased server-side calculation
  const computed = roll(parsed.data.expression, {
    mode: parsed.data.mode,
    label: parsed.data.label,
  });

  const admin = createAdminSupabaseClient();
  const [insertRes, profileRes] = await Promise.all([
    admin
      .from("dice_rolls")
      .insert({
        user_id: user.id,
        campaign_id: campaignId,
        character_id: parsed.data.characterId ?? null,
        expression: computed.input,
        notation: computed.notation,
        mode: computed.mode,
        label: computed.label ?? null,
        total: computed.total,
        natural_d20: computed.naturalD20,
        is_critical_hit: computed.isCriticalHit,
        is_critical_fail: computed.isCriticalFail,
        breakdown: computed.breakdown,
        terms: computed.terms as unknown as NonNullable<Json>,
        visibility: campaignId ? parsed.data.visibility : "private",
      })
      .select("*")
      .single(),
    campaignId && parsed.data.visibility !== "private"
      ? supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const savedRow = insertRes.data;
  const error = insertRes.error;
  if (error || !savedRow) {
    return { ok: false, error: error?.message ?? "Failed to record dice roll." };
  }

  if (campaignId && parsed.data.visibility !== "private") {
    const actorName = profileRes.data?.display_name || "Pemain";
    const labelPart = computed.label ? `${computed.label} · ` : "";
    const critPart = computed.isCriticalHit
      ? " (NAT 20!)"
      : computed.isCriticalFail
        ? " (NAT 1!)"
        : "";
    const summary = `${labelPart}${computed.notation} = ${computed.total}${critPart}`;

    await broadcastCampaignEventServer(campaignId, "dice", "rolled", {
      rollId: savedRow.id,
      actorName,
      summary,
      total: computed.total,
      isCrit: computed.isCriticalHit,
      isFumble: computed.isCriticalFail,
    });
  }

  return { ok: true, data: { row: savedRow } };
}

const quickCharacterSchema = z.object({
  name: z.string().trim().min(2, "Character name must be at least 2 characters").max(80),
  speciesName: z.string().trim().min(1, "Select a species").max(60),
  className: z.string().trim().min(1, "Select a class").max(60),
  level: z.number().int().min(1).max(20),
  hitPointsMax: z.number().int().min(1).max(400),
  armorClass: z.number().int().min(5).max(35),
  rulesetId: z.enum(RULESET_IDS as [string, ...string[]]),
  campaignId: z.uuid().nullable().optional(),
});

export type QuickCharacterInput = z.infer<typeof quickCharacterSchema>;

export async function createQuickCharacterAction(
  input: QuickCharacterInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = quickCharacterSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid character fields." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const campaignId = parsed.data.campaignId ?? null;

  const { data: character, error } = await supabase
    .from("characters")
    .insert({
      owner_id: user.id,
      campaign_id: campaignId,
      ruleset_id: parsed.data.rulesetId,
      name: parsed.data.name,
      species_name: parsed.data.speciesName,
      class_name: parsed.data.className,
      level: parsed.data.level,
      hit_points_max: parsed.data.hitPointsMax,
      hit_points_current: parsed.data.hitPointsMax,
      armor_class: parsed.data.armorClass,
    })
    .select("id")
    .single();

  if (error || !character) {
    return { ok: false, error: error?.message ?? "Failed to create character." };
  }

  if (campaignId) {
    await supabase
      .from("campaign_members")
      .update({ character_id: character.id })
      .eq("campaign_id", campaignId)
      .eq("user_id", user.id);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { id: character.id } };
}

const createSessionSchema = z.object({
  campaignId: z.uuid(),
  sessionNumber: z.number().int().min(1).max(9999),
  title: z.string().trim().min(2, "Enter a session title").max(160),
  scheduledAt: z.string().optional(),
  status: z.enum(["scheduled", "completed"]),
  recap: z.string().trim().max(20000).optional(),
});
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export async function createSessionAction(
  input: CreateSessionInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid session data." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const scheduledIso = parsed.data.scheduledAt
    ? new Date(parsed.data.scheduledAt).toISOString()
    : null;

  const { data: sessionRow, error } = await supabase
    .from("campaign_sessions")
    .insert({
      campaign_id: parsed.data.campaignId,
      session_number: parsed.data.sessionNumber,
      title: parsed.data.title,
      scheduled_at: scheduledIso,
      status: parsed.data.status,
      recap: parsed.data.recap || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !sessionRow) {
    return { ok: false, error: error?.message ?? "Only the Dungeon Master can record sessions." };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { id: sessionRow.id } };
}

export async function updateMemberAvailabilityAction(
  campaignId: string,
  availability: "available" | "tentative" | "unavailable",
): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("campaign_members")
    .update({ availability })
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markNotificationsSeenAction(): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("profiles")
    .update({ notifications_seen_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateProfileAction(
  input: ProfileUpdateInput,
): Promise<ActionResult> {
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile values." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      username: parsed.data.username === "" ? null : parsed.data.username,
      bio: parsed.data.bio === "" ? null : parsed.data.bio,
      preferred_ruleset_id: parsed.data.preferredRulesetId,
    })
    .eq("id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "That adventurer handle is already claimed." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
