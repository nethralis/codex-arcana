"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getPublicSupabaseEnv } from "@/lib/env";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "@/lib/validation/schemas";

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function resolveRequestOrigin(): Promise<string> {
  const hdrs = await headers();
  const originHeader = hdrs.get("origin");
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    return originHeader.replace(/\/$/, "");
  }
  const forwardedHost = hdrs.get("x-forwarded-host") || hdrs.get("host");
  if (forwardedHost) {
    const proto =
      hdrs.get("x-forwarded-proto") ||
      (forwardedHost.includes("localhost") || forwardedHost.startsWith("127.")
        ? "http"
        : "https");
    return `${proto}://${forwardedHost}`.replace(/\/$/, "");
  }
  return getPublicSupabaseEnv().siteUrl.replace(/\/$/, "");
}

function safeRedirectTarget(next?: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/dashboard";
  }
  return next;
}

export async function signInAction(values: LoginInput): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid credentials." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  redirect(safeRedirectTarget(parsed.data.next));
}

export async function signUpAction(values: RegisterInput): Promise<AuthActionResult> {
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid registration details." };
  }

  const { siteUrl } = getPublicSupabaseEnv();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback`,
      data: {
        display_name: parsed.data.displayName,
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  // Update preferred ruleset if a session was established immediately
  if (data.user && data.session) {
    await supabase
      .from("profiles")
      .update({ preferred_ruleset_id: parsed.data.preferredRulesetId })
      .eq("id", data.user.id);

    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  return {
    ok: true,
    message:
      "Check your inbox to confirm your email address, then sign in to enter the realm.",
  };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function requestPasswordResetAction(
  values: ForgotPasswordInput,
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  }

  const origin = await resolveRequestOrigin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    message:
      "If an account exists for that address, a recovery seal has been dispatched to your inbox.",
  };
}

export async function updatePasswordAction(
  values: ResetPasswordInput,
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "Your recovery session has expired. Request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}
