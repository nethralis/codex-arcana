"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  getCampaignBroadcastTopic,
  type CampaignRealtimeEventType,
} from "./campaign-broadcast";
import { invalidateCampaignLiveCache } from "./campaign-live-client";

export type RealtimeStatus = "idle" | "connecting" | "live" | "offline";

export type CampaignRealtimeTable =
  | "campaigns"
  | "characters"
  | "skill_check_requests"
  | "campaign_handouts"
  | "encounters"
  | "encounter_combatants"
  | "dice_rolls"
  | "activity_log";

const TABLE_TO_EVENT: Record<CampaignRealtimeTable, CampaignRealtimeEventType> = {
  campaigns: "campaign",
  characters: "character",
  skill_check_requests: "skill_check",
  campaign_handouts: "handout",
  encounters: "combat",
  encounter_combatants: "combat",
  dice_rolls: "character",
  activity_log: "campaign",
};

interface BusSubscriber {
  tables: Set<CampaignRealtimeTable>;
  events: Set<CampaignRealtimeEventType>;
  onEvent: (
    eventType: CampaignRealtimeEventType,
    source: string,
    meta?: Record<string, unknown>,
  ) => void;
  onStatus: (status: RealtimeStatus) => void;
}

interface CampaignBusEntry {
  campaignId: string;
  /** Single multiplexed Realtime channel (Broadcast + filtered Postgres Changes) */
  channel: RealtimeChannel;
  status: RealtimeStatus;
  subscribers: Set<BusSubscriber>;
  missedWhileHidden: boolean;
  cleanupWindowListeners: () => void;
}

const busRegistry = new Map<string, CampaignBusEntry>();

function isTabVisible(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState === "visible" && !document.hidden;
}

function notifySubscribers(
  entry: CampaignBusEntry,
  eventType: CampaignRealtimeEventType,
  source: string,
  table?: CampaignRealtimeTable,
  meta?: Record<string, unknown>,
) {
  // Always invalidate short client cache when a real event arrives
  invalidateCampaignLiveCache(entry.campaignId);

  // Pause fan-out while tab is in background; flush 1x cleanly when user returns!
  if (!isTabVisible()) {
    entry.missedWhileHidden = true;
    return;
  }

  for (const sub of entry.subscribers) {
    const matchesTable = table ? sub.tables.has(table) : false;
    const matchesEvent = sub.events.has(eventType);
    if (matchesTable || matchesEvent || sub.events.size === 0) {
      sub.onEvent(eventType, source, meta);
    }
  }
}

function setBusStatus(entry: CampaignBusEntry, status: RealtimeStatus) {
  if (entry.status === status) return;
  entry.status = status;
  for (const sub of entry.subscribers) {
    sub.onStatus(status);
  }
}

function getOrCreateBus(campaignId: string): CampaignBusEntry {
  const existing = busRegistry.get(campaignId);
  if (existing) return existing;

  const supabase = createBrowserSupabaseClient();
  const topic = getCampaignBroadcastTopic(campaignId);

  // SINGLE multiplexed channel per campaign (50% fewer Supabase Free Tier connections!)
  const channel = supabase.channel(topic, {
    config: { broadcast: { self: false } },
  });

  const entry: CampaignBusEntry = {
    campaignId,
    channel,
    status: "connecting",
    subscribers: new Set(),
    missedWhileHidden: false,
    cleanupWindowListeners: () => {},
  };

  // 1. Ultra-fast Broadcast listener on the shared campaign topic
  channel.on("broadcast", { event: "campaign_update" }, (msg) => {
    const payload = msg.payload as
      | {
          type?: CampaignRealtimeEventType;
          action?: string;
          meta?: Record<string, unknown>;
        }
      | undefined;
    const evType: CampaignRealtimeEventType = payload?.type ?? "campaign";
    notifySubscribers(
      entry,
      evType,
      payload?.action ?? "broadcast",
      undefined,
      payload?.meta,
    );
  });

  // 2. Strictly campaign-filtered Postgres Changes on the SAME single channel
  const pgTables: {
    table: CampaignRealtimeTable;
    filter: string;
  }[] = [
    { table: "skill_check_requests", filter: `campaign_id=eq.${campaignId}` },
    { table: "campaign_handouts", filter: `campaign_id=eq.${campaignId}` },
    { table: "encounters", filter: `campaign_id=eq.${campaignId}` },
    { table: "encounter_combatants", filter: `campaign_id=eq.${campaignId}` },
    { table: "campaigns", filter: `id=eq.${campaignId}` },
    { table: "characters", filter: `campaign_id=eq.${campaignId}` },
    { table: "dice_rolls", filter: `campaign_id=eq.${campaignId}` },
  ];

  for (const cfg of pgTables) {
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: cfg.table,
        filter: cfg.filter,
      },
      () => {
        const evType = TABLE_TO_EVENT[cfg.table];
        notifySubscribers(entry, evType, `pg:${cfg.table}`, cfg.table);
      },
    );
  }

  channel.subscribe((state) => {
    if (state === "SUBSCRIBED") {
      setBusStatus(entry, "live");
    } else if (
      state === "CHANNEL_ERROR" ||
      state === "TIMED_OUT" ||
      state === "CLOSED"
    ) {
      setBusStatus(entry, "offline");
    }
  });

  // 3. Flush exactly 1 catch-up sync when returning to a hidden tab that missed events
  const handleVisibilityResume = () => {
    if (!isTabVisible()) return;
    if (!entry.missedWhileHidden) return;
    entry.missedWhileHidden = false;
    invalidateCampaignLiveCache(entry.campaignId);
    for (const sub of entry.subscribers) {
      sub.onEvent("campaign", "visibility_resume");
    }
  };

  const handleOnline = () => {
    if (!isTabVisible()) {
      entry.missedWhileHidden = true;
      return;
    }
    invalidateCampaignLiveCache(entry.campaignId);
    for (const sub of entry.subscribers) {
      sub.onEvent("campaign", "online_resume");
    }
  };

  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityResume);
    window.addEventListener("online", handleOnline);
    entry.cleanupWindowListeners = () => {
      document.removeEventListener("visibilitychange", handleVisibilityResume);
      window.removeEventListener("online", handleOnline);
    };
  }

  busRegistry.set(campaignId, entry);
  return entry;
}

export function triggerLocalCampaignSoftRefresh(
  campaignId?: string | null,
): void {
  invalidateCampaignLiveCache(campaignId);
  if (campaignId) {
    const entry = busRegistry.get(campaignId);
    if (entry) {
      entry.missedWhileHidden = false;
      for (const sub of entry.subscribers) {
        sub.onEvent("campaign", "soft_refresh");
      }
    }
    return;
  }
  for (const entry of busRegistry.values()) {
    entry.missedWhileHidden = false;
    for (const sub of entry.subscribers) {
      sub.onEvent("campaign", "soft_refresh");
    }
  }
}

export function subscribeCampaignBus(
  campaignId: string,
  subscriber: BusSubscriber,
): { unsubscribe: () => void; initialStatus: RealtimeStatus } {
  const entry = getOrCreateBus(campaignId);
  entry.subscribers.add(subscriber);

  return {
    initialStatus: entry.status,
    unsubscribe: () => {
      entry.subscribers.delete(subscriber);
      if (entry.subscribers.size === 0) {
        entry.cleanupWindowListeners();
        const supabase = createBrowserSupabaseClient();
        void supabase.removeChannel(entry.channel);
        busRegistry.delete(campaignId);
      }
    },
  };
}
