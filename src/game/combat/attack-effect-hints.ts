/**
 * Evaluates active buffs, debuffs, concentration effects, and conditions between
 * an attacker and a target so the DM immediately sees whether to pick
 * Advantage, Disadvantage, or Normal (both in "Izin Serang Combat DM" and when
 * a DM monster attacks a player!).
 */

export type AttackEffectHintTone =
  | "advantage"
  | "disadvantage"
  | "bonus"
  | "warning"
  | "info";

export interface AttackEffectHint {
  id: string;
  label: string;
  tone: AttackEffectHintTone;
}

export interface AttackEffectSummary {
  hints: AttackEffectHint[];
  recommendedRollMode: "normal" | "advantage" | "disadvantage";
}

export interface AttackEffectCombatantInput {
  conditions?: string[] | null;
  concentration_spell?: string | null;
  is_concentrating?: boolean | null;
  notes?: string | null;
}

function normalizeConditions(list: string[] | null | undefined): string[] {
  return (list ?? [])
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

function hasCond(conds: string[], pattern: RegExp): boolean {
  return conds.some((c) => pattern.test(c));
}

export function evaluateCombatAttackEffects(input: {
  attacker: AttackEffectCombatantInput;
  target: AttackEffectCombatantInput;
  distanceSq?: number | null;
  isRanged?: boolean | null;
}): AttackEffectSummary {
  const atkConds = normalizeConditions(input.attacker.conditions);
  const tgtConds = normalizeConditions(input.target.conditions);
  const atkConc = (input.attacker.concentration_spell ?? "").trim().toLowerCase();
  const hints: AttackEffectHint[] = [];
  let hasAdv = false;
  let hasDis = false;

  const pushHint = (id: string, label: string, tone: AttackEffectHintTone) => {
    if (hints.some((h) => h.id === id)) return;
    hints.push({ id, label, tone });
    if (tone === "advantage") hasAdv = true;
    if (tone === "disadvantage") hasDis = true;
  };

  // --- Attacker buffs / advantage ---
  if (hasCond(atkConds, /dibantu|helped/)) {
    pushHint("atk_helped", "🤝 Helped (Advantage)", "advantage");
  }
  if (hasCond(atkConds, /reckless/)) {
    pushHint("atk_reckless", "💢 Reckless (Advantage)", "advantage");
  }
  if (hasCond(atkConds, /invisible/)) {
    pushHint("atk_invisible", "👻 Penyerang Invisible (Advantage)", "advantage");
  }
  if (hasCond(atkConds, /\brag(e|ing)\b/)) {
    pushHint("atk_rage", "🔥 Rage (+2 Dmg Melee)", "bonus");
  }
  if (hasCond(atkConds, /\bbless(ed)?\b/)) {
    pushHint("atk_bless", "✨ Bless (+1d4 Hit)", "bonus");
  }
  if (
    /hunter'?s\s*mark/i.test(atkConc) ||
    hasCond(tgtConds, /hunter'?s\s*mark|marked/)
  ) {
    pushHint("atk_hunters_mark", "🎯 Hunter's Mark (+1d6)", "bonus");
  }
  if (/^hex\b/i.test(atkConc) || hasCond(tgtConds, /\bhex(ed)?\b/)) {
    pushHint("atk_hex", "🔮 Hex (+1d6 Necrotic)", "bonus");
  }

  // --- Attacker debuffs / disadvantage ---
  if (hasCond(atkConds, /poisoned/)) {
    pushHint("atk_poisoned", "🧪 Penyerang Poisoned (Disadvantage)", "disadvantage");
  }
  if (hasCond(atkConds, /blinded/)) {
    pushHint("atk_blinded", "🙈 Penyerang Blinded (Disadvantage)", "disadvantage");
  }
  if (hasCond(atkConds, /frightened/)) {
    pushHint("atk_frightened", "😱 Penyerang Frightened (Disadvantage)", "disadvantage");
  }
  if (hasCond(atkConds, /restrained/)) {
    pushHint("atk_restrained", "⛓️ Penyerang Restrained (Disadvantage)", "disadvantage");
  }
  if (hasCond(atkConds, /prone/)) {
    pushHint("atk_prone", "⬇️ Penyerang Prone (Disadvantage)", "disadvantage");
  }
  if (hasCond(atkConds, /\bbane\b/)) {
    pushHint("atk_bane", "💀 Penyerang Bane (-1d4 Hit)", "warning");
  }
  if (hasCond(atkConds, /exhaustion/)) {
    pushHint("atk_exhaustion", "🥵 Penyerang Exhaustion", "warning");
  }

  // --- Target defensive buffs / disadvantage for attacker ---
  if (hasCond(tgtConds, /dodging/)) {
    pushHint("tgt_dodging", "🛡️ Target Dodging (Disadvantage)", "disadvantage");
  }
  if (hasCond(tgtConds, /shield/)) {
    pushHint("tgt_shield", "🛡️ Shield (+5 AC)", "warning");
  }
  if (hasCond(tgtConds, /invisible/)) {
    pushHint("tgt_invisible", "👻 Target Invisible (Disadvantage)", "disadvantage");
  }
  if (hasCond(tgtConds, /\brag(e|ing)\b/)) {
    pushHint("tgt_rage", "🔥 Target Rage (Resist Fisik ½)", "warning");
  }

  // --- Target vulnerabilities / advantage for attacker ---
  if (hasCond(tgtConds, /paralyzed/)) {
    pushHint("tgt_paralyzed", "🧊 Target Paralyzed (Adv · Auto-Crit 1 sq)", "advantage");
  }
  if (hasCond(tgtConds, /unconscious/)) {
    pushHint("tgt_unconscious", "💤 Target Unconscious (Adv · Auto-Crit 1 sq)", "advantage");
  }
  if (hasCond(tgtConds, /stunned/)) {
    pushHint("tgt_stunned", "⚡ Target Stunned (Advantage)", "advantage");
  }
  if (hasCond(tgtConds, /restrained/)) {
    pushHint("tgt_restrained", "⛓️ Target Restrained (Advantage)", "advantage");
  }
  if (hasCond(tgtConds, /blinded/)) {
    pushHint("tgt_blinded", "🙈 Target Blinded (Advantage)", "advantage");
  }
  if (hasCond(tgtConds, /reckless/)) {
    pushHint("tgt_reckless", "💢 Target Reckless (Advantage)", "advantage");
  }
  if (hasCond(tgtConds, /guiding\s*bolt|faerie\s*fire/)) {
    pushHint("tgt_lit", "✨ Target Bercahaya (Advantage)", "advantage");
  }
  if (hasCond(tgtConds, /prone/)) {
    const dist = input.distanceSq ?? null;
    if (dist !== null && dist <= 1 && !input.isRanged) {
      pushHint("tgt_prone_melee", "⬇️ Target Prone (Melee Advantage)", "advantage");
    } else if ((dist !== null && dist > 1) || input.isRanged) {
      pushHint("tgt_prone_ranged", "⬇️ Target Prone (Ranged Disadvantage)", "disadvantage");
    } else {
      pushHint("tgt_prone", "⬇️ Target Prone (1 sq Adv / >1 sq Dis)", "info");
    }
  }

  // D&D 5e: Advantage + Disadvantage cancel out to Normal
  const recommendedRollMode: "normal" | "advantage" | "disadvantage" =
    hasAdv && hasDis
      ? "normal"
      : hasAdv
        ? "advantage"
        : hasDis
          ? "disadvantage"
          : "normal";

  return { hints, recommendedRollMode };
}
