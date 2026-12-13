"use client";

import { useState } from "react";
import {
  resolveConditionMeta,
  type CombatConditionOrigin,
} from "@/game/combat/condition-meta";
import {
  findActiveSpellEffectForCondition,
  formatActiveSpellEffectDuration,
} from "@/game/combat/spell-duration";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ConditionIcon } from "@/components/ui/rpg-icon";
import { cn } from "@/lib/utils";

interface CombatConditionBadgeProps {
  condition: string;
  origin?: CombatConditionOrigin | null;
  combatantNotes?: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Compact combat status / buff / debuff badge.
 * Normal state stays sleek & minimal; clicking/tapping opens a compact popover
 * showing Effect, Origin ("Dari: ..."), and Remaining Duration (rounds / concentration).
 */
export function CombatConditionBadge({
  condition,
  origin,
  combatantNotes,
  compact = false,
  className,
}: CombatConditionBadgeProps) {
  const [open, setOpen] = useState(false);
  const meta = resolveConditionMeta(condition);
  const trackedEffect = findActiveSpellEffectForCondition(
    combatantNotes,
    condition,
  );
  const resolvedSource =
    origin?.sourceName ||
    (trackedEffect?.casterName
      ? `${trackedEffect.casterName} (${trackedEffect.spellName})`
      : null) ||
    "Aksi Pertarungan";
  const resolvedDuration =
    (trackedEffect ? formatActiveSpellEffectDuration(trackedEffect) : null) ||
    origin?.durationText ||
    meta.defaultDurationId;
  const roundsChip =
    trackedEffect?.durationKind === "rounds" &&
    trackedEffect.remainingRounds !== null
      ? `${trackedEffect.remainingRounds}R`
      : trackedEffect?.durationKind === "until_rest"
        ? "Rest"
        : null;

  const toneClasses =
    meta.tone === "buff"
      ? "border-emerald-400/55 bg-emerald-950/60 text-emerald-200 hover:border-emerald-300"
      : meta.tone === "debuff"
        ? "border-crimson-soft/65 bg-crimson-rpg/25 text-parchment hover:border-gold/70"
        : "border-gold/45 bg-abyss/85 text-gold-bright hover:border-gold";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
          }}
          title={`${meta.label} — ketuk untuk melihat efek, asal, & durasi`}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border font-semibold transition-colors cursor-pointer whitespace-nowrap",
            compact
              ? "px-1.5 py-0 text-[9px] leading-4"
              : "px-2 py-0.5 text-[10px] leading-4",
            toneClasses,
            className,
          )}
        >
          <ConditionIcon
            condition={condition}
            className={compact ? "size-2.5 shrink-0" : "size-3 shrink-0"}
          />
          <span className="max-w-[110px] truncate">{meta.label}</span>
          {roundsChip && (
            <span className="rounded bg-black/35 px-1 font-mono text-[8.5px] text-gold-bright">
              {roundsChip}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={6}
        onClick={(e) => e.stopPropagation()}
        className="z-[80] w-[250px] max-w-[84vw] border-gold/55 bg-obsidian/98 p-2.5 text-xs text-parchment shadow-2xl space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-1">
          <p className="font-display text-xs font-bold text-gold-bright flex items-center gap-1.5 truncate">
            <ConditionIcon condition={condition} className="size-3.5 shrink-0" />
            <span className="truncate">{meta.label}</span>
          </p>
          <span
            className={cn(
              "shrink-0 rounded px-1.5 py-0 text-[9px] font-bold uppercase",
              meta.tone === "buff"
                ? "bg-emerald-500/20 text-emerald-300"
                : meta.tone === "debuff"
                  ? "bg-crimson-rpg/30 text-crimson-soft"
                  : "bg-gold/15 text-gold-bright",
            )}
          >
            {meta.tone === "buff"
              ? "Buff"
              : meta.tone === "debuff"
                ? "Debuff"
                : "Status"}
          </span>
        </div>

        <p className="text-[11px] leading-snug text-ink-secondary">
          {origin?.note || meta.effectId}
        </p>

        <div className="space-y-0.5 rounded border border-border/70 bg-abyss/80 px-2 py-1 text-[10px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-ink-muted">Dari:</span>
            <span className="font-semibold text-parchment truncate">
              {resolvedSource}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-ink-muted">Sisa Durasi:</span>
            <span className="font-medium text-gold-bright text-right">
              {resolvedDuration}
            </span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
