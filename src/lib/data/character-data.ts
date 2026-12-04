import "server-only";
import { notFound, redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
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
  const supabase = await createServerSupabaseClient();
  // Fall back to dnd5e-2024 SRD catalog if 2014 doesn't have separate rows seeded yet
  const targetRuleset = "dnd5e-2024";

  const [speciesRes, classesRes, subclassesRes, backgroundsRes, itemsRes, spellsRes] =
    await Promise.all([
      supabase
        .from("species")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("name"),
      supabase
        .from("classes")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("name"),
      supabase
        .from("subclasses")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("name"),
      supabase
        .from("backgrounds")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("name"),
      supabase
        .from("items")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("category")
        .order("name"),
      supabase
        .from("spells")
        .select("*")
        .eq("ruleset_id", targetRuleset)
        .order("level")
        .order("name"),
    ]);

  return {
    rulesetId,
    species: speciesRes.data ?? [],
    classes: classesRes.data ?? [],
    subclasses: subclassesRes.data ?? [],
    backgrounds: backgroundsRes.data ?? [],
    items: itemsRes.data ?? [],
    spells: spellsRes.data ?? [],
  };
}

export interface CharacterSpellWithDetail extends CharacterSpellRow {
  spell: SpellRow;
}

export interface FullCharacterSheetData {
  character: CharacterRow;
  isOwner: boolean;
  isCampaignDm: boolean;
  abilities: CharacterAbilitiesRow;
  skills: CharacterSkillRow[];
  features: CharacterFeatureRow[];
  inventory: CharacterInventoryRow[];
  spells: CharacterSpellWithDetail[];
  privateNotes: string | null;
  compendiumItems: ItemRow[];
  compendiumSpells: SpellRow[];
}

export async function getFullCharacterSheetData(
  characterId: string,
): Promise<FullCharacterSheetData> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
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

  const [
    abilitiesRes,
    skillsRes,
    featuresRes,
    inventoryRes,
    charSpellsRes,
    notesRes,
    compItemsRes,
    compSpellsRes,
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
    supabase.from("items").select("*").order("category").order("name"),
    supabase.from("spells").select("*").order("level").order("name"),
  ]);

  const allSpells = compSpellsRes.data ?? [];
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
    abilities,
    skills: skillsRes.data ?? [],
    features: featuresRes.data ?? [],
    inventory: inventoryRes.data ?? [],
    spells: joinedSpells,
    privateNotes: isOwner ? (notesRes.data?.notes ?? "") : null,
    compendiumItems: compItemsRes.data ?? [],
    compendiumSpells: allSpells,
  };
}

export interface SpellbookPageData {
  spells: SpellRow[];
  favoriteSpellIds: string[];
  myCharacters: Pick<
    CharacterRow,
    "id" | "name" | "class_name" | "class_slug" | "level"
  >[];
  characterSpellPairs: { character_id: string; spell_id: string }[];
}

export async function getSpellbookPageData(): Promise<SpellbookPageData> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [spellsRes, favsRes, charsRes] = await Promise.all([
    supabase.from("spells").select("*").order("level").order("name"),
    supabase
      .from("user_favorite_spells")
      .select("spell_id")
      .eq("user_id", user.id),
    supabase
      .from("characters")
      .select("id, name, class_name, class_slug, level")
      .eq("owner_id", user.id)
      .order("name"),
  ]);

  const myChars = charsRes.data ?? [];
  let charSpellPairs: { character_id: string; spell_id: string }[] = [];
  if (myChars.length > 0) {
    const { data } = await supabase
      .from("character_spells")
      .select("character_id, spell_id")
      .in(
        "character_id",
        myChars.map((c) => c.id),
      );
    charSpellPairs = data ?? [];
  }

  return {
    spells: spellsRes.data ?? [],
    favoriteSpellIds: (favsRes.data ?? []).map((f) => f.spell_id),
    myCharacters: myChars,
    characterSpellPairs: charSpellPairs,
  };
}
