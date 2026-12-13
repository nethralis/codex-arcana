"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useEffect, useState, useTransition } from "react";
import {
  Backpack,
  Coins,
  Heart,
  Loader2,
  PawPrint,
  Plus,
  Save,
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
import { ABILITIES } from "@/game/rulesets";
import { abilityModifier, formatModifier } from "@/game/rules/core";
import { SpellDetailTooltip } from "@/components/spells/spell-detail-tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DmTokenPlayerSubTab = "bag" | "spells" | "stats";

interface DmTokenPlayerTabsProps {
  campaignId: string;
  characterId: string;
  activeTab: DmTokenPlayerSubTab;
  onVitalsSynced?: (patch: { hpCurrent: number; hpTemp: number }) => void;
  onSpellSlotsSynced?: (
    spellSlots: Record<string, { max: number; used: number }>,
  ) => void;
  onMutated?: () => void;
}

export function DmTokenPlayerTabs({
  campaignId,
  characterId,
  activeTab,
  onVitalsSynced,
  onSpellSlotsSynced,
  onMutated,
}: DmTokenPlayerTabsProps) {
  const [detail, setDetail] = useState<DmInspectPlayerDetail | null>(null);
  const [notInCampaignMsg, setNotInCampaignMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [hpInput, setHpInput] = useState("0");
  const [tempHpInput, setTempHpInput] = useState("0");
  const [gpInput, setGpInput] = useState("0");
  const [spInput, setSpInput] = useState("0");
  const [cpInput, setCpInput] = useState("0");
  const [xpInput, setXpInput] = useState("0");

  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");
  const [newCompName, setNewCompName] = useState("");
  const [newCompDesc, setNewCompDesc] = useState("");

  function applyLoaded(d: DmInspectPlayerDetail) {
    setDetail(d);
    setNotInCampaignMsg(null);
    setHpInput(String(d.hpCurrent));
    setTempHpInput(String(d.hpTemp));
    setGpInput(String(d.gp));
    setSpInput(String(d.sp));
    setCpInput(String(d.cp));
    setXpInput(String(d.xp));
  }

  async function reloadCharacter() {
    const res = await dmLoadPartyCharacterDetailAction({
      campaignId,
      characterId,
    });
    if (!res.ok || !res.data) {
      if (res.notInCampaign) {
        setDetail(null);
        setNotInCampaignMsg(
          res.error ?? "Belum memiliki karakter di campaign ini.",
        );
        return;
      }
      toast.error(res.error ?? "Gagal memuat data karakter pemain.");
      return;
    }
    applyLoaded(res.data);
  }

  useEffect(() => {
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
        toast.error(res.error ?? "Gagal memuat data karakter pemain.");
        return;
      }
      applyLoaded(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [campaignId, characterId]);

  const loading = !detail && !notInCampaignMsg;

  function handleSaveVitals(overrides?: {
    hpCurrent?: number;
    hpTemp?: number;
    gp?: number;
    sp?: number;
    cp?: number;
    xp?: number;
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
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal menyimpan perubahan karakter.");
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
            }
          : null,
      );
      setHpInput(String(d.hpCurrent));
      setTempHpInput(String(d.hpTemp));
      setGpInput(String(d.gp));
      setSpInput(String(d.sp));
      setCpInput(String(d.cp));
      setXpInput(String(d.xp));
      onVitalsSynced?.({ hpCurrent: d.hpCurrent, hpTemp: d.hpTemp });
      onMutated?.();
    });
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
        toast.error(res.error ?? "Gagal mengubah Spell Slot.");
        return;
      }
      setDetail((prev) =>
        prev ? { ...prev, spellSlots: res.data!.spellSlots } : null,
      );
      onSpellSlotsSynced?.(res.data.spellSlots);
      onMutated?.();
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
      await reloadCharacter();
      onMutated?.();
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
      onMutated?.();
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
      await reloadCharacter();
      onMutated?.();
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
      onMutated?.();
    });
  }

  if (notInCampaignMsg) {
    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-gold/30 bg-abyss/80 px-4 py-8 text-center space-y-2">
        <UserRound className="size-6 text-gold/70" />
        <p className="font-display text-sm font-semibold text-parchment">
          {notInCampaignMsg}
        </p>
      </div>
    );
  }

  if (loading || !detail) {
    return (
      <div className="flex items-center justify-center py-10 text-xs text-ink-muted gap-2">
        <Loader2 className="size-4 animate-spin text-gold" />
        <span>Memuat data karakter pemain…</span>
      </div>
    );
  }

  const slotLevels = Object.keys(detail.spellSlots).sort(
    (a, b) => Number(a) - Number(b),
  );

  // TAB: 🎒 INVENTORI
  if (activeTab === "bag") {
    return (
      <div className="space-y-3 text-xs">
        <form
          onSubmit={handleAddItem}
          className="rounded-md border border-gold/30 bg-abyss/80 p-2.5 space-y-2"
        >
          <p className="font-semibold text-gold-bright flex items-center gap-1.5">
            <Backpack className="size-3.5 text-gold" /> Tambah Item ke Tas {detail.name}
          </p>
          <div className="flex items-center gap-1.5">
            <Input
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Nama item (mis. Potion of Healing, Kunci Besi)"
              className="h-8 flex-1 bg-obsidian border-border text-xs"
            />
            <Input
              type="number"
              min={1}
              max={999}
              value={newItemQty}
              onChange={(e) => setNewItemQty(e.target.value)}
              className="h-8 w-16 bg-obsidian border-border text-center font-mono text-xs"
            />
            <Button
              type="submit"
              size="xs"
              disabled={isPending || !newItemName.trim()}
              className="h-8 bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-3.5" /> Tambah
            </Button>
          </div>
        </form>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {detail.inventory.length === 0 ? (
            <p className="rounded border border-dashed border-border py-5 text-center text-[11px] text-ink-muted">
              Tas karakter masih kosong.
            </p>
          ) : (
            detail.inventory.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded border border-border bg-abyss/75 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-parchment truncate">
                      {item.quantity > 1 ? `${item.quantity}× ` : ""}
                      {item.name}
                    </span>
                    {item.equipped && (
                      <Badge className="bg-emerald-rpg/25 border border-emerald-400/50 text-emerald-200 text-[9px] px-1 py-0">
                        Dipakai
                      </Badge>
                    )}
                  </div>
                  <p className="text-[10px] text-ink-muted">
                    {item.category} · {item.weight} lb
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleRemoveItem(item.id, item.name)}
                  aria-label={`Hapus ${item.name}`}
                  className="text-crimson-soft hover:bg-crimson-rpg/20 shrink-0"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // TAB: ✨ SPELL & SLOT
  if (activeTab === "spells") {
    return (
      <div className="space-y-3 text-xs">
        <div className="rounded-md border border-purple-500/35 bg-abyss/80 p-2.5 space-y-2">
          <p className="font-semibold text-purple-200 flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-purple-300" /> Kontrol Slot Spell (Real-Time)
          </p>
          {slotLevels.length === 0 ? (
            <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>Karakter belum memiliki slot spell aktif.</span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={isPending}
                onClick={() => handleAdjustSlot("1", 1)}
                className="border-purple-400/50 bg-purple-500/15 text-purple-200"
              >
                +1 Slot Lv 1
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {slotLevels.map((lv) => {
                const pool = detail.spellSlots[lv] ?? { max: 0, used: 0 };
                const rem = Math.max(0, pool.max - pool.used);
                return (
                  <div
                    key={lv}
                    className="flex items-center justify-between gap-1 rounded border border-border bg-obsidian px-2 py-1.5"
                  >
                    <div>
                      <span className="text-[10px] text-ink-muted block">
                        Level {lv}
                      </span>
                      <span className="font-mono font-bold text-purple-200">
                        {rem}/{pool.max}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="outline"
                        disabled={isPending || rem <= 0}
                        onClick={() => handleAdjustSlot(lv, -1)}
                        className="size-6 border-border bg-abyss text-parchment"
                      >
                        -
                      </Button>
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleAdjustSlot(lv, 1)}
                        className="size-6 border-purple-400/50 bg-purple-500/15 text-purple-200"
                      >
                        +
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
            Daftar Spell ({detail.spells.length})
          </p>
          {detail.spells.length === 0 ? (
            <p className="rounded border border-dashed border-border py-4 text-center text-[11px] text-ink-muted">
              Karakter ini belum mencatat spell di Spellbook.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {detail.spells.map((sp) => (
                <div
                  key={sp.id}
                  className="inline-flex items-center gap-1 rounded border border-purple-500/30 bg-abyss/80 px-2 py-1 text-[11px]"
                >
                  <Badge
                    variant="outline"
                    className="border-purple-400/40 font-mono text-[9px] text-purple-200 px-1 py-0"
                  >
                    {sp.level === 0 ? "C" : `L${sp.level}`}
                  </Badge>
                  <SpellDetailTooltip
                    spell={{
                      name: sp.name,
                      level: sp.level,
                      school: sp.school,
                      castingTime: sp.castingTime,
                      rangeText: sp.rangeText,
                      duration: sp.duration,
                      concentration: sp.concentration,
                      ritual: sp.ritual,
                      description: sp.description,
                      higherLevel: sp.higherLevel,
                    }}
                    className="font-medium text-parchment"
                  >
                    {sp.name}
                  </SpellDetailTooltip>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // TAB: 📊 STATS & KOIN
  return (
    <div className="space-y-3 text-xs">
      {/* Quick HP, Koin & XP Editor */}
      <div className="rounded-md border border-gold/30 bg-abyss/80 p-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-gold-bright flex items-center gap-1.5">
            <Coins className="size-3.5 text-gold" /> Vitals, Koin &amp; XP
          </span>
          <span className="font-mono text-[10.5px] text-emerald-soft inline-flex items-center gap-1">
            <Heart className="size-3" /> {detail.hpCurrent}/{detail.hpMax}
            {detail.hpTemp > 0 ? ` (+${detail.hpTemp})` : ""}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="space-y-0.5">
            <span className="text-[10px] text-ink-muted">HP Sekarang</span>
            <Input
              type="number"
              min={0}
              max={detail.hpMax}
              value={hpInput}
              onChange={(e) => setHpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-ink-muted">Temp HP</span>
            <Input
              type="number"
              min={0}
              value={tempHpInput}
              onChange={(e) => setTempHpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-gold">Gold (GP)</span>
            <Input
              type="number"
              min={0}
              value={gpInput}
              onChange={(e) => setGpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-ink-muted">XP</span>
            <Input
              type="number"
              min={0}
              value={xpInput}
              onChange={(e) => setXpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-ink-muted">Silver (SP)</span>
            <Input
              type="number"
              min={0}
              value={spInput}
              onChange={(e) => setSpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] text-ink-muted">Copper (CP)</span>
            <Input
              type="number"
              min={0}
              value={cpInput}
              onChange={(e) => setCpInput(e.target.value)}
              className="h-7 bg-obsidian border-border font-mono text-xs"
            />
          </div>
          <div className="col-span-2 flex items-end">
            <Button
              type="button"
              size="xs"
              disabled={isPending}
              onClick={() => handleSaveVitals()}
              className="h-7 w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              {isPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Save className="size-3" />
              )}
              Simpan Vitals, Koin &amp; XP
            </Button>
          </div>
        </div>
      </div>

      {/* 6 Ability Scores */}
      <div className="grid grid-cols-6 gap-1.5">
        {ABILITIES.map((ab) => {
          const score = detail.abilities[ab];
          const mod = abilityModifier(score);
          return (
            <div
              key={ab}
              className="rounded border border-border bg-abyss/80 py-1.5 text-center"
            >
              <span className="block text-[9px] font-semibold uppercase text-ink-muted">
                {ab.toUpperCase()}
              </span>
              <span className="block font-mono text-xs font-bold text-gold-bright">
                {formatModifier(mod)}
              </span>
              <span className="block font-mono text-[9.5px] text-ink-secondary">
                {score}
              </span>
            </div>
          );
        })}
      </div>

      {/* Quick Companion Section */}
      <div className="rounded-md border border-border bg-abyss/70 p-2.5 space-y-2">
        <p className="font-semibold text-emerald-soft flex items-center gap-1.5">
          <PawPrint className="size-3.5" /> Companion / Satwa ({detail.companions.length})
        </p>
        <form onSubmit={handleAddCompanion} className="flex items-center gap-1.5">
          <Input
            value={newCompName}
            onChange={(e) => setNewCompName(e.target.value)}
            placeholder="Nama companion baru…"
            className="h-7 flex-1 bg-obsidian border-border text-xs"
          />
          <Button
            type="submit"
            size="xs"
            disabled={isPending || !newCompName.trim()}
            className="h-7 bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90"
          >
            <Plus className="size-3" /> Tambah
          </Button>
        </form>
        {detail.companions.length > 0 && (
          <div className="space-y-1">
            {detail.companions.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded border border-border/70 bg-obsidian px-2 py-1"
              >
                <span className="inline-flex items-center gap-1.5 font-medium text-parchment truncate">
                  <PawPrint className="size-3.5 shrink-0 text-gold" />
                  <span className="truncate">{c.name}</span>
                </span>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleRemoveCompanion(c.id, c.name)}
                  className="size-6 text-crimson-soft hover:bg-crimson-rpg/20"
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
