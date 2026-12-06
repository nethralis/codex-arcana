import { describe, expect, it } from "vitest";
import {
  BULK_BIOME_PRESETS,
  formatAssetTitleFromFilename,
} from "@/lib/media/image-upload";

describe("v1.22.0.1 — Image Upload & Bulk Galeri Aset Helpers", () => {
  it("formats raw image filenames into neat title-cased asset names", () => {
    expect(formatAssetTitleFromFilename("hutan_berkabut-01_topdown.png")).toBe(
      "Hutan Berkabut 01 Topdown",
    );
    expect(formatAssetTitleFromFilename("tavernLanternInn.webp")).toBe(
      "Tavern Lantern Inn",
    );
    expect(formatAssetTitleFromFilename("   .jpg")).toBe("Aset Kustom");
  });

  it("exposes standard biome presets for bulk gallery upload", () => {
    expect(BULK_BIOME_PRESETS).toContain("Dungeon");
    expect(BULK_BIOME_PRESETS).toContain("Hutan");
    expect(BULK_BIOME_PRESETS).toContain("Kota");
    expect(BULK_BIOME_PRESETS).toContain("Tavern");
  });
});
