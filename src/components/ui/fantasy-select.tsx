"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { cn } from "@/lib/utils";

export interface FantasySelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

interface FantasySelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: FantasySelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  size?: "sm" | "default";
  "aria-label"?: string;
}

/**
 * Dark-fantasy accessible Select dropdown replacing plain native HTML <select>.
 * - Clicking trigger while open ALWAYS toggles it closed (never re-opens).
 * - Clicking outside or pressing Escape always closes it cleanly.
 * - Inside CSS-Rotated Landscape Fullscreen (`landscapeContainer` active),
 *   renders the option list inline inside the rotated container (zero Floating-UI
 *   viewport transform) so options stay 100% straight and aligned with the modal!
 */
export function FantasySelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  disabled,
  className,
  size = "default",
  "aria-label": ariaLabel,
}: FantasySelectProps) {
  const [open, setOpen] = useState(false);
  const listboxId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);
  const inLandscape = Boolean(landscapeContainer);

  const selectedOption = options.find((opt) => opt.value === value) ?? null;

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (wrapperRef.current && target && !wrapperRef.current.contains(target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative w-full min-w-0">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        data-state={open ? "open" : "closed"}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={cn(
          "flex w-full min-w-0 items-center justify-between gap-2 rounded-md border border-border/90 bg-surface px-3 text-left text-parchment shadow-xs transition-colors outline-none hover:border-gold/50 hover:bg-surface-elevated focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/30 disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-gold ring-2 ring-gold/20",
          inLandscape
            ? "h-8 px-2.5 text-xs"
            : size === "sm"
              ? "h-8 text-xs"
              : "h-9 text-sm",
          className,
        )}
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !selectedOption && "text-ink-muted",
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDownIcon
          className={cn(
            "size-4 shrink-0 text-ink-muted transition-transform duration-150",
            open && "rotate-180 text-gold-bright",
          )}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel ?? placeholder}
          className={cn(
            "absolute left-0 right-0 top-full mt-1 w-full rounded-md border border-gold/40 bg-popover p-1 text-parchment shadow-xl overflow-y-auto overscroll-contain touch-pan-y",
            inLandscape
              ? "z-50 max-h-36 text-xs"
              : "z-[75] max-h-64 text-sm",
          )}
        >
          {options.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-ink-muted">
              Tidak ada pilihan.
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value === "" ? "__EMPTY__" : opt.value}
                  type="button"
                  role="option"
                  disabled={opt.disabled}
                  aria-disabled={opt.disabled}
                  aria-selected={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (opt.disabled) return;
                    onValueChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "relative flex w-full items-center gap-2 rounded-xs py-1.5 pr-7 pl-2 text-left transition-colors",
                    inLandscape ? "text-xs py-1" : "text-sm",
                    opt.disabled
                      ? "opacity-40 cursor-not-allowed text-ink-muted"
                      : isSelected
                        ? "cursor-pointer bg-gold/10 text-gold-bright font-medium hover:bg-gold/15"
                        : "cursor-pointer text-parchment hover:bg-gold/15 hover:text-gold-bright",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <span className="block break-words leading-snug">
                      {opt.label}
                    </span>
                    {opt.description && (
                      <span className="block text-[11px] text-ink-muted">
                        {opt.description}
                      </span>
                    )}
                  </div>
                  {isSelected && (
                    <CheckIcon className="absolute right-2 size-3.5 shrink-0 text-gold-bright" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
