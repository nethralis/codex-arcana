"use client";

import { RotateCcw, Skull, Swords, Shield, X } from "lucide-react";
import type { PartyGameOverPayload } from "@/app/(app)/combat/actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PartyGameOverDialogProps {
  payload: PartyGameOverPayload | null;
  open: boolean;
  isDm: boolean;
  isPending?: boolean;
  onOpenChange: (open: boolean) => void;
  onResetEncounter?: () => void;
}

/**
 * Dramatic TPK / Party Defeat Modal ("💀 PARTY GUGUR — GAME OVER").
 * Shows encounter stats WITHOUT distributing XP, gold, or loot.
 */
export function PartyGameOverDialog({
  payload,
  open,
  isDm,
  isPending = false,
  onOpenChange,
  onResetEncounter,
}: PartyGameOverDialogProps) {
  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="!flex !flex-col !overflow-hidden w-[94vw] max-w-lg max-h-[84dvh] border-2 border-crimson-soft/80 bg-gradient-to-b from-[#2b0b0e] via-obsidian to-[#0b0d12] !p-0 !gap-0 text-parchment shadow-[0_24px_90px_rgba(220,38,38,0.45)]"
      >
        <DialogHeader className="relative shrink-0 border-b border-crimson-soft/40 bg-gradient-to-r from-[#3a0e13] via-obsidian to-[#1c0c10] px-4 py-3.5 text-left">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Tutup layar Game Over"
            className="absolute top-3 right-3 rounded-md border border-crimson-soft/40 bg-abyss/80 p-1 text-ink-secondary hover:border-crimson-soft hover:text-parchment"
          >
            <X className="size-4" />
          </button>
          <div className="flex items-center gap-3 pr-8">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-crimson-soft bg-crimson-rpg/30 text-crimson-soft shadow-[0_0_24px_rgba(220,38,38,0.6)]">
              <Skull className="size-6" />
            </div>
            <div className="min-w-0">
              <Badge className="mb-0.5 bg-crimson-rpg text-parchment font-bold text-[9.5px] uppercase tracking-widest">
                Kekalahan Total · TPK
              </Badge>
              <DialogTitle className="font-display text-lg sm:text-xl font-black tracking-wide text-crimson-soft">
                PARTY GUGUR — GAME OVER
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-secondary truncate">
                {payload.encounterName} · Bertahan {payload.roundsSurvived} Ronde (Tanpa Loot/XP)
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Smooth iOS Safari Scrollable Body */}
        <div
          style={{ WebkitOverflowScrolling: "touch", transform: "translateZ(0)" }}
          onTouchMove={(e) => e.stopPropagation()}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-3 text-xs"
        >
          <p className="rounded-md border border-crimson-soft/35 bg-abyss/80 px-3 py-2 text-[11.5px] leading-relaxed text-ink-secondary">
            Seluruh petualang telah tumbang di medan pertempuran. Tidak ada XP, koin, maupun loot yang dibagikan. DM dapat mereset encounter ini untuk mencoba ulang atau melanjutkan alur cerita.
          </p>

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Statistik Pertarungan Party
            </p>
            {payload.playerStats.length === 0 ? (
              <p className="rounded border border-dashed border-border py-4 text-center text-[11px] text-ink-muted">
                Belum ada statistik serangan tercatat.
              </p>
            ) : (
              <div className="space-y-1.5">
                {payload.playerStats.map((st) => (
                  <div
                    key={st.characterId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 bg-abyss/85 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-parchment truncate">
                        {st.characterName}
                      </p>
                      {st.className && (
                        <p className="text-[10px] text-ink-muted truncate">
                          {st.className}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 font-mono text-[10.5px]">
                      <span className="inline-flex items-center gap-1 text-gold-bright">
                        <Swords className="size-3 text-crimson-soft" />
                        {st.damageDealt} DMG
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-secondary">
                        <Shield className="size-3 text-sky-400" />
                        -{st.damageTaken} HP
                      </span>
                      {st.criticalHits > 0 && (
                        <Badge className="bg-gold/20 border border-gold/50 text-gold-bright text-[9px] px-1 py-0">
                          {st.criticalHits} Crit
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 border-t border-crimson-soft/35 bg-obsidian/95 px-4 py-2.5">
          {isDm && onResetEncounter && (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() => {
                onOpenChange(false);
                onResetEncounter();
              }}
              className="bg-crimson-rpg text-parchment font-bold hover:bg-crimson-rpg/90"
            >
              <RotateCcw className="size-3.5" /> Reset &amp; Coba Ulang
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-border bg-abyss text-parchment hover:border-gold/50"
          >
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
