"use client";

import { create } from "zustand";

export type CodexDialogVariant = "default" | "warning" | "danger";

export interface CodexConfirmOptions {
  title: string;
  message?: string;
  bullets?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: CodexDialogVariant;
}

export interface CodexAlertOptions {
  title: string;
  message?: string;
  bullets?: string[];
  confirmLabel?: string;
  variant?: CodexDialogVariant;
}

export interface ActiveCodexDialog {
  id: number;
  mode: "confirm" | "alert";
  title: string;
  message?: string;
  bullets: string[];
  confirmLabel: string;
  cancelLabel: string;
  variant: CodexDialogVariant;
  resolve: (result: boolean) => void;
}

interface ConfirmDialogState {
  active: ActiveCodexDialog | null;
  openConfirm: (opts: CodexConfirmOptions) => Promise<boolean>;
  openAlert: (opts: CodexAlertOptions) => Promise<void>;
  respond: (result: boolean) => void;
}

let dialogSeq = 0;

/**
 * Splits a multi-line confirmation prompt into an intro message + structured bullet points
 * whenever lines start with `•`, `- `, or `* `.
 */
export function parseConfirmMessageLines(raw?: string): {
  intro: string;
  bullets: string[];
} {
  if (!raw) return { intro: "", bullets: [] };
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const introLines: string[] = [];
  const bullets: string[] = [];
  for (const line of lines) {
    if (/^[•\-*]\s+/.test(line)) {
      bullets.push(line.replace(/^[•\-*]\s+/, "").trim());
    } else {
      introLines.push(line);
    }
  }
  return { intro: introLines.join(" "), bullets };
}

export const useConfirmDialogStore = create<ConfirmDialogState>((set, get) => ({
  active: null,

  openConfirm: (opts) =>
    new Promise<boolean>((resolve) => {
      const prev = get().active;
      if (prev) prev.resolve(false);
      const parsed = parseConfirmMessageLines(opts.message);
      set({
        active: {
          id: ++dialogSeq,
          mode: "confirm",
          title: opts.title,
          message: parsed.intro || undefined,
          bullets: opts.bullets ?? parsed.bullets,
          confirmLabel: opts.confirmLabel ?? "Konfirmasi",
          cancelLabel: opts.cancelLabel ?? "Batal",
          variant: opts.variant ?? "danger",
          resolve,
        },
      });
    }),

  openAlert: (opts) =>
    new Promise<void>((resolve) => {
      const prev = get().active;
      if (prev) prev.resolve(false);
      const parsed = parseConfirmMessageLines(opts.message);
      set({
        active: {
          id: ++dialogSeq,
          mode: "alert",
          title: opts.title,
          message: parsed.intro || undefined,
          bullets: opts.bullets ?? parsed.bullets,
          confirmLabel: opts.confirmLabel ?? "Mengerti",
          cancelLabel: "Batal",
          variant: opts.variant ?? "default",
          resolve: () => resolve(),
        },
      });
    }),

  respond: (result) => {
    const cur = get().active;
    if (!cur) return;
    set({ active: null });
    cur.resolve(result);
  },
}));

export function codexConfirm(opts: CodexConfirmOptions): Promise<boolean> {
  return useConfirmDialogStore.getState().openConfirm(opts);
}

export function codexAlert(opts: CodexAlertOptions): Promise<void> {
  return useConfirmDialogStore.getState().openAlert(opts);
}
