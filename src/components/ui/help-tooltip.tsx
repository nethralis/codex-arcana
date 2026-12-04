"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useI18n } from "@/lib/i18n/use-i18n";
import { useTooltipPreferences } from "@/components/ui/tooltip-preferences-provider";
import { cn } from "@/lib/utils";

export type TooltipCopy = string | { id: string; en: string } | React.ReactNode;

function resolveCopy(
  value: TooltipCopy | undefined,
  locale: "id" | "en",
): React.ReactNode {
  if (value === undefined || value === null) return null;
  if (
    typeof value === "object" &&
    !React.isValidElement(value) &&
    "id" in value &&
    "en" in value &&
    typeof (value as { id: unknown }).id === "string" &&
    typeof (value as { en: unknown }).en === "string"
  ) {
    const loc = value as { id: string; en: string };
    return locale === "en" ? loc.en : loc.id;
  }
  return value as React.ReactNode;
}

type ChildEventProps = {
  onPointerEnter?: React.PointerEventHandler<HTMLElement>;
  onPointerLeave?: React.PointerEventHandler<HTMLElement>;
  onTouchStart?: React.TouchEventHandler<HTMLElement>;
  onTouchMove?: React.TouchEventHandler<HTMLElement>;
  onTouchEnd?: React.TouchEventHandler<HTMLElement>;
  onTouchCancel?: React.TouchEventHandler<HTMLElement>;
  onClickCapture?: React.MouseEventHandler<HTMLElement>;
  onBlur?: React.FocusEventHandler<HTMLElement>;
};

/**
 * ActionTooltip: Global Smart Delayed Tooltip ("Toolkit")
 * - Desktop: appears ONLY after hovering still for ~650ms (never flashes when cursor passes by).
 * - Mobile: appears on long-press (~450ms) without interfering with normal quick tap or scroll.
 * - Bilingual (ID/EN) & globally toggleable from Settings ("Tampilkan Panduan Hover / Mode Pro").
 */
export function ActionTooltip({
  children,
  title,
  content,
  side = "top",
  align = "center",
  disabled = false,
}: {
  children: React.ReactElement<ChildEventProps>;
  title?: TooltipCopy;
  content: TooltipCopy;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  disabled?: boolean;
}) {
  const { locale } = useI18n();
  const { tooltipsEnabled, hoverDelayMs, longPressMs } = useTooltipPreferences();

  const [open, setOpen] = React.useState(false);
  const hoverTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const didLongPressRef = React.useRef(false);
  const isTouchOpenedRef = React.useRef(false);

  const clearTimers = React.useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  // Auto-dismiss touch-opened tooltip on next outside tap
  React.useEffect(() => {
    if (!open || !isTouchOpenedRef.current) return;
    function handleOutsideTap() {
      isTouchOpenedRef.current = false;
      setOpen(false);
    }
    const timer = setTimeout(() => {
      window.addEventListener("pointerdown", handleOutsideTap, { once: true });
    }, 60);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", handleOutsideTap);
    };
  }, [open]);

  if (disabled || !tooltipsEnabled) return children;

  const resolvedTitle = resolveCopy(title, locale);
  const resolvedContent = resolveCopy(content, locale);

  const childProps = children.props;

  const enhancedChild = React.cloneElement(children, {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      childProps.onPointerEnter?.(e);
      if (e.pointerType === "touch") return;
      clearTimers();
      hoverTimerRef.current = setTimeout(() => {
        isTouchOpenedRef.current = false;
        setOpen(true);
      }, hoverDelayMs);
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      childProps.onPointerLeave?.(e);
      if (e.pointerType === "touch") return;
      clearTimers();
      setOpen(false);
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      childProps.onBlur?.(e);
      clearTimers();
      setOpen(false);
    },
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      childProps.onTouchStart?.(e);
      didLongPressRef.current = false;
      const touch = e.touches[0];
      touchStartRef.current = touch
        ? { x: touch.clientX, y: touch.clientY }
        : null;
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        didLongPressRef.current = true;
        isTouchOpenedRef.current = true;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(12);
          } catch {
            // ignore unsupported vibration
          }
        }
        setOpen(true);
      }, longPressMs);
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      childProps.onTouchMove?.(e);
      if (!touchStartRef.current) return;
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
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      childProps.onTouchEnd?.(e);
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchStartRef.current = null;
    },
    onTouchCancel: (e: React.TouchEvent<HTMLElement>) => {
      childProps.onTouchCancel?.(e);
      clearTimers();
      touchStartRef.current = null;
    },
    onClickCapture: (e: React.MouseEvent<HTMLElement>) => {
      if (didLongPressRef.current) {
        e.preventDefault();
        e.stopPropagation();
        didLongPressRef.current = false;
        return;
      }
      clearTimers();
      setOpen(false);
      childProps.onClickCapture?.(e);
    },
  });

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{enhancedChild}</TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        sideOffset={6}
        className="max-w-[270px] rounded-md border border-gold/40 bg-obsidian px-3 py-2 text-xs leading-relaxed text-parchment shadow-2xl whitespace-pre-line"
      >
        {resolvedTitle && (
          <p className="mb-0.5 font-display text-[11px] font-semibold tracking-wide text-gold-bright uppercase">
            {resolvedTitle}
          </p>
        )}
        <div className="text-ink-secondary">{resolvedContent}</div>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * InfoTip: mobile-friendly tap-to-open `?` help popover (works on touchscreens
 * where hover doesn't exist, as well as desktop clicks). Ideal for explaining
 * RPG terms (AC, HP, PB, DC, CR, Advantage, Konsentrasi, dll.) to beginners.
 */
export function InfoTip({
  title,
  content,
  side = "top",
  align = "center",
  className,
  iconClassName,
}: {
  title: string;
  content: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
  iconClassName?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Info: ${title}`}
          title={`Pelajari tentang ${title}`}
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full p-0.5 text-ink-muted transition-colors hover:bg-gold/15 hover:text-gold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold",
            className,
          )}
        >
          <HelpCircle className={cn("size-3.5", iconClassName)} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        sideOffset={6}
        onClick={(e) => e.stopPropagation()}
        className="z-50 w-64 rounded-lg border border-gold/40 bg-obsidian p-3 text-xs leading-relaxed text-parchment shadow-2xl"
      >
        <p className="mb-1 font-display text-[11px] font-semibold tracking-wider text-gold-bright uppercase">
          {title}
        </p>
        <div className="text-ink-secondary">{content}</div>
      </PopoverContent>
    </Popover>
  );
}
