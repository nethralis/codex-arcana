"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface FantasySelectOption {
  value: string;
  label: string;
  description?: string;
}

const EMPTY_SENTINEL = "__EMPTY__";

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
 * Dark-fantasy Radix-backed Select dropdown replacing plain native HTML <select>.
 * Safely maps empty string "" values to an internal sentinel since Radix Select
 * disallows empty-string item values.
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
  const mappedValue = value === "" ? EMPTY_SENTINEL : value;

  return (
    <Select
      value={mappedValue}
      onValueChange={(next) =>
        onValueChange(next === EMPTY_SENTINEL ? "" : next)
      }
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        size={size}
        aria-label={ariaLabel}
        className={cn(
          "w-full border-border/90 bg-surface text-parchment shadow-xs transition-colors hover:border-gold/50 hover:bg-surface-elevated focus-visible:border-gold focus-visible:ring-gold/30 data-[state=open]:border-gold data-[state=open]:ring-2 data-[state=open]:ring-gold/20",
          size === "sm" ? "h-8 text-xs" : "h-9 text-sm",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        className="max-h-72 border-gold/30 bg-popover text-parchment shadow-xl"
      >
        {options.map((opt) => {
          const itemValue = opt.value === "" ? EMPTY_SENTINEL : opt.value;
          return (
            <SelectItem
              key={itemValue}
              value={itemValue}
              className="cursor-pointer rounded-xs text-parchment focus:bg-gold/15 focus:text-gold-bright data-[state=checked]:text-gold-bright"
            >
              <div className="flex flex-col">
                <span>{opt.label}</span>
                {opt.description && (
                  <span className="text-[11px] text-ink-muted">
                    {opt.description}
                  </span>
                )}
              </div>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
