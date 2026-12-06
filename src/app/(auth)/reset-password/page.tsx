"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { updatePasswordAction } from "../actions";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

type RecoverySessionState = "checking" | "ready" | "expired";

export default function ResetPasswordPage() {
  const [sessionState, setSessionState] =
    useState<RecoverySessionState>("checking");
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  useEffect(() => {
    let active = true;
    const supabase = createBrowserSupabaseClient();

    async function hydrateRecoverySession() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, ""),
        );

        const urlError =
          hashParams.get("error_description") ||
          hashParams.get("error") ||
          searchParams.get("error");
        if (urlError) {
          if (!active) return;
          setServerError(
            "Tautan reset password sudah kedaluwarsa atau tidak valid. Silakan minta tautan baru.",
          );
          setSessionState("expired");
          return;
        }

        // 1. Implicit recovery flow (`#access_token=...&refresh_token=...&type=recovery`)
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          window.history.replaceState(null, "", "/reset-password");
          if (!active) return;
          if (error) {
            setServerError(error.message);
            setSessionState("expired");
            return;
          }
          setSessionState("ready");
          return;
        }

        // 2. Direct PKCE code fallback (`?code=...`)
        const code = searchParams.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          window.history.replaceState(null, "", "/reset-password");
          if (!active) return;
          if (error) {
            setServerError(error.message);
            setSessionState("expired");
            return;
          }
          setSessionState("ready");
          return;
        }

        // 3. Direct token_hash OTP fallback (`?token_hash=...&type=recovery`)
        const tokenHash = searchParams.get("token_hash");
        const typeParam = searchParams.get("type");
        if (tokenHash && typeParam === "recovery") {
          const { error } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          window.history.replaceState(null, "", "/reset-password");
          if (!active) return;
          if (error) {
            setServerError(error.message);
            setSessionState("expired");
            return;
          }
          setSessionState("ready");
          return;
        }

        // 4. Already established SSR cookie session from `/auth/callback`
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active) return;
        if (user) {
          setSessionState("ready");
        } else {
          setServerError(
            "Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa. Minta tautan reset password baru.",
          );
          setSessionState("expired");
        }
      } catch {
        if (!active) return;
        setServerError(
          "Gagal memverifikasi sesi pemulihan. Silakan minta tautan reset password baru.",
        );
        setSessionState("expired");
      }
    }

    void hydrateRecoverySession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setServerError(null);
        setSessionState("ready");
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await updatePasswordAction(values);
      if (!result.ok && result.error) {
        setServerError(result.error);
      }
    });
  });

  return (
    <div className="panel-parchment-edge rounded-md p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          New Passphrase
        </p>
        <h1 className="font-display text-2xl font-semibold text-parchment">
          Set a New Password
        </h1>
        <p className="text-sm text-ink-secondary">
          Choose a strong passphrase of at least 8 characters.
        </p>
      </div>

      {sessionState === "checking" && (
        <div className="mb-5 flex items-center gap-2 rounded-md border border-gold/35 bg-abyss/80 px-3.5 py-2.5 text-xs text-gold-bright">
          <Loader2 className="size-4 animate-spin shrink-0" />
          <span>Memverifikasi sesi pemulihan kata sandi…</span>
        </div>
      )}

      {sessionState === "ready" && !serverError && (
        <div className="mb-5 flex items-center gap-2 rounded-md border border-emerald-500/45 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
          <span>Sesi pemulihan aktif — silakan masukkan kata sandi barumu.</span>
        </div>
      )}

      {serverError && (
        <Alert
          variant="destructive"
          className="mb-5 border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment"
        >
          <AlertCircle className="size-4 text-crimson-soft" />
          <AlertDescription className="text-parchment/90 space-y-2">
            <p>{serverError}</p>
            {sessionState === "expired" && (
              <Link
                href="/forgot-password"
                className="inline-block font-semibold text-gold-bright underline underline-offset-4 hover:text-gold"
              >
                Minta tautan reset password baru →
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-ink-secondary">
            New Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            disabled={sessionState !== "ready" || isPending}
            className="bg-surface border-border"
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p className="text-xs text-crimson-soft">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" className="text-ink-secondary">
            Confirm New Password
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat password"
            disabled={sessionState !== "ready" || isPending}
            className="bg-surface border-border"
            aria-invalid={Boolean(form.formState.errors.confirmPassword)}
            {...form.register("confirmPassword")}
          />
          {form.formState.errors.confirmPassword && (
            <p className="text-xs text-crimson-soft">
              {form.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={sessionState !== "ready" || isPending}
          className="w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Updating…
            </>
          ) : (
            <>
              <KeyRound className="size-4" />
              Save Password &amp; Enter
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
