"use server";

import { z } from "zod";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { broadcastCampaignEventServer } from "@/lib/realtime/campaign-broadcast";
import type { ActiveCampaignHandout } from "@/lib/data/handouts-data";
import {
  mergeHandoutPinsAndTokens,
  splitHandoutPinsAndTokens,
  type HandoutPartyToken,
  type HandoutTokenScale,
} from "@/game/handouts/handout-tokens";
import type { Json } from "@/types/database";

const publicHandoutPinSchema = z.object({
  id: z.string().trim().min(1).max(120),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  label: z.string().trim().min(1).max(120),
  pinType: z.enum(["location", "npc", "trap", "loot", "combat"]).default("location"),
  portraitUrl: z.string().trim().max(4000).nullable().optional(),
  summary: z.string().trim().max(280).optional().default(""),
});

const presentHandoutSchema = z.object({
  campaignId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(240).optional().default(""),
  imageUrl: z.string().trim().min(1).max(4000),
  kind: z.enum(["scene", "portrait", "map", "item"]).default("scene"),
  /** Optional list of target user UUIDs; null/empty = visible to ALL campaign players */
  targetUserIds: z.array(z.string().uuid()).nullable().optional(),
  /** Optional strictly player-safe public pins rendered over the handout */
  pins: z.array(publicHandoutPinSchema).max(40).optional().default([]),
});

export interface HandoutActionResult {
  ok: boolean;
  error?: string;
  handoutId?: string;
  handout?: ActiveCampaignHandout;
}

/**
 * DM-only action: projects a clean visual handout (scene, portrait, or map)
 * live to all connected players' screens via Supabase Realtime.
 */
export async function presentHandoutAction(
  input: z.infer<typeof presentHandoutSchema>,
): Promise<HandoutActionResult> {
  // Clamp potentially long Story Guide captions/pin summaries before schema validation
  const sanitizedInput = {
    ...input,
    title: (input.title ?? "").trim().slice(0, 160) || "Handout DM",
    subtitle: (input.subtitle ?? "").trim().slice(0, 240),
    imageUrl: (input.imageUrl ?? "").trim().slice(0, 4000),
    pins: Array.isArray(input.pins)
      ? input.pins.slice(0, 40).map((p) => ({
          ...p,
          id: (p.id ?? "").trim().slice(0, 120),
          label: (p.label ?? "").trim().slice(0, 120) || "Pin",
          portraitUrl: p.portraitUrl ? p.portraitUrl.trim().slice(0, 4000) : null,
          summary: (p.summary ?? "").trim().slice(0, 280),
        }))
      : [],
  };

  const parsed = presentHandoutSchema.safeParse(sanitizedInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data handout tidak valid.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const d = parsed.data;
  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", d.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat menampilkan handout ke pemain.",
    };
  }

  // Multi-Handout support: keep existing active handouts open so DM can show >1 simultaneously!
  // Only deactivate oldest overflow if campaign already has >= 8 active handouts.
  const { data: existingActive } = await admin
    .from("campaign_handouts")
    .select("id")
    .eq("campaign_id", d.campaignId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (existingActive && existingActive.length >= 8) {
    const staleIds = existingActive.slice(7).map((r) => r.id);
    if (staleIds.length > 0) {
      await admin
        .from("campaign_handouts")
        .update({ is_active: false, dismissed_at: new Date().toISOString() })
        .in("id", staleIds);
    }
  }

  const targetIds =
    d.targetUserIds && d.targetUserIds.length > 0 ? d.targetUserIds : null;

  const { data: created, error } = await admin
    .from("campaign_handouts")
    .insert({
      campaign_id: d.campaignId,
      presented_by: user.id,
      title: d.title,
      subtitle: d.subtitle,
      image_url: d.imageUrl,
      kind: d.kind,
      target_user_ids: targetIds,
      pins: (d.pins ?? []) as unknown as NonNullable<Json>,
      is_active: true,
    })
    .select(
      "id, campaign_id, presented_by, title, subtitle, image_url, kind, is_active, target_user_ids, pins, created_at",
    )
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: error?.message ?? "Gagal menampilkan handout ke pemain.",
    };
  }

  const activeHandout: ActiveCampaignHandout = {
    ...created,
    kind:
      created.kind === "portrait" ||
      created.kind === "map" ||
      created.kind === "item"
        ? created.kind
        : "scene",
    pins: d.pins ?? [],
  };

  // Only include full handout payload in broadcast when public (private handouts stay RLS-gated)
  await broadcastCampaignEventServer(
    d.campaignId,
    "handout",
    "presented",
    targetIds
      ? { isPrivate: true }
      : {
          handout: activeHandout,
        },
  );

  return { ok: true, handoutId: created.id, handout: activeHandout };
}

/**
 * DM-only action: dismisses a single active handout (when handoutId is provided)
 * OR recalls ALL active handouts in the campaign (when handoutId is omitted).
 */
export async function dismissHandoutAction(
  campaignId: string,
  handoutId?: string | null,
): Promise<HandoutActionResult> {
  const idParsed = z.string().uuid().safeParse(campaignId);
  if (!idParsed.success) {
    return { ok: false, error: "Campaign ID tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat menarik kembali handout.",
    };
  }

  let query = admin
    .from("campaign_handouts")
    .update({ is_active: false, dismissed_at: new Date().toISOString() })
    .eq("campaign_id", campaignId)
    .eq("is_active", true);

  const validHandoutId =
    handoutId && z.string().uuid().safeParse(handoutId).success
      ? handoutId
      : null;

  if (validHandoutId) {
    query = query.eq("id", validHandoutId);
  }

  const { error } = await query;

  if (error) {
    return { ok: false, error: error.message };
  }

  await broadcastCampaignEventServer(campaignId, "handout", "dismissed", {
    dismissed: true,
    ...(validHandoutId ? { handoutId: validHandoutId } : { all: true }),
  });

  return { ok: true, handoutId: validHandoutId ?? undefined };
}

const partyTokenSchema = z.object({
  id: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(80),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  portraitUrl: z.string().trim().max(4000).nullable().optional(),
});

/**
 * DM-only action: updates party token positions & token size ("small" | "medium" | "large")
 * over a Map / Scene Handout and broadcasts them live to all players (players are read-only).
 */
export async function updateHandoutPartyTokensAction(input: {
  campaignId: string;
  handoutId: string;
  partyTokens: HandoutPartyToken[];
  tokenScale: HandoutTokenScale;
}): Promise<HandoutActionResult> {
  const parsed = z
    .object({
      campaignId: z.string().uuid(),
      handoutId: z.string().uuid(),
      partyTokens: z.array(partyTokenSchema).max(16),
      tokenScale: z.enum(["small", "medium", "large"]),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: "Data token handout tidak valid." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Silakan masuk terlebih dahulu." };

  const admin = createAdminSupabaseClient();
  const { data: membership } = await admin
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", parsed.data.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return {
      ok: false,
      error: "Hanya Dungeon Master yang dapat memindahkan token di Map Handout.",
    };
  }

  const { data: existing } = await admin
    .from("campaign_handouts")
    .select("id, pins")
    .eq("id", parsed.data.handoutId)
    .eq("campaign_id", parsed.data.campaignId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Handout tidak ditemukan." };
  }

  const { pins } = splitHandoutPinsAndTokens(existing.pins);
  const merged = mergeHandoutPinsAndTokens(
    pins,
    parsed.data.partyTokens,
    parsed.data.tokenScale,
  );

  const { error } = await admin
    .from("campaign_handouts")
    .update({ pins: merged as unknown as NonNullable<Json> })
    .eq("id", parsed.data.handoutId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await broadcastCampaignEventServer(
    parsed.data.campaignId,
    "handout",
    "tokens_updated",
    {
      handoutId: parsed.data.handoutId,
      partyTokens: parsed.data.partyTokens,
      tokenScale: parsed.data.tokenScale,
    },
  );

  return { ok: true, handoutId: parsed.data.handoutId };
}
