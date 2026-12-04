import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "@/lib/i18n/translations";

interface UiState {
  locale: Locale;
  sidebarCollapsed: boolean;
  diceDrawerOpen: boolean;
  dicePresetExpression: string | null;
  searchOpen: boolean;
  createCampaignOpen: boolean;
  joinCampaignOpen: boolean;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  openDiceDrawer: (presetExpression?: string) => void;
  setDiceDrawerOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setCreateCampaignOpen: (open: boolean) => void;
  setJoinCampaignOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      locale: "id",
      sidebarCollapsed: false,
      diceDrawerOpen: false,
      dicePresetExpression: null,
      searchOpen: false,
      createCampaignOpen: false,
      joinCampaignOpen: false,
      setLocale: () => set({ locale: "id" }),
      toggleLocale: () => set({ locale: "id" }),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      openDiceDrawer: (presetExpression) =>
        set({
          diceDrawerOpen: true,
          dicePresetExpression: presetExpression ?? null,
        }),
      setDiceDrawerOpen: (open) => set({ diceDrawerOpen: open }),
      setSearchOpen: (open) => set({ searchOpen: open }),
      setCreateCampaignOpen: (open) => set({ createCampaignOpen: open }),
      setJoinCampaignOpen: (open) => set({ joinCampaignOpen: open }),
    }),
    {
      name: "codex-arcana-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    },
  ),
);
