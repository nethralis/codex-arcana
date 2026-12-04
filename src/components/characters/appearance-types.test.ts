import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  RPG_PORTRAIT_PRESETS,
  getPortraitsForSpecies,
  resolvePresetPortraitPath,
  type PortraitExpression,
} from "./appearance-types";

const ALL_SPECIES = [
  "human",
  "elf",
  "tiefling",
  "halfling",
  "goliath",
  "dwarf",
  "gnome",
  "dragonborn",
  "orc",
] as const;

describe("Pixel-Art Portrait Presets", () => {
  it("provides at least 3 distinct styles per gender for all 9 D&D species", () => {
    for (const species of ALL_SPECIES) {
      const male = getPortraitsForSpecies(species, "masculine");
      const female = getPortraitsForSpecies(species, "feminine");
      expect(male.length, `${species} masculine count`).toBeGreaterThanOrEqual(3);
      expect(female.length, `${species} feminine count`).toBeGreaterThanOrEqual(3);
    }
  });

  it("ensures every portrait asset file (and expression variant) exists in public/", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    for (const preset of RPG_PORTRAIT_PRESETS) {
      const expressions: PortraitExpression[] = preset.hasExpressions
        ? [1, 2, 3, 4]
        : [1];
      for (const expr of expressions) {
        const rel = resolvePresetPortraitPath(preset, expr).replace(/^\//, "");
        const fullPath = path.join(publicDir, rel);
        expect(fs.existsSync(fullPath), `Missing portrait file: ${rel}`).toBe(true);
      }
    }
  });
});
