"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Backpack, Gift, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import {
  formatNpcGiftPopupMessage,
  type LiveItemGiftPayload,
} from "@/game/adventures/npc-gift";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ActiveGiftPopup {
  id: string;
  giverName: string;
  itemName: string;
  quantity: number;
  rarity: string;
  description: string;
  characterId: string;
  characterName: string;
}

interface ItemGiftPopupProps {
  campaignId: string | null;
  currentUserId: string;
}

/**
 * Listens on the shared campaign Realtime bus for `character` / `item_granted` broadcasts
 * (zero extra Supabase connections & zero router.refresh!) and shows a celebratory live pop-up
 * on the recipient player's screen when the DM hands out an NPC item.
 */
export function ItemGiftPopup({
  campaignId,
  currentUserId,
}: ItemGiftPopupProps) {
  const [queue, setQueue] = useState<ActiveGiftPopup[]>([]);

  useCampaignRealtime({
    campaignId,
    tables: ["characters"],
    events: ["character"],
    debounceMs: 60,
    refreshRouter: false,
    onUpdate: (eventType, source, meta) => {
      if (eventType !== "character" || source !== "item_granted" || !meta) {
        return;
      }

      const payload = meta as unknown as Partial<LiveItemGiftPayload>;
      const recipients = Array.isArray(payload.recipients)
        ? payload.recipients
        : [];
      const mine = recipients.find((r) => r.userId === currentUserId);
      if (!mine || typeof payload.itemName !== "string") return;

      const giverName =
        typeof payload.giverName === "string" && payload.giverName.trim()
          ? payload.giverName.trim()
          : "Dungeon Master";
      const quantity =
        typeof payload.quantity === "number" && payload.quantity > 0
          ? Math.trunc(payload.quantity)
          : 1;
      const rarity =
        typeof payload.rarity === "string" ? payload.rarity : "common";
      const description =
        typeof payload.description === "string" ? payload.description : "";

      const message = formatNpcGiftPopupMessage({
        quantity,
        itemName: payload.itemName,
        giverName,
      });

      toast.success(message, { duration: 6000 });

      setQueue((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          giverName,
          itemName: payload.itemName!,
          quantity,
          rarity,
          description,
          characterId: mine.characterId,
          characterName: mine.characterName,
        },
      ]);
    },
  });

  const landscapeContainer = useLandscapePortalStore((s) => s.container);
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
      role="dialog"
      aria-live="assertive"
      aria-label="Hadiah Item Diterima"
      data-isolated-notification="true"
      onPointerDown={(e) => e.stopPropagation()}
      className={
        landscapeContainer
          ? "pointer-events-auto absolute inset-x-3 bottom-3 z-[82] mx-auto max-w-[min(26rem,82%)] print:hidden"
          : "pointer-events-auto fixed inset-x-3 bottom-24 z-[62] mx-auto max-w-md sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-8 print:hidden"
      }
    >
      <div className="relative overflow-hidden rounded-xl border-2 border-gold bg-gradient-to-br from-[#2a2112] via-obsidian to-[#111e1a] p-4 shadow-[0_18px_50px_-12px_rgba(245,197,66,0.65)]">
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            dismissCurrent();
          }}
          aria-label="Tutup notifikasi hadiah"
          className="absolute right-1.5 top-1.5 z-20 flex size-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full pointer-events-auto cursor-pointer touch-manipulation text-ink-muted hover:bg-surface hover:text-parchment active:scale-95 transition-colors"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-start gap-3 pr-9">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-gold/60 bg-gold/20 text-gold-bright shadow-inner">
            <Gift className="size-6" />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
                <Sparkles className="mr-1 size-2.5" /> Hadiah Item Masuk Inventory
              </Badge>
              {active.rarity !== "common" && (
                <Badge
                  variant="outline"
                  className="border-gold/45 text-[10px] capitalize text-gold-bright"
                >
                  {active.rarity.replace("_", " ")}
                </Badge>
              )}
            </div>

            <p className="font-display text-sm sm:text-base font-semibold leading-snug text-parchment">
              {formatNpcGiftPopupMessage({
                quantity: active.quantity,
                itemName: active.itemName,
                giverName: active.giverName,
              })}
            </p>

            {active.description && (
              <p className="text-xs leading-relaxed text-ink-secondary">
                {active.description}
              </p>
            )}

            <p className="text-[11px] text-emerald-soft">
              Tersimpan di tas karakter{" "}
              <strong className="text-parchment">{active.characterName}</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <Button
                asChild
                size="xs"
                onClick={dismissCurrent}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Link href={`/characters/${active.characterId}`}>
                  <Backpack className="size-3.5" /> Lihat Inventory
                </Link>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={dismissCurrent}
                className="border-border bg-abyss text-parchment hover:border-gold/40"
              >
                {queue.length > 1 ? `Berikutnya (${queue.length - 1})` : "Oke, Siap!"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (landscapeContainer) {
    return createPortal(card, landscapeContainer);
  }
  return card;
}
