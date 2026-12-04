"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Crown, Info, Shield, X } from "lucide-react";
import type { NavItem } from "@/config/navigation";
import type { Locale } from "@/lib/i18n/translations";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useTooltipPreferences } from "@/components/ui/tooltip-preferences-provider";
import { cn } from "@/lib/utils";

interface SidebarNavItemProps {
  item: NavItem;
  label: string;
  href: string;
  active: boolean;
  collapsed?: boolean;
  locale: Locale;
  role: "dm" | "player";
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
}

/**
 * Clean, role-aware Sidebar Navigation Item:
 * - Desktop: Hover with short 220ms delay OR click subtle info icon -> opens rich Popover ("Untuk apa?" + "Kapan dipakai?").
 * - Mobile: Normal quick tap navigates immediately; long-press (~400ms) OR tap info icon opens detail card without accidental navigation!
 */
export function SidebarNavItem({
  item,
  label,
  href,
  active,
  collapsed = false,
  locale,
  role,
  mode,
  onNavigate,
}: SidebarNavItemProps) {
  const Icon = item.icon;
  const { tooltipsEnabled, hoverDelayMs, longPressMs } = useTooltipPreferences();
  const [open, setOpen] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didLongPressRef = useRef(false);

  const guide = role === "dm" ? item.help.dm : item.help.player;
  const whatFor = locale === "en" ? guide.whatFor.en : guide.whatFor.id;
  const whenToUse = locale === "en" ? guide.whenToUse.en : guide.whenToUse.id;

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  // Desktop hover handlers (~650ms open delay so quick mouse travel never flashes)
  function handleMouseEnter() {
    if (mode !== "desktop" || !tooltipsEnabled) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    hoverTimerRef.current = setTimeout(() => {
      setOpen(true);
    }, hoverDelayMs);
  }

  function handleMouseLeave() {
    if (mode !== "desktop") return;
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 140);
  }

  // Mobile ~450ms long-press handlers (preserves normal tap navigation!)
  function handleTouchStart(e: React.TouchEvent) {
    if (mode !== "mobile" || !tooltipsEnabled) return;
    didLongPressRef.current = false;
    const touch = e.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    longPressTimerRef.current = setTimeout(() => {
      didLongPressRef.current = true;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // ignore unsupported vibrate
        }
      }
      setOpen(true);
    }, longPressMs);
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (mode !== "mobile" || !touchStartRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const moved = Math.hypot(
      touch.clientX - touchStartRef.current.x,
      touch.clientY - touchStartRef.current.y,
    );
    if (moved > 10 && longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function handleTouchEnd() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  }

  function handleLinkClick(e: React.MouseEvent) {
    if (didLongPressRef.current) {
      e.preventDefault();
      didLongPressRef.current = false;
      return;
    }
    setOpen(false);
    onNavigate?.();
  }

  const popoverBody = (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Icon className="size-3.5 text-gold shrink-0" />
            <p className="font-display text-xs font-semibold text-gold-bright truncate">
              {label}
            </p>
          </div>
          <span className="mt-1 inline-flex items-center gap-1 rounded border border-gold/30 bg-gold/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-gold">
            {role === "dm" ? (
              <Crown className="size-2.5" />
            ) : (
              <Shield className="size-2.5" />
            )}
            {role === "dm"
              ? locale === "en"
                ? "DM View"
                : "Panduan DM"
              : locale === "en"
                ? "Player View"
                : "Panduan Pemain"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Tutup penjelasan"
          className="rounded p-0.5 text-ink-muted hover:bg-surface hover:text-parchment"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div className="space-y-1.5 border-t border-border/70 pt-2 text-[11.5px] leading-snug">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gold/90">
            {locale === "en" ? "What it's for" : "Menu ini untuk apa?"}
          </p>
          <p className="text-parchment/95">{whatFor}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-soft">
            {locale === "en" ? "When to use" : "Kapan dipakai?"}
          </p>
          <p className="text-ink-secondary">{whenToUse}</p>
        </div>
      </div>

      {mode === "mobile" && (
        <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded border border-border bg-abyss px-2.5 py-1 text-[11px] text-ink-secondary"
          >
            {locale === "en" ? "Close" : "Tutup"}
          </button>
          <Link
            href={href}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="rounded bg-gold px-2.5 py-1 text-[11px] font-semibold text-abyss"
          >
            {locale === "en" ? "Open Page" : "Buka Menu"}
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onContextMenu={(e) => {
            if (mode === "mobile") e.preventDefault();
          }}
          className={cn(
            "group relative flex items-center rounded-md border transition-colors select-none",
            collapsed ? "justify-center" : "justify-between",
            active
              ? "bg-surface text-gold-bright border-gold/35"
              : "text-ink-secondary hover:bg-surface/60 hover:text-parchment border-transparent",
          )}
        >
          <Link
            href={href}
            onClick={handleLinkClick}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 py-1.5 text-[13px] font-medium",
              collapsed ? "justify-center px-0 py-2" : "px-2.5",
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                active
                  ? "text-gold"
                  : "text-ink-muted group-hover:text-parchment",
              )}
            />
            {!collapsed && <span className="truncate">{label}</span>}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpen((prev) => !prev);
              }}
              aria-label={`Info ${label}`}
              className={cn(
                "mr-1.5 rounded p-1 text-ink-muted transition-opacity hover:bg-abyss hover:text-gold-bright",
                mode === "desktop"
                  ? "opacity-0 group-hover:opacity-100 focus:opacity-100"
                  : "opacity-75",
              )}
            >
              <Info className="size-3.5" />
            </button>
          )}
        </div>
      </PopoverTrigger>

      <PopoverContent
        side={mode === "desktop" ? "right" : "bottom"}
        align={mode === "desktop" ? "start" : "center"}
        sideOffset={mode === "desktop" ? 10 : 6}
        onMouseEnter={() => {
          if (mode === "desktop" && closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
          }
        }}
        onMouseLeave={handleMouseLeave}
        className="w-72 border-gold/45 bg-obsidian/98 p-3 text-parchment shadow-2xl backdrop-blur-md z-50"
      >
        {popoverBody}
      </PopoverContent>
    </Popover>
  );
}
