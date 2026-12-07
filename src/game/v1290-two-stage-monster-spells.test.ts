import { describe, expect, it } from "vitest";
import {
  buildCritDoubledDamageFormula,
  formatTwoStageCombatLog,
  readEncounterPendingDamageRolls,
  stripEncounterSystemTags,
  writeEncounterSystemMeta,
} from "@/game/combat/duel-rules";
import {
  buildMonsterSpellActionEntry,
  computeMonsterSpellcastingStats,
  extractMonsterNonSpellActions,
  extractMonsterSpells,
} from "@/game/combat/monster-spells";

describe("v1.29.0: 2-Stage Attack Roll (Hit -> DM Approval -> Damage) & Free Monster Spells", () => {
  it("doubles ONLY dice on Critical Hit recommendation and formats full 2-dice transparent log", () => {
    expect(buildCritDoubledDamageFormula("1d10", false)).toBe("1d10");
    expect(buildCritDoubledDamageFormula("1d10", true)).toBe("2d10");
    expect(buildCritDoubledDamageFormula("1d8+3", true)).toBe("2d8+3");

    const log = formatTwoStageCombatLog({
      hitNaturalD20: 16,
      hitBonus: 3,
      hitTotal: 19,
      targetAc: 16,
      damageBreakdown: "1d10(6)",
      damageTotal: 6,
      damageType: "Fire",
    });
    expect(log).toBe("[Hit: d20(16)+3=19 vs AC 16 | Dmg: 1d10(6) = 6 Fire]");
  });

  it("persists and strips PendingDamageRoll metadata cleanly on encounter.description", () => {
    const desc = writeEncounterSystemMeta("Gua Naga", {
      pendingDamageRolls: [
        {
          pendingId: "dmg-1",
          campaignId: "camp-1",
          encounterId: "enc-1",
          requesterUserId: "user-1",
          attackerId: "pc-1",
          attackerCharId: "char-1",
          attackerName: "Kael",
          targetId: "mon-1",
          targetName: "Goblin Boss",
          sourceKind: "spell",
          sourceName: "Fire Bolt",
          hitNaturalD20: 16,
          hitBonus: 3,
          hitTotal: 19,
          targetAc: 16,
          isCrit: false,
          recommendedDamageDice: "1d10",
          damageType: "fire",
          bonusTags: ["Hex +1d6 Necrotic"],
          bonusDamageParts: [{ label: "Hex", dice: "1d6" }],
          approved: false,
          approvedDamageDice: "1d10",
          damageMultiplier: 1,
          isMelee: false,
          isReaction: false,
          exp: Date.now() + 60_000,
        },
      ],
    });

    expect(stripEncounterSystemTags(desc)).toBe("Gua Naga");
    const parsed = readEncounterPendingDamageRolls(desc);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.recommendedDamageDice).toBe("1d10");
    expect(parsed[0]?.bonusTags).toEqual(["Hex +1d6 Necrotic"]);
  });

  it("serializes, extracts, and computes Spell Attack/DC for free all-level Monster/Boss spells", () => {
    const actionsJson = [
      { name: "Cakaran", desc: "Melee +6 to hit, 2d6+3 slashing." },
      buildMonsterSpellActionEntry({
        spellId: "sp-fireball",
        slug: "fireball",
        name: "Fireball",
        level: 3,
        school: "evocation",
        castingTime: "1 Action",
        rangeText: "150 feet",
        duration: "Instantaneous",
        concentration: false,
        description: "8d6 fire damage DEX save.",
      }),
      buildMonsterSpellActionEntry({
        spellId: "sp-wish",
        slug: "meteor-swarm",
        name: "Meteor Swarm",
        level: 9,
        school: "evocation",
        castingTime: "1 Action",
        rangeText: "1 mile",
        duration: "Instantaneous",
        concentration: false,
        description: "40d6 fire and bludgeoning.",
      }),
    ];

    const spells = extractMonsterSpells(actionsJson);
    expect(spells).toHaveLength(2);
    expect(spells[0]?.name).toBe("Fireball");
    expect(spells[1]?.level).toBe(9);

    const nonSpells = extractMonsterNonSpellActions(actionsJson);
    expect(nonSpells).toHaveLength(1);
    expect(nonSpells[0]?.name).toBe("Cakaran");

    const bossStats = computeMonsterSpellcastingStats({
      int: 20, // +5
      wis: 14,
      cha: 16,
      challenge_rating: 13, // PB +5
    });
    expect(bossStats.profBonus).toBe(5);
    expect(bossStats.spellAttackBonus).toBe(10);
    expect(bossStats.spellSaveDc).toBe(18);
  });
});
