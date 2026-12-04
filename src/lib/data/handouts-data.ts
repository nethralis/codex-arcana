import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { PublicHandoutPin, StoryPinKind } from "@/game/adventures/pin-visibility";

export type HandoutKind = "scene" | "portrait" | "map" | "item";

export type { PublicHandoutPin };

export interface ActiveCampaignHandout {
  id: string;
  campaign_id: string;
  presented_by: string;
  title: string;
  subtitle: string;
  image_url: string;
  kind: HandoutKind;
  is_active: boolean;
  target_user_ids: string[] | null;
  pins: PublicHandoutPin[];
  created_at: string;
}

function parsePublicPins(raw: unknown): PublicHandoutPin[] {
  if (!Array.isArray(raw)) return [];
  const validKinds = new Set<StoryPinKind>([
    "location",
    "npc",
    "trap",
    "loot",
    "combat",
  ]);
  const out: PublicHandoutPin[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id : "";
    const label = typeof obj.label === "string" ? obj.label : "";
    const x = typeof obj.x === "number" && Number.isFinite(obj.x) ? obj.x : null;
    const y = typeof obj.y === "number" && Number.isFinite(obj.y) ? obj.y : null;
    if (!id || !label || x === null || y === null) continue;
    const rawKind = typeof obj.pinType === "string" ? obj.pinType : "location";
    const pinType: StoryPinKind = validKinds.has(rawKind as StoryPinKind)
      ? (rawKind as StoryPinKind)
      : "location";
    out.push({
      id,
      x: Math.max(2, Math.min(98, x)),
      y: Math.max(2, Math.min(98, y)),
      label: label.slice(0, 120),
      pinType,
      portraitUrl:
        typeof obj.portraitUrl === "string" && obj.portraitUrl.trim().length > 0
          ? obj.portraitUrl.trim()
          : null,
      summary: typeof obj.summary === "string" ? obj.summary.slice(0, 280) : "",
    });
  }
  return out;
}

/**
 * Returns the currently active projected DM handout for a campaign, if any.
 * Strictly contains only player-safe title, subtitle, image URL, and sanitized public pins.
 * RLS automatically filters private handouts (`target_user_ids`) per authenticated user.
 */
export async function getActiveCampaignHandout(
  campaignId: string,
): Promise<ActiveCampaignHandout | null> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("campaign_handouts")
    .select(
      "id, campaign_id, presented_by, title, subtitle, image_url, kind, is_active, target_user_ids, pins, created_at",
    )
    .eq("campaign_id", campaignId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return null;

  return {
    ...data,
    kind:
      data.kind === "portrait" || data.kind === "map" || data.kind === "item"
        ? data.kind
        : "scene",
    pins: parsePublicPins(data.pins),
  };
}
