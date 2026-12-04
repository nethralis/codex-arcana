"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { triggerLocalCampaignSoftRefresh } from "@/lib/realtime/campaign-realtime-bus";
import { triggerImmediateGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

interface SoftRefreshButtonProps {
  campaignId?: string | null;
  onAfterRefresh?: () => Promise<void> | void;
  className?: string;
}

/**
 * Compact circular floating Soft-Refresh button ("Sinkronkan Data").
 * Triggers `router.refresh()` + instant live bus refetch without full browser reload.
 */
export function SoftRefreshButton({
  campaignId,
  onAfterRefresh,
  className,
}: SoftRefreshButtonProps) {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  async function handleSoftRefresh() {
    if (spinning) return;
    setSpinning(true);
    try {
      triggerLocalCampaignSoftRefresh(campaignId);
      triggerImmediateGlobalRouterRefresh(() => router.refresh());
      if (onAfterRefresh) {
        await onAfterRefresh();
      }
      toast.success("Data sesi berhasil disinkronkan!", { duration: 1800 });
    } finally {
      window.setTimeout(() => {
        setSpinning(false);
      }, 650);
    }
  }

  return (
    <ActionTooltip
      side="left"
      title="Sinkronkan Data"
      content="Segarkan HP, Combat, Cek Skill, Handout, dan Toko secara instan tanpa memuat ulang halaman."
    >
      <button
        type="button"
        onClick={() => void handleSoftRefresh()}
        disabled={spinning}
        aria-label="Sinkronkan Data"
        className={cn(
          "flex size-10 items-center justify-center rounded-full border border-gold/55 bg-obsidian/95 text-gold-bright shadow-[0_6px_20px_rgba(0,0,0,0.7)] backdrop-blur-md transition-all hover:border-gold-bright hover:bg-gold hover:text-abyss active:scale-95 disabled:opacity-80",
          className,
        )}
      >
        <RefreshCw className={cn("size-4", spinning && "animate-spin")} />
      </button>
    </ActionTooltip>
  );
}
