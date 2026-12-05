"use client";

import { create } from "zustand";

export type StoryGalleryTab =
  | "npc"
  | "items"
  | "companions"
  | "scenes"
  | "monsters";

interface DmGalleryStoreState {
  isOpen: boolean;
  requestedTab: StoryGalleryTab;
  requestOpenGallery: (tab?: StoryGalleryTab) => void;
  closeGallery: () => void;
}

export const useDmGalleryStore = create<DmGalleryStoreState>((set) => ({
  isOpen: false,
  requestedTab: "npc",
  requestOpenGallery: (tab = "npc") =>
    set({
      isOpen: true,
      requestedTab: tab,
    }),
  closeGallery: () => set({ isOpen: false }),
}));
