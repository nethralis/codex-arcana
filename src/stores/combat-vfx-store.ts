"use client";

import { create } from "zustand";
import {
  triggerCombatHaptic,
  type FloatingCombatFeedbackSpec,
  type TokenFlashTone,
  type TokenShakeIntensity,
} from "@/game/combat/floating-feedback";

export interface ActiveFloatingText extends FloatingCombatFeedbackSpec {
  id: string;
  combatantId: string;
  offsetIndex: number;
}

export interface ActiveTokenFx {
  seq: number;
  shake: TokenShakeIntensity;
  flash: TokenFlashTone;
}

interface CombatVfxState {
  textsByCombatant: Record<string, ActiveFloatingText[]>;
  tokenFxByCombatant: Record<string, ActiveTokenFx>;
  emitVfx: (combatantId: string, specs: FloatingCombatFeedbackSpec[]) => void;
  clearAll: () => void;
}

let vfxSeq = 0;
const recentDedupeMap = new Map<string, number>();
const tokenFxTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const useCombatVfxStore = create<CombatVfxState>((set) => ({
  textsByCombatant: {},
  tokenFxByCombatant: {},

  emitVfx: (combatantId, specs) => {
    if (!combatantId || specs.length === 0) return;

    const now = Date.now();
    const filtered = specs.filter((spec) => {
      const dedupeKey = `${combatantId}::${spec.text}`;
      const last = recentDedupeMap.get(dedupeKey) ?? 0;
      if (now - last < 300) return false;
      recentDedupeMap.set(dedupeKey, now);
      return true;
    });
    if (filtered.length === 0) return;

    // Trigger tactile phone vibration (60ms hit, 35ms heal/condition, [100,40,140] crit/K.O.; safe on iOS)
    triggerCombatHaptic(filtered);

    // Pick strongest shake & flash across all specs in this burst
    let bestShake: TokenShakeIntensity = "none";
    let bestFlash: TokenFlashTone = "none";
    for (const s of filtered) {
      if (s.shake === "heavy") bestShake = "heavy";
      else if (s.shake === "normal" && bestShake === "none") bestShake = "normal";
      if (s.flash !== "none" && bestFlash === "none") bestFlash = s.flash;
      if (s.dramatic && s.flash !== "none") bestFlash = s.flash;
    }

    const created: ActiveFloatingText[] = filtered.map((spec, idx) => ({
      ...spec,
      id: `vfx-${++vfxSeq}`,
      combatantId,
      offsetIndex: idx,
    }));

    set((state) => {
      const existing = state.textsByCombatant[combatantId] ?? [];
      const nextTexts = [...existing.slice(-3), ...created];
      const nextTokenFx =
        bestShake !== "none" || bestFlash !== "none"
          ? {
              ...state.tokenFxByCombatant,
              [combatantId]: {
                seq: ++vfxSeq,
                shake: bestShake,
                flash: bestFlash,
              },
            }
          : state.tokenFxByCombatant;
      return {
        textsByCombatant: {
          ...state.textsByCombatant,
          [combatantId]: nextTexts,
        },
        tokenFxByCombatant: nextTokenFx,
      };
    });

    // Schedule lightweight GPU-animation cleanup for each floating text
    for (const item of created) {
      setTimeout(() => {
        set((state) => {
          const cur = state.textsByCombatant[combatantId];
          if (!cur) return state;
          const remaining = cur.filter((t) => t.id !== item.id);
          if (remaining.length === cur.length) return state;
          const nextMap = { ...state.textsByCombatant };
          if (remaining.length === 0) delete nextMap[combatantId];
          else nextMap[combatantId] = remaining;
          return { textsByCombatant: nextMap };
        });
      }, item.durationMs + 120);
    }

    // Schedule shake/flash reset (350ms normal / 480ms heavy)
    if (bestShake !== "none" || bestFlash !== "none") {
      const prevTimer = tokenFxTimers.get(combatantId);
      if (prevTimer) clearTimeout(prevTimer);
      const fxDuration = bestShake === "heavy" ? 480 : 380;
      const timer = setTimeout(() => {
        tokenFxTimers.delete(combatantId);
        set((state) => {
          if (!state.tokenFxByCombatant[combatantId]) return state;
          const nextFx = { ...state.tokenFxByCombatant };
          delete nextFx[combatantId];
          return { tokenFxByCombatant: nextFx };
        });
      }, fxDuration);
      tokenFxTimers.set(combatantId, timer);
    }
  },

  clearAll: () => {
    for (const timer of tokenFxTimers.values()) clearTimeout(timer);
    tokenFxTimers.clear();
    recentDedupeMap.clear();
    set({ textsByCombatant: {}, tokenFxByCombatant: {} });
  },
}));
