"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Coins,
  Crown,
  Dices,
  Gem,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EncounterWithCombatants,
  PartyCombatCharacter,
} from "@/lib/data/combat-data";
import type { MonsterRow } from "@/types/database";
import { distributeCombatRewardsAction } from "@/app/(app)/combat/actions";
import {
  computeCombatMvp,
  createEmptyPlayerCombatStats,
  type BossVictoryPayload,
  type PlayerCombatStats,
  type VictoryLootPoolItem,
} from "@/game/combat/boss-victory";
import {
  buildSuggestedBossLoot,
  OFFICIAL_RARE_LOOT_CATALOG,
  resolveItemIconUrl,
} from "@/game/items/rare-loot-catalog";
import {
  SRD_ARMOR_CATALOG,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";

type LootCatalogFilter = "all" | "magic" | "weapon" | "armor" | "consumable";

interface UnifiedLootCatalogOption {
  slug: string;
  name: string;
  category: VictoryLootPoolItem["category"];
  filterGroup: Exclude<LootCatalogFilter, "all">;
  rarity: VictoryLootPoolItem["rarity"];
  weight: number;
  iconUrl: string;
  descriptionId: string;
  damageDice?: string | null;
  damageType?: string | null;
  armorClassBase?: number | null;
  magicBonus?: number;
}

const POTION_AND_SCROLL_LOOT_PRESETS: UnifiedLootCatalogOption[] = [
  {
    slug: "potion-of-healing",
    name: "Potion of Healing",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "common",
    weight: 0.5,
    iconUrl: resolveItemIconUrl("Potion of Healing", "consumable"),
    descriptionId: "Memulihkan 2d4+2 HP sebagai Bonus Action (bisa diberikan ke teman 1 sq).",
  },
  {
    slug: "potion-of-greater-healing",
    name: "Potion of Greater Healing",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "uncommon",
    weight: 0.5,
    iconUrl: resolveItemIconUrl("Potion of Greater Healing", "consumable"),
    descriptionId: "Ramuan merah pekat yang memulihkan 4d4+4 HP seketika.",
  },
  {
    slug: "potion-of-superior-healing",
    name: "Potion of Superior Healing",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "rare",
    weight: 0.5,
    iconUrl: resolveItemIconUrl("Potion of Superior Healing", "consumable"),
    descriptionId: "Ramuan langka pemulih luka parah (8d4+8 HP).",
  },
  {
    slug: "antitoxin-vial",
    name: "Antitoxin",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "common",
    weight: 0.2,
    iconUrl: resolveItemIconUrl("Antitoxin", "consumable"),
    descriptionId: "Memberikan Advantage pada Saving Throw melawan racun selama 1 jam.",
  },
  {
    slug: "spell-scroll-cure-wounds",
    name: "Spell Scroll: Cure Wounds",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "common",
    weight: 0.1,
    iconUrl: resolveItemIconUrl("Spell Scroll", "consumable"),
    descriptionId: "Gulungan sihir 1× pakai untuk merapal Cure Wounds tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-shield",
    name: "Spell Scroll: Shield",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "common",
    weight: 0.1,
    iconUrl: resolveItemIconUrl("Spell Scroll", "consumable"),
    descriptionId: "Gulungan sihir 1× pakai untuk merapal Shield (+5 AC Reaction).",
  },
  {
    slug: "spell-scroll-fireball",
    name: "Spell Scroll: Fireball",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "uncommon",
    weight: 0.1,
    iconUrl: resolveItemIconUrl("Spell Scroll", "consumable"),
    descriptionId: "Gulungan sihir ledakan api 8d6 Fire (DEX Save) tanpa Spell Slot.",
  },
  {
    slug: "spell-scroll-revivify",
    name: "Spell Scroll: Revivify",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "rare",
    weight: 0.1,
    iconUrl: resolveItemIconUrl("Spell Scroll", "consumable"),
    descriptionId: "Gulungan suci untuk membangkitkan rekan yang gugur dalam 1 menit terakhir.",
  },
  {
    slug: "alchemists-fire",
    name: "Alchemist's Fire",
    category: "consumable",
    filterGroup: "consumable",
    rarity: "common",
    weight: 1,
    iconUrl: resolveItemIconUrl("Alchemist's Fire", "consumable"),
    descriptionId: "Botol cairan api lempar: membakar target 1d4 Fire setiap awal giliran.",
  },
  {
    slug: "healers-kit",
    name: "Healer's Kit (10×)",
    category: "gear",
    filterGroup: "consumable",
    rarity: "common",
    weight: 3,
    iconUrl: resolveItemIconUrl("Healer's Kit", "gear"),
    descriptionId: "Menstabilkan rekan di 0 HP secara otomatis tanpa cek Medicine.",
  },
];

const EXPANDED_DM_LOOT_CATALOG: UnifiedLootCatalogOption[] = [
  ...OFFICIAL_RARE_LOOT_CATALOG.map((item) => ({
    slug: item.slug,
    name: item.name,
    category: item.category,
    filterGroup: "magic" as const,
    rarity: item.rarity,
    weight: item.weight,
    iconUrl: item.iconUrl,
    descriptionId: item.descriptionId,
    damageDice: item.damageDice ?? null,
    damageType: item.damageType ?? null,
    armorClassBase: item.armorClassBase ?? null,
    magicBonus: item.magicBonus ?? 0,
  })),
  ...POTION_AND_SCROLL_LOOT_PRESETS,
  ...SRD_WEAPONS_CATALOG.map((w) => ({
    slug: `srd-wpn-${w.id}`,
    name: w.name,
    category: "weapon" as const,
    filterGroup: "weapon" as const,
    rarity: "common" as const,
    weight: w.weightLb,
    iconUrl: resolveItemIconUrl(w.name, "weapon"),
    descriptionId: `Senjata SRD (${w.category}) · ${w.damageDice} ${w.damageType} · Jarak ${w.rangeSq} sq${w.properties.length > 0 ? ` · ${w.properties.join(", ")}` : ""}.`,
    damageDice: w.damageDice,
    damageType: w.damageType,
    armorClassBase: null,
    magicBonus: 0,
  })),
  ...SRD_ARMOR_CATALOG.map((a) => ({
    slug: `srd-arm-${a.id}`,
    name: a.name,
    category: a.category === "Shield" ? ("shield" as const) : ("armor" as const),
    filterGroup: "armor" as const,
    rarity: "common" as const,
    weight: a.weightLb,
    iconUrl: resolveItemIconUrl(a.name, a.category === "Shield" ? "shield" : "armor"),
    descriptionId: `Zirah SRD (${a.category}) · AC ${a.acFormula}.`,
    damageDice: null,
    damageType: null,
    armorClassBase: a.acBase,
    magicBonus: 0,
  })),
];
import { resolveCombatantVisual } from "@/components/monsters/monster-sprites";
import { useBossVictoryStore } from "@/stores/boss-victory-store";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CombatRewardsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  encounter: EncounterWithCombatants;
  partyCharacters: PartyCombatCharacter[];
  monsters: MonsterRow[];
}

function formatCopperBreakdown(cp: number): string {
  if (cp <= 0) return "0 CP";
  const gp = Math.floor(cp / 100);
  const rem1 = cp % 100;
  const sp = Math.floor(rem1 / 10);
  const c = rem1 % 10;
  const parts: string[] = [];
  if (gp > 0) parts.push(`${gp} GP`);
  if (sp > 0) parts.push(`${sp} SP`);
  if (c > 0) parts.push(`${c} CP`);
  return parts.join(" ");
}

function rewardsUidSlug(): string {
  return Date.now().toString(36).slice(-5);
}

function computeBossAndXpSummary(
  encounter: EncounterWithCombatants,
  monsters: MonsterRow[],
): {
  defeatedCount: number;
  totalMonsterCount: number;
  suggestedXp: number;
  maxCr: number;
  bossName: string;
  bossPortraitUrl: string | null;
  bossCrLabel: string;
} {
  const byId = new Map(monsters.map((m) => [m.id, m]));
  const byName = new Map(monsters.map((m) => [m.name.toLowerCase(), m]));

  const encMonsters = encounter.combatants.filter((c) => c.kind === "monster");
  const defeated = encMonsters.filter((c) => c.hp_current <= 0);
  const pool = defeated.length > 0 ? defeated : encMonsters;

  let xpSum = 0;
  let maxCr = 0.5;
  let topBossComb = pool[0] ?? null;
  let topBossScore = -1;

  for (const m of pool) {
    const cleanName = m.name.replace(/\s+#?\d+$/, "").trim().toLowerCase();
    const row =
      (m.monster_id ? byId.get(m.monster_id) : undefined) ??
      byName.get(m.name.toLowerCase()) ??
      byName.get(cleanName);
    const xp = row?.xp ?? 50;
    const cr = row?.challenge_rating ?? 0.5;
    xpSum += xp;
    if (cr > maxCr) maxCr = cr;

    const visual = resolveCombatantVisual({
      customTokenImage: m.token_image,
      slug: row?.slug ?? null,
      name: m.name,
      kind: m.kind,
    });
    const bossWeight = (visual.isBoss ? 10000 : 0) + cr * 100 + m.hp_max;
    if (bossWeight > topBossScore) {
      topBossScore = bossWeight;
      topBossComb = m;
    }
  }

  const topRow = topBossComb?.monster_id ? byId.get(topBossComb.monster_id) : null;
  const bossVisual = topBossComb
    ? resolveCombatantVisual({
        customTokenImage: topBossComb.token_image,
        slug: topRow?.slug ?? null,
        name: topBossComb.name,
        kind: topBossComb.kind,
      })
    : null;

  const bossCrLabel =
    maxCr >= 8
      ? `CR ${maxCr} · Mematikan`
      : maxCr >= 3
        ? `CR ${maxCr} · Menantang`
        : `CR ${maxCr} · Standar`;

  return {
    defeatedCount: defeated.length,
    totalMonsterCount: encMonsters.length,
    suggestedXp: xpSum,
    maxCr,
    bossName: topBossComb?.name ?? encounter.name,
    bossPortraitUrl: bossVisual?.src ?? null,
    bossCrLabel,
  };
}

function CombatRewardsDialogBody({
  encounter,
  partyCharacters,
  monsters,
  onClose,
}: {
  encounter: EncounterWithCombatants;
  partyCharacters: PartyCombatCharacter[];
  monsters: MonsterRow[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const recordedStatsMap = useBossVictoryStore(
    (s) => s.statsByEncounter[encounter.id],
  );
  const showBossVictory = useBossVictoryStore((s) => s.showBossVictory);

  const xpStats = useMemo(
    () => computeBossAndXpSummary(encounter, monsters),
    [encounter, monsters],
  );

  const defaultSelectedIds = useMemo(() => {
    const encPcIds = encounter.combatants
      .filter((c) => c.kind === "pc" && c.character_id)
      .map((c) => c.character_id!);
    if (encPcIds.length > 0) {
      return Array.from(new Set(encPcIds));
    }
    return partyCharacters.map((c) => c.id);
  }, [encounter.combatants, partyCharacters]);

  const [selectedCharIds, setSelectedCharIds] =
    useState<string[]>(defaultSelectedIds);
  const [totalXp, setTotalXp] = useState<string>(String(xpStats.suggestedXp));
  const [totalGp, setTotalGp] = useState<string>(
    String(Math.max(25, Math.round(xpStats.maxCr * 40))),
  );
  const [totalSp, setTotalSp] = useState<string>("0");
  const [totalCp, setTotalCp] = useState<string>("0");
  const [completeEncounter, setCompleteEncounter] = useState<boolean>(true);

  // Build initial Fair Victory Loot Pool (1 MVP Rare Item + 2 Shared Items from Official SRD Rare Catalog)
  const [victoryLootPool, setVictoryLootPool] = useState<VictoryLootPoolItem[]>(
    () => {
      const suggested = buildSuggestedBossLoot(xpStats.maxCr);
      return [
        {
          lootId: `mvp-${suggested.mvpRareItem.slug}`,
          name: suggested.mvpRareItem.name,
          category: suggested.mvpRareItem.category,
          rarity: suggested.mvpRareItem.rarity,
          weight: suggested.mvpRareItem.weight,
          quantity: 1,
          iconUrl: suggested.mvpRareItem.iconUrl,
          description: suggested.mvpRareItem.descriptionId,
          damageDice: suggested.mvpRareItem.damageDice ?? null,
          damageType: suggested.mvpRareItem.damageType ?? null,
          armorClassBase: suggested.mvpRareItem.armorClassBase ?? null,
          magicBonus: suggested.mvpRareItem.magicBonus ?? 0,
          mvpOnly: true,
        },
        ...suggested.sharedItems.map((sh) => ({
          lootId: `shared-${sh.slug}`,
          name: sh.name,
          category: sh.category,
          rarity: sh.rarity,
          weight: sh.weight,
          quantity: 1,
          iconUrl: sh.iconUrl,
          description: sh.descriptionId,
          damageDice: sh.damageDice ?? null,
          damageType: sh.damageType ?? null,
          armorClassBase: sh.armorClassBase ?? null,
          magicBonus: sh.magicBonus ?? 0,
          mvpOnly: false,
        })),
      ];
    },
  );
  const [pickerSlug, setPickerSlug] = useState<string>(
    OFFICIAL_RARE_LOOT_CATALOG[0]?.slug ?? "flame-tongue",
  );

  // Compile Player Stats + Auto MVP
  const playerStatsList: PlayerCombatStats[] = useMemo(() => {
    return selectedCharIds
      .map((charId) => {
        const pc = partyCharacters.find((p) => p.id === charId);
        if (!pc) return null;
        const recorded = recordedStatsMap?.[charId];
        return (
          recorded ??
          createEmptyPlayerCombatStats({
            characterId: pc.id,
            userId: pc.owner_id,
            characterName: pc.name,
            className: pc.class_name,
            portraitPath: pc.portrait_path,
          })
        );
      })
      .filter((x): x is PlayerCombatStats => Boolean(x));
  }, [selectedCharIds, partyCharacters, recordedStatsMap]);

  const mvpPlayer = useMemo(
    () => computeCombatMvp(playerStatsList),
    [playerStatsList],
  );

  const numericXp = Math.max(0, Math.trunc(Number(totalXp) || 0));
  const numericGp = Math.max(0, Math.trunc(Number(totalGp) || 0));
  const numericSp = Math.max(0, Math.trunc(Number(totalSp) || 0));
  const numericCp = Math.max(0, Math.trunc(Number(totalCp) || 0));

  const count = selectedCharIds.length;
  const xpEach = count > 0 ? Math.floor(numericXp / count) : 0;
  const totalCopper = numericGp * 100 + numericSp * 10 + numericCp;
  const copperEach = count > 0 ? Math.floor(totalCopper / count) : 0;

  function toggleChar(id: string) {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const [lootFilter, setLootFilter] = useState<LootCatalogFilter>("all");
  const filteredLootCatalog = useMemo(
    () =>
      lootFilter === "all"
        ? EXPANDED_DM_LOOT_CATALOG
        : EXPANDED_DM_LOOT_CATALOG.filter((i) => i.filterGroup === lootFilter),
    [lootFilter],
  );

  function handleAddFromCatalog(mvpOnly: boolean) {
    const picked =
      EXPANDED_DM_LOOT_CATALOG.find((i) => i.slug === pickerSlug) ??
      filteredLootCatalog[0];
    if (!picked) return;
    setVictoryLootPool((prev) => {
      const base = mvpOnly ? prev.filter((x) => !x.mvpOnly) : prev;
      return [
        ...(mvpOnly
          ? [
              {
                lootId: `mvp-${picked.slug}-${rewardsUidSlug()}`,
                name: picked.name,
                category: picked.category,
                rarity: picked.rarity,
                weight: picked.weight,
                quantity: 1,
                iconUrl: picked.iconUrl,
                description: picked.descriptionId,
                damageDice: picked.damageDice ?? null,
                damageType: picked.damageType ?? null,
                armorClassBase: picked.armorClassBase ?? null,
                magicBonus: picked.magicBonus ?? 0,
                mvpOnly: true,
              },
              ...base,
            ]
          : [
              ...base,
              {
                lootId: `shared-${picked.slug}-${rewardsUidSlug()}`,
                name: picked.name,
                category: picked.category,
                rarity: picked.rarity,
                weight: picked.weight,
                quantity: 1,
                iconUrl: picked.iconUrl,
                description: picked.descriptionId,
                damageDice: picked.damageDice ?? null,
                damageType: picked.damageType ?? null,
                armorClassBase: picked.armorClassBase ?? null,
                magicBonus: picked.magicBonus ?? 0,
                mvpOnly: false,
              },
            ]),
      ];
    });
  }

  function handleAddRandomLoot() {
    const pool =
      filteredLootCatalog.length > 0
        ? filteredLootCatalog
        : EXPANDED_DM_LOOT_CATALOG;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (!picked) return;
    setVictoryLootPool((prev) => [
      ...prev,
      {
        lootId: `rnd-${picked.slug}-${rewardsUidSlug()}-${prev.length}`,
        name: picked.name,
        category: picked.category,
        rarity: picked.rarity,
        weight: picked.weight,
        quantity: 1,
        iconUrl: picked.iconUrl,
        description: picked.descriptionId,
        damageDice: picked.damageDice ?? null,
        damageType: picked.damageType ?? null,
        armorClassBase: picked.armorClassBase ?? null,
        magicBonus: picked.magicBonus ?? 0,
        mvpOnly: false,
      },
    ]);
    toast.success(`🎲 Loot acak ditambahkan: ${picked.name}`);
  }

  function handleAddCustomLoot() {
    setVictoryLootPool((prev) => [
      ...prev,
      {
        lootId: `custom-${rewardsUidSlug()}-${prev.length}`,
        name: "Harta Karun Boss",
        category: "treasure",
        rarity: "uncommon",
        weight: 1,
        quantity: 1,
        iconUrl: "/items/srd/boss-treasure-chest.png",
        description: "Item loot khusus dari pertarungan Boss.",
        mvpOnly: false,
      },
    ]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedPool = victoryLootPool
      .filter((it) => it.name.trim().length > 0)
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        iconUrl: it.iconUrl || resolveItemIconUrl(it.name, it.category),
      }));

    const bossVictoryPayload: BossVictoryPayload = {
      victoryId: `vic-${encounter.id}-${rewardsUidSlug()}`,
      campaignId: encounter.campaign_id,
      encounterId: encounter.id,
      encounterName: encounter.name,
      bossName: xpStats.bossName,
      bossPortraitUrl: xpStats.bossPortraitUrl,
      bossCrLabel: xpStats.bossCrLabel,
      roundsCount: Math.max(1, encounter.round_number),
      xpEach,
      copperEach,
      mvpCharacterId: mvpPlayer?.characterId ?? null,
      mvpUserId: mvpPlayer?.userId ?? null,
      mvpCharacterName: mvpPlayer?.characterName ?? null,
      playerStats: playerStatsList,
      lootPool: cleanedPool,
      createdAt: new Date().toISOString(),
    };

    startTransition(async () => {
      const res = await distributeCombatRewardsAction({
        encounterId: encounter.id,
        characterIds: selectedCharIds,
        totalXp: numericXp,
        totalGp: numericGp,
        totalSp: numericSp,
        totalCp: numericCp,
        lootItems: [],
        completeEncounter,
        bossVictory: bossVictoryPayload,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membagikan hadiah combat.");
        return;
      }

      const d = res.data;
      toast.success(
        `⚔️ Pop-Up Boss Dikalahkan & hadiah dikirim ke ${d.recipientCount} karakter!`,
      );
      onClose();
      showBossVictory({
        ...bossVictoryPayload,
        xpEach: d.xpEach,
        copperEach: d.copperEach,
      });
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader className="text-left pr-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
            <Trophy className="mr-1 size-3" /> Boss Victory &amp; Hadiah
          </Badge>
          <span className="text-xs text-ink-muted">
            {xpStats.defeatedCount}/{xpStats.totalMonsterCount} monster kalah ·{" "}
            {xpStats.bossCrLabel}
          </span>
        </div>
        <DialogTitle className="font-display text-xl text-gold-bright">
          Selesaikan &amp; Bagi Hadiah — {encounter.name}
        </DialogTitle>
        <DialogDescription className="text-xs text-ink-secondary">
          XP &amp; Koin otomatis dibagi rata, lalu Pop-Up <strong>⚔️ Boss Dikalahkan</strong> (Statistik, MVP, &amp; Klaim Loot Fair) langsung muncul di layar semua pemain!
        </DialogDescription>
      </DialogHeader>

      {/* Auto MVP Preview */}
      {mvpPlayer && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-gold/50 bg-gold/10 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-gold-bright">
            <Crown className="size-4 text-gold" />
            MVP Terdeteksi: {mvpPlayer.characterName}
          </span>
          <span className="font-mono text-[10.5px] text-parchment">
            DMG {mvpPlayer.damageDealt} · Hit {mvpPlayer.hits} · Crit{" "}
            {mvpPlayer.criticalHits}
          </span>
        </div>
      )}

      {/* 1. Party Recipients */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs inline-flex items-center gap-1.5">
            <Users className="size-3.5 text-gold" /> Penerima XP &amp; Koin ({count} dipilih)
          </Label>
          {partyCharacters.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setSelectedCharIds(
                  count === partyCharacters.length
                    ? []
                    : partyCharacters.map((c) => c.id),
                )
              }
              className="text-[11px] text-gold hover:underline"
            >
              {count === partyCharacters.length ? "Hapus Semua" : "Pilih Semua"}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {partyCharacters.map((pc) => {
            const checked = selectedCharIds.includes(pc.id);
            const isMvp = mvpPlayer?.characterId === pc.id;
            return (
              <button
                key={pc.id}
                type="button"
                onClick={() => toggleChar(pc.id)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded border px-2.5 py-2 text-left text-xs transition-colors",
                  checked
                    ? "border-gold bg-gold/15 text-parchment"
                    : "border-border bg-abyss/70 text-ink-muted hover:text-parchment",
                )}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {isMvp ? "👑 " : ""}
                    {pc.name}
                  </p>
                  <p className="truncate text-[10px] text-ink-muted">
                    Lv.{pc.level} {pc.class_name ?? "Petualang"}
                  </p>
                </div>
                <span
                  className={cn(
                    "flex size-4 shrink-0 items-center justify-center rounded border",
                    checked
                      ? "border-gold bg-gold text-abyss"
                      : "border-border bg-obsidian",
                  )}
                >
                  {checked && <Check className="size-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Total XP & Coins */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-md border border-gold/30 bg-abyss/70 p-3">
        <div className="space-y-1">
          <Label htmlFor="rew-xp" className="text-xs inline-flex items-center gap-1">
            <Sparkles className="size-3.5 text-gold" /> Total XP Pertarungan
          </Label>
          <Input
            id="rew-xp"
            type="number"
            min={0}
            max={500000}
            value={totalXp}
            onChange={(e) => setTotalXp(e.target.value)}
            className="h-8 bg-obsidian border-border font-mono text-sm"
          />
          <p className="text-[11px] text-emerald-300 font-mono">
            {count > 0 ? `→ +${xpEach} XP per karakter` : "Pilih minimal 1 karakter"}
          </p>
        </div>

        <div className="space-y-1">
          <Label className="text-xs inline-flex items-center gap-1">
            <Coins className="size-3.5 text-gold" /> Koin / Harta
          </Label>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <span className="block text-[10px] text-gold font-mono">GP</span>
              <Input
                type="number"
                min={0}
                value={totalGp}
                onChange={(e) => setTotalGp(e.target.value)}
                className="h-8 bg-obsidian border-border font-mono text-xs px-2"
              />
            </div>
            <div>
              <span className="block text-[10px] text-ink-secondary font-mono">SP</span>
              <Input
                type="number"
                min={0}
                value={totalSp}
                onChange={(e) => setTotalSp(e.target.value)}
                className="h-8 bg-obsidian border-border font-mono text-xs px-2"
              />
            </div>
            <div>
              <span className="block text-[10px] text-amber-600 font-mono">CP</span>
              <Input
                type="number"
                min={0}
                value={totalCp}
                onChange={(e) => setTotalCp(e.target.value)}
                className="h-8 bg-obsidian border-border font-mono text-xs px-2"
              />
            </div>
          </div>
          <p className="text-[11px] text-gold font-mono">
            {count > 0 && copperEach > 0
              ? `→ +${formatCopperBreakdown(copperEach)} per karakter`
              : "Tidak ada pembagian koin"}
          </p>
        </div>
      </div>

      {/* 3. Boss Victory Fair Loot Pool (1 MVP Rare Item + Shared Loot) */}
      <div className="space-y-2.5 rounded-md border border-emerald-rpg/35 bg-abyss/65 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs inline-flex items-center gap-1.5">
            <Gem className="size-3.5 text-emerald-400" /> Pool Loot Pop-Up Kemenangan ({victoryLootPool.length})
          </Label>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleAddRandomLoot}
              className="border-gold/45 bg-gold/10 text-gold-bright hover:bg-gold/20 text-[10.5px] font-semibold"
            >
              <Dices className="size-3" /> Acak Loot
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleAddCustomLoot}
              className="border-border bg-obsidian text-parchment text-[10.5px]"
            >
              <Plus className="size-3" /> Item Custom
            </Button>
          </div>
        </div>

        {/* Category Filter Pills for Expanded SRD + Magic + Potion/Scroll Catalog */}
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["all", `Semua (${EXPANDED_DM_LOOT_CATALOG.length})`],
              ["magic", "✨ Magic & Rare"],
              ["consumable", "🧪 Potion & Scroll"],
              ["weapon", "⚔️ Senjata"],
              ["armor", "🛡️ Zirah"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setLootFilter(k);
                const nextList =
                  k === "all"
                    ? EXPANDED_DM_LOOT_CATALOG
                    : EXPANDED_DM_LOOT_CATALOG.filter((i) => i.filterGroup === k);
                if (nextList[0]) setPickerSlug(nextList[0].slug);
              }}
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors",
                lootFilter === k
                  ? "border-gold bg-gold text-abyss"
                  : "border-border bg-obsidian text-ink-secondary hover:text-parchment",
              )}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Expanded SRD Item / Weapon / Armor / Potion / Scroll / Rare Loot Quick Picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex-1 min-w-[180px]">
            <FantasySelect
              size="sm"
              value={pickerSlug}
              onValueChange={setPickerSlug}
              options={filteredLootCatalog.map((item) => ({
                value: item.slug,
                label: `${item.name} (${item.rarity.replace("_", " ")} · ${item.weight} lb)`,
              }))}
            />
          </div>
          <Button
            type="button"
            size="xs"
            onClick={() => handleAddFromCatalog(true)}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright text-[10.5px]"
          >
            <Crown className="size-3" /> Jadikan Rare MVP
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => handleAddFromCatalog(false)}
            className="border-emerald-rpg/50 bg-obsidian text-emerald-300 hover:bg-emerald-rpg/15 text-[10.5px]"
          >
            <Plus className="size-3" /> Loot Bersama
          </Button>
        </div>

        {victoryLootPool.length > 0 && (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {victoryLootPool.map((item) => (
              <div
                key={item.lootId}
                className={cn(
                  "flex items-center gap-2 rounded border p-2 text-xs",
                  item.mvpOnly
                    ? "border-gold/60 bg-gold/10"
                    : "border-border bg-obsidian/90",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.iconUrl || resolveItemIconUrl(item.name, item.category)}
                  alt={item.name}
                  className="size-8 shrink-0 rounded border border-border bg-abyss object-contain p-0.5"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Input
                      value={item.name}
                      onChange={(e) =>
                        setVictoryLootPool((prev) =>
                          prev.map((x) =>
                            x.lootId === item.lootId
                              ? { ...x, name: e.target.value }
                              : x,
                          ),
                        )
                      }
                      className="h-6 flex-1 min-w-[120px] bg-abyss border-border text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVictoryLootPool((prev) =>
                          prev.map((x) =>
                            x.lootId === item.lootId
                              ? { ...x, mvpOnly: !x.mvpOnly }
                              : x,
                          ),
                        )
                      }
                      className={cn(
                        "rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition-colors shrink-0",
                        item.mvpOnly
                          ? "border-gold bg-gold text-abyss"
                          : "border-emerald-rpg/50 bg-emerald-rpg/15 text-emerald-300",
                      )}
                    >
                      {item.mvpOnly ? "👑 Khusus MVP" : "🎁 Semua Pemain"}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-ink-muted">
                    <span className="capitalize">
                      {item.category} · {item.rarity.replace("_", " ")} ·{" "}
                      {item.weight} lb
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Hapus loot"
                  onClick={() =>
                    setVictoryLootPool((prev) =>
                      prev.filter((x) => x.lootId !== item.lootId),
                    )
                  }
                  className="rounded p-1 text-crimson-soft hover:bg-crimson-rpg/20 shrink-0"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Mark Encounter Completed Toggle */}
      <div className="flex items-center justify-between rounded border border-border bg-abyss/70 px-3 py-2 text-xs">
        <span>Tandai encounter selesai setelah membagikan hadiah</span>
        <Switch
          checked={completeEncounter}
          onCheckedChange={setCompleteEncounter}
        />
      </div>

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="border-border bg-surface text-parchment"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isPending || selectedCharIds.length === 0}
          className="bg-gold text-abyss font-bold hover:bg-gold-bright"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Trophy className="size-4" />
          )}
          Selesaikan &amp; Munculkan Pop-Up Boss
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CombatRewardsDialog({
  open,
  onOpenChange,
  encounter,
  partyCharacters,
  monsters,
}: CombatRewardsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/50 bg-obsidian text-parchment sm:max-w-xl">
        {open && (
          <CombatRewardsDialogBody
            key={encounter.id}
            encounter={encounter}
            partyCharacters={partyCharacters}
            monsters={monsters}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
