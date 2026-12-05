"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { requestPasswordResetAction } from "../actions";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await requestPasswordResetAction(values);
      if (!result.ok && result.error) {
        setServerError(result.error);
      } else if (result.ok && result.message) {
        setSuccessMessage(result.message);
      }
    });
  });

  return (
    <div className="panel-parchment-edge rounded-md p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          Account Recovery
        </p>
        <h1 className="font-display text-2xl font-semibold text-parchment">
          Reset Your Passphrase
        </h1>
        <p className="text-sm text-ink-secondary">
          Enter your email address and we will send a recovery link.
        </p>
      </div>

      {serverError && (
        <Alert variant="destructive" className="mb-5 border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment">
          <AlertCircle className="size-4 text-crimson-soft" />
          <AlertDescription className="text-parchment/90">{serverError}</AlertDescription>
        </Alert>
      )}

      {successMessage && (
        <Alert className="mb-5 border-emerald-rpg/50 bg-emerald-rpg/15 text-parchment">
          <CheckCircle2 className="size-4 text-emerald-soft" />
          <AlertDescription className="text-parchment/90">{successMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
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

        <Button
          type="submit"
          disabled={isPending}
          className="w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Dispatching Raven…
            </>
          ) : (
            <>
              <Mail className="size-4" />
              Send Recovery Link
            </>
          )}
        </Button>
      </form>

      <div className="manuscript-divider my-6" />

      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
      >
        <ArrowLeft className="size-3.5" />
        Back to sign in
      </Link>
    </div>
  );
}
