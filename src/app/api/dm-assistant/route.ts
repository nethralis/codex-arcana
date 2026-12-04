import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { runValidatedDmTool } from "@/game/assistant/tools";

const requestSchema = z.object({
  campaignId: z.string().uuid(),
  prompt: z.string().trim().min(1, "Prompt is required").max(500),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // Enforce DM-only permission for the campaign
  const { data: membership } = await supabase
    .from("campaign_members")
    .select("role")
    .eq("campaign_id", parsed.data.campaignId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "dm") {
    return NextResponse.json(
      { error: "Only Dungeon Masters can invoke the DM Assistant." },
      { status: 403 },
    );
  }

  // Always execute deterministic validated tool logic — never forge mechanics or mutate DB directly
  const toolResult = runValidatedDmTool(parsed.data.prompt, Date.now());

  return NextResponse.json({
    ok: true,
    result: toolResult,
    generatedAt: new Date().toISOString(),
  });
}
