/**
 * Session-persistent dismissed notification/modal ID registry.
 * Prevents Supabase Realtime pushes, polling refreshes, or route navigations from
 * ever re-opening a notification or modal that the user explicitly closed.
 */

const MAX_IDS_PER_NAMESPACE = 200;
const memoryBuckets = new Map<string, Set<string>>();

function storageKey(namespace: string): string {
  return `codex_dismissed_${namespace}`;
}

function loadBucket(namespace: string): Set<string> {
  const existing = memoryBuckets.get(namespace);
  if (existing) return existing;

  const set = new Set<string>();
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(storageKey(namespace));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string" && item.trim()) {
              set.add(item);
            }
          }
        }
      }
    } catch {
      // Ignore storage access errors (private browsing / restricted iOS Safari)
    }
  }
  memoryBuckets.set(namespace, set);
  return set;
}

function saveBucket(namespace: string, set: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    const arr = Array.from(set).slice(-MAX_IDS_PER_NAMESPACE);
    window.sessionStorage.setItem(storageKey(namespace), JSON.stringify(arr));
  } catch {
    // Ignore quota/storage errors
  }
}

export function getDismissedIds(namespace: string): string[] {
  return Array.from(loadBucket(namespace));
}

export function markIdsDismissed(
  namespace: string,
  ids: readonly string[],
): string[] {
  const bucket = loadBucket(namespace);
  for (const id of ids) {
    if (typeof id === "string" && id.trim()) {
      bucket.add(id);
    }
  }
  while (bucket.size > MAX_IDS_PER_NAMESPACE) {
    const oldest = bucket.values().next().value;
    if (oldest !== undefined) bucket.delete(oldest);
    else break;
  }
  saveBucket(namespace, bucket);
  return Array.from(bucket);
}

export function unmarkIdDismissed(namespace: string, id: string): string[] {
  const bucket = loadBucket(namespace);
  bucket.delete(id);
  saveBucket(namespace, bucket);
  return Array.from(bucket);
}

export function isIdDismissed(namespace: string, id: string): boolean {
  return loadBucket(namespace).has(id);
}

export function clearDismissedNamespace(namespace: string): void {
  memoryBuckets.delete(namespace);
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(storageKey(namespace));
    } catch {
      // Ignore
    }
  }
}
