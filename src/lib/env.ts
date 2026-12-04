export interface PublicSupabaseEnv {
  url: string;
  anonKey: string;
  siteUrl: string;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      key !== "your-anon-or-publishable-key",
  );
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  if (!url || !anonKey || keyIsPlaceholder(anonKey)) {
    throw new Error(
      "Supabase environment variables are missing. Copy `.env.example` to `.env.local` and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return { url, anonKey, siteUrl };
}

export function getServiceRoleKey(): string {
  if (typeof window !== "undefined") {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY cannot be accessed in browser code.");
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key === "your-service-role-key") {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is missing. Set it in `.env.local` (server-only).",
    );
  }
  return key;
}

function keyIsPlaceholder(value: string): boolean {
  return value === "your-anon-or-publishable-key";
}
