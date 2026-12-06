import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function resolvePublicOrigin(request: NextRequest, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`.replace(/\/$/, "");
  }
  return fallbackOrigin.replace(/\/$/, "");
}

function sanitizeNextPath(rawNext: string | null, isRecovery: boolean): string {
  if (isRecovery) return "/reset-password";
  if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
    return rawNext;
  }
  return "/dashboard";
}

/**
 * Handles Supabase Auth callbacks for:
 * 1. PKCE flow (`?code=...&next=/reset-password` or `?code=...&type=recovery`)
 * 2. Token-hash OTP flow (`?token_hash=...&type=recovery`)
 * 3. Implicit hash flow (`#access_token=...&refresh_token=...&type=recovery`),
 *    where URL fragments are invisible to the server so we bridge client-side
 *    directly to `/reset-password#...` without losing the recovery tokens!
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const publicOrigin = resolvePublicOrigin(request, origin);

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as
    | "recovery"
    | "signup"
    | "email"
    | "magiclink"
    | null;
  const rawNext = searchParams.get("next");
  const isRecovery = type === "recovery" || rawNext === "/reset-password";
  const dest = sanitizeNextPath(rawNext, isRecovery);
  const queryError = searchParams.get("error") || searchParams.get("error_description");

  const supabase = await createServerSupabaseClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${dest}`);
    }
    if (isRecovery) {
      return NextResponse.redirect(
        `${publicOrigin}/reset-password?error=${encodeURIComponent(error.message)}`,
      );
    }
    return NextResponse.redirect(`${publicOrigin}/login?error=auth_callback_failed`);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(`${publicOrigin}${dest}`);
    }
    if (isRecovery) {
      return NextResponse.redirect(
        `${publicOrigin}/reset-password?error=${encodeURIComponent(error.message)}`,
      );
    }
    return NextResponse.redirect(`${publicOrigin}/login?error=auth_callback_failed`);
  }

  if (queryError) {
    const errTarget = isRecovery
      ? `${publicOrigin}/reset-password?error=${encodeURIComponent(queryError)}`
      : `${publicOrigin}/login?error=auth_callback_failed`;
    return NextResponse.redirect(errTarget);
  }

  // No server-visible `code` / `token_hash`: may be an Implicit hash recovery link
  // (`#access_token=...&refresh_token=...&type=recovery`) or an already-established session.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const fallbackIfNoHash =
    user && isRecovery
      ? `${publicOrigin}/reset-password`
      : user
        ? `${publicOrigin}${dest}`
        : `${publicOrigin}/login?error=auth_callback_failed`;

  const recoveryDest = `${publicOrigin}/reset-password`;
  const normalDest = `${publicOrigin}${dest}`;

  const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Memverifikasi Sesi…</title>
  </head>
  <body style="background:#0d0f12;color:#e8e4dc;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
    <p style="font-size:14px;opacity:0.85;">Memverifikasi tautan pemulihan…</p>
    <script>
      (function () {
        var hash = window.location.hash || "";
        var params = new URLSearchParams(hash.replace(/^#/, ""));
        var hashType = params.get("type");
        var hasToken = Boolean(params.get("access_token"));
        var hasError = Boolean(params.get("error") || params.get("error_description"));
        if (hashType === "recovery" || (${JSON.stringify(isRecovery)} && (hasToken || hasError))) {
          window.location.replace(${JSON.stringify(recoveryDest)} + hash);
          return;
        }
        if (hasToken) {
          window.location.replace(${JSON.stringify(normalDest)} + hash);
          return;
        }
        window.location.replace(${JSON.stringify(fallbackIfNoHash)});
      })();
    </script>
  </body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
