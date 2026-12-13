"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  subscribeCampaignBus,
  type CampaignRealtimeTable,
  type RealtimeStatus,
} from "@/lib/realtime/campaign-realtime-bus";
import type { CampaignRealtimeEventType } from "@/lib/realtime/campaign-broadcast";
import {
  DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS,
  scheduleGlobalRouterRefresh,
} from "@/lib/realtime/refresh-scheduler";

export type { RealtimeStatus, CampaignRealtimeTable };

interface UseCampaignRealtimeOptions {
  campaignId: string | null | undefined;
  tables: CampaignRealtimeTable[];
  events?: CampaignRealtimeEventType[];
  /** Debounce for lightweight client `onUpdate` callback (default: 250ms) */
  debounceMs?: number;
  /** Minimum global debounce for full-page `router.refresh()` (enforced >= 1500ms) */
  routerDebounceMs?: number;
  enabled?: boolean;
  /**
   * Optional lightweight client callback invoked when a matching Realtime event arrives.
   * When provided, `router.refresh()` is NOT called unless `refreshRouter: true` is explicitly set.
   */
  onUpdate?: (
    eventType: CampaignRealtimeEventType,
    source: string,
    meta?: Record<string, unknown>,
  ) => void;
  /**
   * Whether to trigger a globally debounced & visibility-aware `router.refresh()`.
   * Defaults to `true` only when `onUpdate` is omitted.
   */
  refreshRouter?: boolean;
}

const DEFAULT_TABLE_EVENTS: Record<
  CampaignRealtimeTable,
  CampaignRealtimeEventType[]
> = {
  campaigns: ["campaign", "shop"],
  characters: ["character", "rest", "campaign"],
  skill_check_requests: ["skill_check"],
  campaign_handouts: ["handout"],
  encounters: ["combat"],
  encounter_combatants: ["combat"],
  dice_rolls: ["dice", "character"],
  activity_log: ["campaign"],
};

/**
 * Ultra-lightweight Supabase Realtime hook optimized for Vercel + Supabase Free Tier:
 * 1. Shares ONE single multiplexed Realtime channel per campaign per browser tab.
 * 2. Routes all `router.refresh()` calls through a global singleton scheduler
 *    (>=1500ms debounce + >=2500ms cooldown) so 3-5 components never cause refresh storms.
 * 3. Automatically pauses refreshes when `document.hidden` and flushes 1x on tab return.
 */
export function useCampaignRealtime({
  campaignId,
  tables,
  events,
  debounceMs = 250,
  routerDebounceMs = DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS,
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

    const pendingQueue: Array<{
      eventType: CampaignRealtimeEventType;
      source: string;
      meta?: Record<string, unknown>;
    }> = [];

    const flushPendingQueue = () => {
      timerRef.current = null;
      if (pendingQueue.length === 0) return;
      const batch = pendingQueue.splice(0, pendingQueue.length);
      for (const item of batch) {
        onUpdateRef.current?.(item.eventType, item.source, item.meta);
      }
    };

    const triggerUpdate = (
      eventType: CampaignRealtimeEventType,
      source: string,
      meta?: Record<string, unknown>,
    ) => {
      // Lightweight client callback: NEVER drop distinct broadcast events or rich meta payloads
      // when 2+ server broadcasts arrive inside the debounce window!
      if (onUpdateRef.current) {
        const hasMeta = Boolean(meta && Object.keys(meta).length > 0);
        if (!hasMeta) {
          // Coalesce duplicate metadata-less events (e.g. rapid postgres_changes bursts)
          const alreadyQueued = pendingQueue.some(
            (q) =>
              q.eventType === eventType &&
              q.source === source &&
              (!q.meta || Object.keys(q.meta).length === 0),
          );
          if (!alreadyQueued) {
            pendingQueue.push({ eventType, source, meta });
          }
        } else {
          pendingQueue.push({ eventType, source, meta });
        }

        if (!timerRef.current) {
          timerRef.current = setTimeout(flushPendingQueue, debounceMs);
        }
      }

      // Full-route SSR refresh ALWAYS goes through global >=1500ms debounce + cooldown + visibility pause
      if (shouldRefreshRouter) {
        scheduleGlobalRouterRefresh(
          () => router.refresh(),
          Math.max(DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS, routerDebounceMs),
        );
      }
    };

    const sub = subscribeCampaignBus(campaignId, {
      tables: tableSet,
      events: eventSet,
      onEvent: triggerUpdate,
      onStatus: (nextStatus) => setStatus(nextStatus),
    });

    queueMicrotask(() => {
      setStatus(sub.initialStatus);
    });

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingQueue.length = 0;
      sub.unsubscribe();
    };
  }, [
    campaignId,
    tablesKey,
    eventsKey,
    debounceMs,
    routerDebounceMs,
    enabled,
    router,
    shouldRefreshRouter,
  ]);

  return enabled && campaignId ? status : "idle";
}
