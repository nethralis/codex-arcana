import {
  createAdminSupabaseClient,
  getCachedServerUser,
} from "@/lib/supabase/server";

/**
 * Pure email whitelist parser for `DEV_ADMIN_EMAILS` (comma-separated, case-insensitive).
 * Safe to call in unit tests and server-side guards.
 */
export function parseDevAdminEmailWhitelist(
  rawEnv: string | undefined | null,
): string[] {
  if (!rawEnv) return [];
  return rawEnv
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0 && e.includes("@"));
}

/**
 * Checks whether an email belongs to a permanent Master Dev listed in `DEV_ADMIN_EMAILS`.
 * Master Dev accounts are locked permanently and can NEVER have Dev access revoked.
 */
export function isMasterDevEmail(
  email?: string | null,
  envWhitelist?: string | null,
): boolean {
  const normalizedEmail = (email ?? "").trim().toLowerCase();
  if (!normalizedEmail) return false;
  const whitelist = parseDevAdminEmailWhitelist(
    envWhitelist !== undefined ? envWhitelist : process.env.DEV_ADMIN_EMAILS,
  );
  return whitelist.includes(normalizedEmail);
}

/**
 * Pure dual-layer Dev Admin check:
 * Grants Dev access if EITHER:
 * 1. User's email is listed in `DEV_ADMIN_EMAILS` env whitelist (master failsafe), OR
 * 2. User's `profiles.is_dev` boolean column is `true` in PostgreSQL.
 */
export function isDevAdminAccount(input: {
  email?: string | null;
  isDevColumn?: boolean | null;
  envWhitelist?: string | null;
}): boolean {
  if (input.isDevColumn === true) return true;
  const normalizedEmail = (input.email ?? "").trim().toLowerCase();
  if (!normalizedEmail) return false;
  const whitelist = parseDevAdminEmailWhitelist(
    input.envWhitelist !== undefined
      ? input.envWhitelist
      : process.env.DEV_ADMIN_EMAILS,
  );
  return whitelist.includes(normalizedEmail);
}

export interface DevAdminCheckResult {
  isDev: boolean;
  userId: string | null;
  email: string | null;
}

/**
 * Server-side authoritative Dev Admin verification.
 * Reads authenticated Supabase user + `profiles.is_dev` (with graceful fallback
 * to `DEV_ADMIN_EMAILS` if the DB migration hasn't been applied yet).
 */
export async function checkServerDevAdmin(): Promise<DevAdminCheckResult> {
  const user = await getCachedServerUser();
  if (!user) {
    return { isDev: false, userId: null, email: null };
  }

  const email = user.email ?? null;
  // Fast path: env master failsafe
  if (isDevAdminAccount({ email, isDevColumn: false })) {
    return { isDev: true, userId: user.id, email };
  }

  // Secondary check: database `profiles.is_dev` boolean column
  try {
    const admin = createAdminSupabaseClient();
    const { data, error } = await admin
      .from("profiles")
      .select("is_dev")
      .eq("id", user.id)
      .maybeSingle();

    if (!error && data && Boolean((data as { is_dev?: boolean }).is_dev)) {
      return { isDev: true, userId: user.id, email };
    }
  } catch {
    // Graceful fallback if column isn't migrated yet
  }

  return { isDev: false, userId: user.id, email };
}

/**
 * Server Action guard for all `/admin` Dev Studio mutations.
 * Strictly rejects non-Dev callers with a 403-equivalent error payload.
 */
export async function requireDevAdminAction(): Promise<
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: 403; error: string }
> {
  const check = await checkServerDevAdmin();
  if (!check.isDev || !check.userId) {
    return {
      ok: false,
      status: 403,
      error: "403 Forbidden — Akses Dev Studio khusus akun Developer terdaftar.",
    };
  }
  return { ok: true, userId: check.userId, email: check.email };
}
