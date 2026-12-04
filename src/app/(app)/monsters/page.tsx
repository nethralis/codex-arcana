import type { Metadata } from "next";
import { getMonsterCompendiumData } from "@/lib/data/combat-data";
import { MonsterCompendium } from "@/components/monsters/monster-compendium";

export const metadata: Metadata = {
  title: "Bestiarium Monster",
};

export default async function MonstersPage() {
  const data = await getMonsterCompendiumData();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <MonsterCompendium data={data} showHeader />
    </div>
  );
}
