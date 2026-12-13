import { describe, expect, it } from "vitest";
import {
  DM_FOCUS_NAV_GROUPS,
  PLAYER_FOCUS_NAV_GROUPS,
} from "@/config/navigation";
import {
  getAvatarInitials,
  resolveSafeMediaUrl,
} from "@/lib/media/safe-media-url";

describe("v1.36.0 Sidebar Streamlining", () => {
  it("removes redundant Dice and duplicate Spells entries from Player sidebar", () => {
    const playerKeys = PLAYER_FOCUS_NAV_GROUPS.flatMap((g) =>
      g.items.map((item) => item.key),
    );
    expect(playerKeys).not.toContain("dice");
    expect(playerKeys).not.toContain("spells");
    expect(playerKeys).toContain("compendium");
    expect(playerKeys).toContain("combat");
    expect(playerKeys).toContain("characters");
  });

  it("removes redundant Dice, standalone Homebrew, and Printables from DM sidebar", () => {
    const dmKeys = DM_FOCUS_NAV_GROUPS.flatMap((g) =>
      g.items.map((item) => item.key),
    );
    expect(dmKeys).not.toContain("dice");
    expect(dmKeys).not.toContain("homebrew");
    expect(dmKeys).not.toContain("printables");
    expect(dmKeys).toContain("monsters");
    expect(dmKeys).toContain("spells");
    expect(dmKeys).toContain("compendium");
  });
});

describe("v1.36.0 Safe Portrait & Media URL Resolver", () => {
  it("resolves Codex Arcana VPS storage URLs and upgrades http to https", () => {
    expect(
      resolveSafeMediaUrl(
        "http://db.codexarcana.online/storage/v1/object/public/portraits/hero.png",
      ),
    ).toBe(
      "https://db.codexarcana.online/storage/v1/object/public/portraits/hero.png",
    );
    expect(
      resolveSafeMediaUrl(
        "https://db.codexarcana.online/storage/v1/object/public/campaign-assets/token.webp",
      ),
    ).toBe(
      "https://db.codexarcana.online/storage/v1/object/public/campaign-assets/token.webp",
    );
  });

  it("resolves relative bucket/storage paths and preserves local public paths", () => {
    expect(resolveSafeMediaUrl("/portraits/elf-1.png")).toBe(
      "/portraits/elf-1.png",
    );
    expect(resolveSafeMediaUrl("portraits/hero.png")).toContain(
      "/storage/v1/object/public/portraits/hero.png",
    );
    expect(
      resolveSafeMediaUrl("storage/v1/object/public/campaign-assets/goblin.png"),
    ).toContain("/storage/v1/object/public/campaign-assets/goblin.png");
  });

  it("rejects empty or sentinel invalid URLs", () => {
    expect(resolveSafeMediaUrl("")).toBeNull();
    expect(resolveSafeMediaUrl("   ")).toBeNull();
    expect(resolveSafeMediaUrl("null")).toBeNull();
    expect(resolveSafeMediaUrl("undefined")).toBeNull();
  });

  it("extracts crisp 1-2 letter hero initials", () => {
    expect(getAvatarInitials("Elara Dawnwhisper")).toBe("ED");
    expect(getAvatarInitials("Yolan")).toBe("YO");
    expect(getAvatarInitials("")).toBe("P");
  });
});
