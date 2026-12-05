import { create } from "zustand";

interface SkillCheckPermissionState {
  /** Number of currently pending DM skill check requests targeting the signed-in player */
  pendingCountForMe: number;
  /** Campaign ID for which `pendingCountForMe` was last synced */
  syncedCampaignId: string | null;
  setPendingForCampaign: (campaignId: string | null, count: number) => void;
}

/**
 * Tracks whether the signed-in player currently has an active DM-granted
 * Skill Check request in the live campaign session (<50ms Broadcast synced).
 */
export const useSkillCheckPermissionStore = create<SkillCheckPermissionState>(
  (set) => ({
    pendingCountForMe: 0,
    syncedCampaignId: null,
    setPendingForCampaign: (campaignId, count) =>
      set({
        syncedCampaignId: campaignId,
        pendingCountForMe: Math.max(0, Math.trunc(count)),
      }),
  }),
);
