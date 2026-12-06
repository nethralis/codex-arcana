import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { PublicHandoutPin } from "@/game/adventures/pin-visibility";
import {
  splitHandoutPinsAndTokens,
  type HandoutPartyToken,
  type HandoutTokenScale,
} from "@/game/handouts/handout-tokens";

export type HandoutKind = "scene" | "portrait" | "map" | "item";

export type { PublicHandoutPin, HandoutPartyToken, HandoutTokenScale };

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
  partyTokens?: HandoutPartyToken[];
  tokenScale?: HandoutTokenScale;
  created_at: string;
}

function hydrateHandoutRow(row: {
  id: string;
  campaign_id: string;
  presented_by: string;
  title: string;
  subtitle: string;
  image_url: string;
  kind: string;
  is_active: boolean;
  target_user_ids: string[] | null;
  pins: unknown;
  created_at: string;
}): ActiveCampaignHandout {
  const { pins, partyTokens, tokenScale } = splitHandoutPinsAndTokens(row.pins);
  return {
    ...row,
    kind:
      row.kind === "portrait" || row.kind === "map" || row.kind === "item"
        ? row.kind
        : "scene",
    pins,
    partyTokens,
    tokenScale,
  };
}

/**
 * Returns ALL currently active projected DM handouts for a campaign (newest first),
 * supporting Multi-Handout tabs and DM-placed party tokens.
 * RLS automatically filters private handouts (`target_user_ids`) per authenticated user.
 */
export async function getActiveCampaignHandouts(
  campaignId: string,
): Promise<ActiveCampaignHandout[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("campaign_handouts")
    .select(
      "id, campaign_id, presented_by, title, subtitle, image_url, kind, is_active, target_user_ids, pins, created_at",
    )
    .eq("campaign_id", campaignId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!data || data.length === 0) return [];
  return data.map(hydrateHandoutRow);
}

/**
 * Returns the most recent active projected DM handout for a campaign, if any.
 */
export async function getActiveCampaignHandout(
  campaignId: string,
): Promise<ActiveCampaignHandout | null> {
  const list = await getActiveCampaignHandouts(campaignId);
  return list[0] ?? null;
}
