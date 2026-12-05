"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Flame, Skull, Sparkles, X, XCircle } from "lucide-react";
import {
  useDiceOverlayStore,
  type ActiveCenterDiceRoll,
} from "@/stores/dice-overlay-store";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { PolyhedralDie } from "./polyhedral-die";
import { cn } from "@/lib/utils";

const SPIN_DURATION_MS = 780;
const AUTO_DISMISS_AFTER_LAND_MS = 3800;

function formatSignedMod(mod: number): string {
  return mod >= 0 ? `+ ${mod}` : `- ${Math.abs(mod)}`;
}

function CenterDiceOverlayCard({
  roll,
  onDismiss,
  inLandscapePortal = false,
}: {
  roll: ActiveCenterDiceRoll;
  onDismiss: () => void;
  inLandscapePortal?: boolean;
}) {
  const [phase, setPhase] = useState<"rolling" | "landed">("rolling");
  const [previewDie, setPreviewDie] = useState<number>(() =>
    ((roll.naturalD20 + 7) % 20) + 1,
  );

  const isCrit = roll.naturalD20 === 20 || roll.outcomeTone === "crit";
  const isFumble = roll.naturalD20 === 1 || roll.outcomeTone === "fumble";

  useEffect(() => {
    const tick = window.setInterval(() => {
      setPreviewDie((prev) => ((prev + 5) % 20) + 1);
    }, 85);

    const landTimer = window.setTimeout(() => {
      window.clearInterval(tick);
      setPhase("landed");
    }, SPIN_DURATION_MS);

    const dismissTimer = window.setTimeout(() => {
      onDismiss();
    }, SPIN_DURATION_MS + AUTO_DISMISS_AFTER_LAND_MS);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " ") {
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearInterval(tick);
      window.clearTimeout(landTimer);
      window.clearTimeout(dismissTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onDismiss]);

  const landed = phase === "landed";
  const effectiveTone =
    roll.outcomeTone ??
    (isCrit ? "crit" : isFumble ? "fumble" : "neutral");

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={roll.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onDismiss}
      className={cn(
        inLandscapePortal ? "absolute inset-0 p-2" : "fixed inset-0 p-4",
        "z-[85] flex items-center justify-center bg-abyss/75 backdrop-blur-xs cursor-pointer select-none print:hidden",
      )}
    >
      <motion.div
        initial={{ scale: 0.86, opacity: 0, y: 14 }}
        animate={
          landed && isFumble
            ? {
                scale: 1,
                opacity: 1,
                y: 0,
                x: [0, -10, 10, -7, 7, -3, 3, 0],
              }
            : landed && isCrit
              ? {
                  scale: [1, 1.05, 1],
                  opacity: 1,
                  y: 0,
                }
              : { scale: 1, opacity: 1, y: 0 }
        }
        exit={{ scale: 0.9, opacity: 0, y: 10 }}
        transition={{ duration: landed && (isCrit || isFumble) ? 0.45 : 0.24 }}
        className={cn(
          "relative w-full max-w-sm overflow-hidden rounded-xl border-2 bg-gradient-to-b from-[#1a1814] via-[#13151b] to-[#0d0f14] text-center shadow-2xl",
          inLandscapePortal ? "p-3.5 max-w-xs" : "p-6",
          landed && isCrit
            ? "border-gold-bright shadow-[0_0_70px_-10px_rgba(245,197,66,0.75)]"
            : landed && isFumble
              ? "border-crimson-soft shadow-[0_0_65px_-10px_rgba(220,38,38,0.65)]"
              : landed && effectiveTone === "success"
                ? "border-emerald-400/80 shadow-[0_0_55px_-12px_rgba(16,185,129,0.55)]"
                : landed && effectiveTone === "fail"
                  ? "border-crimson-rpg/80 shadow-[0_0_55px_-12px_rgba(220,38,38,0.45)]"
                  : "border-gold/60 shadow-[0_0_50px_-15px_rgba(198,167,107,0.55)]",
        )}
      >
        {/* Subtle radial glow backdrop */}
        <div
          className={cn(
            "pointer-events-none absolute -top-20 left-1/2 size-56 -translate-x-1/2 rounded-full blur-3xl transition-opacity duration-300",
            landed && isCrit
              ? "bg-gold-bright/35 opacity-100"
              : landed && isFumble
                ? "bg-crimson-rpg/35 opacity-100"
                : landed && effectiveTone === "success"
                  ? "bg-emerald-500/25 opacity-100"
                  : "bg-gold/15 opacity-70",
          )}
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismiss();
          }}
          aria-label="Tutup animasi dadu"
          className="absolute top-3 right-3 rounded-full p-1 text-ink-muted hover:bg-surface hover:text-parchment"
        >
          <X className="size-4" />
        </button>

        {/* Title & Subtitle */}
        <div className="relative space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
            {landed ? "Hasil Lemparan Dadu" : "Mengocok Dadu d20..."}
          </p>
          <h3 className="font-display text-lg font-bold text-parchment leading-snug">
            {roll.title}
          </h3>
          {roll.subtitle && (
            <p className="text-xs text-ink-secondary">{roll.subtitle}</p>
          )}
        </div>

        {/* Center Animated Polyhedral d20 */}
        <div className="relative my-5 flex items-center justify-center">
          <div
            className={cn(
              "relative flex items-center justify-center rounded-full p-3 transition-all duration-300",
              landed && isCrit && "bg-gold/15 ring-2 ring-gold-bright/70",
              landed && isFumble && "bg-crimson-rpg/15 ring-2 ring-crimson-soft/70",
            )}
          >
            <PolyhedralDie
              sides={20}
              size="lg"
              value={landed ? roll.naturalD20 : previewDie}
              isRolling={!landed}
              isCrit={landed && isCrit}
              isFail={landed && isFumble}
              className="size-28"
            />
          </div>
        </div>

        {/* Landed Breakdown & Outcome */}
        {landed ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="relative space-y-3"
          >
            {/* Nat 20 / Nat 1 Banner */}
            {isCrit && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-bright/70 bg-gold/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-bright">
                <Sparkles className="size-3.5" /> Natural 20 · Kritikal!
              </div>
            )}
            {isFumble && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-crimson-soft/70 bg-crimson-rpg/25 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-200">
                <Skull className="size-3.5" /> Natural 1 · Fumble!
              </div>
            )}

            {/* Formula: d20 + mod = TOTAL */}
            <div className="rounded-lg border border-border/80 bg-abyss/80 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-sm">
                <span className="text-ink-secondary">
                  d20(
                  <span
                    className={cn(
                      "font-bold",
                      isCrit
                        ? "text-gold-bright"
                        : isFumble
                          ? "text-crimson-soft"
                          : "text-parchment",
                    )}
                  >
                    {roll.naturalD20}
                  </span>
                  )
                </span>
                <span className="text-gold">{formatSignedMod(roll.modifier)}</span>
                <span className="text-ink-muted">=</span>
                <span className="font-display text-2xl font-bold text-gold-bright">
                  {roll.total}
                </span>
              </div>

              {roll.d20Rolls && roll.d20Rolls.length > 1 && (
                <p className="mt-1 text-[11px] text-ink-muted font-mono">
                  {roll.mode === "advantage"
                    ? "Advantage"
                    : roll.mode === "disadvantage"
                      ? "Disadvantage"
                      : "2d20"}{" "}
                  · [{roll.d20Rolls.join(", ")}]
                </p>
              )}
            </div>

            {/* Outcome Badge */}
            {roll.outcomeLabel && (
              <div className="flex justify-center">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 font-display text-sm font-bold uppercase tracking-wider",
                    effectiveTone === "crit"
                      ? "border-gold-bright bg-gold text-abyss shadow-md"
                      : effectiveTone === "success"
                        ? "border-emerald-400/70 bg-emerald-rpg/30 text-emerald-100"
                        : effectiveTone === "fumble" || effectiveTone === "fail"
                          ? "border-crimson-soft/70 bg-crimson-rpg/30 text-red-100"
                          : "border-gold/50 bg-gold/15 text-gold-bright",
                  )}
                >
                  {effectiveTone === "crit" ? (
                    <Flame className="size-4" />
                  ) : effectiveTone === "success" ? (
                    <CheckCircle2 className="size-4" />
                  ) : effectiveTone === "fumble" || effectiveTone === "fail" ? (
                    <XCircle className="size-4" />
                  ) : null}
                  {roll.outcomeLabel}
                </span>
              </div>
            )}

            {roll.extraLine && (
              <p className="font-mono text-xs text-ink-secondary">
                {roll.extraLine}
              </p>
            )}

            <p className="pt-1 text-[11px] text-ink-muted">
              Ketuk di mana saja untuk lanjut
            </p>
          </motion.div>
        ) : (
          <div className="relative h-24 flex flex-col items-center justify-center gap-1">
            <p className="font-mono text-xs text-gold-bright animate-pulse">
              Menghitung hasil di server...
            </p>
            <p className="text-[11px] text-ink-muted">
              Ketuk untuk lewati animasi
            </p>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function CenterDiceOverlay() {
  const activeRoll = useDiceOverlayStore((s) => s.activeRoll);
  const dismissRoll = useDiceOverlayStore((s) => s.dismissRoll);
  const landscapeContainer = useLandscapePortalStore((s) => s.container);

  const content = (
    <AnimatePresence>
      {activeRoll && (
        <CenterDiceOverlayCard
          key={activeRoll.id}
          roll={activeRoll}
          onDismiss={dismissRoll}
          inLandscapePortal={Boolean(landscapeContainer)}
        />
      )}
    </AnimatePresence>
  );

  if (landscapeContainer) {
    return createPortal(content, landscapeContainer);
  }
  return content;
}
