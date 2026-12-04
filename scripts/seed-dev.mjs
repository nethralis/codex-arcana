/**
 * Optional local development seed script (`npm run seed:dev`).
 * Creates clearly labelled [DEMO] accounts, a [DEMO] campaign, character,
 * and scheduled session against local Supabase so developers can inspect
 * populated states immediately. Never run against production.
 */
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !serviceKey || !anonKey) {
  console.error("Missing Supabase env vars in .env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function ensureDemoUser(email, password, displayName) {
  const { data: list } = await admin.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email === email);
  if (existing) return existing;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) throw error;
  return data.user;
}

async function main() {
  const dmUser = await ensureDemoUser(
    "demo.dm@codex-arcana.local",
    "DemoPass123!",
    "[DEMO] DM Rowan",
  );
  const playerUser = await ensureDemoUser(
    "demo.player@codex-arcana.local",
    "DemoPass123!",
    "[DEMO] Lyra Silverhand",
  );

  // Sign in as DM client to exercise real RLS policies
  const dmClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await dmClient.auth.signInWithPassword({
    email: "demo.dm@codex-arcana.local",
    password: "DemoPass123!",
  });

  const { data: existingCamps } = await dmClient
    .from("campaigns")
    .select("id, invite_code")
    .eq("owner_id", dmUser.id)
    .ilike("name", "[DEMO]%");

  let campaign = existingCamps?.[0];
  if (!campaign) {
    const { data: created, error } = await dmClient
      .from("campaigns")
      .insert({
        owner_id: dmUser.id,
        name: "[DEMO] Shadows of the Sunken Citadel",
        setting: "Greyhawk Borderlands",
        description:
          "[DEMO] Development campaign seeded via scripts/seed-dev.mjs to verify multi-user RLS.",
        ruleset_id: "dnd5e-2024",
        difficulty: "standard",
        status: "active",
      })
      .select("id, invite_code")
      .single();
    if (error) throw error;
    campaign = created;

    await dmClient.from("campaign_sessions").insert({
      campaign_id: campaign.id,
      session_number: 1,
      title: "[DEMO] Into the Briarwood",
      scheduled_at: new Date(Date.now() + 86_400_000 * 3).toISOString(),
      status: "scheduled",
      recap: "[DEMO] The party gathers at Oakhurst before descending into the ravine.",
      created_by: dmUser.id,
    });
  }

  await dmClient
    .from("profiles")
    .update({ active_campaign_id: campaign.id })
    .eq("id", dmUser.id);

  // Sign in as Player and join via RPC
  const playerClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await playerClient.auth.signInWithPassword({
    email: "demo.player@codex-arcana.local",
    password: "DemoPass123!",
  });

  await playerClient.rpc("join_campaign", {
    p_invite_code: campaign.invite_code,
  });

  const { data: existingChars } = await playerClient
    .from("characters")
    .select("id")
    .eq("owner_id", playerUser.id);

  if (!existingChars?.length) {
    const { data: charRow, error: charErr } = await playerClient
      .from("characters")
      .insert({
        owner_id: playerUser.id,
        campaign_id: campaign.id,
        ruleset_id: "dnd5e-2024",
        name: "[DEMO] Lyra of the Silver Harp",
        species_name: "Elf",
        class_name: "Bard",
        level: 3,
        hit_points_max: 24,
        hit_points_current: 21,
        armor_class: 15,
      })
      .select("id")
      .single();
    if (charErr) throw charErr;

    await playerClient
      .from("campaign_members")
      .update({ character_id: charRow.id })
      .eq("campaign_id", campaign.id)
      .eq("user_id", playerUser.id);
  }

  await playerClient
    .from("profiles")
    .update({ active_campaign_id: campaign.id })
    .eq("id", playerUser.id);

  console.log("Seeded [DEMO] development data:");
  console.log("  DM login:     demo.dm@codex-arcana.local / DemoPass123!");
  console.log("  Player login: demo.player@codex-arcana.local / DemoPass123!");
  console.log(`  Invite code:  ${campaign.invite_code}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
