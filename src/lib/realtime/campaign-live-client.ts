"use client";

import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import type { ActiveCampaignHandout } from "@/lib/data/handouts-data";
import type {
  PlayerCharacterHudSnapshot,
  PlayerCombatLiveState,
} from "@/lib/data/player-hud-data";
import type { VillageShopCatalog } from "@/game/adventures/shops";
import type {
  PendingDamageRoll,
  PersistedPendingAttackRequest,
} from "@/game/combat/duel-rules";
import type { PlayerActionProposal } from "@/stores/dm-live-feed-store";

export interface CampaignLivePartyMember {
  userId: string;
  displayName: string;
  characterId: string | null;
  characterName: string | null;
  portraitUrl: string | null;
}

export interface CampaignLiveApiResponse {
  ok: boolean;
  campaignId: string;
  isDm: boolean;
  shopOpen: boolean;
  campaignShop: VillageShopCatalog | null;
  hasActiveCombat: boolean;
  combatPhase?: "none" | "prep" | "active";
  activeEncounterId?: string | null;
  activeEncounterName: string | null;
  activeTurnCharacterId?: string | null;
  activeTurnCombatantId?: string | null;
  activeTurnCombatantName?: string | null;
  playerCombatState?: PlayerCombatLiveState | null;
  skillCheckRequests: SkillCheckRequestView[];
  activeHandout: ActiveCampaignHandout | null;
  activeHandouts?: ActiveCampaignHandout[];
  partyMembers?: CampaignLivePartyMember[];
  activePlayerCharacter: PlayerCharacterHudSnapshot | null;
  pendingAttackRequests?: PersistedPendingAttackRequest[];
  pendingDamageApprovals?: PendingDamageRoll[];
  pendingProposals?: PlayerActionProposal[];
}

interface CacheEntry {
  fetchedAt: number;
  data: CampaignLiveApiResponse;
}

const FRESH_CACHE_MS = 600;
const inFlightRequests = new Map<string, Promise<CampaignLiveApiResponse | null>>();
const recentCache = new Map<string, CacheEntry>();

/**
 * Deduplicated client fetcher for `GET /api/campaign-live`.
 * - Coalesces simultaneous requests from multiple mounted components (HUD, Banner, Handout, Hub, Campaign)
 *   into ONE single HTTP request so Vercel & Supabase Free Tier are never flooded.
 * - Skips background requests while `document.hidden` (unless `force: true`).
 * - Shares a short 600ms fresh cache across components reacting to the same Realtime pulse.
 */
export async function fetchCampaignLiveDeduped(
  campaignId: string,
  opts: { force?: boolean } = {},
): Promise<CampaignLiveApiResponse | null> {
  if (!campaignId) return null;

  if (
    !opts.force &&
    typeof document !== "undefined" &&
    (document.hidden || document.visibilityState !== "visible")
  ) {
    return null;
  }

  const now = Date.now();
  if (!opts.force) {
    const cached = recentCache.get(campaignId);
    if (cached && now - cached.fetchedAt < FRESH_CACHE_MS) {
      return cached.data;
    }
  }

  const existing = inFlightRequests.get(campaignId);
  if (existing) {
    return existing;
  }

  const promise = (async (): Promise<CampaignLiveApiResponse | null> => {
    try {
      const res = await fetch(
        `/api/campaign-live?campaignId=${encodeURIComponent(campaignId)}`,
        {
          cache: "no-store",
          signal:
            typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
              ? AbortSignal.timeout(8000)
              : undefined,
        },
      );
      if (!res.ok) return null;
      const json = (await res.json()) as CampaignLiveApiResponse;
      if (!json?.ok) return null;
      recentCache.set(campaignId, { fetchedAt: Date.now(), data: json });
      return json;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(campaignId);
    }
  })();

  inFlightRequests.set(campaignId, promise);
  return promise;
}

export function invalidateCampaignLiveCache(campaignId?: string | null): void {
  if (campaignId) {
    recentCache.delete(campaignId);
  } else {
    recentCache.clear();
  }
}
