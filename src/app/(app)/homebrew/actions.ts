"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.generated";

const homebrewSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name is required").max(140),
  category: z.enum([
    "class",
    "subclass",
    "species",
    "background",
    "spell",
    "monster",
    "item",
    "feat",
    "rule",
  ]),
  rulesetId: z.enum(["dnd5e-2024", "dnd5e-2014"]).default("dnd5e-2024"),
  visibility: z.enum(["private", "campaign", "shared"]).default("private"),
  campaignId: z.string().uuid().nullable().optional(),
  summary: z.string().trim().max(2000).default(""),
  body: z.string().trim().max(30000).default(""),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  mechanicsNote: z.string().trim().max(500).default(""),
  rarityOrTier: z.string().trim().max(60).default(""),
});

export async function saveHomebrewAction(input: z.infer<typeof homebrewSchema>) {
  const parsed = homebrewSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid homebrew input" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const d = parsed.data;
  const payload: Record<string, Json> = {};
  if (d.mechanicsNote) payload.mechanicsNote = d.mechanicsNote;
  if (d.rarityOrTier) payload.rarityOrTier = d.rarityOrTier;

  const campaignId =
    d.visibility === "campaign" || d.campaignId ? (d.campaignId ?? null) : null;

  if (d.visibility === "campaign" && !campaignId) {
    return { error: "Select a campaign to use Campaign visibility." };
  }

  if (d.id) {
    const { error } = await supabase
      .from("homebrew_content")
      .update({
        name: d.name,
        category: d.category,
        ruleset_id: d.rulesetId,
        visibility: d.visibility,
        campaign_id: campaignId,
        summary: d.summary,
        body: d.body,
        tags: d.tags,
        payload,
      })
      .eq("id", d.id)
      .eq("owner_id", user.id);

    if (error) return { error: error.message };
    revalidatePath("/homebrew");
    return { id: d.id };
  }

  const { data, error } = await supabase
    .from("homebrew_content")
    .insert({
      owner_id: user.id,
      source_id: "homebrew",
      name: d.name,
      category: d.category,
      ruleset_id: d.rulesetId,
      visibility: d.visibility,
      campaign_id: campaignId,
      summary: d.summary,
      body: d.body,
      tags: d.tags,
      payload,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/homebrew");
  return { id: data.id };
}

export async function duplicateHomebrewAction(homebrewId: string) {
  if (!z.string().uuid().safeParse(homebrewId).success) {
    return { error: "Invalid homebrew ID" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: source, error: readErr } = await supabase
    .from("homebrew_content")
    .select(
      "name, category, ruleset_id, campaign_id, summary, body, tags, payload",
    )
    .eq("id", homebrewId)
    .single();

  if (readErr || !source) {
    return { error: readErr?.message ?? "Homebrew entry not found" };
  }

  const { data, error } = await supabase
    .from("homebrew_content")
    .insert({
      owner_id: user.id,
      source_id: "homebrew",
      name: `${source.name} (Copy)`.slice(0, 140),
      category: source.category,
      ruleset_id: source.ruleset_id,
      campaign_id: null,
      visibility: "private",
      summary: source.summary,
      body: source.body,
      tags: source.tags,
      payload: source.payload,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/homebrew");
  return { id: data.id };
}

export async function deleteHomebrewAction(homebrewId: string) {
  if (!z.string().uuid().safeParse(homebrewId).success) {
    return { error: "Invalid homebrew ID" };
  }
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("homebrew_content")
    .delete()
    .eq("id", homebrewId)
    .eq("owner_id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/homebrew");
  return { ok: true };
}
