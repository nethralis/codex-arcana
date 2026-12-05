export const MAX_STORY_HISTORY = 30;

export interface StoryHistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createStoryHistory<T>(initial: T): StoryHistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

/**
 * Pushes a new present state onto the client-side undo stack (capped at `maxSteps`).
 * When `coalesce === true` (e.g. rapid keystrokes within 700ms), replaces `present`
 * without growing `past` so Undo steps cleanly per edit gesture instead of per character.
 */
export function pushStorySnapshot<T>(
  history: StoryHistoryState<T>,
  nextPresent: T,
  options?: { maxSteps?: number; coalesce?: boolean },
): StoryHistoryState<T> {
  if (Object.is(history.present, nextPresent)) {
    return history;
  }
  const maxSteps = options?.maxSteps ?? MAX_STORY_HISTORY;
  if (options?.coalesce && history.past.length > 0) {
    return {
      past: history.past,
      present: nextPresent,
      future: [],
    };
  }
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > maxSteps
      ? nextPast.slice(nextPast.length - maxSteps)
      : nextPast;
  return {
    past: trimmedPast,
    present: nextPresent,
    future: [],
  };
}

export function undoStoryHistory<T>(
  history: StoryHistoryState<T>,
): StoryHistoryState<T> {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_STORY_HISTORY),
  };
}

export function redoStoryHistory<T>(
  history: StoryHistoryState<T>,
): StoryHistoryState<T> {
  if (history.future.length === 0) return history;
  const next = history.future[0]!;
  return {
    past: [...history.past, history.present].slice(-MAX_STORY_HISTORY),
    present: next,
    future: history.future.slice(1),
  };
}
