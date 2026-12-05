"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  Dices,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Swords,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ABILITIES,
  ABILITY_NAMES,
  getRuleset,
  isRulesetId,
  type RulesetId,
} from "@/game/rulesets";
import type { RollMode } from "@/game/dice";
import type { SkillCheckType } from "@/game/skills/check-engine";
import { formatCheckWithModifier } from "@/game/skills/check-engine";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import {
  cancelSkillCheckRequestAction,
  createSkillCheckRequestAction,
} from "@/app/(app)/skill-checks/actions";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface DmSkillCheckTarget {
  userId: string;
  displayName: string;
  characterId?: string | null;
  characterName?: string | null;
}

interface DmSkillCheckDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  rulesetId?: string;
  targetMode: "single" | "all";
  targetMember?: DmSkillCheckTarget | null;
}

export function DmSkillCheckDialog({
  open,
  onOpenChange,
  campaignId,
  rulesetId = "dnd5e-2024",
  targetMode,
  targetMember,
}: DmSkillCheckDialogProps) {
  const [isPending, startTransition] = useTransition();

  const rsId: RulesetId = isRulesetId(rulesetId) ? rulesetId : "dnd5e-2024";
  const ruleset = getRuleset(rsId);

  const [checkType, setCheckType] = useState<SkillCheckType>("skill");
  const [skillKey, setSkillKey] = useState<string>("perception");
  const [dcText, setDcText] = useState<string>("13");
  const [hideDc, setHideDc] = useState<boolean>(true);
  const [rollMode, setRollMode] = useState<RollMode>("normal");

  const isInitiativeSelected =
    checkType === "ability" && skillKey === "initiative";

  function handleCheckTypeChange(
    nextMode: SkillCheckType | "initiative",
  ) {
    if (nextMode === "initiative") {
      setCheckType("ability");
      setSkillKey("initiative");
      setDcText("");
      setHideDc(false);
      return;
    }
    setCheckType(nextMode);
    if (nextMode === "skill") {
      if (!ruleset.skills.some((s) => s.key === skillKey)) {
        setSkillKey("perception");
      }
      if (dcText === "") setDcText("13");
    } else {
      if (
        !(ABILITIES as readonly string[]).includes(skillKey) &&
        !(nextMode === "ability" && skillKey === "initiative")
      ) {
        setSkillKey("dex");
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedDc =
      dcText.trim() === "" ? null : Math.min(40, Math.max(1, Number(dcText)));
    if (dcText.trim() !== "" && Number.isNaN(parsedDc)) {
      toast.error("DC harus berupa angka antara 1 sampai 40.");
      return;
    }

    startTransition(async () => {
      const res = await createSkillCheckRequestAction({
        campaignId,
        targetMode,
        targetUserId: targetMode === "single" ? targetMember?.userId : undefined,
        characterId:
          targetMode === "single" ? (targetMember?.characterId ?? null) : null,
        checkType,
        skillKey,
        dc: parsedDc,
        hideDc,
        rollMode,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal mengirim izin cek skill.");
        return;
      }

      const checkName = isInitiativeSelected ? "Initiative (DEX)" : "cek skill";
      toast.success(
        targetMode === "all"
          ? `Permintaan ${checkName} dikirim ke ${res.data.count} pemain secara live!`
          : `Permintaan ${checkName} dikirim ke ${targetMember?.characterName ?? targetMember?.displayName ?? "pemain"}!`,
      );
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-gold/40 bg-obsidian text-parchment sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
            <ShieldCheck className="size-5" />
            {targetMode === "all"
              ? "Beri Izin Cek Skill — Semua Party"
              : "Beri Izin Cek Skill"}
          </DialogTitle>
          <DialogDescription className="text-xs text-ink-secondary">
            {targetMode === "all" ? (
              "Kirim permintaan lempar dadu real-time ke seluruh pemain di campaign ini."
            ) : (
              <>
                Target:{" "}
                <span className="font-semibold text-parchment">
                  {targetMember?.characterName
                    ? `${targetMember.characterName} (${targetMember.displayName})`
                    : targetMember?.displayName ?? "Pemain"}
                </span>{" "}
                — banner lempar dadu akan muncul langsung di HP pemain.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Check Type Switcher */}
          <div className="space-y-1.5">
            <Label className="text-xs">Jenis Pengecekan</Label>
            <div className="grid grid-cols-4 gap-1 rounded border border-border bg-abyss p-1 text-xs">
              {(
                [
                  ["skill", "Skill"],
                  ["saving_throw", "Save"],
                  ["ability", "Atribut"],
                  ["initiative", "Initiative"],
                ] as const
              ).map(([typeVal, lbl]) => {
                const isSelected =
                  typeVal === "initiative"
                    ? isInitiativeSelected
                    : !isInitiativeSelected && checkType === typeVal;
                return (
                  <button
                    key={typeVal}
                    type="button"
                    onClick={() => handleCheckTypeChange(typeVal)}
                    className={cn(
                      "rounded py-1.5 font-medium transition-colors",
                      isSelected
                        ? typeVal === "initiative"
                          ? "bg-crimson-rpg text-parchment font-semibold"
                          : "bg-gold text-abyss font-semibold"
                        : "text-ink-secondary hover:text-parchment",
                    )}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skill or Ability Dropdown (or Initiative summary card) */}
          {isInitiativeSelected ? (
            <div className="rounded-md border border-crimson-rpg/45 bg-crimson-rpg/10 px-3 py-2.5 text-xs space-y-1">
              <p className="font-semibold text-gold-bright inline-flex items-center gap-1.5">
                <Swords className="size-3.5 text-crimson-soft" /> Initiative (DEX)
              </p>
              <p className="text-[11px] text-ink-secondary leading-snug">
                Pemain akan melempar <strong className="text-parchment">1d20 + DEX modifier</strong> secara live untuk menentukan urutan giliran sebelum pertarungan dimulai.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-xs">
                {checkType === "skill"
                  ? "Pilih Skill"
                  : checkType === "saving_throw"
                    ? "Pilih Saving Throw"
                    : "Pilih Atribut"}
              </Label>
              <FantasySelect
                value={skillKey}
                onValueChange={setSkillKey}
                options={
                  checkType === "skill"
                    ? ruleset.skills.map((sk) => ({
                        value: sk.key,
                        label: `${sk.name} (${sk.ability.toUpperCase()})`,
                      }))
                    : checkType === "ability"
                      ? [
                          {
                            value: "initiative",
                            label: "Initiative (DEX)",
                          },
                          ...ABILITIES.map((ab) => ({
                            value: ab,
                            label: `${ABILITY_NAMES[ab]} (${ab.toUpperCase()})`,
                          })),
                        ]
                      : ABILITIES.map((ab) => ({
                          value: ab,
                          label: `${ABILITY_NAMES[ab]} (${ab.toUpperCase()})`,
                        }))
                }
              />
            </div>
          )}

          {/* Optional DC + Hide DC Toggle */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="dm-sc-dc" className="text-xs">
                DC Target (opsional)
              </Label>
              <Input
                id="dm-sc-dc"
                type="number"
                min={1}
                max={40}
                value={dcText}
                onChange={(e) => setDcText(e.target.value)}
                placeholder="Kosongkan jika bebas"
                className="bg-surface border-border font-mono"
              />
            </div>

            <div className="flex items-center justify-between rounded border border-gold/30 bg-abyss px-3 py-2">
              <div className="pr-2">
                <p className="text-xs font-medium text-parchment flex items-center gap-1">
                  <Lock className="size-3 text-gold" /> Sembunyikan DC
                </p>
                <p className="text-[10px] text-ink-muted">
                  Tersimpan terpisah · hanya DM
                </p>
              </div>
              <Switch checked={hideDc} onCheckedChange={setHideDc} />
            </div>
          </div>

          {/* DM-Controlled Roll Mode (Normal / Advantage / Disadvantage) */}
          <div className="space-y-1.5">
            <Label className="text-xs">Mode Lemparan d20 (Ditentukan DM)</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded border border-border bg-abyss p-1 text-xs">
              {(
                [
                  ["normal", "Normal"],
                  ["advantage", "Advantage"],
                  ["disadvantage", "Disadvantage"],
                ] as const
              ).map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRollMode(m)}
                  className={cn(
                    "rounded py-1.5 font-medium transition-colors",
                    rollMode === m
                      ? m === "advantage"
                        ? "bg-emerald-rpg text-parchment font-semibold"
                        : m === "disadvantage"
                          ? "bg-crimson-rpg text-parchment font-semibold"
                          : "bg-gold text-abyss font-semibold"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border bg-surface"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : targetMode === "all" ? (
                <Users className="size-4" />
              ) : (
                <Send className="size-4" />
              )}
              {targetMode === "all" ? "Kirim ke Semua Party" : "Kirim ke Pemain"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Compact DM status board displaying live Pending & Completed skill check requests
 * with 1-click Cancel on pending requests.
 */
export function DmSkillCheckQueuePanel({
  requests,
}: {
  requests: SkillCheckRequestView[];
}) {
  const [isPending, startTransition] = useTransition();
  const [cancelledIds, setCancelledIds] = useState<Set<string>>(() => new Set());

  const visibleRequests = requests.filter((r) => !cancelledIds.has(r.id));
  if (visibleRequests.length === 0) return null;

  function handleCancel(id: string) {
    setCancelledIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    startTransition(async () => {
      const res = await cancelSkillCheckRequestAction(id);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal membatalkan permintaan.");
        setCancelledIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      } else {
        toast.success("Permintaan cek skill dibatalkan.");
      }
    });
  }

  return (
    <section className="panel-stone rounded-md p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-gold-bright flex items-center gap-1.5">
          <Dices className="size-4" /> Permintaan Cek Skill Aktif &amp; Terbaru
        </h2>
        <span className="text-[11px] text-ink-muted">
          {visibleRequests.filter((r) => r.status === "pending").length} menunggu
        </span>
      </div>

      <div className="space-y-2">
        {visibleRequests.slice(0, 6).map((req) => (
          <div
            key={req.id}
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 text-xs",
              req.status === "pending"
                ? "border-gold/40 bg-gold/5"
                : "border-border bg-abyss/60",
            )}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {req.status === "pending" ? (
                <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px]">
                  <Clock className="mr-1 size-2.5" /> Menunggu
                </Badge>
              ) : req.is_success === true ? (
                <Badge className="bg-emerald-rpg text-parchment text-[10px]">
                  <CheckCircle2 className="mr-1 size-2.5" /> Berhasil
                </Badge>
              ) : req.is_success === false ? (
                <Badge className="bg-crimson-rpg text-parchment text-[10px]">
                  <XCircle className="mr-1 size-2.5" /> Gagal
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-border text-[10px] text-ink-secondary"
                >
                  Selesai
                </Badge>
              )}

              <span className="font-semibold text-parchment">
                {req.characterName ?? req.targetPlayerName}
              </span>
              <span className="text-ink-secondary">
                {formatCheckWithModifier(req.label, req.computedModifier)}
              </span>
              {req.dc !== null && (
                <span className="font-mono text-[11px] text-gold">
                  DC {req.dc}
                  {req.hide_dc ? " (Rahasia)" : ""}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {req.status === "completed" && req.roll_total !== null ? (
                <span className="font-mono font-bold text-gold-bright">
                  {req.roll_breakdown ?? req.roll_total}
                </span>
              ) : (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleCancel(req.id)}
                  className="text-ink-muted hover:text-crimson-soft"
                >
                  <X className="size-3" /> Batalkan
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
