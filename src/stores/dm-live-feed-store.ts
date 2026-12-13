import { create } from "zustand";
import type { DmRequestRangeStatus } from "@/game/rules/grid-units";

export type PlayerProposalKind = "skill" | "cantrip" | "spell";

export interface PlayerActionProposal {
  id: string;
  campaignId: string;
  userId: string;
  characterId: string;
  characterName: string;
  kind: PlayerProposalKind;
  label: string;
  skillKey?: string;
  spellId?: string;
  spellLevel?: number;
  damageDice?: string | null;
  damageType?: string | null;
  rangeSummary?: string | null;
  propertiesText?: string | null;
  distanceSq?: number | null;
  rangeStatus?: DmRequestRangeStatus;
  rangeBadgeLabel?: string | null;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

export type LiveFeedCategory = "dice" | "combat" | "skill" | "spell" | "system";

export interface LiveFeedEntry {
  id: string;
  campaignId: string;
  category: LiveFeedCategory;
  actor: string;
  summary: string;
  badge?: string;
  tone?: "crit" | "fumble" | "success" | "fail" | "info";
  createdAt: string;
}

const MAX_LIVE_LOGS = 45;
const MAX_PROPOSALS = 25;

interface DmLiveFeedState {
  proposals: PlayerActionProposal[];
  liveLogs: LiveFeedEntry[];
  addProposal: (proposal: PlayerActionProposal) => void;
  setProposalStatus: (
    proposalId: string,
    status: "pending" | "approved" | "rejected",
  ) => void;
  removeProposal: (proposalId: string) => void;
  reconcilePendingProposals: (
    campaignId: string,
    serverPending: PlayerActionProposal[],
  ) => void;
  pushLog: (entry: LiveFeedEntry) => void;
  seedLogs: (entries: LiveFeedEntry[]) => void;
}

export const useDmLiveFeedStore = create<DmLiveFeedState>((set) => ({
  proposals: [],
  liveLogs: [],
  addProposal: (proposal) =>
    set((state) => {
      const filtered = state.proposals.filter((p) => p.id !== proposal.id);
      return {
        proposals: [proposal, ...filtered].slice(0, MAX_PROPOSALS),
      };
    }),
  setProposalStatus: (proposalId, status) =>
    set((state) => ({
      proposals: state.proposals.map((p) =>
        p.id === proposalId ? { ...p, status } : p,
      ),
    })),
  removeProposal: (proposalId) =>
    set((state) => ({
      proposals: state.proposals.filter((p) => p.id !== proposalId),
    })),
  reconcilePendingProposals: (campaignId, serverPending) =>
    set((state) => {
      const otherCampaign = state.proposals.filter(
        (p) => p.campaignId !== campaignId || p.status !== "pending",
      );
      const normalized = serverPending.map((p) => ({
        ...p,
        campaignId,
        status: "pending" as const,
      }));
      return {
        proposals: [...normalized, ...otherCampaign].slice(0, MAX_PROPOSALS),
      };
    }),
  pushLog: (entry) =>
    set((state) => {
      if (state.liveLogs.some((item) => item.id === entry.id)) {
        return state;
      }
      return {
        liveLogs: [entry, ...state.liveLogs].slice(0, MAX_LIVE_LOGS),
      };
    }),
  seedLogs: (entries) =>
    set((state) => {
      const seen = new Set(state.liveLogs.map((l) => l.id));
      const merged = [...state.liveLogs];
      for (const e of entries) {
        if (!seen.has(e.id)) {
          seen.add(e.id);
          merged.push(e);
        }
      }
      merged.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      return { liveLogs: merged.slice(0, MAX_LIVE_LOGS) };
    }),
}));
