import "server-only";
import { notFound, redirect } from "next/navigation";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
  getCachedServerUser,
} from "@/lib/supabase/server";
import {
  getCachedSrdBackgrounds,
  getCachedSrdClasses,
  getCachedSrdItems,
  getCachedSrdSpecies,
  getCachedSrdSpells,
  getCachedSrdSubclasses,
} from "@/lib/data/srd-cache";
import type {
  BackgroundRow,
  CharacterAbilitiesRow,
  CharacterFeatureRow,
  CharacterInventoryRow,
  CharacterRow,
  CharacterSkillRow,
  CharacterSpellRow,
  ClassRow,
  ItemRow,
  SpeciesRow,
  SpellRow,
  SubclassRow,
} from "@/types/database";

export interface CharacterBuilderCompendium {
  rulesetId: string;
  species: SpeciesRow[];
  classes: ClassRow[];
  subclasses: SubclassRow[];
  backgrounds: BackgroundRow[];
  items: ItemRow[];
  spells: SpellRow[];
}

export async function getCharacterBuilderCompendium(
  rulesetId = "dnd5e-2024",
): Promise<CharacterBuilderCompendium> {
  // Fall back to dnd5e-2024 SRD catalog if 2014 doesn't have separate rows seeded yet
  const targetRuleset = "dnd5e-2024";

  const [species, classes, subclasses, backgrounds, items, spells] =
    await Promise.all([
      getCachedSrdSpecies(targetRuleset),
      getCachedSrdClasses(targetRuleset),
      getCachedSrdSubclasses(targetRuleset),
      getCachedSrdBackgrounds(targetRuleset),
      getCachedSrdItems(targetRuleset),
      getCachedSrdSpells(targetRuleset),
    ]);

  return {
    rulesetId,
    species,
    classes,
    subclasses,
    backgrounds,
    items,
    spells,
  };
}

export interface CharacterSpellWithDetail extends CharacterSpellRow {
  spell: SpellRow;
}

export interface CharacterActivityEntry {
  id: number;
  verb: string;
  category: "combat" | "item";
  summary: string;
  created_at: string;
}

export interface FullCharacterSheetData {
  character: CharacterRow;
  isOwner: boolean;
  isCampaignDm: boolean;
  hasActiveCombat: boolean;
  abilities: CharacterAbilitiesRow;
  skills: CharacterSkillRow[];
  features: CharacterFeatureRow[];
  inventory: CharacterInventoryRow[];
  spells: CharacterSpellWithDetail[];
  activityLogs: CharacterActivityEntry[];
  privateNotes: string | null;
  compendiumItems: ItemRow[];
  compendiumSpells: SpellRow[];
}

export async function getFullCharacterSheetData(
  characterId: string,
): Promise<FullCharacterSheetData> {
  const [supabase, user] = await Promise.all([
    createServerSupabaseClient(),
    getCachedServerUser(),
  ]);
  if (!user) redirect("/login");

  const { data: character } = await supabase
    .from("characters")
    .select("*")
    .eq("id", characterId)
    .maybeSingle();

  if (!character) {
    notFound();
  }

  const isOwner = character.owner_id === user.id;

  let isCampaignDm = false;
  if (character.campaign_id) {
    const { data: dmRow } = await supabase
      .from("campaign_members")
      .select("role")
      .eq("campaign_id", character.campaign_id)
      .eq("user_id", user.id)
      .maybeSingle();
    isCampaignDm = dmRow?.role === "dm";
  }

  const admin = createAdminSupabaseClient();
  const [
    abilitiesRes,
    skillsRes,
    featuresRes,
    inventoryRes,
    charSpellsRes,
    notesRes,
    compItemsRes,
    compSpellsRes,
    directLogsRes,
    campaignLogsRes,
    activeCombatRes,
  ] = await Promise.all([
    supabase
      .from("character_abilities")
      .select("*")
      .eq("character_id", characterId)
      .maybeSingle(),
    supabase
      .from("character_skills")
      .select("*")
      .eq("character_id", characterId),
    supabase
      .from("character_features")
      .select("*")
      .eq("character_id", characterId)
      .order("level_gained", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("character_inventory")
      .select("*")
      .eq("character_id", characterId)
      .order("equipped", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("character_spells")
      .select("*")
      .eq("character_id", characterId),
    isOwner
      ? supabase
          .from("character_private_notes")
          .select("notes")
          .eq("character_id", characterId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    getCachedSrdItems(),
    getCachedSrdSpells(),
    admin
      .from("activity_log")
      .select("id, verb, summary, created_at")
      .eq("entity_type", "character")
      .eq("entity_id", characterId)
      .order("created_at", { ascending: false })
      .limit(60),
    character.campaign_id
      ? admin
          .from("activity_log")
          .select("id, verb, summary, created_at")
          .eq("campaign_id", character.campaign_id)
          .eq("entity_type", "encounter")
          .eq("visibility", "party")
          .ilike("summary", `%${character.name}%`)
          .order("created_at", { ascending: false })
          .limit(40)
      : Promise.resolve({
          data: [] as { id: number; verb: string; summary: string; created_at: string }[],
        }),
    character.campaign_id
      ? admin
          .from("encounters")
          .select("id")
          .eq("campaign_id", character.campaign_id)
          .eq("status", "active")
          .limit(1)
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);

  const seenLogKeys = new Set<string>();
  const rawCombinedLogs = [
    ...(directLogsRes.data ?? []),
    ...(campaignLogsRes.data ?? []),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const activityLogs: CharacterActivityEntry[] = [];
  for (const row of rawCombinedLogs) {
    // Deduplicate direct character log vs campaign encounter log created in the same second
    const timeKey = row.created_at.slice(0, 19);
    const dedupeKey = `${timeKey}:${row.summary.slice(0, 28).toLowerCase()}`;
    if (seenLogKeys.has(dedupeKey)) continue;
    seenLogKeys.add(dedupeKey);
    const isItem =
      row.verb.includes("item") ||
      /\b(memakai|membuka|amunisi|bolts?|arrows?|potion)\b/i.test(row.summary);
    activityLogs.push({
      id: row.id,
      verb: row.verb,
      category: isItem ? "item" : "combat",
      summary: row.summary,
      created_at: row.created_at,
    });
    if (activityLogs.length >= 60) break;
  }

  const allSpells = compSpellsRes;
  const spellById = new Map(allSpells.map((s) => [s.id, s]));

  const joinedSpells: CharacterSpellWithDetail[] = (charSpellsRes.data ?? [])
    .map((cs) => {
      const spell = spellById.get(cs.spell_id);
      if (!spell) return null;
      return { ...cs, spell };
    })
    .filter((entry): entry is CharacterSpellWithDetail => entry !== null)
    .sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name));

  const abilities: CharacterAbilitiesRow = abilitiesRes.data ?? {
    character_id: characterId,
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    wis: 10,
    cha: 10,
    updated_at: character.updated_at,
  };

  return {
    character,
    isOwner,
    isCampaignDm,
    hasActiveCombat: (activeCombatRes.data?.length ?? 0) > 0,
    abilities,
    skills: skillsRes.data ?? [],
    features: featuresRes.data ?? [],
    inventory: inventoryRes.data ?? [],
    spells: joinedSpells,
    activityLogs,
    privateNotes: isOwner ? (notesRes.data?.notes ?? "") : null,
    compendiumItems: compItemsRes,
    compendiumSpells: allSpells,
  };
}

export interface SpellbookPageData {
  spells: SpellRow[];
  favoriteSpellIds: string[];
  myCharacters: (Pick<
    CharacterRow,
    "id" | "name" | "class_name" | "class_slug" | "level"
  > & { isPartyCharacter?: boolean })[];
  characterSpellPairs: { character_id: string; spell_id: string }[];
  isDm: boolean;
}

export async function getSpellbookPageData(): Promise<SpellbookPageData> {
  const [supabase, user] = await Promise.all([
    createServerSupabaseClient(),
    getCachedServerUser(),
  ]);
  if (!user) redirect("/login");

  const admin = createAdminSupabaseClient();

  const [spells, favsRes, charsRes, dmMembershipsRes] = await Promise.all([
    getCachedSrdSpells(),
    supabase
      .from("user_favorite_spells")
      .select("spell_id")
      .eq("user_id", user.id),
    supabase
      .from("characters")
      .select("id, name, class_name, class_slug, level")
      .eq("owner_id", user.id)
      .order("name"),
    admin
      .from("campaign_members")
      .select("campaign_id")
      .eq("user_id", user.id)
      .eq("role", "dm"),
  ]);

  const dmCampaignIds = (dmMembershipsRes.data ?? []).map((m) => m.campaign_id);
  const isDm = dmCampaignIds.length > 0;

  const ownChars = (charsRes.data ?? []).map((c) => ({
    ...c,
    isPartyCharacter: false,
  }));
  const seenCharIds = new Set(ownChars.map((c) => c.id));
  const combinedChars = [...ownChars];

  // Allow DM to grant any Spell (including Homebrew Spells!) directly to party characters
  if (dmCampaignIds.length > 0) {
    const { data: partyChars } = await admin
      .from("characters")
      .select("id, name, class_name, class_slug, level")
      .in("campaign_id", dmCampaignIds)
      .order("name");
    for (const pc of partyChars ?? []) {
      if (!seenCharIds.has(pc.id)) {
        seenCharIds.add(pc.id);
        combinedChars.push({ ...pc, isPartyCharacter: true });
      }
    }
  }

  let charSpellPairs: { character_id: string; spell_id: string }[] = [];
  if (combinedChars.length > 0) {
    const { data } = await admin
      .from("character_spells")
      .select("character_id, spell_id")
      .in(
        "character_id",
        combinedChars.map((c) => c.id),
      );
    charSpellPairs = data ?? [];
  }

  return {
    spells,
    favoriteSpellIds: (favsRes.data ?? []).map((f) => f.spell_id),
    myCharacters: combinedChars,
    characterSpellPairs: charSpellPairs,
    isDm,
  };
}
