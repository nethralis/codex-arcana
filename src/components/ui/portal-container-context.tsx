"use client";

import { create } from "zustand";

interface LandscapePortalState {
  /**
   * Active CSS-rotated Landscape container element (e.g. Battle Map Fullscreen on iPhone/Safari).
   * When non-null, Radix Dialogs, Popovers (GlossaryTerm / SpellDetailTooltip), and in-stage
   * Toast notifications mount inside this rotated element so ALL overlays stay horizontal/Landscape!
   */
  container: HTMLElement | null;
  inStageToast: { id: number; message: string; tone: "info" | "success" | "error" } | null;
  setContainer: (el: HTMLElement | null) => void;
  showInStageToast: (message: string, tone?: "info" | "success" | "error") => void;
  clearInStageToast: () => void;
}

let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useLandscapePortalStore = create<LandscapePortalState>((set) => ({
  container: null,
  inStageToast: null,
  setContainer: (el) => set({ container: el }),
  showInStageToast: (message, tone = "info") => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = ++toastSeq;
    set({ inStageToast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      set((s) => (s.inStageToast?.id === id ? { inStageToast: null } : s));
    }, 4200);
  },
  clearInStageToast: () => set({ inStageToast: null }),
}));
