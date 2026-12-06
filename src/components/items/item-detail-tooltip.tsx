"use client";

import { useRef, useState } from "react";
import { HelpCircle, Scale, Sparkles } from "lucide-react";
import {
  resolveItemGuide,
  type ItemGuideInput,
} from "@/game/items/item-guide";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ItemDetailTooltipProps {
  item: ItemGuideInput;
  locale?: "id" | "en";
  className?: string;
  /**
   * When `children` is provided, renders a BG3-style dotted-underline trigger directly
   * on the item name (zero `?` icon clutter). When omitted, renders the compact `?` button.
   */
  children?: React.ReactNode;
}

/**
 * Beginner-friendly D&D Item Detail Tooltip / Popover:
 * - Desktop: hover (or click to pin)
 * - Mobile: tap cleanly without hover quirks
 * Displays practical D&D purpose, quick rules summary, category, rarity, and weight.
 */
export function ItemDetailTooltip({
  item,
  locale = "id",
  className,
  children,
}: ItemDetailTooltipProps) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guide = resolveItemGuide(item, locale);

  function handlePointerEnter(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse") return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setOpen(true);
  }

  function handlePointerLeave(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse") return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {children ? (
          <span
            role="button"
            tabIndex={0}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((prev) => !prev);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                setOpen((prev) => !prev);
              }
            }}
            aria-label={
              locale === "en"
                ? `Item details for ${item.name}`
                : `Detail kegunaan ${item.name}`
            }
            className={cn(
              "inline underline decoration-dotted decoration-gold/50 underline-offset-4 cursor-help hover:decoration-gold-bright transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-xs",
              className,
            )}
          >
            {children}
          </span>
        ) : (
          <button
            type="button"
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((prev) => !prev);
            }}
            aria-label={
              locale === "en"
                ? `Item details for ${item.name}`
                : `Detail kegunaan ${item.name}`
            }
            className={cn(
              "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-gold/35 bg-abyss/90 text-gold/80 transition-colors hover:border-gold hover:bg-gold/15 hover:text-gold-bright focus:outline-none focus:ring-1 focus:ring-gold",
              className,
            )}
          >
            <HelpCircle className="size-3" />
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={16}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        className="w-64 sm:w-80 max-h-[65dvh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-gold/45 bg-obsidian p-2.5 sm:p-3.5 text-parchment shadow-2xl space-y-2 z-50"
      >
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-sm font-bold text-gold-bright leading-tight">
              {item.name}
            </p>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-ink-muted">
              <Scale className="size-3 text-gold/80" /> {guide.weightLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className="border-gold/35 bg-gold/10 text-[10px] text-gold-bright"
            >
              {guide.categoryLabel}
            </Badge>
            <Badge
              variant="outline"
              className="border-border bg-abyss text-[10px] text-ink-secondary"
            >
              {guide.rarityLabel}
            </Badge>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            {locale === "en" ? "How to Use in D&D" : "Fungsi Saat Main D&D"}
          </p>
          <p className="text-xs text-parchment/95 leading-relaxed">
            {guide.purpose}
          </p>
        </div>

        <div className="rounded-md border border-gold/35 bg-abyss/85 px-2.5 py-2 space-y-0.5">
          <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gold">
            <Sparkles className="size-3" />
            {locale === "en" ? "Quick Rule" : "Aturan Singkat"}
          </p>
          <p className="font-mono text-[11px] text-gold-bright leading-snug">
            {guide.rule}
          </p>
        </div>

        {guide.extraNote && (
          <p className="border-t border-border/70 pt-2 text-[11px] text-ink-secondary leading-relaxed">
            {guide.extraNote}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
