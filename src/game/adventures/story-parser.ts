import type { Locale } from "@/lib/i18n/translations";
import type { SkillCheckType } from "@/game/skills/check-engine";

export interface LocalizedText {
  id: string;
  en: string;
}

export function pickLocalized(
  text: LocalizedText | string,
  locale: Locale,
): string {
  if (typeof text === "string") return text;
  return locale === "en" ? text.en : text.id;
}

export type TriggerCategory = "npc" | "object" | "obstacle" | "clue" | "boss";

export type AmbientMood =
  | "tavern"
  | "village_rain"
  | "wilderness_night"
  | "crypt_cavern"
  | "coastal_waves"
  | "volcano_boss";

export interface InteractiveActionOption {
  id: string;
  label: LocalizedText;
  /**
   * 'check' (default): risky/uncertain action requiring a Skill Check / Saving Throw + DC.
   * 'auto': trivial/no-risk action (buying a drink, casual greeting) that succeeds automatically without rolling.
   */
  rollMode?: "check" | "auto";
  checkType: SkillCheckType;
  /** Must match a valid ruleset skill key (e.g. 'persuasion', 'sleight_of_hand') or ability key ('str'..'cha'). */
  skillKey: string;
  skillLabel: LocalizedText;
  /** 0 for rollMode='auto', 8..25 for rollMode='check' */
  dc: number;
  /**
   * Optional Baldur's Gate 3-style Class-specific tag(s), e.g. ['Druid', 'Ranger'] or ['Rogue'].
   * Always rendered alongside General options so any party can clear the scene while matching classes unlock unique routes.
   */
  classTags?: string[];
  /** 1 concise, punchy sentence describing success (or automatic) outcome */
  onSuccess: LocalizedText;
  /** 1 concise, punchy sentence describing failure outcome (for rollMode='check') */
  onFailure: LocalizedText;
}

export interface InteractiveTrigger {
  id: string;
  phrase: LocalizedText;
  category: TriggerCategory;
  npcQuote?: LocalizedText;
  contextHint: LocalizedText;
  actions: InteractiveActionOption[];
  /** Optional linked Animal Companion preset ID (e.g. 'wolf', 'owl', 'ember-hound') */
  companionPresetId?: string;
}

export type StoryBlockKind = "read_aloud" | "dm_note";

export interface StoryBlock {
  kind: StoryBlockKind;
  /** Prose containing optional [[trigger_id|Underlined Phrase]] tokens. */
  text: LocalizedText;
}

export type StoryChapterKey =
  | "act1"
  | "act2"
  | "act3"
  | "act4"
  | "act5"
  | "act6";

export interface SceneObjectiveItem {
  id: string;
  label: LocalizedText;
}

export interface SceneObjectivePin {
  triggerId: string;
  label: LocalizedText;
  /** Optional pin icon type for custom & built-in interactive pins */
  pinType?: "location" | "npc" | "trap" | "loot" | "combat";
  /**
   * Optional explicit visibility override for Player Handouts:
   * - true  = 👁️ Terlihat Pemain (Publik)
   * - false = 🔒 Khusus DM (Tersembunyi)
   * When omitted, defaults by pinType (NPC/Lokasi/Combat = true; Trap/Loot = false).
   */
  visibleToPlayers?: boolean;
  /** Horizontal percentage (0..100) on the 16:9 scene illustration */
  x: number;
  /** Vertical percentage (0..100) on the 16:9 scene illustration */
  y: number;
}

export interface SceneIllustrationSpec {
  imageUrl: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  pins: SceneObjectivePin[];
}

export interface InlinePortraitCardSpec {
  triggerId: string;
  /** Renders inline immediately after this block index inside the novel flow */
  afterBlockIndex: number;
  name: LocalizedText;
  role: LocalizedText;
  imageUrl: string;
  kind: "npc" | "monster";
}

export interface InlineItemCardSpec {
  id: string;
  triggerId?: string;
  /** Renders inline immediately after this block index inside the novel flow */
  afterBlockIndex: number;
  name: LocalizedText;
  /** Strictly player-safe visual description projected to players via Live Handout */
  visibleDescription: LocalizedText;
  /** Strictly DM-only mechanical stats / curse / lore note (NEVER sent to players) */
  dmNote: LocalizedText;
  imageUrl: string;
  rarity: "common" | "uncommon" | "rare" | "very_rare" | "artifact";
  /** Optional inventory category used when DM grants this item to players */
  category?: "weapon" | "armor" | "shield" | "consumable" | "gear" | "tool" | "magic" | "treasure" | "custom";
  /** Optional item weight in lb */
  weight?: number;
}

export interface InlineCompanionCardSpec {
  id: string;
  triggerId?: string;
  afterBlockIndex: number;
  name: LocalizedText;
  species: string;
  statsSummary: string;
  description: LocalizedText;
  imageUrl: string;
  presetId?: string;
}

export interface StorySceneVisuals {
  illustration: SceneIllustrationSpec;
  inlinePortraits: InlinePortraitCardSpec[];
  inlineItems?: InlineItemCardSpec[];
  inlineCompanions?: InlineCompanionCardSpec[];
}

export interface StoryScene {
  id: string;
  chapterKey: StoryChapterKey;
  actNumber: number;
  actTitle: LocalizedText;
  title: LocalizedText;
  locationName: LocalizedText;
  ambientMood: AmbientMood;
  /** Checkable DM objectives for this chapter (persisted per campaign). */
  objectives: SceneObjectiveItem[];
  /** Optional Village/Tavern Shop catalog ID for tavern/village chapters. */
  shopId?: string;
  /** Ordered novel-style reading flow blending read-aloud narration/dialogue & concise DM beats. */
  blocks: StoryBlock[];
  dmTips: LocalizedText[];
  triggers: InteractiveTrigger[];
  linkedEncounterName?: LocalizedText;
}

export interface ImprovDcRow {
  dc: number;
  difficulty: LocalizedText;
  whenToUse: LocalizedText;
  example: LocalizedText;
}

export interface ImprovNpcReaction {
  npcName: string;
  role: LocalizedText;
  catchphrase: LocalizedText;
  ifFriendly: LocalizedText;
  ifSuspicious: LocalizedText;
  ifThreatened: LocalizedText;
}

export interface DmImprovCheatSheet {
  dcTable: ImprovDcRow[];
  npcReactions: ImprovNpcReaction[];
}

export type ParsedStorySegment =
  | { type: "text"; text: string }
  | { type: "trigger"; label: string; trigger: InteractiveTrigger };

const TRIGGER_TOKEN_REGEX = /\[\[([a-zA-Z0-9_-]+)\|([^\]]+)\]\]/g;

/**
 * Parses an interactive DM narrative string containing `[[trigger_id|Phrase]]`
 * tokens into ordered plain-text and interactive trigger segments.
 */
export function parseInteractiveText(
  body: string,
  triggers: readonly InteractiveTrigger[],
): ParsedStorySegment[] {
  const triggerById = new Map(triggers.map((tr) => [tr.id, tr]));
  const segments: ParsedStorySegment[] = [];
  let lastIndex = 0;

  for (const match of body.matchAll(TRIGGER_TOKEN_REGEX)) {
    const matchStart = match.index ?? 0;
    if (matchStart > lastIndex) {
      segments.push({
        type: "text",
        text: body.slice(lastIndex, matchStart),
      });
    }

    const triggerId = match[1] ?? "";
    const label = match[2] ?? "";
    const trigger = triggerById.get(triggerId);
    if (trigger) {
      segments.push({ type: "trigger", label, trigger });
    } else {
      segments.push({ type: "text", text: label });
    }

    lastIndex = matchStart + match[0].length;
  }

  if (lastIndex < body.length) {
    segments.push({
      type: "text",
      text: body.slice(lastIndex),
    });
  }

  return segments;
}

export const ADVENTURE_PACK_MARKER_PREFIX = "[ADVENTURE_PACK_ID:";

export function formatAdventurePackMarker(packId: string): string {
  return `${ADVENTURE_PACK_MARKER_PREFIX}${packId}]`;
}

/**
 * Extracts the most recently loaded Adventure Pack ID from DM-only campaign notes.
 */
export function extractLoadedPackIdFromNotes(
  notes: readonly { content: string; is_dm_only: boolean }[],
): string | null {
  for (const note of notes) {
    if (!note.is_dm_only) continue;
    const match = note.content.match(/\[ADVENTURE_PACK_ID:([a-z0-9-]+)\]/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}
