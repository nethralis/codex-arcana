import { ABILITIES, type Ability } from "@/game/rulesets";

export type SkillSortMode = "highest" | "ability" | "alpha";

export interface SortableSkillItem {
  key: string;
  name: string;
  ability: Ability;
  modifier: number;
}

const ABILITY_ORDER: Record<Ability, number> = ABILITIES.reduce(
  (acc, ab, idx) => {
    acc[ab] = idx;
    return acc;
  },
  {} as Record<Ability, number>,
);

export const SKILL_SORT_OPTIONS: {
  id: SkillSortMode;
  label: string;
}[] = [
  { id: "highest", label: "Tertinggi (+)" },
  { id: "ability", label: "Per Ability" },
  { id: "alpha", label: "A-Z" },
];

export function sortSkillItems<T extends SortableSkillItem>(
  items: readonly T[],
  mode: SkillSortMode,
): T[] {
  const copy = [...items];
  if (mode === "highest") {
    return copy.sort((a, b) => {
      if (b.modifier !== a.modifier) return b.modifier - a.modifier;
      return a.name.localeCompare(b.name);
    });
  }
  if (mode === "ability") {
    return copy.sort((a, b) => {
      const diff =
        (ABILITY_ORDER[a.ability] ?? 99) - (ABILITY_ORDER[b.ability] ?? 99);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    });
  }
  return copy.sort((a, b) => a.name.localeCompare(b.name));
}
