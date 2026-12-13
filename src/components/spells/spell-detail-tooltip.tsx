"use client";

import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  translateCastingTime,
  translateDuration,
  translateRangeText,
  translateSpellDesc,
  translateSpellHigherLevel,
} from "@/lib/i18n/srd-id";
import { formatRangeFeetTooltip } from "@/game/rules/grid-units";
import { buildBeginnerSpellGuide } from "@/game/rules/glossary-guide";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface SpellTooltipInput {
  slug?: string | null;
  name: string;
  level: number;
  school?: string | null;
  castingTime: string;
  rangeText: string;
  duration?: string | null;
  concentration?: boolean;
  ritual?: boolean;
  description: string;
  higherLevel?: string | null;
}

interface SpellDetailTooltipProps {
  spell: SpellTooltipInput;
  locale?: "id" | "en";
  className?: string;
  children: React.ReactNode;
}

/**
 * BG3-style dotted-underline Spell Detail Tooltip:
 * Hover (desktop) or tap (mobile) any spell name in Avatar HUD, Character Sheet, or Combat
 * to inspect its Indonesian effect, Action/Range/Duration, and Higher-Level scaling immediately.
 */
export function SpellDetailTooltip({
  spell,
  locale = "id",
  className,
  children,
}: SpellDetailTooltipProps) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePointerEnter(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse") return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setOpen(true);
  }

  function handlePointerLeave(e: React.PointerEvent<HTMLElement>) {
    if (e.pointerType !== "mouse") return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpen(false), 140);
  }

  const lookupKey = spell.slug || spell.name;
  const translatedDesc = translateSpellDesc(lookupKey, spell.description, locale);
  const translatedHigher = translateSpellHigherLevel(
    lookupKey,
    spell.higherLevel ?? null,
    locale,
  );
  const castTimeLabel = translateCastingTime(spell.castingTime, locale);
  const rangeLabel = translateRangeText(spell.rangeText, locale);
  const durationLabel = spell.duration
    ? `${spell.concentration ? "Concentration, " : ""}${translateDuration(spell.duration, locale)}`
    : null;
  const beginnerGuide = buildBeginnerSpellGuide({
    name: spell.name,
    slug: spell.slug,
    level: spell.level,
    castingTime: spell.castingTime,
    rangeText: spell.rangeText,
    duration: spell.duration,
    concentration: spell.concentration,
    ritual: spell.ritual,
    description: translatedDesc,
  });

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
          aria-label={
            locale === "en"
              ? `Spell details for ${spell.name}`
              : `Detail spell ${spell.name}`
          }
          className={cn(
            "inline underline decoration-dotted decoration-gold/55 underline-offset-4 cursor-help hover:decoration-gold-bright transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-xs",
            className,
          )}
        >
          {children}
        </span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={16}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        className="w-64 sm:w-80 max-h-[65dvh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-gold/45 bg-obsidian p-2.5 sm:p-3.5 text-parchment shadow-2xl space-y-2"
      >
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-sm font-bold text-gold-bright leading-tight flex items-center gap-1.5">
              <Sparkles className="size-3.5 shrink-0 text-gold" />
              <span>{spell.name}</span>
            </p>
            <Badge
              variant="outline"
              className="border-gold/40 bg-gold/10 text-[9.5px] text-gold-bright shrink-0"
            >
              {spell.level === 0 ? (
                <GlossaryTerm term="cantrip">Cantrip</GlossaryTerm>
              ) : (
                `Lv ${spell.level}`
              )}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-[10px] text-ink-muted">
            {spell.school && (
              <GlossaryTerm term={spell.school.toLowerCase()}>
                {spell.school}
              </GlossaryTerm>
            )}
            {spell.concentration && (
              <Badge
                variant="outline"
                className="border-sky-400/40 bg-sky-500/10 px-1 py-0 text-[9px] text-sky-200"
              >
                <GlossaryTerm term="concentration">Concentration</GlossaryTerm>
              </Badge>
            )}
            {spell.ritual && (
              <Badge
                variant="outline"
                className="border-emerald-400/40 bg-emerald-500/10 px-1 py-0 text-[9px] text-emerald-200"
              >
                <GlossaryTerm term="ritual">Ritual</GlossaryTerm>
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-1.5 text-[11px] leading-snug">
          {/* 1. Ringkasan */}
          <div className="rounded border border-border/60 bg-abyss/60 px-2 py-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-ink-muted block">
              Ringkasan
            </span>
            <p className="text-parchment/95 mt-0.5">{beginnerGuide.whatIsIt}</p>
          </div>

          {/* 2. Biaya & Reset + Waktu Rapal / Range / Durasi */}
          <div className="rounded border border-gold/25 bg-gold/5 px-2 py-1.5 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider text-gold">
                Biaya &amp; Reset:
              </span>
              <span className="rounded border border-gold/30 bg-obsidian/80 px-1.5 py-0.5 text-[10px] font-semibold text-gold-bright">
                {beginnerGuide.costAndReset}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[10px] pt-0.5">
              <div>
                <span className="text-ink-muted">Rapal: </span>
                <span className="font-medium text-parchment">{castTimeLabel}</span>
              </div>
              <div>
                <span className="text-ink-muted">Range: </span>
                <GlossaryTerm term="sq" className="font-medium text-parchment">
                  <span title={formatRangeFeetTooltip(spell.rangeText, locale)}>
                    {rangeLabel}
                  </span>
                </GlossaryTerm>
              </div>
              {durationLabel && (
                <div className="col-span-2">
                  <span className="text-ink-muted">Durasi: </span>
                  <span className="font-medium text-parchment">{durationLabel}</span>
                </div>
              )}
            </div>
          </div>

          {/* 3. Efek */}
          <div className="rounded border border-emerald-500/25 bg-emerald-950/20 px-2 py-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-300 block">
              Efek
            </span>
            <p className="text-parchment/95 mt-0.5">• {beginnerGuide.mainEffect}</p>
          </div>

          {/* 4. Catatan Penting */}
          <div className="rounded border border-sky-500/25 bg-sky-950/20 px-2 py-1.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-sky-300 block">
              Catatan Penting
            </span>
            <p className="text-sky-100/90 mt-0.5">{beginnerGuide.tip}</p>
          </div>
        </div>

        {translatedHigher && (
          <div className="rounded border border-gold/30 bg-gold/5 px-2.5 py-1.5 text-[10.5px] leading-snug">
            <span className="font-semibold text-gold">
              {locale === "en"
                ? "Higher-Level Slot: "
                : "Slot Lebih Tinggi: "}
            </span>
            <span className="text-ink-secondary">{translatedHigher}</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
