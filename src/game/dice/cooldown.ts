export const DICE_ROLL_COOLDOWN_MS = 3000;

const lastRollByUser = new Map<string, number>();

export interface DiceCooldownCheck {
  allowed: boolean;
  remainingMs: number;
  remainingSeconds: number;
}

/**
 * Lightweight per-user server rate limiter (~3s cooldown) to prevent rapid dice spam
 * and protect Supabase/Vercel Free Tier quotas.
 */
export function checkAndRecordDiceCooldown(
  userId: string,
  nowMs: number = Date.now(),
  cooldownMs: number = DICE_ROLL_COOLDOWN_MS,
): DiceCooldownCheck {
  const prev = lastRollByUser.get(userId);
  if (typeof prev === "number") {
    const elapsed = nowMs - prev;
    if (elapsed < cooldownMs) {
      const remainingMs = Math.max(1, cooldownMs - elapsed);
      return {
        allowed: false,
        remainingMs,
        remainingSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
      };
    }
  }

  lastRollByUser.set(userId, nowMs);

  // Keep in-memory map bounded
  if (lastRollByUser.size > 500) {
    const cutoff = nowMs - cooldownMs * 4;
    for (const [uid, ts] of lastRollByUser.entries()) {
      if (ts < cutoff) lastRollByUser.delete(uid);
    }
  }

  return {
    allowed: true,
    remainingMs: 0,
    remainingSeconds: 0,
  };
}

/** Test-only helper to clear the in-memory cooldown table between unit tests. */
export function resetDiceCooldownForTesting(): void {
  lastRollByUser.clear();
}
