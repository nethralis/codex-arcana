import { create } from "zustand";

export type CenterDiceOutcomeTone =
  | "success"
  | "fail"
  | "crit"
  | "fumble"
  | "neutral";

export interface CenterDiceMultiRollCard {
  label: string;
  dieSides: number;
  rolled: number;
  bonus: number;
  total: number;
}

export interface CenterDiceRollPayload {
  id?: string;
  title: string;
  subtitle?: string;
  naturalD20: number;
  d20Rolls?: number[];
  mode?: "normal" | "advantage" | "disadvantage";
  modifier: number;
  total: number;
  breakdown?: string;
  outcomeLabel?: string;
  outcomeTone?: CenterDiceOutcomeTone;
  extraLine?: string;
  /** Sequential multi-roll cards (e.g. Magic Missile 1 -> 2 -> 3 Force darts) */
  multiRolls?: CenterDiceMultiRollCard[];
  /** Optional callback fired ONCE right when the dice overlay closes (tap anywhere or ×). */
  onDismiss?: () => void;
}

export interface ActiveCenterDiceRoll extends CenterDiceRollPayload {
  id: string;
}

const MAX_DISMISSED_ROLL_IDS = 200;

interface DiceOverlayStore {
  activeRoll: ActiveCenterDiceRoll | null;
  dismissedRollIds: Set<string>;
  triggerRoll: (payload: CenterDiceRollPayload) => void;
  dismissRoll: (rollId?: string) => void;
  isRollDismissed: (rollId: string) => boolean;
  resetDismissedRolls: () => void;
}

let seq = 0;

function appendDismissedId(prev: Set<string>, id: string): Set<string> {
  if (prev.has(id)) return prev;
  const next = new Set(prev);
  next.add(id);
  if (next.size > MAX_DISMISSED_ROLL_IDS) {
    const oldest = next.values().next().value;
    if (oldest !== undefined) next.delete(oldest);
  }
  return next;
}

export const useDiceOverlayStore = create<DiceOverlayStore>((set, get) => ({
  activeRoll: null,
  dismissedRollIds: new Set<string>(),
  triggerRoll: (payload) => {
    const explicitId = payload.id?.trim();
    if (explicitId && get().dismissedRollIds.has(explicitId)) {
      // Never re-open a dice roll result that the user has already dismissed!
      return;
    }
    seq += 1;
    set({
      activeRoll: {
        ...payload,
        id: explicitId || `dice-overlay-${Date.now()}-${seq}`,
      },
    });
  },
  dismissRoll: (rollId) =>
    set((state) => {
      const targetId = rollId ?? state.activeRoll?.id ?? null;
      const nextDismissed = targetId
        ? appendDismissedId(state.dismissedRollIds, targetId)
        : state.dismissedRollIds;
      const shouldClearActive =
        !rollId || !state.activeRoll || state.activeRoll.id === rollId;
      return {
        activeRoll: shouldClearActive ? null : state.activeRoll,
        dismissedRollIds: nextDismissed,
      };
    }),
  isRollDismissed: (rollId) => get().dismissedRollIds.has(rollId),
  resetDismissedRolls: () =>
    set({ activeRoll: null, dismissedRollIds: new Set<string>() }),
}));
