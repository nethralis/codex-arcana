"use client";

import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { getGlossaryEntry, type GlossaryBi } from "@/game/rules/glossary";
import { useI18n } from "@/lib/i18n/use-i18n";
import { useTooltipPreferences } from "@/components/ui/tooltip-preferences-provider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface GlossaryTermProps {
  /** Key in DND_GLOSSARY (e.g. "ac", "death_saves", "poisoned", "cantrip") */
  term?: string;
  /** Optional custom title override */
  title?: string | GlossaryBi;
  /** Optional custom 1-2 sentence explanation override */
  description?: string | GlossaryBi;
  /** Optional quick rule line */
  rule?: string | GlossaryBi;
  children: React.ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}

function pickBi(val: string | GlossaryBi | undefined, locale: "id" | "en"): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  return locale === "en" ? val.en : val.id;
}

/**
 * Baldur's Gate 3–inspired inline glossary term:
 * Clean dotted underline (`underline decoration-dotted decoration-gold/50 underline-offset-4 cursor-help`)
 * with ZERO `?` icon clutter. Opens on desktop hover and mobile tap cleanly.
 */
export function GlossaryTerm({
  term,
  title,
  description,
  rule,
  children,
  className,
  align = "center",
}: GlossaryTermProps) {
  const { locale } = useI18n();
  const { glossaryEnabled } = useTooltipPreferences();
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const entry = term ? getGlossaryEntry(term) : null;
  const resolvedTitle =
    pickBi(title, locale) || (entry ? entry.title[locale] : "");
  const resolvedDesc =
    pickBi(description, locale) || (entry ? entry.summary[locale] : "");
  const resolvedRule =
    pickBi(rule, locale) || (entry?.rule ? entry.rule[locale] : "");

  if (!glossaryEnabled || !resolvedDesc) {
    return <span className={cn(className, "no-underline")}>{children}</span>;
  }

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
    }, 130);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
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
          className={cn(
            "inline underline decoration-dotted decoration-gold/50 underline-offset-4 cursor-help hover:decoration-gold-bright transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-xs",
            className,
          )}
        >
          {children}
        </span>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        sideOffset={6}
        collisionPadding={16}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onClick={(e) => e.stopPropagation()}
        className="w-64 sm:w-72 max-h-[65dvh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-gold/45 bg-obsidian p-2.5 sm:p-3 text-parchment shadow-2xl space-y-1.5 z-50 text-left"
      >
        {resolvedTitle && (
          <p className="font-display text-xs font-bold text-gold-bright tracking-wide">
            {resolvedTitle}
          </p>
        )}
        <p className="text-xs leading-relaxed text-parchment/95">
          {resolvedDesc}
        </p>
        {resolvedRule && (
          <p className="mt-1 rounded border border-gold/30 bg-abyss/85 px-2 py-1 font-mono text-[10.5px] text-gold-bright leading-snug flex items-start gap-1">
            <Sparkles className="mt-0.5 size-3 shrink-0 text-gold" />
            <span>{resolvedRule}</span>
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
