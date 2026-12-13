"use client";

import { create } from "zustand";

/**
 * Single source of truth for compact Landscape Fullscreen (~360px phone height)
 * overlay styling across ALL base UI primitives (Dialog, Sheet, Popover, Select,
 * DropdownMenu, Tooltip, and custom overlays). Automatically applied whenever
 * `useLandscapePortalStore.container` is active, and reverts cleanly on exit!
 */
export const LANDSCAPE_COMPACT_DIALOG_CLASSES =
  "!p-3 !gap-2 text-xs !w-[min(26rem,62%)] !max-w-md !max-h-[88%] overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [scrollbar-gutter:stable]";

export const LANDSCAPE_COMPACT_POPOVER_CLASSES =
  "!p-2 text-xs !w-auto !max-w-[min(20rem,54%)] !max-h-[80%] overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [scrollbar-gutter:stable]";

export const LANDSCAPE_COMPACT_MENU_CLASSES =
  "text-xs !max-h-[68%] overflow-y-auto overscroll-contain touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [scrollbar-gutter:stable]";

export const LANDSCAPE_COMPACT_TOAST_CLASSES =
  "!w-auto !max-w-[min(275px,76%)] !h-auto !min-h-0 !rounded-full !py-1 !px-3 !text-[10.5px] !leading-tight !overflow-hidden pointer-events-none";

interface LandscapePortalState {
  /**
   * Active CSS-rotated Landscape container element (e.g. Battle Map Fullscreen on iPhone/Safari).
   * When non-null, Radix Dialogs, Popovers (GlossaryTerm / SpellDetailTooltip), and in-stage
   * Toast notifications mount inside this rotated element so ALL overlays stay horizontal/Landscape!
   */
  container: HTMLElement | null;
  /** True whenever Battle Map is in Fullscreen mode (both native landscape AND CSS-rotated). */
  isFullscreen: boolean;
  /** Active modal count — pauses background map pulse/glow animations for smooth 60fps iOS scroll. */
  openModalCount: number;
  inStageToast: { id: number; message: string; tone: "info" | "success" | "error" } | null;
  setContainer: (el: HTMLElement | null) => void;
  setFullscreen: (v: boolean) => void;
  incrementOpenModal: () => void;
  decrementOpenModal: () => void;
  showInStageToast: (message: string, tone?: "info" | "success" | "error") => void;
  clearInStageToast: () => void;
}

let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useLandscapePortalStore = create<LandscapePortalState>((set) => ({
  container: null,
  isFullscreen: false,
  openModalCount: 0,
  inStageToast: null,
  setContainer: (el) => set({ container: el }),
  setFullscreen: (v) => set({ isFullscreen: v }),
  incrementOpenModal: () => set((s) => ({ openModalCount: s.openModalCount + 1 })),
  decrementOpenModal: () =>
    set((s) => ({ openModalCount: Math.max(0, s.openModalCount - 1) })),
  showInStageToast: (message, tone = "info") => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = ++toastSeq;
    set({ inStageToast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      set((s) => (s.inStageToast?.id === id ? { inStageToast: null } : s));
    }, 2000);
  },
  clearInStageToast: () => set({ inStageToast: null }),
}));
