import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv, getServiceRoleKey } from "@/lib/env";

export const SERVER_QUERY_TIMEOUT_MS = 10_000;

/**
 * Custom fetch wrapper with a strict 10-second timeout (`AbortSignal.timeout(10000)`).
 * Ensures transient Supabase connection hiccups fail cleanly in ~10s with a Retry UI
 * instead of hanging a Vercel serverless function until the 300s runtime timeout.
 */
function createTimedServerFetch(
  timeoutMs = SERVER_QUERY_TIMEOUT_MS,
): typeof fetch {
  return (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal =
      init?.signal && typeof AbortSignal.any === "function"
        ? AbortSignal.any([init.signal, timeoutSignal])
        : timeoutSignal;
    return fetch(input, { ...init, signal });
  };
}

const timedServerFetch = createTimedServerFetch();

/**
 * Request-scoped Supabase client bound to the caller's auth cookies.
 * Respects all Row Level Security policies and enforces a 10s query timeout.
 */
export async function createServerSupabaseClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    global: {
      fetch: timedServerFetch,
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component render where setting cookies is ignored;
          // `src/proxy.ts` handles token refresh writes on navigation.
        }
      },
    },
  });
}

/**
 * Request-memoized authenticated user lookup (`React.cache`).
 * Ensures `supabase.auth.getUser()` is executed at most ONCE per SSR request
 * even when layout.tsx and multiple page/data loaders inspect the caller.
 */
export const getCachedServerUser = cache(async () => {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Privileged server-only Supabase client with a 10s query timeout.
 * ONLY use after authenticating and authorizing the user via `createServerSupabaseClient()`,
 * or inside `unstable_cache` strictly for public static SRD reference rows (`owner_id IS NULL`).
 */
export function createAdminSupabaseClient() {
  const { url } = getPublicSupabaseEnv();
  const serviceKey = getServiceRoleKey();
  return createClient<Database>(url, serviceKey, {
    global: {
      fetch: timedServerFetch,
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
