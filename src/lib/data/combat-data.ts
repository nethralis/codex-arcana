import "server-only";
import { requireAppShellData } from "./app-data";
import {
  getCachedSrdOfficialMonsters,
  getCachedSrdSpells,
} from "./srd-cache";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

function mergeAndSortMonsters(
  official: MonsterRow[],
  custom: MonsterRow[],
): MonsterRow[] {
  if (custom.length === 0) return official;
  return [...official, ...custom].sort((a, b) => {
    if (a.challenge_rating !== b.challenge_rating) {
      return a.challenge_rating - b.challenge_rating;
    }
    return a.name.localeCompare(b.name);
  });
}
import {
  computeAuthoritativePlayerAttack,
  sortCombatantsByInitiative,
} from "@/game/combat/engine";
import { resolveEncounterSessionNumber } from "@/game/combat/duel-rules";
import { countCharacterAmmunition } from "@/game/combat/official-rules";
import {
  extractCampaignSessionSummary,
  type CampaignSessionSummary,
} from "@/game/adventures/custom-story";
import type {
  CharacterRow,
  EncounterCombatantRow,
  EncounterRow,
  ItemCategory,
  MonsterRow,
  SpellRow,
} from "@/types/database";
import type { SkillCheckRequestView } from "./skill-checks-data";

export interface EncounterWithCombatants extends EncounterRow {
  combatants: EncounterCombatantRow[];
  /** Authoritative active turn combatant ID computed against the FULL sorted list (including hidden monsters) to prevent off-by-one turn mismatches for players. */
  activeTurnCombatantId?: string | null;
}

export interface PartyCombatWeapon {
  id: string;
  name: string;
  equipped: boolean;
  ranged: boolean;
  toHitBonus: number;
  damageDice: string;
  damageType: string;
}

export interface PartyCombatSpell {
  id: string;
  spellId: string;
  slug: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  rangeText: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  description: string;
  higherLevel: string | null;
}

export interface PartyCombatConsumable {
  id: string;
  name: string;
  quantity: number;
  description: string | null;
}

export interface PartyCombatCharacter {
  id: string;
  owner_id: string;
  name: string;
  level: number;
  class_name: string | null;
  species_slug: string | null;
  class_slug: string | null;
  portrait_path: string | null;
  appearance_config: CharacterRow["appearance_config"];
  armor_class: number;
  hit_points_max: number;
  hit_points_current: number;
  speed: number;
  dexScore: number;
  spellSlots: Record<string, { max: number; used: number }>;
  ammoCounts: { arrows: number; bolts: number };
  weapons: PartyCombatWeapon[];
  consumables: PartyCombatConsumable[];
  spells: PartyCombatSpell[];
  unarmedAttack: {
    weaponName: string;
    attackBonus: number;
    damageDice: string;
  };
}

export interface CombatAttackLogEntry {
  id: number;
  entity_id: string | null;
  summary: string;
  created_at: string;
}

export interface MonsterCompendiumData {
  monsters: MonsterRow[];
  spells: SpellRow[];
  userId: string;
  activeCampaignId: string | null;
  isDm: boolean;
  encounters: Pick<EncounterRow, "id" | "name" | "status">[];
}

export async function getMonsterCompendiumData(): Promise<MonsterCompendiumData> {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();
  const activeCamp = shell.activeCampaign;
  const isDm = activeCamp?.myRole === "dm";

  const [officialMonsters, customMonstersRes, spells, encountersRes] =
    await Promise.all([
      getCachedSrdOfficialMonsters(),
      supabase
        .from("monsters")
        .select("*")
        .eq("owner_id", shell.userId)
        .order("challenge_rating", { ascending: true })
        .order("name", { ascending: true }),
      getCachedSrdSpells(),
      activeCamp && isDm
        ? supabase
            .from("encounters")
            .select("id, name, status")
            .eq("campaign_id", activeCamp.id)
            .order("updated_at", { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);

  return {
    monsters: mergeAndSortMonsters(
      officialMonsters,
      customMonstersRes.data ?? [],
    ),
    spells,
    userId: shell.userId,
    activeCampaignId: activeCamp?.id ?? null,
    isDm,
    encounters: encountersRes.data ?? [],
  };
}

export interface CombatWorkspaceData {
  userId: string;
  activeCampaignId: string | null;
  activeCampaignName: string | null;
  activeCampaignRulesetId: string;
  activeCampaignWorldMapPath: string | null;
  isDm: boolean;
  activeSessionNumber: number;
  storySessions: CampaignSessionSummary[];
  ownedCharacterIds: string[];
  partyCharacters: PartyCombatCharacter[];
  monsters: MonsterRow[];
  encounters: EncounterWithCombatants[];
  combatLogs: CombatAttackLogEntry[];
  skillCheckRequests: SkillCheckRequestView[];
}

export async function getCombatWorkspaceData(): Promise<CombatWorkspaceData> {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();
  const activeCamp = shell.activeCampaign;

  const [officialMonsters, customMonstersRes] = await Promise.all([
    getCachedSrdOfficialMonsters(),
    supabase
      .from("monsters")
      .select("*")
      .eq("owner_id", shell.userId)
      .order("challenge_rating", { ascending: true })
      .order("name", { ascending: true }),
  ]);
  const monsters = mergeAndSortMonsters(
    officialMonsters,
    customMonstersRes.data ?? [],
  );

  if (!activeCamp) {
    return {
      userId: shell.profile.id,
      activeCampaignId: null,
      activeCampaignName: null,
      activeCampaignRulesetId: shell.profile.preferred_ruleset_id,
      activeCampaignWorldMapPath: null,
      isDm: false,
      activeSessionNumber: 1,
      storySessions: [{ sessionNumber: 1, title: "Sesi 1", status: "active" }],
      ownedCharacterIds: [],
      partyCharacters: [],
      monsters: monsters ?? [],
      encounters: [],
      combatLogs: [],
      skillCheckRequests: [],
    };
  }

  const admin = createAdminSupabaseClient();
  const [encRes, membersRes, campCharsRes, logsRes, storySessionRes] = await Promise.all([
    supabase
      .from("encounters")
      .select("*")
      .eq("campaign_id", activeCamp.id)
      .order("updated_at", { ascending: false }),
    admin
      .from("campaign_members")
      .select("user_id, character_id")
      .eq("campaign_id", activeCamp.id),
    admin
      .from("characters")
      .select(
        "id, owner_id, name, level, class_name, species_slug, class_slug, portrait_path, appearance_config, armor_class, hit_points_max, hit_points_current, speed, spell_slots",
      )
      .eq("campaign_id", activeCamp.id)
      .order("name"),
    supabase
      .from("activity_log")
      .select("id, entity_id, summary, created_at")
      .eq("campaign_id", activeCamp.id)
      .eq("verb", "combat.attack")
      .order("created_at", { ascending: false })
      .limit(12),
    admin
      .from("campaign_stories")
      .select("story_data")
      .eq("campaign_id", activeCamp.id)
      .maybeSingle(),
  ]);

  const sessionMeta = extractCampaignSessionSummary(
    storySessionRes.data?.story_data ?? null,
  );

  const rawEncounters = encRes.data ?? [];
  const membersList = membersRes.data ?? [];
  const campChars = campCharsRes.data ?? [];
  const campCharIdSet = new Set(campChars.map((c) => c.id));
  const extraLinkedCharIds = membersList
    .map((m) => m.character_id)
    .filter((id): id is string => typeof id === "string" && !campCharIdSet.has(id));

  const extraCharsRes =
    extraLinkedCharIds.length > 0
      ? await admin
          .from("characters")
          .select(
            "id, owner_id, name, level, class_name, species_slug, class_slug, portrait_path, appearance_config, armor_class, hit_points_max, hit_points_current, speed, spell_slots",
          )
          .in("id", extraLinkedCharIds)
      : { data: [] as typeof campChars };

  const rawParty = [...campChars, ...(extraCharsRes.data ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const myLinkedCharId =
    membersList.find((m) => m.user_id === shell.profile.id)?.character_id ?? null;

  const [combatantsRes, abilRes, weaponsRes, charSpellsRes, srdSpells] =
    await Promise.all([
      rawEncounters.length > 0
        ? supabase
            .from("encounter_combatants")
            .select("*")
            .in(
              "encounter_id",
              rawEncounters.map((e) => e.id),
            )
        : Promise.resolve({ data: [] as EncounterCombatantRow[] }),
      rawParty.length > 0
        ? admin
            .from("character_abilities")
            .select("character_id, str, dex")
            .in(
              "character_id",
              rawParty.map((c) => c.id),
            )
        : Promise.resolve({
            data: [] as { character_id: string; str: number; dex: number }[],
          }),
      rawParty.length > 0
        ? admin
            .from("character_inventory")
            .select(
              "id, character_id, name, category, quantity, equipped, damage_dice, damage_type, weapon_finesse, weapon_ranged, magic_bonus, description",
            )
            .in(
              "character_id",
              rawParty.map((c) => c.id),
            )
        : Promise.resolve({
            data: [] as {
              id: string;
              character_id: string;
              name: string;
              category: ItemCategory;
              quantity: number;
              equipped: boolean;
              damage_dice: string | null;
              damage_type: string | null;
              weapon_finesse: boolean;
              weapon_ranged: boolean;
              magic_bonus: number;
              description: string | null;
            }[],
          }),
      rawParty.length > 0
        ? admin
            .from("character_spells")
            .select("id, character_id, spell_id")
            .in(
              "character_id",
              rawParty.map((c) => c.id),
            )
            .limit(200)
        : Promise.resolve({
            data: [] as { id: string; character_id: string; spell_id: string }[],
          }),
      rawParty.length > 0 ? getCachedSrdSpells() : Promise.resolve([]),
    ]);

  const spellById = new Map(srdSpells.map((s) => [s.id, s]));
  const spellsByChar = new Map<string, PartyCombatSpell[]>();
  for (const cs of charSpellsRes.data ?? []) {
    const sp = spellById.get(cs.spell_id);
    if (!sp) continue;
    const arr = spellsByChar.get(cs.character_id) ?? [];
    arr.push({
      id: cs.id,
      spellId: sp.id,
      slug: sp.slug,
      name: sp.name,
      level: sp.level,
      school: String(sp.school),
      castingTime: sp.casting_time,
      rangeText: sp.range_text,
      duration: sp.duration,
      concentration: sp.concentration,
      ritual: sp.ritual,
      description: sp.description,
      higherLevel: sp.higher_level,
    });
    spellsByChar.set(cs.character_id, arr);
  }

  const abilMap = new Map(
    (abilRes.data ?? []).map((a) => [a.character_id, { str: a.str, dex: a.dex }]),
  );
  const normalizedInvRows = (weaponsRes.data ?? []).map((w) => ({
    ...w,
    description: w.description ?? null,
  }));
  const weaponsByChar = new Map<string, typeof normalizedInvRows>();
  for (const w of normalizedInvRows) {
    const arr = weaponsByChar.get(w.character_id) ?? [];
    arr.push(w);
    weaponsByChar.set(w.character_id, arr);
  }

  const partyCharacters: PartyCombatCharacter[] = rawParty.map((c) => {
    const scores = abilMap.get(c.id) ?? { str: 10, dex: 10 };
    const charInv = weaponsByChar.get(c.id) ?? [];
    const ammoCounts = {
      arrows: countCharacterAmmunition(charInv, "arrows"),
      bolts: countCharacterAmmunition(charInv, "bolts"),
    };
    const charWeapons: PartyCombatWeapon[] = charInv
      .filter(
        (w) =>
          w.category === "weapon" &&
          Boolean(w.damage_dice && w.damage_dice.trim().length > 0),
      )
      .map((w) => {
        const computed = computeAuthoritativePlayerAttack({
          level: c.level,
          classSlug: c.class_slug,
          abilities: scores,
          weapon: {
            name: w.name,
            damageDice: w.damage_dice!,
            damageType: w.damage_type ?? "slashing",
            finesse: w.weapon_finesse,
            ranged: w.weapon_ranged,
            magicBonus: w.magic_bonus,
          },
        });
        return {
          id: w.id,
          name: w.name,
          equipped: w.equipped,
          ranged: Boolean(w.weapon_ranged),
          toHitBonus: computed.attackBonus,
          damageDice: computed.damageDice,
          damageType: w.damage_type ?? "slashing",
        };
      });

    const unarmedAttack = computeAuthoritativePlayerAttack({
      level: c.level,
      classSlug: c.class_slug,
      abilities: scores,
      weapon: null,
    });

    const charConsumables: PartyCombatConsumable[] = charInv
      .filter((it) => it.category === "consumable" && it.quantity > 0)
      .map((it) => ({
        id: it.id,
        name: it.name,
        quantity: it.quantity,
        description: it.description ?? null,
      }));

    return {
      ...c,
      dexScore: scores.dex,
      spellSlots:
        (c.spell_slots as unknown as Record<string, { max: number; used: number }>) ??
        {},
      ammoCounts,
      weapons: charWeapons,
      consumables: charConsumables,
      spells: (spellsByChar.get(c.id) ?? []).sort(
        (a, b) => a.level - b.level || a.name.localeCompare(b.name),
      ),
      unarmedAttack,
    };
  });

  const combByEnc = new Map<string, EncounterCombatantRow[]>();
  for (const row of combatantsRes.data ?? []) {
    const list = combByEnc.get(row.encounter_id) ?? [];
    list.push(row);
    combByEnc.set(row.encounter_id, list);
  }

  // Authoritatively compute activeTurnCombatantId from FULL encounter_combatants (including is_hidden)
  // so players never suffer an off-by-one turn mismatch when a hidden monster precedes them in initiative!
  const activeTurnIdByEnc = new Map<string, string | null>();
  if (rawEncounters.length > 0) {
    const admin = createAdminSupabaseClient();
    const { data: fullCombs } = await admin
      .from("encounter_combatants")
      .select("id, encounter_id, initiative, dex_tiebreaker, kind, name")
      .in(
        "encounter_id",
        rawEncounters.map((e) => e.id),
      );
    const fullByEnc = new Map<
      string,
      Array<{
        id: string;
        initiative: number;
        dexTiebreaker: number;
        kind: EncounterCombatantRow["kind"];
        name: string;
      }>
    >();
    for (const row of fullCombs ?? []) {
      const arr = fullByEnc.get(row.encounter_id) ?? [];
      arr.push({
        id: row.id,
        initiative: row.initiative,
        dexTiebreaker: row.dex_tiebreaker,
        kind: row.kind,
        name: row.name,
      });
      fullByEnc.set(row.encounter_id, arr);
    }
    for (const enc of rawEncounters) {
      const fullSorted = sortCombatantsByInitiative(fullByEnc.get(enc.id) ?? []);
      const idx = Math.min(enc.active_turn_index, Math.max(0, fullSorted.length - 1));
      activeTurnIdByEnc.set(enc.id, fullSorted[idx]?.id ?? null);
    }
  }

  const encounters: EncounterWithCombatants[] = rawEncounters.map((enc) => {
    const sorted = sortCombatantsByInitiative(
      (combByEnc.get(enc.id) ?? []).map((c) => ({
        ...c,
        dexTiebreaker: c.dex_tiebreaker,
      })),
    );
    return {
      ...enc,
      session_number: resolveEncounterSessionNumber(enc),
      combatants: sorted,
      activeTurnCombatantId: activeTurnIdByEnc.get(enc.id) ?? null,
    };
  });

  return {
    userId: shell.profile.id,
    activeCampaignId: activeCamp.id,
    activeCampaignName: activeCamp.name,
    activeCampaignRulesetId: activeCamp.ruleset_id,
    activeCampaignWorldMapPath: activeCamp.world_map_path ?? null,
    isDm: activeCamp.myRole === "dm",
    activeSessionNumber: sessionMeta.activeSessionNumber,
    storySessions: sessionMeta.sessions,
    ownedCharacterIds: Array.from(
      new Set([
        ...partyCharacters
          .filter((c) => c.owner_id === shell.profile.id)
          .map((c) => c.id),
        ...(myLinkedCharId ? [myLinkedCharId] : []),
      ]),
    ),
    partyCharacters,
    monsters: monsters ?? [],
    encounters,
    combatLogs: logsRes.data ?? [],
    skillCheckRequests: shell.skillCheckRequests,
  };
}
