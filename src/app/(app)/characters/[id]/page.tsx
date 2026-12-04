import type { Metadata } from "next";
import { getFullCharacterSheetData } from "@/lib/data/character-data";
import { CharacterSheetClient } from "./character-sheet-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await getFullCharacterSheetData(id);
  return { title: data.character.name };
}

export default async function CharacterSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sheetData = await getFullCharacterSheetData(id);
  return <CharacterSheetClient sheet={sheetData} />;
}
