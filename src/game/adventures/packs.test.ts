import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ABILITIES, getRuleset } from "@/game/rulesets";
import { ADVENTURE_PACKS, getAdventurePack } from "./packs";
import {
  buildStoryFromAdventurePack,
  campaignExportSchema,
  createBlankCustomStory,
} from "./custom-story";
import { VILLAGE_SHOPS, formatCoinPrice } from "./shops";
import { NAVIGATION_GROUPS } from "@/config/navigation";
import {
  extractLoadedPackIdFromNotes,
  formatAdventurePackMarker,
  parseInteractiveText,
  pickLocalized,
} from "./story-parser";
import { STORY_SCENE_VISUALS, TRIGGER_PORTRAIT_URL } from "./story-visuals";

describe("Ready-to-Play D&D Adventure Packs & 6-Act Illustrated Novel DM Story Reader", () => {
  const validSkills = new Set(getRuleset("dnd5e-2024").skills.map((s) => s.key));
  const validAbilities = new Set<string>(ABILITIES);

  it("provides exactly 3 distinct starter adventure packs with legacy alias lookup", () => {
    expect(ADVENTURE_PACKS).toHaveLength(3);
    const ids = ADVENTURE_PACKS.map((p) => p.id);
    expect(ids).toEqual([
      "makam-ksatria-terlupakan",
      "mercusuar-kabut-kelam",
      "benteng-bara-sang-naga",
    ]);

    expect(getAdventurePack("menara-obsidian")?.id).toBe(
      "makam-ksatria-terlupakan",
    );
    expect(getAdventurePack("benteng-kabut-abu")?.id).toBe(
      "mercusuar-kabut-kelam",
    );
    expect(getAdventurePack("puncak-bara")?.id).toBe(
      "benteng-bara-sang-naga",
    );
  });

  it("every pack includes a map, pinned locations, factions, NPCs with catchphrases & DM secrets, quests, mini-boss + boss encounters, and DM guide", () => {
    for (const pack of ADVENTURE_PACKS) {
      expect(getAdventurePack(pack.id)).toBeDefined();
      expect(pack.worldMapPath).toMatch(/^\/maps\/[a-z0-9-]+\.(svg|jpg|png|webp)$/);
      expect(pack.dmGuideContent.length).toBeGreaterThan(200);
      expect(pack.titleLocalized.id.length).toBeGreaterThan(3);
      expect(pack.titleLocalized.en.length).toBeGreaterThan(3);

      expect(pack.locations.length).toBeGreaterThanOrEqual(5);
      const locSlugs = new Set(pack.locations.map((l) => l.slug));
      for (const loc of pack.locations) {
        expect(loc.mapX).toBeGreaterThanOrEqual(0);
        expect(loc.mapX).toBeLessThanOrEqual(100);
        expect(loc.mapY).toBeGreaterThanOrEqual(0);
        expect(loc.mapY).toBeLessThanOrEqual(100);
      }

      expect(pack.factions.length).toBeGreaterThanOrEqual(2);
      const facSlugs = new Set(pack.factions.map((f) => f.slug));
      for (const fac of pack.factions) {
        if (fac.hqLocationSlug) {
          expect(locSlugs.has(fac.hqLocationSlug)).toBe(true);
        }
      }

      expect(pack.npcs.length).toBeGreaterThanOrEqual(4);
      const npcSlugs = new Set(pack.npcs.map((n) => n.slug));
      for (const npc of pack.npcs) {
        expect(npc.dmSecrets.trim().length).toBeGreaterThan(10);
        expect(npc.catchphrase.id.trim().length).toBeGreaterThan(5);
        expect(npc.catchphrase.en.trim().length).toBeGreaterThan(5);
        if (npc.locationSlug) expect(locSlugs.has(npc.locationSlug)).toBe(true);
        if (npc.factionSlug) expect(facSlugs.has(npc.factionSlug)).toBe(true);
      }

      expect(pack.quests.length).toBeGreaterThanOrEqual(3);
      for (const quest of pack.quests) {
        expect(quest.objectives.length).toBeGreaterThanOrEqual(2);
        if (quest.questGiverSlug) {
          expect(npcSlugs.has(quest.questGiverSlug)).toBe(true);
        }
        if (quest.locationSlug) {
          expect(locSlugs.has(quest.locationSlug)).toBe(true);
        }
      }

      expect(pack.encounters.length).toBeGreaterThanOrEqual(3);
      expect(pack.encounters.some((e) => e.isMiniBossEncounter)).toBe(true);
      const bossEncounter = pack.encounters.find((e) => e.isBossEncounter);
      expect(bossEncounter).toBeDefined();
      const bossCombatant = bossEncounter?.combatants.find((c) => c.isBoss);
      expect(bossCombatant).toBeDefined();
      expect(bossCombatant!.hpMax).toBeGreaterThan(20);
      expect(bossCombatant!.armorClass).toBeGreaterThanOrEqual(12);
    }
  });

  it("every pack has 6 flowing novel chapters (act1..act6) with objectives, ambient mood, BG3 class options, and strict roll rules", () => {
    for (const pack of ADVENTURE_PACKS) {
      expect(pack.storyScenes).toHaveLength(6);
      expect(pack.storyScenes.map((s) => s.chapterKey)).toEqual([
        "act1",
        "act2",
        "act3",
        "act4",
        "act5",
        "act6",
      ]);

      expect(pack.improvCheatSheet.dcTable.map((r) => r.dc)).toEqual([
        10, 13, 15, 18,
      ]);
      expect(pack.improvCheatSheet.npcReactions.length).toBeGreaterThanOrEqual(3);

      let classSpecificActionCount = 0;
      let autoActionCount = 0;

      for (const scene of pack.storyScenes) {
        expect(scene.blocks.some((b) => b.kind === "read_aloud")).toBe(true);
        expect(scene.blocks.some((b) => b.kind === "dm_note")).toBe(true);
        expect(scene.objectives.length).toBeGreaterThanOrEqual(3);
        expect(scene.ambientMood).toBeTruthy();
        expect(scene.triggers.length).toBeGreaterThanOrEqual(3);

        // Every trigger must appear in the chapter's novel blocks in BOTH id and en
        for (const locale of ["id", "en"] as const) {
          const foundIds = new Set<string>();
          for (const block of scene.blocks) {
            const segments = parseInteractiveText(
              pickLocalized(block.text, locale),
              scene.triggers,
            );
            for (const seg of segments) {
              if (seg.type === "trigger") {
                foundIds.add(seg.trigger.id);
              }
            }
          }
          expect(foundIds.size).toBe(scene.triggers.length);
        }

        for (const trigger of scene.triggers) {
          expect(trigger.actions.length).toBeGreaterThanOrEqual(1);
          // Every trigger MUST have at least 1 General option (playable by any party makeup!)
          expect(
            trigger.actions.some((a) => !a.classTags || a.classTags.length === 0),
          ).toBe(true);

          for (const action of trigger.actions) {
            if (action.classTags && action.classTags.length > 0) {
              classSpecificActionCount += 1;
            }
            if (action.rollMode === "auto") {
              autoActionCount += 1;
              expect(action.dc).toBe(0);
            } else {
              expect(action.dc).toBeGreaterThanOrEqual(8);
              expect(action.dc).toBeLessThanOrEqual(25);
              if (action.checkType === "skill") {
                expect(validSkills.has(action.skillKey)).toBe(true);
              } else {
                expect(validAbilities.has(action.skillKey)).toBe(true);
              }
            }
            expect(action.onSuccess.id.length).toBeGreaterThan(10);
            expect(action.onSuccess.en.length).toBeGreaterThan(10);
            expect(action.onFailure.id.length).toBeGreaterThan(10);
            expect(action.onFailure.en.length).toBeGreaterThan(10);
          }
        }
      }

      // Every adventure pack must have rich BG3 class-specific options and automatic no-roll actions
      expect(classSpecificActionCount).toBeGreaterThanOrEqual(6);
      expect(autoActionCount).toBeGreaterThanOrEqual(2);
    }
  });

  it("extracts loaded adventure pack ID strictly from DM-only notes", () => {
    const marker = formatAdventurePackMarker("benteng-bara-sang-naga");
    expect(
      extractLoadedPackIdFromNotes([{ content: marker, is_dm_only: false }]),
    ).toBeNull();
    expect(
      extractLoadedPackIdFromNotes([
        { content: `${marker}\nPanduan DM...`, is_dm_only: true },
      ]),
    ).toBe("benteng-bara-sang-naga");
  });

  it("every chapter has valid scene artwork, objective pins matching real triggers, NPC/Monster portraits, and Key Item art on disk", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    let totalInlineItems = 0;

    for (const pack of ADVENTURE_PACKS) {
      for (const scene of pack.storyScenes) {
        const visuals = STORY_SCENE_VISUALS[scene.id];
        expect(visuals).toBeDefined();

        const sceneImgPath = path.join(
          publicDir,
          visuals!.illustration.imageUrl.replace(/^\//, ""),
        );
        expect(fs.existsSync(sceneImgPath)).toBe(true);

        const triggerIds = new Set(scene.triggers.map((tr) => tr.id));
        expect(visuals!.illustration.pins.length).toBeGreaterThanOrEqual(3);
        for (const pin of visuals!.illustration.pins) {
          expect(triggerIds.has(pin.triggerId)).toBe(true);
          expect(pin.x).toBeGreaterThanOrEqual(5);
          expect(pin.x).toBeLessThanOrEqual(95);
          expect(pin.y).toBeGreaterThanOrEqual(5);
          expect(pin.y).toBeLessThanOrEqual(95);
        }

        for (const card of visuals!.inlinePortraits) {
          expect(triggerIds.has(card.triggerId)).toBe(true);
          expect(card.afterBlockIndex).toBeGreaterThanOrEqual(0);
          expect(card.afterBlockIndex).toBeLessThan(scene.blocks.length);
          const portraitPath = path.join(
            publicDir,
            card.imageUrl.replace(/^\//, ""),
          );
          expect(fs.existsSync(portraitPath)).toBe(true);
        }

        for (const itemCard of visuals!.inlineItems ?? []) {
          totalInlineItems += 1;
          expect(itemCard.afterBlockIndex).toBeGreaterThanOrEqual(0);
          expect(itemCard.afterBlockIndex).toBeLessThan(scene.blocks.length);
          if (itemCard.triggerId) {
            expect(triggerIds.has(itemCard.triggerId)).toBe(true);
          }
          const itemPath = path.join(
            publicDir,
            itemCard.imageUrl.replace(/^\//, ""),
          );
          expect(fs.existsSync(itemPath)).toBe(true);
        }
      }
    }

    expect(totalInlineItems).toBeGreaterThanOrEqual(9);

    for (const url of Object.values(TRIGGER_PORTRAIT_URL)) {
      const p = path.join(publicDir, url.replace(/^\//, ""));
      expect(fs.existsSync(p)).toBe(true);
    }
  });

  it("provides themed Village/Tavern shop catalogs with valid CP/SP/GP pricing", () => {
    expect(VILLAGE_SHOPS).toHaveLength(3);
    expect(formatCoinPrice(4)).toBe("4 CP");
    expect(formatCoinPrice(30)).toBe("3 SP");
    expect(formatCoinPrice(5000)).toBe("50 GP");
    for (const shop of VILLAGE_SHOPS) {
      expect(shop.items.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("clones starter packs cleanly into independent CustomCampaignStory, creates blank stories, validates JSON export, and organizes Sidebar into 3 bilingual groups", () => {
    const pack = ADVENTURE_PACKS[0]!;
    const cloned = buildStoryFromAdventurePack(pack);
    expect(cloned.scenes).toHaveLength(6);
    expect(cloned.basePackId).toBe(pack.id);
    // Mutating cloned story must never mutate immutable template pack
    cloned.scenes[0]!.title.id = "Edited Copy Title";
    expect(pack.storyScenes[0]!.title.id).not.toBe("Edited Copy Title");

    const blank = createBlankCustomStory("Menara Bintang", "Valoria");
    expect(blank.basePackId).toBeNull();
    expect(blank.scenes).toHaveLength(1);
    expect(blank.mapPins).toHaveLength(1);

    const exportCheck = campaignExportSchema.safeParse({
      format: "codex-arcana-campaign-v1",
      exportedAt: new Date().toISOString(),
      campaign: {
        name: "Menara Bintang",
        setting: "Valoria",
        description: "Test backup",
        rulesetId: "dnd5e-2024",
        difficulty: "standard",
        coverPath: null,
        worldMapPath: blank.worldMapUrl,
      },
      story: blank,
    });
    expect(exportCheck.success).toBe(true);

    // Sidebar 3-category anti-clutter structure with bilingual DM & Player guidance
    expect(NAVIGATION_GROUPS.map((g) => g.id)).toEqual(["play", "world", "tools"]);
    expect(NAVIGATION_GROUPS[2]?.collapsible).toBe(true);
    for (const grp of NAVIGATION_GROUPS) {
      for (const item of grp.items) {
        expect(item.help.dm.whatFor.id.length).toBeGreaterThan(10);
        expect(item.help.dm.whenToUse.id.length).toBeGreaterThan(10);
        expect(item.help.player.whatFor.en.length).toBeGreaterThan(10);
        expect(item.help.player.whenToUse.en.length).toBeGreaterThan(10);
      }
    }
  });
});
