"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Feather, Loader2 } from "lucide-react";
import { signUpAction } from "../actions";
import { registerSchema, type RegisterInput } from "@/lib/validation/schemas";
import { DEFAULT_RULESET, RULESETS } from "@/game/rulesets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FantasySelect } from "@/components/ui/fantasy-select";

export function RegisterForm() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
      preferredRulesetId: DEFAULT_RULESET,
    },
  });
  const selectedRuleset = useWatch({
    control: form.control,
    name: "preferredRulesetId",
  });

  const onSubmit = form.handleSubmit((values) => {
    setServerError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await signUpAction(values);
      if (!result.ok && result.error) {
        setServerError(result.error);
      } else if (result.ok && result.message) {
        setSuccessMessage(result.message);
        form.reset();
      }
    });
  });

  return (
    <div className="panel-parchment-edge rounded-md p-6 sm:p-8">
      <div className="mb-6 space-y-1.5">
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          New Adventurer
        </p>
        <h1 className="font-display text-2xl font-semibold text-parchment">
          Inscribe Your Name
        </h1>
        <p className="text-sm text-ink-secondary">
          Create an account to lead campaigns as Dungeon Master or join a party.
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
          <Label htmlFor="displayName" className="text-ink-secondary">
            Display Name
          </Label>
          <Input
            id="displayName"
            type="text"
            autoComplete="nickname"
            placeholder="Dungeon Master Rowan"
            className="bg-surface border-border"
            aria-invalid={Boolean(form.formState.errors.displayName)}
            {...form.register("displayName")}
          />
          {form.formState.errors.displayName && (
            <p className="text-xs text-crimson-soft">
              {form.formState.errors.displayName.message}
            </p>
          )}
        </div>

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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-ink-secondary">
              Password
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
              Confirm Password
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="preferredRulesetId" className="text-ink-secondary">
            Default Ruleset
          </Label>
          <FantasySelect
            id="preferredRulesetId"
            value={selectedRuleset}
            onValueChange={(v) => form.setValue("preferredRulesetId", v)}
            options={Object.values(RULESETS).map((ruleset) => ({
              value: ruleset.id,
              label: ruleset.name,
            }))}
          />
        </div>

        <Button
          type="submit"
          disabled={isPending}
          className="mt-2 w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Forging Account…
            </>
          ) : (
            <>
              <Feather className="size-4" />
              Create Account
            </>
          )}
        </Button>
      </form>

      <div className="manuscript-divider my-6" />

      <p className="text-center text-sm text-ink-secondary">
        Already hold an account?{" "}
        <Link
          href="/login"
          className="font-medium text-gold hover:text-gold-bright hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
