import type { Metadata } from "next";
import { getSpellbookPageData } from "@/lib/data/character-data";
import { SpellbookBrowser } from "@/components/spells/spellbook-browser";

export const metadata: Metadata = {
  title: "Kitab Sihir",
};

export default async function SpellsPage() {
  const data = await getSpellbookPageData();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <SpellbookBrowser data={data} showHeader />
    </div>
  );
}
