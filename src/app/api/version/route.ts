import { NextResponse } from "next/server";
import { APP_VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Lightweight version endpoint (0% DB load) used by online clients
 * to detect when Vercel finishes deploying a new Codex Arcana build.
 */
export async function GET() {
  const buildId =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    APP_VERSION;

  return NextResponse.json(
    {
      version: APP_VERSION,
      buildId,
      ts: Date.now(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    },
  );
}
