import { describe, expect, it } from "vitest";
import { detectSafeImageMagicBytes } from "@/lib/media/image-magic";
import {
  computeAuthoritativePlayerAttack,
  computeConditionAttackModifiers,
  resolveCombatAttack,
} from "@/game/combat/engine";
import {
  applySecretPityToAttack,
  resetSecretPityStreak,
} from "@/game/combat/pity-rng";
import {
  readEncounterApprovalGrants,
  readEncounterApprovalPolicy,
  readEncounterBossLootPool,
  readEncounterOaWindow,
  stripEncounterSystemTags,
  writeEncounterSystemMeta,
} from "@/game/combat/duel-rules";
import {
  readActiveSpellEffects,
  readClassFeatureUses,
  readFavoredEnemyUsed,
  readShieldRefundWindow,
  stripCombatantSystemNotes,
  upsertActiveSpellEffect,
  writeClassFeatureUses,
  writeFavoredEnemyUsed,
  writeShieldRefundWindow,
} from "@/game/combat/spell-duration";
import {
  DM_FOCUS_NAV_GROUPS,
  PLAYER_FOCUS_NAV_GROUPS,
} from "@/config/navigation";

describe("v1.28.0 QA P0 Fixes & Compendium Navigation/Lock", () => {
  it("P0-10: detectSafeImageMagicBytes validates real image headers and blocks SVG/HTML/arbitrary payloads", () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13,
    ]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const svg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const html = new TextEncoder().encode("<!DOCTYPE html><script>x</script>");

    expect(detectSafeImageMagicBytes(png)).toEqual({
      ext: "png",
      contentType: "image/png",
    });
    expect(detectSafeImageMagicBytes(jpg)).toEqual({
      ext: "jpg",
      contentType: "image/jpeg",
    });
    expect(detectSafeImageMagicBytes(webp)).toEqual({
      ext: "webp",
      contentType: "image/webp",
    });
    expect(detectSafeImageMagicBytes(svg)).toBeNull();
    expect(detectSafeImageMagicBytes(html)).toBeNull();
  });

  it("P0-19: computeAuthoritativePlayerAttack enforces class weapon proficiency (+PB omitted for non-proficient weapons)", () => {
    const wizardGreataxe = computeAuthoritativePlayerAttack({
      level: 5, // PB +3
      classSlug: "wizard",
      abilities: { str: 14, dex: 10 }, // STR +2
      weapon: {
        name: "Greataxe",
        damageDice: "1d12",
        damageType: "slashing",
      },
    });
    // Not proficient: +2 STR only (NO +3 PB!)
    expect(wizardGreataxe.attackBonus).toBe(2);

    const fighterGreataxe = computeAuthoritativePlayerAttack({
      level: 5, // PB +3
      classSlug: "fighter",
      abilities: { str: 14, dex: 10 }, // STR +2
      weapon: {
        name: "Greataxe",
        damageDice: "1d12",
        damageType: "slashing",
      },
    });
    // Proficient: +2 STR + 3 PB = +5
    expect(fighterGreataxe.attackBonus).toBe(5);
  });

  it("P0-20: computeConditionAttackModifiers applies Reckless Advantage (attacker & target) and Unconscious melee Auto-Crit", () => {
    const recklessMelee = computeConditionAttackModifiers({
      attackerConditions: ["Reckless (Adv)"],
      targetConditions: [],
      isMelee: true,
    });
    expect(recklessMelee.effectiveMode).toBe("advantage");

    const vsReckless = computeConditionAttackModifiers({
      attackerConditions: [],
      targetConditions: ["Reckless (Adv)"],
      isMelee: false,
    });
    expect(vsReckless.effectiveMode).toBe("advantage");

    const vsUnconscious = computeConditionAttackModifiers({
      attackerConditions: [],
      targetConditions: ["Unconscious"],
      isMelee: true,
    });
    expect(vsUnconscious.effectiveMode).toBe("advantage");
    expect(vsUnconscious.autoCritOnHit).toBe(true);
  });

  it("P0-22: applySecretPityToAttack doubles ONLY dice on Critical Hit (never flat modifiers)", () => {
    const cid = "pity-crit-test-combatant";
    resetSecretPityStreak(cid);
    const missRes = resolveCombatAttack(
      { attackBonus: 3, targetAc: 25, damageDice: "1d8+4" },
      () => 1,
    );
    // Build streak to 2 misses so 3rd miss is guaranteed pity-nudged
    applySecretPityToAttack({
      combatantId: cid,
      resolution: missRes,
      attackBonus: 3,
      targetAc: 25,
      damageDice: "1d8+4",
      randomFn: () => 0.99,
    });
    applySecretPityToAttack({
      combatantId: cid,
      resolution: missRes,
      attackBonus: 3,
      targetAc: 25,
      damageDice: "1d8+4",
      randomFn: () => 0.99,
    });
    const nudgedCrit = applySecretPityToAttack({
      combatantId: cid,
      resolution: missRes,
      attackBonus: 3,
      targetAc: 25,
      damageDice: "1d8+4",
      autoCritOnHit: true,
      randomFn: () => 0.5,
    });
    expect(nudgedCrit.isHit).toBe(true);
    expect(nudgedCrit.isCrit).toBe(true);
    // 2d8+4 is strictly in [6, 20] — would exceed 20 or say 1d8+4 + 1d8+4 if flat +4 were doubled!
    expect(nudgedCrit.damageTotal).toBeGreaterThanOrEqual(6);
    expect(nudgedCrit.damageTotal).toBeLessThanOrEqual(20);
    expect(nudgedCrit.damageBreakdown).toContain("2d8+4");
    resetSecretPityStreak(cid);
  });

  it("P0-03/05/06: encounter system metadata persists DM approval, OA window, approval grants & Boss Loot pool cleanly", () => {
    const future = Date.now() + 60_000;
    const encoded = writeEncounterSystemMeta("Ruang Tahta Naga", {
      requireApproval: false,
      oaWindow: { moverId: "mon-1", reactorIds: ["pc-1"], exp: future },
      approvalGrants: [{ attackerId: "pc-1", targetId: "mon-1", exp: future }],
      bossLootPool: {
        victoryId: "vic-1",
        mvpCharacterId: "char-1",
        items: [
          {
            id: "loot-1",
            name: "Pedang Naga +1",
            category: "weapon",
            rarity: "rare",
            quantity: 1,
            weight: 3,
            magicBonus: 1,
            mvpOnly: true,
          },
        ],
        claimedIds: [],
      },
    });

    expect(stripEncounterSystemTags(encoded)).toBe("Ruang Tahta Naga");
    expect(readEncounterApprovalPolicy(encoded)).toBe(false);
    expect(readEncounterOaWindow(encoded)?.moverId).toBe("mon-1");
    expect(readEncounterApprovalGrants(encoded)).toHaveLength(1);
    expect(readEncounterBossLootPool(encoded)?.items[0]?.name).toBe("Pedang Naga +1");
  });

  it("P0-04/20: combatant notes preserve user notes, FE, CF, SHW, and FX without corruption", () => {
    let notes: string | null = "Catatan DM";
    notes = writeFavoredEnemyUsed(notes, 1);
    notes = writeClassFeatureUses(notes, { fighter_action_surge: 1 });
    notes = writeShieldRefundWindow(notes, {
      attackTotal: 16,
      targetAc: 14,
      damageTotal: 9,
      hpBefore: 20,
      hpTempBefore: 0,
      wasConcentrating: true,
      deathSuccessesBefore: 0,
      deathFailuresBefore: 0,
      exp: Date.now() + 60_000,
    });
    notes = upsertActiveSpellEffect(notes, {
      condition: "Paralyzed",
      spellName: "Hold Person",
      casterId: "pc-1",
      casterName: "Lyra",
      durationKind: "rounds",
      remainingRounds: 10,
      totalRounds: 10,
      concentration: true,
    });

    expect(stripCombatantSystemNotes(notes)).toBe("Catatan DM");
    expect(readFavoredEnemyUsed(notes)).toBe(1);
    expect(readClassFeatureUses(notes)).toEqual({ fighter_action_surge: 1 });
    expect(readShieldRefundWindow(notes)?.damageTotal).toBe(9);
    expect(readActiveSpellEffects(notes)[0]?.spellName).toBe("Hold Person");
  });

  it("P1-01/P1-02: /compendium is accessible in both DM & Player Sidebars while Monsters remains hidden from Player Sidebar", () => {
    const dmKeys = DM_FOCUS_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.key));
    const playerKeys = PLAYER_FOCUS_NAV_GROUPS.flatMap((g) =>
      g.items.map((i) => i.key),
    );
    expect(dmKeys).toContain("compendium");
    expect(playerKeys).toContain("compendium");
    expect(playerKeys).not.toContain("monsters");
  });
});
