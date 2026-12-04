"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, KeyRound, Loader2 } from "lucide-react";
import { updatePasswordAction } from "../actions";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ResetPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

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

      {serverError && (
        <Alert variant="destructive" className="mb-5 border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment">
          <AlertCircle className="size-4 text-crimson-soft" />
          <AlertDescription className="text-parchment/90">{serverError}</AlertDescription>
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
          disabled={isPending}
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
