import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGlobalRefreshScheduler } from "./refresh-scheduler";

describe("createGlobalRefreshScheduler (anti-overload for Vercel + Supabase)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces 5 simultaneous Realtime refreshes behind a single >=1500ms debounce", () => {
    let clock = 10_000;
    const scheduler = createGlobalRefreshScheduler({
      debounceMs: 1500,
      cooldownMs: 2500,
      isDocumentVisible: () => true,
      now: () => clock,
    });
    const refresh = vi.fn();

    // 5 mounted components trigger refresh in quick succession
    scheduler.schedule(refresh);
    vi.advanceTimersByTime(100);
    clock += 100;
    scheduler.schedule(refresh);
    scheduler.schedule(refresh);
    scheduler.schedule(refresh);
    scheduler.schedule(refresh);

    // Still 0 refreshes before 1500ms quiet window completes
    vi.advanceTimersByTime(1400);
    clock += 1400;
    expect(refresh).toHaveBeenCalledTimes(0);

    // Fires exactly ONCE after 1500ms
    vi.advanceTimersByTime(150);
    clock += 150;
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("enforces cooldown between consecutive refreshes", () => {
    const scheduler = createGlobalRefreshScheduler({
      debounceMs: 1500,
      cooldownMs: 2500,
      isDocumentVisible: () => true,
    });
    const refresh = vi.fn();

    scheduler.schedule(refresh);
    vi.advanceTimersByTime(1500);
    expect(refresh).toHaveBeenCalledTimes(1);

    // New event arrives 200ms after the last refresh -> must wait for remaining 2300ms cooldown
    vi.advanceTimersByTime(200);
    scheduler.schedule(refresh);
    vi.advanceTimersByTime(2200);
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(150);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("pauses refresh while tab is hidden and flushes 1x when user returns", () => {
    let visible = false;
    let clock = 10_000;
    const scheduler = createGlobalRefreshScheduler({
      debounceMs: 1500,
      cooldownMs: 2500,
      resumeDelayMs: 300,
      isDocumentVisible: () => visible,
      now: () => clock,
    });
    const refresh = vi.fn();

    // Background tab receives multiple Realtime events
    scheduler.schedule(refresh);
    scheduler.schedule(refresh);
    vi.advanceTimersByTime(10_000);
    clock += 10_000;

    // ZERO refreshes executed while hidden!
    expect(refresh).toHaveBeenCalledTimes(0);
    expect(scheduler.hasPendingRefresh()).toBe(true);

    // User switches back to the tab
    visible = true;
    scheduler.handleVisibilityChange();
    vi.advanceTimersByTime(350);
    clock += 350;

    // Flushes exactly ONCE
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(scheduler.hasPendingRefresh()).toBe(false);
  });
});
