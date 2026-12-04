import type { Metadata } from "next";
import { getFullCharacterSheetData } from "@/lib/data/character-data";
import { PrintableCharacterSheet } from "./printable-character-sheet";

export const metadata: Metadata = {
  title: "Cetak Lembar Karakter",
};

export default async function CharacterPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sheet = await getFullCharacterSheetData(id);
  return <PrintableCharacterSheet sheet={sheet} />;
}
