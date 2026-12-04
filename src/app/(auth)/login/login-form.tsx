"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, KeyRound, Loader2 } from "lucide-react";
import { signInAction } from "../actions";
import { loginSchema, type LoginInput } from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function LoginForm({
  nextPath,
  callbackError,
}: {
  nextPath?: string;
  callbackError?: string;
}) {
  const [serverError, setServerError] = useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Authentication link expired or could not be verified. Sign in or request a new link."
      : null,
  );
  const [isPending, startTransition] = useTransition();

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      next: nextPath ?? "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await signInAction(values);
      if (!result.ok && result.error) {
        setServerError(result.error);
      }
    });
  });

  return (
    <div className="panel-parchment-edge rounded-md p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          Sanctum Access
        </p>
        <h1 className="font-display text-2xl font-semibold text-parchment">
          Return to the Table
        </h1>
        <p className="text-sm text-ink-secondary">
          Sign in to manage your campaigns, characters, and chronicles.
        </p>
      </div>

      {serverError && (
        <Alert variant="destructive" className="mb-5 border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment">
          <AlertCircle className="size-4 text-crimson-soft" />
          <AlertDescription className="text-parchment/90">{serverError}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <input type="hidden" {...form.register("next")} />

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-ink-secondary">
            Email Address
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="chronicler@realm.org"
            className="bg-surface border-border"
            aria-invalid={Boolean(form.formState.errors.email)}
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p className="text-xs text-crimson-soft">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-ink-secondary">
              Password
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs text-gold hover:text-gold-bright hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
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

        <Button
          type="submit"
          disabled={isPending}
          className="mt-2 w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Unsealing Tome…
            </>
          ) : (
            <>
              <KeyRound className="size-4" />
              Sign In
            </>
          )}
        </Button>
      </form>

      <div className="manuscript-divider my-6" />

      <p className="text-center text-sm text-ink-secondary">
        New to Codex Arcana?{" "}
        <Link
          href="/register"
          className="font-medium text-gold hover:text-gold-bright hover:underline"
        >
          Inscribe an account
        </Link>
      </p>
    </div>
  );
}
