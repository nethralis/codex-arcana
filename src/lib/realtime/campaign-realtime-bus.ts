"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  getCampaignBroadcastTopic,
  type CampaignBroadcastEventName,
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

/** Background idle threshold (30s) kept for compatibility; auto-resync uses safe debounced cooldown. */
export const BACKGROUND_RESYNC_THRESHOLD_MS = 30_000;
/** Minimum gap between silent visibility/focus catch-up syncs to avoid redundant refreshes. */
export const RESUME_RESYNC_COOLDOWN_MS = 2500;
/** Debounce delay after visibility/focus resume before firing catch-up sync. */
export const RESUME_RESYNC_DEBOUNCE_MS = 350;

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
  /** SINGLE Broadcast-Only Realtime channel (`codex-broadcast:${campaignId}`) — ZERO postgres_changes! */
  channel: RealtimeChannel;
  status: RealtimeStatus;
  subscribers: Set<BusSubscriber>;
  missedWhileHidden: boolean;
  hiddenSinceMs: number | null;
  cleanupWindowListeners: () => void;
}

const busRegistry = new Map<string, CampaignBusEntry>();

function isTabVisible(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState === "visible" && !document.hidden;
}

function eventNameToType(
  eventName?: CampaignBroadcastEventName,
): CampaignRealtimeEventType {
  if (!eventName) return "campaign";
  if (eventName.startsWith("combat:")) return "combat";
  if (eventName.startsWith("handout:")) return "handout";
  if (eventName.startsWith("shop:")) return "shop";
  if (eventName.startsWith("skill-check:")) return "skill_check";
  if (eventName === "party:rest") return "rest";
  if (eventName === "item:granted") return "character";
  return "campaign";
}

function notifySubscribers(
  entry: CampaignBusEntry,
  eventType: CampaignRealtimeEventType,
  source: string,
  meta?: Record<string, unknown>,
) {
  // Invalidate short client dedupe cache when a fresh broadcast arrives
  invalidateCampaignLiveCache(entry.campaignId);

  // Pause fan-out while tab is in background; flush 1x cleanly when user returns
  if (!isTabVisible()) {
    entry.missedWhileHidden = true;
    return;
  }

  for (const sub of entry.subscribers) {
    const matchesEvent = sub.events.has(eventType);
    if (matchesEvent || sub.events.size === 0) {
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

  // BROADCAST-ONLY channel: 0% Postgres WAL/CPU overhead on Supabase Free Tier (<50ms latency)
  const channel = supabase.channel(topic, {
    config: { broadcast: { self: false } },
  });

  const entry: CampaignBusEntry = {
    campaignId,
    channel,
    status: "connecting",
    subscribers: new Set(),
    missedWhileHidden: false,
    hiddenSinceMs: isTabVisible() ? null : Date.now(),
    cleanupWindowListeners: () => {},
  };

  // Single Broadcast listener handling all live events (`combat:patch`, `handout:present`,
  // `handout:dismiss`, `shop:toggle`, `skill-check:created`, `skill-check:resolved`, `party:rest`, `item:granted`)
  channel.on("broadcast", { event: "campaign_update" }, (msg) => {
    const payload = msg.payload as
      | {
          type?: CampaignRealtimeEventType;
          eventName?: CampaignBroadcastEventName;
          action?: string;
          meta?: Record<string, unknown>;
        }
      | undefined;
    const evType: CampaignRealtimeEventType =
      payload?.type ?? eventNameToType(payload?.eventName);
    notifySubscribers(
      entry,
      evType,
      payload?.action ?? payload?.eventName ?? "broadcast",
      payload?.meta,
    );
  });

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

  // Safe debounced auto-resync when waking phone / switching back to tab or focusing window
  let lastResumeSyncAt = 0;
  let resumeDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  const scheduleResumeResync = (reason: "visibility_resume" | "focus_resume") => {
    if (!isTabVisible()) return;
    const now = Date.now();
    if (!entry.missedWhileHidden && now - lastResumeSyncAt < RESUME_RESYNC_COOLDOWN_MS) {
      return;
    }
    if (resumeDebounceTimer) clearTimeout(resumeDebounceTimer);
    resumeDebounceTimer = setTimeout(() => {
      resumeDebounceTimer = null;
      if (!isTabVisible()) return;
      lastResumeSyncAt = Date.now();
      entry.missedWhileHidden = false;
      invalidateCampaignLiveCache(entry.campaignId);
      for (const sub of entry.subscribers) {
        sub.onEvent("campaign", reason);
      }
    }, RESUME_RESYNC_DEBOUNCE_MS);
  };

  const handleVisibilityChange = () => {
    if (!isTabVisible()) {
      if (entry.hiddenSinceMs === null) {
        entry.hiddenSinceMs = Date.now();
      }
      return;
    }

    entry.hiddenSinceMs = null;
    scheduleResumeResync("visibility_resume");
  };

  const handleWindowFocus = () => {
    if (!isTabVisible()) return;
    scheduleResumeResync("focus_resume");
  };

  const handleOnline = () => {
    if (!isTabVisible()) {
      entry.missedWhileHidden = true;
      return;
    }
    lastResumeSyncAt = Date.now();
    invalidateCampaignLiveCache(entry.campaignId);
    for (const sub of entry.subscribers) {
      sub.onEvent("campaign", "online_resume");
    }
  };

  if (typeof window !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("online", handleOnline);
    entry.cleanupWindowListeners = () => {
      if (resumeDebounceTimer) clearTimeout(resumeDebounceTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleWindowFocus);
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

/**
 * Client-to-client 0%-server-load Broadcast via the already-subscribed
 * `codex-broadcast:${campaignId}` channel (used for synchronized VFX cues
 * right when an attacker closes their dice roll modal).
 */
export function sendCampaignClientBroadcast(
  campaignId: string | null | undefined,
  type: CampaignRealtimeEventType,
  action: string,
  meta?: Record<string, unknown>,
): void {
  if (!campaignId) return;
  const entry = busRegistry.get(campaignId);
  if (!entry) return;
  void entry.channel.send({
    type: "broadcast",
    event: "campaign_update",
    payload: {
      type,
      action,
      campaignId,
      ts: Date.now(),
      ...(meta ? { meta } : {}),
    },
  });
}
