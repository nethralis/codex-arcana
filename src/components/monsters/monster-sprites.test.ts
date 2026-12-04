import { describe, expect, it } from "vitest";
import {
  resolveCombatantVisual,
  resolveDefaultBattleMapUrl,
  resolveMonsterSprite,
} from "./monster-sprites";

describe("monster-sprites & Battle Map visual resolution", () => {
  it("preserves dedicated Boss portraits instead of generic monster sprites", () => {
    const aldren = resolveCombatantVisual({
      name: "Sir Aldren, Ksatria Hampa (BOSS)",
      kind: "monster",
    });
    expect(aldren.src).toBe("/portraits/npcs/sir-aldren.jpg");
    expect(aldren.isBoss).toBe(true);
    expect(aldren.isPixelSprite).toBe(false);

    const ignisrax = resolveCombatantVisual({
      name: "Ignisrax, Naga Merah Muda (BOSS)",
      kind: "monster",
    });
    expect(ignisrax.src).toBe("/portraits/npcs/ignisrax.jpg");
    expect(ignisrax.isBoss).toBe(true);
    expect(ignisrax.isPixelSprite).toBe(false);

    const malrik = resolveCombatantVisual({
      name: "Pendeta Kabut Malrik (BOSS)",
      kind: "monster",
    });
    expect(malrik.src).toBe("/portraits/npcs/malrik.jpg");
    expect(malrik.isBoss).toBe(true);
  });

  it("maps regular Indonesian & English monsters to existing public/sprites/monsters assets", () => {
    expect(resolveMonsterSprite(null, "Kerangka Penjaga #1")).toBe(
      "/sprites/monsters/skeleton.png",
    );
    expect(resolveMonsterSprite(null, "Tikus Makam Raksasa")).toBe(
      "/sprites/monsters/wolf.png",
    );
    expect(resolveMonsterSprite(null, "Preman Lilin Ungu #1")).toBe(
      "/sprites/monsters/tough-warrior.png",
    );
    expect(resolveMonsterSprite(null, "Kobold Dragonshield #1")).toBe(
      "/sprites/monsters/kobold.png",
    );
    expect(resolveMonsterSprite(null, "Magmin Penjaga Bara #1")).toBe(
      "/sprites/monsters/demon.png",
    );
    expect(resolveMonsterSprite("goblin", "Goblin #2")).toBe(
      "/sprites/monsters/goblin.png",
    );
  });

  it("honors explicit custom token_image override above defaults", () => {
    const custom = resolveCombatantVisual({
      customTokenImage: "/sprites/monsters/hydra.png",
      name: "Goblin #1",
      kind: "monster",
    });
    expect(custom.src).toBe("/sprites/monsters/hydra.png");
    expect(custom.isPixelSprite).toBe(true);
  });

  it("resolves matching default Battle Map scenes from encounter names", () => {
    expect(resolveDefaultBattleMapUrl("BOSS: Ignisrax, Naga Merah Muda")).toBe(
      "/scenes/bara-boss.jpg",
    );
    expect(resolveDefaultBattleMapUrl("BOSS: Ksatria Hampa Sir Aldren")).toBe(
      "/scenes/makam-boss.jpg",
    );
    expect(
      resolveDefaultBattleMapUrl("Custom Arena", "/maps/puncak-bara.jpg"),
    ).toBe("/maps/puncak-bara.jpg");
  });
});
