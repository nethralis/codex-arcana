import { create } from "zustand";

export type CenterDiceOutcomeTone =
  | "success"
  | "fail"
  | "crit"
  | "fumble"
  | "neutral";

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
  /** Optional callback fired ONCE right when the dice overlay closes (tap anywhere or 1s auto-close). */
  onDismiss?: () => void;
}

export interface ActiveCenterDiceRoll extends CenterDiceRollPayload {
  id: string;
}

interface DiceOverlayStore {
  activeRoll: ActiveCenterDiceRoll | null;
  triggerRoll: (payload: CenterDiceRollPayload) => void;
  dismissRoll: () => void;
}

let seq = 0;

export const useDiceOverlayStore = create<DiceOverlayStore>((set) => ({
  activeRoll: null,
  triggerRoll: (payload) => {
    seq += 1;
    set({
      activeRoll: {
        ...payload,
        id: payload.id ?? `dice-overlay-${Date.now()}-${seq}`,
      },
    });
  },
  dismissRoll: () => set({ activeRoll: null }),
}));
