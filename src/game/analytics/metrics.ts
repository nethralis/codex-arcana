/**
 * Pure deterministic campaign analytics calculations (zero UI or DB dependencies).
 */

export interface AnalyticsDiceRollInput {
  total: number;
  formula: string;
  is_critical: boolean;
  is_fumble: boolean;
  created_at: string;
}

export interface AnalyticsCharacterInput {
  name: string;
  level: number;
  class_name: string | null;
  hit_points_current: number;
  hit_points_max: number;
  armor_class: number;
}

export interface AnalyticsQuestInput {
  status: string;
}

export interface AnalyticsSessionInput {
  session_number: number;
  status: string;
  scheduled_for: string | null;
}

export interface DiceAnalyticsSummary {
  totalRolls: number;
  critCount: number;
  fumbleCount: number;
  averageTotal: number;
  critRatePct: number;
  buckets: { range: string; count: number }[];
}

export interface QuestAnalyticsSummary {
  total: number;
  completed: number;
  active: number;
  available: number;
  failed: number;
  completionRatePct: number;
  breakdown: { name: string; value: number; fill: string }[];
}

export interface PartyHealthPoint {
  name: string;
  currentHp: number;
  maxHp: number;
  hpPct: number;
  ac: number;
  level: number;
}

export function computeDiceAnalytics(
  rolls: readonly AnalyticsDiceRollInput[],
): DiceAnalyticsSummary {
  const totalRolls = rolls.length;
  let critCount = 0;
  let fumbleCount = 0;
  let sum = 0;

  const bucketDefs = [
    { range: "1-5", min: -999, max: 5, count: 0 },
    { range: "6-10", min: 6, max: 10, count: 0 },
    { range: "11-15", min: 11, max: 15, count: 0 },
    { range: "16-20", min: 16, max: 20, count: 0 },
    { range: "21+", min: 21, max: 9999, count: 0 },
  ];

  for (const r of rolls) {
    if (r.is_critical) critCount += 1;
    if (r.is_fumble) fumbleCount += 1;
    sum += r.total;
    const b = bucketDefs.find((d) => r.total >= d.min && r.total <= d.max);
    if (b) b.count += 1;
  }

  return {
    totalRolls,
    critCount,
    fumbleCount,
    averageTotal:
      totalRolls > 0 ? Number((sum / totalRolls).toFixed(1)) : 0,
    critRatePct:
      totalRolls > 0 ? Number(((critCount / totalRolls) * 100).toFixed(1)) : 0,
    buckets: bucketDefs.map(({ range, count }) => ({ range, count })),
  };
}

export function computeQuestAnalytics(
  quests: readonly AnalyticsQuestInput[],
): QuestAnalyticsSummary {
  let completed = 0;
  let active = 0;
  let available = 0;
  let failed = 0;

  for (const q of quests) {
    if (q.status === "completed") completed += 1;
    else if (q.status === "active") active += 1;
    else if (q.status === "available") available += 1;
    else if (q.status === "failed") failed += 1;
  }

  const total = quests.length;
  return {
    total,
    completed,
    active,
    available,
    failed,
    completionRatePct:
      total > 0 ? Math.round((completed / total) * 100) : 0,
    breakdown: [
      { name: "Active", value: active, fill: "#C6A76B" },
      { name: "Completed", value: completed, fill: "#3F7D5C" },
      { name: "Available", value: available, fill: "#4B86B4" },
      { name: "Failed", value: failed, fill: "#9E3B3B" },
    ],
  };
}

export function computePartyHealthSeries(
  characters: readonly AnalyticsCharacterInput[],
): PartyHealthPoint[] {
  return characters.map((c) => {
    const safeMax = Math.max(1, c.hit_points_max);
    const safeCurrent = Math.max(0, Math.min(c.hit_points_current, safeMax));
    return {
      name: c.name.length > 14 ? `${c.name.slice(0, 13)}…` : c.name,
      currentHp: safeCurrent,
      maxHp: safeMax,
      hpPct: Math.round((safeCurrent / safeMax) * 100),
      ac: c.armor_class,
      level: c.level,
    };
  });
}
