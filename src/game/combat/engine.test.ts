import { describe, expect, it } from "vitest";
import { sequenceRandom } from "../dice";
import {
  advanceCombatTurn,
  applyCombatantHpDelta,
  ATTACK_CONDITION_OPTIONS,
  computeAuthoritativePlayerAttack,
  estimateEncounterDifficulty,
  formatChallengeRating,
  formatEnemyHealthForPlayer,
  getFilteredAttackTargets,
  previousCombatTurn,
  resolveCombatAttack,
  sortCombatantsByInitiative,
  suggestMonsterAttackCondition,
  type CombatantState,
} from "./engine";

function makeCombatant(overrides: Partial<CombatantState>): CombatantState {
  return {
    id: "c1",
    name: "Goblin",
    kind: "monster",
    initiative: 12,
    dexTiebreaker: 2,
    armorClass: 15,
    hpMax: 7,
    hpCurrent: 7,
    hpTemp: 0,
    conditions: [],
    isConcentrating: false,
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    actionUsed: false,
    bonusActionUsed: false,
    reactionUsed: false,
    movementUsed: 0,
    movementMax: 30,
    isHidden: false,
    ...overrides,
  };
}

describe("combat initiative sorting", () => {
  it("sorts by initiative desc, then DEX desc, then PCs before monsters, then name", () => {
    const sorted = sortCombatantsByInitiative([
      makeCombatant({ id: "m1", name: "Goblin B", kind: "monster", initiative: 15, dexTiebreaker: 2 }),
      makeCombatant({ id: "pc1", name: "Lyra", kind: "pc", initiative: 15, dexTiebreaker: 2 }),
      makeCombatant({ id: "m2", name: "Wolf", kind: "monster", initiative: 18, dexTiebreaker: 2 }),
      makeCombatant({ id: "pc2", name: "Rowan", kind: "pc", initiative: 15, dexTiebreaker: 4 }),
    ]);
    expect(sorted.map((c) => c.id)).toEqual(["m2", "pc2", "pc1", "m1"]);
  });
});

describe("turn and round advancement", () => {
  it("wraps to next round and resets newly active combatant's action economy", () => {
    const initial = {
      roundNumber: 1,
      activeTurnIndex: 0,
      combatants: [
        makeCombatant({ id: "a", actionUsed: true, movementUsed: 30 }),
        makeCombatant({ id: "b", actionUsed: true, bonusActionUsed: true, reactionUsed: true, movementUsed: 25 }),
      ],
    };

    const turn2 = advanceCombatTurn(initial);
    expect(turn2.roundNumber).toBe(1);
    expect(turn2.activeTurnIndex).toBe(1);
    expect(turn2.combatants[1]!.actionUsed).toBe(false);
    expect(turn2.combatants[1]!.bonusActionUsed).toBe(false);
    expect(turn2.combatants[1]!.reactionUsed).toBe(false);
    expect(turn2.combatants[1]!.movementUsed).toBe(0);

    const round2 = advanceCombatTurn(turn2);
    expect(round2.roundNumber).toBe(2);
    expect(round2.activeTurnIndex).toBe(0);
    expect(round2.combatants[0]!.actionUsed).toBe(false);

    const back = previousCombatTurn(round2);
    expect(back.roundNumber).toBe(1);
    expect(back.activeTurnIndex).toBe(1);
  });

  it("never goes before round 1 turn 0", () => {
    const state = { roundNumber: 1, activeTurnIndex: 0, combatants: [makeCombatant({ id: "a" })] };
    expect(previousCombatTurn(state)).toEqual(state);
  });
});

describe("combat HP, temp HP, and concentration checks", () => {
  it("computes Concentration save DC = max(10, floor(damage / 2))", () => {
    const minorHit = applyCombatantHpDelta(
      makeCombatant({ hpCurrent: 30, hpMax: 30, hpTemp: 4, isConcentrating: true }),
      -8,
    );
    expect(minorHit.hpTemp).toBe(0);
    expect(minorHit.hpCurrent).toBe(26);
    expect(minorHit.concentrationCheckDc).toBe(10);

    const heavyHit = applyCombatantHpDelta(
      makeCombatant({ hpCurrent: 40, hpMax: 40, isConcentrating: true }),
      -26,
    );
    expect(heavyHit.hpCurrent).toBe(14);
    expect(heavyHit.concentrationCheckDc).toBe(13);
  });

  it("breaks concentration automatically when reduced to 0 HP", () => {
    const ko = applyCombatantHpDelta(
      makeCombatant({ hpCurrent: 5, hpMax: 20, isConcentrating: true }),
      -12,
    );
    expect(ko.hpCurrent).toBe(0);
    expect(ko.isConcentrating).toBe(false);
    expect(ko.concentrationCheckDc).toBeNull();
    expect(ko.instantDeath).toBe(false);
  });

  it("adds +1 death save failure (+2 on crit, capped at 3) when a 0 HP PC takes damage", () => {
    const downedPc = makeCombatant({
      kind: "pc",
      hpCurrent: 0,
      hpMax: 24,
      deathSaveFailures: 0,
    });

    const normalHit = applyCombatantHpDelta(downedPc, -5);
    expect(normalHit.hpCurrent).toBe(0);
    expect(normalHit.deathSaveFailures).toBe(1);
    expect(normalHit.instantDeath).toBe(false);

    const critHit = applyCombatantHpDelta(
      { ...downedPc, deathSaveFailures: 1 },
      -8,
      { isCriticalHit: true },
    );
    expect(critHit.deathSaveFailures).toBe(3);
    expect(critHit.instantDeath).toBe(false);
  });

  it("triggers Massive Damage (Instant Death) when overflow damage >= hpMax", () => {
    const pc = makeCombatant({
      kind: "pc",
      hpCurrent: 6,
      hpMax: 20,
      hpTemp: 2,
      deathSaveFailures: 0,
    });

    // 28 damage: 2 absorbed by temp HP, 6 drops to 0 HP, 20 overflow >= 20 hpMax => Instant Death!
    const massive = applyCombatantHpDelta(pc, -28);
    expect(massive.hpCurrent).toBe(0);
    expect(massive.hpTemp).toBe(0);
    expect(massive.instantDeath).toBe(true);
    expect(massive.deathSaveFailures).toBe(3);

    // 27 damage: 2 absorbed by temp HP, 6 drops to 0 HP, 19 overflow < 20 hpMax => NOT instant death
    const nonMassive = applyCombatantHpDelta(pc, -27);
    expect(nonMassive.hpCurrent).toBe(0);
    expect(nonMassive.instantDeath).toBe(false);
    expect(nonMassive.deathSaveFailures).toBe(0);
  });
});

describe("encounter difficulty (2014 vs 2024) & CR formatting", () => {
  it("estimates difficulty for 2014 (with monster count multiplier)", () => {
    // 4 level 1 PCs: easy 100, medium 200, hard 300, deadly 400
    // 4 goblins (50 XP each) = 200 * 2x = 400 adjusted XP => deadly
    const fourGoblins = estimateEncounterDifficulty(
      [1, 1, 1, 1],
      [50, 50, 50, 50],
      "dnd5e-2014",
    );
    expect(fourGoblins.totalMonsterXp).toBe(200);
    expect(fourGoblins.adjustedXp).toBe(400);
    expect(fourGoblins.difficulty).toBe("deadly");

    const oneGoblin = estimateEncounterDifficulty([1, 1, 1, 1], [50], "dnd5e-2014");
    expect(oneGoblin.difficulty).toBe("trivial");
  });

  it("estimates difficulty for 2024 using XP budgets with NO monster count multiplier", () => {
    // 4 level 1 PCs in 2024: low 200, moderate 300, high 400 (no multiplier!)
    const fourGoblins2024 = estimateEncounterDifficulty(
      [1, 1, 1, 1],
      [50, 50, 50, 50],
      "dnd5e-2024",
    );
    expect(fourGoblins2024.totalMonsterXp).toBe(200);
    expect(fourGoblins2024.adjustedXp).toBe(200);
    expect(fourGoblins2024.difficulty).toBe("low");

    const moderate2024 = estimateEncounterDifficulty(
      [1, 1, 1, 1],
      [100, 100, 100],
      "dnd5e-2024",
    );
    expect(moderate2024.adjustedXp).toBe(300);
    expect(moderate2024.difficulty).toBe("moderate");

    const high2024 = estimateEncounterDifficulty(
      [1, 1, 1, 1],
      [200, 200],
      "dnd5e-2024",
    );
    expect(high2024.adjustedXp).toBe(400);
    expect(high2024.difficulty).toBe("high");
  });

  it("computes server-authoritative player attacks from weapon & stats", () => {
    const rapier = computeAuthoritativePlayerAttack({
      level: 5,
      classSlug: "rogue",
      abilities: { str: 10, dex: 18 },
      weapon: {
        name: "Rapier +1",
        damageDice: "1d8",
        damageType: "piercing",
        finesse: true,
        magicBonus: 1,
      },
    });
    // DEX +4, PB +3, magic +1 => +8 to hit, 1d8+5 damage
    expect(rapier.attackBonus).toBe(8);
    expect(rapier.damageDice).toBe("1d8+5");

    const monkUnarmed = computeAuthoritativePlayerAttack({
      level: 5,
      classSlug: "monk",
      abilities: { str: 10, dex: 16 },
      weapon: null,
    });
    // Monk Lv5: Martial Arts 1d8 + DEX (+3), to hit +3 + 3 PB = +6
    expect(monkUnarmed.attackBonus).toBe(6);
    expect(monkUnarmed.damageDice).toBe("1d8+3");
  });

  it("formats fractional challenge ratings cleanly", () => {
    expect(formatChallengeRating(0.125)).toBe("1/8");
    expect(formatChallengeRating(0.25)).toBe("1/4");
    expect(formatChallengeRating(0.5)).toBe("1/2");
    expect(formatChallengeRating(5)).toBe("5");
  });
});

describe("resolveCombatAttack (hit / miss / crit / fumble)", () => {
  it("resolves a normal HIT when d20 + bonus >= target AC", () => {
    // d20 = 11 (+5 = 16 >= AC 15), damage 1d8+3 -> die = 6 => 9
    const res = resolveCombatAttack(
      { attackBonus: 5, targetAc: 15, damageDice: "1d8+3", mode: "normal" },
      sequenceRandom([11, 6]),
    );
    expect(res.outcome).toBe("hit");
    expect(res.isHit).toBe(true);
    expect(res.isCrit).toBe(false);
    expect(res.naturalD20).toBe(11);
    expect(res.attackTotal).toBe(16);
    expect(res.damageTotal).toBe(9);
  });

  it("resolves a MISS / EVADED when d20 + bonus < target AC", () => {
    // d20 = 8 (+5 = 13 < AC 15) => miss, 0 damage
    const res = resolveCombatAttack(
      { attackBonus: 5, targetAc: 15, damageDice: "1d8+3", mode: "normal" },
      sequenceRandom([8]),
    );
    expect(res.outcome).toBe("miss");
    expect(res.isHit).toBe(false);
    expect(res.damageTotal).toBe(0);
    expect(res.damageBreakdown).toBeNull();
  });

  it("resolves a CRITICAL HIT on Nat 20 regardless of AC and doubles damage dice only", () => {
    // d20 = 20 (+0 = 20 < AC 25, still crits!), damage 1d8+3 becomes 2d8+3 -> [5, 7] + 3 = 15
    const res = resolveCombatAttack(
      { attackBonus: 0, targetAc: 25, damageDice: "1d8+3", mode: "normal" },
      sequenceRandom([20, 5, 7]),
    );
    expect(res.outcome).toBe("critical_hit");
    expect(res.isHit).toBe(true);
    expect(res.isCrit).toBe(true);
    expect(res.damageFormula).toBe("2d8+3");
    expect(res.damageTotal).toBe(15);
  });

  it("resolves a CRITICAL MISS on Nat 1 even when bonus would beat AC", () => {
    // d20 = 1 (+15 = 16 >= AC 10, still critical miss!)
    const res = resolveCombatAttack(
      { attackBonus: 15, targetAc: 10, damageDice: "2d6+5", mode: "normal" },
      sequenceRandom([1]),
    );
    expect(res.outcome).toBe("critical_miss");
    expect(res.isHit).toBe(false);
    expect(res.isFumble).toBe(true);
    expect(res.damageTotal).toBe(0);
  });

  it("supports advantage and disadvantage on the d20 attack roll", () => {
    // Advantage rolls [4, 17] -> keeps 17 (+3 = 20 >= AC 18), damage 1d6 -> 4
    const adv = resolveCombatAttack(
      { attackBonus: 3, targetAc: 18, damageDice: "1d6", mode: "advantage" },
      sequenceRandom([4, 17, 4]),
    );
    expect(adv.d20Rolls).toEqual([4, 17]);
    expect(adv.naturalD20).toBe(17);
    expect(adv.outcome).toBe("hit");
    expect(adv.damageTotal).toBe(4);

    // Disadvantage rolls [18, 5] -> keeps 5 (+3 = 8 < AC 12) => miss
    const dis = resolveCombatAttack(
      { attackBonus: 3, targetAc: 12, damageDice: "1d6", mode: "disadvantage" },
      sequenceRandom([18, 5]),
    );
    expect(dis.d20Rolls).toEqual([18, 5]);
    expect(dis.naturalD20).toBe(5);
    expect(dis.outcome).toBe("miss");
    expect(dis.damageTotal).toBe(0);
  });
});

describe("Dry Run UX Helpers (Enemy HP Masking & Anti-Friendly-Fire)", () => {
  it("masks monster HP for players as percentage + condition status (no literal HP)", () => {
    expect(formatEnemyHealthForPlayer(13, 13).label).toBe("100% · Sehat");
    expect(formatEnemyHealthForPlayer(10, 13).label).toBe("~77% · Terluka");
    expect(formatEnemyHealthForPlayer(5, 13).label).toBe("~38% · Berdarah");
    expect(formatEnemyHealthForPlayer(2, 13).label).toBe("~15% · Sekarat");
    expect(formatEnemyHealthForPlayer(0, 13).label).toBe("0% · Tewas");
    // Never leaks literal fraction
    expect(formatEnemyHealthForPlayer(5, 13).label).not.toContain("5/13");
  });

  it("prevents friendly fire on default attack targets for both Monsters and PCs", () => {
    const combatants = [
      { id: "m1", kind: "monster" as const, hp_current: 13, is_hidden: false },
      { id: "m2", kind: "monster" as const, hp_current: 9, is_hidden: false },
      { id: "pc1", kind: "pc" as const, hp_current: 0, is_hidden: false },
      { id: "pc2", kind: "pc" as const, hp_current: 18, is_hidden: false },
      { id: "npc1", kind: "npc" as const, hp_current: 10, is_hidden: false },
    ];

    // Monster attacker defaults to alive PC (pc2), skipping dead pc1 & fellow monster m2
    const monsterRes = getFilteredAttackTargets(combatants[0]!, combatants, true);
    expect(monsterRes.defaultTarget?.id).toBe("pc2");

    // PC attacker defaults to alive Monster (m1) AND hides fellow PCs (pc1) to prevent friendly fire
    const pcRes = getFilteredAttackTargets(combatants[3]!, combatants, false);
    expect(pcRes.defaultTarget?.id).toBe("m1");
    expect(pcRes.targets.some((t) => t.kind === "pc")).toBe(false);
  });

  it("suggests hybrid default conditions for monster attacks while remaining optional", () => {
    expect(ATTACK_CONDITION_OPTIONS).toContain("Poisoned");
    expect(suggestMonsterAttackCondition("Giant Wolf Spider", "giant-wolf-spider")).toBe(
      "Poisoned",
    );
    expect(suggestMonsterAttackCondition("Dire Wolf", "dire-wolf")).toBe("Prone");
    expect(suggestMonsterAttackCondition("Ancient Red Dragon")).toBe("Frightened");
    expect(suggestMonsterAttackCondition("Mimic")).toBe("Restrained");
    expect(suggestMonsterAttackCondition("Goblin #1", "goblin")).toBe("");
  });
});
