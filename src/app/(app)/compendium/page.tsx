import type { Metadata } from "next";
import { requireAppShellData } from "@/lib/data/app-data";
import { getSpellbookPageData } from "@/lib/data/character-data";
import { getMonsterCompendiumData } from "@/lib/data/combat-data";
import { getCachedSrdItems } from "@/lib/data/srd-cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isRulesetId, type RulesetId } from "@/game/rulesets";
import { CompendiumClient } from "@/components/compendium/compendium-client";

export const metadata: Metadata = {
  title: "Kompendium",
};

export default async function CompendiumPage() {
  const [shell, spellbookData] = await Promise.all([
    requireAppShellData(),
    getSpellbookPageData(),
  ]);
  const canViewMonsters =
    !shell.activeCampaign || shell.activeCampaign.myRole === "dm";
  const supabase = await createServerSupabaseClient();
  const [monsterData, { data: sources }, items] = await Promise.all([
    canViewMonsters ? getMonsterCompendiumData() : Promise.resolve(null),
    supabase
      .from("content_sources")
      .select("*")
      .order("is_official", { ascending: false }),
    getCachedSrdItems(),
  ]);

  const rawRuleset =
    shell.activeCampaign?.ruleset_id ?? shell.profile.preferred_ruleset_id;
  const rulesetId: RulesetId = isRulesetId(rawRuleset)
    ? rawRuleset
    : "dnd5e-2024";

  return (
    <CompendiumClient
      rulesetId={rulesetId}
      spellbookData={spellbookData}
      monsterData={monsterData}
      canViewMonsters={canViewMonsters}
      items={items ?? []}
      sources={sources ?? []}
    />
  );
}
