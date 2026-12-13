"use client";

import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { getGlossaryEntry, type GlossaryBi } from "@/game/rules/glossary";
import {
  findBeginnerGlossaryCard,
  type BeginnerGlossaryCard,
} from "@/game/rules/glossary-guide";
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
  /** Optional live cost/quota badge override (e.g. "Sisa 2/2 Gratis · Long Rest") */
  costBadge?: string;
  /** Optional explicit 4-row beginner card override */
  guide?: Partial<BeginnerGlossaryCard>;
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
 * Baldur's Gate 3–inspired inline glossary term (v1.34.0 — 4-Row Beginner Format):
 * Clean dotted underline (`underline decoration-dotted decoration-gold/50 underline-offset-4 cursor-help`)
 * displaying 4 concise, scannable rows: Apa Ini · Pakai Apa · Efek Utama · Tips.
 */
export function GlossaryTerm({
  term,
  title,
  description,
  rule,
  costBadge,
  guide,
  children,
  className,
  align = "center",
}: GlossaryTermProps) {
  const { locale } = useI18n();
  const { glossaryEnabled } = useTooltipPreferences();
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const entry = term ? getGlossaryEntry(term) : null;
  const curated =
    findBeginnerGlossaryCard(term) ??
    findBeginnerGlossaryCard(pickBi(title, "id"));

  const resolvedTitle =
    pickBi(title, locale) || (entry ? entry.title[locale] : "");
  const resolvedDesc =
    pickBi(description, locale) || (entry ? entry.summary[locale] : "");
  const resolvedRule =
    pickBi(rule, locale) || (entry?.rule ? entry.rule[locale] : "");

  const whatIsIt = guide?.whatIsIt || curated?.whatIsIt || resolvedDesc;
  const costAndReset = costBadge || guide?.costAndReset || curated?.costAndReset || "";
  const mainEffect = guide?.mainEffect || curated?.mainEffect || resolvedRule || "";
  const tip = guide?.tip || curated?.tip || "";

  if (!glossaryEnabled || !whatIsIt) {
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
        className="w-72 sm:w-80 max-h-[65dvh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-gold/50 bg-obsidian p-3 text-parchment shadow-2xl space-y-2 text-left"
      >
        {resolvedTitle && (
          <p className="font-display text-xs font-bold text-gold-bright tracking-wide border-b border-gold/25 pb-1">
            {resolvedTitle}
          </p>
        )}

        {/* Baris 1: Ringkasan */}
        <div className="space-y-0.5 text-[11px] leading-snug">
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-gold">
            Ringkasan
          </span>
          <p className="text-parchment/95">{whatIsIt}</p>
        </div>

        {/* Baris 2: Biaya & Reset */}
        {costAndReset && (
          <div className="space-y-0.5 text-[11px]">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-sky-300">
              Biaya &amp; Reset
            </span>
            <span className="inline-flex items-center rounded border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-100">
              {costAndReset}
            </span>
          </div>
        )}

        {/* Baris 3: Efek */}
        {mainEffect && (
          <div className="space-y-0.5 text-[11px] leading-snug">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-emerald-300">
              Efek
            </span>
            <p className="rounded border border-emerald-400/30 bg-emerald-950/35 px-2 py-1 text-emerald-100">
              • {mainEffect}
            </p>
          </div>
        )}

        {/* Baris 4: Catatan Penting */}
        {tip && (
          <div className="space-y-0.5 text-[10.5px] leading-snug">
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-amber-300">
              Catatan Penting
            </span>
            <p className="rounded border border-gold/30 bg-abyss/85 px-2 py-1 text-amber-100/95 flex items-start gap-1">
              <Sparkles className="mt-0.5 size-3 shrink-0 text-gold" />
              <span>{tip}</span>
            </p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
