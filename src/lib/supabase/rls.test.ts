import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import type { Database } from "@/types/database";

function readDotEnvLocal(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq > 0) {
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return out;
}

const envVars = readDotEnvLocal();
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || envVars.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || envVars.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || envVars.SUPABASE_SERVICE_ROLE_KEY;

const hasLiveSupabase = Boolean(SUPABASE_URL && ANON_KEY && SERVICE_KEY);

describe.runIf(hasLiveSupabase)("PostgreSQL Row Level Security & Triggers", () => {
  let admin: SupabaseClient<Database>;
  let anon: SupabaseClient<Database>;
  let dmClient: SupabaseClient<Database>;
  let playerClient: SupabaseClient<Database>;
  let outsiderClient: SupabaseClient<Database>;

  const createdUserIds: string[] = [];
  let campaignId = "";
  let inviteCode = "";
  let dmId = "";
  let playerId = "";

  beforeAll(async () => {
    admin = createClient<Database>(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anon = createClient<Database>(SUPABASE_URL!, ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const stamp = Date.now();
    const makeUser = async (tag: string) => {
      const email = `rls.${tag}.${stamp}@codex-test.local`;
      const password = "TestPassword123!";
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: `RLS ${tag}` },
      });
      if (error || !data.user) throw error ?? new Error("User creation failed");
      createdUserIds.push(data.user.id);

      const client = createClient<Database>(SUPABASE_URL!, ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const signIn = await client.auth.signInWithPassword({ email, password });
      if (signIn.error) throw signIn.error;
      return { id: data.user.id, client };
    };

    const dm = await makeUser("dm");
    const player = await makeUser("player");
    const outsider = await makeUser("outsider");

    dmId = dm.id;
    playerId = player.id;
    dmClient = dm.client;
    playerClient = player.client;
    outsiderClient = outsider.client;
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await admin.auth.admin.deleteUser(id);
    }
  });

  it("denies anonymous access to user tables while allowing reference rulesets", async () => {
    const rulesets = await anon.from("rulesets").select("id");
    expect(rulesets.error).toBeNull();
    expect((rulesets.data ?? []).length).toBeGreaterThanOrEqual(2);

    const campaigns = await anon.from("campaigns").select("id");
    expect(campaigns.error).not.toBeNull();
  });

  it("bootstraps profile and DM membership when creating a campaign", async () => {
    const prof = await dmClient.from("profiles").select("*").eq("id", dmId).single();
    expect(prof.error).toBeNull();
    expect(prof.data?.display_name).toBe("RLS dm");

    const created = await dmClient
      .from("campaigns")
      .insert({
        owner_id: dmId,
        name: "Vault of the Obsidian Crown",
        ruleset_id: "dnd5e-2024",
        difficulty: "hard",
        status: "active",
      })
      .select("id, invite_code")
      .single();

    expect(created.error).toBeNull();
    campaignId = created.data!.id;
    inviteCode = created.data!.invite_code;
    expect(inviteCode).toMatch(/^[A-Z2-9]{8}$/);

    const membership = await dmClient
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", campaignId)
      .eq("user_id", dmId)
      .single();
    expect(membership.data?.role).toBe("dm");
  });

  it("hides campaigns from outsiders and blocks unauthorized character attachment", async () => {
    const visible = await outsiderClient
      .from("campaigns")
      .select("id")
      .eq("id", campaignId);
    expect(visible.data).toEqual([]);

    const illegalChar = await outsiderClient.from("characters").insert({
      owner_id: createdUserIds[2]!,
      campaign_id: campaignId,
      name: "Intruder",
    });
    expect(illegalChar.error).not.toBeNull();
  });

  it("allows joining via invite code as player while blocking DM-only mutations", async () => {
    const joined = await playerClient.rpc("join_campaign", {
      p_invite_code: inviteCode,
    });
    expect(joined.error).toBeNull();
    expect(joined.data).toBe(campaignId);

    // Player can now read the campaign
    const readCamp = await playerClient
      .from("campaigns")
      .select("name")
      .eq("id", campaignId)
      .single();
    expect(readCamp.data?.name).toBe("Vault of the Obsidian Crown");

    // Player cannot create a campaign_session (DM-only)
    const illegalSession = await playerClient.from("campaign_sessions").insert({
      campaign_id: campaignId,
      session_number: 1,
      title: "Forged Session",
    });
    expect(illegalSession.error).not.toBeNull();

    // DM can create a session
    const validSession = await dmClient.from("campaign_sessions").insert({
      campaign_id: campaignId,
      session_number: 1,
      title: "Gates of the Vault",
    });
    expect(validSession.error).toBeNull();
  });

  it("prevents removing the sole Dungeon Master", async () => {
    const leaveAttempt = await dmClient
      .from("campaign_members")
      .delete()
      .eq("campaign_id", campaignId)
      .eq("user_id", dmId);
    expect(leaveAttempt.error).not.toBeNull();
  });

  it("blocks forged client dice inserts and enforces private/dm/public roll visibility", async () => {
    const forged = await playerClient.from("dice_rolls").insert({
      user_id: playerId,
      expression: "1d20",
      notation: "1d20",
      total: 20,
      breakdown: "[20] = 20",
      terms: [],
    });
    expect(forged.error).not.toBeNull();

    // Server-side authoritative insert of a DM-only roll by player
    await admin.from("dice_rolls").insert({
      user_id: playerId,
      campaign_id: campaignId,
      expression: "1d20+4",
      notation: "1d20+4",
      total: 18,
      natural_d20: 14,
      breakdown: "[14] + 4 = 18",
      terms: [],
      visibility: "dm",
    });

    // DM can read a 'dm'-visibility roll in their campaign; outsider cannot
    const dmSee = await dmClient
      .from("dice_rolls")
      .select("total")
      .eq("campaign_id", campaignId);
    expect(dmSee.data?.length).toBe(1);

    const outsiderSee = await outsiderClient
      .from("dice_rolls")
      .select("total")
      .eq("campaign_id", campaignId);
    expect(outsiderSee.data).toEqual([]);
  });

  it("isolates private character notes strictly to the owner while letting party read sheet stats", async () => {
    const charCreate = await playerClient
      .from("characters")
      .insert({
        owner_id: playerId,
        campaign_id: campaignId,
        name: "Seraphina",
        class_slug: "wizard",
        class_name: "Wizard",
        species_slug: "elf",
        species_name: "Elf",
        level: 3,
      })
      .select("id")
      .single();
    expect(charCreate.error).toBeNull();
    const charId = charCreate.data!.id;

    // Auto-created abilities row readable by DM (same campaign), hidden from outsider
    const dmReadAbil = await dmClient
      .from("character_abilities")
      .select("int")
      .eq("character_id", charId)
      .maybeSingle();
    expect(dmReadAbil.error).toBeNull();
    expect(dmReadAbil.data?.int).toBe(10);

    const outsiderReadAbil = await outsiderClient
      .from("character_abilities")
      .select("int")
      .eq("character_id", charId);
    expect(outsiderReadAbil.data).toEqual([]);

    // Player saves private character notes
    const saveNote = await playerClient
      .from("character_private_notes")
      .upsert({
        character_id: charId,
        owner_id: playerId,
        notes: "Secretly carrying the shattered phylactery.",
      });
    expect(saveNote.error).toBeNull();

    // Neither the DM nor an outsider can read the player's private character notes!
    const dmNoteAttempt = await dmClient
      .from("character_private_notes")
      .select("notes")
      .eq("character_id", charId);
    expect(dmNoteAttempt.data).toEqual([]);

    const outsiderNoteAttempt = await outsiderClient
      .from("character_private_notes")
      .select("notes")
      .eq("character_id", charId);
    expect(outsiderNoteAttempt.data).toEqual([]);
  });

  it("hides DM-only campaign notes, timeline secrets, and session_dm_notes from players", async () => {
    // DM creates one party note and one DM-only secret note
    const pubNote = await dmClient.from("campaign_notes").insert({
      campaign_id: campaignId,
      author_id: dmId,
      title: "Tavern Rumors",
      category: "lore",
      content: "Goblins spotted near the old road.",
      is_dm_only: false,
    });
    expect(pubNote.error).toBeNull();

    const secretNote = await dmClient.from("campaign_notes").insert({
      campaign_id: campaignId,
      author_id: dmId,
      title: "BBEG True Identity",
      category: "secret",
      content: "The Mayor is secretly a Lich.",
      is_dm_only: true,
    });
    expect(secretNote.error).toBeNull();

    // Player sees ONLY the party note, never the DM-only secret
    const playerNotes = await playerClient
      .from("campaign_notes")
      .select("title, is_dm_only")
      .eq("campaign_id", campaignId);
    expect(playerNotes.data?.length).toBe(1);
    expect(playerNotes.data?.[0]?.title).toBe("Tavern Rumors");

    // DM sees both notes
    const dmNotes = await dmClient
      .from("campaign_notes")
      .select("title")
      .eq("campaign_id", campaignId);
    expect(dmNotes.data?.length).toBe(2);

    // Session DM private notes isolation
    const sessRes = await dmClient
      .from("campaign_sessions")
      .select("id")
      .eq("campaign_id", campaignId)
      .limit(1)
      .single();
    expect(sessRes.data?.id).toBeTruthy();

    const dmSessNote = await dmClient.from("session_dm_notes").upsert({
      session_id: sessRes.data!.id,
      campaign_id: campaignId,
      private_notes: "Trap DC 18 behind the throne.",
    });
    expect(dmSessNote.error).toBeNull();

    const playerReadDmSess = await playerClient
      .from("session_dm_notes")
      .select("private_notes")
      .eq("session_id", sessRes.data!.id);
    expect(playerReadDmSess.data).toEqual([]);

    // Player cannot insert DM-only campaign note
    const playerFakeDmNote = await playerClient.from("campaign_notes").insert({
      campaign_id: campaignId,
      author_id: playerId,
      title: "Fake Secret",
      category: "secret",
      content: "Should be blocked",
      is_dm_only: true,
    });
    expect(playerFakeDmNote.error).not.toBeNull();
  });

  it("isolates prep encounters and hidden ambush combatants from players", async () => {
    const encCreate = await dmClient
      .from("encounters")
      .insert({
        campaign_id: campaignId,
        created_by: dmId,
        name: "Secret Ambush",
        status: "prep",
      })
      .select("id")
      .single();
    expect(encCreate.error).toBeNull();
    const encId = encCreate.data!.id;

    // Player cannot see encounters still in 'prep'
    const playerPrepRead = await playerClient
      .from("encounters")
      .select("id")
      .eq("id", encId);
    expect(playerPrepRead.data).toEqual([]);

    // Activate encounter and add one visible goblin + one hidden assassin
    await dmClient.from("encounters").update({ status: "active" }).eq("id", encId);
    await dmClient.from("encounter_combatants").insert([
      {
        encounter_id: encId,
        campaign_id: campaignId,
        kind: "monster",
        name: "Visible Goblin",
        is_hidden: false,
      },
      {
        encounter_id: encId,
        campaign_id: campaignId,
        kind: "monster",
        name: "Hidden Assassin",
        is_hidden: true,
      },
    ]);

    const playerCombatants = await playerClient
      .from("encounter_combatants")
      .select("name")
      .eq("encounter_id", encId);
    expect(playerCombatants.data?.map((r) => r.name)).toEqual(["Visible Goblin"]);
  });

  it("isolates DM-only world lore, NPC secrets, and hidden quests from players", async () => {
    const pubLoc = await dmClient
      .from("locations")
      .insert({
        campaign_id: campaignId,
        name: "Harbor of Dawn",
        location_type: "city",
        is_dm_only: false,
      })
      .select("id")
      .single();
    expect(pubLoc.error).toBeNull();

    const secretLoc = await dmClient
      .from("locations")
      .insert({
        campaign_id: campaignId,
        name: "Lich Phylactery Vault",
        location_type: "dungeon",
        is_dm_only: true,
      })
      .select("id")
      .single();
    expect(secretLoc.error).toBeNull();

    const playerLocs = await playerClient
      .from("locations")
      .select("name")
      .eq("campaign_id", campaignId);
    expect(playerLocs.data?.map((l) => l.name)).toEqual(["Harbor of Dawn"]);

    // Party-visible NPC with isolated DM-only secret
    const npc = await dmClient
      .from("npcs")
      .insert({
        campaign_id: campaignId,
        location_id: pubLoc.data!.id,
        name: "Captain Orin",
        disposition: "friendly",
        is_dm_only: false,
      })
      .select("id")
      .single();
    expect(npc.error).toBeNull();

    const secInsert = await dmClient.from("npc_dm_secrets").insert({
      npc_id: npc.data!.id,
      campaign_id: campaignId,
      secrets: "He is secretly a doppelganger spy.",
    });
    expect(secInsert.error).toBeNull();

    // Player sees the NPC, NOT their DM secrets
    const playerNpc = await playerClient
      .from("npcs")
      .select("name")
      .eq("id", npc.data!.id)
      .single();
    expect(playerNpc.data?.name).toBe("Captain Orin");

    const playerSecrets = await playerClient
      .from("npc_dm_secrets")
      .select("secrets")
      .eq("npc_id", npc.data!.id);
    expect(playerSecrets.data).toEqual([]);

    // Hidden quest + objective must not leak to players
    const secretQuest = await dmClient
      .from("quests")
      .insert({
        campaign_id: campaignId,
        title: "Assassinate the Regent",
        is_dm_only: true,
      })
      .select("id")
      .single();
    expect(secretQuest.error).toBeNull();

    await dmClient.from("quest_objectives").insert({
      quest_id: secretQuest.data!.id,
      campaign_id: campaignId,
      title: "Poison the chalice",
    });

    const playerObjectives = await playerClient
      .from("quest_objectives")
      .select("title")
      .eq("quest_id", secretQuest.data!.id);
    expect(playerObjectives.data).toEqual([]);
  });

  it("enforces private, campaign, and shared homebrew visibility rules", async () => {
    const priv = await dmClient
      .from("homebrew_content")
      .insert({
        owner_id: dmId,
        source_id: "homebrew",
        category: "spell",
        name: "DM Private Bolt",
        visibility: "private",
      })
      .select("id")
      .single();
    expect(priv.error).toBeNull();

    const camp = await dmClient
      .from("homebrew_content")
      .insert({
        owner_id: dmId,
        campaign_id: campaignId,
        source_id: "homebrew",
        category: "item",
        name: "Campaign Relic Blade",
        visibility: "campaign",
      })
      .select("id")
      .single();
    expect(camp.error).toBeNull();

    const shared = await dmClient
      .from("homebrew_content")
      .insert({
        owner_id: dmId,
        source_id: "homebrew",
        category: "feat",
        name: "Shared Tavern Brawler Plus",
        visibility: "shared",
      })
      .select("id")
      .single();
    expect(shared.error).toBeNull();

    // Campaign player sees campaign + shared, NOT DM's private homebrew
    const playerHb = await playerClient
      .from("homebrew_content")
      .select("id")
      .in("id", [priv.data!.id, camp.data!.id, shared.data!.id]);
    expect(playerHb.data?.map((r) => r.id).sort()).toEqual(
      [camp.data!.id, shared.data!.id].sort(),
    );

    // Outsider sees ONLY shared homebrew, NOT private or campaign homebrew
    const outsiderHb = await outsiderClient
      .from("homebrew_content")
      .select("id")
      .in("id", [priv.data!.id, camp.data!.id, shared.data!.id]);
    expect(outsiderHb.data?.map((r) => r.id)).toEqual([shared.data!.id]);

    // Player cannot delete DM's shared homebrew
    const badDel = await playerClient
      .from("homebrew_content")
      .delete()
      .eq("id", shared.data!.id)
      .select("id");
    expect(badDel.data).toEqual([]);
  });

  it("enforces DM-only creation/cancellation and member-only read on skill_check_requests", async () => {
    // Anonymous access is blocked
    const anonRes = await anon.from("skill_check_requests").select("id");
    expect(anonRes.error).not.toBeNull();

    // Player cannot directly create a skill check request
    const playerInsert = await playerClient.from("skill_check_requests").insert({
      campaign_id: campaignId,
      target_user_id: playerId,
      requested_by: playerId,
      check_type: "skill",
      skill_key: "stealth",
      label: "Stealth",
      dc: 14,
      hide_dc: true,
    });
    expect(playerInsert.error).not.toBeNull();

    // DM creates a pending skill check request for player (hidden DC stored strictly in DM-only secrets table)
    const dmCreate = await dmClient
      .from("skill_check_requests")
      .insert({
        campaign_id: campaignId,
        target_user_id: playerId,
        requested_by: dmId,
        check_type: "skill",
        skill_key: "animal_handling",
        label: "Animal Handling",
        dc: null,
        hide_dc: true,
      })
      .select("id, status, dc, hide_dc")
      .single();
    expect(dmCreate.error).toBeNull();
    expect(dmCreate.data?.status).toBe("pending");
    const reqId = dmCreate.data!.id;

    const dmSecret = await dmClient.from("skill_check_request_secrets").insert({
      request_id: reqId,
      campaign_id: campaignId,
      secret_dc: 15,
    });
    expect(dmSecret.error).toBeNull();

    // Campaign player can read the request, but cannot tamper/update directly
    const playerRead = await playerClient
      .from("skill_check_requests")
      .select("id, status, skill_key")
      .eq("id", reqId)
      .single();
    expect(playerRead.error).toBeNull();
    expect(playerRead.data?.skill_key).toBe("animal_handling");

    const playerTamper = await playerClient
      .from("skill_check_requests")
      .update({ status: "completed", roll_total: 25, is_success: true })
      .eq("id", reqId)
      .select("id");
    expect(playerTamper.data).toEqual([]);

    // Outsider cannot read campaign skill check requests
    const outsiderRead = await outsiderClient
      .from("skill_check_requests")
      .select("id")
      .eq("id", reqId);
    expect(outsiderRead.data).toEqual([]);

    // DM can cancel a pending request
    const dmCancel = await dmClient
      .from("skill_check_requests")
      .update({ status: "cancelled" })
      .eq("id", reqId)
      .select("status")
      .single();
    expect(dmCancel.error).toBeNull();
    expect(dmCancel.data?.status).toBe("cancelled");
  });

  it("enforces DM-only projection and member-only read on live campaign handouts", async () => {
    // Player cannot project a handout
    const playerInsert = await playerClient.from("campaign_handouts").insert({
      campaign_id: campaignId,
      presented_by: playerId,
      title: "Fake Player Handout",
      subtitle: "Blocked",
      image_url: "/scenes/makam-kedai.jpg",
      kind: "scene",
    });
    expect(playerInsert.error).not.toBeNull();

    // DM projects an active scene handout
    const dmCreate = await dmClient
      .from("campaign_handouts")
      .insert({
        campaign_id: campaignId,
        presented_by: dmId,
        title: "Kedai Lentera Abu",
        subtitle: "Desa Batu Kelabu",
        image_url: "/scenes/makam-kedai.jpg",
        kind: "scene",
        is_active: true,
      })
      .select("id, is_active")
      .single();
    expect(dmCreate.error).toBeNull();
    expect(dmCreate.data?.is_active).toBe(true);
    const handoutId = dmCreate.data!.id;

    // Campaign player can read active handout, but cannot dismiss/update it
    const playerRead = await playerClient
      .from("campaign_handouts")
      .select("id, title, image_url")
      .eq("id", handoutId)
      .single();
    expect(playerRead.error).toBeNull();
    expect(playerRead.data?.title).toBe("Kedai Lentera Abu");

    const playerDismiss = await playerClient
      .from("campaign_handouts")
      .update({ is_active: false })
      .eq("id", handoutId)
      .select("id");
    expect(playerDismiss.data).toEqual([]);

    // Outsider cannot read campaign handouts
    const outsiderRead = await outsiderClient
      .from("campaign_handouts")
      .select("id")
      .eq("id", handoutId);
    expect(outsiderRead.data).toEqual([]);

    // DM can recall/dismiss the handout
    const dmDismiss = await dmClient
      .from("campaign_handouts")
      .update({ is_active: false })
      .eq("id", handoutId)
      .select("is_active")
      .single();
    expect(dmDismiss.error).toBeNull();
    expect(dmDismiss.data?.is_active).toBe(false);
  });

  it("enforces DM-only story progress, party rest RPC, and safe shop purchase RPC", async () => {
    // 1. DM saves bookmark & objective checklist; player cannot read or write it
    const dmProg = await dmClient.from("campaign_story_progress").upsert({
      campaign_id: campaignId,
      pack_id: "makam-ksatria-terlupakan",
      last_scene_id: "makam-act-4",
      completed_objectives: ["makam-1-intro", "makam-1-mira"],
      read_scenes: ["makam-act-1"],
    });
    expect(dmProg.error).toBeNull();

    const playerReadProg = await playerClient
      .from("campaign_story_progress")
      .select("last_scene_id")
      .eq("campaign_id", campaignId);
    expect(playerReadProg.data).toEqual([]);

    const playerWriteProg = await playerClient
      .from("campaign_story_progress")
      .upsert({
        campaign_id: campaignId,
        pack_id: "makam-ksatria-terlupakan",
        last_scene_id: "makam-act-6",
      });
    expect(playerWriteProg.error).not.toBeNull();

    // 2. Player cannot trigger party rest RPC; DM can restore wounded player character
    const { data: playerChar } = await playerClient
      .from("characters")
      .insert({
        owner_id: playerId,
        campaign_id: campaignId,
        name: "Talia Shopper",
        level: 3,
        species_slug: "human",
        species_name: "Human",
        class_slug: "fighter",
        class_name: "Fighter",
        background_slug: "soldier",
        background_name: "Soldier",
        hit_die: 10,
        hit_points_max: 28,
        hit_points_current: 10,
        gp: 60,
        sp: 5,
        cp: 0,
      })
      .select("id")
      .single();
    expect(playerChar?.id).toBeTruthy();
    const charId = playerChar!.id;

    const playerRestAttempt = await playerClient.rpc("apply_party_rest", {
      p_campaign_id: campaignId,
      p_rest_type: "long",
    });
    expect(playerRestAttempt.error).not.toBeNull();

    const dmLongRest = await dmClient.rpc("apply_party_rest", {
      p_campaign_id: campaignId,
      p_rest_type: "long",
    });
    expect(dmLongRest.error).toBeNull();

    const { data: afterRest } = await playerClient
      .from("characters")
      .select("hit_points_current, hit_points_max")
      .eq("id", charId)
      .single();
    expect(afterRest?.hit_points_current).toBe(28);

    // 3. Anti-cheat shop: catalog stored authoritatively in campaign_stories, closed by default!
    const dmSeedShopStory = await dmClient.from("campaign_stories").upsert({
      campaign_id: campaignId,
      base_pack_id: null,
      story_data: {
        schemaVersion: 1,
        scenes: [{ id: "s1", secretDmNote: "Hidden Dragon Trap" }],
        shop: {
          id: "custom-shop",
          name: { id: "Toko Rahasia", en: "Secret Shop" },
          items: [
            {
              id: "potion-healing",
              inventoryName: "Potion of Healing",
              name: { id: "Ramuan Penyembuh", en: "Potion of Healing" },
              category: "consumable",
              rarity: "common",
              weight: 0.5,
              description: { id: "Restores 2d4+2 HP", en: "Restores 2d4+2 HP" },
              costCp: 5000,
            },
            {
              id: "potion-greater",
              inventoryName: "Potion of Greater Healing",
              name: { id: "Ramuan Besar", en: "Potion of Greater Healing" },
              category: "consumable",
              rarity: "uncommon",
              weight: 0.5,
              description: { id: "Restores 4d4+4 HP", en: "Restores 4d4+4 HP" },
              costCp: 15000,
            },
          ],
        },
      },
    });
    expect(dmSeedShopStory.error).toBeNull();

    // While shop_open is false (default), player gets null from get_campaign_shop and SHOP_CLOSED on purchase!
    const closedShopRpc = await playerClient.rpc("get_campaign_shop", {
      p_campaign_id: campaignId,
    });
    expect(closedShopRpc.data).toBeNull();

    const blockedBuy = await playerClient.rpc("purchase_shop_item", {
      p_campaign_id: campaignId,
      p_character_id: charId,
      p_item_id: "potion-healing",
      p_quantity: 1,
    });
    expect(blockedBuy.error?.message).toContain("SHOP_CLOSED");

    // DM opens the shop -> now player can see shop and buy at authoritative DB price (5000 CP = 50 GP)
    const openShopRes = await dmClient
      .from("campaigns")
      .update({ shop_open: true })
      .eq("id", campaignId);
    expect(openShopRes.error).toBeNull();

    const buyRes = await playerClient.rpc("purchase_shop_item", {
      p_campaign_id: campaignId,
      p_character_id: charId,
      p_item_id: "potion-healing",
      p_quantity: 1,
    });
    expect(buyRes.error).toBeNull();

    const { data: afterBuy } = await playerClient
      .from("characters")
      .select("gp, sp, cp")
      .eq("id", charId)
      .single();
    expect(afterBuy).toEqual({ gp: 10, sp: 5, cp: 0 });

    const { data: invRow } = await playerClient
      .from("character_inventory")
      .select("name, quantity")
      .eq("character_id", charId)
      .eq("name", "Potion of Healing")
      .single();
    expect(invRow).toEqual({ name: "Potion of Healing", quantity: 1 });

    // Insufficient funds rejected cleanly
    const tooExpensive = await playerClient.rpc("purchase_shop_item", {
      p_campaign_id: campaignId,
      p_character_id: charId,
      p_item_id: "potion-greater",
      p_quantity: 1,
    });
    expect(tooExpensive.error?.message).toContain("INSUFFICIENT_FUNDS");

    // Unknown item rejected cleanly
    const forgedItem = await playerClient.rpc("purchase_shop_item", {
      p_campaign_id: campaignId,
      p_character_id: charId,
      p_item_id: "forged-vorpal-sword",
      p_quantity: 1,
    });
    expect(forgedItem.error?.message).toContain("ITEM_NOT_FOUND");

    // 4. DM can project an 'item' handout cleanly
    const dmItemHandout = await dmClient
      .from("campaign_handouts")
      .insert({
        campaign_id: campaignId,
        presented_by: dmId,
        title: "Cawan Sumpah Perak",
        subtitle: "Piala perak kuno berukir ksatria",
        image_url: "/items/cawan-sumpah.jpg",
        kind: "item",
        is_active: true,
      })
      .select("kind")
      .single();
    expect(dmItemHandout.error).toBeNull();
    expect(dmItemHandout.data?.kind).toBe("item");

    // 5. campaign_stories is strictly DM-only, while get_campaign_shop exposes ONLY shop to members when open
    const playerReadStory = await playerClient
      .from("campaign_stories")
      .select("story_data")
      .eq("campaign_id", campaignId);
    expect(playerReadStory.data).toEqual([]);

    const playerWriteStory = await playerClient.from("campaign_stories").upsert({
      campaign_id: campaignId,
      story_data: { hacked: true },
    });
    expect(playerWriteStory.error).not.toBeNull();

    const playerShopRpc = await playerClient.rpc("get_campaign_shop", {
      p_campaign_id: campaignId,
    });
    expect(playerShopRpc.error).toBeNull();
    expect((playerShopRpc.data as { id?: string } | null)?.id).toBe("custom-shop");

    const outsiderShopRpc = await outsiderClient.rpc("get_campaign_shop", {
      p_campaign_id: campaignId,
    });
    expect(outsiderShopRpc.data).toBeNull();

    // 6. Targeted Handout RLS: private handout for dmId is NOT visible to playerClient,
    //    whereas private handout targeting playerId IS visible to playerClient
    const dmPrivateOther = await dmClient
      .from("campaign_handouts")
      .insert({
        campaign_id: campaignId,
        presented_by: dmId,
        title: "Visi Pribadi Non-Player",
        subtitle: "Khusus target lain",
        image_url: "/items/cawan-sumpah.jpg",
        kind: "item",
        target_user_ids: [dmId],
        is_active: true,
      })
      .select("id")
      .single();
    expect(dmPrivateOther.error).toBeNull();

    const playerCannotSeeOther = await playerClient
      .from("campaign_handouts")
      .select("id")
      .eq("id", dmPrivateOther.data!.id);
    expect(playerCannotSeeOther.data).toEqual([]);

    const dmPrivatePlayer = await dmClient
      .from("campaign_handouts")
      .insert({
        campaign_id: campaignId,
        presented_by: dmId,
        title: "Visi Pribadi Player",
        subtitle: "Hanya kamu yang melihat ini",
        image_url: "/items/surat-segel-perak.jpg",
        kind: "item",
        target_user_ids: [playerId],
        is_active: true,
      })
      .select("id")
      .single();
    expect(dmPrivatePlayer.error).toBeNull();

    const playerCanSeeOwn = await playerClient
      .from("campaign_handouts")
      .select("id, title")
      .eq("id", dmPrivatePlayer.data!.id)
      .single();
    expect(playerCanSeeOwn.data?.title).toBe("Visi Pribadi Player");

    // 7. Targeted Party Rest RPC: resting only [char2] leaves wounded char1 untouched!
    const { data: char2 } = await dmClient
      .from("characters")
      .insert({
        owner_id: dmId,
        campaign_id: campaignId,
        name: "Bram Watcher",
        level: 3,
        species_slug: "dwarf",
        species_name: "Dwarf",
        class_slug: "cleric",
        class_name: "Cleric",
        background_slug: "acolyte",
        background_name: "Acolyte",
        hit_die: 8,
        hit_points_max: 24,
        hit_points_current: 8,
      })
      .select("id")
      .single();
    expect(char2?.id).toBeTruthy();

    // Wound playerChar back to 12 HP, then run targeted Long Rest ONLY on char2
    await playerClient
      .from("characters")
      .update({ hit_points_current: 12 })
      .eq("id", charId);

    const targetedRest = await dmClient.rpc("apply_party_rest", {
      p_campaign_id: campaignId,
      p_rest_type: "long",
      p_character_ids: [char2!.id],
    });
    expect(targetedRest.error).toBeNull();

    const [c1After, c2After] = await Promise.all([
      playerClient
        .from("characters")
        .select("hit_points_current")
        .eq("id", charId)
        .single(),
      dmClient
        .from("characters")
        .select("hit_points_current")
        .eq("id", char2!.id)
        .single(),
    ]);
    expect(c1After.data?.hit_points_current).toBe(12); // Untouched!
    expect(c2After.data?.hit_points_current).toBe(24); // Restored!

    // 8. Secret DC Isolation (skill_check_request_secrets) + DM roll_mode
    const illegalHiddenDc = await dmClient.from("skill_check_requests").insert({
      campaign_id: campaignId,
      target_user_id: playerId,
      requested_by: dmId,
      check_type: "skill",
      skill_key: "stealth",
      label: "Stealth",
      dc: 18,
      hide_dc: true,
      roll_mode: "disadvantage",
    });
    // Physical DB constraint prevents storing non-null dc in member-readable table when hide_dc = true
    expect(illegalHiddenDc.error).not.toBeNull();

    const validHiddenReq = await dmClient
      .from("skill_check_requests")
      .insert({
        campaign_id: campaignId,
        target_user_id: playerId,
        requested_by: dmId,
        check_type: "skill",
        skill_key: "stealth",
        label: "Stealth",
        dc: null,
        hide_dc: true,
        roll_mode: "disadvantage",
      })
      .select("id")
      .single();
    expect(validHiddenReq.error).toBeNull();

    const secretInsert = await dmClient
      .from("skill_check_request_secrets")
      .insert({
        request_id: validHiddenReq.data!.id,
        campaign_id: campaignId,
        secret_dc: 18,
      });
    expect(secretInsert.error).toBeNull();

    // Player sees roll_mode = 'disadvantage' and dc = null, and ZERO rows from secrets table!
    const playerReadReq = await playerClient
      .from("skill_check_requests")
      .select("dc, hide_dc, roll_mode")
      .eq("id", validHiddenReq.data!.id)
      .single();
    expect(playerReadReq.data).toEqual({
      dc: null,
      hide_dc: true,
      roll_mode: "disadvantage",
    });

    const playerReadSecrets = await playerClient
      .from("skill_check_request_secrets")
      .select("secret_dc")
      .eq("request_id", validHiddenReq.data!.id);
    expect(playerReadSecrets.data).toEqual([]);

    // 9. Long Rest 2024 restores ALL Hit Dice, 2014 restores half, and dead characters are skipped!
    const [c2024Res, c2014Res, deadRes] = await Promise.all([
      dmClient
        .from("characters")
        .insert({
          owner_id: dmId,
          campaign_id: campaignId,
          name: "Lyra 2024",
          ruleset_id: "dnd5e-2024",
          level: 5,
          hit_die: 8,
          hit_points_max: 35,
          hit_points_current: 15,
          hit_dice_used: 4,
        })
        .select("id")
        .single(),
      dmClient
        .from("characters")
        .insert({
          owner_id: dmId,
          campaign_id: campaignId,
          name: "Garrick 2014",
          ruleset_id: "dnd5e-2014",
          level: 5,
          hit_die: 10,
          hit_points_max: 42,
          hit_points_current: 20,
          hit_dice_used: 4,
        })
        .select("id")
        .single(),
      dmClient
        .from("characters")
        .insert({
          owner_id: dmId,
          campaign_id: campaignId,
          name: "Fallen Hero",
          ruleset_id: "dnd5e-2024",
          level: 5,
          hit_die: 10,
          hit_points_max: 40,
          hit_points_current: 0,
          death_save_failures: 3,
        })
        .select("id")
        .single(),
    ]);
    expect(c2024Res.error).toBeNull();
    expect(c2014Res.error).toBeNull();
    expect(deadRes.error).toBeNull();

    const rulesRest = await dmClient.rpc("apply_party_rest", {
      p_campaign_id: campaignId,
      p_rest_type: "long",
      p_character_ids: [c2024Res.data!.id, c2014Res.data!.id, deadRes.data!.id],
    });
    expect(rulesRest.error).toBeNull();
    const restPayload = rulesRest.data as {
      rested_count?: number;
      skipped_dead?: { id: string; name: string }[];
    };
    expect(restPayload.rested_count).toBe(2);
    expect(restPayload.skipped_dead?.map((d) => d.name)).toEqual(["Fallen Hero"]);

    const [after2024, after2014, afterDead] = await Promise.all([
      dmClient
        .from("characters")
        .select("hit_points_current, hit_dice_used")
        .eq("id", c2024Res.data!.id)
        .single(),
      dmClient
        .from("characters")
        .select("hit_points_current, hit_dice_used")
        .eq("id", c2014Res.data!.id)
        .single(),
      dmClient
        .from("characters")
        .select("hit_points_current, death_save_failures")
        .eq("id", deadRes.data!.id)
        .single(),
    ]);
    expect(after2024.data).toEqual({ hit_points_current: 35, hit_dice_used: 0 });
    expect(after2014.data).toEqual({ hit_points_current: 42, hit_dice_used: 2 });
    expect(afterDead.data).toEqual({ hit_points_current: 0, death_save_failures: 3 });
  });
});
