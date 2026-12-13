import type { CharacterInventoryRow } from "@/types/database";

export interface InventoryUndoEntry {
  id: string;
  action: "delete" | "consume";
  label: string;
  /** Snapshot of the inventory row right BEFORE the action */
  before: CharacterInventoryRow;
  /** Snapshot right AFTER the action (null if deleted or reduced to 0) */
  after: CharacterInventoryRow | null;
}

export interface InventoryHistoryState {
  past: InventoryUndoEntry[];
  future: InventoryUndoEntry[];
}

const MAX_INVENTORY_HISTORY = 25;

export function pushInventoryHistory(
  state: InventoryHistoryState,
  entry: InventoryUndoEntry,
): InventoryHistoryState {
  const nextPast = [...state.past, entry].slice(-MAX_INVENTORY_HISTORY);
  return {
    past: nextPast,
    future: [],
  };
}

export function undoInventoryHistory(state: InventoryHistoryState): {
  nextHistory: InventoryHistoryState;
  entry: InventoryUndoEntry | null;
} {
  if (state.past.length === 0) {
    return { nextHistory: state, entry: null };
  }
  const entry = state.past[state.past.length - 1]!;
  return {
    nextHistory: {
      past: state.past.slice(0, -1),
      future: [entry, ...state.future].slice(0, MAX_INVENTORY_HISTORY),
    },
    entry,
  };
}

export function redoInventoryHistory(state: InventoryHistoryState): {
  nextHistory: InventoryHistoryState;
  entry: InventoryUndoEntry | null;
} {
  if (state.future.length === 0) {
    return { nextHistory: state, entry: null };
  }
  const entry = state.future[0]!;
  return {
    nextHistory: {
      past: [...state.past, entry].slice(-MAX_INVENTORY_HISTORY),
      future: state.future.slice(1),
    },
    entry,
  };
}

const USABLE_ITEM_NAME_PATTERN =
  /\b(potion|ramuan|elixir|antitoxin|holy\s+water|scroll|arrow|arrows|bolt|bolts|bullet|bullets|needle|needles|amunisi|dart|rations?|torch|obor|oil\s*\(flask\)|healer'?s\s+kit)\b/i;

/**
 * Returns true ONLY for consumable, potion, scroll, or ammunition items
 * that should display the "Pakai" button in the Character Inventory tab.
 */
export function isUsableInventoryItem(
  item: Pick<CharacterInventoryRow, "category" | "name">,
): boolean {
  if (item.category === "consumable") return true;
  if (item.category === "weapon" || item.category === "armor" || item.category === "shield") {
    return false;
  }
  return USABLE_ITEM_NAME_PATTERN.test(item.name);
}
