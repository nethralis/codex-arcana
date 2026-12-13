"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Flame, Skull, Sparkles, X, XCircle } from "lucide-react";
import {
  useDiceOverlayStore,
  type ActiveCenterDiceRoll,
} from "@/stores/dice-overlay-store";
import { useLandscapePortalStore } from "@/components/ui/portal-container-context";
import { playDiceRollSound } from "@/lib/audio/handout-sfx";
import { PolyhedralDie } from "./polyhedral-die";
import { cn } from "@/lib/utils";

const SPIN_DURATION_MS = 680;
const MULTI_ROLL_STEP_MS = 420;

function formatSignedMod(mod: number): string {
  return mod >= 0 ? `+ ${mod}` : `- ${Math.abs(mod)}`;
}

function CenterDiceOverlayCard({
  roll,
  onDismiss,
  inLandscapePortal = false,
  compactLandscape = false,
}: {
  roll: ActiveCenterDiceRoll;
  onDismiss: (rollId: string) => void;
  inLandscapePortal?: boolean;
  compactLandscape?: boolean;
}) {
  const multiRolls = roll.multiRolls && roll.multiRolls.length > 0 ? roll.multiRolls : null;
  const [phase, setPhase] = useState<"rolling" | "landed">(
    multiRolls ? "landed" : "rolling",
  );
  const [revealedCount, setRevealedCount] = useState<number>(multiRolls ? 1 : 0);
  const [previewDie, setPreviewDie] = useState<number>(() =>
    ((roll.naturalD20 + 7) % 20) + 1,
  );
  const dismissedRef = useRef(false);
  const onDismissCallbackRef = useRef(roll.onDismiss);
  useEffect(() => {
    onDismissCallbackRef.current = roll.onDismiss;
  }, [roll.onDismiss]);

  const handleClose = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    try {
      onDismissCallbackRef.current?.();
    } catch {
      // Never block UI dismiss if VFX broadcast callback fails
    }
    onDismiss(roll.id);
  }, [onDismiss, roll.id]);

  const isCrit = !multiRolls && (roll.naturalD20 === 20 || roll.outcomeTone === "crit");
  const isFumble = !multiRolls && (roll.naturalD20 === 1 || roll.outcomeTone === "fumble");
  const compact = inLandscapePortal || compactLandscape;

  useEffect(() => {
    playDiceRollSound();

    const timers: number[] = [];
    let tick: number | null = null;

    if (multiRolls) {
      // Sequential 1 -> 2 -> 3 smooth sliding cards reveal!
      for (let i = 2; i <= multiRolls.length; i += 1) {
        const t = window.setTimeout(() => {
          playDiceRollSound();
          setRevealedCount(i);
        }, (i - 1) * MULTI_ROLL_STEP_MS);
        timers.push(t);
      }
    } else {
      tick = window.setInterval(() => {
        setPreviewDie((prev) => ((prev + 5) % 20) + 1);
      }, 85);

      const landTimer = window.setTimeout(() => {
        if (tick !== null) window.clearInterval(tick);
        setPhase("landed");
      }, SPIN_DURATION_MS);
      timers.push(landTimer);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      if (tick !== null) window.clearInterval(tick);
      for (const t of timers) window.clearTimeout(t);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [handleClose, multiRolls]);

  const landed = phase === "landed";
  const allMultiRevealed = !multiRolls || revealedCount >= multiRolls.length;
  const effectiveTone =
    roll.outcomeTone ??
    (isCrit ? "crit" : isFumble ? "fumble" : "neutral");

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={roll.title}
      data-isolated-notification="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={handleClose}
      onPointerDown={(e) => {
        // Ensure pointer events aren't hijacked by underlying Radix Dialog DismissableLayer
        e.stopPropagation();
      }}
      className={cn(
        inLandscapePortal ? "absolute inset-0 p-2" : "fixed inset-0 p-3 sm:p-4",
        "pointer-events-auto touch-manipulation z-[95] flex items-center justify-center bg-abyss/75 backdrop-blur-xs cursor-pointer select-none print:hidden",
      )}
    >
      <motion.div
        initial={{ scale: 0.86, opacity: 0, y: 12 }}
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
                  scale: [1, 1.04, 1],
                  opacity: 1,
                  y: 0,
                }
              : { scale: 1, opacity: 1, y: 0 }
        }
        exit={{ scale: 0.9, opacity: 0, y: 8 }}
        transition={{ duration: landed && (isCrit || isFumble) ? 0.38 : 0.2 }}
        className={cn(
          "relative w-full overflow-y-auto overscroll-contain touch-pan-y rounded-xl border-2 bg-gradient-to-b from-[#1a1814] via-[#13151b] to-[#0d0f14] shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          multiRolls
            ? compact
              ? "max-w-[360px] max-h-[92%] p-3 text-center"
              : "max-w-md max-h-[90dvh] p-5 text-center"
            : compact
              ? "max-w-[268px] max-h-[92%] p-2.5 text-left"
              : "max-w-sm max-h-[90dvh] p-6 text-center",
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
            "pointer-events-none absolute -top-20 left-1/2 size-48 -translate-x-1/2 rounded-full blur-3xl transition-opacity duration-300",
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
            handleClose();
          }}
          aria-label="Tutup animasi dadu"
          className={cn(
            "absolute z-30 pointer-events-auto cursor-pointer touch-manipulation flex items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-parchment active:scale-95 transition-colors",
            compact
              ? "top-1 right-1 size-8 min-h-[32px] min-w-[32px]"
              : "top-2 right-2 size-9 min-h-[36px] min-w-[36px]",
          )}
        >
          <X className={compact ? "size-4" : "size-4.5"} />
        </button>

        {/* Multi-Roll Sequential Sliding Cards (1 -> 2 -> 3 + TOTAL DAMAGE) OR Standard d20 Card */}
        {multiRolls ? (
          <div className={cn("relative", compact ? "space-y-2" : "space-y-3.5")}>
            <div className="space-y-0.5 pr-4">
              <p
                className={cn(
                  "inline-flex items-center gap-1 font-semibold uppercase tracking-[0.14em] text-sky-300",
                  compact ? "text-[8.5px]" : "text-[10px]",
                )}
              >
                <Sparkles className="size-3 shrink-0" /> Multi-Roll · Auto-Hit
              </p>
              <h3
                className={cn(
                  "font-display font-bold text-parchment leading-tight truncate",
                  compact ? "text-xs" : "text-lg",
                )}
              >
                {roll.title}
              </h3>
              {roll.subtitle && (
                <p
                  className={cn(
                    "text-ink-secondary truncate",
                    compact ? "text-[9.5px]" : "text-[11px]",
                  )}
                >
                  {roll.subtitle}
                </p>
              )}
            </div>

            {/* Smoothly Sliding Cards: 1 centered -> 2 left-right -> 3+ side-by-side! */}
            <motion.div
              layout
              className="flex flex-wrap items-center justify-center gap-2 py-1"
            >
              {multiRolls.slice(0, revealedCount).map((card, idx) => (
                <motion.div
                  key={`${roll.id}-card-${idx}`}
                  layout
                  initial={{ opacity: 0, scale: 0.72, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 360,
                    damping: 26,
                  }}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-lg border border-sky-400/65 bg-gradient-to-b from-sky-950/75 via-obsidian to-abyss shadow-[0_0_20px_rgba(56,189,248,0.3)]",
                    compact ? "w-[86px] px-2 py-1.5" : "w-[104px] px-2.5 py-2.5",
                  )}
                >
                  <span className="text-[9px] font-bold uppercase tracking-wider text-sky-300">
                    {card.label}
                  </span>
                  <span
                    className={cn(
                      "font-display font-black text-gold-bright leading-tight",
                      compact ? "text-xl" : "text-2xl",
                    )}
                  >
                    {card.total}
                  </span>
                  <span className="font-mono text-[9.5px] text-ink-secondary">
                    d{card.dieSides}({card.rolled})+{card.bonus}
                  </span>
                </motion.div>
              ))}
            </motion.div>

            {/* Glowing TOTAL DAMAGE Badge once all cards land */}
            {allMultiRevealed && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="space-y-1"
              >
                <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-bright/80 bg-gradient-to-r from-gold/25 via-sky-500/25 to-gold/25 px-3.5 py-1 shadow-[0_0_24px_rgba(212,175,55,0.45)]">
                  <Sparkles className="size-3.5 text-gold-bright" />
                  <span
                    className={cn(
                      "font-display font-extrabold uppercase tracking-wider text-gold-bright",
                      compact ? "text-xs" : "text-sm",
                    )}
                  >
                    TOTAL DAMAGE: {roll.total} HP
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClose();
                  }}
                  className={cn(
                    "relative z-20 pointer-events-auto cursor-pointer touch-manipulation inline-flex items-center justify-center rounded-md px-3 py-1 text-ink-muted hover:bg-surface/60 hover:text-parchment transition-colors",
                    compact ? "text-[9.5px]" : "text-[11px]",
                  )}
                >
                  Tap di mana saja atau klik × untuk tutup
                </button>
              </motion.div>
            )}
          </div>
        ) : (
        /* Horizontal Compact Layout in Mobile Landscape (~268px, ZERO scroll), Vertical in Desktop/Portrait */
        <div
          className={cn(
            "relative",
            compact ? "flex items-center gap-2.5 pr-4" : "block",
          )}
        >
          {/* Animated Polyhedral d20 */}
          <div
            className={cn(
              "relative flex items-center justify-center shrink-0",
              compact ? "my-0" : "my-5",
            )}
          >
            <div
              className={cn(
                "relative flex items-center justify-center rounded-full transition-all duration-300",
                compact ? "p-1" : "p-3",
                landed && isCrit && "bg-gold/15 ring-2 ring-gold-bright/70",
                landed && isFumble && "bg-crimson-rpg/15 ring-2 ring-crimson-soft/70",
              )}
            >
              <PolyhedralDie
                sides={20}
                size={compact ? "sm" : "lg"}
                value={landed ? roll.naturalD20 : previewDie}
                isRolling={!landed}
                isCrit={landed && isCrit}
                isFail={landed && isFumble}
                className={compact ? "size-[52px]" : "size-28"}
              />
            </div>
          </div>

          <div className={cn("min-w-0 flex-1", compact ? "space-y-1" : "space-y-2")}>
            {/* Title & Subtitle */}
            <div className="relative space-y-0.5">
              <p
                className={cn(
                  "font-semibold uppercase tracking-[0.14em] text-gold truncate",
                  compact ? "text-[8.5px]" : "text-[10px]",
                )}
              >
                {landed ? "Hasil Dadu" : "Mengocok d20..."}
              </p>
              <h3
                className={cn(
                  "font-display font-bold text-parchment leading-tight truncate",
                  compact ? "text-xs" : "text-lg",
                )}
              >
                {roll.title}
              </h3>
              {roll.subtitle && (
                <p
                  className={cn(
                    "text-ink-secondary truncate",
                    compact ? "text-[9.5px]" : "text-[11px]",
                  )}
                >
                  {roll.subtitle}
                </p>
              )}
            </div>

            {/* Landed Breakdown & Outcome */}
            {landed ? (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={cn("relative", compact ? "space-y-1" : "space-y-3")}
              >
                {/* Nat 20 / Nat 1 Banner */}
                {isCrit && (
                  <div
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border border-gold-bright/70 bg-gold/20 font-bold uppercase tracking-wider text-gold-bright",
                      compact ? "px-1.5 py-0 text-[9px]" : "px-2.5 py-0.5 text-[10.5px]",
                    )}
                  >
                    <Sparkles className="size-2.5" /> Nat 20 · Kritikal!
                  </div>
                )}
                {isFumble && (
                  <div
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border border-crimson-soft/70 bg-crimson-rpg/25 font-bold uppercase tracking-wider text-red-200",
                      compact ? "px-1.5 py-0 text-[9px]" : "px-2.5 py-0.5 text-[10.5px]",
                    )}
                  >
                    <Skull className="size-2.5" /> Nat 1 · Fumble!
                  </div>
                )}

                {/* Formula: d20(x) + mod = TOTAL */}
                <div
                  className={cn(
                    "rounded-lg border border-border/80 bg-abyss/80",
                    compact ? "px-2 py-1" : "px-3.5 py-2.5",
                  )}
                >
                  <div
                    className={cn(
                      "flex flex-wrap items-center gap-1 font-mono",
                      compact ? "justify-start text-[10.5px]" : "justify-center text-sm",
                    )}
                  >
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
                    <span
                      className={cn(
                        "font-display font-bold text-gold-bright",
                        compact ? "text-base leading-none" : "text-2xl",
                      )}
                    >
                      {roll.total}
                    </span>
                  </div>

                  {roll.d20Rolls && roll.d20Rolls.length > 1 && (
                    <p
                      className={cn(
                        "mt-0.5 text-ink-muted font-mono",
                        compact ? "text-[9px]" : "text-[10.5px]",
                      )}
                    >
                      {roll.mode === "advantage"
                        ? "Adv"
                        : roll.mode === "disadvantage"
                          ? "Dis"
                          : "2d20"}{" "}
                      · [{roll.d20Rolls.join(", ")}]
                    </p>
                  )}
                </div>

                {/* Outcome Badge (clickable to close cleanly on Desktop & Mobile!) */}
                {roll.outcomeLabel && (
                  <div
                    className={cn(
                      "flex",
                      compact ? "justify-start" : "justify-center",
                    )}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClose();
                      }}
                      className={cn(
                        "relative z-20 pointer-events-auto cursor-pointer touch-manipulation inline-flex items-center gap-1 rounded-md border font-display font-bold uppercase tracking-wider active:scale-95 transition-transform",
                        compact ? "px-2.5 py-1 text-[10px]" : "px-4 py-1.5 text-sm",
                        effectiveTone === "crit"
                          ? "border-gold-bright bg-gold text-abyss shadow-md hover:bg-gold-bright"
                          : effectiveTone === "success"
                            ? "border-emerald-400/70 bg-emerald-rpg/30 text-emerald-100 hover:bg-emerald-rpg/45"
                            : effectiveTone === "fumble" || effectiveTone === "fail"
                              ? "border-crimson-soft/70 bg-crimson-rpg/30 text-red-100 hover:bg-crimson-rpg/45"
                              : "border-gold/50 bg-gold/15 text-gold-bright hover:bg-gold/25",
                      )}
                    >
                      {effectiveTone === "crit" ? (
                        <Flame className={compact ? "size-3" : "size-3.5"} />
                      ) : effectiveTone === "success" ? (
                        <CheckCircle2 className={compact ? "size-3" : "size-3.5"} />
                      ) : effectiveTone === "fumble" || effectiveTone === "fail" ? (
                        <XCircle className={compact ? "size-3" : "size-3.5"} />
                      ) : null}
                      {roll.outcomeLabel}
                    </button>
                  </div>
                )}

                {roll.extraLine && (
                  <p
                    className={cn(
                      "font-mono text-ink-secondary truncate",
                      compact ? "text-[9.5px]" : "text-[11px]",
                    )}
                  >
                    {roll.extraLine}
                  </p>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClose();
                  }}
                  className={cn(
                    "relative z-20 pointer-events-auto cursor-pointer touch-manipulation inline-flex items-center justify-center rounded-md px-3 py-1 text-ink-muted hover:bg-surface/60 hover:text-parchment transition-colors",
                    compact ? "text-[9.5px]" : "text-[11px]",
                  )}
                >
                  Tap di mana saja atau klik × untuk tutup
                </button>
              </motion.div>
            ) : (
              <div
                className={cn(
                  "relative flex flex-col justify-center gap-0.5",
                  compact ? "h-10 items-start" : "h-24 items-center",
                )}
              >
                <p className={cn("font-mono text-gold-bright animate-pulse", compact ? "text-[10.5px]" : "text-xs")}>
                  Menghitung hasil…
                </p>
                <p className={cn("text-ink-muted", compact ? "text-[9px]" : "text-[10.5px]")}>
                  Tap untuk tutup cepat
                </p>
              </div>
            )}
          </div>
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
  const isFullscreen = useLandscapePortalStore((s) => s.isFullscreen);

  const [isShortLandscape, setIsShortLandscape] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(orientation: landscape) and (max-height: 540px)");
    const sync = () => setIsShortLandscape(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  const content = (
    <AnimatePresence>
      {activeRoll && (
        <CenterDiceOverlayCard
          key={activeRoll.id}
          roll={activeRoll}
          onDismiss={dismissRoll}
          inLandscapePortal={Boolean(landscapeContainer)}
          compactLandscape={isFullscreen || isShortLandscape}
        />
      )}
    </AnimatePresence>
  );

  if (landscapeContainer) {
    return createPortal(content, landscapeContainer);
  }
  return content;
}
