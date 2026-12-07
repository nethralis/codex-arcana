import { abilityModifier } from "@/game/rules/core";

export interface MonsterSpellEntry {
  spellId: string;
  slug: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  rangeText: string;
  duration: string;
  concentration: boolean;
  description: string;
}

export interface StoredMonsterSpellAction {
  kind: "spell";
  name: string;
  desc: string;
  spell: MonsterSpellEntry;
}

/**
 * Serializes a Monster/Boss spell into a backwards-compatible entry inside `monsters.actions` JSONB
 * so it displays nicely in Statblock UI and can be cast freely (0 Spell Slot limit) by DM in Combat!
 */
export function buildMonsterSpellActionEntry(
  spell: MonsterSpellEntry,
): StoredMonsterSpellAction {
  const lvlLabel = spell.level === 0 ? "Cantrip" : `Level ${spell.level}`;
  const concTag = spell.concentration ? " · Concentration" : "";
  return {
    kind: "spell",
    name: `✨ ${spell.name} (${lvlLabel})`,
    desc: `${spell.school} · ${spell.castingTime} · Jarak ${spell.rangeText} · Durasi ${spell.duration}${concTag}. ${spell.description}`.trim(),
    spell,
  };
}

/** Extracts all free-cast Monster/Boss spells stored in `monsters.actions` JSONB. */
export function extractMonsterSpells(actionsJson: unknown): MonsterSpellEntry[] {
  if (!Array.isArray(actionsJson)) return [];
  const out: MonsterSpellEntry[] = [];
  const seen = new Set<string>();
  for (const raw of actionsJson) {
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Partial<StoredMonsterSpellAction>;
    if (rec.kind === "spell" && rec.spell && typeof rec.spell.name === "string") {
      const sp = rec.spell;
      const key = sp.spellId || sp.slug || sp.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        spellId: String(sp.spellId || key),
        slug: String(sp.slug || sp.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
        name: String(sp.name),
        level: Number.isFinite(Number(sp.level)) ? Math.max(0, Math.min(9, Math.trunc(Number(sp.level)))) : 0,
        school: String(sp.school || "evocation"),
        castingTime: String(sp.castingTime || "1 Action"),
        rangeText: String(sp.rangeText || "60 feet"),
        duration: String(sp.duration || "Instantaneous"),
        concentration: Boolean(sp.concentration),
        description: String(sp.description || ""),
      });
    }
  }
  return out.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Extracts standard non-spell action entries from `monsters.actions` JSONB. */
export function extractMonsterNonSpellActions(
  actionsJson: unknown,
): Array<{ name: string; desc: string }> {
  if (!Array.isArray(actionsJson)) return [];
  return actionsJson
    .filter((raw): raw is { name: string; desc: string; kind?: string } => {
      if (!raw || typeof raw !== "object") return false;
      const r = raw as { name?: unknown; desc?: unknown; kind?: unknown };
      return r.kind !== "spell" && typeof r.name === "string" && typeof r.desc === "string";
    })
    .map((r) => ({ name: r.name, desc: r.desc }));
}

/**
 * Computes official D&D 5e Monster/Boss Spell Attack Bonus and Spell Save DC
 * from Challenge Rating proficiency bonus + highest mental ability score (INT/WIS/CHA).
 */
export function computeMonsterSpellcastingStats(monster: {
  int?: number | null;
  wis?: number | null;
  cha?: number | null;
  challenge_rating?: number | null;
}): {
  profBonus: number;
  castAbility: "int" | "wis" | "cha";
  castMod: number;
  spellAttackBonus: number;
  spellSaveDc: number;
} {
  const cr = Math.max(0, Number(monster.challenge_rating ?? 0) || 0);
  const profBonus =
    cr >= 29
      ? 9
      : cr >= 25
        ? 8
        : cr >= 21
          ? 7
          : cr >= 17
            ? 6
            : cr >= 13
              ? 5
              : cr >= 9
                ? 4
                : cr >= 5
                  ? 3
                  : 2;
  const intScore = monster.int ?? 10;
  const wisScore = monster.wis ?? 10;
  const chaScore = monster.cha ?? 10;
  let castAbility: "int" | "wis" | "cha" = "int";
  let bestScore = intScore;
  if (wisScore > bestScore) {
    bestScore = wisScore;
    castAbility = "wis";
  }
  if (chaScore > bestScore) {
    bestScore = chaScore;
    castAbility = "cha";
  }
  // Ensure Boss casters with low default INT/WIS/CHA (e.g. 8) still get at least +2 casting mod for fun play
  const castMod = Math.max(2, abilityModifier(bestScore));
  return {
    profBonus,
    castAbility,
    castMod,
    spellAttackBonus: profBonus + castMod,
    spellSaveDc: 8 + profBonus + castMod,
  };
}
