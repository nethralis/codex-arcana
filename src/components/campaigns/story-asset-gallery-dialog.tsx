"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useMemo, useState } from "react";
import {
  Check,
  Compass,
  Gem,
  Gift,
  Image as ImageIcon,
  Map as MapIcon,
  PawPrint,
  Pencil,
  Plus,
  Save,
  ScrollText,
  Search,
  Skull,
  Swords,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { CustomCampaignStory } from "@/game/adventures/custom-story";
import {
  pickLocalized,
  type InlineCompanionCardSpec,
  type InlineItemCardSpec,
} from "@/game/adventures/story-parser";
import {
  COMPANION_PRESETS,
  type CompanionPreset,
} from "@/game/adventures/companion-presets";
import {
  groupAssetsByBiomeAlphabetical,
  TOP_DOWN_BATTLE_MAPS,
} from "@/game/adventures/asset-catalog";
import { MONSTER_SPRITE_GALLERY } from "@/components/monsters/monster-sprites";
import type { Locale } from "@/lib/i18n/translations";
import type { CampaignMemberDetail } from "@/lib/data/campaign-data";
import type { StoryGalleryTab } from "@/stores/dm-gallery-store";
import type { ItemCategory, ItemRarity } from "@/types/database";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import {
  TargetedHandoutButton,
  type HandoutTargetPlayer,
} from "@/components/campaigns/story-target-pickers";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface StoryAssetGalleryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: StoryGalleryTab;
  story: CustomCampaignStory;
  currentSceneId: string;
  worldMapUrl: string;
  locale: Locale;
  userId?: string;
  isDirty: boolean;
  isSavingStory: boolean;
  isProjecting: boolean;
  projectingKey: string | null;
  isGrantingItem: boolean;
  isGrantingCompanion: boolean;
  players: HandoutTargetPlayer[];
  playerMembers: CampaignMemberDetail[];
  onMutateStory: (
    updater: (prev: CustomCampaignStory) => CustomCampaignStory,
    opts?: { discrete?: boolean },
  ) => void;
  onSaveStory: () => void;
  onProjectHandout: (opts: {
    key: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    kind: "scene" | "portrait" | "item" | "map";
    targetUserIds?: string[] | null;
  }) => void;
  onGrantItem: (item: {
    name: string;
    description: string;
    category: ItemCategory;
    rarity: ItemRarity;
    weight: number;
    giverName: string;
    targetUserId: string | "all";
  }) => void;
  onGrantCompanion: (companion: {
    companionName: string;
    species: string;
    statsSummary: string;
    description: string;
    targetUserId: string;
  }) => void;
}

const GALLERY_TABS: {
  key: StoryGalleryTab;
  label: string;
  icon: typeof UserRound;
}[] = [
  { key: "npc", label: "NPC", icon: UserRound },
  { key: "items", label: "Item & Loot", icon: Gem },
  { key: "companions", label: "Satwa / Companion", icon: PawPrint },
  { key: "scenes", label: "Adegan & Map", icon: MapIcon },
  { key: "monsters", label: "Monster", icon: Skull },
];

function galleryUidSlug(): string {
  return Date.now().toString(36).slice(-5);
}

export function StoryAssetGalleryDialog({
  open,
  onOpenChange,
  initialTab = "npc",
  story,
  currentSceneId,
  worldMapUrl,
  locale,
  userId,
  isDirty,
  isSavingStory,
  isProjecting,
  projectingKey,
  isGrantingItem,
  isGrantingCompanion,
  players,
  playerMembers,
  onMutateStory,
  onSaveStory,
  onProjectHandout,
  onGrantItem,
  onGrantCompanion,
}: StoryAssetGalleryDialogProps) {
  const [selectedTab, setSelectedTab] = useState<StoryGalleryTab | null>(null);
  const activeTab: StoryGalleryTab = selectedTab ?? initialTab;
  const setActiveTab = setSelectedTab;
  const [search, setSearch] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);

  // Local editable overrides for Monster gallery cards (name, description, image)
  const [monsterEdits, setMonsterEdits] = useState<
    Record<string, { label: string; description: string; url: string }>
  >({});

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedTab(null);
    }
    onOpenChange(nextOpen);
  }

  const query = search.trim().toLowerCase();

  // 1. Collect all NPCs across all scenes (inlinePortraits)
  const npcEntries = useMemo(() => {
    const list: Array<{
      key: string;
      sceneId: string;
      sceneLabel: string;
      portraitIdx: number;
      triggerId: string;
      name: string;
      role: string;
      imageUrl: string;
      kind: "npc" | "monster";
    }> = [];
    for (const sc of story.scenes) {
      const vis = story.visuals[sc.id];
      if (!vis) continue;
      const scLabel = pickLocalized(sc.actTitle, locale);
      vis.inlinePortraits.forEach((p, idx) => {
        const name = pickLocalized(p.name, locale);
        const role = pickLocalized(p.role, locale);
        if (
          query &&
          !name.toLowerCase().includes(query) &&
          !role.toLowerCase().includes(query)
        ) {
          return;
        }
        list.push({
          key: `npc:${sc.id}:${idx}:${p.triggerId}`,
          sceneId: sc.id,
          sceneLabel: scLabel,
          portraitIdx: idx,
          triggerId: p.triggerId,
          name,
          role,
          imageUrl: story.triggerPortraits[p.triggerId] || p.imageUrl,
          kind: p.kind,
        });
      });
    }
    return list;
  }, [story, locale, query]);

  // 2. Collect all Item & Loot cards across all scenes
  const itemEntries = useMemo(() => {
    const list: Array<{
      key: string;
      sceneId: string;
      sceneLabel: string;
      item: InlineItemCardSpec;
      name: string;
      visibleDesc: string;
      dmNote: string;
    }> = [];
    for (const sc of story.scenes) {
      const vis = story.visuals[sc.id];
      if (!vis) continue;
      const scLabel = pickLocalized(sc.actTitle, locale);
      for (const item of vis.inlineItems ?? []) {
        const name = pickLocalized(item.name, locale);
        const visibleDesc = pickLocalized(item.visibleDescription, locale);
        const dmNote = pickLocalized(item.dmNote, locale);
        if (
          query &&
          !name.toLowerCase().includes(query) &&
          !visibleDesc.toLowerCase().includes(query)
        ) {
          continue;
        }
        list.push({
          key: `item:${sc.id}:${item.id}`,
          sceneId: sc.id,
          sceneLabel: scLabel,
          item,
          name,
          visibleDesc,
          dmNote,
        });
      }
    }
    return list;
  }, [story, locale, query]);

  // 3. Collect all Inline Companion cards across all scenes
  const sceneCompanions = useMemo(() => {
    const list: Array<{
      key: string;
      sceneId: string;
      sceneLabel: string;
      companion: InlineCompanionCardSpec;
      name: string;
      description: string;
    }> = [];
    for (const sc of story.scenes) {
      const vis = story.visuals[sc.id];
      if (!vis) continue;
      const scLabel = pickLocalized(sc.actTitle, locale);
      for (const comp of vis.inlineCompanions ?? []) {
        const compName = pickLocalized(comp.name, locale);
        const compDesc = pickLocalized(comp.description, locale);
        if (
          query &&
          !compName.toLowerCase().includes(query) &&
          !comp.species.toLowerCase().includes(query) &&
          !compDesc.toLowerCase().includes(query)
        ) {
          continue;
        }
        list.push({
          key: `comp:${sc.id}:${comp.id}`,
          sceneId: sc.id,
          sceneLabel: scLabel,
          companion: comp,
          name: compName,
          description: compDesc,
        });
      }
    }
    return list;
  }, [story, locale, query]);

  const filteredPresets = useMemo(() => {
    if (!query) return COMPANION_PRESETS;
    return COMPANION_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.species.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query),
    );
  }, [query]);

  // 4. Collect all Scene Illustrations + World Map
  const sceneEntries = useMemo(() => {
    return story.scenes
      .map((sc) => {
        const vis = story.visuals[sc.id];
        if (!vis) return null;
        const title = pickLocalized(vis.illustration.title, locale);
        const subtitle = pickLocalized(vis.illustration.subtitle, locale);
        const actTitle = pickLocalized(sc.actTitle, locale);
        if (
          query &&
          !title.toLowerCase().includes(query) &&
          !subtitle.toLowerCase().includes(query) &&
          !actTitle.toLowerCase().includes(query)
        ) {
          return null;
        }
        return {
          key: `scene:${sc.id}`,
          sceneId: sc.id,
          actTitle,
          title,
          subtitle,
          imageUrl: vis.illustration.imageUrl,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [story, locale, query]);

  // 5. Monster gallery
  const monsterEntries = useMemo(() => {
    return MONSTER_SPRITE_GALLERY.map((m, idx) => {
      const id = `mon-${idx}-${m.url}`;
      const override = monsterEdits[id];
      return {
        id,
        label: override?.label ?? m.label,
        description:
          override?.description ??
          "Ilustrasi monster siap ditampilkan live ke layar pemain.",
        url: override?.url ?? m.url,
      };
    }).filter((m) => {
      if (!query) return true;
      return (
        m.label.toLowerCase().includes(query) ||
        m.description.toLowerCase().includes(query)
      );
    });
  }, [monsterEdits, query]);

  function handleAddPresetToCurrentScene(preset: CompanionPreset) {
    onMutateStory(
      (prev) => {
        const vis = prev.visuals[currentSceneId];
        if (!vis) return prev;
        const sc = prev.scenes.find((s) => s.id === currentSceneId);
        const afterBlockIndex = Math.max(0, (sc?.blocks.length ?? 1) - 1);
        const nextComp: InlineCompanionCardSpec = {
          id: `comp-${preset.id}-${galleryUidSlug()}`,
          afterBlockIndex,
          presetId: preset.id,
          name: { id: preset.name, en: preset.name },
          species: preset.species,
          statsSummary: preset.statsSummary,
          description: { id: preset.description, en: preset.description },
          imageUrl: preset.imageUrl,
        };
        return {
          ...prev,
          visuals: {
            ...prev.visuals,
            [currentSceneId]: {
              ...vis,
              inlineCompanions: [...(vis.inlineCompanions ?? []), nextComp],
            },
          },
        };
      },
      { discrete: true },
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-w-[96vw] sm:max-w-4xl max-h-[90dvh] flex flex-col border-gold/50 bg-obsidian text-parchment p-0 overflow-hidden">
        <DialogHeader className="border-b border-border bg-gradient-to-r from-[#241c10] via-obsidian to-[#141a24] px-4 py-3.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-7">
            <div>
              <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
                <ImageIcon className="size-4 text-gold" />
                Galeri Aset Cerita (Khusus DM)
              </DialogTitle>
              <DialogDescription className="text-[11px] text-ink-secondary">
                Edit nama, deskripsi, &amp; gambar aset, tampilkan live ke layar pemain, atau berikan item &amp; companion langsung.
              </DialogDescription>
            </div>
            {isDirty && (
              <Button
                type="button"
                size="xs"
                disabled={isSavingStory}
                onClick={onSaveStory}
                className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
              >
                <Save className="size-3" /> Simpan Perubahan
              </Button>
            )}
          </div>

          {/* 5 Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            {GALLERY_TABS.map((tab) => {
              const Icon = tab.icon;
              const count =
                tab.key === "npc"
                  ? npcEntries.length
                  : tab.key === "items"
                    ? itemEntries.length
                    : tab.key === "companions"
                      ? sceneCompanions.length + filteredPresets.length
                      : tab.key === "scenes"
                        ? sceneEntries.length + 1
                        : monsterEntries.length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    setEditingKey(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                    activeTab === tab.key
                      ? "border-gold bg-gold text-abyss font-semibold"
                      : "border-border bg-abyss/90 text-ink-secondary hover:border-gold/40 hover:text-parchment",
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0 font-mono text-[10px]",
                      activeTab === tab.key
                        ? "bg-abyss/20 text-abyss"
                        : "bg-obsidian text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative pt-1">
            <Search className="pointer-events-none absolute top-3.5 left-2.5 size-3.5 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama NPC, item, satwa, adegan, atau monster…"
              className="h-8 bg-abyss border-border pl-8 text-xs"
            />
          </div>
        </DialogHeader>

        {/* Scrollable Content */}
        <div
          onTouchMove={(e) => e.stopPropagation()}
          style={{ WebkitOverflowScrolling: "touch" }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-3"
        >
          {/* TAB 1: NPC */}
          {activeTab === "npc" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {npcEntries.length === 0 ? (
                <p className="col-span-full py-8 text-center text-xs text-ink-muted">
                  Belum ada kartu NPC yang cocok dengan pencarian.
                </p>
              ) : (
                npcEntries.map((npc) => {
                  const isEditing = editingKey === npc.key;
                  return (
                    <div
                      key={npc.key}
                      className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={npc.imageUrl}
                          alt={npc.name}
                          className="size-16 shrink-0 rounded-md border border-gold/40 object-cover bg-obsidian"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="truncate font-display text-sm font-semibold text-parchment">
                              {npc.name}
                            </p>
                            <Badge
                              variant="outline"
                              className="border-gold/35 text-[9px] text-gold shrink-0"
                            >
                              {npc.sceneLabel}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-ink-secondary line-clamp-2">
                            {npc.role}
                          </p>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="space-y-2 border-t border-border/60 pt-2">
                          <Input
                            value={npc.name}
                            onChange={(e) =>
                              onMutateStory((prev) => {
                                const vis = prev.visuals[npc.sceneId];
                                if (!vis) return prev;
                                return {
                                  ...prev,
                                  visuals: {
                                    ...prev.visuals,
                                    [npc.sceneId]: {
                                      ...vis,
                                      inlinePortraits: vis.inlinePortraits.map(
                                        (p, i) =>
                                          i === npc.portraitIdx
                                            ? {
                                                ...p,
                                                name: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : p,
                                      ),
                                    },
                                  },
                                };
                              })
                            }
                            placeholder="Nama NPC"
                            className="h-8 bg-obsidian border-border text-xs"
                          />
                          <Input
                            value={npc.role}
                            onChange={(e) =>
                              onMutateStory((prev) => {
                                const vis = prev.visuals[npc.sceneId];
                                if (!vis) return prev;
                                return {
                                  ...prev,
                                  visuals: {
                                    ...prev.visuals,
                                    [npc.sceneId]: {
                                      ...vis,
                                      inlinePortraits: vis.inlinePortraits.map(
                                        (p, i) =>
                                          i === npc.portraitIdx
                                            ? {
                                                ...p,
                                                role: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : p,
                                      ),
                                    },
                                  },
                                };
                              })
                            }
                            placeholder="Peran / Deskripsi NPC"
                            className="h-8 bg-obsidian border-border text-xs"
                          />
                          <StoryAssetPicker
                            kind="portrait"
                            value={npc.imageUrl}
                            onChange={(nextUrl) =>
                              onMutateStory((prev) => {
                                const vis = prev.visuals[npc.sceneId];
                                if (!vis) return prev;
                                return {
                                  ...prev,
                                  triggerPortraits: {
                                    ...prev.triggerPortraits,
                                    [npc.triggerId]: nextUrl,
                                  },
                                  visuals: {
                                    ...prev.visuals,
                                    [npc.sceneId]: {
                                      ...vis,
                                      inlinePortraits: vis.inlinePortraits.map(
                                        (p, i) =>
                                          i === npc.portraitIdx
                                            ? { ...p, imageUrl: nextUrl }
                                            : p,
                                      ),
                                    },
                                  },
                                };
                              })
                            }
                            userId={userId}
                            compact
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/50">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              setEditingKey(isEditing ? null : npc.key)
                            }
                            className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                          >
                            {isEditing ? (
                              <>
                                <Check className="size-3" /> Selesai
                              </>
                            ) : (
                              <>
                                <Pencil className="size-3" /> Edit
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={async () => {
                              const ok = await codexConfirm({
                                title: `Hapus NPC "${npc.name}"?`,
                                message: "NPC ini akan dihapus dari galeri cerita campaign.",
                                confirmLabel: "Hapus",
                                variant: "danger",
                              });
                              if (!ok) {
                                return;
                              }
                              onMutateStory(
                                (prev) => {
                                  const vis = prev.visuals[npc.sceneId];
                                  if (!vis) return prev;
                                  return {
                                    ...prev,
                                    visuals: {
                                      ...prev.visuals,
                                      [npc.sceneId]: {
                                        ...vis,
                                        inlinePortraits:
                                          vis.inlinePortraits.filter(
                                            (_p, idx) => idx !== npc.portraitIdx,
                                          ),
                                      },
                                    },
                                  };
                                },
                                { discrete: true },
                              );
                            }}
                            className="text-crimson-soft hover:bg-crimson-rpg/20 px-1.5"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </Button>
                        </div>
                        <TargetedHandoutButton
                          players={players}
                          isPending={
                            isProjecting && projectingKey === npc.key
                          }
                          label="Tampilkan"
                          onProject={(targetUserIds) =>
                            onProjectHandout({
                              key: npc.key,
                              title: npc.name,
                              subtitle: npc.role,
                              imageUrl: npc.imageUrl,
                              kind: "portrait",
                              targetUserIds,
                            })
                          }
                          className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: ITEM & LOOT */}
          {activeTab === "items" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {itemEntries.length === 0 ? (
                <p className="col-span-full py-8 text-center text-xs text-ink-muted">
                  Belum ada kartu Item di cerita ini. Tambahkan dari Mode Edit (+ Sisipkan Item).
                </p>
              ) : (
                itemEntries.map((entry) => {
                  const isEditing = editingKey === entry.key;
                  const it = entry.item;
                  return (
                    <div
                      key={entry.key}
                      className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={it.imageUrl}
                          alt={entry.name}
                          className="size-16 shrink-0 rounded-md border border-gold/40 object-cover bg-obsidian"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="truncate font-display text-sm font-semibold text-parchment">
                              {entry.name}
                            </p>
                            <Badge
                              variant="outline"
                              className="inline-flex items-center gap-1 border-amber-400/40 bg-amber-500/10 text-[9px] text-amber-200 shrink-0"
                            >
                              <ScrollText className="size-2.5 shrink-0" /> Quest
                            </Badge>
                          </div>
                          <p className="text-[11px] text-ink-secondary line-clamp-2">
                            {entry.visibleDesc}
                          </p>
                          <p className="text-[10px] text-ink-muted">
                            {entry.sceneLabel} · {it.category ?? "gear"} ·{" "}
                            {it.rarity ?? "common"}
                          </p>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="space-y-2 border-t border-border/60 pt-2">
                          <Input
                            value={entry.name}
                            onChange={(e) =>
                              onMutateStory((prev) => {
                                const vis = prev.visuals[entry.sceneId];
                                if (!vis) return prev;
                                return {
                                  ...prev,
                                  visuals: {
                                    ...prev.visuals,
                                    [entry.sceneId]: {
                                      ...vis,
                                      inlineItems: (vis.inlineItems ?? []).map(
                                        (x) =>
                                          x.id === it.id
                                            ? {
                                                ...x,
                                                name: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : x,
                                      ),
                                    },
                                  },
                                };
                              })
                            }
                            placeholder="Nama Item"
                            className="h-8 bg-obsidian border-border text-xs"
                          />
                          <Textarea
                            rows={2}
                            value={entry.visibleDesc}
                            onChange={(e) =>
                              onMutateStory((prev) => {
                                const vis = prev.visuals[entry.sceneId];
                                if (!vis) return prev;
                                return {
                                  ...prev,
                                  visuals: {
                                    ...prev.visuals,
                                    [entry.sceneId]: {
                                      ...vis,
                                      inlineItems: (vis.inlineItems ?? []).map(
                                        (x) =>
                                          x.id === it.id
                                            ? {
                                                ...x,
                                                visibleDescription: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : x,
                                      ),
                                    },
                                  },
                                };
                              })
                            }
                            placeholder="Deskripsi luar (terlihat pemain)"
                            className="bg-obsidian border-border text-xs"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <FantasySelect
                              size="sm"
                              value={it.category ?? "gear"}
                              onValueChange={(v) =>
                                onMutateStory((prev) => {
                                  const vis = prev.visuals[entry.sceneId];
                                  if (!vis) return prev;
                                  return {
                                    ...prev,
                                    visuals: {
                                      ...prev.visuals,
                                      [entry.sceneId]: {
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map(
                                          (x) =>
                                            x.id === it.id
                                              ? {
                                                  ...x,
                                                  category: v as ItemCategory,
                                                }
                                              : x,
                                        ),
                                      },
                                    },
                                  };
                                })
                              }
                              options={[
                                { value: "gear", label: "Gear / Perlengkapan" },
                                { value: "weapon", label: "Weapon / Senjata" },
                                { value: "consumable", label: "Consumable / Ramuan" },
                                { value: "magic", label: "Magic Item" },
                                { value: "treasure", label: "Treasure / Harta" },
                                { value: "tool", label: "Tool / Alat" },
                              ]}
                            />
                            <StoryAssetPicker
                              kind="item"
                              value={it.imageUrl}
                              onChange={(nextUrl) =>
                                onMutateStory((prev) => {
                                  const vis = prev.visuals[entry.sceneId];
                                  if (!vis) return prev;
                                  return {
                                    ...prev,
                                    visuals: {
                                      ...prev.visuals,
                                      [entry.sceneId]: {
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map(
                                          (x) =>
                                            x.id === it.id
                                              ? { ...x, imageUrl: nextUrl }
                                              : x,
                                        ),
                                      },
                                    },
                                  };
                                })
                              }
                              userId={userId}
                              compact
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/50">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              setEditingKey(isEditing ? null : entry.key)
                            }
                            className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                          >
                            {isEditing ? (
                              <>
                                <Check className="size-3" /> Selesai
                              </>
                            ) : (
                              <>
                                <Pencil className="size-3" /> Edit
                              </>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={async () => {
                              const ok = await codexConfirm({
                                title: `Hapus Item "${entry.name}"?`,
                                message: "Item ini akan dihapus dari galeri cerita campaign.",
                                confirmLabel: "Hapus",
                                variant: "danger",
                              });
                              if (!ok) {
                                return;
                              }
                              onMutateStory(
                                (prev) => {
                                  const vis = prev.visuals[entry.sceneId];
                                  if (!vis) return prev;
                                  return {
                                    ...prev,
                                    visuals: {
                                      ...prev.visuals,
                                      [entry.sceneId]: {
                                        ...vis,
                                        inlineItems: (
                                          vis.inlineItems ?? []
                                        ).filter((x) => x.id !== it.id),
                                      },
                                    },
                                  };
                                },
                                { discrete: true },
                              );
                            }}
                            className="text-crimson-soft hover:bg-crimson-rpg/20 px-1.5"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </Button>
                        </div>

                        <div className="flex items-center gap-1">
                          <TargetedHandoutButton
                            players={players}
                            isPending={
                              isProjecting && projectingKey === entry.key
                            }
                            label="Tampilkan"
                            onProject={(targetUserIds) =>
                              onProjectHandout({
                                key: entry.key,
                                title: entry.name,
                                subtitle: entry.visibleDesc,
                                imageUrl: it.imageUrl,
                                kind: "item",
                                targetUserIds,
                              })
                            }
                            className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                          />

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                size="xs"
                                disabled={
                                  isGrantingItem || playerMembers.length === 0
                                }
                                className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
                              >
                                <Gift className="size-3" /> Berikan
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="border-gold/40 bg-obsidian text-parchment"
                            >
                              <DropdownMenuLabel className="text-[10px] text-gold">
                                Berikan Item (Tag Quest)
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator className="bg-border" />
                              <DropdownMenuItem
                                onClick={() =>
                                  onGrantItem({
                                    name: entry.name,
                                    description: entry.visibleDesc,
                                    category: it.category ?? "gear",
                                    rarity: it.rarity ?? "common",
                                    weight: it.weight ?? 1,
                                    giverName: entry.sceneLabel,
                                    targetUserId: "all",
                                  })
                                }
                              >
                                Semua Pemain ({playerMembers.length})
                              </DropdownMenuItem>
                              {playerMembers.map((m) => (
                                <DropdownMenuItem
                                  key={m.userId}
                                  onClick={() =>
                                    onGrantItem({
                                      name: entry.name,
                                      description: entry.visibleDesc,
                                      category: it.category ?? "gear",
                                      rarity: it.rarity ?? "common",
                                      weight: it.weight ?? 1,
                                      giverName: entry.sceneLabel,
                                      targetUserId: m.userId,
                                    })
                                  }
                                >
                                  {m.character?.name ?? m.displayName}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: SATWA / COMPANION */}
          {activeTab === "companions" && (
            <div className="space-y-4">
              {sceneCompanions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                    Kartu Companion di Cerita ({sceneCompanions.length})
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {sceneCompanions.map((entry) => {
                      const c = entry.companion;
                      const isEditing = editingKey === entry.key;
                      return (
                        <div
                          key={entry.key}
                          className="rounded-md border border-emerald-rpg/45 bg-abyss/85 p-3 space-y-2.5"
                        >
                          <div className="flex items-start gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={c.imageUrl}
                              alt={entry.name}
                              className="size-16 shrink-0 rounded-md border border-emerald-rpg/50 object-cover bg-obsidian"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="truncate font-display text-sm font-semibold text-parchment">
                                {entry.name}
                              </p>
                              <p className="font-mono text-[10px] text-emerald-300">
                                {c.species} · {c.statsSummary}
                              </p>
                              <p className="text-[11px] text-ink-secondary line-clamp-2">
                                {entry.description}
                              </p>
                            </div>
                          </div>

                          {isEditing && (
                            <div className="space-y-2 border-t border-border/60 pt-2">
                              <div className="grid grid-cols-2 gap-2">
                                <Input
                                  value={entry.name}
                                  onChange={(e) =>
                                    onMutateStory((prev) => {
                                      const vis = prev.visuals[entry.sceneId];
                                      if (!vis) return prev;
                                      return {
                                        ...prev,
                                        visuals: {
                                          ...prev.visuals,
                                          [entry.sceneId]: {
                                            ...vis,
                                            inlineCompanions: (
                                              vis.inlineCompanions ?? []
                                            ).map((x) =>
                                              x.id === c.id
                                                ? {
                                                    ...x,
                                                    name: {
                                                      id: e.target.value,
                                                      en: e.target.value,
                                                    },
                                                  }
                                                : x,
                                            ),
                                          },
                                        },
                                      };
                                    })
                                  }
                                  placeholder="Nama Satwa"
                                  className="h-8 bg-obsidian border-border text-xs"
                                />
                                <Input
                                  value={c.species}
                                  onChange={(e) =>
                                    onMutateStory((prev) => {
                                      const vis = prev.visuals[entry.sceneId];
                                      if (!vis) return prev;
                                      return {
                                        ...prev,
                                        visuals: {
                                          ...prev.visuals,
                                          [entry.sceneId]: {
                                            ...vis,
                                            inlineCompanions: (
                                              vis.inlineCompanions ?? []
                                            ).map((x) =>
                                              x.id === c.id
                                                ? {
                                                    ...x,
                                                    species: e.target.value,
                                                  }
                                                : x,
                                            ),
                                          },
                                        },
                                      };
                                    })
                                  }
                                  placeholder="Jenis (mis. Wolf)"
                                  className="h-8 bg-obsidian border-border text-xs"
                                />
                              </div>
                              <Textarea
                                rows={2}
                                value={entry.description}
                                onChange={(e) =>
                                  onMutateStory((prev) => {
                                    const vis = prev.visuals[entry.sceneId];
                                    if (!vis) return prev;
                                    return {
                                      ...prev,
                                      visuals: {
                                        ...prev.visuals,
                                        [entry.sceneId]: {
                                          ...vis,
                                          inlineCompanions: (
                                            vis.inlineCompanions ?? []
                                          ).map((x) =>
                                            x.id === c.id
                                              ? {
                                                  ...x,
                                                  description: {
                                                    id: e.target.value,
                                                    en: e.target.value,
                                                  },
                                                }
                                              : x,
                                          ),
                                        },
                                      },
                                    };
                                  })
                                }
                                placeholder="Deskripsi satwa"
                                className="bg-obsidian border-border text-xs"
                              />
                              <StoryAssetPicker
                                kind="monster"
                                value={c.imageUrl}
                                onChange={(nextUrl) =>
                                  onMutateStory((prev) => {
                                    const vis = prev.visuals[entry.sceneId];
                                    if (!vis) return prev;
                                    return {
                                      ...prev,
                                      visuals: {
                                        ...prev.visuals,
                                        [entry.sceneId]: {
                                          ...vis,
                                          inlineCompanions: (
                                            vis.inlineCompanions ?? []
                                          ).map((x) =>
                                            x.id === c.id
                                              ? { ...x, imageUrl: nextUrl }
                                              : x,
                                          ),
                                        },
                                      },
                                    };
                                  })
                                }
                                userId={userId}
                                compact
                              />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/50">
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() =>
                                  setEditingKey(isEditing ? null : entry.key)
                                }
                                className="border-gold/40 bg-obsidian text-gold-bright"
                              >
                                {isEditing ? (
                                  <>
                                    <Check className="size-3" /> Selesai
                                  </>
                                ) : (
                                  <>
                                    <Pencil className="size-3" /> Edit
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={async () => {
                                  const ok = await codexConfirm({
                                    title: `Hapus Companion "${entry.name}"?`,
                                    message: "Satwa/companion ini akan dihapus dari galeri cerita.",
                                    confirmLabel: "Hapus",
                                    variant: "danger",
                                  });
                                  if (!ok) {
                                    return;
                                  }
                                  onMutateStory(
                                    (prev) => {
                                      const vis = prev.visuals[entry.sceneId];
                                      if (!vis) return prev;
                                      return {
                                        ...prev,
                                        visuals: {
                                          ...prev.visuals,
                                          [entry.sceneId]: {
                                            ...vis,
                                            inlineCompanions: (
                                              vis.inlineCompanions ?? []
                                            ).filter((x) => x.id !== c.id),
                                          },
                                        },
                                      };
                                    },
                                    { discrete: true },
                                  );
                                }}
                                className="text-crimson-soft hover:bg-crimson-rpg/20 px-1.5"
                              >
                                <Trash2 className="size-3" /> Hapus
                              </Button>
                            </div>
                            <div className="flex items-center gap-1">
                              <TargetedHandoutButton
                                players={players}
                                isPending={
                                  isProjecting && projectingKey === entry.key
                                }
                                label="Tampilkan"
                                onProject={(targetUserIds) =>
                                  onProjectHandout({
                                    key: entry.key,
                                    title: entry.name,
                                    subtitle: `${c.species} · ${entry.description}`,
                                    imageUrl: c.imageUrl,
                                    kind: "portrait",
                                    targetUserIds,
                                  })
                                }
                                className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                              />
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    size="xs"
                                    disabled={
                                      isGrantingCompanion ||
                                      playerMembers.length === 0
                                    }
                                    className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
                                  >
                                    <PawPrint className="size-3" /> Berikan
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="border-gold/40 bg-obsidian text-parchment"
                                >
                                  <DropdownMenuLabel className="text-[10px] text-emerald-300">
                                    Berikan sebagai Companion ke:
                                  </DropdownMenuLabel>
                                  <DropdownMenuSeparator className="bg-border" />
                                  {playerMembers.map((m) => (
                                    <DropdownMenuItem
                                      key={m.userId}
                                      onClick={() =>
                                        onGrantCompanion({
                                          companionName: entry.name,
                                          species: c.species,
                                          statsSummary: c.statsSummary,
                                          description: entry.description,
                                          targetUserId: m.userId,
                                        })
                                      }
                                    >
                                      {m.character?.name ?? m.displayName}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Preset Satwa / Companion Resmi (Siap Pakai)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {filteredPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className="rounded-md border border-border bg-abyss/75 p-3 space-y-2"
                    >
                      <div className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.imageUrl}
                          alt={preset.name}
                          className="size-14 shrink-0 rounded-md border border-emerald-rpg/40 object-cover bg-obsidian"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="truncate font-display text-sm font-semibold text-parchment">
                            {preset.name}
                          </p>
                          <p className="font-mono text-[10px] text-emerald-300">
                            AC {preset.ac} · HP {preset.hp} · {preset.speed}
                          </p>
                          <p className="text-[11px] text-ink-secondary line-clamp-2">
                            {preset.description}
                          </p>
                          <p className="inline-flex items-center gap-1 text-[10px] text-gold/90">
                            <Swords className="size-3 shrink-0" /> {preset.statsSummary}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/50 pt-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => handleAddPresetToCurrentScene(preset)}
                          className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                        >
                          <Plus className="size-3" /> Sisipkan ke Babak Ini
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              size="xs"
                              disabled={
                                isGrantingCompanion ||
                                playerMembers.length === 0
                              }
                              className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
                            >
                              <PawPrint className="size-3" /> Berikan ke Pemain
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="border-gold/40 bg-obsidian text-parchment"
                          >
                            <DropdownMenuLabel className="text-[10px] text-emerald-300">
                              Berikan {preset.name} ke:
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="bg-border" />
                            {playerMembers.map((m) => (
                              <DropdownMenuItem
                                key={m.userId}
                                onClick={() =>
                                  onGrantCompanion({
                                    companionName: preset.name,
                                    species: preset.species,
                                    statsSummary: preset.statsSummary,
                                    description: preset.description,
                                    targetUserId: m.userId,
                                  })
                                }
                              >
                                {m.character?.name ?? m.displayName}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ADEGAN, BATTLE MAP (TOP-DOWN), & PETA DUNIA */}
          {activeTab === "scenes" && (
            <div className="space-y-5">
              {/* Section 1: Battle Map (Top-Down / Tampak Atas) grouped by Biome + A-Z */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-gold/30 pb-1.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-bright">
                    <MapIcon className="size-3.5 shrink-0 text-gold" /> Battle Map (Top-Down / Tampak Atas · Grid Combat)
                  </p>
                  <Badge
                    variant="outline"
                    className="border-gold/40 font-mono text-[9.5px] text-gold"
                  >
                    Bioma + A–Z
                  </Badge>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {groupAssetsByBiomeAlphabetical(TOP_DOWN_BATTLE_MAPS, {
                    searchQuery: query,
                  }).flatMap((g) =>
                    g.items.map((bm) => (
                      <div
                        key={bm.url}
                        className="rounded-md border border-border bg-abyss/80 p-2.5 space-y-2"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden rounded border border-gold/35 bg-obsidian">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={bm.url}
                            alt={bm.label}
                            className="size-full object-cover"
                          />
                          <Badge className="absolute top-1 left-1 bg-abyss/85 border border-gold/50 text-gold-bright text-[9px] px-1.5 py-0">
                            {bm.biome}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="truncate font-display text-xs font-semibold text-parchment">
                            {bm.label}
                          </p>
                          <TargetedHandoutButton
                            players={players}
                            isPending={
                              isProjecting && projectingKey === `bm:${bm.url}`
                            }
                            label="Tampilkan"
                            onProject={(targetUserIds) =>
                              onProjectHandout({
                                key: `bm:${bm.url}`,
                                title: bm.label,
                                subtitle: `Battle Map · ${bm.biome}`,
                                imageUrl: bm.url,
                                kind: "map",
                                targetUserIds,
                              })
                            }
                            className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss shrink-0"
                          />
                        </div>
                      </div>
                    )),
                  )}
                </div>
              </div>

              {/* Section 2: Peta Dunia Kampanye */}
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-bright border-b border-border/70 pb-1">
                  <Compass className="size-3.5 shrink-0 text-gold" /> Peta Dunia Kampanye
                </p>
                <div className="rounded-md border border-gold/45 bg-abyss/85 p-3 space-y-2.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={worldMapUrl}
                      alt="World Map"
                      className="h-28 w-full sm:w-48 shrink-0 rounded-md border border-gold/40 object-cover bg-obsidian"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px]">
                        Peta Dunia Kampanye
                      </Badge>
                      <p className="font-display text-sm font-semibold text-parchment">
                        {pickLocalized(story.setting, locale)}
                      </p>
                      {editingKey === "world-map" && (
                        <StoryAssetPicker
                          kind="map"
                          value={worldMapUrl}
                          onChange={(nextUrl) =>
                            onMutateStory(
                              (prev) => ({ ...prev, worldMapUrl: nextUrl }),
                              { discrete: true },
                            )
                          }
                          userId={userId}
                          compact
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setEditingKey(
                              editingKey === "world-map" ? null : "world-map",
                            )
                          }
                          className="border-gold/40 bg-obsidian text-gold-bright"
                        >
                          {editingKey === "world-map" ? (
                            <>
                              <Check className="size-3" /> Selesai
                            </>
                          ) : (
                            <>
                              <Pencil className="size-3" /> Ganti Map
                            </>
                          )}
                        </Button>
                        <TargetedHandoutButton
                          players={players}
                          isPending={isProjecting && projectingKey === "gallery:map"}
                          label="Tampilkan Peta"
                          onProject={(targetUserIds) =>
                            onProjectHandout({
                              key: "gallery:map",
                              title: pickLocalized(story.setting, locale),
                              subtitle: "Peta Dunia Petualangan",
                              imageUrl: worldMapUrl,
                              kind: "map",
                              targetUserIds,
                            })
                          }
                          className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Ilustrasi Lokasi (Scenery) untuk Panduan Cerita & Handout */}
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-bright border-b border-border/70 pb-1">
                  <ImageIcon className="size-3.5 shrink-0 text-gold" /> Ilustrasi Lokasi (Scenery · Panduan Cerita &amp; Handout)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              {sceneEntries.map((sc) => {
                const isEditing = editingKey === sc.key;
                return (
                  <div
                    key={sc.key}
                    className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sc.imageUrl}
                      alt={sc.title}
                      className="h-32 w-full rounded-md border border-border object-cover bg-obsidian"
                    />
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                        {sc.actTitle}
                      </p>
                      <p className="font-display text-sm font-semibold text-parchment truncate">
                        {sc.title}
                      </p>
                      <p className="text-[11px] text-ink-secondary line-clamp-2">
                        {sc.subtitle}
                      </p>
                    </div>

                    {isEditing && (
                      <div className="space-y-2 border-t border-border/60 pt-2">
                        <Input
                          value={sc.title}
                          onChange={(e) =>
                            onMutateStory((prev) => {
                              const vis = prev.visuals[sc.sceneId];
                              if (!vis) return prev;
                              return {
                                ...prev,
                                visuals: {
                                  ...prev.visuals,
                                  [sc.sceneId]: {
                                    ...vis,
                                    illustration: {
                                      ...vis.illustration,
                                      title: {
                                        id: e.target.value,
                                        en: e.target.value,
                                      },
                                    },
                                  },
                                },
                              };
                            })
                          }
                          placeholder="Judul Ilustrasi"
                          className="h-8 bg-obsidian border-border text-xs"
                        />
                        <Input
                          value={sc.subtitle}
                          onChange={(e) =>
                            onMutateStory((prev) => {
                              const vis = prev.visuals[sc.sceneId];
                              if (!vis) return prev;
                              return {
                                ...prev,
                                visuals: {
                                  ...prev.visuals,
                                  [sc.sceneId]: {
                                    ...vis,
                                    illustration: {
                                      ...vis.illustration,
                                      subtitle: {
                                        id: e.target.value,
                                        en: e.target.value,
                                      },
                                    },
                                  },
                                },
                              };
                            })
                          }
                          placeholder="Deskripsi singkat adegan"
                          className="h-8 bg-obsidian border-border text-xs"
                        />
                        <StoryAssetPicker
                          kind="scene"
                          value={sc.imageUrl}
                          onChange={(nextUrl) =>
                            onMutateStory((prev) => {
                              const vis = prev.visuals[sc.sceneId];
                              if (!vis) return prev;
                              return {
                                ...prev,
                                visuals: {
                                  ...prev.visuals,
                                  [sc.sceneId]: {
                                    ...vis,
                                    illustration: {
                                      ...vis.illustration,
                                      imageUrl: nextUrl,
                                    },
                                  },
                                },
                              };
                            })
                          }
                          userId={userId}
                          compact
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/50 pt-2">
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setEditingKey(isEditing ? null : sc.key)
                          }
                          className="border-gold/40 bg-obsidian text-gold-bright"
                        >
                          {isEditing ? (
                            <>
                              <Check className="size-3" /> Selesai
                            </>
                          ) : (
                            <>
                              <Pencil className="size-3" /> Edit
                            </>
                          )}
                        </Button>
                        {story.scenes.length > 1 && (
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={async () => {
                              const ok = await codexConfirm({
                                title: `Hapus Adegan "${sc.title}"?`,
                                message: "Adegan ini akan dihapus dari galeri cerita campaign.",
                                confirmLabel: "Hapus",
                                variant: "danger",
                              });
                              if (!ok) {
                                return;
                              }
                              onMutateStory(
                                (prev) => {
                                  const nextVisuals = { ...prev.visuals };
                                  delete nextVisuals[sc.sceneId];
                                  return {
                                    ...prev,
                                    scenes: prev.scenes.filter(
                                      (s) => s.id !== sc.sceneId,
                                    ),
                                    visuals: nextVisuals,
                                  };
                                },
                                { discrete: true },
                              );
                            }}
                            className="text-crimson-soft hover:bg-crimson-rpg/20 px-1.5"
                          >
                            <Trash2 className="size-3" /> Hapus
                          </Button>
                        )}
                      </div>
                      <TargetedHandoutButton
                        players={players}
                        isPending={isProjecting && projectingKey === sc.key}
                        label="Tampilkan"
                        onProject={(targetUserIds) =>
                          onProjectHandout({
                            key: sc.key,
                            title: sc.title,
                            subtitle: sc.subtitle,
                            imageUrl: sc.imageUrl,
                            kind: "scene",
                            targetUserIds,
                          })
                        }
                        className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                      />
                    </div>
                  </div>
                );
              })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MONSTER */}
          {activeTab === "monsters" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {monsterEntries.map((mon) => {
                const isEditing = editingKey === mon.id;
                return (
                  <div
                    key={mon.id}
                    className="rounded-md border border-border bg-abyss/80 p-3 space-y-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mon.url}
                        alt={mon.label}
                        className="size-14 shrink-0 rounded-md border border-crimson-rpg/45 object-cover bg-obsidian"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="truncate font-display text-sm font-semibold text-parchment">
                          {mon.label}
                        </p>
                        <p className="text-[11px] text-ink-secondary line-clamp-2">
                          {mon.description}
                        </p>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="space-y-2 border-t border-border/60 pt-2">
                        <Input
                          value={mon.label}
                          onChange={(e) =>
                            setMonsterEdits((prev) => ({
                              ...prev,
                              [mon.id]: {
                                label: e.target.value,
                                description: mon.description,
                                url: mon.url,
                              },
                            }))
                          }
                          placeholder="Nama Monster"
                          className="h-8 bg-obsidian border-border text-xs"
                        />
                        <Input
                          value={mon.description}
                          onChange={(e) =>
                            setMonsterEdits((prev) => ({
                              ...prev,
                              [mon.id]: {
                                label: mon.label,
                                description: e.target.value,
                                url: mon.url,
                              },
                            }))
                          }
                          placeholder="Deskripsi singkat monster"
                          className="h-8 bg-obsidian border-border text-xs"
                        />
                        <StoryAssetPicker
                          kind="monster"
                          value={mon.url}
                          onChange={(nextUrl) =>
                            setMonsterEdits((prev) => ({
                              ...prev,
                              [mon.id]: {
                                label: mon.label,
                                description: mon.description,
                                url: nextUrl,
                              },
                            }))
                          }
                          userId={userId}
                          compact
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1.5 border-t border-border/50 pt-2">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          setEditingKey(isEditing ? null : mon.id)
                        }
                        className="border-gold/40 bg-obsidian text-gold-bright"
                      >
                        {isEditing ? (
                          <>
                            <X className="size-3" /> Tutup
                          </>
                        ) : (
                          <>
                            <Pencil className="size-3" /> Edit
                          </>
                        )}
                      </Button>
                      <TargetedHandoutButton
                        players={players}
                        isPending={isProjecting && projectingKey === mon.id}
                        label="Tampilkan"
                        onProject={(targetUserIds) =>
                          onProjectHandout({
                            key: mon.id,
                            title: mon.label,
                            subtitle: mon.description,
                            imageUrl: mon.url,
                            kind: "portrait",
                            targetUserIds,
                          })
                        }
                        className="border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment hover:bg-crimson-rpg"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
