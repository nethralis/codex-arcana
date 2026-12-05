"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Copy,
  Dices,
  ExternalLink,
  Flame,
  History,
  Loader2,
  Minus,
  Plus,
  Skull,
} from "lucide-react";
import { toast } from "sonner";
import {
  STANDARD_DICE,
  buildNotation,
  isValidDiceNotation,
  parseDice,
  type RollMode,
  type StandardDie,
  type TermResult,
} from "@/game/dice";
import { rollDiceServerAction } from "@/app/(app)/actions";
import { useI18n } from "@/lib/i18n/use-i18n";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import type { DiceRollRow, RollVisibility } from "@/types/database";
import { PolyhedralDie } from "./polyhedral-die";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DiceRollerPanelProps {
  initialRolls: DiceRollRow[];
  activeCampaignId: string | null;
  presetExpression?: string | null;
  compact?: boolean;
  arena?: boolean;
}

interface TrayDieVisual {
  key: string;
  sides: number;
  value?: number;
  kept: boolean;
}

function previewDiceFromExpression(
  expression: string,
  mode: RollMode,
): TrayDieVisual[] {
  try {
    const parsed = parseDice(expression);
    const out: TrayDieVisual[] = [];
    let advApplied = false;
    parsed.terms.forEach((term, tIdx) => {
      if (term.kind !== "dice") return;
      let count = term.count;
      if (
        !advApplied &&
        mode !== "normal" &&
        term.sides === 20 &&
        term.count === 1 &&
        !term.keep
      ) {
        count = 2;
        advApplied = true;
      }
      const capped = Math.min(count, 24);
      for (let i = 0; i < capped; i++) {
        out.push({
          key: `preview-${tIdx}-${i}`,
          sides: term.sides,
          kept: true,
        });
      }
    });
    return out;
  } catch {
    return [{ key: "preview-fallback", sides: 20, kept: true }];
  }
}

function diceVisualsFromSavedRow(row: DiceRollRow): TrayDieVisual[] {
  const rawTerms = Array.isArray(row.terms)
    ? (row.terms as unknown as TermResult[])
    : [];
  const out: TrayDieVisual[] = [];
  rawTerms.forEach((term, tIdx) => {
    if (term && term.kind === "dice" && Array.isArray(term.dice)) {
      term.dice.slice(0, 24).forEach((d, dIdx) => {
        out.push({
          key: `row-${row.id}-${tIdx}-${dIdx}`,
          sides: d.sides,
          value: d.value,
          kept: d.kept,
        });
      });
    }
  });
  return out;
}

export function DiceRollerPanel({
  initialRolls,
  activeCampaignId,
  presetExpression,
  compact = false,
  arena = false,
}: DiceRollerPanelProps) {
  const { t } = useI18n();
  const [selectedDie, setSelectedDie] = useState<StandardDie>(20);
  const [quantity, setQuantity] = useState<number>(1);
  const [modifier, setModifier] = useState<number>(0);
  const [expression, setExpression] = useState<string>(() =>
    presetExpression && isValidDiceNotation(presetExpression)
      ? presetExpression
      : "1d20",
  );
  const [label, setLabel] = useState<string>("");
  const [mode, setMode] = useState<RollMode>("normal");
  const [visibility, setVisibility] = useState<RollVisibility>(
    activeCampaignId ? "public" : "private",
  );
  const [localRolls, setLocalRolls] = useState<DiceRollRow[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [rollSeq, setRollSeq] = useState<number>(0);
  const [isRollingAnim, setIsRollingAnim] = useState<boolean>(false);
  const [animTick, setAnimTick] = useState<number>(0);
  const [showLatestOnTray, setShowLatestOnTray] = useState<boolean>(
    initialRolls.length > 0,
  );
  const [isPending, startTransition] = useTransition();
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setTimeout(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  const realtimeStatus = useCampaignRealtime({
    campaignId: activeCampaignId,
    tables: ["dice_rolls"],
  });

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const history = useMemo(() => {
    const seen = new Set<number>();
    const combined: DiceRollRow[] = [];
    for (const row of [...localRolls, ...initialRolls]) {
      if (!seen.has(row.id)) {
        seen.add(row.id);
        combined.push(row);
      }
    }
    return combined.slice(0, 25);
  }, [localRolls, initialRolls]);

  const latestRoll = history[0] ?? null;

  const previewDice = useMemo(
    () => previewDiceFromExpression(expression, mode),
    [expression, mode],
  );

  const trayDice: TrayDieVisual[] = useMemo(() => {
    if (isRollingAnim) {
      // Deterministic flicker values per tick during rolling animation
      return previewDice.map((d, idx) => ({
        ...d,
        value: ((animTick * 7 + idx * 13 + 3) % d.sides) + 1,
      }));
    }
    if (showLatestOnTray && latestRoll) {
      const saved = diceVisualsFromSavedRow(latestRoll);
      if (saved.length > 0) return saved;
    }
    return previewDice;
  }, [isRollingAnim, animTick, previewDice, showLatestOnTray, latestRoll]);

  function selectDieTile(die: StandardDie) {
    setSelectedDie(die);
    setExpression(buildNotation(quantity, die, modifier));
    setShowLatestOnTray(false);
  }

  function adjustQuantity(delta: number) {
    const next = Math.min(Math.max(quantity + delta, 1), 20);
    setQuantity(next);
    setExpression(buildNotation(next, selectedDie, modifier));
    setShowLatestOnTray(false);
  }

  function adjustModifier(delta: number) {
    const next = Math.min(Math.max(modifier + delta, -20), 30);
    setModifier(next);
    setExpression(buildNotation(quantity, selectedDie, next));
    setShowLatestOnTray(false);
  }

  function executeRoll(customExpr?: string, customLabel?: string) {
    if (cooldownSec > 0) {
      toast.info(`Tunggu ${cooldownSec}d sebelum melempar dadu lagi.`, {
        id: "dice-cooldown",
      });
      return;
    }
    const targetExpr = (customExpr ?? expression).trim();
    if (!isValidDiceNotation(targetExpr)) {
      toast.error("Notasi dadu tidak valid. Coba 1d20+5, 2d6+3, atau 2d20kh1.", {
        id: "dice-roll-result",
      });
      return;
    }
    if (customExpr) setExpression(customExpr);
    if (customLabel !== undefined) setLabel(customLabel);

    setCooldownSec(3);
    setIsRollingAnim(true);
    setShowLatestOnTray(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setAnimTick((n) => n + 1);
    }, 65);

    const minAnimDelay = new Promise((resolve) => setTimeout(resolve, 620));

    startTransition(async () => {
      const [res] = await Promise.all([
        rollDiceServerAction({
          expression: targetExpr,
          mode,
          visibility: activeCampaignId ? visibility : "private",
          label: (customLabel ?? label).trim() || undefined,
          campaignId: activeCampaignId,
        }),
        minAnimDelay,
      ]);

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setIsRollingAnim(false);

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Lemparan dadu gagal.", {
          id: "dice-roll-result",
        });
        return;
      }

      const row = res.data.row;
      setRollSeq((n) => n + 1);
      setShowLatestOnTray(true);
      setLocalRolls((prev) =>
        [row, ...prev.filter((r) => r.id !== row.id)].slice(0, 25),
      );
      if (row.is_critical_hit) {
        toast.success(`NATURAL 20! ${row.notation} = ${row.total}`, {
          id: "dice-roll-result",
        });
      } else if (row.is_critical_fail) {
        toast.error(`NATURAL 1! ${row.notation} = ${row.total}`, {
          id: "dice-roll-result",
        });
      } else {
        toast.info(
          `${row.label ? `${row.label}: ` : ""}${row.notation} = ${row.total}`,
          { id: "dice-roll-result" },
        );
      }
    });
  }

  async function copyRoll(row: DiceRollRow) {
    const summary = `${row.label ? `${row.label}: ` : ""}${row.notation} → ${row.breakdown}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedId(row.id);
      toast.success("Hasil lemparan disalin");
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Clipboard tidak tersedia");
    }
  }

  const dieSize = arena
    ? trayDice.length > 8
      ? "md"
      : "lg"
    : trayDice.length > 6
      ? "sm"
      : "md";

  return (
    <div className="space-y-4">
      {/* Visual Animated Dice Tray */}
      <div
        className={cn(
          "relative overflow-hidden rounded-md border bg-[radial-gradient(ellipse_at_center,_rgba(34,38,44,0.85)_0%,_rgba(13,15,18,0.96)_100%)] p-4 transition-colors",
          latestRoll && showLatestOnTray && !isRollingAnim && latestRoll.is_critical_hit
            ? "border-gold/70 shadow-[0_0_24px_-8px_rgba(198,167,107,0.45)]"
            : latestRoll && showLatestOnTray && !isRollingAnim && latestRoll.is_critical_fail
              ? "border-crimson-soft/70"
              : "border-gold/25",
          arena ? "min-h-48 py-7" : "min-h-28",
        )}
      >
        <div className="mb-2 flex items-center justify-between text-[11px] text-ink-muted">
          <span className="font-mono uppercase tracking-wider text-gold">
            {isRollingAnim
              ? t.dice.rolling
              : showLatestOnTray && latestRoll
                ? `${latestRoll.notation}${latestRoll.label ? ` · ${latestRoll.label}` : ""}`
                : `${expression} · ${t.dice.trayReady}`}
          </span>
          <span className="font-mono">
            {trayDice.length} dadu
          </span>
        </div>

        <div className="flex min-h-20 flex-wrap items-center justify-center gap-3 py-2">
          {trayDice.map((die, idx) => (
            <PolyhedralDie
              key={die.key}
              sides={die.sides}
              value={die.value}
              size={dieSize}
              kept={die.kept}
              isRolling={isRollingAnim}
              isCrit={
                !isRollingAnim &&
                showLatestOnTray &&
                Boolean(latestRoll?.is_critical_hit) &&
                die.sides === 20 &&
                die.kept
              }
              isFail={
                !isRollingAnim &&
                showLatestOnTray &&
                Boolean(latestRoll?.is_critical_fail) &&
                die.sides === 20 &&
                die.kept
              }
              index={idx}
            />
          ))}
        </div>

        {/* Result footer inside tray */}
        <AnimatePresence mode="wait">
          {!isRollingAnim && showLatestOnTray && latestRoll && (
            <motion.div
              key={`${latestRoll.id}-${rollSeq}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="mt-3 flex items-center justify-between gap-3 border-t border-border/70 pt-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {latestRoll.mode !== "normal" && (
                    <Badge
                      variant="outline"
                      className="h-4 border-bronze/50 px-1.5 text-[10px] uppercase text-ink-secondary"
                    >
                      {latestRoll.mode}
                    </Badge>
                  )}
                  {latestRoll.is_critical_hit && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-bright">
                      <Flame className="size-3.5" /> {t.dice.criticalHit}
                    </span>
                  )}
                  {latestRoll.is_critical_fail && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-crimson-soft">
                      <Skull className="size-3.5" /> {t.dice.naturalOne}
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-ink-secondary break-all">
                  {latestRoll.breakdown}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={cn(
                    "font-display font-bold tabular-nums",
                    arena ? "text-4xl" : "text-3xl",
                    latestRoll.is_critical_hit
                      ? "text-gold-bright"
                      : latestRoll.is_critical_fail
                        ? "text-crimson-soft"
                        : "text-parchment",
                  )}
                >
                  {latestRoll.total}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => copyRoll(latestRoll)}
                  aria-label="Copy roll result"
                  className="text-ink-muted hover:text-parchment"
                >
                  {copiedId === latestRoll.id ? (
                    <Check className="size-3.5 text-emerald-soft" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Polyhedral Die Picker Buttons with SVG icons */}
      <div className="grid grid-cols-7 gap-1.5">
        {STANDARD_DICE.map((die) => {
          const active = selectedDie === die && expression.includes(`d${die}`);
          return (
            <button
              key={die}
              type="button"
              onClick={() => selectDieTile(die)}
              onDoubleClick={() =>
                executeRoll(buildNotation(quantity, die, modifier))
              }
              title={`d${die}`}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded border py-1.5 transition-colors",
                active
                  ? "border-gold bg-gold/15 text-gold-bright shadow-xs"
                  : "border-border bg-surface text-ink-secondary hover:border-bronze/60 hover:bg-surface-elevated hover:text-parchment",
              )}
            >
              <PolyhedralDie sides={die} value={die} size="xs" />
              <span className="font-mono text-[10px] font-semibold">d{die}</span>
            </button>
          );
        })}
      </div>

      {/* Quantity + Modifier Steppers */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex items-center justify-between rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-xs text-ink-muted">{t.dice.diceCount}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustQuantity(-1)}
              aria-label="Decrease dice quantity"
              className="rounded p-1 text-ink-secondary hover:bg-surface-elevated hover:text-parchment"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-6 text-center font-mono text-sm font-medium text-parchment">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => adjustQuantity(1)}
              aria-label="Increase dice quantity"
              className="rounded p-1 text-ink-secondary hover:bg-surface-elevated hover:text-parchment"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded border border-border bg-surface px-2.5 py-1.5">
          <span className="text-xs text-ink-muted">{t.dice.modifier}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustModifier(-1)}
              aria-label="Decrease modifier"
              className="rounded p-1 text-ink-secondary hover:bg-surface-elevated hover:text-parchment"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-8 text-center font-mono text-sm font-medium text-parchment">
              {modifier >= 0 ? `+${modifier}` : modifier}
            </span>
            <button
              type="button"
              onClick={() => adjustModifier(1)}
              aria-label="Increase modifier"
              className="rounded p-1 text-ink-secondary hover:bg-surface-elevated hover:text-parchment"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Advantage / Disadvantage + Custom Styled Visibility Select */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded border border-border bg-surface p-0.5 text-xs">
          {(
            [
              ["normal", t.dice.normal],
              ["advantage", t.dice.advantage],
              ["disadvantage", t.dice.disadvantage],
            ] as const
          ).map(([m, text]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setShowLatestOnTray(false);
              }}
              className={cn(
                "rounded-xs px-2.5 py-1 font-medium transition-colors",
                mode === m
                  ? m === "advantage"
                    ? "bg-emerald-rpg text-parchment"
                    : m === "disadvantage"
                      ? "bg-crimson-rpg text-parchment"
                      : "bg-surface-elevated text-gold-bright"
                  : "text-ink-muted hover:text-parchment",
              )}
            >
              {text}
            </button>
          ))}
        </div>

        {activeCampaignId && (
          <div className="w-36">
            <FantasySelect
              size="sm"
              aria-label="Roll visibility"
              value={visibility}
              onValueChange={(v) => setVisibility(v as RollVisibility)}
              options={[
                { value: "public", label: t.dice.partyRoll },
                { value: "dm", label: t.dice.dmOnlyRoll },
                { value: "private", label: t.dice.privateRoll },
              ]}
            />
          </div>
        )}
      </div>

      {/* Notation Input + Roll CTA */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          executeRoll();
        }}
        className="space-y-2"
      >
        <div className="flex gap-2">
          <Input
            value={expression}
            onChange={(e) => {
              setExpression(e.target.value);
              setShowLatestOnTray(false);
            }}
            placeholder="cth. 1d20+5 atau 4d6dl1"
            aria-label="Notasi dadu"
            className="bg-surface border-border font-mono text-sm"
          />
          <Button
            type="submit"
            disabled={isPending || isRollingAnim || cooldownSec > 0}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
          >
            {isPending || isRollingAnim ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Dices className="size-4" />
            )}
            {isRollingAnim
              ? t.dice.rolling
              : cooldownSec > 0
                ? `Tunggu ${cooldownSec}d...`
                : t.dice.rollAction}
          </Button>
        </div>

        {!compact && (
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label opsional (cth. Uji Stealth, Bola Api)"
            aria-label="Label lemparan"
            maxLength={80}
            className="h-8 bg-surface/70 border-border text-xs"
          />
        )}
      </form>

      {/* Quick RPG Presets on Arena mode */}
      {arena && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            {t.dice.presetsTitle}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Uji d20 (1d20)", expr: "1d20" },
              { label: "Keunggulan (2d20kh1)", expr: "2d20kh1" },
              { label: "Ketidakunggulan (2d20kl1)", expr: "2d20kl1" },
              { label: "Lempar Stat (4d6dl1)", expr: "4d6dl1" },
              { label: "Ramuan Penyembuh (2d4+2)", expr: "2d4+2" },
              { label: "Serangan Diam-Diam (3d6)", expr: "3d6" },
              { label: "Bola Api (8d6)", expr: "8d6" },
              { label: "Persentil (1d100)", expr: "1d100" },
            ].map((p) => (
              <Button
                key={p.label}
                type="button"
                size="xs"
                variant="outline"
                disabled={isPending || isRollingAnim || cooldownSec > 0}
                onClick={() => executeRoll(p.expr, p.label)}
                className="border-border bg-obsidian text-xs text-parchment hover:border-gold/50 hover:text-gold-bright"
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Roll History */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5 font-medium uppercase tracking-wider">
            <History className="size-3.5" /> {t.dice.recentRolls}
            {realtimeStatus === "live" && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <span>
              {history.length} {t.dice.recorded}
            </span>
            {!arena && (
              <Link
                href="/dice"
                className="inline-flex items-center gap-1 text-gold hover:underline"
              >
                {t.dashboard.openDiceHall}
                <ExternalLink className="size-3" />
              </Link>
            )}
          </div>
        </div>

        {history.length === 0 ? (
          <p className="rounded border border-dashed border-border py-4 text-center text-xs text-ink-muted">
            {t.dice.emptyHistory}
          </p>
        ) : (
          <ul className="max-h-48 space-y-1 overflow-y-auto pr-1">
            {history.slice(0, compact ? 5 : 15).map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded border border-border/60 bg-obsidian px-2.5 py-1.5 text-xs"
              >
                <div className="min-w-0 truncate">
                  {item.label && (
                    <span className="mr-1.5 font-medium text-parchment">
                      {item.label}:
                    </span>
                  )}
                  <span className="font-mono text-ink-secondary">
                    {item.breakdown}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={cn(
                      "font-mono font-semibold tabular-nums",
                      item.is_critical_hit
                        ? "text-gold-bright"
                        : item.is_critical_fail
                          ? "text-crimson-soft"
                          : "text-parchment",
                    )}
                  >
                    {item.total}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyRoll(item)}
                    aria-label="Copy roll"
                    className="rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
                  >
                    {copiedId === item.id ? (
                      <Check className="size-3 text-emerald-soft" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
