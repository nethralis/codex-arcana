"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Backpack,
  Coins,
  ExternalLink,
  Heart,
  Loader2,
  PawPrint,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  dmLoadPartyCharacterDetailAction,
  dmManagePartyCompanionAction,
  dmManagePartyInventoryAction,
  dmUpdatePartyCharacterSpellSlotAction,
  dmUpdatePartyCharacterVitalsAction,
  type DmInspectPlayerDetail,
} from "@/app/(app)/party/actions";
import { ABILITIES, getRuleset } from "@/game/rulesets";
import { DND_CONDITIONS } from "@/game/character/calculations";
import { abilityModifier, formatModifier, proficiencyBonus } from "@/game/rules/core";
import { formatSquaresLabel } from "@/game/rules/grid-units";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type InspectTab = "vitals" | "stats" | "spells" | "bag";

const SKILL_LIST = getRuleset("dnd5e-2024").skills;

export function DmPlayerInspectDrawer({
  open,
  onOpenChange,
  campaignId,
  characterId,
  playerDisplayName,
  onMutated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  characterId: string | null;
  playerDisplayName: string;
  onMutated: () => void;
}) {
  const [tab, setTab] = useState<InspectTab>("vitals");
  const [detail, setDetail] = useState<DmInspectPlayerDetail | null>(null);
  const [notInCampaignMsg, setNotInCampaignMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const loading = Boolean(
    open && characterId && detail?.id !== characterId && !notInCampaignMsg,
  );

  // Editable Vitals Form States
  const [hpInput, setHpInput] = useState("0");
  const [tempHpInput, setTempHpInput] = useState("0");
  const [gpInput, setGpInput] = useState("0");
  const [spInput, setSpInput] = useState("0");
  const [cpInput, setCpInput] = useState("0");
  const [xpInput, setXpInput] = useState("0");

  // Add Item / Add Companion Quick Forms
  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");
  const [newCompName, setNewCompName] = useState("");
  const [newCompDesc, setNewCompDesc] = useState("");

  function applyLoadedDetail(d: DmInspectPlayerDetail) {
    setDetail(d);
    setHpInput(String(d.hpCurrent));
    setTempHpInput(String(d.hpTemp));
    setGpInput(String(d.gp));
    setSpInput(String(d.sp));
    setCpInput(String(d.cp));
    setXpInput(String(d.xp));
  }

  async function refreshDetail(targetCharId: string) {
    const res = await dmLoadPartyCharacterDetailAction({
      campaignId,
      characterId: targetCharId,
    });
    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Gagal memuat data karakter.");
      return;
    }
    applyLoadedDetail(res.data);
  }

  useEffect(() => {
    if (!open) return;
    if (!characterId) return;
    let cancelled = false;
    void dmLoadPartyCharacterDetailAction({
      campaignId,
      characterId,
    }).then((res) => {
      if (cancelled) return;
      if (!res.ok || !res.data) {
        if (res.notInCampaign) {
          setDetail(null);
          setNotInCampaignMsg(
            res.error ?? "Belum memiliki karakter di campaign ini.",
          );
          return;
        }
        toast.error(res.error ?? "Gagal memuat data karakter.");
        return;
      }
      setNotInCampaignMsg(null);
      applyLoadedDetail(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [open, characterId, campaignId]);

  function handleSaveVitals(overrides?: {
    hpCurrent?: number;
    hpTemp?: number;
    gp?: number;
    sp?: number;
    cp?: number;
    xp?: number;
    activeConditions?: string[];
  }) {
    if (!detail) return;
    const nextHp = overrides?.hpCurrent ?? (Number(hpInput) || 0);
    const nextTemp = overrides?.hpTemp ?? (Number(tempHpInput) || 0);
    const nextGp = overrides?.gp ?? (Number(gpInput) || 0);
    const nextSp = overrides?.sp ?? (Number(spInput) || 0);
    const nextCp = overrides?.cp ?? (Number(cpInput) || 0);
    const nextXp = overrides?.xp ?? (Number(xpInput) || 0);

    startTransition(async () => {
      const res = await dmUpdatePartyCharacterVitalsAction({
        campaignId,
        characterId: detail.id,
        hpCurrent: nextHp,
        hpTemp: nextTemp,
        gp: nextGp,
        sp: nextSp,
        cp: nextCp,
        xp: nextXp,
        ...(overrides?.activeConditions !== undefined
          ? { activeConditions: overrides.activeConditions }
          : {}),
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan perubahan.");
        return;
      }
      const d = res.data;
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              hpCurrent: d.hpCurrent,
              hpTemp: d.hpTemp,
              gp: d.gp,
              sp: d.sp,
              cp: d.cp,
              xp: d.xp,
              activeConditions: d.activeConditions,
            }
          : null,
      );
      setHpInput(String(d.hpCurrent));
      setTempHpInput(String(d.hpTemp));
      setGpInput(String(d.gp));
      setSpInput(String(d.sp));
      setCpInput(String(d.cp));
      setXpInput(String(d.xp));
      toast.success(`Status ${detail.name} diperbarui & tersinkron ke layar pemain!`);
      onMutated();
    });
  }

  function handleToggleInspectCondition(cond: string) {
    if (!detail) return;
    const key = cond.trim().toLowerCase();
    const current = detail.activeConditions ?? [];
    const has = current.some((c) => c.trim().toLowerCase() === key);
    const next = has
      ? current.filter((c) => c.trim().toLowerCase() !== key)
      : [...current, cond];
    handleSaveVitals({ activeConditions: next });
  }

  function handleAdjustSlot(level: string, delta: 1 | -1) {
    if (!detail) return;
    startTransition(async () => {
      const res = await dmUpdatePartyCharacterSpellSlotAction({
        campaignId,
        characterId: detail.id,
        spellLevel: level,
        delta,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal mengatur Spell Slot.");
        return;
      }
      setDetail((prev) =>
        prev ? { ...prev, spellSlots: res.data!.spellSlots } : null,
      );
      toast.success(
        delta > 0
          ? `✨ +1 Spell Slot Lv ${level} ditambahkan!`
          : `✨ -1 Spell Slot Lv ${level} dikurangi.`,
      );
      onMutated();
    });
  }

  function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !newItemName.trim()) return;
    startTransition(async () => {
      const res = await dmManagePartyInventoryAction({
        campaignId,
        characterId: detail.id,
        op: "add",
        name: newItemName.trim(),
        quantity: Math.max(1, Number(newItemQty) || 1),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menambah item.");
        return;
      }
      setNewItemName("");
      setNewItemQty("1");
      toast.success("🎁 Item masuk ke tas pemain!");
      await refreshDetail(detail.id);
      onMutated();
    });
  }

  async function handleRemoveItem(itemId: string, name: string) {
    if (!detail) return;
    const ok = await codexConfirm({
      title: `Hapus "${name}"?`,
      message: `Item ini akan dihapus dari tas milik ${detail.name}.`,
      confirmLabel: "Hapus Item",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await dmManagePartyInventoryAction({
        campaignId,
        characterId: detail.id,
        op: "remove",
        itemId,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus item.");
        return;
      }
      setDetail((prev) =>
        prev
          ? { ...prev, inventory: prev.inventory.filter((i) => i.id !== itemId) }
          : null,
      );
      toast.success(`Item "${name}" dihapus.`);
      onMutated();
    });
  }

  function handleAddCompanion(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !newCompName.trim()) return;
    startTransition(async () => {
      const res = await dmManagePartyCompanionAction({
        campaignId,
        characterId: detail.id,
        op: "add",
        name: newCompName.trim(),
        description: newCompDesc.trim(),
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menambah companion.");
        return;
      }
      setNewCompName("");
      setNewCompDesc("");
      toast.success("🐾 Companion ditambahkan ke karakter pemain!");
      await refreshDetail(detail.id);
      onMutated();
    });
  }

  async function handleRemoveCompanion(featureId: string, name: string) {
    if (!detail) return;
    const ok = await codexConfirm({
      title: `Hapus Companion "${name}"?`,
      message: `Companion ini akan dilepas dari daftar milik ${detail.name}.`,
      confirmLabel: "Hapus",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await dmManagePartyCompanionAction({
        campaignId,
        characterId: detail.id,
        op: "remove",
        featureId,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menghapus companion.");
        return;
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              companions: prev.companions.filter((c) => c.id !== featureId),
            }
          : null,
      );
      toast.success(`Companion "${name}" dihapus.`);
      onMutated();
    });
  }

  const slotLevels = detail
    ? Object.keys(detail.spellSlots).sort((a, b) => Number(a) - Number(b))
    : [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg border-l border-gold/40 bg-obsidian text-parchment p-0 flex flex-col overflow-hidden"
      >
        <SheetHeader className="border-b border-border bg-gradient-to-r from-[#241c10] via-obsidian to-[#141a24] p-4 shrink-0">
          {detail ? (
            <div className="flex items-center gap-3 pr-6">
              <CharacterAvatar
                config={detail.appearanceConfig}
                portraitUrl={detail.portraitPath}
                speciesSlug={detail.speciesSlug}
                classSlug={detail.classSlug}
                name={detail.name}
                size="sm"
                className="size-12 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <SheetTitle className="font-display text-lg text-gold-bright truncate">
                  {detail.name}
                </SheetTitle>
                <SheetDescription className="text-xs text-ink-secondary truncate">
                  Pemain: {playerDisplayName} · Lv.{detail.level}{" "}
                  {detail.speciesName ?? ""} {detail.className ?? ""}
                </SheetDescription>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1 text-emerald-soft font-semibold">
                    <Heart className="size-3" /> {detail.hpCurrent}/{detail.hpMax}
                    {detail.hpTemp > 0 ? ` (+${detail.hpTemp})` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 text-gold">
                    <Shield className="size-3" /> AC {detail.armorClass}
                  </span>
                  <span className="text-ink-secondary">
                    {formatSquaresLabel(detail.speed)}
                  </span>
                  <Link
                    href={`/characters/${detail.id}`}
                    className="ml-auto inline-flex items-center gap-1 text-[10.5px] text-gold hover:underline"
                  >
                    Sheet Penuh <ExternalLink className="size-3" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <SheetTitle className="font-display text-lg text-gold-bright">
                Inspect &amp; Edit Pemain (DM)
              </SheetTitle>
              <SheetDescription className="text-xs text-ink-secondary">
                Memuat detail karakter milik {playerDisplayName}…
              </SheetDescription>
            </div>
          )}

          {/* 4 Inspect/Edit Tabs */}
          <div className="mt-2 grid grid-cols-4 gap-1 rounded-md bg-abyss p-1 text-[11px]">
            {(
              [
                ["vitals", "Vitals", Heart],
                ["stats", "Stats", UserRound],
                ["spells", "Spell", Sparkles],
                ["bag", "Tas", Backpack],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  "flex items-center justify-center gap-1 rounded py-1.5 font-semibold transition-colors",
                  tab === key
                    ? "bg-gold text-abyss"
                    : "text-ink-secondary hover:text-parchment",
                )}
              >
                <Icon className="size-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </SheetHeader>

        {/* Scrollable Body */}
        <div
          onTouchMove={(e) => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: "touch" }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-4 text-xs"
        >
          {!characterId || notInCampaignMsg ? (
            <div className="flex flex-col items-center justify-center rounded-md border border-gold/30 bg-abyss/80 px-5 py-10 text-center space-y-2.5">
              <UserRound className="size-8 text-gold/70" />
              <p className="font-display text-base font-semibold text-parchment">
                Belum memiliki karakter di campaign ini
              </p>
              <p className="max-w-xs text-xs text-ink-secondary leading-relaxed">
                Pemain <strong className="text-parchment">{playerDisplayName}</strong> belum membuat atau menautkan karakter ke campaign ini. Minta pemain memilih atau membuat karakter dari menu <strong>Karakter</strong> atau tab <strong>Anggota Campaign</strong>.
              </p>
            </div>
          ) : loading || !detail ? (
            <div className="flex items-center justify-center py-12 text-ink-muted gap-2">
              <Loader2 className="size-4 animate-spin text-gold" />
              <span>Memuat data karakter…</span>
            </div>
          ) : (
            <>
              {/* TAB 1: VITALS, SPELL SLOTS, COINS & XP */}
              {tab === "vitals" && (
                <div className="space-y-4">
                  {/* HP & Temp HP */}
                  <div className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5">
                    <p className="font-semibold text-gold-bright flex items-center gap-1.5">
                      <Heart className="size-3.5 text-crimson-soft" /> HP &amp; Temp HP
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <span className="text-[10.5px] text-ink-muted">
                          HP Saat Ini (Max {detail.hpMax})
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({
                                hpCurrent: Math.max(0, detail.hpCurrent - 5),
                              })
                            }
                            className="border-crimson-rpg/50 text-crimson-soft px-1.5"
                          >
                            -5
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({
                                hpCurrent: Math.max(0, detail.hpCurrent - 1),
                              })
                            }
                            className="border-crimson-rpg/50 text-crimson-soft px-1.5"
                          >
                            -1
                          </Button>
                          <Input
                            type="number"
                            value={hpInput}
                            onChange={(e) => setHpInput(e.target.value)}
                            className="h-7 bg-obsidian border-border text-center font-mono text-xs"
                          />
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({
                                hpCurrent: Math.min(
                                  detail.hpMax,
                                  detail.hpCurrent + 1,
                                ),
                              })
                            }
                            className="border-emerald-rpg/50 text-emerald-soft px-1.5"
                          >
                            +1
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({
                                hpCurrent: Math.min(
                                  detail.hpMax,
                                  detail.hpCurrent + 5,
                                ),
                              })
                            }
                            className="border-emerald-rpg/50 text-emerald-soft px-1.5"
                          >
                            +5
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10.5px] text-ink-muted">
                          Temp HP
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({
                                hpTemp: Math.max(0, detail.hpTemp - 1),
                              })
                            }
                            className="border-border px-1.5"
                          >
                            -
                          </Button>
                          <Input
                            type="number"
                            value={tempHpInput}
                            onChange={(e) => setTempHpInput(e.target.value)}
                            className="h-7 bg-obsidian border-border text-center font-mono text-xs"
                          />
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              handleSaveVitals({ hpTemp: detail.hpTemp + 5 })
                            }
                            className="border-sky-400/50 text-sky-300 px-1.5"
                          >
                            +5
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status & Kondisi Aktif (DM Kontrol + Bersihkan Semua Status) */}
                  <div className="rounded-md border border-border bg-abyss/80 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-gold-bright">
                        Status &amp; Kondisi Aktif ({(detail.activeConditions ?? []).length})
                      </p>
                      {(detail.activeConditions ?? []).length > 0 && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleSaveVitals({ activeConditions: [] })}
                          className="h-6 border-crimson-soft/50 bg-crimson-rpg/15 px-2 text-[10px] text-red-200 hover:bg-crimson-rpg/30"
                        >
                          Bersihkan Semua Status
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(() => {
                        const seen = new Set<string>();
                        const allConds: string[] = [];
                        for (const c of [
                          ...DND_CONDITIONS,
                          ...(detail.activeConditions ?? []),
                        ]) {
                          const k = c.trim().toLowerCase();
                          if (!k || seen.has(k)) continue;
                          seen.add(k);
                          allConds.push(c);
                        }
                        return allConds.map((cond) => {
                          const key = cond.trim().toLowerCase();
                          const active = (detail.activeConditions ?? []).some(
                            (c) => c.trim().toLowerCase() === key,
                          );
                          return (
                            <button
                              key={cond}
                              type="button"
                              disabled={isPending}
                              onClick={() => handleToggleInspectCondition(cond)}
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors disabled:opacity-50",
                                active
                                  ? "border-crimson-soft bg-crimson-rpg/35 text-red-100 font-semibold"
                                  : "border-border bg-obsidian text-ink-secondary hover:border-gold/50 hover:text-parchment",
                              )}
                            >
                              {active ? `✓ ${cond}` : cond}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  {/* Spell Slots (- / + per level) */}
                  <div className="rounded-md border border-gold/30 bg-abyss/80 p-3 space-y-2">
                    <p className="font-semibold text-gold-bright flex items-center gap-1.5">
                      <Sparkles className="size-3.5 text-gold" /> Spell Slots (DM Kontrol)
                    </p>
                    {slotLevels.length === 0 ? (
                      <p className="text-[11px] text-ink-muted">
                        Karakter ini tidak memiliki Spell Slot.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {slotLevels.map((lvl) => {
                          const pool = detail.spellSlots[lvl] ?? {
                            max: 0,
                            used: 0,
                          };
                          const rem = Math.max(0, pool.max - pool.used);
                          return (
                            <div
                              key={lvl}
                              className="inline-flex items-center gap-1.5 rounded border border-gold/35 bg-obsidian px-2 py-1 font-mono"
                            >
                              <span className="text-gold font-bold">Lv{lvl}</span>
                              <span className="text-parchment">
                                {rem}/{pool.max}
                              </span>
                              <button
                                type="button"
                                disabled={isPending || rem <= 0}
                                onClick={() => handleAdjustSlot(lvl, -1)}
                                className="rounded bg-crimson-rpg/30 px-1.5 text-crimson-soft hover:bg-crimson-rpg/50 disabled:opacity-35"
                              >
                                −
                              </button>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleAdjustSlot(lvl, 1)}
                                className="rounded bg-emerald-rpg/30 px-1.5 text-emerald-soft hover:bg-emerald-rpg/50 disabled:opacity-35"
                              >
                                +
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Coins (GP / SP / CP) & XP */}
                  <div className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5">
                    <p className="font-semibold text-gold-bright flex items-center gap-1.5">
                      <Coins className="size-3.5 text-gold" /> Koin (GP / SP / CP) &amp; XP
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-gold">GP</span>
                        <Input
                          type="number"
                          value={gpInput}
                          onChange={(e) => setGpInput(e.target.value)}
                          className="h-8 bg-obsidian border-border font-mono text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-300">SP</span>
                        <Input
                          type="number"
                          value={spInput}
                          onChange={(e) => setSpInput(e.target.value)}
                          className="h-8 bg-obsidian border-border font-mono text-xs"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-amber-500">CP</span>
                        <Input
                          type="number"
                          value={cpInput}
                          onChange={(e) => setCpInput(e.target.value)}
                          className="h-8 bg-obsidian border-border font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <span className="text-[10px] text-ink-muted">
                          Experience Points (XP)
                        </span>
                        <Input
                          type="number"
                          value={xpInput}
                          onChange={(e) => setXpInput(e.target.value)}
                          className="h-8 bg-obsidian border-border font-mono text-xs"
                        />
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleSaveVitals({ xp: detail.xp + 100 })}
                        className="h-8 border-gold/40 text-gold-bright"
                      >
                        +100 XP
                      </Button>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleSaveVitals()}
                      className="w-full bg-gold text-abyss font-bold hover:bg-gold-bright"
                    >
                      {isPending ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Save className="size-3.5" />
                      )}
                      Simpan Perubahan &amp; Sinkronkan ke Pemain
                    </Button>
                  </div>
                </div>
              )}

              {/* TAB 2: STATS & SKILLS */}
              {tab === "stats" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {ABILITIES.map((ab) => {
                      const score = detail.abilities[ab] ?? 10;
                      const mod = abilityModifier(score);
                      const isSaveProf =
                        detail.savingThrowProficiencies.includes(ab);
                      return (
                        <div
                          key={ab}
                          className="rounded-md border border-border bg-abyss/80 p-2 text-center"
                        >
                          <p className="text-[10px] font-bold uppercase text-gold">
                            {ab}
                          </p>
                          <p className="font-mono text-base font-bold text-parchment">
                            {formatModifier(mod)}
                          </p>
                          <p className="font-mono text-[10px] text-ink-muted">
                            Skor {score}
                            {isSaveProf ? " · ★Save" : ""}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-md border border-border bg-abyss/75 divide-y divide-border/50">
                    {SKILL_LIST.map((sk) => {
                      const entry = detail.skills.find(
                        (s) => s.skillKey === sk.key,
                      );
                      const pb = proficiencyBonus(detail.level);
                      const base = abilityModifier(
                        detail.abilities[sk.ability] ?? 10,
                      );
                      const total =
                        base +
                        (entry?.proficiency === "expertise"
                          ? pb * 2
                          : entry?.proficiency === "proficient"
                            ? pb
                            : 0);
                      return (
                        <div
                          key={sk.key}
                          className="flex items-center justify-between px-3 py-1.5"
                        >
                          <span className="text-parchment">
                            {entry?.proficiency === "expertise"
                              ? "★★ "
                              : entry?.proficiency === "proficient"
                                ? "★ "
                                : ""}
                            {sk.name}{" "}
                            <span className="text-[10px] uppercase text-ink-muted">
                              ({sk.ability})
                            </span>
                          </span>
                          <span className="font-mono font-bold text-gold-bright">
                            {formatModifier(total)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: SPELLS */}
              {tab === "spells" && (
                <div className="space-y-2">
                  {detail.spells.length === 0 ? (
                    <p className="rounded border border-dashed border-border py-8 text-center text-ink-muted">
                      Karakter ini belum mempelajari spell.
                    </p>
                  ) : (
                    detail.spells.map((sp) => (
                      <div
                        key={sp.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-abyss/80 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <SpellDetailTooltip
                            spell={sp}
                            locale="id"
                            className="font-semibold text-parchment"
                          >
                            {sp.name}
                          </SpellDetailTooltip>
                          <p className="text-[10px] text-ink-muted">
                            {sp.school} · {sp.castingTime} · {sp.rangeText}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-gold/35 text-[10px] text-gold shrink-0"
                        >
                          {sp.level === 0 ? "Cantrip" : `Lv ${sp.level}`}
                        </Badge>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 4: INVENTORY & COMPANION */}
              {tab === "bag" && (
                <div className="space-y-4">
                  {/* Inventory List + Add */}
                  <div className="space-y-2">
                    <p className="font-semibold text-gold-bright flex items-center gap-1.5">
                      <Backpack className="size-3.5 text-gold" /> Tas / Inventory (
                      {detail.inventory.length})
                    </p>
                    <form onSubmit={handleAddItem} className="flex gap-1.5">
                      <Input
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="Tambah item (mis. Potion of Healing)…"
                        className="h-8 bg-abyss border-border text-xs flex-1"
                      />
                      <Input
                        type="number"
                        min={1}
                        value={newItemQty}
                        onChange={(e) => setNewItemQty(e.target.value)}
                        className="h-8 w-14 bg-abyss border-border text-center font-mono text-xs"
                      />
                      <Button
                        type="submit"
                        size="xs"
                        disabled={isPending || !newItemName.trim()}
                        className="h-8 bg-gold text-abyss font-bold"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </form>

                    <div className="space-y-1.5">
                      {detail.inventory.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 rounded border border-border bg-abyss/75 px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-parchment">
                              {it.name}{" "}
                              <span className="font-mono text-gold">
                                ×{it.quantity}
                              </span>
                            </p>
                            <p className="text-[10px] text-ink-muted capitalize">
                              {it.category}
                              {it.equipped ? " · Dipakai" : ""}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => handleRemoveItem(it.id, it.name)}
                            aria-label={`Hapus ${it.name}`}
                            className="text-crimson-soft hover:bg-crimson-rpg/20"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Companions List + Add */}
                  <div className="space-y-2 border-t border-border/70 pt-3">
                    <p className="font-semibold text-gold-bright flex items-center gap-1.5">
                      <PawPrint className="size-3.5 text-emerald-soft" /> Companion (
                      {detail.companions.length})
                    </p>
                    <form onSubmit={handleAddCompanion} className="space-y-1.5">
                      <div className="flex gap-1.5">
                        <Input
                          value={newCompName}
                          onChange={(e) => setNewCompName(e.target.value)}
                          placeholder="Nama companion (mis. Serigala Salju)…"
                          className="h-8 bg-abyss border-border text-xs flex-1"
                        />
                        <Button
                          type="submit"
                          size="xs"
                          disabled={isPending || !newCompName.trim()}
                          className="h-8 bg-emerald-rpg text-parchment font-bold"
                        >
                          <Plus className="size-3.5" />
                        </Button>
                      </div>
                      <Input
                        value={newCompDesc}
                        onChange={(e) => setNewCompDesc(e.target.value)}
                        placeholder="Catatan singkat / stat companion (opsional)…"
                        className="h-8 bg-abyss border-border text-xs"
                      />
                    </form>

                    {detail.companions.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start justify-between gap-2 rounded border border-emerald-rpg/40 bg-emerald-950/20 px-2.5 py-2"
                      >
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-soft">
                            <PawPrint className="size-3.5 shrink-0 text-gold" /> {c.name}
                          </p>
                          {c.description && (
                            <p className="text-[10.5px] text-ink-secondary">
                              {c.description}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => handleRemoveCompanion(c.id, c.name)}
                          aria-label={`Hapus companion ${c.name}`}
                          className="text-crimson-soft hover:bg-crimson-rpg/20 shrink-0"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
