import { create } from "zustand";

interface PlayerHubStore {
  /** Monotonic sequence incremented whenever the Player taps a Handout in the Floating Hub */
  handoutOpenRequestSeq: number;
  requestOpenHandout: () => void;
}

export const usePlayerHubStore = create<PlayerHubStore>((set) => ({
  handoutOpenRequestSeq: 0,
  requestOpenHandout: () =>
    set((s) => ({ handoutOpenRequestSeq: s.handoutOpenRequestSeq + 1 })),
}));
