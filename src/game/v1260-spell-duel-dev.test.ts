import { describe, expect, it } from "vitest";
import { DND_GLOSSARY, getGlossaryEntry } from "./rules/glossary";
import {
  formatActiveSpellEffectDuration,
  parseSpellDurationRule,
  readActiveSpellEffects,
  removeConcentrationEffectsByCaster,
  stripCombatantSystemNotes,
  tickActiveSpellEffectsOnRoundAdvance,
  upsertActiveSpellEffect,
} from "./combat/spell-duration";
import {
  encodePvpDuelDescription,
  isOffensiveOpponent,
  isPvpDuelEncounter,
  resolveDuelVictory,
  stripEncounterSystemTags,
} from "./combat/duel-rules";
import { isMasterDevEmail } from "@/lib/auth/dev-admin";

describe("v1.26.0: Spell Glossary, Round-Based Duration, PvP Duel 1v1, & Master Dev Protection", () => {
  it("provides beginner-friendly GlossaryTerm entries for all 8 Schools of Magic & Spell tags without 'mantra'", () => {
    const requiredKeys = [
      "evocation",
      "abjuration",
      "divination",
      "enchantment",
      "illusion",
      "necromancy",
      "transmutation",
      "conjuration",
      "cantrip",
      "concentration",
      "ritual",
      "vsm",
      "v",
      "s",
      "m",
    ];
    for (const key of requiredKeys) {
      const entry = getGlossaryEntry(key);
      expect(entry, `Missing glossary key: ${key}`).not.toBeNull();
      expect(entry!.summary.id.length).toBeGreaterThan(20);
      expect(entry!.summary.id.toLowerCase()).not.toContain("mantra");
    }
    for (const entry of Object.values(DND_GLOSSARY)) {
      expect(entry.title.id.toLowerCase()).not.toContain("mantra");
      expect(entry.summary.id.toLowerCase()).not.toContain("mantra");
    }
  });

  it("tracks 1 Minute spells as 10 rounds and decrements each round until expiration", () => {
    const rule = parseSpellDurationRule("Concentration, up to 1 minute", true);
    expect(rule).toEqual({
      durationKind: "rounds",
      rounds: 10,
      concentration: true,
    });

    const notes = upsertActiveSpellEffect("Catatan DM", {
      condition: "Bless",
      spellName: "Bless",
      casterId: "caster-1",
      casterName: "Elara",
      durationKind: "rounds",
      remainingRounds: 10,
      totalRounds: 10,
      concentration: true,
    });
    expect(stripCombatantSystemNotes(notes)).toBe("Catatan DM");
    const parsed = readActiveSpellEffects(notes);
    expect(parsed).toHaveLength(1);
    expect(formatActiveSpellEffectDuration(parsed[0]!)).toContain("Sisa 10/10 Ronde");

    const after1 = tickActiveSpellEffectsOnRoundAdvance(parsed, 1);
    expect(after1.expiredConditions).toEqual([]);
    expect(after1.remaining[0]!.remainingRounds).toBe(9);

    const after10 = tickActiveSpellEffectsOnRoundAdvance(after1.remaining, 9);
    expect(after10.remaining).toEqual([]);
    expect(after10.expiredConditions).toEqual(["Bless"]);
  });

  it("keeps 1 Hour spells (like Hunter's Mark) across rounds until Concentration breaks or Rest", () => {
    const rule = parseSpellDurationRule("Concentration, up to 1 hour", true);
    expect(rule).toEqual({
      durationKind: "until_rest",
      rounds: null,
      concentration: true,
    });

    const notes = upsertActiveSpellEffect(null, {
      condition: "Hunter's Mark",
      spellName: "Hunter's Mark",
      casterId: "ranger-1",
      casterName: "Kaelen",
      durationKind: "until_rest",
      remainingRounds: null,
      totalRounds: null,
      concentration: true,
    });
    const effects = readActiveSpellEffects(notes);
    expect(formatActiveSpellEffectDuration(effects[0]!)).toContain("Short/Long Rest");

    // Advancing 15 rounds does NOT expire 1-hour Hunter's Mark
    const ticked = tickActiveSpellEffectsOnRoundAdvance(effects, 15);
    expect(ticked.remaining).toHaveLength(1);
    expect(ticked.expiredConditions).toEqual([]);

    // Breaking Concentration clears Hunter's Mark immediately
    const broken = removeConcentrationEffectsByCaster(ticked.remaining, "ranger-1");
    expect(broken.remaining).toEqual([]);
    expect(broken.removedConditions).toEqual(["Hunter's Mark"]);
  });

  it("relaxes Anti Friendly-Fire ONLY in PvP Duel encounters and awards Non-Lethal victory at 0 HP", () => {
    const duelDesc = encodePvpDuelDescription("Sparring Alun-Alun");
    expect(isPvpDuelEncounter({ description: duelDesc })).toBe(true);
    expect(stripEncounterSystemTags(duelDesc)).toBe("Sparring Alun-Alun");
    expect(isPvpDuelEncounter({ description: "Dungeon biasa" })).toBe(false);

    // PvE blocks PC -> PC; PvP Duel allows PC -> PC (but never self)
    expect(
      isOffensiveOpponent({
        attackerKind: "pc",
        attackerId: "p1",
        targetKind: "pc",
        targetId: "p2",
        isPvpDuel: false,
      }),
    ).toBe(false);
    expect(
      isOffensiveOpponent({
        attackerKind: "pc",
        attackerId: "p1",
        targetKind: "pc",
        targetId: "p2",
        isPvpDuel: true,
      }),
    ).toBe(true);
    expect(
      isOffensiveOpponent({
        attackerKind: "pc",
        attackerId: "p1",
        targetKind: "pc",
        targetId: "p1",
        isPvpDuel: true,
      }),
    ).toBe(false);

    const victory = resolveDuelVictory({
      encounterId: "enc-duel",
      encounterName: "Duel 1v1: Aria vs Bima",
      roundNumber: 3,
      combatants: [
        { id: "p1", name: "Aria", kind: "pc", hp_current: 14, hp_max: 24 },
        { id: "p2", name: "Bima", kind: "pc", hp_current: 0, hp_max: 22 },
      ],
      fallenCombatantId: "p2",
      attackerCombatantId: "p1",
    });
    expect(victory).not.toBeNull();
    expect(victory?.winnerName).toBe("Aria");
    expect(victory?.loserName).toBe("Bima");
    expect(victory?.roundNumber).toBe(3);
  });

  it("permanently locks Master Dev emails from DEV_ADMIN_EMAILS (case-insensitive)", () => {
    expect(isMasterDevEmail("envridho@gmail.com", "envridho@gmail.com")).toBe(true);
    expect(isMasterDevEmail("ENVRIDHO@GMAIL.COM", "envridho@gmail.com")).toBe(true);
    expect(isMasterDevEmail("other@gmail.com", "envridho@gmail.com")).toBe(false);
  });
});
