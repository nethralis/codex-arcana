import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ADVENTURE_PACKS } from "@/game/adventures/packs";
import {
  PrintablesClient,
  type PrintableCharacterSummary,
  type PrintableMapAsset,
} from "./printables-client";

export const metadata: Metadata = {
  title: "Unduh & Cetak Aset",
};

export default async function PrintablesPage() {
  const shell = await requireAppShellData();
  const supabase = await createServerSupabaseClient();

  const { data: myCharacters } = await supabase
    .from("characters")
    .select("*")
    .eq("owner_id", shell.userId)
    .order("updated_at", { ascending: false });

  const charList = myCharacters ?? [];
  const charIds = charList.map((c) => c.id);

  const [abilsRes, skillsRes, invRes, spellsRes] = await Promise.all([
    charIds.length > 0
      ? supabase
          .from("character_abilities")
          .select("character_id, str, dex, con, int, wis, cha")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as {
            character_id: string;
            str: number;
            dex: number;
            con: number;
            int: number;
            wis: number;
            cha: number;
          }[],
        }),
    charIds.length > 0
      ? supabase
          .from("character_skills")
          .select("character_id, skill_key, proficiency")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as {
            character_id: string;
            skill_key: string;
            proficiency: string;
          }[],
        }),
    charIds.length > 0
      ? supabase
          .from("character_inventory")
          .select("character_id, name, quantity")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as { character_id: string; name: string; quantity: number }[],
        }),
    charIds.length > 0
      ? supabase
          .from("character_spells")
          .select("character_id, spells(name)")
          .in("character_id", charIds)
      : Promise.resolve({
          data: [] as {
            character_id: string;
            spells: { name: string } | null;
          }[],
        }),
  ]);

  const abilByChar = new Map(
    (abilsRes.data ?? []).map((a) => [a.character_id, a]),
  );
  const skillsByChar = new Map<string, string[]>();
  for (const sk of skillsRes.data ?? []) {
    if (sk.proficiency !== "none") {
      const arr = skillsByChar.get(sk.character_id) ?? [];
      arr.push(
        sk.skill_key
          .split("_")
          .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ""))
          .join(" "),
      );
      skillsByChar.set(sk.character_id, arr);
    }
  }
  const invByChar = new Map<string, string[]>();
  for (const it of invRes.data ?? []) {
    const arr = invByChar.get(it.character_id) ?? [];
    arr.push(it.quantity > 1 ? `${it.name} ×${it.quantity}` : it.name);
    invByChar.set(it.character_id, arr);
  }
  const spellsByChar = new Map<string, string[]>();
  for (const sp of spellsRes.data ?? []) {
    const sName = sp.spells?.name;
    if (sName) {
      const arr = spellsByChar.get(sp.character_id) ?? [];
      arr.push(sName);
      spellsByChar.set(sp.character_id, arr);
    }
  }

  // Built-in Adventure Pack maps + any custom campaign maps uploaded by DM
  const builtInMaps: PrintableMapAsset[] = ADVENTURE_PACKS.map((pack) => ({
    id: `pack-${pack.id}`,
    title: pack.setting,
    subtitle: `${pack.title} · ${pack.levelRange}`,
    description: pack.hookSummary,
    imageUrl: pack.worldMapPath,
    filename: `peta-${pack.id}.jpg`,
    sourceLabel: "Peta Bawaan",
    locations: pack.locations.map((l) => l.name),
  }));

  const seenUrls = new Set(builtInMaps.map((m) => m.imageUrl));
  const customMaps: PrintableMapAsset[] = [];
  for (const camp of shell.campaigns) {
    if (camp.world_map_path && !seenUrls.has(camp.world_map_path)) {
      seenUrls.add(camp.world_map_path);
      const slug = camp.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      customMaps.push({
        id: `camp-${camp.id}`,
        title: camp.setting || camp.name,
        subtitle: `Campaign: ${camp.name}`,
        description:
          camp.description || "Peta kustom yang diunggah untuk campaign ini.",
        imageUrl: camp.world_map_path,
        filename: `peta-${slug || "campaign"}.png`,
        sourceLabel: "Peta Campaign Kustom",
        locations: [],
      });
    }
  }

  const characters: PrintableCharacterSummary[] = charList.map((c) => {
    const ab = abilByChar.get(c.id);
    return {
      id: c.id,
      name: c.name,
      level: c.level,
      speciesName: c.species_name,
      speciesSlug: c.species_slug,
      className: c.class_name,
      classSlug: c.class_slug,
      subclassName: c.subclass_name,
      backgroundName: c.background_name,
      alignment: c.alignment,
      genderPresentation: c.gender_presentation,
      portraitPath: c.portrait_path,
      appearanceConfig: c.appearance_config,
      armorClass: c.armor_class,
      hpCurrent: c.hit_points_current,
      hpMax: c.hit_points_max,
      speed: c.speed,
      languages: c.languages,
      abilities: ab
        ? {
            str: ab.str,
            dex: ab.dex,
            con: ab.con,
            int: ab.int,
            wis: ab.wis,
            cha: ab.cha,
          }
        : null,
      proficientSkills: skillsByChar.get(c.id) ?? [],
      equipmentNames: invByChar.get(c.id) ?? [],
      spellNames: spellsByChar.get(c.id) ?? [],
    };
  });

  return (
    <PrintablesClient
      maps={[...customMaps, ...builtInMaps]}
      characters={characters}
    />
  );
}
