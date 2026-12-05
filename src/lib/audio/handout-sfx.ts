"use client";

import { create } from "zustand";

const STORAGE_KEY = "codex_arcana_handout_sfx_muted_v1";

interface HandoutSfxState {
  muted: boolean;
  hydrated: boolean;
  hydrate: () => void;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
}

export const useHandoutSfxStore = create<HandoutSfxState>((set, get) => ({
  muted: false,
  hydrated: false,

  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    let storedMuted = false;
    try {
      storedMuted = window.localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      storedMuted = false;
    }
    set({ muted: storedMuted, hydrated: true });
  },

  setMuted: (muted) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
      } catch {
        // Ignore storage quota / private mode
      }
    }
    set({ muted, hydrated: true });
  },

  toggleMute: () => {
    const next = !get().muted;
    get().setMuted(next);
  },
}));

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Ultra-light Web Audio API synthesized parchment chime.
 * Played ONLY when DM broadcasts a new Handout to players (never for combat or BGM).
 * Safely no-ops if muted or blocked by browser autoplay policy.
 */
export function playHandoutChime(): boolean {
  if (typeof window === "undefined") return false;
  const state = useHandoutSfxStore.getState();
  if (!state.hydrated) {
    state.hydrate();
  }
  if (useHandoutSfxStore.getState().muted) return false;

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;

    // Gentle warm two-note parchment bell chime (D5 -> A5)
    const notes: Array<{ freq: number; startOffset: number; duration: number; peak: number }> = [
      { freq: 587.33, startOffset: 0, duration: 0.42, peak: 0.085 },
      { freq: 880.0, startOffset: 0.11, duration: 0.55, peak: 0.07 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, now + n.startOffset);

      gain.gain.setValueAtTime(0.0001, now + n.startOffset);
      gain.gain.exponentialRampToValueAtTime(n.peak, now + n.startOffset + 0.025);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + n.startOffset + n.duration,
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.startOffset);
      osc.stop(now + n.startOffset + n.duration + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}
