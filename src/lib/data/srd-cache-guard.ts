/**
 * Pure cache guard for SRD reference tables.
 * Throws whenever a Supabase query fails OR returns an empty array so Next.js `unstable_cache`
 * NEVER caches empty or errored results for 1 hour.
 */
export function assertNonEmptySrdRows<T>(
  label: string,
  data: T[] | null | undefined,
  error: { message: string } | null | undefined,
): T[] {
  if (error) {
    throw new Error(`[SRD cache:${label}] ${error.message}`);
  }
  if (!data || data.length === 0) {
    throw new Error(`[SRD cache:${label}] Empty result set (skipping cache)`);
  }
  return data;
}
