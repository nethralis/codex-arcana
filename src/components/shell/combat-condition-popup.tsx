"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { getConditionSummary } from "@/game/rules/glossary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ActiveConditionPopup {
  id: string;
  characterName: string;
  attackerName: string;
  condition: string;
  summary: string;
}

interface CombatConditionPopupProps {
  campaignId: string | null;
  currentUserId: string;
}

/**
 * Listens on the shared campaign Broadcast-Only channel for `character` / `condition_applied`
 * events (0 extra Supabase connections) and displays an immediate alert on the affected player's
 * phone explaining the combat condition effect in 1 concise sentence.
 */
export function CombatConditionPopup({
  campaignId,
  currentUserId,
}: CombatConditionPopupProps) {
  const [queue, setQueue] = useState<ActiveConditionPopup[]>([]);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);

  useCampaignRealtime({
    campaignId,
    tables: ["characters"],
    events: ["character"],
    debounceMs: 60,
    refreshRouter: false,
    onUpdate: (eventType, source, meta) => {
      if (eventType !== "character" || source !== "condition_applied" || !meta) {
        return;
      }

      const targetUserId =
        typeof meta.targetUserId === "string" ? meta.targetUserId : null;
      if (!targetUserId || targetUserId !== currentUserId) return;

      const condition =
        typeof meta.condition === "string" ? meta.condition.trim() : "";
      if (!condition) return;

      const characterName =
        typeof meta.characterName === "string" && meta.characterName.trim()
          ? meta.characterName.trim()
          : "Karaktermu";
      const attackerName =
        typeof meta.attackerName === "string" && meta.attackerName.trim()
          ? meta.attackerName.trim()
          : "Musuh";
      const summary =
        typeof meta.summary === "string" && meta.summary.trim()
          ? meta.summary.trim()
          : getConditionSummary(condition, "id");

      toast.warning(`${characterName} terkena ${condition}! ${summary}`, {
        duration: 7000,
      });

      setQueue((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          characterName,
          attackerName,
          condition,
          summary,
        },
      ]);
    },
  });

  const active = queue[0] ?? null;

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setQueue((prev) => prev.slice(1));
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [active]);

  if (!active) return null;

  const dismissCurrent = () => {
    setQueue((prev) => prev.slice(1));
  };

  const card = (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Status Kondisi ${active.condition}`}
      data-isolated-notification="true"
      onPointerDown={(e) => e.stopPropagation()}
      className={
        landscapeContainer
          ? "pointer-events-auto absolute inset-x-3 bottom-3 z-[82] mx-auto max-w-[min(26rem,82%)] print:hidden"
          : "pointer-events-auto fixed inset-x-3 bottom-24 z-[62] mx-auto max-w-md sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-8 print:hidden"
      }
    >
      <div className="relative overflow-hidden rounded-xl border-2 border-crimson-soft bg-gradient-to-br from-[#2d1216] via-obsidian to-[#1c1016] p-4 shadow-[0_18px_50px_-12px_rgba(220,38,38,0.65)]">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            dismissCurrent();
          }}
          aria-label="Tutup notifikasi kondisi"
          className="absolute right-1.5 top-1.5 z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment active:scale-95 transition-colors"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-start gap-3 pr-9">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-crimson-soft/60 bg-crimson-rpg/25 text-crimson-soft shadow-inner">
            <ShieldAlert className="size-6" />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="bg-crimson-rpg text-parchment font-bold text-[10px] uppercase tracking-wider">
                <AlertTriangle className="mr-1 size-2.5" /> Status Kondisi Aktif
              </Badge>
              <Badge
                variant="outline"
                className="border-crimson-soft/60 bg-crimson-rpg/15 text-[11px] font-semibold text-red-200"
              >
                {active.condition}
              </Badge>
            </div>

            <p className="font-display text-sm sm:text-base font-semibold leading-snug text-parchment">
              {active.characterName} terkena{" "}
              <span className="text-crimson-soft">{active.condition}</span> dari{" "}
              {active.attackerName}!
            </p>

            <p className="text-xs leading-relaxed text-ink-secondary">
              {active.summary}
            </p>

            <div className="flex items-center justify-end gap-2 pt-1.5">
              <Button
                type="button"
                size="xs"
                onClick={dismissCurrent}
                className="bg-crimson-rpg text-parchment font-semibold hover:bg-crimson-rpg/90"
              >
                {queue.length > 1
                  ? `Berikutnya (${queue.length - 1})`
                  : "Mengerti"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return landscapeContainer ? createPortal(card, landscapeContainer) : card;
}
