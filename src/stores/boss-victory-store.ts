"use client";

import { create } from "zustand";
import {
  createEmptyPlayerCombatStats,
  type BossVictoryPayload,
  type PlayerCombatStats,
} from "@/game/combat/boss-victory";

interface BossVictoryStoreState {
  activeVictory: BossVictoryPayload | null;
  victoryModalOpen: boolean;
  /** Map of victoryId -> list of lootIds claimed by the current player */
  claimedByVictory: Record<string, string[]>;
  /** Live encounter stats: encounterId -> characterId -> PlayerCombatStats */
  statsByEncounter: Record<string, Record<string, PlayerCombatStats>>;

  showBossVictory: (payload: BossVictoryPayload) => void;
  setVictoryModalOpen: (open: boolean) => void;
  markLootClaimed: (victoryId: string, lootId: string) => void;

  recordCombatStatDelta: (
    encounterId: string,
    charMeta: {
      characterId: string;
      userId: string;
      characterName: string;
      className?: string | null;
      portraitPath?: string | null;
    },
    delta: Partial<
      Pick<
        PlayerCombatStats,
        | "damageDealt"
        | "hits"
        | "criticalHits"
        | "totalHeal"
        | "damageTaken"
        | "utilitySuccesses"
      >
    >,
  ) => void;
}

export const useBossVictoryStore = create<BossVictoryStoreState>((set) => ({
  activeVictory: null,
  victoryModalOpen: false,
  claimedByVictory: {},
  statsByEncounter: {},

  showBossVictory: (payload) =>
    set({
      activeVictory: payload,
      victoryModalOpen: true,
    }),

  setVictoryModalOpen: (open) => set({ victoryModalOpen: open }),

  markLootClaimed: (victoryId, lootId) =>
    set((state) => {
      const prev = state.claimedByVictory[victoryId] ?? [];
      if (prev.includes(lootId)) return state;
      return {
        claimedByVictory: {
          ...state.claimedByVictory,
          [victoryId]: [...prev, lootId],
        },
      };
    }),

  recordCombatStatDelta: (encounterId, charMeta, delta) =>
    set((state) => {
      const encMap = state.statsByEncounter[encounterId] ?? {};
      const current =
        encMap[charMeta.characterId] ?? createEmptyPlayerCombatStats(charMeta);
      return {
        statsByEncounter: {
          ...state.statsByEncounter,
          [encounterId]: {
            ...encMap,
            [charMeta.characterId]: {
              ...current,
              damageDealt: current.damageDealt + (delta.damageDealt ?? 0),
              hits: current.hits + (delta.hits ?? 0),
              criticalHits: current.criticalHits + (delta.criticalHits ?? 0),
              totalHeal: current.totalHeal + (delta.totalHeal ?? 0),
              damageTaken: current.damageTaken + (delta.damageTaken ?? 0),
              utilitySuccesses:
                current.utilitySuccesses + (delta.utilitySuccesses ?? 0),
            },
          },
        },
      };
    }),
}));
