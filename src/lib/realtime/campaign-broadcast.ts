export type CampaignRealtimeEventType =
  | "skill_check"
  | "handout"
  | "shop"
  | "rest"
  | "combat"
  | "character"
  | "campaign"
  | "proposal"
  | "dice";

/** Canonical Broadcast-Only event names (<50ms latency, 0% Postgres WAL/CPU overhead). */
export type CampaignBroadcastEventName =
  | "combat:patch"
  | "player:spell_cast"
  | "player:proposal"
  | "dice:rolled"
  | "handout:present"
  | "handout:dismiss"
  | "shop:toggle"
  | "skill-check:created"
  | "skill-check:resolved"
  | "skill-check:cancelled"
  | "party:rest"
  | "item:granted"
  | "companion:granted"
  | "campaign:update";

export interface CampaignBroadcastPayload {
  type: CampaignRealtimeEventType;
  eventName: CampaignBroadcastEventName;
  campaignId: string;
  ts: number;
  action?: string;
  meta?: Record<string, unknown>;
}

/** Single Broadcast-Only channel topic per campaign (`codex-broadcast:${campaignId}`). */
export function getCampaignBroadcastTopic(campaignId: string): string {
  return `codex-broadcast:${campaignId}`;
}

/** Maps internal `(type, action)` tuples onto canonical Broadcast-Only event names. */
export function resolveBroadcastEventName(
  type: CampaignRealtimeEventType,
  action?: string,
): CampaignBroadcastEventName {
  if (type === "combat") {
    return action === "spell_cast" ? "player:spell_cast" : "combat:patch";
  }
  if (type === "proposal") return "player:proposal";
  if (type === "dice") return "dice:rolled";
  if (type === "handout") {
    return action === "dismissed" ? "handout:dismiss" : "handout:present";
  }
  if (type === "shop") return "shop:toggle";
  if (type === "skill_check") {
    if (action === "resolved") return "skill-check:resolved";
    if (action === "cancelled") return "skill-check:cancelled";
    return "skill-check:created";
  }
  if (type === "rest") return "party:rest";
  if (type === "character" && action === "item_granted") return "item:granted";
  if (type === "character" && action === "companion_granted") {
    return "companion:granted";
  }
  return "campaign:update";
}

/**
 * Server-side zero-latency Broadcast-Only push via Supabase Realtime REST API.
 * Uses 0% Postgres CPU/WAL (no postgres_changes polling).
 * Safe no-op on network error/timeout so Server Actions are never blocked.
 */
export async function broadcastCampaignEventServer(
  campaignId: string | null | undefined,
  type: CampaignRealtimeEventType,
  action?: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  if (!campaignId) return;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !apiKey) return;

  const endpoint = `${supabaseUrl.replace(/\/$/, "")}/realtime/v1/api/broadcast`;
  const eventName = resolveBroadcastEventName(type, action);
  const payload: CampaignBroadcastPayload = {
    type,
    eventName,
    campaignId,
    ts: Date.now(),
    ...(action ? { action } : {}),
    ...(meta ? { meta } : {}),
  };

  try {
    await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: getCampaignBroadcastTopic(campaignId),
            event: "campaign_update",
            payload,
          },
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Non-fatal: users also have the floating Soft Refresh fallback button
  }
}
