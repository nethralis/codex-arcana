"use client";

import { useEffect } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

/**
 * Global safety net for Supabase implicit-flow password recovery links
 * (`#access_token=...&refresh_token=...&type=recovery`) that might land on `/`
 * (Home) or any non-reset route — immediately forwards to `/reset-password`
 * preserving the URL hash so the recovery session activates cleanly!
 */
export function RecoveryHashRedirect() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    function forwardIfRecoveryHash() {
      const hash = window.location.hash;
      if (!hash || hash.length < 2) return;
      const params = new URLSearchParams(hash.slice(1));
      const type = params.get("type");
      const hasAccessToken = Boolean(params.get("access_token"));
      if (type === "recovery" && window.location.pathname !== "/reset-password") {
        window.location.replace(`/reset-password${hash}`);
        return;
      }
      if (
        hasAccessToken &&
        type === "recovery" &&
        window.location.pathname === "/"
      ) {
        window.location.replace(`/reset-password${hash}`);
      }
    }

    forwardIfRecoveryHash();
    window.addEventListener("hashchange", forwardIfRecoveryHash);

    let unsubscribe: (() => void) | null = null;
    try {
      const supabase = createBrowserSupabaseClient();
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (
          event === "PASSWORD_RECOVERY" &&
          window.location.pathname !== "/reset-password"
        ) {
          window.location.replace("/reset-password");
        }
      });
      unsubscribe = () => data.subscription.unsubscribe();
    } catch {
      // Ignore if Supabase env is not configured during build/test
    }

    return () => {
      window.removeEventListener("hashchange", forwardIfRecoveryHash);
      unsubscribe?.();
    };
  }, []);

  return null;
}
