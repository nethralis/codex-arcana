"use client";

export interface GlobalRefreshSchedulerOptions {
  /** Minimum quiet window before executing router.refresh() (default: 2500ms) */
  debounceMs?: number;
  /** Minimum cooldown between consecutive router.refresh() calls (default: 4000ms) */
  cooldownMs?: number;
  /** Gentle delay when resuming a hidden tab that missed updates (default: 300ms) */
  resumeDelayMs?: number;
  /** Optional visibility checker override (for deterministic unit tests) */
  isDocumentVisible?: () => boolean;
  /** Optional clock override (for deterministic unit tests) */
  now?: () => number;
}

export interface GlobalRefreshScheduler {
  schedule: (refreshFn: () => void, customDebounceMs?: number) => void;
  triggerNow: (refreshFn: () => void) => void;
  handleVisibilityChange: () => void;
  hasPendingRefresh: () => boolean;
  reset: () => void;
}

export const DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS = 2500;
export const DEFAULT_GLOBAL_REFRESH_COOLDOWN_MS = 4000;
const DEFAULT_RESUME_DELAY_MS = 300;

function defaultIsDocumentVisible(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState === "visible" && !document.hidden;
}

/**
 * Tab-wide singleton scheduler for Next.js `router.refresh()`.
 * Prevents Vercel serverless overload & Supabase connection exhaustion by:
 * 1. Coalescing all concurrent Realtime refresh requests behind a single >=2500ms debounce timer.
 * 2. Enforcing a >=4000ms cooldown between consecutive SSR refreshes.
 * 3. Pausing all background refreshes while `document.hidden` (`needsRefresh = true`),
 *    then flushing exactly 1 refresh when the user returns to the tab.
 */
export function createGlobalRefreshScheduler(
  opts: GlobalRefreshSchedulerOptions = {},
): GlobalRefreshScheduler {
  const defaultDebounceMs = Math.max(
    DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS,
    opts.debounceMs ?? DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS,
  );
  const cooldownMs = Math.max(
    DEFAULT_GLOBAL_REFRESH_COOLDOWN_MS,
    defaultDebounceMs,
    opts.cooldownMs ?? DEFAULT_GLOBAL_REFRESH_COOLDOWN_MS,
  );
  const resumeDelayMs = opts.resumeDelayMs ?? DEFAULT_RESUME_DELAY_MS;
  const isVisible = opts.isDocumentVisible ?? defaultIsDocumentVisible;
  const now = opts.now ?? (() => Date.now());

  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastRefreshAt = 0;
  let needsRefresh = false;
  let latestRefreshFn: (() => void) | null = null;

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function executeRefresh() {
    clearTimer();
    if (!isVisible()) {
      needsRefresh = true;
      return;
    }
    const fn = latestRefreshFn;
    if (!fn) return;
    needsRefresh = false;
    lastRefreshAt = now();
    fn();
  }

  function schedule(refreshFn: () => void, customDebounceMs?: number) {
    latestRefreshFn = refreshFn;

    if (!isVisible()) {
      clearTimer();
      needsRefresh = true;
      return;
    }

    const effectiveDebounce = Math.max(
      defaultDebounceMs,
      customDebounceMs ?? defaultDebounceMs,
    );
    const elapsedSinceLast =
      lastRefreshAt > 0 ? Math.max(0, now() - lastRefreshAt) : cooldownMs;
    const remainingCooldown = Math.max(0, cooldownMs - elapsedSinceLast);
    const delay = Math.max(effectiveDebounce, remainingCooldown);

    clearTimer();
    needsRefresh = true;
    timer = setTimeout(executeRefresh, delay);
  }

  function triggerNow(refreshFn: () => void) {
    latestRefreshFn = refreshFn;
    if (!isVisible()) {
      clearTimer();
      needsRefresh = true;
      return;
    }
    executeRefresh();
  }

  function handleVisibilityChange() {
    if (!isVisible()) {
      if (timer !== null) {
        clearTimer();
        needsRefresh = true;
      }
      return;
    }

    if (needsRefresh && latestRefreshFn) {
      clearTimer();
      timer = setTimeout(executeRefresh, resumeDelayMs);
    }
  }

  function reset() {
    clearTimer();
    lastRefreshAt = 0;
    needsRefresh = false;
    latestRefreshFn = null;
  }

  return {
    schedule,
    triggerNow,
    handleVisibilityChange,
    hasPendingRefresh: () => needsRefresh,
    reset,
  };
}

let singleton: GlobalRefreshScheduler | null = null;
let listenerAttached = false;

function getGlobalRefreshScheduler(): GlobalRefreshScheduler {
  if (!singleton) {
    singleton = createGlobalRefreshScheduler();
  }
  if (!listenerAttached && typeof window !== "undefined") {
    listenerAttached = true;
    const onResume = () => {
      singleton?.handleVisibilityChange();
    };
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("online", onResume);
  }
  return singleton;
}

export function scheduleGlobalRouterRefresh(
  refreshFn: () => void,
  debounceMs = DEFAULT_GLOBAL_REFRESH_DEBOUNCE_MS,
): void {
  getGlobalRefreshScheduler().schedule(refreshFn, debounceMs);
}

export function triggerImmediateGlobalRouterRefresh(
  refreshFn: () => void,
): void {
  getGlobalRefreshScheduler().triggerNow(refreshFn);
}
