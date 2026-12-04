import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv, getServiceRoleKey } from "@/lib/env";

/**
 * Request-scoped Supabase client bound to the caller's auth cookies.
 * Respects all Row Level Security policies.
 */
export async function createServerSupabaseClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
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
 * Privileged server-only Supabase client.
 * ONLY use after authenticating and authorizing the user via `createServerSupabaseClient()`,
 * strictly for tables whose direct client writes are revoked (e.g. `dice_rolls`).
 */
export function createAdminSupabaseClient() {
  const { url } = getPublicSupabaseEnv();
  const serviceKey = getServiceRoleKey();
  return createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
