"use client";

import { useState } from "react";
import {
  CheckSquare,
  Coffee,
  Eye,
  Heart,
  Loader2,
  Lock,
  Moon,
  Square,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

export interface RestTargetCharacter {
  id: string;
  name: string;
  ownerName: string;
  className: string;
  hpCurrent: number;
  hpMax: number;
}

interface TargetedRestPopoverProps {
  restType: "short" | "long";
  characters: RestTargetCharacter[];
  isPending: boolean;
  onConfirm: (characterIds: string[] | null) => void;
}

/**
 * Popover target selector for Short Rest / Long Rest:
 * Defaults to "Semua Party" (1-2 clicks fast), or lets DM check 1+ specific characters.
 */
export function TargetedRestPopover({
  restType,
  characters,
  isPending,
  onConfirm,
}: TargetedRestPopoverProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"all" | "selected">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const isLong = restType === "long";
  const Icon = isLong ? Moon : Coffee;
  const label = isLong ? "Long Rest" : "Short Rest";

  function toggleChar(id: string) {
    setMode("selected");
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleApply() {
    if (mode === "all") {
      onConfirm(null);
      setOpen(false);
      return;
    }
    if (selectedIds.length === 0) return;
    onConfirm(selectedIds);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setMode("all");
          setSelectedIds(characters.map((c) => c.id));
        }
      }}
    >
      <ActionTooltip
        title={
          isLong
            ? { id: "Long Rest (Pilih Target)", en: "Long Rest (Choose Target)" }
            : { id: "Short Rest (Pilih Target)", en: "Short Rest (Choose Target)" }
        }
        content={
          isLong
            ? {
                id: "Pulihkan HP penuh, Hit Dice & Spell Slot untuk seluruh party atau karakter tertentu.",
                en: "Restore full HP, Hit Dice & Spell Slots for the whole party or selected characters.",
              }
            : {
                id: "Pakai 1 Hit Die (+HP) & pulihkan Pact Slot untuk seluruh party atau karakter tertentu.",
                en: "Spend 1 Hit Die (+HP) & restore Pact Slots for the whole party or selected characters.",
              }
        }
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={isPending}
            className={cn(
              isLong
                ? "border-emerald-500/40 bg-abyss text-emerald-300 hover:bg-emerald-500/15"
                : "border-sky-500/35 bg-abyss text-sky-200 hover:bg-sky-500/15",
            )}
          >
            {isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Icon className="size-3" />
            )}
            <span className="hidden sm:inline">{label}</span>
          </Button>
        </PopoverTrigger>
      </ActionTooltip>

      <PopoverContent
        align="end"
        className="w-72 border-gold/40 bg-obsidian p-3 text-parchment shadow-2xl space-y-2.5"
      >
        <div className="space-y-0.5">
          <p className="font-display text-xs font-semibold text-gold-bright flex items-center gap-1.5">
            <Icon className="size-3.5 text-gold" /> Pilih Target {label}
          </p>
          <p className="text-[11px] text-ink-muted">
            {isLong
              ? "Memulihkan HP penuh, setengah Hit Dice & seluruh Spell Slot."
              : "Memakai 1 Hit Die bagi yang terluka (+HP) & memulihkan Pact Slot."}
          </p>
        </div>

        {/* Quick Mode Switch: All Party vs Pick Specific */}
        <div className="grid grid-cols-2 gap-1 rounded border border-border bg-abyss p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode("all")}
            className={cn(
              "rounded-xs py-1 font-medium transition-colors",
              mode === "all"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            Semua Party ({characters.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("selected");
              if (selectedIds.length === 0 && characters[0]) {
                setSelectedIds([characters[0].id]);
              }
            }}
            className={cn(
              "rounded-xs py-1 font-medium transition-colors",
              mode === "selected"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            Pilih Karakter
          </button>
        </div>

        {characters.length === 0 ? (
          <p className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
            Belum ada karakter yang tertaut ke campaign ini.
          </p>
        ) : (
          <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
            {characters.map((ch) => {
              const checked =
                mode === "all" ? true : selectedIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => toggleChar(ch.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors",
                    checked
                      ? "border-gold/40 bg-gold/10 text-parchment"
                      : "border-border/70 bg-abyss/70 text-ink-muted hover:text-parchment",
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {checked ? (
                      <CheckSquare className="size-3.5 shrink-0 text-gold" />
                    ) : (
                      <Square className="size-3.5 shrink-0 text-ink-muted" />
                    )}
                    <span className="truncate">
                      <strong className="font-medium">{ch.name}</strong>
                      <span className="block text-[10px] text-ink-muted truncate">
                        {ch.className} · {ch.ownerName}
                      </span>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-soft shrink-0">
                    <Heart className="size-2.5" />
                    {ch.hpCurrent}/{ch.hpMax}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <Button
          type="button"
          size="xs"
          disabled={
            isPending ||
            characters.length === 0 ||
            (mode === "selected" && selectedIds.length === 0)
          }
          onClick={handleApply}
          className="w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <Icon className="size-3" />
          )}
          {mode === "all"
            ? `Terapkan ${label} ke Semua Party`
            : `Terapkan ${label} (${selectedIds.length} karakter)`}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

export interface HandoutTargetPlayer {
  userId: string;
  displayName: string;
  characterName?: string | null;
}

interface TargetedHandoutButtonProps {
  players: HandoutTargetPlayer[];
  isPending?: boolean;
  onProject: (targetUserIds: string[] | null) => void;
  label?: string;
  iconOnly?: boolean;
  className?: string;
  align?: "start" | "center" | "end";
}

/**
 * "Tampilkan ke Pemain" trigger with instant All Players default OR private 1+ player targeting.
 */
export function TargetedHandoutButton({
  players,
  isPending = false,
  onProject,
  label = "Tampilkan ke Pemain",
  iconOnly = false,
  className,
  align = "end",
}: TargetedHandoutButtonProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"all" | "selected">("all");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  function toggleUser(uid: string) {
    setMode("selected");
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid],
    );
  }

  function handleSend() {
    if (mode === "all") {
      onProject(null);
      setOpen(false);
      return;
    }
    if (selectedUserIds.length === 0) return;
    onProject(selectedUserIds);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setMode("all");
          setSelectedUserIds(players.map((p) => p.userId));
        }
      }}
    >
      <PopoverTrigger asChild>
        {iconOnly ? (
          <button
            type="button"
            disabled={isPending}
            onClick={(e) => e.stopPropagation()}
            aria-label={label}
            title={label}
            className={cn(
              "rounded p-1 text-gold hover:bg-gold/15 hover:text-gold-bright",
              className,
            )}
          >
            {isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Eye className="size-3" />
            )}
          </button>
        ) : (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={isPending}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "border-gold/55 bg-obsidian/90 text-gold-bright hover:bg-gold hover:text-abyss font-semibold",
              className,
            )}
          >
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Eye className="size-3.5" />
            )}
            <span>{label}</span>
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        align={align}
        onClick={(e) => e.stopPropagation()}
        className="w-72 border-gold/45 bg-obsidian p-3 text-parchment shadow-2xl space-y-2.5 z-50"
      >
        <div className="space-y-0.5">
          <p className="font-display text-xs font-semibold text-gold-bright flex items-center gap-1.5">
            <Eye className="size-3.5 text-gold" /> Target Tampilan Handout
          </p>
          <p className="text-[11px] text-ink-muted">
            Kirim ke seluruh party, atau pilih pemain tertentu untuk visi pribadi / temuan rahasia.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded border border-border bg-abyss p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode("all")}
            className={cn(
              "rounded-xs py-1 font-medium transition-colors inline-flex items-center justify-center gap-1",
              mode === "all"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            <Users className="size-3" /> Semua ({players.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("selected");
              if (selectedUserIds.length === 0 && players[0]) {
                setSelectedUserIds([players[0].userId]);
              }
            }}
            className={cn(
              "rounded-xs py-1 font-medium transition-colors inline-flex items-center justify-center gap-1",
              mode === "selected"
                ? "bg-gold text-abyss font-semibold"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            <Lock className="size-3" /> Privat
          </button>
        </div>

        {players.length > 0 ? (
          <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
            {players.map((pl) => {
              const checked =
                mode === "all" ? true : selectedUserIds.includes(pl.userId);
              return (
                <button
                  key={pl.userId}
                  type="button"
                  onClick={() => toggleUser(pl.userId)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded border px-2 py-1.5 text-left text-xs transition-colors",
                    checked
                      ? "border-gold/40 bg-gold/10 text-parchment"
                      : "border-border/70 bg-abyss/70 text-ink-muted hover:text-parchment",
                  )}
                >
                  {checked ? (
                    <CheckSquare className="size-3.5 shrink-0 text-gold" />
                  ) : (
                    <Square className="size-3.5 shrink-0 text-ink-muted" />
                  )}
                  <span className="truncate">
                    <strong className="font-medium">
                      {pl.characterName || pl.displayName}
                    </strong>
                    {pl.characterName && (
                      <span className="ml-1 text-[10px] text-ink-muted">
                        ({pl.displayName})
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-[11px] text-ink-muted">
            Belum ada pemain bergabung; handout tetap bisa ditayangkan untuk semua anggota.
          </p>
        )}

        <Button
          type="button"
          size="xs"
          disabled={
            isPending || (mode === "selected" && selectedUserIds.length === 0)
          }
          onClick={handleSend}
          className="w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <Loader2 className="size-3 animate-spin" />
          ) : (
            <Eye className="size-3" />
          )}
          {mode === "all"
            ? "Tampilkan ke Semua Pemain"
            : `Tampilkan Privat (${selectedUserIds.length} Pemain)`}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
