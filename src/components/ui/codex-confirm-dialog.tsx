"use client";

import { useEffect } from "react";
import { AlertTriangle, ShieldAlert, Sparkles } from "lucide-react";
import { useConfirmDialogStore } from "@/stores/confirm-dialog-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Global Codex Arcana Confirmation & Alert Modal:
 * Replaces every native `window.confirm()` / `window.alert()` across the entire app
 * with a themed obsidian + gold dialog that scales gracefully from roomy desktop (DM)
 * to compact mobile landscape (Player), including inside Battle Map Fullscreen!
 */
export function CodexConfirmDialog() {
  const active = useConfirmDialogStore((s) => s.active);
  const respond = useConfirmDialogStore((s) => s.respond);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        respond(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, respond]);

  const variant = active?.variant ?? "danger";
  const Icon =
    variant === "danger"
      ? ShieldAlert
      : variant === "warning"
        ? AlertTriangle
        : Sparkles;

  return (
    <Dialog
      open={Boolean(active)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) respond(false);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          "border-2 bg-obsidian text-parchment shadow-[0_24px_80px_rgba(0,0,0,0.92)]",
          "w-[92vw] max-w-md sm:max-w-md p-4 sm:p-5 gap-3",
          variant === "danger"
            ? "border-crimson-soft/75"
            : variant === "warning"
              ? "border-amber-400/75"
              : "border-gold/70",
        )}
      >
        {active && (
          <>
            <DialogHeader className="text-left space-y-1.5">
              <div className="flex items-start gap-2.5">
                <div
                  className={cn(
                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                    variant === "danger"
                      ? "border-crimson-soft/50 bg-crimson-rpg/20 text-crimson-soft"
                      : variant === "warning"
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                        : "border-gold/50 bg-gold/15 text-gold-bright",
                  )}
                >
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <DialogTitle className="font-display text-sm sm:text-base font-bold text-gold-bright leading-snug">
                    {active.title}
                  </DialogTitle>
                  {active.message ? (
                    <DialogDescription className="text-xs sm:text-[13px] text-parchment/90 leading-relaxed">
                      {active.message}
                    </DialogDescription>
                  ) : (
                    <DialogDescription className="sr-only">
                      {active.title}
                    </DialogDescription>
                  )}
                </div>
              </div>
            </DialogHeader>

            {active.bullets.length > 0 && (
              <ul className="space-y-1.5 rounded-lg border border-gold/25 bg-abyss/85 px-3 py-2.5 text-xs text-ink-secondary">
                {active.bullets.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-snug">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        variant === "danger"
                          ? "bg-crimson-soft"
                          : variant === "warning"
                            ? "bg-amber-300"
                            : "bg-gold",
                      )}
                    />
                    <span className="text-parchment/90">{item}</span>
                  </li>
                ))}
              </ul>
            )}

            <DialogFooter className="flex-row justify-end gap-2 pt-1">
              {active.mode === "confirm" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => respond(false)}
                  className="border-border bg-surface text-parchment hover:bg-abyss"
                >
                  {active.cancelLabel}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => respond(true)}
                className={cn(
                  "font-bold",
                  variant === "danger"
                    ? "bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90"
                    : variant === "warning"
                      ? "bg-amber-500 text-abyss hover:bg-amber-400"
                      : "bg-gold text-abyss hover:bg-gold-bright",
                )}
              >
                {active.confirmLabel}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
