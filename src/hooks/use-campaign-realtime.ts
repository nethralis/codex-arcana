"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  subscribeCampaignBus,
  type CampaignRealtimeTable,
  type RealtimeStatus,
} from "@/lib/realtime/campaign-realtime-bus";
import type { CampaignRealtimeEventType } from "@/lib/realtime/campaign-broadcast";

export type { RealtimeStatus, CampaignRealtimeTable };

interface UseCampaignRealtimeOptions {
  campaignId: string | null | undefined;
  tables: CampaignRealtimeTable[];
  events?: CampaignRealtimeEventType[];
  debounceMs?: number;
  enabled?: boolean;
  /**
   * Optional instant callback invoked when a matching Broadcast or Postgres event arrives.
   * When provided, `router.refresh()` is only called if `refreshRouter` is also true.
   */
  onUpdate?: (
    eventType: CampaignRealtimeEventType,
    source: string,
    meta?: Record<string, unknown>,
  ) => void;
  /** Whether to also trigger `router.refresh()`. Defaults to true when `onUpdate` is omitted. */
  refreshRouter?: boolean;
}

const DEFAULT_TABLE_EVENTS: Record<
  CampaignRealtimeTable,
  CampaignRealtimeEventType[]
> = {
  campaigns: ["campaign", "shop"],
  characters: ["character", "campaign"],
  skill_check_requests: ["skill_check"],
  campaign_handouts: ["handout"],
  encounters: ["combat"],
  encounter_combatants: ["combat"],
  dice_rolls: ["character"],
  activity_log: ["campaign"],
};

/**
 * Multiplexed Supabase Realtime hook combining:
 * 1. Instant Broadcast channel (`campaign:${campaignId}:events`) for <500ms updates
 * 2. Authoritative Postgres Changes (`REPLICA IDENTITY FULL`)
 * 3. Mobile visibility/online wake-up catch-up sync
 */
export function useCampaignRealtime({
  campaignId,
  tables,
  events,
  debounceMs = 80,
  enabled = true,
  onUpdate,
  refreshRouter,
}: UseCampaignRealtimeOptions): RealtimeStatus {
  const router = useRouter();
  const [status, setStatus] = useState<RealtimeStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const tablesKey = tables.join(",");
  const eventsKey = (events ?? []).join(",");
  const shouldRefreshRouter = refreshRouter ?? !onUpdate;

  useEffect(() => {
    if (!enabled || !campaignId || tablesKey.length === 0) {
      return;
    }

    const tableList = tablesKey.split(",") as CampaignRealtimeTable[];
    const tableSet = new Set<CampaignRealtimeTable>(tableList);
    const eventSet = new Set<CampaignRealtimeEventType>();

    if (eventsKey.length > 0) {
      for (const ev of eventsKey.split(",") as CampaignRealtimeEventType[]) {
        eventSet.add(ev);
      }
    } else {
      for (const tbl of tableList) {
        for (const ev of DEFAULT_TABLE_EVENTS[tbl] ?? []) {
          eventSet.add(ev);
        }
      }
    }

    const triggerUpdate = (
      eventType: CampaignRealtimeEventType,
      source: string,
      meta?: Record<string, unknown>,
    ) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (onUpdateRef.current) {
          onUpdateRef.current(eventType, source, meta);
        }
        if (shouldRefreshRouter) {
          router.refresh();
        }
      }, debounceMs);
    };

    const sub = subscribeCampaignBus(campaignId, {
      tables: tableSet,
      events: eventSet,
      onEvent: triggerUpdate,
      onStatus: (nextStatus) => setStatus(nextStatus),
    });

    // Defer initial status sync to microtask to satisfy React 19 strict effect lint
    queueMicrotask(() => {
      setStatus(sub.initialStatus);
    });

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      sub.unsubscribe();
    };
  }, [campaignId, tablesKey, eventsKey, debounceMs, enabled, router, shouldRefreshRouter]);

  return enabled && campaignId ? status : "idle";
}
