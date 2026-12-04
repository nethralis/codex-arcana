"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  getCampaignBroadcastTopic,
  type CampaignRealtimeEventType,
} from "./campaign-broadcast";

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
  broadcastChannel: RealtimeChannel;
  postgresChannel: RealtimeChannel;
  status: RealtimeStatus;
  subscribers: Set<BusSubscriber>;
  cleanupWindowListeners: () => void;
}

const busRegistry = new Map<string, CampaignBusEntry>();

function notifySubscribers(
  entry: CampaignBusEntry,
  eventType: CampaignRealtimeEventType,
  source: string,
  table?: CampaignRealtimeTable,
  meta?: Record<string, unknown>,
) {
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

  const entry: CampaignBusEntry = {
    campaignId,
    broadcastChannel: supabase.channel(topic, {
      config: { broadcast: { self: false } },
    }),
    postgresChannel: supabase.channel(`campaign-pg:${campaignId}`),
    status: "connecting",
    subscribers: new Set(),
    cleanupWindowListeners: () => {},
  };

  let broadcastReady = false;
  let postgresReady = false;

  const recomputeStatus = (failed = false) => {
    if (broadcastReady || postgresReady) {
      setBusStatus(entry, "live");
    } else if (failed) {
      setBusStatus(entry, "offline");
    }
  };

  // 1. Ultra-fast Broadcast channel (fires <100ms from DM Server Actions)
  entry.broadcastChannel
    .on("broadcast", { event: "campaign_update" }, (msg) => {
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
    })
    .subscribe((state) => {
      if (state === "SUBSCRIBED") {
        broadcastReady = true;
        recomputeStatus();
      } else if (
        state === "CHANNEL_ERROR" ||
        state === "TIMED_OUT" ||
        state === "CLOSED"
      ) {
        broadcastReady = false;
        recomputeStatus(true);
      }
    });

  // 2. Authoritative Postgres Changes channel (backup + direct DB mutations)
  const pgTables: {
    table: CampaignRealtimeTable;
    filter?: string;
  }[] = [
    { table: "skill_check_requests", filter: `campaign_id=eq.${campaignId}` },
    { table: "campaign_handouts", filter: `campaign_id=eq.${campaignId}` },
    { table: "encounters", filter: `campaign_id=eq.${campaignId}` },
    { table: "encounter_combatants" },
    { table: "campaigns", filter: `id=eq.${campaignId}` },
    { table: "characters", filter: `campaign_id=eq.${campaignId}` },
    { table: "dice_rolls", filter: `campaign_id=eq.${campaignId}` },
  ];

  for (const cfg of pgTables) {
    entry.postgresChannel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: cfg.table,
        ...(cfg.filter ? { filter: cfg.filter } : {}),
      },
      () => {
        const evType = TABLE_TO_EVENT[cfg.table];
        notifySubscribers(entry, evType, `pg:${cfg.table}`, cfg.table);
      },
    );
  }

  entry.postgresChannel.subscribe((state) => {
    if (state === "SUBSCRIBED") {
      postgresReady = true;
      recomputeStatus();
    } else if (
      state === "CHANNEL_ERROR" ||
      state === "TIMED_OUT" ||
      state === "CLOSED"
    ) {
      postgresReady = false;
      recomputeStatus(true);
    }
  });

  // 3. Mobile wake-up / reconnect catch-up sync
  const handleWakeSync = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      for (const sub of entry.subscribers) {
        sub.onEvent("campaign", "visibility_resume");
      }
    }
  };
  const handleOnline = () => {
    for (const sub of entry.subscribers) {
      sub.onEvent("campaign", "online_resume");
    }
  };

  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", handleWakeSync);
    window.addEventListener("online", handleOnline);
    entry.cleanupWindowListeners = () => {
      document.removeEventListener("visibilitychange", handleWakeSync);
      window.removeEventListener("online", handleOnline);
    };
  }

  busRegistry.set(campaignId, entry);
  return entry;
}

export function triggerLocalCampaignSoftRefresh(
  campaignId?: string | null,
): void {
  if (campaignId) {
    const entry = busRegistry.get(campaignId);
    if (entry) {
      for (const sub of entry.subscribers) {
        sub.onEvent("campaign", "soft_refresh");
      }
    }
    return;
  }
  for (const entry of busRegistry.values()) {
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
        void supabase.removeChannel(entry.broadcastChannel);
        void supabase.removeChannel(entry.postgresChannel);
        busRegistry.delete(campaignId);
      }
    },
  };
}
