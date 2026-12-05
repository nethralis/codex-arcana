"use client";

import { create } from "zustand";
import type { RollMode } from "@/game/dice";
import type { DmRequestRangeStatus } from "@/game/rules/grid-units";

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
  damageDice?: string | null;
  damageType?: string | null;
  rangeSummary?: string | null;
  propertiesText?: string | null;
  distanceSq?: number | null;
  rangeStatus?: DmRequestRangeStatus;
  rangeBadgeLabel?: string | null;
  createdAt: string;
}

export interface ApprovedAttackCommand {
  requestId: string;
  encounterId: string;
  attackerId: string;
  targetId: string;
  weaponName: string;
  inventoryItemId: string | null;
  rollMode: RollMode;
}

interface CombatAttackApprovalState {
  /** Default ON (`true`): DM must 1-click approve player attack requests before dice roll. */
  requireDmApprovalByCampaign: Record<string, boolean>;
  pendingRequests: PendingAttackApproval[];
  setRequireDmApproval: (campaignId: string, required: boolean) => void;
  addPendingRequest: (req: PendingAttackApproval) => void;
  removePendingRequest: (requestId: string) => void;
  clearEncounterRequests: (encounterId: string) => void;
}

export const useCombatAttackApprovalStore = create<CombatAttackApprovalState>(
  (set) => ({
    requireDmApprovalByCampaign: {},
    pendingRequests: [],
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
      })),
  }),
);
