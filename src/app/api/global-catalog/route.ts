import { NextResponse } from "next/server";
import { getCachedServerUser } from "@/lib/supabase/server";
import { getGlobalAssetsCatalog } from "@/lib/data/dev-studio-data";

export const dynamic = "force-dynamic";

/**
 * Lightweight live global asset feed for DM StoryAssetPicker & Galeri Aset.
 * Reflects Dev Studio (/admin) uploads, renames, category moves, & deletions instantly!
 */
export async function GET() {
  const user = await getCachedServerUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const assets = await getGlobalAssetsCatalog();
  return NextResponse.json(
    { assets },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
