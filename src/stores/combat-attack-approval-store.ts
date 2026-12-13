"use client";

import { create } from "zustand";
import type { RollMode } from "@/game/dice";
import type { DmRequestRangeStatus } from "@/game/rules/grid-units";
import type { PendingDamageRoll } from "@/game/combat/duel-rules";
import type { AttackEffectHint } from "@/game/combat/attack-effect-hints";

export interface PendingAttackApproval {
  requestId: string;
  campaignId: string;
  encounterId: string;
  requesterUserId: string;
  attackerId: string;
  attackerName: string;
  targetId: string;
  targetName: string;
  weaponName: string;
  inventoryItemId: string | null;
  spellId?: string | null;
  isReaction?: boolean;
  damageDice?: string | null;
  damageType?: string | null;
  rangeSummary?: string | null;
  propertiesText?: string | null;
  distanceSq?: number | null;
  rangeStatus?: DmRequestRangeStatus;
  rangeBadgeLabel?: string | null;
  combatEffects?: AttackEffectHint[];
  recommendedRollMode?: RollMode;
  createdAt: string;
}

export interface ApprovedRollPrompt {
  requestId: string;
  campaignId: string;
  kind: "attack" | "spell";
  encounterId: string | null;
  attackerId: string | null;
  targetId: string | null;
  targetName: string;
  actionLabel: string;
  inventoryItemId: string | null;
  spellId?: string | null;
  isReaction?: boolean;
  rollMode: RollMode;
  createdAt: string;
}

const APPROVED_PROMPTS_STORAGE_KEY = "codex_arcana_approved_roll_prompts_v1";
const READY_DAMAGE_ROLLS_STORAGE_KEY = "codex_arcana_ready_damage_rolls_v1";

function loadStoredReadyDamageRolls(): PendingDamageRoll[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(READY_DAMAGE_ROLLS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const now = Date.now();
    return Array.isArray(parsed)
      ? (parsed as PendingDamageRoll[]).filter((p) => p && p.exp > now).slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function persistReadyDamageRolls(rolls: PendingDamageRoll[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      READY_DAMAGE_ROLLS_STORAGE_KEY,
      JSON.stringify(rolls.slice(0, 8)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredApprovedPrompts(): ApprovedRollPrompt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(APPROVED_PROMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ApprovedRollPrompt[]).slice(0, 10) : [];
  } catch {
    return [];
  }
}

function persistApprovedPrompts(prompts: ApprovedRollPrompt[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      APPROVED_PROMPTS_STORAGE_KEY,
      JSON.stringify(prompts.slice(0, 10)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

interface CombatAttackApprovalState {
  /** Default ON (`true`): DM must 1-click approve player attack requests before dice roll. */
  requireDmApprovalByCampaign: Record<string, boolean>;
  pendingRequests: PendingAttackApproval[];
  /** Approved attack/spell actions awaiting the player's own "🎲 Lempar Dadu!" click (persisted across refresh). */
  approvedPrompts: ApprovedRollPrompt[];
  activePromptId: string | null;
  /** 2-Stage Combat: DM cards for "✅ KENA! Izinkan Roll Damage" with automatic dice guide & multiplier controls */
  pendingDamageApprovals: PendingDamageRoll[];
  /** 2-Stage Combat: Player ready-to-roll damage prompts ("🎲 Lempar Damage (...)") */
  readyDamageRolls: PendingDamageRoll[];
  setRequireDmApproval: (campaignId: string, required: boolean) => void;
  addPendingRequest: (req: PendingAttackApproval) => void;
  removePendingRequest: (requestId: string) => void;
  clearEncounterRequests: (encounterId: string) => void;
  clearPendingForActors: (encounterId: string, actorIds: string[]) => void;
  addPendingDamageApproval: (dmg: PendingDamageRoll) => void;
  markPendingDamageAttackDismissed: (pendingId: string) => void;
  removePendingDamageApproval: (pendingId: string) => void;
  reconcilePendingFromServer: (
    campaignId: string,
    serverRequests: PendingAttackApproval[],
    serverDamageApprovals: PendingDamageRoll[],
  ) => void;
  addReadyDamageRoll: (dmg: PendingDamageRoll) => void;
  removeReadyDamageRoll: (pendingId: string) => void;
  hydrateApprovedPrompts: () => void;
  addApprovedPrompt: (prompt: ApprovedRollPrompt) => void;
  openApprovedPrompt: (requestId: string) => void;
  removeApprovedPrompt: (requestId: string) => void;
}

export const useCombatAttackApprovalStore = create<CombatAttackApprovalState>(
  (set) => ({
    requireDmApprovalByCampaign: {},
    pendingRequests: [],
    approvedPrompts: [],
    activePromptId: null,
    pendingDamageApprovals: [],
    readyDamageRolls: [],
    setRequireDmApproval: (campaignId, required) =>
      set((state) => ({
        requireDmApprovalByCampaign: {
          ...state.requireDmApprovalByCampaign,
          [campaignId]: required,
        },
      })),
    addPendingRequest: (req) =>
      set((state) => {
        if (state.pendingRequests.some((r) => r.requestId === req.requestId)) {
          return state;
        }
        return {
          pendingRequests: [req, ...state.pendingRequests].slice(0, 20),
        };
      }),
    removePendingRequest: (requestId) =>
      set((state) => ({
        pendingRequests: state.pendingRequests.filter(
          (r) => r.requestId !== requestId,
        ),
      })),
    clearEncounterRequests: (encounterId) =>
      set((state) => ({
        pendingRequests: state.pendingRequests.filter(
          (r) => r.encounterId !== encounterId,
        ),
        pendingDamageApprovals: state.pendingDamageApprovals.filter(
          (d) => d.encounterId !== encounterId,
        ),
      })),
    clearPendingForActors: (encounterId, actorIds) =>
      set((state) => {
        if (actorIds.length === 0) return state;
        const actorSet = new Set(actorIds);
        const nextApproved = state.approvedPrompts.filter(
          (p) =>
            !(
              p.encounterId === encounterId &&
              p.attackerId &&
              actorSet.has(p.attackerId)
            ),
        );
        const nextReady = state.readyDamageRolls.filter(
          (d) => !(d.encounterId === encounterId && actorSet.has(d.attackerId)),
        );
        persistApprovedPrompts(nextApproved);
        persistReadyDamageRolls(nextReady);
        return {
          pendingRequests: state.pendingRequests.filter(
            (r) => !(r.encounterId === encounterId && actorSet.has(r.attackerId)),
          ),
          pendingDamageApprovals: state.pendingDamageApprovals.filter(
            (d) => !(d.encounterId === encounterId && actorSet.has(d.attackerId)),
          ),
          approvedPrompts: nextApproved,
          activePromptId:
            state.activePromptId &&
            !nextApproved.some((p) => p.requestId === state.activePromptId)
              ? (nextApproved[0]?.requestId ?? null)
              : state.activePromptId,
          readyDamageRolls: nextReady,
        };
      }),
    addPendingDamageApproval: (dmg) =>
      set((state) => {
        const existing = state.pendingDamageApprovals.find(
          (d) => d.pendingId === dmg.pendingId,
        );
        const merged: PendingDamageRoll = {
          ...dmg,
          createdAt: dmg.createdAt ?? existing?.createdAt ?? Date.now(),
          attackResultDismissed:
            Boolean(dmg.attackResultDismissed) ||
            Boolean(existing?.attackResultDismissed),
        };
        const filtered = state.pendingDamageApprovals.filter(
          (d) => d.pendingId !== dmg.pendingId,
        );
        return {
          pendingDamageApprovals: [merged, ...filtered].slice(0, 15),
        };
      }),
    markPendingDamageAttackDismissed: (pendingId) =>
      set((state) => ({
        pendingDamageApprovals: state.pendingDamageApprovals.map((d) =>
          d.pendingId === pendingId
            ? { ...d, attackResultDismissed: true }
            : d,
        ),
      })),
    removePendingDamageApproval: (pendingId) =>
      set((state) => ({
        pendingDamageApprovals: state.pendingDamageApprovals.filter(
          (d) => d.pendingId !== pendingId,
        ),
      })),
    reconcilePendingFromServer: (
      campaignId,
      serverRequests,
      serverDamageApprovals,
    ) =>
      set((state) => {
        const otherCampaignReqs = state.pendingRequests.filter(
          (r) => r.campaignId !== campaignId,
        );
        const otherCampaignDmgs = state.pendingDamageApprovals.filter(
          (d) => d.campaignId !== campaignId,
        );
        // Preserve attackResultDismissed = true if already observed locally via broadcast
        const localDismissedIds = new Set(
          state.pendingDamageApprovals
            .filter((d) => d.attackResultDismissed === true)
            .map((d) => d.pendingId),
        );
        const mergedDmgs = serverDamageApprovals.map((d) =>
          localDismissedIds.has(d.pendingId)
            ? { ...d, attackResultDismissed: true }
            : d,
        );
        return {
          pendingRequests: [...serverRequests, ...otherCampaignReqs].slice(0, 20),
          pendingDamageApprovals: [...mergedDmgs, ...otherCampaignDmgs].slice(0, 20),
        };
      }),
    addReadyDamageRoll: (dmg) =>
      set((state) => {
        const filtered = state.readyDamageRolls.filter(
          (d) => d.pendingId !== dmg.pendingId,
        );
        const next = [dmg, ...filtered].slice(0, 8);
        persistReadyDamageRolls(next);
        return { readyDamageRolls: next };
      }),
    removeReadyDamageRoll: (pendingId) =>
      set((state) => {
        const next = state.readyDamageRolls.filter(
          (d) => d.pendingId !== pendingId,
        );
        persistReadyDamageRolls(next);
        return { readyDamageRolls: next };
      }),
    hydrateApprovedPrompts: () => {
      const stored = loadStoredApprovedPrompts();
      const storedDmg = loadStoredReadyDamageRolls();
      if (stored.length === 0 && storedDmg.length === 0) return;
      set((state) => {
        const merged = [...state.approvedPrompts];
        for (const item of stored) {
          if (!merged.some((m) => m.requestId === item.requestId)) {
            merged.push(item);
          }
        }
        const mergedDmg = [...state.readyDamageRolls];
        for (const item of storedDmg) {
          if (!mergedDmg.some((m) => m.pendingId === item.pendingId)) {
            mergedDmg.push(item);
          }
        }
        return {
          approvedPrompts: merged.slice(0, 10),
          activePromptId: state.activePromptId ?? merged[0]?.requestId ?? null,
          readyDamageRolls: mergedDmg.slice(0, 8),
        };
      });
    },
    addApprovedPrompt: (prompt) =>
      set((state) => {
        const filtered = state.approvedPrompts.filter(
          (p) => p.requestId !== prompt.requestId,
        );
        const next = [prompt, ...filtered].slice(0, 10);
        persistApprovedPrompts(next);
        return {
          approvedPrompts: next,
          activePromptId: prompt.requestId,
        };
      }),
    openApprovedPrompt: (requestId) =>
      set((state) =>
        state.approvedPrompts.some((p) => p.requestId === requestId)
          ? { activePromptId: requestId }
          : state,
      ),
    removeApprovedPrompt: (requestId) =>
      set((state) => {
        const next = state.approvedPrompts.filter(
          (p) => p.requestId !== requestId,
        );
        persistApprovedPrompts(next);
        return {
          approvedPrompts: next,
          activePromptId:
            state.activePromptId === requestId
              ? (next[0]?.requestId ?? null)
              : state.activePromptId,
        };
      }),
  }),
);
