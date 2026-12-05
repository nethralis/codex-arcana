"use client";

import { create } from "zustand";
import {
  createEmptyPlayerCombatStats,
  type BossVictoryPayload,
  type PlayerCombatStats,
  type PlayerDamageSourceStat,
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
  forceCloseBossVictory: () => void;
  markLootClaimed: (victoryId: string, lootId: string) => void;
  clearEncounterStats: (encounterId: string) => void;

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
    > & {
      sourceName?: string | null;
      sourceKind?: "weapon" | "spell" | "other";
    },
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

  forceCloseBossVictory: () => set({ victoryModalOpen: false }),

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

  clearEncounterStats: (encounterId) =>
    set((state) => {
      const next = { ...state.statsByEncounter };
      delete next[encounterId];
      return { statsByEncounter: next };
    }),

  recordCombatStatDelta: (encounterId, charMeta, delta) =>
    set((state) => {
      const encMap = state.statsByEncounter[encounterId] ?? {};
      const current =
        encMap[charMeta.characterId] ?? createEmptyPlayerCombatStats(charMeta);

      let nextBreakdown: PlayerDamageSourceStat[] = [
        ...(current.damageBreakdown ?? []),
      ];
      const cleanSource = delta.sourceName?.trim();
      const addedDmg = delta.damageDealt ?? 0;
      const addedHits = delta.hits ?? 0;
      const addedCrits = delta.criticalHits ?? 0;
      if (cleanSource && (addedDmg > 0 || addedHits > 0 || addedCrits > 0)) {
        const kind = delta.sourceKind ?? "weapon";
        const idx = nextBreakdown.findIndex(
          (b) => b.sourceName.toLowerCase() === cleanSource.toLowerCase(),
        );
        if (idx >= 0) {
          const prevEntry = nextBreakdown[idx]!;
          nextBreakdown = nextBreakdown.map((b, i) =>
            i === idx
              ? {
                  ...prevEntry,
                  damage: prevEntry.damage + addedDmg,
                  hits: prevEntry.hits + addedHits,
                  crits: prevEntry.crits + addedCrits,
                }
              : b,
          );
        } else {
          nextBreakdown = [
            ...nextBreakdown,
            {
              sourceName: cleanSource,
              sourceKind: kind,
              damage: addedDmg,
              hits: addedHits,
              crits: addedCrits,
            },
          ];
        }
        nextBreakdown.sort((a, b) => b.damage - a.damage || b.hits - a.hits);
      }

      return {
        statsByEncounter: {
          ...state.statsByEncounter,
          [encounterId]: {
            ...encMap,
            [charMeta.characterId]: {
              ...current,
              damageDealt: current.damageDealt + addedDmg,
              hits: current.hits + addedHits,
              criticalHits: current.criticalHits + addedCrits,
              totalHeal: current.totalHeal + (delta.totalHeal ?? 0),
              damageTaken: current.damageTaken + (delta.damageTaken ?? 0),
              utilitySuccesses:
                current.utilitySuccesses + (delta.utilitySuccesses ?? 0),
              damageBreakdown: nextBreakdown,
            },
          },
        },
      };
    }),
}));
