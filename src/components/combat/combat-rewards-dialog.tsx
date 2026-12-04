"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Coins,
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
import type { ItemCategory, ItemRarity, MonsterRow } from "@/types/database";
import { distributeCombatRewardsAction } from "@/app/(app)/combat/actions";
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

interface DraftLootItem {
  id: string;
  characterId: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  quantity: number;
  description: string;
}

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

function computeDefaultDefeatedXp(
  encounter: EncounterWithCombatants,
  monsters: MonsterRow[],
): { defeatedCount: number; totalMonsterCount: number; suggestedXp: number } {
  const byId = new Map(monsters.map((m) => [m.id, m.xp]));
  const byName = new Map(monsters.map((m) => [m.name.toLowerCase(), m.xp]));

  const encMonsters = encounter.combatants.filter((c) => c.kind === "monster");
  const defeated = encMonsters.filter((c) => c.hp_current <= 0);
  const pool = defeated.length > 0 ? defeated : encMonsters;

  let xpSum = 0;
  for (const m of pool) {
    const cleanName = m.name.replace(/\s+#?\d+$/, "").trim().toLowerCase();
    const xp =
      (m.monster_id ? byId.get(m.monster_id) : undefined) ??
      byName.get(m.name.toLowerCase()) ??
      byName.get(cleanName) ??
      50;
    xpSum += xp;
  }

  return {
    defeatedCount: defeated.length,
    totalMonsterCount: encMonsters.length,
    suggestedXp: xpSum,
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

  const xpStats = useMemo(
    () => computeDefaultDefeatedXp(encounter, monsters),
    [encounter, monsters],
  );

  // Default selected recipients: PCs inside this encounter, or all campaign party characters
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
  const [totalGp, setTotalGp] = useState<string>("0");
  const [totalSp, setTotalSp] = useState<string>("0");
  const [totalCp, setTotalCp] = useState<string>("0");
  const [completeEncounter, setCompleteEncounter] = useState<boolean>(true);
  const [lootItems, setLootItems] = useState<DraftLootItem[]>([]);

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

  function handleAddLootRow() {
    const defaultRecipient = selectedCharIds[0] ?? partyCharacters[0]?.id ?? "";
    if (!defaultRecipient) {
      toast.error("Belum ada karakter party untuk menerima item loot.");
      return;
    }
    setLootItems((prev) => [
      ...prev,
      {
        id: `loot-${Date.now()}-${prev.length}`,
        characterId: defaultRecipient,
        name: "",
        category: "treasure",
        rarity: "common",
        quantity: 1,
        description: "",
      },
    ]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validLoot = lootItems
      .filter((it) => it.name.trim().length > 0 && it.characterId)
      .map((it) => ({
        characterId: it.characterId,
        name: it.name.trim(),
        category: it.category,
        rarity: it.rarity,
        quantity: Math.max(1, Math.trunc(it.quantity) || 1),
        description: it.description.trim(),
      }));

    startTransition(async () => {
      const res = await distributeCombatRewardsAction({
        encounterId: encounter.id,
        characterIds: selectedCharIds,
        totalXp: numericXp,
        totalGp: numericGp,
        totalSp: numericSp,
        totalCp: numericCp,
        lootItems: validLoot,
        completeEncounter,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membagikan hadiah combat.");
        return;
      }

      const d = res.data;
      const summaryParts: string[] = [];
      if (d.xpEach > 0) summaryParts.push(`+${d.xpEach} XP/karakter`);
      if (d.copperEach > 0) {
        summaryParts.push(`+${formatCopperBreakdown(d.copperEach)}/karakter`);
      }
      if (d.lootCount > 0) summaryParts.push(`${d.lootCount} item loot`);

      toast.success(
        summaryParts.length > 0
          ? `Hadiah dibagikan ke ${d.recipientCount} karakter (${summaryParts.join(" · ")})!`
          : "Pertarungan selesai!",
      );
      onClose();
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader className="text-left pr-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-gold text-abyss font-bold text-[10px] uppercase tracking-wider">
            <Trophy className="mr-1 size-3" /> Hadiah Pertarungan
          </Badge>
          <span className="text-xs text-ink-muted">
            {xpStats.defeatedCount}/{xpStats.totalMonsterCount} monster kalah
          </span>
        </div>
        <DialogTitle className="font-display text-xl text-gold-bright">
          Selesaikan &amp; Bagi Hadiah — {encounter.name}
        </DialogTitle>
        <DialogDescription className="text-xs text-ink-secondary">
          XP &amp; Koin otomatis dibagi rata ke karakter party yang dipilih dan langsung masuk ke Character Sheet masing-masing.
        </DialogDescription>
      </DialogHeader>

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
        {partyCharacters.length === 0 ? (
          <p className="rounded border border-border bg-abyss/60 p-2.5 text-xs text-ink-muted">
            Belum ada karakter pemain di campaign ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {partyCharacters.map((pc) => {
              const checked = selectedCharIds.includes(pc.id);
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
                    <p className="truncate font-semibold">{pc.name}</p>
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
        )}
      </div>

      {/* 2. Total XP & Split Preview */}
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

        {/* 3. Optional Gold / Coins */}
        <div className="space-y-1">
          <Label className="text-xs inline-flex items-center gap-1">
            <Coins className="size-3.5 text-gold" /> Koin / Harta (Opsional)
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

      {/* 4. Optional Item / Loot Assignment */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs inline-flex items-center gap-1.5">
            <Gem className="size-3.5 text-emerald-400" /> Item / Loot (Opsional)
          </Label>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={handleAddLootRow}
            className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
          >
            <Plus className="size-3" /> Tambah Item Loot
          </Button>
        </div>

        {lootItems.length > 0 && (
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {lootItems.map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-border bg-abyss/80 p-2.5 space-y-2 text-xs"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <Input
                      value={item.name}
                      onChange={(e) =>
                        setLootItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                      placeholder="Nama item (mis. Potion of Healing)"
                      className="h-8 bg-obsidian border-border text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min={1}
                      max={999}
                      value={item.quantity}
                      onChange={(e) =>
                        setLootItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, quantity: Number(e.target.value) || 1 }
                              : x,
                          ),
                        )
                      }
                      className="h-8 bg-obsidian border-border font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <FantasySelect
                      size="sm"
                      value={item.characterId}
                      onValueChange={(v) =>
                        setLootItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, characterId: v } : x,
                          ),
                        )
                      }
                      options={partyCharacters.map((pc) => ({
                        value: pc.id,
                        label: pc.name,
                      }))}
                    />
                  </div>
                  <div className="sm:col-span-1 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setLootItems((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      aria-label="Hapus item loot"
                      className="rounded p-1 text-ink-muted hover:text-crimson-soft"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <FantasySelect
                    size="sm"
                    value={item.category}
                    onValueChange={(v) =>
                      setLootItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id
                            ? { ...x, category: v as ItemCategory }
                            : x,
                        ),
                      )
                    }
                    options={[
                      { value: "treasure", label: "Harta / Artefak" },
                      { value: "consumable", label: "Ramuan / Konsumsi" },
                      { value: "weapon", label: "Senjata (Weapon)" },
                      { value: "armor", label: "Zirah (Armor)" },
                      { value: "magic", label: "Item Sihir (Magic)" },
                      { value: "gear", label: "Perlengkapan (Gear)" },
                    ]}
                  />
                  <Input
                    value={item.description}
                    onChange={(e) =>
                      setLootItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id
                            ? { ...x, description: e.target.value }
                            : x,
                        ),
                      )
                    }
                    placeholder="Deskripsi / efek singkat (opsional)..."
                    className="h-8 bg-obsidian border-border text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mark encounter completed switch */}
      <div className="flex items-center justify-between rounded-md border border-border bg-abyss/60 px-3 py-2 text-xs">
        <span className="text-parchment font-medium">
          Tandai Encounter sebagai Selesai (Completed)
        </span>
        <Switch
          checked={completeEncounter}
          onCheckedChange={setCompleteEncounter}
        />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="border-border bg-abyss text-parchment"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-gold text-abyss font-bold hover:bg-gold-bright"
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Trophy className="size-4" />
          )}
          Bagikan Hadiah &amp; Selesai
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
      <DialogContent className="max-w-[95vw] sm:max-w-xl max-h-[92dvh] overflow-y-auto border-2 border-gold/60 bg-obsidian text-parchment shadow-2xl">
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
