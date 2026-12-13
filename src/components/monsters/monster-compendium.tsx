"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Coins,
  Crosshair,
  Flame,
  Handshake,
  Heart,
  Loader2,
  Palette,
  Pencil,
  Plus,
  Search,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import { RpgIcon } from "@/components/ui/rpg-icon";
import { SafePortraitImage } from "@/components/ui/safe-portrait-image";
import { toast } from "sonner";
import type { MonsterCompendiumData } from "@/lib/data/combat-data";
import type { MonsterRow } from "@/types/database";
import {
  addMercenaryToEncounterAction,
  addMonsterToEncounterAction,
  createCustomMonsterAction,
  updateCustomMonsterAction,
} from "@/app/(app)/combat/actions";
import {
  MERCENARY_PRESETS,
  type MercenaryPreset,
} from "@/game/combat/mercenary-presets";
import { formatChallengeRating } from "@/game/combat/engine";
import { abilityModifier, formatModifier } from "@/game/rules/core";
import {
  buildMonsterActionFromSrdWeapon,
  SRD_WEAPONS_CATALOG,
} from "@/game/items/srd-equipment-catalog";
import {
  extractMonsterNonSpellActions,
  extractMonsterSpells,
  type MonsterSpellEntry,
} from "@/game/combat/monster-spells";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/use-i18n";
import {
  translateCreatureType,
  translateMonsterDesc,
  translateSpeedText,
} from "@/lib/i18n/srd-id";
import { resolveMonsterSprite } from "./monster-sprites";
import { ActionTooltip, InfoTip } from "@/components/ui/help-tooltip";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

type StatEntry = { name: string; desc: string };

const MONSTER_SIZES = [
  "Tiny",
  "Small",
  "Medium",
  "Large",
  "Huge",
  "Gargantuan",
] as const;

function parseEntries(raw: unknown): StatEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is StatEntry =>
      Boolean(x) &&
      typeof (x as StatEntry).name === "string" &&
      typeof (x as StatEntry).desc === "string",
  );
}

export function MonsterCompendium({
  data,
  showHeader = false,
}: {
  data: MonsterCompendiumData;
  showHeader?: boolean;
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [crFilter, setCrFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sizeFilter, setSizeFilter] = useState("all");
  const [envFilter, setEnvFilter] = useState("all");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount = [
    crFilter !== "all",
    typeFilter !== "all",
    sizeFilter !== "all",
    envFilter !== "all",
  ].filter(Boolean).length;

  const [selectedMonster, setSelectedMonster] = useState<MonsterRow | null>(null);
  const [selectedMercenary, setSelectedMercenary] =
    useState<MercenaryPreset | null>(null);
  const [catalogMode, setCatalogMode] = useState<"monsters" | "mercenaries">(
    "monsters",
  );
  const [targetEncounterId, setTargetEncounterId] = useState<string>(
    data.encounters[0]?.id ?? "",
  );

  // Create / Edit custom monster modal
  const [createOpen, setCreateOpen] = useState(false);
  const [editingMonsterId, setEditingMonsterId] = useState<string | null>(null);
  const [mName, setMName] = useState("");
  const [mType, setMType] = useState("Monstrosity");
  const [mSize, setMSize] = useState<
    "Tiny" | "Small" | "Medium" | "Large" | "Huge" | "Gargantuan"
  >("Medium");
  const [mAc, setMAc] = useState(14);
  const [mHp, setMHp] = useState(45);
  const [mHitDice, setMHitDice] = useState("6d8+18");
  const [mCr, setMCr] = useState(2);
  const [mXp, setMXp] = useState(450);
  const [mActName, setMActName] = useState("Cakaran");
  const [mActDesc, setMActDesc] = useState(
    "Serangan Jarak Dekat: +5 to hit, jangkauan 5 kaki. Hit: 9 (2d6 + 2) Slashing damage.",
  );
  const [mDesc, setMDesc] = useState("");
  const [mTokenUrl, setMTokenUrl] = useState("");
  const [mSpells, setMSpells] = useState<MonsterSpellEntry[]>([]);
  const [spellSearchQuery, setSpellSearchQuery] = useState("");
  const [spellLevelFilter, setSpellLevelFilter] = useState<string>("all");

  const availableMonsterSpells = useMemo(() => {
    const q = spellSearchQuery.trim().toLowerCase();
    const chosenIds = new Set(mSpells.map((s) => s.spellId));
    return (data.spells ?? []).filter((sp) => {
      if (chosenIds.has(sp.id)) return false;
      if (spellLevelFilter !== "all" && String(sp.level) !== spellLevelFilter) {
        return false;
      }
      if (
        q &&
        !sp.name.toLowerCase().includes(q) &&
        !sp.school.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.spells, mSpells, spellSearchQuery, spellLevelFilter]);

  function openCreateMonsterModal() {
    setEditingMonsterId(null);
    setMName("");
    setMType("Monstrosity");
    setMSize("Medium");
    setMAc(14);
    setMHp(45);
    setMHitDice("6d8+18");
    setMCr(2);
    setMXp(450);
    setMActName("Cakaran");
    setMActDesc(
      "Serangan Jarak Dekat: +5 to hit, jangkauan 5 kaki. Hit: 9 (2d6 + 2) Slashing damage.",
    );
    setMDesc("");
    setMTokenUrl("");
    setMSpells([]);
    setSpellSearchQuery("");
    setSpellLevelFilter("all");
    setCreateOpen(true);
  }

  function openEditMonsterModal(mon: MonsterRow) {
    setEditingMonsterId(mon.id);
    setMName(mon.name);
    setMType(mon.creature_type);
    setMSize(
      (MONSTER_SIZES.includes(mon.size as (typeof MONSTER_SIZES)[number])
        ? mon.size
        : "Medium") as
        | "Tiny"
        | "Small"
        | "Medium"
        | "Large"
        | "Huge"
        | "Gargantuan",
    );
    setMAc(mon.armor_class);
    setMHp(mon.hit_points);
    setMHitDice(mon.hit_dice || "4d8");
    setMCr(Number(mon.challenge_rating) || 1);
    setMXp(mon.xp || 200);
    const nonSpellActions = extractMonsterNonSpellActions(mon.actions);
    setMActName(nonSpellActions[0]?.name ?? "Serangan");
    setMActDesc(nonSpellActions[0]?.desc ?? "");
    setMDesc(mon.description || "");
    setMTokenUrl(mon.token_image_url ?? "");
    setMSpells(extractMonsterSpells(mon.actions));
    setSpellSearchQuery("");
    setSpellLevelFilter("all");
    setSelectedMonster(null);
    setCreateOpen(true);
  }

  const creatureTypes = useMemo(
    () =>
      Array.from(new Set(data.monsters.map((m) => m.creature_type))).sort(),
    [data.monsters],
  );
  const environments = useMemo(
    () =>
      Array.from(
        new Set(data.monsters.flatMap((m) => m.environment)),
      ).sort(),
    [data.monsters],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.monsters.filter((m) => {
      if (typeFilter !== "all" && m.creature_type !== typeFilter) return false;
      if (sizeFilter !== "all" && m.size !== sizeFilter) return false;
      if (envFilter !== "all" && !m.environment.includes(envFilter)) {
        return false;
      }
      const cr = Number(m.challenge_rating);
      if (crFilter === "tier0" && cr > 0.5) return false;
      if (crFilter === "tier1" && (cr <= 0.5 || cr > 3)) return false;
      if (crFilter === "tier2" && (cr <= 3 || cr > 10)) return false;
      if (crFilter === "tier3" && cr <= 10) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.creature_type.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.monsters, query, crFilter, typeFilter, sizeFilter, envFilter]);

  const filteredMercenaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MERCENARY_PRESETS;
    return MERCENARY_PRESETS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.roleLabel.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.weapons.some((w) => w.name.toLowerCase().includes(q)) ||
        m.spells.some((s) => s.name.toLowerCase().includes(q)),
    );
  }, [query]);

  function handleAddToEncounter(mon: MonsterRow, asAlly = false) {
    if (!targetEncounterId) {
      toast.error(t.monsters.toastNeedEncounter);
      return;
    }
    startTransition(async () => {
      const res = await addMonsterToEncounterAction(
        targetEncounterId,
        mon.id,
        1,
        asAlly,
      );
      if (res.ok) {
        toast.success(
          asAlly
            ? `🤝 ${mon.name} ditambahkan sebagai Sekutu (Ally) ke Battle Map!`
            : `${t.monsters.toastAddedPrefix} ${mon.name}`,
        );
        router.refresh();
      } else {
        toast.error(res.error ?? t.monsters.toastAddFailed);
      }
    });
  }

  function handleDeployMercenary(preset: MercenaryPreset) {
    if (!targetEncounterId) {
      toast.error(t.monsters.toastNeedEncounter);
      return;
    }
    startTransition(async () => {
      const res = await addMercenaryToEncounterAction(
        targetEncounterId,
        preset.slug,
      );
      if (res.ok) {
        toast.success(
          `🤝 ${preset.name} hadir sebagai Sekutu Party di Battle Map!`,
        );
        router.refresh();
      } else {
        toast.error(res.error ?? "Gagal menambahkan Mercenary.");
      }
    });
  }

  function handleCreateCustomMonster(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        name: mName,
        creatureType: mType,
        size: mSize,
        alignment: "Unaligned",
        armorClass: Number(mAc),
        hitPoints: Number(mHp),
        hitDice: mHitDice,
        speed: "30 ft.",
        str: 14,
        dex: 12,
        con: 14,
        int: mSpells.length > 0 ? 16 : 8,
        wis: 12,
        cha: mSpells.length > 0 ? 16 : 8,
        challengeRating: Number(mCr),
        xp: Number(mXp),
        actionName: mActName,
        actionDesc: mActDesc,
        description: mDesc,
        tokenImageUrl: mTokenUrl.trim() || null,
        monsterSpells: mSpells,
      };
      const res = editingMonsterId
        ? await updateCustomMonsterAction(editingMonsterId, payload)
        : await createCustomMonsterAction(payload);
      if (!res.ok) {
        toast.error(res.error ?? t.monsters.toastCreateFailed);
        return;
      }
      toast.success(
        editingMonsterId
          ? `✅ Monster "${mName}" berhasil diperbarui!`
          : `${t.monsters.toastCreatedPrefix} "${mName}"`,
      );
      setEditingMonsterId(null);
      setMName("");
      setMDesc("");
      setMTokenUrl("");
      setMSpells([]);
      setCreateOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      {showHeader && (
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.monsters.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.monsters.title}
            </h1>
            <PageHelpTooltip
              pageKey="monsters"
              role={data.isDm ? "dm" : "player"}
            />
          </div>
          <p className="text-sm text-ink-secondary">{t.monsters.subtitle}</p>
        </div>
      )}

      {/* Sticky Search + Filters */}
      <div
        style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
        className="sticky z-20 panel-stone rounded-md border border-border/80 bg-[#0d1017]/95 p-3.5 sm:p-4 space-y-3 shadow-md"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-ink-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.monsters.searchPlaceholder}
              className="bg-surface border-border pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="sm:hidden border-border bg-surface text-parchment"
            >
              <SlidersHorizontal className="size-3.5 text-gold" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform",
                  mobileFiltersOpen && "rotate-180",
                )}
              />
            </Button>

            <InfoTip
              title="Arti CR, AC & HP Monster"
              content={
                <ul className="list-disc pl-3.5 space-y-1">
                  <li>
                    <strong className="text-parchment">CR (Challenge Rating):</strong> Tingkat bahaya monster. CR 1 artinya seimbang untuk 4 pemain Level 1.
                  </li>
                  <li>
                    <strong className="text-parchment">AC:</strong> Angka serangan yang harus disamai/dilewati agar monster kena pukul.
                  </li>
                  <li>
                    <strong className="text-parchment">HP:</strong> Total darah monster sebelum tumbang.
                  </li>
                </ul>
              }
            />

            {data.isDm && data.encounters.length > 0 && (
              <div className="flex w-full sm:w-auto items-center gap-2 text-xs">
                <span className="text-ink-muted shrink-0">
                  {t.monsters.encounterLabel}
                </span>
                <div className="flex-1 sm:w-48">
                  <FantasySelect
                    size="sm"
                    value={targetEncounterId}
                    onValueChange={setTargetEncounterId}
                    options={data.encounters.map((e) => ({
                      value: e.id,
                      label: e.name,
                    }))}
                  />
                </div>
              </div>
            )}

            <ActionTooltip
              title="Buat Monster Kustom"
              content="Tambahkan monster buatanmu sendiri lengkap dengan AC, HP, CR, dan jurus serangan khusus."
            >
              <Button
                type="button"
                size="sm"
                onClick={openCreateMonsterModal}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Plus className="size-4" /> {t.monsters.customMonsterBtn}
              </Button>
            </ActionTooltip>
          </div>
        </div>

        <div
          className={cn(
            "grid-cols-2 gap-2 sm:grid sm:grid-cols-4",
            mobileFiltersOpen ? "grid" : "hidden",
          )}
        >
          <FantasySelect
            size="sm"
            aria-label={t.monsters.allCr}
            value={crFilter}
            onValueChange={setCrFilter}
            options={[
              { value: "all", label: t.monsters.allCr },
              { value: "tier0", label: "CR 0 – 1/2" },
              { value: "tier1", label: "CR 1 – 3" },
              { value: "tier2", label: "CR 4 – 10" },
              { value: "tier3", label: "CR 11+" },
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.monsters.allTypes}
            value={typeFilter}
            onValueChange={setTypeFilter}
            options={[
              { value: "all", label: t.monsters.allTypes },
              ...creatureTypes.map((ct) => ({
                value: ct,
                label: translateCreatureType(ct, locale),
              })),
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.monsters.allSizes}
            value={sizeFilter}
            onValueChange={setSizeFilter}
            options={[
              { value: "all", label: t.monsters.allSizes },
              ...MONSTER_SIZES.map((sz) => ({
                value: sz,
                label: t.builder.sizes[sz] ?? sz,
              })),
            ]}
          />

          <FantasySelect
            size="sm"
            aria-label={t.monsters.allEnvironments}
            value={envFilter}
            onValueChange={setEnvFilter}
            options={[
              { value: "all", label: t.monsters.allEnvironments },
              ...environments.map((env) => ({ value: env, label: env })),
            ]}
          />
        </div>
      </div>

      {/* Mode Switcher: Monster & Boss vs Mercenary (NPC Pengawal / Sekutu) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border border-border bg-abyss p-1">
          <button
            type="button"
            onClick={() => setCatalogMode("monsters")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors",
              catalogMode === "monsters"
                ? "bg-gold text-abyss shadow-sm"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            <Skull className="size-3.5" /> Monster &amp; Boss ({filtered.length})
          </button>
          <button
            type="button"
            onClick={() => setCatalogMode("mercenaries")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors",
              catalogMode === "mercenaries"
                ? "bg-emerald-rpg text-parchment shadow-sm"
                : "text-ink-secondary hover:text-parchment",
            )}
          >
            <Shield className="size-3.5" /> Mercenary / Sekutu (
            {filteredMercenaries.length})
          </button>
        </div>
        <span className="text-xs text-ink-muted">
          {catalogMode === "mercenaries"
            ? "NPC Pengawal bayaran · Siap masuk sebagai Sekutu di Battle Map"
            : t.monsters.sourceBadge}
        </span>
      </div>

      {/* Mercenary Presets Grid */}
      {catalogMode === "mercenaries" ? (
        filteredMercenaries.length === 0 ? (
          <div className="panel-stone rounded-md p-10 text-center space-y-2">
            <Shield className="mx-auto size-7 text-emerald-400" />
            <p className="text-sm text-ink-secondary">
              Tidak ada preset Mercenary yang cocok dengan pencarianmu.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredMercenaries.map((merc) => (
              <article
                key={merc.slug}
                className="panel-stone rounded-md border-emerald-500/35 p-4 flex flex-col justify-between gap-3 hover:border-emerald-400/65 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedMercenary(merc)}
                    aria-label={merc.name}
                    className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-emerald-400/60 bg-[radial-gradient(circle_at_50%_40%,#162b26_0%,#0f1218_100%)] transition-transform hover:scale-105"
                  >
                    <SafePortraitImage
                      src={merc.tokenImageUrl}
                      alt={merc.name}
                      className="size-full object-cover"
                      fallback={
                        <RpgIcon
                          name={merc.roleEmoji}
                          className="size-7 text-emerald-300"
                        />
                      }
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMercenary(merc)}
                        className="inline-flex items-center gap-1.5 text-left font-display text-base font-semibold leading-tight text-parchment hover:text-emerald-300"
                      >
                        <RpgIcon name={merc.roleEmoji} className="size-4 text-emerald-300" />
                        {merc.name}
                      </button>
                      <Badge className="inline-flex items-center gap-1 border border-gold/50 bg-gold/15 font-mono text-[10px] font-bold text-gold-bright shrink-0">
                        <Coins className="size-3 shrink-0" /> {merc.hireCostGp} GP/{merc.hireCostUnit}
                      </Badge>
                    </div>
                    <p className="text-xs text-emerald-300/90 font-medium">
                      {merc.roleLabel} · CR{" "}
                      {formatChallengeRating(merc.challengeRating)}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs pt-0.5">
                      <span className="inline-flex items-center gap-1 text-gold">
                        <Shield className="size-3" /> AC {merc.armorClass}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-soft">
                        <Heart className="size-3" /> HP {merc.hitPoints}
                      </span>
                      <span className="text-ink-muted">
                        {Math.round(merc.speedFt / 5)} sq ({merc.speedFt} ft)
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-ink-secondary leading-relaxed">
                  {merc.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {merc.weapons.map((w) => (
                    <Badge
                      key={w.id}
                      variant="outline"
                      className="inline-flex items-center gap-1 border-gold/30 bg-abyss/80 font-mono text-[10px] text-parchment"
                    >
                      {w.isRanged ? (
                        <Crosshair className="size-3 shrink-0 text-sky-300" />
                      ) : (
                        <Swords className="size-3 shrink-0 text-gold" />
                      )}
                      {w.name} ({w.damageDice} · {w.rangeSq} sq)
                    </Badge>
                  ))}
                  {merc.spells.length > 0 && (
                    <Badge
                      variant="outline"
                      className="inline-flex items-center gap-1 border-sky-400/50 bg-sky-500/15 font-mono text-[10px] text-sky-200"
                    >
                      <Sparkles className="size-3 shrink-0" /> {merc.spells.length} Spell (
                      {merc.spells.map((s) => s.name).join(", ")})
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedMercenary(merc)}
                    className="text-emerald-300 hover:underline"
                  >
                    Lihat Statblock
                  </button>
                  {data.isDm && targetEncounterId ? (
                    <Button
                      type="button"
                      size="xs"
                      disabled={isPending}
                      onClick={() => handleDeployMercenary(merc)}
                      className="bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                    >
                      <Handshake className="size-3.5 shrink-0" /> Tambah sebagai Sekutu
                    </Button>
                  ) : data.isDm ? (
                    <span className="text-[11px] text-ink-muted">
                      Buat Encounter dulu untuk deploy
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )
      ) : /* Monster Cards Grid */
      filtered.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-2">
          <Skull className="mx-auto size-7 text-gold" />
          <p className="text-sm text-ink-secondary">{t.monsters.emptyState}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((mon) => {
            const customTokenUrl = mon.token_image_url ?? null;
            const spriteSrc = resolveMonsterSprite(mon.slug, mon.name);
            const monSpells = extractMonsterSpells(mon.actions);
            const isOwnedCustom = Boolean(mon.owner_id && mon.owner_id === data.userId);
            return (
              <article
                key={mon.id}
                className="panel-stone rounded-md p-4 flex flex-col justify-between gap-3 hover:border-gold/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedMonster(mon)}
                    aria-label={mon.name}
                    className={cn(
                      "flex size-16 shrink-0 items-center justify-center overflow-hidden border border-gold/30 bg-[radial-gradient(circle_at_50%_40%,#242a36_0%,#0f1218_100%)] transition-transform hover:scale-105",
                      customTokenUrl ? "rounded-full p-0" : "rounded-md p-1",
                    )}
                  >
                    <SafePortraitImage
                      src={customTokenUrl ?? spriteSrc}
                      fallbackSrc={customTokenUrl ? spriteSrc : null}
                      alt={mon.name}
                      className={
                        customTokenUrl
                          ? "size-full object-cover"
                          : "size-full object-contain [image-rendering:pixelated]"
                      }
                      fallbackClassName="size-full object-contain [image-rendering:pixelated]"
                      fallback={<Skull className="size-7 text-gold/45" />}
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedMonster(mon)}
                        className="text-left font-display text-base font-semibold leading-tight text-parchment hover:text-gold-bright truncate"
                      >
                        {mon.name}
                      </button>
                      <Badge
                        variant="outline"
                        className="border-gold/40 font-mono text-[10px] text-gold shrink-0"
                      >
                        CR {formatChallengeRating(Number(mon.challenge_rating))}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {t.builder.sizes[mon.size] ?? mon.size}{" "}
                      {translateCreatureType(mon.creature_type, locale)} ·{" "}
                      {t.builder.alignments[mon.alignment] ?? mon.alignment}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 font-mono text-xs pt-0.5">
                      <span className="inline-flex items-center gap-1 text-gold">
                        <Shield className="size-3" /> AC {mon.armor_class}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-soft">
                        <Heart className="size-3" /> HP {mon.hit_points}
                      </span>
                      <span className="text-ink-muted">
                        {mon.xp.toLocaleString()} XP
                      </span>
                    </div>
                  </div>
                </div>

                <p className="line-clamp-2 text-xs text-ink-secondary">
                  {translateMonsterDesc(mon.slug, mon.description, locale)}
                </p>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMonster(mon)}
                      className="text-gold hover:underline"
                    >
                      {t.monsters.viewStatblockBtn}
                    </button>
                    {monSpells.length > 0 && (
                      <Badge
                        variant="outline"
                        className="inline-flex items-center gap-1 border-sky-400/50 bg-sky-500/10 px-1.5 py-0 font-mono text-[9.5px] text-sky-200"
                      >
                        <Sparkles className="size-2.5 shrink-0" /> {monSpells.length} Spell
                      </Badge>
                    )}
                    {isOwnedCustom && (
                      <button
                        type="button"
                        onClick={() => openEditMonsterModal(mon)}
                        className="inline-flex items-center gap-0.5 text-[11px] text-ink-secondary hover:text-gold-bright"
                      >
                        <Pencil className="size-3" /> Edit
                      </button>
                    )}
                  </div>
                  {data.isDm && targetEncounterId && (
                    <Button
                      type="button"
                      size="xs"
                      disabled={isPending}
                      onClick={() => handleAddToEncounter(mon)}
                      className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    >
                      <Swords className="size-3" /> {t.monsters.addToEncounterBtn}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full D&D Statblock Modal */}
      <Dialog
        open={Boolean(selectedMonster)}
        onOpenChange={(o) => !o && setSelectedMonster(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-2xl">
          {selectedMonster && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3.5">
                  {(() => {
                    const modalTokenUrl = selectedMonster.token_image_url ?? null;
                    const modalSprite = resolveMonsterSprite(
                      selectedMonster.slug,
                      selectedMonster.name,
                    );
                    return (
                      <div
                        className={cn(
                          "flex size-16 shrink-0 items-center justify-center overflow-hidden border border-gold/40 bg-[radial-gradient(circle_at_50%_40%,#242a36_0%,#0f1218_100%)]",
                          modalTokenUrl ? "rounded-full p-0" : "rounded-md p-1",
                        )}
                      >
                        <SafePortraitImage
                          src={modalTokenUrl ?? modalSprite}
                          fallbackSrc={modalTokenUrl ? modalSprite : null}
                          alt={selectedMonster.name}
                          className={
                            modalTokenUrl
                              ? "size-full object-cover"
                              : "size-full object-contain [image-rendering:pixelated]"
                          }
                          fallbackClassName="size-full object-contain [image-rendering:pixelated]"
                          fallback={<Skull className="size-7 text-gold/45" />}
                        />
                      </div>
                    );
                  })()}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <DialogTitle className="font-display text-2xl text-gold-bright">
                        {selectedMonster.name}
                      </DialogTitle>
                      <Badge className="bg-gold/20 text-gold-bright border border-gold/40 font-mono">
                        CR{" "}
                        {formatChallengeRating(
                          Number(selectedMonster.challenge_rating),
                        )}{" "}
                        ({selectedMonster.xp.toLocaleString()} XP)
                      </Badge>
                    </div>
                    <DialogDescription className="text-ink-secondary italic">
                      {t.builder.sizes[selectedMonster.size] ?? selectedMonster.size}{" "}
                      {translateCreatureType(selectedMonster.creature_type, locale)},{" "}
                      {t.builder.alignments[selectedMonster.alignment] ??
                        selectedMonster.alignment}{" "}
                      · {t.monsters.sourcePrefix}:{" "}
                      {selectedMonster.source_id.toUpperCase()}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="manuscript-divider" />

              <div className="grid grid-cols-3 gap-2 rounded border border-border bg-abyss p-3 text-xs">
                <div>
                  <span className="text-ink-muted block">
                    {t.monsters.armorClassLabel}
                  </span>
                  <span className="font-mono font-semibold text-gold">
                    {selectedMonster.armor_class}
                    {selectedMonster.armor_note
                      ? ` (${selectedMonster.armor_note})`
                      : ""}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">
                    {t.monsters.hitPointsLabel}
                  </span>
                  <span className="font-mono font-semibold text-emerald-soft">
                    {selectedMonster.hit_points} ({selectedMonster.hit_dice})
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">
                    {t.monsters.speedLabel}
                  </span>
                  <span className="font-mono text-parchment">
                    {translateSpeedText(selectedMonster.speed, locale)}
                  </span>
                </div>
              </div>

              {/* 6 Ability Scores */}
              <div className="grid grid-cols-6 gap-1.5 text-center">
                {(
                  [
                    ["STR", selectedMonster.str],
                    ["DEX", selectedMonster.dex],
                    ["CON", selectedMonster.con],
                    ["INT", selectedMonster.int],
                    ["WIS", selectedMonster.wis],
                    ["CHA", selectedMonster.cha],
                  ] as const
                ).map(([label, score]) => (
                  <div
                    key={label}
                    className="rounded border border-border bg-abyss/80 py-2"
                  >
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {label}
                    </p>
                    <p className="font-mono text-sm font-bold text-parchment">
                      {score}
                    </p>
                    <p className="font-mono text-[11px] text-gold">
                      {formatModifier(abilityModifier(score))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs text-ink-secondary">
                {selectedMonster.saving_throws && (
                  <p>
                    <span className="font-semibold text-parchment">
                      {t.monsters.savingThrowsLabel}:{" "}
                    </span>
                    {selectedMonster.saving_throws}
                  </p>
                )}
                {selectedMonster.skills && (
                  <p>
                    <span className="font-semibold text-parchment">
                      {t.monsters.skillsLabel}:{" "}
                    </span>
                    {selectedMonster.skills}
                  </p>
                )}
                {selectedMonster.resistances && (
                  <p>
                    <span className="font-semibold text-parchment">
                      {t.monsters.resistancesLabel}:{" "}
                    </span>
                    {selectedMonster.resistances}
                  </p>
                )}
                {selectedMonster.immunities && (
                  <p>
                    <span className="font-semibold text-parchment">
                      {t.monsters.immunitiesLabel}:{" "}
                    </span>
                    {selectedMonster.immunities}
                  </p>
                )}
                {selectedMonster.vulnerabilities && (
                  <p>
                    <span className="font-semibold text-crimson-soft">
                      {t.monsters.vulnerabilitiesLabel}:{" "}
                    </span>
                    {selectedMonster.vulnerabilities}
                  </p>
                )}
                <p>
                  <span className="font-semibold text-parchment">
                    {t.monsters.sensesLabel}:{" "}
                  </span>
                  {selectedMonster.senses}
                </p>
                <p>
                  <span className="font-semibold text-parchment">
                    {t.monsters.languagesLabel}:{" "}
                  </span>
                  {selectedMonster.languages}
                </p>
              </div>

              {(
                [
                  [t.monsters.traitsHeading, parseEntries(selectedMonster.traits)],
                  [t.monsters.actionsHeading, parseEntries(selectedMonster.actions)],
                  [
                    t.monsters.bonusActionsHeading,
                    parseEntries(selectedMonster.bonus_actions),
                  ],
                  [
                    t.monsters.reactionsHeading,
                    parseEntries(selectedMonster.reactions),
                  ],
                  [
                    t.monsters.legendaryActionsHeading,
                    parseEntries(selectedMonster.legendary_actions),
                  ],
                ] as const
              )
                .filter(([, list]) => list.length > 0)
                .map(([heading, list]) => (
                  <div key={heading} className="space-y-2">
                    <h4 className="border-b border-gold/30 pb-1 font-display text-sm font-semibold text-gold-bright">
                      {heading}
                    </h4>
                    {list.map((entry) => (
                      <p key={entry.name} className="text-xs leading-relaxed">
                        <span className="font-semibold italic text-parchment">
                          {entry.name}.{" "}
                        </span>
                        <span className="text-ink-secondary">{entry.desc}</span>
                      </p>
                    ))}
                  </div>
                ))}

              {data.isDm && targetEncounterId && (
                <DialogFooter className="border-t border-border pt-3 flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => {
                      handleAddToEncounter(selectedMonster, true);
                      setSelectedMonster(null);
                    }}
                    className="border-emerald-500/50 bg-emerald-950/30 text-emerald-200 hover:bg-emerald-900/40"
                  >
                    <Handshake className="size-3.5 shrink-0" /> Tambah sebagai Sekutu (Ally)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => {
                      handleAddToEncounter(selectedMonster, false);
                      setSelectedMonster(null);
                    }}
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    <Swords className="size-3.5" /> {t.monsters.addToEncounterBtn}
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Mercenary Statblock Modal */}
      <Dialog
        open={Boolean(selectedMercenary)}
        onOpenChange={(o) => !o && setSelectedMercenary(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-emerald-500/45 bg-obsidian text-parchment sm:max-w-xl">
          {selectedMercenary && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3.5">
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-emerald-400/60 bg-abyss">
                    <SafePortraitImage
                      src={selectedMercenary.tokenImageUrl}
                      alt={selectedMercenary.name}
                      className="size-full object-cover"
                      fallback={
                        <RpgIcon
                          name={selectedMercenary.roleEmoji}
                          className="size-7 text-emerald-300"
                        />
                      }
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <DialogTitle className="inline-flex items-center gap-1.5 font-display text-xl text-emerald-300">
                        <RpgIcon name={selectedMercenary.roleEmoji} className="size-5 text-emerald-300" />
                        {selectedMercenary.name}
                      </DialogTitle>
                      <Badge className="inline-flex items-center gap-1 border border-gold/50 bg-gold/15 font-mono text-xs text-gold-bright">
                        <Coins className="size-3.5 shrink-0" /> {selectedMercenary.hireCostGp} GP/
                        {selectedMercenary.hireCostUnit}
                      </Badge>
                    </div>
                    <DialogDescription className="text-ink-secondary italic">
                      {selectedMercenary.roleLabel} ·{" "}
                      {selectedMercenary.size} {selectedMercenary.creatureType},{" "}
                      {selectedMercenary.alignment}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-3 gap-2 rounded border border-border bg-abyss p-3 text-xs">
                <div>
                  <span className="text-ink-muted block">Armor Class</span>
                  <span className="font-mono font-semibold text-gold">
                    {selectedMercenary.armorClass} ({selectedMercenary.armorLabel})
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">Hit Points</span>
                  <span className="font-mono font-semibold text-emerald-soft">
                    {selectedMercenary.hitPoints} ({selectedMercenary.hitDice})
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">Kecepatan</span>
                  <span className="font-mono text-parchment">
                    {selectedMercenary.speedFt} ft (
                    {Math.round(selectedMercenary.speedFt / 5)} sq)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-1.5 text-center">
                {(
                  [
                    ["STR", selectedMercenary.str],
                    ["DEX", selectedMercenary.dex],
                    ["CON", selectedMercenary.con],
                    ["INT", selectedMercenary.int],
                    ["WIS", selectedMercenary.wis],
                    ["CHA", selectedMercenary.cha],
                  ] as const
                ).map(([label, score]) => (
                  <div
                    key={label}
                    className="rounded border border-border bg-abyss/80 py-2"
                  >
                    <p className="text-[10px] font-semibold text-ink-muted">
                      {label}
                    </p>
                    <p className="font-mono text-sm font-bold text-parchment">
                      {score}
                    </p>
                    <p className="font-mono text-[11px] text-gold">
                      {formatModifier(abilityModifier(score))}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="border-b border-emerald-500/30 pb-1 font-display text-sm font-semibold text-emerald-300">
                  Senjata SRD
                </h4>
                {selectedMercenary.weapons.map((w) => (
                  <p key={w.id} className="text-xs text-ink-secondary">
                    <span className="font-semibold text-parchment">
                      {w.name}.
                    </span>{" "}
                    {w.isRanged ? "Serangan Jarak Jauh" : "Serangan Jarak Dekat"}: +
                    {w.attackBonus} to hit, jarak {w.rangeSq} sq. Damage:{" "}
                    <span className="font-mono text-gold">
                      {w.damageDice} {w.damageType}
                    </span>
                    .
                  </p>
                ))}
              </div>

              {selectedMercenary.spells.length > 0 && (
                <div className="space-y-2">
                  <h4 className="inline-flex items-center gap-1.5 border-b border-sky-500/30 pb-1 font-display text-sm font-semibold text-sky-300">
                    <Sparkles className="size-3.5 shrink-0" /> Spell Sekutu
                  </h4>
                  {selectedMercenary.spells.map((sp) => (
                    <p key={sp.spellId} className="text-xs text-ink-secondary">
                      <span className="font-semibold text-parchment">
                        {sp.name} ({sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}).
                      </span>{" "}
                      {sp.description}
                    </p>
                  ))}
                </div>
              )}

              {selectedMercenary.traits.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="border-b border-gold/30 pb-1 font-display text-sm font-semibold text-gold-bright">
                    Ciri &amp; Peran
                  </h4>
                  {selectedMercenary.traits.map((tr) => (
                    <p key={tr.name} className="text-xs text-ink-secondary">
                      <span className="font-semibold italic text-parchment">
                        {tr.name}.{" "}
                      </span>
                      {tr.desc}
                    </p>
                  ))}
                </div>
              )}

              {data.isDm && targetEncounterId && (
                <DialogFooter className="border-t border-border pt-3">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => {
                      handleDeployMercenary(selectedMercenary);
                      setSelectedMercenary(null);
                    }}
                    className="bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
                  >
                    <Handshake className="size-3.5 shrink-0" /> Tambah sebagai Sekutu ke Battle Map
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Custom Monster Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-obsidian text-parchment sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment flex items-center gap-2">
              <Flame className="size-4 text-gold" />{" "}
              {editingMonsterId ? "Edit Monster Kustom" : t.monsters.createModalTitle}
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              {t.monsters.createModalDesc}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCustomMonster} className="space-y-3.5">
            {/* Pillar 2: Ikon / Token Monster (Upload PNG/JPG + Galeri Aset + Preview Lingkaran) */}
            <div className="rounded-lg border border-gold/35 bg-abyss/70 p-3 space-y-2">
              <div className="flex items-center gap-3">
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-gold/60 bg-[radial-gradient(circle_at_50%_40%,#242a36_0%,#0f1218_100%)] shadow-inner">
                  <SafePortraitImage
                    src={mTokenUrl}
                    alt={mName || "Preview Token"}
                    className="size-full object-cover"
                    fallback={<Skull className="size-6 text-gold/50" />}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-bright">
                      <Palette className="size-3.5 shrink-0 text-gold" /> Ikon / Token Monster (Battle Map &amp; Bestiary)
                    </Label>
                    {mTokenUrl && (
                      <button
                        type="button"
                        onClick={() => setMTokenUrl("")}
                        className="text-[10.5px] text-crimson-soft hover:underline"
                      >
                        Hapus Token
                      </button>
                    )}
                  </div>
                  <StoryAssetPicker
                    kind="monster"
                    value={mTokenUrl}
                    onChange={setMTokenUrl}
                    userId={data.userId}
                    compact
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="cm-name">{t.monsters.nameLabel}</Label>
                <Input
                  id="cm-name"
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder={t.monsters.namePlaceholder}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cm-type">{t.monsters.creatureTypeLabel}</Label>
                <Input
                  id="cm-type"
                  value={mType}
                  onChange={(e) => setMType(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <Label>{t.monsters.sizeLabel}</Label>
                <FantasySelect
                  size="sm"
                  value={mSize}
                  onValueChange={(v) =>
                    setMSize(
                      v as
                        | "Tiny"
                        | "Small"
                        | "Medium"
                        | "Large"
                        | "Huge"
                        | "Gargantuan",
                    )
                  }
                  options={MONSTER_SIZES.map((sz) => ({
                    value: sz,
                    label: t.builder.sizes[sz] ?? sz,
                  }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cm-ac">AC</Label>
                <Input
                  id="cm-ac"
                  type="number"
                  min={1}
                  value={mAc}
                  onChange={(e) => setMAc(Number(e.target.value) || 10)}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cm-hp">HP</Label>
                <Input
                  id="cm-hp"
                  type="number"
                  min={1}
                  value={mHp}
                  onChange={(e) => setMHp(Number(e.target.value) || 10)}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cm-cr">CR</Label>
                <Input
                  id="cm-cr"
                  type="number"
                  step="0.25"
                  min={0}
                  value={mCr}
                  onChange={(e) => setMCr(Number(e.target.value) || 0)}
                  className="bg-surface border-border font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="cm-hd">{t.monsters.hitDiceLabel}</Label>
                <Input
                  id="cm-hd"
                  value={mHitDice}
                  onChange={(e) => setMHitDice(e.target.value)}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cm-xp">{t.monsters.xpValueLabel}</Label>
                <Input
                  id="cm-xp"
                  type="number"
                  min={0}
                  value={mXp}
                  onChange={(e) => setMXp(Number(e.target.value) || 0)}
                  className="bg-surface border-border font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-md border border-gold/30 bg-abyss/60 p-2.5">
              <Label className="inline-flex items-center gap-1.5 text-xs text-gold-bright">
                <Swords className="size-3.5 shrink-0 text-gold" /> Isi Cepat dari Katalog Senjata SRD (opsional)
              </Label>
              <FantasySelect
                size="sm"
                value=""
                onValueChange={(weaponId) => {
                  const picked = SRD_WEAPONS_CATALOG.find(
                    (w) => w.id === weaponId,
                  );
                  if (!picked) return;
                  const built = buildMonsterActionFromSrdWeapon(picked, 4, 2);
                  setMActName(built.name);
                  setMActDesc(built.description);
                }}
                placeholder="Pilih senjata SRD (Longbow 6 sq, Shortsword 1 sq, Spear…)"
                options={SRD_WEAPONS_CATALOG.map((w) => ({
                  value: w.id,
                  label: `${w.name} (${w.isRanged ? "Ranged" : "Melee"} · ${w.damageDice} · ${w.rangeSq} sq)`,
                }))}
              />
            </div>

            {/* Pillar 3: Spell Bebas Semua Level (Cantrip s/d Lv 9, 0 Batas Slot) */}
            <div className="space-y-2 rounded-md border border-sky-400/35 bg-sky-950/20 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="size-3.5 shrink-0" /> Tambah Spell Monster (Bebas Semua Level)
                </Label>
                <span className="font-mono text-[10px] text-sky-200/80">
                  Cantrip–Lv 9 · Tanpa Batas Slot
                </span>
              </div>

              {mSpells.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {mSpells.map((sp) => (
                    <span
                      key={sp.spellId}
                      className="inline-flex items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10.5px] font-medium text-sky-100"
                    >
                      <Sparkles className="size-3 shrink-0 text-sky-300" />
                      {sp.name} ({sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`})
                      <button
                        type="button"
                        onClick={() =>
                          setMSpells((prev) =>
                            prev.filter((item) => item.spellId !== sp.spellId),
                          )
                        }
                        aria-label={`Hapus ${sp.name}`}
                        className="rounded-full p-0.5 hover:bg-crimson-rpg/40 hover:text-parchment"
                      >
                        <X className="size-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                <Input
                  value={spellSearchQuery}
                  onChange={(e) => setSpellSearchQuery(e.target.value)}
                  placeholder="Cari spell (Fireball, Shield, Heal…)"
                  className="h-8 sm:col-span-2 border-border bg-surface text-xs"
                />
                <FantasySelect
                  size="sm"
                  value={spellLevelFilter}
                  onValueChange={setSpellLevelFilter}
                  options={[
                    { value: "all", label: "Semua Level" },
                    { value: "0", label: "Cantrip (0)" },
                    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => ({
                      value: String(lv),
                      label: `Level ${lv}`,
                    })),
                  ]}
                />
              </div>

              <div className="max-h-32 overflow-y-auto rounded border border-border/70 bg-obsidian/80 divide-y divide-border/50">
                {availableMonsterSpells.slice(0, 40).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() =>
                      setMSpells((prev) => [
                        ...prev,
                        {
                          spellId: sp.id,
                          slug: sp.slug,
                          name: sp.name,
                          level: sp.level,
                          school: sp.school,
                          castingTime: sp.casting_time,
                          rangeText: sp.range_text,
                          duration: sp.duration,
                          concentration: sp.concentration,
                          description: sp.description,
                        },
                      ])
                    }
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11px] hover:bg-sky-500/15 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1 truncate font-medium text-parchment">
                      <Sparkles className="size-3 shrink-0 text-sky-300" />
                      <span className="truncate">{sp.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-sky-300">
                      {sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`} · + Tambah
                    </span>
                  </button>
                ))}
                {availableMonsterSpells.length === 0 && (
                  <p className="py-3 text-center text-[11px] text-ink-muted">
                    Tidak ada spell yang cocok dengan filter.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="cm-act">{t.monsters.signatureActionLabel}</Label>
                <Input
                  id="cm-act"
                  value={mActName}
                  onChange={(e) => setMActName(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label htmlFor="cm-actd">{t.monsters.actionDetailsLabel}</Label>
                <Input
                  id="cm-actd"
                  value={mActDesc}
                  onChange={(e) => setMActDesc(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cm-desc">{t.monsters.loreDescLabel}</Label>
              <Textarea
                id="cm-desc"
                rows={2}
                value={mDesc}
                onChange={(e) => setMDesc(e.target.value)}
                className="bg-surface border-border"
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-4 animate-spin" />}
                {t.monsters.saveMonsterBtn}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
