/**
 * Tool-Gated DM Assistant Engine (pure deterministic tools).
 *
 * Architectural invariant:
 * The assistant NEVER directly mutates database rows, HP, or game state.
 * Every mechanical result (dice rolls, encounter XP difficulty, NPC/Quest drafts)
 * is produced by validated deterministic functions and returned as structured
 * tool payloads that the DM explicitly inspects and chooses whether to save.
 */

import { roll } from "@/game/dice/roller";
import { estimateEncounterDifficulty } from "@/game/combat/engine";

export type DmToolResult =
  | {
      tool: "roll_dice";
      title: string;
      summary: string;
      payload: {
        formula: string;
        total: number;
        breakdown: string;
        isCritical: boolean;
        isFumble: boolean;
      };
    }
  | {
      tool: "encounter_builder";
      title: string;
      summary: string;
      payload: {
        partySize: number;
        partyLevel: number;
        difficulty: string;
        totalXp: number;
        suggestedMonsters: { name: string; cr: number; count: number; xp: number }[];
      };
    }
  | {
      tool: "draft_npc";
      title: string;
      summary: string;
      payload: {
        name: string;
        titleRole: string;
        species: string;
        alignment: string;
        disposition: "ally" | "friendly" | "neutral" | "suspicious" | "hostile";
        personality: string;
        motivation: string;
        dmSecrets: string;
        dmPlotHooks: string;
      };
    }
  | {
      tool: "draft_quest";
      title: string;
      summary: string;
      payload: {
        title: string;
        summary: string;
        priority: "main" | "side" | "urgent";
        rewardSummary: string;
        objectives: string[];
      };
    }
  | {
      tool: "rules_lookup";
      title: string;
      summary: string;
      payload: {
        topic: string;
        ruleText: string;
      };
    };

const MONSTER_TEMPLATES = [
  { name: "Kobold", cr: 0.125, xp: 25 },
  { name: "Goblin", cr: 0.25, xp: 50 },
  { name: "Skeleton", cr: 0.25, xp: 50 },
  { name: "Wolf", cr: 0.25, xp: 50 },
  { name: "Orc", cr: 0.5, xp: 100 },
  { name: "Ghoul", cr: 1, xp: 200 },
  { name: "Dire Wolf", cr: 1, xp: 200 },
  { name: "Ogre", cr: 2, xp: 450 },
  { name: "Owlbear", cr: 3, xp: 700 },
  { name: "Manticore", cr: 3, xp: 700 },
  { name: "Troll", cr: 5, xp: 1800 },
  { name: "Young Red Dragon", cr: 10, xp: 5900 },
] as const;

const NPC_FIRST = ["Kaelen", "Mira", "Torin", "Sylvara", "Dorian", "Vesper", "Bram", "Lyra"];
const NPC_LAST = ["Ashford", "Ironveil", "Duskwhisper", "Stonehelm", "Ravencrest", "Emberfall"];
const NPC_SPECIES = ["Human", "Elf", "Dwarf", "Tiefling", "Halfling", "Goliath", "Dragonborn", "Gnome"];
const NPC_ROLES = [
  "Guild Quartermaster",
  "Retired Monster Hunter",
  "Harbor Cartographer",
  "Alchemical Apothecary",
  "Archivist of Oaths",
  "Smuggler Captain",
];
const NPC_PERSONALITIES = [
  "Speaks softly while drumming fingers on a silver coin.",
  "Blunt and practical, fiercely loyal once trust is earned.",
  "Nervous laugh, constantly checks doors and windows.",
  "Formal courtly manners masking a sharp streetwise wit.",
];
const NPC_MOTIVATIONS = [
  "Repay a blood debt before the solstice moon rises.",
  "Recover a vanished expedition ledger from the sunken vaults.",
  "Protect their ward from an encroaching noble faction.",
];
const NPC_SECRETS = [
  "Secretly works as an informant for a masked syndicate.",
  "Possesses half of an ancient planar key hidden in their boots.",
  "Witnessed the true culprit behind last month's arson.",
];

const QUEST_HOOKS = [
  {
    title: "Echoes Beneath the Salt Spire",
    summary: "Fishermen report a glowing fissure opening beneath the abandoned watchtower whenever the tide recedes.",
    priority: "main" as const,
    rewardSummary: "450 gp + Cloak of Protection",
    objectives: [
      "Interview the surviving lighthouse keeper",
      "Descend into the flooded crypt at low tide",
      "Seal or claim the arcane beacon",
    ],
  },
  {
    title: "The Counterfeit Signet",
    summary: "Someone is stamping royal writs with an identical seal, diverting supply caravans into the Deadwoods.",
    priority: "urgent" as const,
    rewardSummary: "300 gp + Favor of the Magistrate",
    objectives: [
      "Inspect the forged customs manifest",
      "Track the midnight courier to the old mill",
      "Recover the stolen signet ring",
    ],
  },
  {
    title: "Ashes of the Forge-Heart",
    summary: "An ancient dwarven furnace re-ignited on its own after a century, luring fire elementals into the mines.",
    priority: "side" as const,
    rewardSummary: "600 gp + +1 Weapon Forging Voucher",
    objectives: [
      "Reach the lower foundry gallery",
      "Calm or defeat the unbound flame guardian",
    ],
  },
];

const RULES_QUICK_REF: { keywords: string[]; topic: string; ruleText: string }[] = [
  {
    keywords: ["concentration", "konsentrasi"],
    topic: "Concentration Saves (5e)",
    ruleText:
      "When you take damage while concentrating on a spell, make a Constitution saving throw. DC = max(10, floor(damage / 2)). Taking damage from multiple sources requires a separate save for each source.",
  },
  {
    keywords: ["grapple", "pegang", "shove"],
    topic: "Grappling & Shoving (SRD 5.2)",
    ruleText:
      "When using an Unarmed Strike to Grapple, the target makes a Strength or Dexterity saving throw against DC = 8 + STR mod + Proficiency Bonus. While Grappled, the target's Speed is 0 and it has Disadvantage on attacks against targets other than the grappler.",
  },
  {
    keywords: ["death", "mati", "dying", "save"],
    topic: "Death Saving Throws",
    ruleText:
      "At 0 HP, roll 1d20 at the start of your turn (no modifiers). 10+ is a success, 9 or lower is a failure. Three successes stabilize you; three failures mean death. Natural 20 restores 1 HP; Natural 1 counts as two failures.",
  },
  {
    keywords: ["cover", "lindung"],
    topic: "Cover Bonuses",
    ruleText:
      "Half Cover: +2 bonus to AC and Dexterity saving throws. Three-Quarters Cover: +5 bonus to AC and Dexterity saving throws. Total Cover: cannot be targeted directly by an attack or spell.",
  },
];

function pickDeterministic<T>(arr: readonly T[], seed: number): T {
  const idx = Math.abs(seed) % arr.length;
  return arr[idx]!;
}

/**
 * Parses a DM prompt and dispatches to the matching validated deterministic game tool.
 */
export function runValidatedDmTool(
  prompt: string,
  seedInput = Date.now(),
): DmToolResult {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();

  // 1. Dice Roll Tool (e.g. "roll 2d20kh1+5" or "2d6+3")
  const diceMatch = clean.match(/\b(\d*d\d+(?:k[hl]\d+|d[hl]\d+)?(?:[+-]\d+)?)\b/i);
  if (diceMatch && (lower.includes("roll") || lower.includes("lempar") || clean === diceMatch[1])) {
    const formula = diceMatch[1]!;
    try {
      const result = roll(formula);
      return {
        tool: "roll_dice",
        title: `Validated Roll: ${result.notation}`,
        summary: `Rolled ${result.total} via CSPRNG (${result.breakdown}).`,
        payload: {
          formula: result.notation,
          total: result.total,
          breakdown: result.breakdown,
          isCritical: result.isCriticalHit,
          isFumble: result.isCriticalFail,
        },
      };
    } catch {
      // Fall through to other tools if formula isn't valid dice
    }
  }

  // 2. Encounter Budget Tool (e.g. "encounter for 4 level 3" / "pertarungan 4 pemain level 5")
  if (
    lower.includes("encounter") ||
    lower.includes("combat") ||
    lower.includes("pertarungan") ||
    lower.includes("monster") ||
    lower.includes("balance")
  ) {
    const sizeMatch = lower.match(/(\d+)\s*(?:player|pc|hero|pemain|party)/);
    const levelMatch = lower.match(/(?:level|lv|lvl)\s*(\d+)/);
    const partySize = Math.min(8, Math.max(1, Number(sizeMatch?.[1] ?? 4)));
    const partyLevel = Math.min(20, Math.max(1, Number(levelMatch?.[1] ?? 3)));
    const wantHard = lower.includes("hard") || lower.includes("deadly") || lower.includes("sulit");

    const targetCr = Math.max(0.25, Math.min(10, Math.round(partyLevel * (wantHard ? 0.75 : 0.45))));
    const primary =
      MONSTER_TEMPLATES.find((m) => m.cr >= targetCr) ??
      MONSTER_TEMPLATES[MONSTER_TEMPLATES.length - 1]!;
    const minion = MONSTER_TEMPLATES.find((m) => m.cr <= Math.max(0.25, primary.cr / 2)) ?? MONSTER_TEMPLATES[1]!;

    const primaryCount = wantHard ? 2 : 1;
    const minionCount = Math.max(1, Math.min(4, Math.floor(partySize / 2)));

    const suggestedMonsters = [
      { name: primary.name, cr: primary.cr, count: primaryCount, xp: primary.xp },
      ...(minion.name !== primary.name
        ? [{ name: minion.name, cr: minion.cr, count: minionCount, xp: minion.xp }]
        : []),
    ];

    const partyLevels = Array.from({ length: partySize }, () => partyLevel);
    const xpInputs = suggestedMonsters.flatMap((m) =>
      Array.from({ length: m.count }, () => m.xp),
    );
    const diff = estimateEncounterDifficulty(partyLevels, xpInputs);

    return {
      tool: "encounter_builder",
      title: `Balanced Encounter (${partySize} PCs · Lv ${partyLevel})`,
      summary: `Rated ${diff.difficulty.toUpperCase()} (${diff.adjustedXp} adjusted XP) using deterministic SRD thresholds.`,
      payload: {
        partySize,
        partyLevel,
        difficulty: diff.difficulty,
        totalXp: diff.adjustedXp,
        suggestedMonsters,
      },
    };
  }

  // 3. Rules Lookup Tool
  const matchedRule = RULES_QUICK_REF.find((r) =>
    r.keywords.some((kw) => lower.includes(kw)),
  );
  if (matchedRule || lower.includes("rule") || lower.includes("aturan")) {
    const rule = matchedRule ?? RULES_QUICK_REF[0]!;
    return {
      tool: "rules_lookup",
      title: rule.topic,
      summary: rule.ruleText,
      payload: {
        topic: rule.topic,
        ruleText: rule.ruleText,
      },
    };
  }

  // 4. Quest Hook Draft Tool
  if (
    lower.includes("quest") ||
    lower.includes("hook") ||
    lower.includes("misi") ||
    lower.includes("adventure")
  ) {
    const hook = pickDeterministic(QUEST_HOOKS, seedInput);
    return {
      tool: "draft_quest",
      title: `Quest Draft: ${hook.title}`,
      summary: hook.summary,
      payload: {
        title: hook.title,
        summary: hook.summary,
        priority: hook.priority,
        rewardSummary: hook.rewardSummary,
        objectives: [...hook.objectives],
      },
    };
  }

  // 5. Default: NPC Draft Tool (with isolated DM-only secret!)
  const first = pickDeterministic(NPC_FIRST, seedInput);
  const last = pickDeterministic(NPC_LAST, seedInput + 3);
  const species = pickDeterministic(NPC_SPECIES, seedInput + 5);
  const titleRole = pickDeterministic(NPC_ROLES, seedInput + 7);
  const personality = pickDeterministic(NPC_PERSONALITIES, seedInput + 11);
  const motivation = pickDeterministic(NPC_MOTIVATIONS, seedInput + 13);
  const dmSecrets = pickDeterministic(NPC_SECRETS, seedInput + 17);

  return {
    tool: "draft_npc",
    title: `NPC Draft: ${first} ${last}`,
    summary: `${species} ${titleRole} — includes an isolated DM-only secret ready to save.`,
    payload: {
      name: `${first} ${last}`,
      titleRole,
      species,
      alignment: "Neutral",
      disposition: "neutral",
      personality,
      motivation,
      dmSecrets,
      dmPlotHooks: `Appears when the party investigates: "${clean || "local rumors"}".`,
    },
  };
}
