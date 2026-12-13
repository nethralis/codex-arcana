"use client";

import { CircleDot, Clock, Shield, Zap } from "lucide-react";
import { getSpellActionEconomy } from "@/game/combat/spell-mechanics";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { cn } from "@/lib/utils";

interface SpellActionBadgeProps {
  castingTime: string | null | undefined;
  spellName?: string | null;
  className?: string;
}

/**
 * Displays a color-coded D&D 5e Spell Action Economy badge (`🟢 1 Action`,
 * `🟡 Bonus Action`, `🟣 Reaction`, or `⏳ Ritual/Long`) wrapped in a clickable
 * `<GlossaryTerm>` tooltip so players can build balanced spell combos cleanly.
 */
export function SpellActionBadge({
  castingTime,
  spellName,
  className,
}: SpellActionBadgeProps) {
  const economy = getSpellActionEconomy(castingTime, spellName);

  if (economy === "bonus_action") {
    return (
      <span
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex items-center rounded-full border border-amber-400/55 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-amber-200 whitespace-nowrap",
          className,
        )}
      >
        <GlossaryTerm
          term="bonus_action"
          className="inline-flex items-center gap-1 decoration-amber-300/60"
        >
          <Zap className="size-2.5 shrink-0 text-amber-300" /> Bonus Action
        </GlossaryTerm>
      </span>
    );
  }

  if (economy === "reaction") {
    return (
      <span
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex items-center rounded-full border border-purple-400/55 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-purple-200 whitespace-nowrap",
          className,
        )}
      >
        <GlossaryTerm
          term="reaction"
          className="inline-flex items-center gap-1 decoration-purple-300/60"
        >
          <Shield className="size-2.5 shrink-0 text-purple-300" /> Reaction
        </GlossaryTerm>
      </span>
    );
  }

  if (economy === "action") {
    return (
      <span
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex items-center rounded-full border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-emerald-200 whitespace-nowrap",
          className,
        )}
      >
        <GlossaryTerm
          term="action"
          className="inline-flex items-center gap-1 decoration-emerald-300/60"
        >
          <CircleDot className="size-2.5 shrink-0 text-emerald-300" /> 1 Action
        </GlossaryTerm>
      </span>
    );
  }

  return (
    <span
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-abyss px-1.5 py-0.5 text-[10px] font-medium leading-none text-ink-secondary whitespace-nowrap",
        className,
      )}
    >
      <Clock className="mr-1 size-2.5 shrink-0 text-ink-muted" />
      {castingTime || "Lama"}
    </span>
  );
}
