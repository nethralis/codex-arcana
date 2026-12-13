"use client";

import { RotateCcw, Shield, Sparkles, Swords, Trophy } from "lucide-react";
import type { DuelVictoryPayload } from "@/game/combat/duel-rules";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DuelVictoryDialogProps {
  payload: DuelVictoryPayload | null;
  open: boolean;
  isDm: boolean;
  isPending?: boolean;
  onOpenChange: (open: boolean) => void;
  onResetDuel?: (encounterId: string) => void;
}

/**
 * Non-Lethal Sparring Victory Modal for PvP / Duel 1v1.
 * Triggered immediately when one duelist hits 0 HP — loser is knocked out
 * (pingsan / kalah duel), NOT permanently dead.
 */
export function DuelVictoryDialog({
  payload,
  open,
  isDm,
  isPending = false,
  onOpenChange,
  onResetDuel,
}: DuelVictoryDialogProps) {
  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-gold/70 bg-gradient-to-b from-[#251d0d] via-obsidian to-abyss text-parchment sm:max-w-md shadow-[0_24px_70px_rgba(212,175,55,0.3)]">
        <DialogHeader className="text-center sm:text-center space-y-2">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border-2 border-gold bg-gold/20 text-gold-bright shadow-[0_0_24px_rgba(212,175,55,0.45)]">
            <Trophy className="size-7" />
          </div>
          <Badge className="mx-auto w-fit inline-flex items-center gap-1 border border-gold/50 bg-gold/15 text-gold-bright text-[10.5px] font-bold tracking-wider uppercase">
            <Swords className="size-3 shrink-0" /> Duel 1v1 Selesai · Non-Lethal Sparring
          </Badge>
          <DialogTitle className="inline-flex items-center justify-center gap-2 font-display text-2xl font-bold text-gold-bright">
            <Trophy className="size-5 shrink-0 text-gold" /> Pemenang Duel: {payload.winnerName}!
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-secondary leading-relaxed">
            <strong className="text-parchment">{payload.loserName}</strong> tumbang
            pada Ronde {payload.roundNumber} dan dinyatakan{" "}
            <span className="text-amber-300 font-semibold">
              pingsan / kalah duel (Non-Lethal)
            </span>
            — tidak ada kematian permanen dalam sparring!
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-gold/30 bg-abyss/80 p-3 text-xs">
          <div className="rounded-md border border-emerald-400/40 bg-emerald-950/30 p-2.5 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <Sparkles className="size-3" /> Pemenang
            </p>
            <p className="font-display text-sm font-bold text-parchment truncate">
              {payload.winnerName}
            </p>
            <p className="font-mono text-[11px] text-emerald-200">
              Sisa HP: {payload.winnerHpCurrent}/{payload.winnerHpMax}
            </p>
          </div>
          <div className="rounded-md border border-amber-400/35 bg-amber-950/20 p-2.5 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Shield className="size-3" /> Kalah Duel
            </p>
            <p className="font-display text-sm font-bold text-parchment truncate">
              {payload.loserName}
            </p>
            <p className="text-[11px] text-amber-200/90">
              Pingsan (0 HP · Aman)
            </p>
          </div>
        </div>

        <p className="text-center text-[11px] text-ink-muted flex items-center justify-center gap-1.5">
          <Swords className="size-3.5 text-gold/80" />
          Arena: {payload.encounterName} · Total {payload.roundNumber} Ronde
        </p>

        <DialogFooter className="flex-row justify-end gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="border-border bg-abyss text-parchment"
          >
            Tutup
          </Button>
          {isDm && onResetDuel && (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() => {
                onOpenChange(false);
                onResetDuel(payload.encounterId);
              }}
              className="bg-gold text-abyss font-bold hover:bg-gold-bright"
            >
              <RotateCcw className="size-3.5" /> Rematch / Reset Arena
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
