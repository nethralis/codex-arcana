export type CampaignRealtimeEventType =
  | "skill_check"
  | "handout"
  | "shop"
  | "rest"
  | "combat"
  | "character"
  | "campaign";

export interface CampaignBroadcastPayload {
  type: CampaignRealtimeEventType;
  campaignId: string;
  ts: number;
  action?: string;
  meta?: Record<string, unknown>;
}

export function getCampaignBroadcastTopic(campaignId: string): string {
  return `campaign:${campaignId}:events`;
}

/**
 * Server-side zero-latency broadcast via Supabase Realtime REST Broadcast API.
 * Safe no-op on error or timeout so Server Actions are never blocked.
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
  const payload: CampaignBroadcastPayload = {
    type,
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
    // Non-fatal: postgres_changes still serves as backup transport
  }
}
