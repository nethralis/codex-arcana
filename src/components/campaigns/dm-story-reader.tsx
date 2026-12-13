"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookmarkCheck,
  BookOpen,
  BookPlus,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  CopyPlus,
  Dices,
  Download,
  Eye,
  FilePenLine,
  Flame,
  Gem,
  Gift,
  HelpCircle,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquareQuote,
  Package,
  PawPrint,
  Pencil,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Square,
  Store,
  Swords,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ADVENTURE_PACKS,
  getAdventurePack,
  type AdventurePack,
} from "@/game/adventures/packs";
import {
  appendBlankSessionToStory,
  appendImportedSessionToStory,
  buildStoryFromAdventurePack,
  createBlankCustomStory,
  normalizeStorySessions,
  parseSessionImportJson,
  switchStoryToSession,
  syncCurrentFieldsToActiveSession,
  toggleStorySessionStatus,
  type CustomCampaignStory,
  type CustomMapPin,
  type MapPinType,
} from "@/game/adventures/custom-story";
import {
  createStoryHistory,
  pushStorySnapshot,
  redoStoryHistory,
  undoStoryHistory,
} from "@/game/adventures/story-history";
import {
  parseInteractiveText,
  pickLocalized,
  type AmbientMood,
  type InlineCompanionCardSpec,
  type InteractiveActionOption,
  type InteractiveTrigger,
  type StoryBlock,
  type StoryScene,
  type TriggerCategory,
} from "@/game/adventures/story-parser";
import {
  COMPANION_PRESETS,
  findCompanionPresetForTrigger,
} from "@/game/adventures/companion-presets";
import type {
  CampaignMemberDetail,
  CampaignMiniMapLocation,
  CampaignStoryProgressRecord,
} from "@/lib/data/campaign-data";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import type { Locale } from "@/lib/i18n/translations";
import { useI18n } from "@/lib/i18n/use-i18n";
import { loadAdventurePackAction } from "@/app/(app)/campaigns/adventure-actions";
import {
  applyPartyRestAction,
  duplicateCampaignAction,
  exportCampaignJsonAction,
  grantCompanionToPlayerAction,
  grantNpcItemToPlayersAction,
  saveCampaignStoryAction,
  saveStoryProgressAction,
  toggleCampaignShopAction,
} from "@/app/(app)/campaigns/story-actions";
import { buildNpcGiftPresets } from "@/game/adventures/npc-gift";
import type { ItemCategory, ItemRarity } from "@/types/database";
import type { RollMode } from "@/game/dice";
import { createSkillCheckRequestAction } from "@/app/(app)/skill-checks/actions";
import {
  defaultPinVisibleToPlayers,
  resolvePinVisibleToPlayers,
  sanitizePublicPinSummary,
  type PublicHandoutPin,
} from "@/game/adventures/pin-visibility";
import { presentHandoutAction } from "@/app/(app)/handouts/actions";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { DmSkillCheckQueuePanel } from "@/components/skill-checks/dm-skill-check-dialog";
import {
  FloatingMiniMap,
  MAP_PIN_TYPE_META,
  type MiniMapPin,
} from "@/components/campaigns/floating-mini-map";
import { AmbientAudioPlayer } from "@/components/campaigns/ambient-audio-player";
import {
  VillageShopModal,
  type ShopBuyerCharacter,
} from "@/components/campaigns/village-shop-modal";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import {
  StoryItemEditorDialog,
  type StoryItemEditorDraft,
} from "@/components/campaigns/story-item-editor-dialog";
import { StoryTriggerEditor } from "@/components/campaigns/story-trigger-editor";
import { StoryShopEditor } from "@/components/campaigns/story-shop-editor";
import { StoryAssetGalleryDialog } from "@/components/campaigns/story-asset-gallery-dialog";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { isGlossaryKey } from "@/game/rules/glossary";
import {
  useDmGalleryStore,
  type StoryGalleryTab,
} from "@/stores/dm-gallery-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  TargetedHandoutButton,
  TargetedRestPopover,
  type HandoutTargetPlayer,
  type RestTargetCharacter,
} from "@/components/campaigns/story-target-pickers";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const TRIGGER_CATEGORY_META: Record<
  TriggerCategory,
  { id: string; en: string; className: string }
> = {
  npc: {
    id: "Interaksi NPC",
    en: "NPC Interaction",
    className: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  },
  object: {
    id: "Objek & Artefak",
    en: "Object & Relic",
    className: "border-gold/40 bg-gold/15 text-gold-bright",
  },
  obstacle: {
    id: "Rintangan & Jebakan",
    en: "Obstacle & Trap",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
  clue: {
    id: "Petunjuk Investigasi",
    en: "Investigation Clue",
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  boss: {
    id: "Konfrontasi BOSS",
    en: "BOSS Encounter",
    className: "border-crimson-soft/60 bg-crimson-rpg/25 text-red-200",
  },
};

const RARITY_STYLES: Record<string, { label: string; className: string }> = {
  common: {
    label: "Common",
    className: "border-border bg-obsidian text-ink-secondary",
  },
  uncommon: {
    label: "Uncommon",
    className: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
  },
  rare: {
    label: "Rare",
    className: "border-sky-500/45 bg-sky-500/15 text-sky-300",
  },
  very_rare: {
    label: "Very Rare",
    className: "border-purple-500/45 bg-purple-500/15 text-purple-300",
  },
  artifact: {
    label: "Artifact",
    className: "border-gold/60 bg-gold/20 text-gold-bright",
  },
};

interface DmStoryReaderProps {
  campaignId: string;
  campaignName: string;
  campaignSetting?: string | null;
  campaignWorldMapPath: string | null;
  campaignShopOpen?: boolean;
  userId?: string;
  worldLocations: CampaignMiniMapLocation[];
  loadedPackId: string | null;
  customStory: CustomCampaignStory | null;
  storyProgress: Record<string, CampaignStoryProgressRecord>;
  members: CampaignMemberDetail[];
  skillCheckRequests: SkillCheckRequestView[];
}

function storyTimestampMs(): number {
  return Date.now();
}

function storyUidSlug(sliceLast?: number): string {
  const raw = Date.now().toString(36);
  return sliceLast ? raw.slice(-sliceLast) : raw;
}

function buildInitialStory(
  customStory: CustomCampaignStory | null,
  loadedPackId: string | null,
): CustomCampaignStory {
  if (customStory && customStory.scenes.length > 0) {
    return normalizeStorySessions(customStory);
  }
  const loadedPack = loadedPackId ? getAdventurePack(loadedPackId) : null;
  if (loadedPack) {
    return normalizeStorySessions(buildStoryFromAdventurePack(loadedPack));
  }
  return normalizeStorySessions(buildStoryFromAdventurePack(ADVENTURE_PACKS[0]!));
}

function resolveBookmarkedIndex(
  scenes: StoryScene[],
  progressKey: string,
  progressMap: Record<string, CampaignStoryProgressRecord>,
): number {
  const lastId = progressMap[progressKey]?.lastSceneId;
  if (!lastId) return 0;
  const idx = scenes.findIndex((s) => s.id === lastId);
  return idx >= 0 ? idx : 0;
}

export function DmStoryReader({
  campaignId,
  campaignName,
  campaignSetting,
  campaignWorldMapPath,
  campaignShopOpen = false,
  userId,
  worldLocations,
  loadedPackId,
  customStory,
  storyProgress,
  members,
  skillCheckRequests,
}: DmStoryReaderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale: appLocale } = useI18n();
  const [readerLocale, setReaderLocale] = useState<Locale>(appLocale);

  const storeGalleryOpen = useDmGalleryStore((s) => s.isOpen);
  const storeGalleryTab = useDmGalleryStore((s) => s.requestedTab);
  const openStoreGallery = useDmGalleryStore((s) => s.requestOpenGallery);
  const closeStoreGallery = useDmGalleryStore((s) => s.closeGallery);

  const [urlGalleryOpen, setUrlGalleryOpen] = useState<boolean>(() =>
    Boolean(searchParams.get("gallery")),
  );
  const [urlGalleryTab] = useState<StoryGalleryTab>(() => {
    const g = searchParams.get("gallery");
    if (
      g === "npc" ||
      g === "items" ||
      g === "companions" ||
      g === "scenes" ||
      g === "monsters"
    ) {
      return g;
    }
    return "npc";
  });

  const assetGalleryOpen = storeGalleryOpen || urlGalleryOpen;
  const assetGalleryTab: StoryGalleryTab = storeGalleryOpen
    ? storeGalleryTab
    : urlGalleryTab;

  function handleGalleryOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      closeStoreGallery();
      setUrlGalleryOpen(false);
    }
  }

  const [isGrantingCompanion, startGrantCompanion] = useTransition();

  const realtimeStatus = useCampaignRealtime({
    campaignId,
    tables: ["skill_check_requests", "characters", "campaigns"],
    events: ["skill_check", "character", "rest", "combat", "shop", "campaign"],
    debounceMs: 80,
  });

  const hasSavedStory = Boolean(customStory || loadedPackId);

  const [storyHistory, setStoryHistory] = useState(() =>
    createStoryHistory(buildInitialStory(customStory, loadedPackId)),
  );
  const story = storyHistory.present;
  const canUndo = storyHistory.past.length > 0;
  const canRedo = storyHistory.future.length > 0;
  const lastMutationAtRef = useRef<number>(0);

  function setStory(next: CustomCampaignStory) {
    setStoryHistory(createStoryHistory(next));
  }

  const [editMode, setEditMode] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [itemEditorDraft, setItemEditorDraft] =
    useState<StoryItemEditorDraft | null>(null);

  const storySessions = story.sessions && story.sessions.length > 0
    ? story.sessions
    : normalizeStorySessions(story).sessions ?? [];
  const activeSessionNumber =
    story.activeSessionNumber ?? storySessions[0]?.sessionNumber ?? 1;
  const activeSession =
    storySessions.find((s) => s.sessionNumber === activeSessionNumber) ??
    storySessions[0] ??
    null;
  const nextSessionNumber =
    storySessions.reduce((max, s) => Math.max(max, s.sessionNumber), 0) + 1;

  const baseProgressKey = story.basePackId ?? "custom-story";
  const progressKey =
    activeSessionNumber <= 1
      ? baseProgressKey
      : `${baseProgressKey}:s${activeSessionNumber}`;

  const [addSessionOpen, setAddSessionOpen] = useState<boolean>(false);
  const [addSessionTab, setAddSessionTab] = useState<"blank" | "import">("blank");
  const [newSessionTitle, setNewSessionTitle] = useState<string>("");
  const [newSessionSubtitle, setNewSessionSubtitle] = useState<string>("");
  const [importJsonText, setImportJsonText] = useState<string>("");
  const [importTitleOverride, setImportTitleOverride] = useState<string>("");

  const [sceneIndex, setSceneIndex] = useState<number>(() =>
    resolveBookmarkedIndex(story.scenes, progressKey, storyProgress),
  );

  const [completedObjectivesByPack, setCompletedObjectivesByPack] = useState<
    Record<string, string[]>
  >(() => {
    const init: Record<string, string[]> = {};
    for (const [packId, rec] of Object.entries(storyProgress)) {
      init[packId] = rec.completedObjectives;
    }
    return init;
  });

  const [readScenesByPack, setReadScenesByPack] = useState<
    Record<string, string[]>
  >(() => {
    const init: Record<string, string[]> = {};
    for (const [packId, rec] of Object.entries(storyProgress)) {
      init[packId] = rec.readScenes;
    }
    return init;
  });

  const [bookmarkSaved, setBookmarkSaved] = useState<boolean>(
    Boolean(storyProgress[progressKey]?.lastSceneId),
  );

  // Selected trigger ID for Right Slide-Over Drawer (always derived from live `story` state!)
  const [drawerTriggerId, setDrawerTriggerId] = useState<string | null>(null);
  // Selected scene pin in Edit Mode for quick label / pinType / delete bar
  const [editingScenePinId, setEditingScenePinId] = useState<string | null>(null);

  const [cheatSheetOpen, setCheatSheetOpen] = useState<boolean>(false);
  const [switchPackOpen, setSwitchPackOpen] = useState<boolean>(false);
  const [shopOpen, setShopOpen] = useState<boolean>(false);
  const [shopEditorOpen, setShopEditorOpen] = useState<boolean>(false);
  const [shopOpenToPlayers, setShopOpenToPlayers] = useState<boolean>(campaignShopOpen);
  const [isTogglingShop, startToggleShop] = useTransition();
  const [drawerRollMode, setDrawerRollMode] = useState<RollMode>("normal");

  // NPC Item Gift state inside Interaction Drawer
  const [giftItemName, setGiftItemName] = useState<string>("Obor Minyak");
  const [giftItemQty, setGiftItemQty] = useState<number>(1);
  const [giftItemCategory, setGiftItemCategory] = useState<ItemCategory>("gear");
  const [giftItemRarity, setGiftItemRarity] = useState<ItemRarity>("common");
  const [giftItemWeight, setGiftItemWeight] = useState<number>(1);
  const [giftItemDesc, setGiftItemDesc] = useState<string>("");
  const [isGrantingItem, startGrantItem] = useTransition();

  const playerMembers = members.filter((m) => m.role !== "dm");
  const textareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});
  const sceneImageContainerRef = useRef<HTMLDivElement | null>(null);
  const scenePinDragRef = useRef<{
    triggerId: string;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextSceneClickRef = useRef(false);
  const [draggingScenePinId, setDraggingScenePinId] = useState<string | null>(null);
  const chapterNavRef = useRef<HTMLElement | null>(null);
  const [chapterScroll, setChapterScroll] = useState<{
    canLeft: boolean;
    canRight: boolean;
  }>({ canLeft: false, canRight: false });
  const [targetSelect, setTargetSelect] = useState<string>("all");

  const syncChapterScroll = useCallback(() => {
    const el = chapterNavRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setChapterScroll((prev) =>
      prev.canLeft === canLeft && prev.canRight === canRight
        ? prev
        : { canLeft, canRight },
    );
  }, []);

  useEffect(() => {
    syncChapterScroll();
    const el = chapterNavRef.current;
    if (!el) return;
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => syncChapterScroll());
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", syncChapterScroll);
    return () => window.removeEventListener("resize", syncChapterScroll);
  }, [syncChapterScroll, story.scenes.length, editMode]);

  function scrollChaptersBy(delta: number) {
    chapterNavRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }
  const [hideDc, setHideDc] = useState<boolean>(true);
  const [sendingActionId, setSendingActionId] = useState<string | null>(null);

  const [isLoadingPack, startLoadPack] = useTransition();
  const [isSavingStory, startSaveStory] = useTransition();
  const [isSendingCheck, startSendCheck] = useTransition();
  const [isProjecting, startProjectHandout] = useTransition();
  const [isResting, startPartyRest] = useTransition();
  const [restingKind, setRestingKind] = useState<"short" | "long" | null>(null);
  const [projectingKey, setProjectingKey] = useState<string | null>(null);

  const safeSceneIndex = Math.min(sceneIndex, Math.max(0, story.scenes.length - 1));
  const currentScene = story.scenes[safeSceneIndex] ?? story.scenes[0]!;
  const sceneVisuals = story.visuals[currentScene.id] ?? {
    illustration: {
      imageUrl: "/scenes/makam-kedai.jpg",
      title: currentScene.locationName,
      subtitle: currentScene.title,
      pins: [],
    },
    inlinePortraits: [],
    inlineItems: [],
  };

  // Resolve active Drawer Trigger across current scene OR all scenes (when opened from Map Pin)
  const drawerTriggerMatch = (() => {
    if (!drawerTriggerId) return null;
    const inCurrent = currentScene.triggers.find((t) => t.id === drawerTriggerId);
    if (inCurrent) return { sceneId: currentScene.id, trigger: inCurrent };
    for (const sc of story.scenes) {
      const found = sc.triggers.find((t) => t.id === drawerTriggerId);
      if (found) return { sceneId: sc.id, trigger: found };
    }
    return null;
  })();
  const drawerTrigger = drawerTriggerMatch?.trigger ?? null;

  const shopBuyerCharacters: ShopBuyerCharacter[] = members
    .filter((m) => Boolean(m.character))
    .map((m) => ({
      id: m.character!.id,
      name: m.character!.name,
      ownerName: m.displayName,
      className: m.character!.class_name ?? "Adventurer",
      level: m.character!.level,
      pp: m.character!.pp ?? 0,
      gp: m.character!.gp ?? 0,
      ep: m.character!.ep ?? 0,
      sp: m.character!.sp ?? 0,
      cp: m.character!.cp ?? 0,
    }));

  const restTargetCharacters: RestTargetCharacter[] = members
    .filter((m) => Boolean(m.character))
    .map((m) => ({
      id: m.character!.id,
      name: m.character!.name,
      ownerName: m.displayName,
      className: m.character!.class_name ?? "Adventurer",
      hpCurrent: m.character!.hit_points_current ?? 0,
      hpMax: m.character!.hit_points_max ?? 0,
    }));

  const handoutTargetPlayers: HandoutTargetPlayer[] = playerMembers.map((m) => ({
    userId: m.userId,
    displayName: m.displayName,
    characterName: m.character?.name ?? null,
  }));

  const partyClassTokens = new Set(
    members
      .flatMap((m) =>
        m.character
          ? [
              (m.character.class_name ?? "").toLowerCase(),
              (m.character.class_slug ?? "").toLowerCase(),
            ]
          : [],
      )
      .filter(Boolean),
  );

  function partyHasAnyClass(tags?: string[]): boolean {
    if (!tags || tags.length === 0) return true;
    return tags.some((tag) => partyClassTokens.has(tag.toLowerCase()));
  }

  const completedObjectives = completedObjectivesByPack[progressKey] ?? [];
  const readSceneIds = readScenesByPack[progressKey] ?? [];
  const isCurrentSceneRead = readSceneIds.includes(currentScene.id);
  const chapterCompletedCount = currentScene.objectives.filter((obj) =>
    completedObjectives.includes(obj.id),
  ).length;

  // Story mutation helper with 100% client-side Undo/Redo history stack (max 30 steps, 0% server load)
  function mutateStory(
    updater: (prev: CustomCampaignStory) => CustomCampaignStory,
    options?: { discrete?: boolean },
  ) {
    const now = storyTimestampMs();
    const shouldCoalesce =
      !options?.discrete && now - lastMutationAtRef.current < 650;
    lastMutationAtRef.current = now;
    setStoryHistory((hist) =>
      pushStorySnapshot(hist, updater(hist.present), {
        coalesce: shouldCoalesce,
      }),
    );
    setIsDirty(true);
  }

  const handleUndo = useCallback(() => {
    setStoryHistory((hist) => {
      if (hist.past.length === 0) return hist;
      return undoStoryHistory(hist);
    });
    lastMutationAtRef.current = 0;
    setIsDirty(true);
  }, []);

  const handleRedo = useCallback(() => {
    setStoryHistory((hist) => {
      if (hist.future.length === 0) return hist;
      return redoStoryHistory(hist);
    });
    lastMutationAtRef.current = 0;
    setIsDirty(true);
  }, []);

  // Keyboard shortcuts Ctrl+Z / Ctrl+Y (Cmd+Z / Cmd+Shift+Z on macOS) in Edit Mode
  useEffect(() => {
    if (!editMode) return;
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editMode, handleUndo, handleRedo]);

  function updateCurrentScene(updater: (sc: StoryScene) => StoryScene) {
    mutateStory((prev) => ({
      ...prev,
      scenes: prev.scenes.map((sc) =>
        sc.id === currentScene.id ? updater(sc) : sc,
      ),
    }));
  }

  function updateCurrentVisuals(
    updater: (v: typeof sceneVisuals) => typeof sceneVisuals,
  ) {
    mutateStory((prev) => ({
      ...prev,
      visuals: {
        ...prev.visuals,
        [currentScene.id]: updater(
          prev.visuals[currentScene.id] ?? sceneVisuals,
        ),
      },
    }));
  }

  function handleSaveStoryToDb(
    overrideStory?: CustomCampaignStory,
    opts?: { broadcastSessionChange?: boolean; successMessage?: string },
  ) {
    const payload = syncCurrentFieldsToActiveSession(overrideStory ?? story);
    startSaveStory(async () => {
      try {
        const res = await saveCampaignStoryAction({
          campaignId,
          storyData: payload,
          syncWorldMap: true,
          broadcastSessionChange: opts?.broadcastSessionChange,
        });
        if (!res.ok) {
          toast.error(res.error ?? "Gagal menyimpan perubahan cerita.");
          return;
        }
        setIsDirty(false);
        toast.success(
          opts?.successMessage ??
            "Semua perubahan cerita, map & pin tersimpan ke database!",
        );
      } catch (err) {
        toast.error(
          err instanceof Error
            ? `Gagal menyimpan cerita: ${err.message}`
            : "Gagal menyimpan cerita ke server. Silakan coba lagi.",
        );
      }
    });
  }

  function handleSwitchSession(targetNumber: number) {
    if (targetNumber === activeSessionNumber) return;
    const nextStory = switchStoryToSession(story, targetNumber);
    setStory(nextStory);
    setSceneIndex(0);
    setDrawerTriggerId(null);
    setEditingScenePinId(null);
    setIsDirty(false);
    handleSaveStoryToDb(nextStory, {
      broadcastSessionChange: true,
      successMessage: `Beralih ke Sesi ${targetNumber} — Pelacak Pertarungan ikut tersinkron!`,
    });
  }

  function handleToggleActiveSessionArchive() {
    const curStatus = activeSession?.status ?? "active";
    const nextStatus = curStatus === "completed" ? "active" : "completed";
    const nextStory = toggleStorySessionStatus(
      story,
      activeSessionNumber,
      nextStatus,
    );
    setStory(nextStory);
    setIsDirty(false);
    handleSaveStoryToDb(nextStory, {
      broadcastSessionChange: true,
      successMessage:
        nextStatus === "completed"
          ? `Sesi ${activeSessionNumber} ditandai ✓ Selesai (Arsip). Tetap bisa dibaca ulang kapan saja.`
          : `Sesi ${activeSessionNumber} diaktifkan kembali!`,
    });
  }

  function handleCreateBlankSession(e: React.FormEvent) {
    e.preventDefault();
    const title = newSessionTitle.trim() || `Sesi ${nextSessionNumber}`;
    const nextStory = appendBlankSessionToStory(story, {
      title,
      subtitle: newSessionSubtitle.trim() || undefined,
      setting: campaignSetting || undefined,
    });
    setStory(nextStory);
    setSceneIndex(0);
    setDrawerTriggerId(null);
    setEditingScenePinId(null);
    setAddSessionOpen(false);
    setNewSessionTitle("");
    setNewSessionSubtitle("");
    setEditMode(true);
    setIsDirty(false);
    handleSaveStoryToDb(nextStory, {
      broadcastSessionChange: true,
      successMessage: `✨ Sesi ${nextSessionNumber} ("${title}") siap diisi! Progres party tetap utuh.`,
    });
  }

  function handleImportPackAsSession(pack: AdventurePack) {
    const packStory = buildStoryFromAdventurePack(pack);
    const nextStory = appendImportedSessionToStory(story, {
      sourceStory: packStory,
      titleOverride: importTitleOverride.trim() || undefined,
    });
    setStory(nextStory);
    setSceneIndex(0);
    setDrawerTriggerId(null);
    setEditingScenePinId(null);
    setAddSessionOpen(false);
    setImportTitleOverride("");
    setImportJsonText("");
    setIsDirty(false);
    handleSaveStoryToDb(nextStory, {
      broadcastSessionChange: true,
      successMessage: `📦 "${pack.title}" dimuat sebagai Sesi ${nextSessionNumber} tanpa menimpa Sesi 1!`,
    });
  }

  function handleImportJsonAsSession() {
    const parsed = parseSessionImportJson(importJsonText);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    const nextStory = appendImportedSessionToStory(story, {
      sourceStory: parsed.story,
      titleOverride: importTitleOverride.trim() || undefined,
    });
    setStory(nextStory);
    setSceneIndex(0);
    setDrawerTriggerId(null);
    setEditingScenePinId(null);
    setAddSessionOpen(false);
    setImportTitleOverride("");
    setImportJsonText("");
    setIsDirty(false);
    handleSaveStoryToDb(nextStory, {
      broadcastSessionChange: true,
      successMessage: `📦 "${importTitleOverride.trim() || parsed.detectedTitle}" (${parsed.sceneCount} babak) diimpor sebagai Sesi ${nextSessionNumber}!`,
    });
  }

  function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setImportJsonText(content);
      const check = parseSessionImportJson(content);
      if (check.ok) {
        toast.success(
          `File JSON terbaca: "${check.detectedTitle}" (${check.sceneCount} babak). Klik Import untuk menambahkan!`,
        );
      } else {
        toast.error(check.error);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleToggleEditMode() {
    if (editMode && isDirty) {
      handleSaveStoryToDb();
    }
    setEditMode((prev) => !prev);
    setEditingScenePinId(null);
  }

  async function handleStartBlankCustomStory() {
    if (hasSavedStory) {
      const ok = await codexConfirm({
        title: "Buat Naskah Cerita Kosong?",
        message: "Data cerita sebelumnya akan diganti ketika naskah baru ini disimpan.",
        confirmLabel: "Buat Baru",
        variant: "warning",
      });
      if (!ok) return;
    }
    const blank = createBlankCustomStory(campaignName, campaignSetting);
    setStory(blank);
    setSceneIndex(0);
    setDrawerTriggerId(null);
    setSwitchPackOpen(false);
    setEditMode(true);
    setIsDirty(true);
    handleSaveStoryToDb(blank);
  }

  // Chapter CRUD handlers
  function handleAddChapter() {
    const nextNum = story.scenes.length + 1;
    const newSceneId = `custom-act-${nextNum}-${storyUidSlug()}`;
    const newTriggerId = `pemicu_${nextNum}_${storyUidSlug(3)}`;

    const newScene: StoryScene = {
      id: newSceneId,
      chapterKey: "act1",
      actNumber: nextNum,
      actTitle: { id: `Babak ${nextNum} · Baru`, en: `Act ${nextNum} · New` },
      title: { id: `Babak ${nextNum}: Adegan Baru`, en: `Act ${nextNum}: New Scene` },
      locationName: { id: "Lokasi Baru", en: "New Location" },
      ambientMood: "crypt_cavern",
      objectives: [
        {
          id: `${newSceneId}-obj-1`,
          label: { id: "Selesaikan tujuan utama babak ini", en: "Complete this chapter's main objective" },
        },
      ],
      blocks: [
        {
          kind: "read_aloud",
          text: {
            id: `Tulis narasi baca-keras babak baru di sini. Klik [[${newTriggerId}|Objek atau NPC Baru]] untuk mengedit dialog dan cek skill-nya.`,
            en: `Write your read-aloud narration here. Click [[${newTriggerId}|New NPC or Object]] to edit its checks and options.`,
          },
        },
        {
          kind: "dm_note",
          text: {
            id: "Catatan khusus DM untuk babak ini.",
            en: "DM-only notes for this chapter.",
          },
        },
      ],
      dmTips: [],
      triggers: [
        {
          id: newTriggerId,
          phrase: { id: "Objek atau NPC Baru", en: "New NPC or Object" },
          category: "npc",
          contextHint: { id: "Edit di Drawer kanan.", en: "Edit in right drawer." },
          actions: [
            {
              id: `act-${storyUidSlug()}`,
              label: { id: "Periksa / Ajak Bicara", en: "Inspect / Talk" },
              rollMode: "check",
              checkType: "skill",
              skillKey: "investigation",
              skillLabel: { id: "Investigation", en: "Investigation" },
              dc: 12,
              onSuccess: { id: "Party menemukan petunjuk penting.", en: "Party uncovers an important clue." },
              onFailure: { id: "Belum ada informasi tambahan yang terungkap.", en: "No additional clues revealed yet." },
            },
          ],
        },
      ],
    };

    mutateStory((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      visuals: {
        ...prev.visuals,
        [newSceneId]: {
          illustration: {
            imageUrl: "/scenes/makam-kedai.jpg",
            title: newScene.locationName,
            subtitle: newScene.title,
            pins: [
              {
                triggerId: newTriggerId,
                label: { id: "Objek / NPC Baru", en: "New NPC / Object" },
                pinType: "location",
                x: 50,
                y: 55,
              },
            ],
          },
          inlinePortraits: [],
          inlineItems: [],
        },
      },
    }));
    setSceneIndex(story.scenes.length);
    toast.success(`Babak ${nextNum} ditambahkan!`);
  }

  function handleDuplicateChapter() {
    const clone: StoryScene = JSON.parse(JSON.stringify(currentScene));
    const suffix = storyUidSlug(4);
    const newId = `${currentScene.id}-copy-${suffix}`;
    clone.id = newId;
    clone.actNumber = story.scenes.length + 1;
    clone.actTitle = {
      id: `${currentScene.actTitle.id} (Salinan)`,
      en: `${currentScene.actTitle.en} (Copy)`,
    };
    const clonedVis = JSON.parse(JSON.stringify(sceneVisuals));

    mutateStory((prev) => {
      const nextScenes = [...prev.scenes];
      nextScenes.splice(safeSceneIndex + 1, 0, clone);
      return {
        ...prev,
        scenes: nextScenes,
        visuals: { ...prev.visuals, [newId]: clonedVis },
      };
    });
    setSceneIndex(safeSceneIndex + 1);
    toast.success("Babak berhasil diduplikasi!");
  }

  function handleMoveChapter(direction: -1 | 1) {
    const targetIdx = safeSceneIndex + direction;
    if (targetIdx < 0 || targetIdx >= story.scenes.length) return;
    mutateStory((prev) => {
      const next = [...prev.scenes];
      const [moved] = next.splice(safeSceneIndex, 1);
      if (moved) next.splice(targetIdx, 0, moved);
      return { ...prev, scenes: next };
    });
    setSceneIndex(targetIdx);
  }

  async function handleDeleteChapter() {
    if (story.scenes.length <= 1) {
      toast.error("Minimal harus ada 1 babak dalam cerita.");
      return;
    }
    const ok = await codexConfirm({
      title: `Hapus Babak "${currentScene.actTitle.id}"?`,
      message: "Babak beserta visual adegannya akan dihapus dari naskah cerita.",
      confirmLabel: "Hapus Babak",
      variant: "danger",
    });
    if (!ok) return;
    mutateStory((prev) => {
      const nextScenes = prev.scenes.filter((s) => s.id !== currentScene.id);
      const nextVisuals = { ...prev.visuals };
      delete nextVisuals[currentScene.id];
      return { ...prev, scenes: nextScenes, visuals: nextVisuals };
    });
    setSceneIndex(Math.max(0, safeSceneIndex - 1));
    setDrawerTriggerId(null);
  }

  // Drag-and-Drop Pin movement on 16:9 Scene Illustration in Edit Mode
  function handleScenePinPointerDown(
    e: React.PointerEvent<HTMLButtonElement>,
    triggerId: string,
  ) {
    if (!editMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    scenePinDragRef.current = {
      triggerId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  }

  function handleScenePinPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = scenePinDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !sceneImageContainerRef.current) {
      return;
    }
    e.stopPropagation();

    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist >= 5 && !drag.moved) {
      drag.moved = true;
      setDraggingScenePinId(drag.triggerId);
    }
    if (!drag.moved) return;

    const rect = sceneImageContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const clampedX = Math.max(2, Math.min(98, Math.round(rawX * 10) / 10));
    const clampedY = Math.max(2, Math.min(98, Math.round(rawY * 10) / 10));

    updateCurrentVisuals((vis) => ({
      ...vis,
      illustration: {
        ...vis.illustration,
        pins: vis.illustration.pins.map((p) =>
          p.triggerId === drag.triggerId ? { ...p, x: clampedX, y: clampedY } : p,
        ),
      },
    }));
  }

  function handleScenePinPointerUp(
    e: React.PointerEvent<HTMLButtonElement>,
    triggerId: string,
    matchedTrigger: InteractiveTrigger | undefined,
  ) {
    const drag = scenePinDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    scenePinDragRef.current = null;
    setDraggingScenePinId(null);

    suppressNextSceneClickRef.current = true;
    setTimeout(() => {
      suppressNextSceneClickRef.current = false;
    }, 0);

    setEditingScenePinId(triggerId);

    // Distance < 5px -> click (open Drawer Editor); >= 5px -> drag only
    if (!drag.moved && matchedTrigger) {
      setDrawerTriggerId(matchedTrigger.id);
    }
  }

  // Click-to-Place Pin directly on 16:9 Scene Illustration in Edit Mode
  function handleSceneImageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!editMode || suppressNextSceneClickRef.current) return;
    if ((e.target as HTMLElement).closest("button")) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10));
    const y = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10));

    const newTrigId = `pin_${storyUidSlug(5)}`;
    const newTrigger: InteractiveTrigger = {
      id: newTrigId,
      phrase: { id: "Pin Interaktif Baru", en: "New Interactive Pin" },
      category: "clue",
      contextHint: {
        id: "Edit detail pin, dialog, skill check, dan opsi class di sini.",
        en: "Edit pin details, dialogue, checks, and class options here.",
      },
      actions: [
        {
          id: `act-${storyUidSlug()}`,
          label: { id: "Periksa Titik Ini", en: "Inspect This Spot" },
          rollMode: "check",
          checkType: "skill",
          skillKey: "investigation",
          skillLabel: { id: "Investigation", en: "Investigation" },
          dc: 12,
          onSuccess: { id: "Kalian menemukan petunjuk tersembunyi.", en: "You uncover a hidden clue." },
          onFailure: { id: "Belum terlihat sesuatu yang mencurigakan.", en: "Nothing suspicious stands out yet." },
        },
      ],
    };

    updateCurrentScene((sc) => ({
      ...sc,
      triggers: [...sc.triggers, newTrigger],
    }));
    updateCurrentVisuals((vis) => ({
      ...vis,
      illustration: {
        ...vis.illustration,
        pins: [
          ...vis.illustration.pins,
          {
            triggerId: newTrigId,
            label: { id: "Pin Baru", en: "New Pin" },
            pinType: "location",
            x,
            y,
          },
        ],
      },
    }));
    setEditingScenePinId(newTrigId);
    setDrawerTriggerId(newTrigId);
    toast.success(`Pin baru dipasang di (${Math.round(x)}%, ${Math.round(y)}%)!`);
  }

  // Helper: wrap highlighted textarea text or insert [[triggerId|fallbackLabel]] at cursor
  function injectTriggerTokenIntoBlock(
    blockIdx: number,
    triggerId: string,
    fallbackLabel: string,
  ): { nextText: string; usedPhrase: string; wrappedSelection: boolean } {
    const blk = currentScene.blocks[blockIdx];
    const currentText = blk ? pickLocalized(blk.text, readerLocale) : "";
    const ta = textareaRefs.current[blockIdx];

    if (ta && typeof ta.selectionStart === "number" && typeof ta.selectionEnd === "number") {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      if (end > start) {
        const rawSel = currentText.slice(start, end);
        const trimmed = rawSel.trim();
        if (trimmed.length > 0) {
          const leadSpaces = rawSel.slice(0, rawSel.indexOf(trimmed));
          const trailSpaces = rawSel.slice(rawSel.indexOf(trimmed) + trimmed.length);
          const token = `[[${triggerId}|${trimmed}]]`;
          const nextText =
            currentText.slice(0, start) +
            leadSpaces +
            token +
            trailSpaces +
            currentText.slice(end);
          return { nextText, usedPhrase: trimmed, wrappedSelection: true };
        }
      }
      // No text selected — insert at cursor position if within string
      if (start > 0 && start < currentText.length) {
        const before = currentText.slice(0, start);
        const after = currentText.slice(start);
        const padLeft = before.endsWith(" ") ? "" : " ";
        const padRight = after.startsWith(" ") ? "" : " ";
        const nextText = `${before}${padLeft}[[${triggerId}|${fallbackLabel}]]${padRight}${after}`;
        return { nextText, usedPhrase: fallbackLabel, wrappedSelection: false };
      }
    }

    const spacer = currentText.trim().length > 0 ? " " : "";
    return {
      nextText: `${currentText}${spacer}[[${triggerId}|${fallbackLabel}]]`,
      usedPhrase: fallbackLabel,
      wrappedSelection: false,
    };
  }

  // Writing Toolkit: "+ Pemicu Interaksi" (wraps highlighted phrase or inserts at cursor)
  function handleInsertUnderlineTrigger(blockIdx: number) {
    const newTrigId = `pemicu_${storyUidSlug(5)}`;
    const fallback = readerLocale === "en" ? "Interactive Phrase" : "Frasa Interaktif";
    const { nextText, usedPhrase, wrappedSelection } = injectTriggerTokenIntoBlock(
      blockIdx,
      newTrigId,
      fallback,
    );

    const newTrigger: InteractiveTrigger = {
      id: newTrigId,
      phrase: { id: usedPhrase, en: usedPhrase },
      category: "clue",
      contextHint: {
        id: "Isi petunjuk interaksi, dialog, atau opsi cek skill di Drawer.",
        en: "Fill interaction hints, dialogue, or skill checks in Drawer.",
      },
      actions: [
        {
          id: `act-${storyUidSlug()}`,
          label: { id: "Periksa / Interaksi Utama", en: "Primary Interaction" },
          rollMode: "check",
          checkType: "skill",
          skillKey: "investigation",
          skillLabel: { id: "Investigation", en: "Investigation" },
          dc: 12,
          onSuccess: {
            id: "Interaksi berhasil membawa petunjuk atau perkembangan cerita.",
            en: "Interaction uncovers a clue or moves the story forward.",
          },
          onFailure: {
            id: "Percobaan gagal; DM improvisasi komplikasi ringan.",
            en: "Attempt fails; DM improvises a minor complication.",
          },
        },
      ],
    };

    updateCurrentScene((sc) => ({
      ...sc,
      triggers: [...sc.triggers, newTrigger],
      blocks: sc.blocks.map((blk, i) =>
        i === blockIdx
          ? { ...blk, text: { id: nextText, en: nextText } }
          : blk,
      ),
    }));
    setDrawerTriggerId(newTrigId);
    toast.success(
      wrappedSelection
        ? `Frasa "${usedPhrase}" diubah menjadi pemicu interaktif — edit detailnya di Drawer kanan!`
        : "Pemicu interaktif disisipkan — edit detailnya di Drawer kanan!",
    );
  }

  // Writing Toolkit: "+ Tambah NPC Interaktif" (inserts inline Portrait Card + underlined text + opens Drawer)
  function handleInsertInteractiveNpc(blockIdx: number) {
    const npcId = `npc_${storyUidSlug(5)}`;
    const fallback = readerLocale === "en" ? "New NPC" : "NPC Baru";
    const { nextText, usedPhrase } = injectTriggerTokenIntoBlock(
      blockIdx,
      npcId,
      fallback,
    );
    const defaultAvatar = "/portraits/npcs/mira.jpg";

    const newTrigger: InteractiveTrigger = {
      id: npcId,
      phrase: { id: usedPhrase, en: usedPhrase },
      category: "npc",
      npcQuote: {
        id: "“Ada urusan apa kalian kemari? Bicaralah sebelum malam semakin larut.”",
        en: "“What business brings you here? Speak before the night grows darker.”",
      },
      contextHint: {
        id: "Ubah nama NPC, ganti potret avatar, tulis dialog khas, dan tambahkan opsi Persuasion / Intimidation / Class di sini.",
        en: "Edit NPC name, portrait avatar, signature quote, and Persuasion / Intimidation / Class options here.",
      },
      actions: [
        {
          id: `act-auto-${storyUidSlug()}`,
          label: { id: "Sapa & Tanya Kabar Setempat", en: "Greet & Ask About Local News" },
          rollMode: "auto",
          checkType: "skill",
          skillKey: "persuasion",
          skillLabel: { id: "Tanpa Roll", en: "No Roll" },
          dc: 0,
          onSuccess: {
            id: "NPC berbagi informasi dasar mengenai situasi lokasi saat ini.",
            en: "The NPC shares basic information about the current situation.",
          },
          onFailure: { id: "", en: "" },
        },
        {
          id: `act-chk-${storyUidSlug()}`,
          label: { id: "Bujuk untuk Membuka Rahasia", en: "Persuade to Reveal a Secret" },
          rollMode: "check",
          checkType: "skill",
          skillKey: "persuasion",
          skillLabel: { id: "Persuasion", en: "Persuasion" },
          dc: 13,
          onSuccess: {
            id: "NPC mempercayai party dan membocorkan petunjuk penting.",
            en: "The NPC trusts the party and reveals a vital clue.",
          },
          onFailure: {
            id: "NPC mengelak dengan gugup dan memilih mengganti topik pembicaraan.",
            en: "The NPC grows guarded and quickly changes the subject.",
          },
        },
      ],
    };

    mutateStory((prev) => {
      const existingVis = prev.visuals[currentScene.id] ?? {
        illustration: {
          imageUrl: "/scenes/makam-kedai.jpg",
          title: currentScene.locationName,
          subtitle: currentScene.title,
          pins: [],
        },
        inlinePortraits: [],
        inlineItems: [],
      };
      return {
        ...prev,
        triggerPortraits: {
          ...prev.triggerPortraits,
          [npcId]: defaultAvatar,
        },
        scenes: prev.scenes.map((sc) =>
          sc.id === currentScene.id
            ? {
                ...sc,
                triggers: [...sc.triggers, newTrigger],
                blocks: sc.blocks.map((blk, i) =>
                  i === blockIdx
                    ? { ...blk, text: { id: nextText, en: nextText } }
                    : blk,
                ),
              }
            : sc,
        ),
        visuals: {
          ...prev.visuals,
          [currentScene.id]: {
            ...existingVis,
            inlinePortraits: [
              ...existingVis.inlinePortraits,
              {
                triggerId: npcId,
                afterBlockIndex: blockIdx,
                name: { id: usedPhrase, en: usedPhrase },
                role: { id: "Tokoh / NPC", en: "Character / NPC" },
                imageUrl: defaultAvatar,
                kind: "npc",
              },
            ],
          },
        },
      };
    });
    setDrawerTriggerId(npcId);
    toast.success(`NPC "${usedPhrase}" ditambahkan! Edit avatar, dialog & skill check di Drawer kanan.`);
  }

  // Writing Toolkit: "+ Sisipkan Item" (opens full Item Picker / Custom Editor modal)
  function handleInsertInlineItem(blockIdx: number) {
    setItemEditorDraft({
      afterBlockIndex: blockIdx,
      name: "",
      imageUrl: "/items/lentera-penyingkap.jpg",
      category: "gear",
      rarity: "common",
      weight: 1,
      visibleDescription: "",
      dmNote: "",
    });
  }

  function handleSaveStoryItemDraft(draft: StoryItemEditorDraft) {
    mutateStory(
      (prev) => {
        const vis = prev.visuals[currentScene.id] ?? sceneVisuals;
        const existingItems = vis.inlineItems ?? [];
        const nextSpec = {
          id: draft.id ?? `item-${storyUidSlug()}`,
          afterBlockIndex: draft.afterBlockIndex,
          name: { id: draft.name, en: draft.name },
          visibleDescription: {
            id: draft.visibleDescription,
            en: draft.visibleDescription,
          },
          dmNote: { id: draft.dmNote, en: draft.dmNote },
          imageUrl: draft.imageUrl,
          rarity: draft.rarity,
          category: draft.category,
          weight: draft.weight,
        };
        const updatedItems = draft.id
          ? existingItems.map((it) =>
              it.id === draft.id ? { ...it, ...nextSpec } : it,
            )
          : [...existingItems, nextSpec];

        return {
          ...prev,
          visuals: {
            ...prev.visuals,
            [currentScene.id]: {
              ...vis,
              inlineItems: updatedItems,
            },
          },
        };
      },
      { discrete: true },
    );
    toast.success(
      draft.id
        ? `Item "${draft.name}" diperbarui!`
        : `Item "${draft.name}" disisipkan ke cerita!`,
    );
  }

  // Writing Toolkit: "+ Kartu Companion / Satwa"
  function handleInsertCompanionCard(blockIdx: number, presetId = "wolf") {
    const preset =
      COMPANION_PRESETS.find((p) => p.id === presetId) ?? COMPANION_PRESETS[0]!;
    const nextComp: InlineCompanionCardSpec = {
      id: `comp-${preset.id}-${storyUidSlug(4)}`,
      afterBlockIndex: blockIdx,
      presetId: preset.id,
      name: { id: preset.name, en: preset.name },
      species: preset.species,
      statsSummary: preset.statsSummary,
      description: { id: preset.description, en: preset.description },
      imageUrl: preset.imageUrl,
    };
    mutateStory(
      (prev) => {
        const vis = prev.visuals[currentScene.id] ?? sceneVisuals;
        return {
          ...prev,
          visuals: {
            ...prev.visuals,
            [currentScene.id]: {
              ...vis,
              inlineCompanions: [...(vis.inlineCompanions ?? []), nextComp],
            },
          },
        };
      },
      { discrete: true },
    );
    toast.success(
      `Kartu Companion "${preset.name}" disisipkan! Edit detail atau berikan langsung ke pemain.`,
    );
  }

  // Writing Toolkit: "+ Paragraf" right after a specific text block (shifts inline cards below by +1)
  function handleInsertParagraphAfter(
    blockIdx: number,
    kind: StoryBlock["kind"],
  ) {
    const newBlock: StoryBlock = {
      kind,
      text: {
        id:
          kind === "read_aloud"
            ? "Tulis narasi baru yang akan dibacakan ke pemain di sini…"
            : "Tulis catatan rahasia DM, taktik NPC, atau petunjuk di sini…",
        en:
          kind === "read_aloud"
            ? "Write new read-aloud narration here…"
            : "Write DM-only note here…",
      },
    };
    mutateStory(
      (prev) => {
        const vis = prev.visuals[currentScene.id];
        return {
          ...prev,
          scenes: prev.scenes.map((sc) => {
            if (sc.id !== currentScene.id) return sc;
            const nextBlocks = [...sc.blocks];
            nextBlocks.splice(blockIdx + 1, 0, newBlock);
            return { ...sc, blocks: nextBlocks };
          }),
          visuals: vis
            ? {
                ...prev.visuals,
                [currentScene.id]: {
                  ...vis,
                  inlinePortraits: (vis.inlinePortraits ?? []).map((p) =>
                    p.afterBlockIndex > blockIdx
                      ? { ...p, afterBlockIndex: p.afterBlockIndex + 1 }
                      : p,
                  ),
                  inlineItems: (vis.inlineItems ?? []).map((it) =>
                    it.afterBlockIndex > blockIdx
                      ? { ...it, afterBlockIndex: it.afterBlockIndex + 1 }
                      : it,
                  ),
                  inlineCompanions: (vis.inlineCompanions ?? []).map((comp) =>
                    comp.afterBlockIndex > blockIdx
                      ? { ...comp, afterBlockIndex: comp.afterBlockIndex + 1 }
                      : comp,
                  ),
                },
              }
            : prev.visuals,
        };
      },
      { discrete: true },
    );
    toast.success("Paragraf baru disisipkan tepat di bawah blok ini!");
  }

  function handleExportStoryJson() {
    startSaveStory(async () => {
      try {
        // Save current edits first so export reflects latest state
        if (isDirty) {
          const saveRes = await saveCampaignStoryAction({
            campaignId,
            storyData: story,
            syncWorldMap: true,
          });
          if (!saveRes.ok) {
            toast.error(saveRes.error ?? "Gagal menyimpan sebelum ekspor.");
            return;
          }
          setIsDirty(false);
        }
        const res = await exportCampaignJsonAction(campaignId);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal mengekspor JSON.");
          return;
        }
        const blob = new Blob([JSON.stringify(res.data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `codex-story-${campaignName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "backup"}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success("Backup JSON cerita berhasil diunduh!");
      } catch (err) {
        toast.error(
          err instanceof Error
            ? `Gagal mengekspor JSON: ${err.message}`
            : "Terjadi kesalahan saat mengekspor backup JSON.",
        );
      }
    });
  }

  function handleDuplicateCampaignFromReader() {
    startSaveStory(async () => {
      try {
        if (isDirty) {
          const saveRes = await saveCampaignStoryAction({
            campaignId,
            storyData: story,
            syncWorldMap: true,
          });
          if (!saveRes.ok) {
            toast.error(saveRes.error ?? "Gagal menyimpan sebelum duplikasi.");
            return;
          }
          setIsDirty(false);
        }
        const res = await duplicateCampaignAction(campaignId);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal menduplikasi campaign.");
          return;
        }
        toast.success(`Campaign "${res.data.name}" berhasil diduplikasi!`);
        router.push(`/campaigns/${res.data.campaignId}?tab=story`);
      } catch (err) {
        toast.error(
          err instanceof Error
            ? `Gagal menduplikasi campaign: ${err.message}`
            : "Terjadi kesalahan saat menduplikasi campaign.",
        );
      }
    });
  }

  function persistProgress(patch: {
    packId: string;
    lastSceneId?: string;
    completedObjectives?: string[];
    readScenes?: string[];
  }) {
    void saveStoryProgressAction({
      campaignId,
      packId: patch.packId,
      lastSceneId: patch.lastSceneId,
      completedObjectives: patch.completedObjectives,
      readScenes: patch.readScenes,
    }).then((res) => {
      if (res.ok && patch.lastSceneId) {
        setBookmarkSaved(true);
      }
    });
  }

  function handleSelectScene(idx: number) {
    const nextScene = story.scenes[idx];
    if (!nextScene) return;
    setSceneIndex(idx);
    setDrawerTriggerId(null);
    setEditingScenePinId(null);
    persistProgress({ packId: progressKey, lastSceneId: nextScene.id });
  }

  function handleToggleObjective(objectiveId: string) {
    const current = completedObjectivesByPack[progressKey] ?? [];
    const next = current.includes(objectiveId)
      ? current.filter((id) => id !== objectiveId)
      : [...current, objectiveId];
    setCompletedObjectivesByPack((prev) => ({
      ...prev,
      [progressKey]: next,
    }));
    persistProgress({
      packId: progressKey,
      lastSceneId: currentScene.id,
      completedObjectives: next,
    });
  }

  function handleToggleReadScene() {
    const current = readScenesByPack[progressKey] ?? [];
    const next = current.includes(currentScene.id)
      ? current.filter((id) => id !== currentScene.id)
      : [...current, currentScene.id];
    setReadScenesByPack((prev) => ({
      ...prev,
      [progressKey]: next,
    }));
    persistProgress({
      packId: progressKey,
      lastSceneId: currentScene.id,
      readScenes: next,
    });
  }

  function handlePartyRest(
    restType: "short" | "long",
    characterIds: string[] | null = null,
  ) {
    const label = restType === "long" ? "Long Rest" : "Short Rest";
    if (restTargetCharacters.length === 0) {
      toast.error(
        readerLocale === "en"
          ? "No linked party characters to rest yet."
          : "Belum ada karakter party yang tertaut ke campaign ini.",
      );
      return;
    }
    setRestingKind(restType);
    startPartyRest(async () => {
      try {
        const res = await applyPartyRestAction({
          campaignId,
          restType,
          characterIds,
        });
        if (!res.ok || !res.data) {
          toast.error(res.error ?? `Gagal menjalankan ${label} party.`);
          return;
        }
        const totalHealed = res.data.characters.reduce(
          (sum, c) => sum + (c.healed ?? 0),
          0,
        );
        const scopeLabel =
          characterIds && characterIds.length > 0
            ? `${res.data.restedCount} karakter terpilih`
            : `seluruh party (${res.data.restedCount} karakter)`;
        const deadNames = res.data.skippedDead.map((d) => d.name).join(", ");
        const deadNote =
          res.data.skippedDead.length > 0
            ? ` (Karakter gugur tidak dipulihkan: ${deadNames})`
            : "";
        toast.success(
          restType === "long"
            ? `Long Rest selesai untuk ${scopeLabel}! HP penuh (+${totalHealed} HP), Hit Dice & seluruh Spell Slot pulih.${deadNote}`
            : `Short Rest selesai untuk ${scopeLabel} (+${totalHealed} HP pulih dari Hit Dice & Pact Slot segar kembali).${deadNote}`,
        );
        scheduleGlobalRouterRefresh(() => router.refresh());
      } finally {
        setRestingKind(null);
      }
    });
  }

  function handleToggleShopOpen(nextOpen: boolean) {
    // 0ms Optimistic UI toggle (zero router.refresh()!)
    const prevOpen = shopOpenToPlayers;
    setShopOpenToPlayers(nextOpen);
    startToggleShop(async () => {
      const res = await toggleCampaignShopAction({
        campaignId,
        isOpen: nextOpen,
        shopCatalog: story.shop,
      });
      if (!res.ok || !res.data) {
        setShopOpenToPlayers(prevOpen);
        toast.error(res.error ?? "Gagal mengubah status toko.");
        return;
      }
      setShopOpenToPlayers(res.data.shopOpen);
      toast.success(
        res.data.shopOpen
          ? "Toko dibuka! Pemain kini bisa berbelanja langsung dari halaman campaign."
          : "Toko ditutup — pemain tidak bisa berbelanja di luar izin DM.",
      );
    });
  }

  function handleProjectHandout(params: {
    key: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    kind: "scene" | "portrait" | "map" | "item";
    targetUserIds?: string[] | null;
    pins?: PublicHandoutPin[];
  }) {
    setProjectingKey(params.key);
    startProjectHandout(async () => {
      try {
        const res = await presentHandoutAction({
          campaignId,
          title: params.title,
          subtitle: params.subtitle,
          imageUrl: params.imageUrl,
          kind: params.kind,
          targetUserIds: params.targetUserIds ?? null,
          pins: params.pins ?? [],
        });
        if (!res.ok) {
          toast.error(res.error ?? "Gagal menampilkan handout ke pemain.");
          return;
        }
        if (typeof window !== "undefined" && res.handout) {
          window.dispatchEvent(
            new CustomEvent("codex:handout-live", {
              detail: { campaignId, handout: res.handout },
            }),
          );
        }
        const isPrivate =
          Array.isArray(params.targetUserIds) && params.targetUserIds.length > 0;
        toast.success(
          isPrivate
            ? `"${params.title}" ditampilkan privat ke ${params.targetUserIds!.length} pemain terpilih!`
            : `"${params.title}" ditampilkan live ke semua pemain!`,
        );
      } finally {
        setProjectingKey(null);
      }
    });
  }

  async function handleLoadPackIntoCampaign(pack: AdventurePack) {
    if (story.basePackId === pack.id) {
      const ok = await codexConfirm({
        title: `Muat Ulang Paket "${pack.title}"?`,
        message: `Naskah cerita kustom di "${campaignName}" akan direset kembali ke template paket ini.`,
        confirmLabel: "Muat Ulang",
        variant: "warning",
      });
      if (!ok) return;
    }

    startLoadPack(async () => {
      const res = await loadAdventurePackAction({
        packId: pack.id,
        targetCampaignId: campaignId,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memuat paket cerita ke campaign.");
        return;
      }
      const freshStory = buildStoryFromAdventurePack(pack);
      setStory(freshStory);
      setIsDirty(false);
      setSceneIndex(0);
      setSwitchPackOpen(false);
      persistProgress({
        packId: pack.id,
        lastSceneId: freshStory.scenes[0]?.id,
      });
      toast.success(
        `Paket "${pack.title}" dimuat! Semua babak, peta, NPC & toko bebas kamu edit kapan saja.`,
      );
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function handleSendContextualCheck(action: InteractiveActionOption) {
    if (action.rollMode === "auto" || action.dc <= 0) return;
    setSendingActionId(action.id);
    const isAll = targetSelect === "all";
    const chosenMember = isAll
      ? null
      : playerMembers.find((m) => m.userId === targetSelect) ?? null;

    startSendCheck(async () => {
      try {
        const res = await createSkillCheckRequestAction({
          campaignId,
          targetMode: isAll ? "all" : "single",
          targetUserId: chosenMember?.userId,
          characterId: chosenMember?.character?.id ?? null,
          checkType: action.checkType,
          skillKey: action.skillKey,
          dc: action.dc,
          hideDc,
          rollMode: drawerRollMode,
        });

        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal mengirim cek skill.");
          return;
        }

        const skillTitle = pickLocalized(action.skillLabel, readerLocale);
        toast.success(
          isAll
            ? `Cek ${skillTitle} (DC ${action.dc}) dikirim ke ${res.data.count} pemain!`
            : `Cek ${skillTitle} (DC ${action.dc}) dikirim ke ${chosenMember?.character?.name ?? chosenMember?.displayName ?? "pemain"}!`,
        );
      } finally {
        setSendingActionId(null);
      }
    });
  }

  function handleSendInitiativeCheck() {
    setSendingActionId("__initiative__");
    const isAll = targetSelect === "all";
    const chosenMember = isAll
      ? null
      : playerMembers.find((m) => m.userId === targetSelect) ?? null;

    startSendCheck(async () => {
      try {
        const res = await createSkillCheckRequestAction({
          campaignId,
          targetMode: isAll ? "all" : "single",
          targetUserId: chosenMember?.userId,
          characterId: chosenMember?.character?.id ?? null,
          checkType: "ability",
          skillKey: "initiative",
          label: "Initiative (DEX)",
          dc: null,
          hideDc: false,
          rollMode: drawerRollMode,
        });

        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal mengirim cek Initiative.");
          return;
        }

        toast.success(
          isAll
            ? `Cek Initiative (DEX) dikirim ke seluruh party (${res.data.count} pemain)!`
            : `Cek Initiative (DEX) dikirim ke ${chosenMember?.character?.name ?? chosenMember?.displayName ?? "pemain"}!`,
        );
      } finally {
        setSendingActionId(null);
      }
    });
  }

  function handleGrantNpcItem(override?: {
    itemName: string;
    quantity?: number;
    category?: ItemCategory;
    rarity?: ItemRarity;
    weight?: number;
    description?: string;
    giverName?: string;
    targetMode?: "single" | "all";
    targetUserId?: string;
  }) {
    const effectiveName = (override?.itemName ?? giftItemName).trim();
    if (!effectiveName) {
      toast.error("Masukkan nama item yang ingin diberikan.");
      return;
    }

    const effectiveTargetMode =
      override?.targetMode ?? (targetSelect === "all" ? "all" : "single");
    const effectiveTargetUserId =
      effectiveTargetMode === "single"
        ? (override?.targetUserId ?? targetSelect)
        : undefined;
    const effectiveGiver =
      override?.giverName ??
      (drawerTrigger
        ? pickLocalized(drawerTrigger.phrase, readerLocale)
        : pickLocalized(currentScene.locationName, readerLocale));

    startGrantItem(async () => {
      const res = await grantNpcItemToPlayersAction({
        campaignId,
        targetMode: effectiveTargetMode,
        targetUserId: effectiveTargetUserId,
        itemName: effectiveName,
        quantity: override?.quantity ?? Math.max(1, Math.trunc(giftItemQty) || 1),
        category: override?.category ?? giftItemCategory,
        rarity: override?.rarity ?? giftItemRarity,
        weight: override?.weight ?? giftItemWeight,
        description: override?.description ?? giftItemDesc.trim(),
        giverName: effectiveGiver,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memberikan item ke pemain.");
        return;
      }

      const names = res.data.recipients.map((r) => r.characterName).join(", ");
      toast.success(
        `${res.data.quantity}× ${res.data.itemName} dari ${res.data.giverName} langsung masuk Inventory ${names}!`,
        { duration: 5000 },
      );
    });
  }

  function handleGrantCompanion(opts: {
    companionName: string;
    species: string;
    statsSummary: string;
    description: string;
    targetUserId: string;
  }) {
    startGrantCompanion(async () => {
      const res = await grantCompanionToPlayerAction({
        campaignId,
        targetUserId: opts.targetUserId,
        companionName: opts.companionName,
        species: opts.species,
        statsSummary: opts.statsSummary,
        description: opts.description,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memberikan companion ke pemain.");
        return;
      }
      toast.success(
        `🐾 Companion "${res.data.companionName}" resmi bergabung dengan ${res.data.characterName} & langsung muncul di Avatar HUD!`,
        { duration: 5000 },
      );
    });
  }

  async function handleCopyChapterReadAloud() {
    const readAloudText = currentScene.blocks
      .filter((b) => b.kind === "read_aloud")
      .map((b) =>
        parseInteractiveText(
          pickLocalized(b.text, readerLocale),
          currentScene.triggers,
        )
          .map((seg) => (seg.type === "text" ? seg.text : seg.label))
          .join(""),
      )
      .join("\n\n");

    try {
      await navigator.clipboard.writeText(readAloudText);
      toast.success("Paragraf baca-keras berhasil disalin!");
    } catch {
      toast.error("Clipboard tidak tersedia.");
    }
  }

  // Mini-Map Pins: prefer story.mapPins (editable!), fallback to DB worldLocations
  const miniMapPins: MiniMapPin[] =
    story.mapPins.length > 0
      ? story.mapPins.map((p) => ({
          id: p.id,
          name: p.label,
          summary: p.summary,
          mapX: p.x,
          mapY: p.y,
          isDmOnly: Boolean(p.isDmOnly),
          pinType: p.pinType,
          triggerId: p.triggerId,
        }))
      : worldLocations
          .filter((l) => l.map_x !== null && l.map_y !== null)
          .map((l) => ({
            id: l.id,
            name: l.name,
            summary: l.summary,
            mapX: l.map_x!,
            mapY: l.map_y!,
            isDmOnly: l.is_dm_only,
            pinType: "location" as MapPinType,
          }));

  const miniMapImageUrl =
    story.worldMapUrl || campaignWorldMapPath || "/maps/menara-obsidian.jpg";

  const allStoryTriggers = story.scenes.flatMap((sc) =>
    sc.triggers.map((tr) => ({
      id: tr.id,
      label: `${pickLocalized(tr.phrase, readerLocale)} (${pickLocalized(sc.actTitle, readerLocale)})`,
    })),
  );

  const pendingCheckCount = skillCheckRequests.filter(
    (r) => r.status === "pending",
  ).length;

  function renderPackCardsGrid() {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ADVENTURE_PACKS.map((pack) => {
            const isThisLoaded = story.basePackId === pack.id;
            return (
              <div
                key={pack.id}
                className={cn(
                  "rounded-md border p-3.5 text-left transition-all space-y-2.5",
                  isThisLoaded
                    ? "border-gold bg-gold/10"
                    : "border-border bg-abyss/75 hover:border-gold/40",
                )}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className="border-gold/40 bg-obsidian font-mono text-[10px] text-gold"
                    >
                      {pack.levelRange}
                    </Badge>
                    {isThisLoaded && (
                      <Badge className="bg-emerald-rpg text-parchment text-[9px] uppercase">
                        Aktif
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-display text-sm font-semibold text-parchment">
                    {pickLocalized(pack.titleLocalized, readerLocale)}
                  </h3>
                  <p className="text-[11px] text-ink-muted line-clamp-2">
                    {pickLocalized(pack.subtitleLocalized, readerLocale)}
                  </p>
                </div>

                <Button
                  type="button"
                  size="xs"
                  disabled={isLoadingPack}
                  onClick={() => handleLoadPackIntoCampaign(pack)}
                  className={cn(
                    "w-full text-[11px]",
                    isThisLoaded
                      ? "border border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                      : "bg-gold text-abyss font-semibold hover:bg-gold-bright",
                  )}
                >
                  {isLoadingPack ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : isThisLoaded ? (
                    <Download className="size-3.5" />
                  ) : (
                    <Flame className="size-3.5" />
                  )}
                  {isThisLoaded ? "Reset ke Template" : "1-Klik Muat Paket"}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-md border border-dashed border-gold/40 bg-abyss/60 px-3.5 py-2.5">
          <div className="text-xs">
            <p className="font-semibold text-gold-bright">
              Ingin Menulis Cerita Sendiri dari Nol?
            </p>
            <p className="text-[11px] text-ink-muted">
              Buat kanvas cerita custom bebas — lengkap dengan Mode Edit, Upload Map, &amp; Pin Klik-Langsung.
            </p>
          </div>
          <Button
            type="button"
            size="xs"
            onClick={handleStartBlankCustomStory}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
          >
            <BookPlus className="size-3.5" /> + Buat Cerita Custom
          </Button>
        </div>
      </div>
    );
  }

  function renderDrawerActionCard(action: InteractiveActionOption) {
    const isAuto = action.rollMode === "auto" || action.dc <= 0;
    const isClassSpecific = Boolean(action.classTags && action.classTags.length > 0);
    const hasMatchingClass = partyHasAnyClass(action.classTags);
    const isSendingThis = isSendingCheck && sendingActionId === action.id;
    const classListLabel = action.classTags?.join(" / ") ?? "";

    return (
      <div
        key={action.id}
        className={cn(
          "rounded-md border p-3 space-y-2",
          isClassSpecific
            ? hasMatchingClass
              ? "border-purple-400/50 bg-gradient-to-br from-[#1f1730] to-abyss/90"
              : "border-purple-500/30 bg-abyss/65 opacity-90"
            : "border-border bg-abyss/80",
        )}
      >
        {isClassSpecific && (
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <Badge className="bg-purple-500/20 text-purple-200 border border-purple-400/45 text-[10px] font-semibold">
              <Sparkles className="mr-1 size-2.5 text-purple-300" />
              {readerLocale === "en"
                ? `[${classListLabel} Only]`
                : `[Khusus ${classListLabel}]`}
            </Badge>
            {hasMatchingClass ? (
              <span className="text-[10px] font-medium text-emerald-300">
                ✓ {readerLocale === "en" ? "In Party!" : "Tersedia di Party"}
              </span>
            ) : (
              <span className="text-[10px] italic text-amber-300/90">
                {readerLocale === "en"
                  ? `Only if party has ${classListLabel}`
                  : `Hanya jika ada ${classListLabel} di party`}
              </span>
            )}
          </div>
        )}

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-parchment leading-snug">
              {pickLocalized(action.label, readerLocale)}
            </p>
            {isAuto ? (
              <Badge
                variant="outline"
                className="mt-1 border-emerald-500/45 bg-emerald-500/15 text-[10px] text-emerald-300"
              >
                {readerLocale === "en"
                  ? "No Roll (Automatic)"
                  : "Tanpa Roll (Otomatis)"}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="mt-1 border-gold/40 bg-gold/10 font-mono text-[10px] text-gold-bright gap-1"
              >
                {isGlossaryKey(action.skillKey) ? (
                  <GlossaryTerm term={action.skillKey}>
                    {pickLocalized(action.skillLabel, readerLocale)}
                  </GlossaryTerm>
                ) : (
                  pickLocalized(action.skillLabel, readerLocale)
                )}{" "}
                ·{" "}
                <GlossaryTerm term="dc">DC {action.dc}</GlossaryTerm>
              </Badge>
            )}
          </div>

          {!isAuto && (
            <Button
              type="button"
              size="xs"
              disabled={isSendingCheck || playerMembers.length === 0}
              onClick={() => handleSendContextualCheck(action)}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright shrink-0"
            >
              {isSendingThis ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Send className="size-3" />
              )}
              {readerLocale === "en" ? "Send Check" : "Kirim Cek"}
            </Button>
          )}
        </div>

        <div className="space-y-1 text-[11.5px] leading-snug border-t border-border/60 pt-2">
          <p className="text-parchment/95">
            <CheckCircle2 className="mr-1 inline size-3 text-emerald-soft" />
            <strong className="text-emerald-soft">
              {isAuto
                ? readerLocale === "en"
                  ? "Result:"
                  : "Hasil Otomatis:"
                : readerLocale === "en"
                  ? "Success:"
                  : "Berhasil:"}
            </strong>{" "}
            {pickLocalized(action.onSuccess, readerLocale)}
          </p>
          {!isAuto && (
            <p className="text-ink-secondary">
              <XCircle className="mr-1 inline size-3 text-crimson-soft" />
              <strong className="text-crimson-soft">
                {readerLocale === "en" ? "Fail:" : "Gagal:"}
              </strong>{" "}
              {pickLocalized(action.onFailure, readerLocale)}
            </p>
          )}
        </div>
      </div>
    );
  }

  const generalDrawerActions = drawerTrigger
    ? drawerTrigger.actions.filter((a) => !a.classTags || a.classTags.length === 0)
    : [];
  const classDrawerActions = drawerTrigger
    ? drawerTrigger.actions.filter((a) => Boolean(a.classTags && a.classTags.length > 0))
    : [];

  const editingScenePin = editingScenePinId
    ? sceneVisuals.illustration.pins.find((p) => p.triggerId === editingScenePinId) ??
      null
    : null;

  return (
    <div className="space-y-5 pb-14">
      {/* 0. Multi-Session / Episode Campaign Switcher Bar (`Sesi 1 | Sesi 2 | ... | + Tambah Sesi Baru`) */}
      <section className="panel-stone rounded-md px-3.5 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted mr-1 shrink-0">
              <BookOpen className="size-3.5 shrink-0 text-gold" /> Sesi Campaign:
            </span>
            {storySessions.map((ses) => {
              const isCurrent = ses.sessionNumber === activeSessionNumber;
              const isArchived = ses.status === "completed";
              return (
                <button
                  key={ses.id}
                  type="button"
                  disabled={isSavingStory}
                  onClick={() => handleSwitchSession(ses.sessionNumber)}
                  title={pickLocalized(ses.title, readerLocale)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
                    isCurrent
                      ? isArchived
                        ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                        : "border-gold bg-gold/20 text-gold-bright shadow-xs"
                      : "border-border bg-abyss/80 text-ink-secondary hover:border-gold/45 hover:text-parchment",
                  )}
                >
                  <span>Sesi {ses.sessionNumber}</span>
                  {isArchived ? (
                    <span className="rounded bg-emerald-500/20 px-1 py-0 text-[9.5px] font-bold text-emerald-300">
                      ✓ Arsip
                    </span>
                  ) : isCurrent ? (
                    <span className="size-1.5 rounded-full bg-gold-bright" />
                  ) : null}
                </button>
              );
            })}
            <Button
              type="button"
              size="xs"
              disabled={isSavingStory}
              onClick={() => {
                setAddSessionTab("blank");
                setNewSessionTitle("");
                setNewSessionSubtitle("");
                setImportJsonText("");
                setImportTitleOverride("");
                setAddSessionOpen(true);
              }}
              className="h-7 border border-gold/55 bg-gold/15 text-gold-bright hover:bg-gold hover:text-abyss font-semibold text-xs"
            >
              <Plus className="size-3.5" />
              Tambah Sesi Baru
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={isSavingStory}
              onClick={handleToggleActiveSessionArchive}
              className={cn(
                "h-7 text-[11px] font-semibold",
                activeSession?.status === "completed"
                  ? "border-amber-400/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  : "border-emerald-500/50 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20",
              )}
            >
              {activeSession?.status === "completed" ? (
                <>↩ Aktifkan Sesi {activeSessionNumber}</>
              ) : (
                <>
                  <CheckCircle2 className="size-3" />
                  Selesai (Arsip)
                </>
              )}
            </Button>
          </div>
        </div>
        {activeSession?.status === "completed" && (
          <p className="mt-2 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200">
            ✓ Sesi {activeSessionNumber} berstatus <strong>Arsip (Selesai)</strong> — seluruh adegan, catatan, &amp; handout tetap bisa dibaca ulang kapan saja. Klik <strong>+ Tambah Sesi Baru</strong> untuk lanjut ke Sesi {nextSessionNumber}.
          </p>
        )}
      </section>

      {/* 1. Header: Active Story + Mode Edit Toggle + Save + Rest + Tools */}
      <section
        className={cn(
          "panel-stone rounded-md px-4 py-3.5 sm:px-5 space-y-3 transition-colors",
          editMode && "border-amber-400/60 bg-gradient-to-r from-[#211b10] to-obsidian",
        )}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] uppercase tracking-wider">
                <Lock className="mr-1 size-2.5" /> Khusus DM
              </Badge>
              <Badge
                variant="outline"
                className="border-gold/40 bg-abyss font-mono text-[10px] text-gold"
              >
                {story.levelRange}
              </Badge>
              {editMode && (
                <Badge className="bg-amber-500 text-abyss font-bold text-[10px] uppercase">
                  <Pencil className="mr-1 size-2.5" /> Mode Edit Aktif
                </Badge>
              )}
              {isDirty && (
                <Badge className="bg-crimson-rpg/30 text-amber-200 border border-amber-400/50 text-[10px]">
                  Belum Disimpan
                </Badge>
              )}
              {bookmarkSaved && !editMode && (
                <span className="inline-flex items-center gap-1 text-[10px] text-gold/90">
                  <BookmarkCheck className="size-3" /> Auto-Bookmark
                </span>
              )}
              {realtimeStatus === "live" && (
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                  <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              )}
            </div>

            {editMode ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Input
                  value={pickLocalized(story.title, readerLocale)}
                  onChange={(e) =>
                    mutateStory((prev) => ({
                      ...prev,
                      title: { id: e.target.value, en: e.target.value },
                    }))
                  }
                  className="h-8 max-w-sm bg-abyss border-gold/40 font-display text-sm font-semibold text-gold-bright"
                />
                <Input
                  value={story.levelRange}
                  onChange={(e) =>
                    mutateStory((prev) => ({ ...prev, levelRange: e.target.value }))
                  }
                  placeholder="Level 1–5"
                  className="h-8 w-28 bg-abyss border-border font-mono text-xs"
                />
              </div>
            ) : (
              <h2 className="font-display text-lg font-semibold text-gold-bright sm:text-xl truncate">
                {pickLocalized(story.title, readerLocale)}
              </h2>
            )}
          </div>

          {/* Header Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* DM-Only Galeri Aset Cerita Button */}
            <ActionTooltip
              title="Galeri Aset Cerita (Khusus DM)"
              content="Kelola, edit nama/deskripsi/gambar, dan tampilkan semua aset NPC, Item, Satwa/Companion, Adegan, & Monster dalam 1 modal."
            >
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  openStoreGallery("npc");
                }}
                className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold/15 font-semibold"
              >
                <ImageIcon className="size-3" />
                <span>Galeri Aset</span>
              </Button>
            </ActionTooltip>

            {/* Quick "?" Guide Tooltip for Mode Edit (floating button moved to bottom-right stack!) */}
            {editMode && (
              <ActionTooltip
                title="Cara Menggunakan Mode Edit"
                content="• Klik 'Mode Edit' di tombol mengambang kanan bawah untuk masuk/keluar mode edit.\n• Blok kata di kotak teks lalu klik '+ Pemicu Interaksi' atau '+ Tambah NPC Interaktif' untuk membuat underline & kartu potret.\n• Klik titik mana saja pada ilustrasi adegan atau peta untuk menaruh Pin Interaktif.\n• Klik 'Simpan' agar perubahan tersimpan ke database."
              >
                <button
                  type="button"
                  aria-label="Panduan Mode Edit"
                  className="inline-flex size-6 items-center justify-center rounded-full border border-amber-400/50 bg-abyss text-amber-300 transition-colors hover:border-gold hover:text-gold-bright"
                >
                  <HelpCircle className="size-3.5" />
                </button>
              </ActionTooltip>
            )}

            {editMode && (
              <div className="inline-flex items-center gap-1">
                <ActionTooltip
                  title="Undo (Ctrl+Z)"
                  content="Batalkan perubahan terakhir di Mode Edit (riwayat hingga 30 langkah, 0% beban server)."
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={!canUndo}
                    onClick={handleUndo}
                    className="border-border bg-abyss text-parchment hover:border-gold/50 disabled:opacity-40"
                  >
                    <Undo2 className="size-3" />
                    <span className="hidden sm:inline">Undo</span>
                  </Button>
                </ActionTooltip>
                <ActionTooltip
                  title="Redo (Ctrl+Y)"
                  content="Kembalikan perubahan yang baru saja di-Undo."
                >
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={!canRedo}
                    onClick={handleRedo}
                    className="border-border bg-abyss text-parchment hover:border-gold/50 disabled:opacity-40"
                  >
                    <Redo2 className="size-3" />
                    <span className="hidden sm:inline">Redo</span>
                  </Button>
                </ActionTooltip>
              </div>
            )}

            {(editMode || isDirty) && (
              <Button
                type="button"
                size="xs"
                disabled={isSavingStory}
                onClick={() => handleSaveStoryToDb()}
                className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
              >
                {isSavingStory ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Save className="size-3" />
                )}
                Simpan
              </Button>
            )}

            <TargetedRestPopover
              restType="short"
              characters={restTargetCharacters}
              isPending={isResting && restingKind === "short"}
              onConfirm={(characterIds) => handlePartyRest("short", characterIds)}
            />

            <TargetedRestPopover
              restType="long"
              characters={restTargetCharacters}
              isPending={isResting && restingKind === "long"}
              onConfirm={(characterIds) => handlePartyRest("long", characterIds)}
            />

            <ActionTooltip
              title={{ id: "Bahasa Naskah Cerita", en: "Story Script Language" }}
              content={{
                id: "Ganti bahasa tampilan naskah novel & dialog NPC antara Bahasa Indonesia (ID) dan English (EN).",
                en: "Switch novel script & NPC dialogue language between Indonesian (ID) and English (EN).",
              }}
            >
              <div className="inline-flex rounded border border-border bg-abyss p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setReaderLocale("id")}
                  className={cn(
                    "rounded-xs px-2 py-0.5 font-semibold transition-colors",
                    readerLocale === "id"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setReaderLocale("en")}
                  className={cn(
                    "rounded-xs px-2 py-0.5 font-semibold transition-colors",
                    readerLocale === "en"
                      ? "bg-gold text-abyss"
                      : "text-ink-secondary hover:text-parchment",
                  )}
                >
                  EN
                </button>
              </div>
            </ActionTooltip>

            <ActionTooltip
              title={{ id: "Contekan Cepat DM", en: "DM Improv Cheat Sheet" }}
              content={{
                id: "Buka tips babak saat ini, tabel DC cepat (10/13/15/18), dan antrean hasil cek skill pemain.",
                en: "Open current chapter tips, quick DC table (10/13/15/18), and player skill check queue.",
              }}
            >
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setCheatSheetOpen(true)}
                className="border-gold/35 bg-abyss text-parchment hover:border-gold hover:text-gold-bright"
              >
                <Lightbulb className="size-3.5 text-gold" />
                <span className="hidden sm:inline">Contekan DM</span>
                {pendingCheckCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-gold px-1.5 text-[10px] font-bold text-abyss">
                    {pendingCheckCount}
                  </span>
                )}
              </Button>
            </ActionTooltip>

            <ActionTooltip
              title={{ id: "Duplikat Campaign", en: "Duplicate Campaign" }}
              content={{
                id: "1-klik menyalin seluruh campaign, naskah cerita, babak, peta & NPC ke salinan baru.",
                en: "1-click clone the entire campaign, story chapters, map & NPCs into a fresh copy.",
              }}
            >
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                disabled={isSavingStory}
                onClick={handleDuplicateCampaignFromReader}
                aria-label="Duplikat campaign"
                className="border-border bg-abyss text-ink-secondary hover:text-gold-bright"
              >
                <CopyPlus className="size-3.5" />
              </Button>
            </ActionTooltip>

            <ActionTooltip
              title={{ id: "Export JSON", en: "Export JSON" }}
              content={{
                id: "Unduh file backup JSON campaign & seluruh naskah cerita untuk disimpan atau dibagikan.",
                en: "Download a JSON backup of this campaign and full custom story script.",
              }}
            >
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                disabled={isSavingStory}
                onClick={handleExportStoryJson}
                aria-label="Export JSON"
                className="border-border bg-abyss text-ink-secondary hover:text-gold-bright"
              >
                <Download className="size-3.5" />
              </Button>
            </ActionTooltip>

            {hasSavedStory && (
              <ActionTooltip
                title={{ id: "Ganti Paket Cerita", en: "Switch Adventure Pack" }}
                content={{
                  id: "Muat paket petualangan bawaan lain atau mulai cerita custom kosong baru.",
                  en: "Load another starter adventure pack or create a blank custom story.",
                }}
              >
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setSwitchPackOpen(true)}
                  className="border-border bg-abyss text-ink-secondary hover:text-parchment"
                >
                  <RefreshCw className="size-3" />
                  <span className="hidden sm:inline">Ganti Paket</span>
                </Button>
              </ActionTooltip>
            )}
          </div>
        </div>

        {/* Show 3-pack + Custom Story onboarding ONLY when campaign has NOT loaded/saved a story yet */}
        {!hasSavedStory && (
          <div className="border-t border-border pt-3 space-y-2.5">
            <p className="text-xs text-ink-secondary">
              Pilih salah satu dari 3 paket cerita siap main atau buat cerita custom dari nol (semuanya bebas diedit ulang dengan Mode Edit):
            </p>
            {renderPackCardsGrid()}
          </div>
        )}
      </section>

      {/* 2. Chapter Navigation Bar: Visible Horizontal Slider + Scroll Arrows + Mobile Swipe */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          {chapterScroll.canLeft && (
            <ActionTooltip content={{ id: "Geser daftar babak ke kiri", en: "Scroll chapters left" }}>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                onClick={() => scrollChaptersBy(-240)}
                aria-label="Geser babak ke kiri"
                className="shrink-0 mb-2 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
              >
                <ChevronLeft className="size-3.5" />
              </Button>
            </ActionTooltip>
          )}

          <nav
            ref={chapterNavRef}
            onScroll={syncChapterScroll}
            aria-label="Babak Cerita"
            className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto touch-pan-x scroll-smooth chapter-scrollbar pb-2 pt-0.5 pr-4"
          >
            {story.scenes.map((sc, idx) => {
              const isActive = idx === safeSceneIndex;
              const isRead = readSceneIds.includes(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScene(idx)}
                  className={cn(
                    "shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                      : "border-border bg-obsidian text-ink-secondary hover:border-gold/40 hover:text-parchment",
                  )}
                >
                  {isRead ? (
                    <Check className="size-3.5 text-emerald-soft" />
                  ) : (
                    <BookOpen className="size-3.5 text-gold/80" />
                  )}
                  <span>{pickLocalized(sc.actTitle, readerLocale)}</span>
                </button>
              );
            })}
            {editMode && (
              <ActionTooltip
                content={{
                  id: "Tambahkan babak baru ke akhir cerita",
                  en: "Append a new chapter to this story",
                }}
              >
                <Button
                  type="button"
                  size="xs"
                  onClick={handleAddChapter}
                  className="shrink-0 bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <Plus className="size-3" /> Tambah Babak
                </Button>
              </ActionTooltip>
            )}
          </nav>

          {chapterScroll.canRight && (
            <ActionTooltip content={{ id: "Geser daftar babak ke kanan", en: "Scroll chapters right" }}>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                onClick={() => scrollChaptersBy(240)}
                aria-label="Geser babak ke kanan"
                className="shrink-0 mb-2 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </ActionTooltip>
          )}
        </div>

        {editMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/25 bg-obsidian/70 px-3 py-1.5">
            <span className="text-[11px] text-amber-200/90">
              Atur Babak Aktif: <strong className="text-gold-bright">{pickLocalized(currentScene.actTitle, readerLocale)}</strong>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <ActionTooltip content={{ id: "Pindah urutan babak ke kiri", en: "Move chapter earlier" }}>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="outline"
                  disabled={safeSceneIndex === 0}
                  onClick={() => handleMoveChapter(-1)}
                  className="border-border bg-abyss"
                >
                  <ArrowLeft className="size-3" />
                </Button>
              </ActionTooltip>
              <ActionTooltip content={{ id: "Pindah urutan babak ke kanan", en: "Move chapter later" }}>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="outline"
                  disabled={safeSceneIndex >= story.scenes.length - 1}
                  onClick={() => handleMoveChapter(1)}
                  className="border-border bg-abyss"
                >
                  <ArrowRight className="size-3" />
                </Button>
              </ActionTooltip>
              <ActionTooltip content={{ id: "Duplikat babak ini", en: "Duplicate this chapter" }}>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="outline"
                  onClick={handleDuplicateChapter}
                  className="border-border bg-abyss text-gold-bright"
                >
                  <CopyPlus className="size-3" />
                </Button>
              </ActionTooltip>
              <ActionTooltip content={{ id: "Hapus babak ini", en: "Delete this chapter" }}>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="outline"
                  disabled={story.scenes.length <= 1}
                  onClick={handleDeleteChapter}
                  className="border-crimson-rpg/40 bg-abyss text-crimson-soft"
                >
                  <Trash2 className="size-3" />
                </Button>
              </ActionTooltip>
            </div>
          </div>
        )}
      </div>

      {/* 3. Full-Width Single-Column Illustrated Novel Canvas */}
      <article className="panel-parchment-edge rounded-md px-5 py-6 sm:px-10 sm:py-9">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Chapter Heading (Editable in Edit Mode) */}
          <header className="space-y-3 border-b border-border/80 pb-4">
            {editMode ? (
              <div className="space-y-2.5 rounded-md border border-amber-500/35 bg-abyss/80 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Input
                    value={pickLocalized(currentScene.actTitle, readerLocale)}
                    onChange={(e) =>
                      updateCurrentScene((sc) => ({
                        ...sc,
                        actTitle: { id: e.target.value, en: e.target.value },
                      }))
                    }
                    placeholder="Label Babak (mis. Babak 1 · Kedai)"
                    className="h-8 bg-obsidian border-border text-xs text-gold-bright"
                  />
                  <Input
                    value={pickLocalized(currentScene.locationName, readerLocale)}
                    onChange={(e) =>
                      updateCurrentScene((sc) => ({
                        ...sc,
                        locationName: { id: e.target.value, en: e.target.value },
                      }))
                    }
                    placeholder="Nama Lokasi Babak"
                    className="h-8 bg-obsidian border-border text-xs"
                  />
                </div>
                <Input
                  value={pickLocalized(currentScene.title, readerLocale)}
                  onChange={(e) =>
                    updateCurrentScene((sc) => ({
                      ...sc,
                      title: { id: e.target.value, en: e.target.value },
                    }))
                  }
                  placeholder="Judul Besar Babak"
                  className="h-9 bg-obsidian border-gold/40 font-display text-base font-semibold text-parchment"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="w-48">
                    <FantasySelect
                      size="sm"
                      value={currentScene.ambientMood}
                      onValueChange={(v) =>
                        updateCurrentScene((sc) => ({
                          ...sc,
                          ambientMood: v as AmbientMood,
                        }))
                      }
                      options={[
                        { value: "tavern", label: "Suasana: Perapian Kedai" },
                        { value: "village_rain", label: "Suasana: Hujan Desa" },
                        { value: "wilderness_night", label: "Suasana: Hutan Malam" },
                        { value: "crypt_cavern", label: "Suasana: Gua & Makam" },
                        { value: "coastal_waves", label: "Suasana: Ombak Pesisir" },
                        { value: "volcano_boss", label: "Suasana: Bara & Boss" },
                      ]}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-parchment">
                      Menu Kedai/Toko di Babak Ini
                    </span>
                    <Switch
                      checked={Boolean(currentScene.shopId)}
                      onCheckedChange={(checked) =>
                        updateCurrentScene((sc) => ({
                          ...sc,
                          shopId: checked ? story.shop.id : undefined,
                        }))
                      }
                    />
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setShopEditorOpen(true)}
                      className="border-gold/40 bg-obsidian text-gold-bright"
                    >
                      <Store className="size-3" /> Edit Daftar Toko
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
                    {pickLocalized(currentScene.actTitle, readerLocale)} ·{" "}
                    {pickLocalized(currentScene.locationName, readerLocale)}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-parchment sm:text-3xl leading-snug">
                    {pickLocalized(currentScene.title, readerLocale)}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <ActionTooltip content="Salin semua paragraf baca-keras babak ini">
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void handleCopyChapterReadAloud()}
                      className="text-ink-muted hover:text-parchment"
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  </ActionTooltip>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={handleToggleReadScene}
                    className={cn(
                      "text-xs",
                      isCurrentSceneRead
                        ? "text-emerald-soft"
                        : "text-ink-muted hover:text-parchment",
                    )}
                  >
                    <Check className="size-3.5" />
                    {isCurrentSceneRead ? "Selesai" : "Tandai"}
                  </Button>
                </div>
              </div>
            )}

            {/* Utility Strip: Ambient Audio Player + Tavern/Village Shop Button */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AmbientAudioPlayer
                mood={currentScene.ambientMood}
                locale={readerLocale}
              />

              {currentScene.shopId && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ActionTooltip
                    title={{ id: "Kontrol Akses Toko Pemain", en: "Player Shop Access Control" }}
                    content={{
                      id: "Default: tertutup (anti-cheat). Aktifkan agar pemain dapat membuka toko & berbelanja sendiri di adegan ini.",
                      en: "Closed by default. Open so players can browse & purchase items during this scene.",
                    }}
                  >
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isTogglingShop}
                      onClick={() => handleToggleShopOpen(!shopOpenToPlayers)}
                      className={cn(
                        "font-semibold",
                        shopOpenToPlayers
                          ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                          : "border-amber-500/45 bg-abyss text-amber-200 hover:bg-amber-500/15",
                      )}
                    >
                      {isTogglingShop && <Loader2 className="size-3 animate-spin" />}
                      <span>
                        {shopOpenToPlayers
                          ? readerLocale === "en"
                            ? "Close Shop"
                            : "Tutup Toko"
                          : readerLocale === "en"
                            ? "Open Shop to Players"
                            : "Buka Toko ke Pemain"}
                      </span>
                    </Button>
                  </ActionTooltip>
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => setShopOpen(true)}
                    className="bg-gold/90 text-abyss font-semibold hover:bg-gold-bright"
                  >
                    <Store className="size-3.5" />
                    <span>
                      {readerLocale === "en"
                        ? "Open Tavern / Village Shop"
                        : "Buka Menu Kedai / Toko"}
                    </span>
                  </Button>
                </div>
              )}
            </div>
          </header>

          {/* Checkable Chapter Objective Checklist (Editable in Edit Mode) */}
          {(currentScene.objectives.length > 0 || editMode) && (
            <div className="rounded-lg border border-gold/25 bg-abyss/70 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                  Checklist Objektif Babak
                </p>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[10px]",
                      chapterCompletedCount === currentScene.objectives.length &&
                        currentScene.objectives.length > 0
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-border bg-obsidian text-ink-secondary",
                    )}
                  >
                    {chapterCompletedCount} / {currentScene.objectives.length}
                  </Badge>
                  {editMode && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        updateCurrentScene((sc) => ({
                          ...sc,
                          objectives: [
                            ...sc.objectives,
                            {
                              id: `${sc.id}-obj-${storyUidSlug()}`,
                              label: { id: "Objektif baru...", en: "New objective..." },
                            },
                          ],
                        }))
                      }
                      className="h-6 border-gold/40 bg-obsidian text-gold-bright text-[10px]"
                    >
                      <Plus className="size-3" /> Objektif
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {currentScene.objectives.map((obj, oIdx) => {
                  const checked = completedObjectives.includes(obj.id);
                  if (editMode) {
                    return (
                      <div key={obj.id} className="flex items-center gap-1.5">
                        <Input
                          value={pickLocalized(obj.label, readerLocale)}
                          onChange={(e) =>
                            updateCurrentScene((sc) => ({
                              ...sc,
                              objectives: sc.objectives.map((o, i) =>
                                i === oIdx
                                  ? {
                                      ...o,
                                      label: {
                                        id: e.target.value,
                                        en: e.target.value,
                                      },
                                    }
                                  : o,
                              ),
                            }))
                          }
                          className="h-7 bg-obsidian border-border text-xs"
                        />
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            updateCurrentScene((sc) => ({
                              ...sc,
                              objectives: sc.objectives.filter((_, i) => i !== oIdx),
                            }))
                          }
                          className="text-crimson-soft"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => handleToggleObjective(obj.id)}
                      className={cn(
                        "flex items-center gap-2 rounded px-1.5 py-1 text-left text-xs transition-colors hover:bg-obsidian/70",
                        checked
                          ? "text-emerald-300/85 line-through"
                          : "text-parchment/95",
                      )}
                    >
                      {checked ? (
                        <CheckSquare className="size-3.5 shrink-0 text-emerald-400" />
                      ) : (
                        <Square className="size-3.5 shrink-0 text-gold/70" />
                      )}
                      <span>{pickLocalized(obj.label, readerLocale)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scene Illustration Asset Picker (Only in Edit Mode) */}
          {editMode && (
            <div className="rounded-md border border-amber-500/35 bg-amber-500/10 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-amber-200">
                Ilustrasi Adegan &amp; Pin Interaktif — klik titik kosong untuk memasang pin baru, atau seret pin mana saja untuk menggeser posisinya!
              </p>
              <StoryAssetPicker
                kind="scene"
                value={sceneVisuals.illustration.imageUrl}
                onChange={(nextUrl) =>
                  updateCurrentVisuals((vis) => ({
                    ...vis,
                    illustration: { ...vis.illustration, imageUrl: nextUrl },
                  }))
                }
                userId={userId}
              />
            </div>
          )}

          {/* Storybook 16:9 Scene Illustration with Glowing / Typed Objective Pins */}
          <figure className="overflow-hidden rounded-lg border border-gold/35 bg-abyss shadow-xl space-y-0">
            <div
              ref={sceneImageContainerRef}
              onClick={handleSceneImageClick}
              className={cn(
                "relative aspect-[16/9] w-full overflow-hidden bg-abyss select-none",
                editMode && "cursor-crosshair",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sceneVisuals.illustration.imageUrl}
                alt={pickLocalized(sceneVisuals.illustration.title, readerLocale)}
                draggable={false}
                className="pointer-events-none size-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-abyss/90 via-abyss/30 to-transparent" />

              {/* "Tampilkan ke Pemain" Projector Button (All Players or Private Selection) */}
              <div
                className="absolute top-2.5 right-2.5 z-10"
                onClick={(e) => e.stopPropagation()}
              >
                <TargetedHandoutButton
                  players={handoutTargetPlayers}
                  isPending={
                    isProjecting && projectingKey === `scene:${currentScene.id}`
                  }
                  onProject={(targetUserIds) => {
                    const publicPins: PublicHandoutPin[] =
                      sceneVisuals.illustration.pins
                        .filter((pin) => resolvePinVisibleToPlayers(pin))
                        .map((pin) => {
                          const tr = currentScene.triggers.find(
                            (t) => t.id === pin.triggerId,
                          );
                          const rawSummary = tr?.npcQuote
                            ? pickLocalized(tr.npcQuote, readerLocale)
                            : tr?.contextHint
                              ? pickLocalized(tr.contextHint, readerLocale)
                              : "";
                          return {
                            id: pin.triggerId,
                            x: pin.x,
                            y: pin.y,
                            label: pickLocalized(pin.label, readerLocale),
                            pinType: pin.pinType ?? "location",
                            portraitUrl:
                              story.triggerPortraits[pin.triggerId] ?? null,
                            summary: sanitizePublicPinSummary(rawSummary),
                          };
                        });

                    handleProjectHandout({
                      key: `scene:${currentScene.id}`,
                      title: pickLocalized(
                        sceneVisuals.illustration.title,
                        readerLocale,
                      ),
                      subtitle: pickLocalized(
                        sceneVisuals.illustration.subtitle,
                        readerLocale,
                      ),
                      imageUrl: sceneVisuals.illustration.imageUrl,
                      kind: "scene",
                      targetUserIds,
                      pins: publicPins,
                    });
                  }}
                  className="border border-gold/60 bg-obsidian/90 text-gold-bright shadow-lg backdrop-blur-md hover:bg-gold hover:text-abyss font-semibold"
                />
              </div>

              {/* Clickable Objective Pins */}
              {sceneVisuals.illustration.pins.map((pin) => {
                const matchedTrigger = currentScene.triggers.find(
                  (tr) => tr.id === pin.triggerId,
                );
                if (!matchedTrigger && !editMode) return null;
                const pinLabel = pickLocalized(pin.label, readerLocale);
                const pMeta = MAP_PIN_TYPE_META[pin.pinType ?? "location"];
                const PinIcon = pin.pinType ? pMeta.icon : Sparkles;
                const isPinDragging = draggingScenePinId === pin.triggerId;

                return (
                  <button
                    key={pin.triggerId}
                    type="button"
                    onPointerDown={(e) =>
                      handleScenePinPointerDown(e, pin.triggerId)
                    }
                    onPointerMove={handleScenePinPointerMove}
                    onPointerUp={(e) =>
                      handleScenePinPointerUp(e, pin.triggerId, matchedTrigger)
                    }
                    onPointerCancel={(e) =>
                      handleScenePinPointerUp(e, pin.triggerId, matchedTrigger)
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (editMode || suppressNextSceneClickRef.current) return;
                      if (matchedTrigger) setDrawerTriggerId(matchedTrigger.id);
                    }}
                    style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    title={
                      editMode
                        ? `${pinLabel} — seret untuk geser, klik untuk edit Drawer`
                        : pinLabel
                    }
                    className={cn(
                      "group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none",
                      editMode && "touch-none cursor-grab active:cursor-grabbing",
                      isPinDragging ? "z-30 scale-115" : "z-10",
                    )}
                  >
                    <span className="relative flex size-7 items-center justify-center">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold/45" />
                      <span
                        className={cn(
                          "relative flex size-6 items-center justify-center rounded-full border-2 shadow-[0_0_16px_rgba(198,167,107,0.8)] transition-transform group-hover:scale-115",
                          pin.pinType
                            ? pMeta.badgeClass
                            : "border-gold-bright bg-obsidian/90 text-gold-bright group-hover:bg-gold group-hover:text-abyss",
                        )}
                      >
                        <PinIcon className="size-3" />
                      </span>
                      {!resolvePinVisibleToPlayers(pin) && (
                        <span
                          title="Khusus DM (tidak muncul di Handout pemain)"
                          className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full border border-amber-400/80 bg-abyss text-amber-300"
                        >
                          <Lock className="size-2" />
                        </span>
                      )}
                    </span>
                    <span className="mt-1 hidden sm:inline-block whitespace-nowrap rounded border border-gold/45 bg-abyss/90 px-2 py-0.5 text-[10px] font-medium text-gold-bright shadow backdrop-blur-xs group-hover:bg-gold group-hover:text-abyss">
                      {pinLabel}
                    </span>
                  </button>
                );
              })}

              <figcaption className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-xs sm:text-sm font-semibold text-gold-bright drop-shadow truncate">
                    {pickLocalized(sceneVisuals.illustration.title, readerLocale)}
                  </p>
                  <p className="hidden sm:block text-[11px] text-parchment/85 drop-shadow truncate">
                    {pickLocalized(sceneVisuals.illustration.subtitle, readerLocale)}
                  </p>
                </div>
              </figcaption>
            </div>

            {/* Quick Scene Pin Editor Bar when a pin is selected in Edit Mode */}
            {editMode && editingScenePin && (
              <div className="border-t border-gold/30 bg-obsidian px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
                <Input
                  value={pickLocalized(editingScenePin.label, readerLocale)}
                  onChange={(e) =>
                    updateCurrentVisuals((vis) => ({
                      ...vis,
                      illustration: {
                        ...vis.illustration,
                        pins: vis.illustration.pins.map((p) =>
                          p.triggerId === editingScenePin.triggerId
                            ? { ...p, label: { id: e.target.value, en: e.target.value } }
                            : p,
                        ),
                      },
                    }))
                  }
                  placeholder="Label Pin"
                  className="h-7 w-44 bg-abyss border-border text-xs"
                />
                <div className="w-36">
                  <FantasySelect
                    size="sm"
                    value={editingScenePin.pinType ?? "location"}
                    onValueChange={(v) => {
                      const nextType = v as MapPinType;
                      updateCurrentVisuals((vis) => ({
                        ...vis,
                        illustration: {
                          ...vis.illustration,
                          pins: vis.illustration.pins.map((p) =>
                            p.triggerId === editingScenePin.triggerId
                              ? {
                                  ...p,
                                  pinType: nextType,
                                  visibleToPlayers:
                                    defaultPinVisibleToPlayers(nextType),
                                }
                              : p,
                          ),
                        },
                      }));
                    }}
                    options={[
                      { value: "location", label: "Lokasi" },
                      { value: "npc", label: "NPC" },
                      { value: "trap", label: "Jebakan" },
                      { value: "loot", label: "Loot" },
                      { value: "combat", label: "Combat" },
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const currentlyPublic =
                      resolvePinVisibleToPlayers(editingScenePin);
                    updateCurrentVisuals((vis) => ({
                      ...vis,
                      illustration: {
                        ...vis.illustration,
                        pins: vis.illustration.pins.map((p) =>
                          p.triggerId === editingScenePin.triggerId
                            ? { ...p, visibleToPlayers: !currentlyPublic }
                            : p,
                        ),
                      },
                    }));
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    resolvePinVisibleToPlayers(editingScenePin)
                      ? "border-emerald-rpg/60 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-rpg/30"
                      : "border-amber-500/60 bg-amber-950/40 text-amber-200 hover:bg-amber-900/40",
                  )}
                >
                  {resolvePinVisibleToPlayers(editingScenePin) ? (
                    <>
                      <Eye className="size-3.5" /> Terlihat Pemain
                    </>
                  ) : (
                    <>
                      <Lock className="size-3.5" /> Khusus DM
                    </>
                  )}
                </button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    updateCurrentVisuals((vis) => ({
                      ...vis,
                      illustration: {
                        ...vis.illustration,
                        pins: vis.illustration.pins.filter(
                          (p) => p.triggerId !== editingScenePin.triggerId,
                        ),
                      },
                    }));
                    setEditingScenePinId(null);
                  }}
                  className="text-crimson-soft hover:bg-crimson-rpg/20 ml-auto"
                >
                  <Trash2 className="size-3" /> Hapus Pin
                </Button>
              </div>
            )}
          </figure>

          {/* Mode Edit: Existing Scene Items & Rewards List (Built-in + Custom) */}
          {editMode && (
            <div className="rounded-md border border-emerald-rpg/40 bg-abyss/80 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Gem className="size-3.5 text-emerald-300" />
                  <p className="text-xs font-semibold text-parchment">
                    Item &amp; Hadiah di Babak Ini (
                    {(sceneVisuals.inlineItems ?? []).length})
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    handleInsertInlineItem(
                      Math.max(0, currentScene.blocks.length - 1),
                    )
                  }
                  className="h-6 border-emerald-400/50 bg-obsidian text-emerald-300 hover:bg-emerald-500/15 text-[10px]"
                >
                  <Plus className="size-2.5" /> Tambah Item
                </Button>
              </div>

              {(sceneVisuals.inlineItems ?? []).length === 0 ? (
                <p className="text-[11px] text-ink-muted">
                  Belum ada kartu item pada babak ini. Klik &ldquo;Tambah Item&rdquo; atau &ldquo;+ Sisipkan Item&rdquo; di paragraf mana saja.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(sceneVisuals.inlineItems ?? []).map((it) => {
                    const iName = pickLocalized(it.name, readerLocale);
                    const iVisible = pickLocalized(
                      it.visibleDescription,
                      readerLocale,
                    );
                    const iDmNote = pickLocalized(it.dmNote, readerLocale);
                    return (
                      <div
                        key={it.id}
                        className="flex items-center gap-2.5 rounded-md border border-border bg-obsidian/90 p-2"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={it.imageUrl}
                          alt={iName}
                          className="size-10 shrink-0 rounded border border-gold/35 object-cover bg-abyss"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-parchment">
                            {iName}
                          </p>
                          <p className="truncate text-[10px] text-ink-muted">
                            {it.category ?? "gear"} · {it.rarity ?? "common"} ·
                            Paragraf #{it.afterBlockIndex + 1}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              setItemEditorDraft({
                                id: it.id,
                                afterBlockIndex: it.afterBlockIndex,
                                name: iName,
                                imageUrl: it.imageUrl,
                                category:
                                  it.category ??
                                  (it.rarity && it.rarity !== "common"
                                    ? "magic"
                                    : "gear"),
                                rarity: it.rarity ?? "common",
                                weight:
                                  typeof it.weight === "number" ? it.weight : 1,
                                visibleDescription: iVisible,
                                dmNote: iDmNote,
                              })
                            }
                            className="h-6 border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15 px-2 text-[10px]"
                          >
                            <Pencil className="size-2.5" /> Edit
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Hapus ${iName}`}
                            onClick={() =>
                              mutateStory(
                                (prev) => {
                                  const vis =
                                    prev.visuals[currentScene.id] ??
                                    sceneVisuals;
                                  return {
                                    ...prev,
                                    visuals: {
                                      ...prev.visuals,
                                      [currentScene.id]: {
                                        ...vis,
                                        inlineItems: (
                                          vis.inlineItems ?? []
                                        ).filter((x) => x.id !== it.id),
                                      },
                                    },
                                  };
                                },
                                { discrete: true },
                              )
                            }
                            className="h-6 w-6 text-crimson-soft hover:bg-crimson-rpg/20"
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Continuous Novel Flow (Live Editable when Mode Edit is ON) */}
          <div className="space-y-5">
            {currentScene.blocks.map((block, blockIdx) => {
              const segments = parseInteractiveText(
                pickLocalized(block.text, readerLocale),
                currentScene.triggers,
              );
              const portraitsAfterBlock = sceneVisuals.inlinePortraits.filter(
                (p) => p.afterBlockIndex === blockIdx,
              );
              const itemsAfterBlock = (sceneVisuals.inlineItems ?? []).filter(
                (it) => it.afterBlockIndex === blockIdx,
              );
              const companionsAfterBlock = (
                sceneVisuals.inlineCompanions ?? []
              ).filter((comp) => comp.afterBlockIndex === blockIdx);

              return (
                <div key={blockIdx} className="space-y-3.5">
                  {editMode ? (
                    <div className="rounded-md border border-border bg-abyss/80 p-3 space-y-2">
                      {/* Writing Toolkit Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ActionTooltip
                            title="Tipe Blok Paragraf"
                            content="Switch cepat antara teks Baca-Keras (gaya novel untuk dibacakan ke pemain) atau Catatan Rahasia DM (redup dengan label DM:)."
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateCurrentScene((sc) => ({
                                  ...sc,
                                  blocks: sc.blocks.map((b, i) =>
                                    i === blockIdx
                                      ? {
                                          ...b,
                                          kind:
                                            b.kind === "read_aloud"
                                              ? "dm_note"
                                              : "read_aloud",
                                        }
                                      : b,
                                  ),
                                }))
                              }
                              className={cn(
                                "inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors",
                                block.kind === "read_aloud"
                                  ? "bg-gold/20 text-gold-bright border border-gold/45 hover:bg-gold/30"
                                  : "bg-obsidian text-ink-secondary border border-border hover:border-gold/40 hover:text-parchment",
                              )}
                            >
                              {block.kind === "read_aloud" ? (
                                <>
                                  <BookOpen className="size-3" /> Baca-Keras
                                </>
                              ) : (
                                <>
                                  <Lock className="size-3" /> Catatan DM
                                </>
                              )}
                            </button>
                          </ActionTooltip>

                          <ActionTooltip
                            title="+ Tambah NPC Interaktif"
                            content="Menyisipkan kartu potret NPC + frasa underline di paragraf (bisa blok nama dulu), lalu langsung membuka Editor Drawer untuk isi avatar, dialog & cek skill."
                          >
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleInsertInteractiveNpc(blockIdx)}
                              className="h-6 border-sky-400/45 bg-obsidian text-sky-300 hover:bg-sky-500/15 text-[10px]"
                            >
                              <UserRound className="size-2.5" /> + Tambah NPC Interaktif
                            </Button>
                          </ActionTooltip>

                          <ActionTooltip
                            title="+ Pemicu Interaksi (Underline)"
                            content="Blok kata di kotak teks lalu klik untuk mengubahnya menjadi teks underline interaktif (atau sisipkan frasa baru) yang membuka Drawer saat diklik."
                          >
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleInsertUnderlineTrigger(blockIdx)}
                              className="h-6 border-gold/45 bg-obsidian text-gold-bright hover:bg-gold/15 text-[10px]"
                            >
                              <Sparkles className="size-2.5" /> + Pemicu Interaksi
                            </Button>
                          </ActionTooltip>

                          <ActionTooltip
                            title="+ Sisipkan Item / Artefak"
                            content="Buka modal Pilih / Edit Item (preset SRD/cerita atau atur sendiri nama, gambar, kategori, berat & deskripsi)."
                          >
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleInsertInlineItem(blockIdx)}
                              className="h-6 border-emerald-400/45 bg-obsidian text-emerald-300 hover:bg-emerald-500/15 text-[10px]"
                            >
                              <Gem className="size-2.5" /> + Sisipkan Item
                            </Button>
                          </ActionTooltip>

                          <ActionTooltip
                            title="+ Kartu Companion / Satwa"
                            content="Sisipkan kartu satwa/pendamping (mis. Serigala, Burung Hantu, Elang) yang bisa diberikan langsung sebagai Companion ke pemain."
                          >
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleInsertCompanionCard(blockIdx)}
                              className="h-6 border-teal-400/45 bg-obsidian text-teal-300 hover:bg-teal-500/15 text-[10px]"
                            >
                              <PawPrint className="size-2.5" /> + Kartu Companion
                            </Button>
                          </ActionTooltip>

                          <ActionTooltip
                            title="+ Paragraf Baru"
                            content="Selipkan blok teks Baca-Keras / Catatan DM baru tepat di bawah blok ini dalam 1 klik."
                          >
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                handleInsertParagraphAfter(blockIdx, block.kind)
                              }
                              className="h-6 border-amber-400/45 bg-obsidian text-amber-200 hover:bg-amber-500/15 text-[10px]"
                            >
                              <Plus className="size-2.5" /> + Paragraf
                            </Button>
                          </ActionTooltip>
                        </div>

                        <div className="flex items-center gap-1">
                          <ActionTooltip content="Geser paragraf ke atas">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              disabled={blockIdx === 0}
                              onClick={() =>
                                updateCurrentScene((sc) => {
                                  const next = [...sc.blocks];
                                  const [m] = next.splice(blockIdx, 1);
                                  if (m) next.splice(blockIdx - 1, 0, m);
                                  return { ...sc, blocks: next };
                                })
                              }
                            >
                              <ArrowUp className="size-3" />
                            </Button>
                          </ActionTooltip>
                          <ActionTooltip content="Geser paragraf ke bawah">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              disabled={blockIdx >= currentScene.blocks.length - 1}
                              onClick={() =>
                                updateCurrentScene((sc) => {
                                  const next = [...sc.blocks];
                                  const [m] = next.splice(blockIdx, 1);
                                  if (m) next.splice(blockIdx + 1, 0, m);
                                  return { ...sc, blocks: next };
                                })
                              }
                            >
                              <ArrowDown className="size-3" />
                            </Button>
                          </ActionTooltip>
                          <ActionTooltip content="Hapus paragraf ini">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              disabled={currentScene.blocks.length <= 1}
                              onClick={() =>
                                updateCurrentScene((sc) => ({
                                  ...sc,
                                  blocks: sc.blocks.filter((_, i) => i !== blockIdx),
                                }))
                              }
                              className="text-crimson-soft"
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </ActionTooltip>
                        </div>
                      </div>

                      <Textarea
                        ref={(el) => {
                          textareaRefs.current[blockIdx] = el;
                        }}
                        rows={4}
                        value={pickLocalized(block.text, readerLocale)}
                        onChange={(e) =>
                          updateCurrentScene((sc) => ({
                            ...sc,
                            blocks: sc.blocks.map((b, i) =>
                              i === blockIdx
                                ? {
                                    ...b,
                                    text: {
                                      id: e.target.value,
                                      en: e.target.value,
                                    },
                                  }
                                : b,
                            ),
                          }))
                        }
                        className="bg-obsidian border-border text-xs leading-relaxed"
                      />

                      {/* Live clickable preview of underlined triggers in this paragraph */}
                      {segments.some((s) => s.type === "trigger") && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                          <span className="text-ink-muted">Edit Pemicu:</span>
                          {segments
                            .filter((s): s is Extract<typeof s, { type: "trigger" }> => s.type === "trigger")
                            .map((s, sIdx) => (
                              <button
                                key={`${s.trigger.id}-${sIdx}`}
                                type="button"
                                onClick={() => setDrawerTriggerId(s.trigger.id)}
                                className="rounded border border-gold/40 bg-gold/10 px-2 py-0.5 text-gold-bright hover:bg-gold hover:text-abyss font-medium"
                              >
                                <Pencil className="mr-1 inline size-2.5" />
                                {s.label}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  ) : block.kind === "read_aloud" ? (
                    <p className="border-l-2 border-gold/60 pl-4 font-serif text-[16px] sm:text-[17px] leading-[1.88] text-parchment">
                      {segments.map((seg, segIdx) => {
                        if (seg.type === "text") {
                          return <span key={segIdx}>{seg.text}</span>;
                        }
                        return (
                          <button
                            key={segIdx}
                            type="button"
                            onClick={() => setDrawerTriggerId(seg.trigger.id)}
                            className="inline cursor-pointer font-serif font-medium text-gold-bright underline decoration-gold decoration-2 underline-offset-4 transition-colors hover:text-parchment hover:decoration-gold-bright focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-xs"
                          >
                            {seg.label}
                          </button>
                        );
                      })}
                    </p>
                  ) : (
                    <p className="pl-4 text-xs sm:text-[13.5px] leading-relaxed text-ink-secondary">
                      <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-gold/85">
                        DM:
                      </span>
                      {segments.map((seg, segIdx) => {
                        if (seg.type === "text") {
                          return <span key={segIdx}>{seg.text}</span>;
                        }
                        return (
                          <button
                            key={segIdx}
                            type="button"
                            onClick={() => setDrawerTriggerId(seg.trigger.id)}
                            className="inline cursor-pointer font-medium text-gold-bright underline decoration-gold decoration-2 underline-offset-4 transition-colors hover:text-parchment hover:decoration-gold-bright focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gold rounded-xs"
                          >
                            {seg.label}
                          </button>
                        );
                      })}
                    </p>
                  )}

                  {/* Inline NPC / Monster Portrait Cards */}
                  {portraitsAfterBlock.length > 0 && (
                    <div
                      className={cn(
                        "grid gap-2.5 pl-0 sm:pl-4",
                        portraitsAfterBlock.length > 1
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1",
                      )}
                    >
                      {portraitsAfterBlock.map((card) => {
                        const cardName = pickLocalized(card.name, readerLocale);
                        const cardRole = pickLocalized(card.role, readerLocale);
                        const projKey = `portrait:${currentScene.id}:${card.triggerId}`;

                        return (
                          <div
                            key={card.triggerId}
                            className={cn(
                              "rounded-lg border p-2.5 space-y-2 transition-colors",
                              card.kind === "monster"
                                ? "border-crimson-rpg/45 bg-gradient-to-r from-[#231418] to-abyss/90"
                                : "border-gold/30 bg-gradient-to-r from-[#1e1b14] to-abyss/90",
                            )}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => setDrawerTriggerId(card.triggerId)}
                                className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={card.imageUrl}
                                  alt={cardName}
                                  className="size-14 shrink-0 rounded-md border border-gold/40 object-cover shadow"
                                />
                                <div className="min-w-0">
                                  <span
                                    className={cn(
                                      "inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                                      card.kind === "monster"
                                        ? "bg-crimson-rpg/35 text-red-200"
                                        : "bg-gold/15 text-gold",
                                    )}
                                  >
                                    {card.kind === "monster" ? "Monster / Boss" : "NPC"}
                                  </span>
                                  <p className="mt-0.5 truncate font-display text-sm font-semibold text-parchment hover:text-gold-bright">
                                    {cardName}
                                  </p>
                                  <p className="truncate text-[11px] text-ink-muted">
                                    {cardRole}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <TargetedHandoutButton
                                  players={handoutTargetPlayers}
                                  isPending={
                                    isProjecting && projectingKey === projKey
                                  }
                                  iconOnly
                                  label={`Tampilkan potret ${cardName} ke pemain`}
                                  onProject={(targetUserIds) =>
                                    handleProjectHandout({
                                      key: projKey,
                                      title: cardName,
                                      subtitle: cardRole,
                                      imageUrl: card.imageUrl,
                                      kind: "portrait",
                                      targetUserIds,
                                    })
                                  }
                                  className="inline-flex size-7 items-center justify-center rounded border border-gold/40 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss"
                                />
                                {editMode && (
                                  <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    onClick={() =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlinePortraits: vis.inlinePortraits.filter(
                                          (p) => p.triggerId !== card.triggerId,
                                        ),
                                      }))
                                    }
                                    className="text-crimson-soft"
                                  >
                                    <Trash2 className="size-3" />
                                  </Button>
                                )}
                              </div>
                            </div>

                            {editMode && (
                              <div className="space-y-1.5 border-t border-border/60 pt-2">
                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  <Input
                                    value={cardName}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlinePortraits: vis.inlinePortraits.map(
                                          (p) =>
                                            p.triggerId === card.triggerId
                                              ? {
                                                  ...p,
                                                  name: {
                                                    id: e.target.value,
                                                    en: e.target.value,
                                                  },
                                                }
                                              : p,
                                        ),
                                      }))
                                    }
                                    placeholder="Nama NPC / Monster"
                                    className="h-7 bg-obsidian border-border text-xs"
                                  />
                                  <Input
                                    value={cardRole}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlinePortraits: vis.inlinePortraits.map(
                                          (p) =>
                                            p.triggerId === card.triggerId
                                              ? {
                                                  ...p,
                                                  role: {
                                                    id: e.target.value,
                                                    en: e.target.value,
                                                  },
                                                }
                                              : p,
                                        ),
                                      }))
                                    }
                                    placeholder="Peran Singkat"
                                    className="h-7 bg-obsidian border-border text-xs"
                                  />
                                </div>
                                <StoryAssetPicker
                                  kind="portrait"
                                  value={card.imageUrl}
                                  onChange={(nextUrl) =>
                                    mutateStory((prev) => {
                                      const vis = prev.visuals[currentScene.id];
                                      return {
                                        ...prev,
                                        triggerPortraits: {
                                          ...prev.triggerPortraits,
                                          [card.triggerId]: nextUrl,
                                        },
                                        visuals: vis
                                          ? {
                                              ...prev.visuals,
                                              [currentScene.id]: {
                                                ...vis,
                                                inlinePortraits:
                                                  vis.inlinePortraits.map((p) =>
                                                    p.triggerId ===
                                                    card.triggerId
                                                      ? { ...p, imageUrl: nextUrl }
                                                      : p,
                                                  ),
                                              },
                                            }
                                          : prev.visuals,
                                      };
                                    })
                                  }
                                  userId={userId}
                                  compact
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Key Item & Artifact Cards */}
                  {itemsAfterBlock.length > 0 && (
                    <div className="space-y-2.5 pl-0 sm:pl-4">
                      {itemsAfterBlock.map((itemCard) => {
                        const itemName = pickLocalized(itemCard.name, readerLocale);
                        const visibleDesc = pickLocalized(
                          itemCard.visibleDescription,
                          readerLocale,
                        );
                        const dmNote = pickLocalized(itemCard.dmNote, readerLocale);
                        const rarityMeta =
                          RARITY_STYLES[itemCard.rarity] ?? RARITY_STYLES.common;
                        const projKey = `item:${currentScene.id}:${itemCard.id}`;

                        return (
                          <div
                            key={itemCard.id}
                            className="rounded-lg border border-gold/40 bg-gradient-to-r from-[#211b10] via-abyss/95 to-[#131822] p-3 shadow-md space-y-2"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  if (editMode) {
                                    setItemEditorDraft({
                                      id: itemCard.id,
                                      afterBlockIndex: itemCard.afterBlockIndex,
                                      name: itemName,
                                      imageUrl: itemCard.imageUrl,
                                      category:
                                        itemCard.category ??
                                        (itemCard.rarity && itemCard.rarity !== "common"
                                          ? "magic"
                                          : "gear"),
                                      rarity: itemCard.rarity ?? "common",
                                      weight:
                                        typeof itemCard.weight === "number"
                                          ? itemCard.weight
                                          : 1,
                                      visibleDescription: visibleDesc,
                                      dmNote,
                                    });
                                    return;
                                  }
                                  if (itemCard.triggerId) {
                                    setDrawerTriggerId(itemCard.triggerId);
                                  }
                                }}
                                className="flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={itemCard.imageUrl}
                                  alt={itemName}
                                  className="size-16 shrink-0 rounded-md border border-gold/50 object-cover shadow-md"
                                />
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 rounded bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-gold-bright">
                                      <Gem className="size-2.5" /> Item &amp; Artefak
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="border-border text-[9px] uppercase py-0 text-ink-secondary"
                                    >
                                      {itemCard.category ?? "gear"}
                                    </Badge>
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        "text-[9px] uppercase py-0",
                                        rarityMeta.className,
                                      )}
                                    >
                                      {rarityMeta.label}
                                    </Badge>
                                    {typeof itemCard.weight === "number" && (
                                      <span className="font-mono text-[10px] text-ink-muted">
                                        {itemCard.weight} lb
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-display text-sm font-semibold text-gold-bright">
                                    {itemName}
                                  </p>
                                  <p className="text-[11.5px] leading-snug text-parchment/90">
                                    {visibleDesc}
                                  </p>
                                  <p className="text-[11px] leading-snug text-amber-300/85">
                                    <Lock className="mr-1 inline size-2.5" />
                                    {dmNote}
                                  </p>
                                </div>
                              </button>

                              <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                                <TargetedHandoutButton
                                  players={handoutTargetPlayers}
                                  isPending={
                                    isProjecting && projectingKey === projKey
                                  }
                                  label="Tampilkan ke Pemain"
                                  onProject={(targetUserIds) =>
                                    handleProjectHandout({
                                      key: projKey,
                                      title: itemName,
                                      subtitle: visibleDesc,
                                      imageUrl: itemCard.imageUrl,
                                      kind: "item",
                                      targetUserIds,
                                    })
                                  }
                                  className="border-gold/50 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss font-semibold"
                                />
                                {playerMembers.length > 0 && (
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        type="button"
                                        size="xs"
                                        disabled={isGrantingItem}
                                        className="bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold"
                                      >
                                        <Gift className="size-3" /> Berikan ke…
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="w-56 border-border bg-popover text-parchment"
                                    >
                                      <DropdownMenuLabel className="text-[10px] uppercase text-ink-muted">
                                        Masukkan ke Inventory ({itemCard.category ?? "gear"})
                                      </DropdownMenuLabel>
                                      <DropdownMenuItem
                                        onClick={() =>
                                          handleGrantNpcItem({
                                            itemName,
                                            quantity: 1,
                                            category:
                                              itemCard.category ??
                                              (itemCard.rarity && itemCard.rarity !== "common"
                                                ? "magic"
                                                : "gear"),
                                            rarity: itemCard.rarity ?? "common",
                                            weight:
                                              typeof itemCard.weight === "number"
                                                ? itemCard.weight
                                                : 1,
                                            description: visibleDesc,
                                            giverName: pickLocalized(
                                              currentScene.locationName,
                                              readerLocale,
                                            ),
                                            targetMode: "all",
                                          })
                                        }
                                        className="gap-2 cursor-pointer font-semibold text-gold-bright"
                                      >
                                        <Users className="size-3.5" /> Semua Party ({playerMembers.length})
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      {playerMembers.map((pm) => (
                                        <DropdownMenuItem
                                          key={pm.userId}
                                          onClick={() =>
                                            handleGrantNpcItem({
                                              itemName,
                                              quantity: 1,
                                              category:
                                                itemCard.category ??
                                                (itemCard.rarity && itemCard.rarity !== "common"
                                                  ? "magic"
                                                  : "gear"),
                                              rarity: itemCard.rarity ?? "common",
                                              weight:
                                                typeof itemCard.weight === "number"
                                                  ? itemCard.weight
                                                  : 1,
                                              description: visibleDesc,
                                              giverName: pickLocalized(
                                                currentScene.locationName,
                                                readerLocale,
                                              ),
                                              targetMode: "single",
                                              targetUserId: pm.userId,
                                            })
                                          }
                                          className="gap-2 cursor-pointer text-xs"
                                        >
                                          <Gift className="size-3.5 text-emerald-soft" />
                                          <span className="truncate">
                                            {pm.character?.name ?? pm.displayName}
                                          </span>
                                        </DropdownMenuItem>
                                      ))}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                )}
                                {editMode && (
                                  <>
                                    <Button
                                      type="button"
                                      size="xs"
                                      variant="outline"
                                      onClick={() =>
                                        setItemEditorDraft({
                                          id: itemCard.id,
                                          afterBlockIndex: itemCard.afterBlockIndex,
                                          name: itemName,
                                          imageUrl: itemCard.imageUrl,
                                          category:
                                            itemCard.category ??
                                            (itemCard.rarity && itemCard.rarity !== "common"
                                              ? "magic"
                                              : "gear"),
                                          rarity: itemCard.rarity ?? "common",
                                          weight:
                                            typeof itemCard.weight === "number"
                                              ? itemCard.weight
                                              : 1,
                                          visibleDescription: visibleDesc,
                                          dmNote,
                                        })
                                      }
                                      className="border-gold/45 bg-obsidian text-gold-bright hover:bg-gold/15"
                                    >
                                      <Pencil className="size-3" /> Edit
                                    </Button>
                                    <Button
                                      type="button"
                                      size="icon-xs"
                                      variant="ghost"
                                      onClick={() =>
                                        mutateStory(
                                          (prev) => {
                                            const vis =
                                              prev.visuals[currentScene.id] ?? sceneVisuals;
                                            return {
                                              ...prev,
                                              visuals: {
                                                ...prev.visuals,
                                                [currentScene.id]: {
                                                  ...vis,
                                                  inlineItems: (vis.inlineItems ?? []).filter(
                                                    (it) => it.id !== itemCard.id,
                                                  ),
                                                },
                                              },
                                            };
                                          },
                                          { discrete: true },
                                        )
                                      }
                                      className="text-crimson-soft"
                                    >
                                      <Trash2 className="size-3" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>

                            {editMode && (
                              <div className="space-y-2 border-t border-border/60 pt-2">
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <Input
                                    value={itemName}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map((it) =>
                                          it.id === itemCard.id
                                            ? {
                                                ...it,
                                                name: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : it,
                                        ),
                                      }))
                                    }
                                    placeholder="Nama Item"
                                    className="h-7 bg-obsidian border-border text-xs"
                                  />
                                  <StoryAssetPicker
                                    kind="item"
                                    value={itemCard.imageUrl}
                                    onChange={(nextUrl) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map((it) =>
                                          it.id === itemCard.id
                                            ? { ...it, imageUrl: nextUrl }
                                            : it,
                                        ),
                                      }))
                                    }
                                    userId={userId}
                                    compact
                                  />
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <Input
                                    value={visibleDesc}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map((it) =>
                                          it.id === itemCard.id
                                            ? {
                                                ...it,
                                                visibleDescription: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : it,
                                        ),
                                      }))
                                    }
                                    placeholder="Deskripsi luar (aman dilihat pemain)"
                                    className="h-7 bg-obsidian border-border text-xs"
                                  />
                                  <Input
                                    value={dmNote}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineItems: (vis.inlineItems ?? []).map((it) =>
                                          it.id === itemCard.id
                                            ? {
                                                ...it,
                                                dmNote: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : it,
                                        ),
                                      }))
                                    }
                                    placeholder="Catatan rahasia khusus DM"
                                    className="h-7 bg-obsidian border-amber-500/35 text-xs"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Companion / Animal Cards (DM can present or grant live to Player's Avatar HUD) */}
                  {companionsAfterBlock.length > 0 && (
                    <div className="space-y-2.5">
                      {companionsAfterBlock.map((comp) => {
                        const compName = pickLocalized(comp.name, readerLocale);
                        const compDesc = pickLocalized(
                          comp.description,
                          readerLocale,
                        );
                        return (
                          <div
                            key={comp.id}
                            className="rounded-md border border-emerald-rpg/45 bg-gradient-to-r from-[#0f241c] via-abyss/90 to-obsidian p-3 space-y-2"
                          >
                            <div className="flex flex-wrap items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={comp.imageUrl}
                                alt={compName}
                                className="size-14 shrink-0 rounded-md border border-emerald-rpg/50 object-cover bg-obsidian"
                              />
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 font-display text-sm font-semibold text-parchment">
                                    <PawPrint className="size-3.5 shrink-0 text-emerald-300" /> {compName}
                                  </span>
                                  <Badge className="bg-emerald-rpg/20 text-emerald-300 border border-emerald-rpg/40 text-[9px]">
                                    Companion · {comp.species}
                                  </Badge>
                                </div>
                                <p className="font-mono text-[10px] text-emerald-soft">
                                  {comp.statsSummary}
                                </p>
                                <p className="text-[11px] text-ink-secondary">
                                  {compDesc}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <TargetedHandoutButton
                                  players={handoutTargetPlayers}
                                  isPending={
                                    isProjecting &&
                                    projectingKey === `comp:${comp.id}`
                                  }
                                  label="Tampilkan"
                                  onProject={(targetUserIds) =>
                                    handleProjectHandout({
                                      key: `comp:${comp.id}`,
                                      title: compName,
                                      subtitle: `${comp.species} · ${compDesc}`,
                                      imageUrl: comp.imageUrl,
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
                                      {isGrantingCompanion ? (
                                        <Loader2 className="size-3 animate-spin" />
                                      ) : (
                                        <PawPrint className="size-3" />
                                      )}
                                      Berikan sebagai Companion
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className="border-gold/40 bg-obsidian text-parchment"
                                  >
                                    <DropdownMenuLabel className="text-[10px] text-emerald-300">
                                      Berikan {compName} ke Pemain:
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator className="bg-border" />
                                    {playerMembers.map((m) => (
                                      <DropdownMenuItem
                                        key={m.userId}
                                        onClick={() =>
                                          handleGrantCompanion({
                                            companionName: compName,
                                            species: comp.species,
                                            statsSummary: comp.statsSummary,
                                            description: compDesc,
                                            targetUserId: m.userId,
                                          })
                                        }
                                      >
                                        {m.character?.name ?? m.displayName}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                                {editMode && (
                                  <Button
                                    type="button"
                                    size="icon-xs"
                                    variant="ghost"
                                    onClick={() =>
                                      mutateStory(
                                        (prev) => {
                                          const vis =
                                            prev.visuals[currentScene.id] ??
                                            sceneVisuals;
                                          return {
                                            ...prev,
                                            visuals: {
                                              ...prev.visuals,
                                              [currentScene.id]: {
                                                ...vis,
                                                inlineCompanions: (
                                                  vis.inlineCompanions ?? []
                                                ).filter(
                                                  (x) => x.id !== comp.id,
                                                ),
                                              },
                                            },
                                          };
                                        },
                                        { discrete: true },
                                      )
                                    }
                                    className="text-crimson-soft"
                                  >
                                    <Trash2 className="size-3" />
                                  </Button>
                                )}
                              </div>
                            </div>

                            {editMode && (
                              <div className="space-y-2 border-t border-border/60 pt-2">
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                  <FantasySelect
                                    size="sm"
                                    value={comp.presetId ?? "custom"}
                                    onValueChange={(val) => {
                                      const preset = COMPANION_PRESETS.find(
                                        (p) => p.id === val,
                                      );
                                      if (!preset) return;
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineCompanions: (
                                          vis.inlineCompanions ?? []
                                        ).map((x) =>
                                          x.id === comp.id
                                            ? {
                                                ...x,
                                                presetId: preset.id,
                                                name: {
                                                  id: preset.name,
                                                  en: preset.name,
                                                },
                                                species: preset.species,
                                                statsSummary:
                                                  preset.statsSummary,
                                                description: {
                                                  id: preset.description,
                                                  en: preset.description,
                                                },
                                                imageUrl: preset.imageUrl,
                                              }
                                            : x,
                                        ),
                                      }));
                                    }}
                                    options={[
                                      { value: "custom", label: "Kustom" },
                                      ...COMPANION_PRESETS.map((p) => ({
                                        value: p.id,
                                        label: `Preset: ${p.name}`,
                                      })),
                                    ]}
                                  />
                                  <Input
                                    value={compName}
                                    onChange={(e) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineCompanions: (
                                          vis.inlineCompanions ?? []
                                        ).map((x) =>
                                          x.id === comp.id
                                            ? {
                                                ...x,
                                                name: {
                                                  id: e.target.value,
                                                  en: e.target.value,
                                                },
                                              }
                                            : x,
                                        ),
                                      }))
                                    }
                                    placeholder="Nama Companion"
                                    className="h-7 bg-obsidian border-border text-xs"
                                  />
                                  <StoryAssetPicker
                                    kind="monster"
                                    value={comp.imageUrl}
                                    onChange={(nextUrl) =>
                                      updateCurrentVisuals((vis) => ({
                                        ...vis,
                                        inlineCompanions: (
                                          vis.inlineCompanions ?? []
                                        ).map((x) =>
                                          x.id === comp.id
                                            ? { ...x, imageUrl: nextUrl }
                                            : x,
                                        ),
                                      }))
                                    }
                                    userId={userId}
                                    compact
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Edit Mode Quick Add Controls (Paragraph, Portrait Card, Item Card) */}
            {editMode && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-gold/40 bg-abyss/60 p-3">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    const nextBlock: StoryBlock = {
                      kind: "read_aloud",
                      text: {
                        id: "Tulis paragraf lanjutan narasi novel di sini...",
                        en: "Write the next narrative paragraph here...",
                      },
                    };
                    updateCurrentScene((sc) => ({
                      ...sc,
                      blocks: [...sc.blocks, nextBlock],
                    }));
                  }}
                  className="border-gold/40 bg-obsidian text-gold-bright"
                >
                  <Plus className="size-3" /> Paragraf Novel
                </Button>

                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    handleInsertInteractiveNpc(
                      Math.max(0, currentScene.blocks.length - 1),
                    )
                  }
                  className="border-sky-400/40 bg-obsidian text-sky-300"
                >
                  <UserRound className="size-3" /> + Tambah NPC Interaktif
                </Button>

                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    handleInsertInlineItem(
                      Math.max(0, currentScene.blocks.length - 1),
                    )
                  }
                  className="border-emerald-400/40 bg-obsidian text-emerald-300"
                >
                  <Gem className="size-3" /> + Kartu Item / Hadiah
                </Button>

                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    handleInsertCompanionCard(
                      Math.max(0, currentScene.blocks.length - 1),
                    )
                  }
                  className="border-teal-400/40 bg-obsidian text-teal-300"
                >
                  <PawPrint className="size-3" /> + Kartu Companion / Satwa
                </Button>
              </div>
            )}
          </div>

          {/* Linked Encounter Bar */}
          {currentScene.linkedEncounterName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-crimson-rpg/40 bg-crimson-rpg/10 px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 text-parchment min-w-0">
                <Swords className="size-4 shrink-0 text-crimson-soft" />
                <span className="truncate">
                  Encounter Babak:{" "}
                  <strong className="text-gold-bright">
                    {pickLocalized(currentScene.linkedEncounterName, readerLocale)}
                  </strong>
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {playerMembers.length > 0 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={isSendingCheck}
                    onClick={handleSendInitiativeCheck}
                    className="border-gold/50 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss font-semibold"
                  >
                    {isSendingCheck && sendingActionId === "__initiative__" ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Dices className="size-3" />
                    )}
                    Cek Initiative Party
                  </Button>
                )}
                <Button
                  asChild
                  size="xs"
                  className="bg-crimson-rpg text-parchment hover:bg-crimson-rpg/90 shrink-0"
                >
                  <Link href="/combat">Buka Combat</Link>
                </Button>
              </div>
            </div>
          )}

          {/* Chapter Footer Pagination */}
          <footer className="flex items-center justify-between gap-3 border-t border-border/80 pt-5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={safeSceneIndex === 0}
              onClick={() => handleSelectScene(safeSceneIndex - 1)}
              className="border-border bg-abyss text-parchment disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
              {safeSceneIndex > 0
                ? pickLocalized(
                    story.scenes[safeSceneIndex - 1]!.actTitle,
                    readerLocale,
                  )
                : "Awal"}
            </Button>

            <span className="font-mono text-[11px] text-ink-muted">
              {safeSceneIndex + 1} / {story.scenes.length}
            </span>

            <Button
              type="button"
              size="sm"
              disabled={safeSceneIndex >= story.scenes.length - 1}
              onClick={() => handleSelectScene(safeSceneIndex + 1)}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright disabled:opacity-40"
            >
              {safeSceneIndex < story.scenes.length - 1
                ? pickLocalized(
                    story.scenes[safeSceneIndex + 1]!.actTitle,
                    readerLocale,
                  )
                : "Tamat"}
              <ChevronRight className="size-4" />
            </Button>
          </footer>
        </div>
      </article>

      {/* 4. Right Slide-Over Drawer: Live Play View OR Full Interaction Form Editor */}
      <Sheet
        open={Boolean(drawerTrigger)}
        onOpenChange={(open) => {
          if (!open) setDrawerTriggerId(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-md border-l border-gold/35 bg-obsidian p-4 sm:p-5 text-parchment overflow-y-auto"
        >
          {drawerTrigger && drawerTriggerMatch && (
            <div className="space-y-4">
              {editMode ? (
                <>
                  <SheetHeader className="text-left pr-6">
                    <SheetTitle className="font-display text-lg text-gold-bright">
                      Editor Interaksi Drawer
                    </SheetTitle>
                    <SheetDescription className="text-xs text-ink-secondary">
                      Semua perubahan langsung diterapkan ke cerita — klik Simpan di header saat selesai.
                    </SheetDescription>
                  </SheetHeader>
                  {(() => {
                    const linkedScenePin =
                      story.visuals[drawerTriggerMatch.sceneId]?.illustration.pins.find(
                        (p) => p.triggerId === drawerTrigger.id,
                      ) ?? null;
                    const linkedMapPin =
                      story.mapPins.find((p) => p.triggerId === drawerTrigger.id) ?? null;
                    if (!linkedScenePin && !linkedMapPin) return null;
                    const isPublic = linkedScenePin
                      ? resolvePinVisibleToPlayers(linkedScenePin)
                      : resolvePinVisibleToPlayers(linkedMapPin!);

                    return (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-abyss/80 px-3 py-2 text-xs">
                        <div>
                          <p className="font-semibold text-parchment">
                            Visibilitas Pin di Handout Pemain
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {isPublic
                              ? "Pin ini tampil ke pemain saat adegan/peta diproyeksikan."
                              : "Tersembunyi khusus DM (tidak terlihat pemain)."}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nextPublic = !isPublic;
                            mutateStory((prev) => {
                              const scVis = prev.visuals[drawerTriggerMatch.sceneId];
                              return {
                                ...prev,
                                mapPins: prev.mapPins.map((mp) =>
                                  mp.triggerId === drawerTrigger.id
                                    ? { ...mp, isDmOnly: !nextPublic }
                                    : mp,
                                ),
                                visuals: scVis
                                  ? {
                                      ...prev.visuals,
                                      [drawerTriggerMatch.sceneId]: {
                                        ...scVis,
                                        illustration: {
                                          ...scVis.illustration,
                                          pins: scVis.illustration.pins.map((sp) =>
                                            sp.triggerId === drawerTrigger.id
                                              ? { ...sp, visibleToPlayers: nextPublic }
                                              : sp,
                                          ),
                                        },
                                      },
                                    }
                                  : prev.visuals,
                              };
                            });
                          }}
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            isPublic
                              ? "border-emerald-rpg/60 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-rpg/30"
                              : "border-amber-500/60 bg-amber-950/40 text-amber-200 hover:bg-amber-900/40",
                          )}
                        >
                          {isPublic ? (
                            <>
                              <Eye className="size-3.5" /> Terlihat Pemain
                            </>
                          ) : (
                            <>
                              <Lock className="size-3.5" /> Khusus DM
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })()}
                  <StoryTriggerEditor
                    trigger={drawerTrigger}
                    portraitUrl={story.triggerPortraits[drawerTrigger.id] ?? ""}
                    locale={readerLocale}
                    userId={userId}
                    onChange={(nextTrigger) => {
                      mutateStory((prev) => {
                        const scVis = prev.visuals[drawerTriggerMatch.sceneId];
                        return {
                          ...prev,
                          scenes: prev.scenes.map((sc) =>
                            sc.id === drawerTriggerMatch.sceneId
                              ? {
                                  ...sc,
                                  triggers: sc.triggers.map((t) =>
                                    t.id === drawerTrigger.id ? nextTrigger : t,
                                  ),
                                }
                              : sc,
                          ),
                          visuals: scVis
                            ? {
                                ...prev.visuals,
                                [drawerTriggerMatch.sceneId]: {
                                  ...scVis,
                                  inlinePortraits: scVis.inlinePortraits.map((p) =>
                                    p.triggerId === drawerTrigger.id
                                      ? {
                                          ...p,
                                          name: nextTrigger.phrase,
                                          kind:
                                            nextTrigger.category === "boss"
                                              ? "monster"
                                              : p.kind,
                                        }
                                      : p,
                                  ),
                                },
                              }
                            : prev.visuals,
                        };
                      });
                    }}
                    onChangePortrait={(nextUrl) => {
                      mutateStory((prev) => {
                        const scVis = prev.visuals[drawerTriggerMatch.sceneId];
                        return {
                          ...prev,
                          triggerPortraits: {
                            ...prev.triggerPortraits,
                            [drawerTrigger.id]: nextUrl,
                          },
                          visuals: scVis
                            ? {
                                ...prev.visuals,
                                [drawerTriggerMatch.sceneId]: {
                                  ...scVis,
                                  inlinePortraits: scVis.inlinePortraits.map((p) =>
                                    p.triggerId === drawerTrigger.id
                                      ? { ...p, imageUrl: nextUrl }
                                      : p,
                                  ),
                                },
                              }
                            : prev.visuals,
                        };
                      });
                    }}
                    onDeleteTrigger={() => {
                      mutateStory((prev) => ({
                        ...prev,
                        scenes: prev.scenes.map((sc) =>
                          sc.id === drawerTriggerMatch.sceneId
                            ? {
                                ...sc,
                                triggers: sc.triggers.filter(
                                  (t) => t.id !== drawerTrigger.id,
                                ),
                              }
                            : sc,
                        ),
                      }));
                      setDrawerTriggerId(null);
                    }}
                  />
                </>
              ) : (
                <>
                  <SheetHeader className="space-y-1.5 text-left pr-6">
                    <div className="flex items-start gap-3">
                      {story.triggerPortraits[drawerTrigger.id] && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={story.triggerPortraits[drawerTrigger.id]}
                          alt={pickLocalized(drawerTrigger.phrase, readerLocale)}
                          className="size-16 shrink-0 rounded-md border border-gold/45 object-cover shadow-md"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <Badge
                          variant="outline"
                          className={cn(
                            "w-fit text-[10px] uppercase",
                            TRIGGER_CATEGORY_META[drawerTrigger.category].className,
                          )}
                        >
                          {readerLocale === "en"
                            ? TRIGGER_CATEGORY_META[drawerTrigger.category].en
                            : TRIGGER_CATEGORY_META[drawerTrigger.category].id}
                        </Badge>
                        <SheetTitle className="font-display text-xl text-gold-bright leading-tight">
                          {pickLocalized(drawerTrigger.phrase, readerLocale)}
                        </SheetTitle>
                      </div>
                    </div>
                    <SheetDescription className="text-xs text-ink-secondary">
                      {pickLocalized(drawerTrigger.contextHint, readerLocale)}
                    </SheetDescription>
                    {story.triggerPortraits[drawerTrigger.id] && (
                      <div className="pt-1">
                        <TargetedHandoutButton
                          players={handoutTargetPlayers}
                          isPending={
                            isProjecting &&
                            projectingKey === `drawer:${drawerTrigger.id}`
                          }
                          align="start"
                          onProject={(targetUserIds) =>
                            handleProjectHandout({
                              key: `drawer:${drawerTrigger.id}`,
                              title: pickLocalized(drawerTrigger.phrase, readerLocale),
                              subtitle: pickLocalized(
                                currentScene.locationName,
                                readerLocale,
                              ),
                              imageUrl: story.triggerPortraits[drawerTrigger.id]!,
                              kind: story.triggerPortraits[drawerTrigger.id]!.startsWith(
                                "/items/",
                              )
                                ? "item"
                                : "portrait",
                              targetUserIds,
                            })
                          }
                          className="border-gold/45 bg-abyss text-gold-bright hover:bg-gold hover:text-abyss"
                        />
                      </div>
                    )}
                  </SheetHeader>

                  {drawerTrigger.npcQuote && (
                    <blockquote className="flex items-start gap-2 rounded-md border-l-2 border-gold bg-abyss/80 px-3 py-2 text-xs italic text-parchment">
                      <MessageSquareQuote className="mt-0.5 size-3.5 shrink-0 text-gold" />
                      <span>{pickLocalized(drawerTrigger.npcQuote, readerLocale)}</span>
                    </blockquote>
                  )}

                  {/* Compact Target Player & Secret DC Bar */}
                  <div className="rounded-md border border-border bg-abyss/80 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary shrink-0">
                        <Users className="size-3.5 text-gold" /> Kirim ke:
                      </span>
                      <div className="flex-1 max-w-[230px]">
                        <FantasySelect
                          size="sm"
                          aria-label="Target pemain cek skill"
                          value={targetSelect}
                          onValueChange={setTargetSelect}
                          options={[
                            {
                              value: "all",
                              label: `Semua Pemain (${playerMembers.length})`,
                            },
                            ...playerMembers.map((m) => ({
                              value: m.userId,
                              label: m.character
                                ? `${m.character.name} (${m.character.class_name ?? ""})`
                                : m.displayName,
                            })),
                          ]}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-ink-muted inline-flex items-center gap-1">
                        <Lock className="size-3 text-gold" /> Sembunyikan DC dari pemain
                      </span>
                      <Switch checked={hideDc} onCheckedChange={setHideDc} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-ink-muted shrink-0">Mode Lemparan:</span>
                      <div className="inline-flex rounded border border-border bg-obsidian p-0.5 text-[10px]">
                        {(
                          [
                            ["normal", "Normal"],
                            ["advantage", "Adv"],
                            ["disadvantage", "Dis"],
                          ] as const
                        ).map(([m, lbl]) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setDrawerRollMode(m)}
                            className={cn(
                              "rounded-xs px-2 py-0.5 font-semibold transition-colors",
                              drawerRollMode === m
                                ? m === "advantage"
                                  ? "bg-emerald-rpg text-parchment"
                                  : m === "disadvantage"
                                    ? "bg-crimson-rpg text-parchment"
                                    : "bg-gold text-abyss"
                                : "text-ink-secondary hover:text-parchment",
                            )}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="pt-1 border-t border-border/60">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isSendingCheck || playerMembers.length === 0}
                        onClick={handleSendInitiativeCheck}
                        className="w-full border-crimson-rpg/50 bg-crimson-rpg/15 text-parchment hover:bg-crimson-rpg hover:text-parchment font-semibold"
                      >
                        {isSendingCheck && sendingActionId === "__initiative__" ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Swords className="size-3.5 text-gold-bright" />
                        )}
                        Kirim Cek Initiative (DEX) ke{" "}
                        {targetSelect === "all"
                          ? `Semua Party (${playerMembers.length})`
                          : playerMembers.find((m) => m.userId === targetSelect)
                              ?.character?.name ??
                            playerMembers.find((m) => m.userId === targetSelect)
                              ?.displayName ??
                            "Pemain"}
                      </Button>
                    </div>
                  </div>

                  {generalDrawerActions.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gold/90">
                        Opsi Umum (Semua Party)
                      </p>
                      {generalDrawerActions.map((action) =>
                        renderDrawerActionCard(action),
                      )}
                    </div>
                  )}

                  {classDrawerActions.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-purple-300">
                        Opsi Khusus Class (Opsional · Gaya BG3)
                      </p>
                      {classDrawerActions.map((action) =>
                        renderDrawerActionCard(action),
                      )}
                    </div>
                  )}

                  {/* Auto-Detected or Configured Animal Companion Grant (Animal Handling Live!) */}
                  {(() => {
                    const phraseText = pickLocalized(
                      drawerTrigger.phrase,
                      readerLocale,
                    );
                    const detectedComp = findCompanionPresetForTrigger(
                      drawerTrigger.id,
                      phraseText,
                      drawerTrigger.companionPresetId,
                    );
                    if (!detectedComp) return null;
                    const chosenPlayer =
                      targetSelect !== "all"
                        ? playerMembers.find((m) => m.userId === targetSelect) ??
                          playerMembers[0] ??
                          null
                        : playerMembers[0] ?? null;

                    return (
                      <div className="rounded-md border border-teal-400/50 bg-gradient-to-br from-[#0e2621] via-abyss/90 to-obsidian p-3 space-y-2.5">
                        <div className="flex items-start gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={detectedComp.imageUrl}
                            alt={detectedComp.name}
                            className="size-12 shrink-0 rounded-md border border-teal-400/50 object-cover bg-obsidian"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-200 truncate">
                                <PawPrint className="size-3.5 shrink-0 text-teal-300" />
                                <span className="truncate">{detectedComp.name}</span>
                              </span>
                              <Badge className="bg-teal-500/20 text-teal-200 border border-teal-400/40 text-[9px] shrink-0">
                                Animal Handling
                              </Badge>
                            </div>
                            <p className="font-mono text-[10px] text-emerald-300">
                              AC {detectedComp.ac} · HP {detectedComp.hp} ·{" "}
                              {detectedComp.speed}
                            </p>
                            <p className="text-[11px] text-ink-secondary">
                              {detectedComp.description}
                            </p>
                          </div>
                        </div>

                        {chosenPlayer ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isGrantingCompanion}
                            onClick={() =>
                              handleGrantCompanion({
                                companionName: detectedComp.name,
                                species: detectedComp.species,
                                statsSummary: detectedComp.statsSummary,
                                description: detectedComp.description,
                                targetUserId: chosenPlayer.userId,
                              })
                            }
                            className="w-full bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold text-xs"
                          >
                            {isGrantingCompanion ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <PawPrint className="size-3.5" />
                            )}
                            Berikan sebagai Companion ke{" "}
                            {chosenPlayer.character?.name ??
                              chosenPlayer.displayName}
                          </Button>
                        ) : (
                          <p className="text-[11px] text-ink-muted">
                            Belum ada pemain di campaign untuk menerima companion.
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* DM Quick NPC Item Gift -> Direct to Character Inventory + Live Player Pop-Up */}
                  {(() => {
                    const giftPresets = buildNpcGiftPresets(
                      drawerTrigger,
                      sceneVisuals.inlineItems,
                      readerLocale,
                    );
                    const selectedTargetMember =
                      targetSelect === "all"
                        ? null
                        : playerMembers.find((m) => m.userId === targetSelect) ?? null;
                    const targetLabel =
                      targetSelect === "all"
                        ? `Semua Party (${playerMembers.length})`
                        : selectedTargetMember?.character?.name ??
                          selectedTargetMember?.displayName ??
                          "Pemain";

                    return (
                      <div className="rounded-md border border-emerald-rpg/45 bg-gradient-to-br from-[#10231b] via-abyss/90 to-obsidian p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                            <Gift className="size-3.5 text-gold-bright" />
                            Hadiah Item dari{" "}
                            {pickLocalized(drawerTrigger.phrase, readerLocale)}
                          </span>
                          <Badge className="bg-emerald-rpg/20 text-emerald-soft border border-emerald-rpg/40 text-[9px]">
                            Langsung ke Inventory
                          </Badge>
                        </div>

                        {/* Contextual 1-click item presets */}
                        <div className="flex flex-wrap gap-1.5">
                          {giftPresets.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setGiftItemName(preset.name);
                                setGiftItemQty(preset.quantity);
                                setGiftItemCategory(preset.category);
                                setGiftItemRarity(preset.rarity);
                                setGiftItemWeight(preset.weight);
                                setGiftItemDesc(preset.description);
                              }}
                              className={cn(
                                "rounded border px-2 py-0.5 text-[10.5px] transition-colors",
                                giftItemName.trim().toLowerCase() ===
                                  preset.name.trim().toLowerCase()
                                  ? "border-gold bg-gold/20 text-gold-bright font-semibold"
                                  : "border-border bg-obsidian/80 text-ink-secondary hover:border-gold/40 hover:text-parchment",
                              )}
                            >
                              + {preset.name}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-12 gap-2">
                          <div className="col-span-8">
                            <Input
                              value={giftItemName}
                              onChange={(e) => setGiftItemName(e.target.value)}
                              placeholder="Nama item (mis. Obor Minyak, Kunci Gudang)"
                              className="h-8 bg-obsidian border-border text-xs"
                            />
                          </div>
                          <div className="col-span-4">
                            <Input
                              type="number"
                              min={1}
                              max={99}
                              value={giftItemQty}
                              onChange={(e) =>
                                setGiftItemQty(
                                  Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                                )
                              }
                              aria-label="Jumlah item"
                              className="h-8 bg-obsidian border-border font-mono text-xs text-center"
                            />
                          </div>
                        </div>

                        <Input
                          value={giftItemDesc}
                          onChange={(e) => setGiftItemDesc(e.target.value)}
                          placeholder="Catatan singkat kegunaan item (opsional)"
                          className="h-8 bg-obsidian border-border text-xs"
                        />

                        <div className="flex flex-wrap items-center gap-1.5">
                          <TargetedHandoutButton
                            players={handoutTargetPlayers}
                            isPending={
                              isProjecting &&
                              projectingKey === `drawer-item:${giftItemName}`
                            }
                            label="Tampilkan ke Pemain"
                            onProject={(targetUserIds) =>
                              handleProjectHandout({
                                key: `drawer-item:${giftItemName}`,
                                title: giftItemName.trim() || "Item Petualangan",
                                subtitle:
                                  giftItemDesc.trim() ||
                                  "Item yang ditunjukkan oleh NPC.",
                                imageUrl:
                                  sceneVisuals.inlineItems?.find(
                                    (it) => it.triggerId === drawerTriggerId,
                                  )?.imageUrl ?? "/items/lentera-penyingkap.jpg",
                                kind: "item",
                                targetUserIds,
                              })
                            }
                            className="border-gold/50 bg-obsidian text-gold-bright hover:bg-gold hover:text-abyss font-semibold"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              isGrantingItem ||
                              playerMembers.length === 0 ||
                              !giftItemName.trim()
                            }
                            onClick={() => handleGrantNpcItem()}
                            className="flex-1 bg-emerald-rpg text-parchment hover:bg-emerald-rpg/90 font-semibold text-xs"
                          >
                            {isGrantingItem ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Gift className="size-3.5" />
                            )}
                            Berikan {giftItemQty}× {giftItemName.trim() || "Item"} ke{" "}
                            {targetLabel}
                          </Button>
                        </div>
                      </div>
                    );
                  })()}

                  {skillCheckRequests.length > 0 && (
                    <div className="pt-2 border-t border-border">
                      <DmSkillCheckQueuePanel requests={skillCheckRequests} />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* 5. DM Cheat Sheet Dialog */}
      <Dialog open={cheatSheetOpen} onOpenChange={setCheatSheetOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
              <Lightbulb className="size-5 text-gold" /> Tips Adegan &amp; Contekan Cepat DM
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              {pickLocalized(currentScene.actTitle, readerLocale)} ·{" "}
              {pickLocalized(currentScene.title, readerLocale)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {currentScene.dmTips.length > 0 && (
              <div className="rounded-md border border-gold/30 bg-abyss/80 p-3.5 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                  Tips Babak Saat Ini
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-parchment/90">
                  {currentScene.dmTips.map((tip, i) => (
                    <li key={i}>{pickLocalized(tip, readerLocale)}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {story.improvCheatSheet.dcTable.map((row) => (
                <div
                  key={row.dc}
                  className="rounded border border-border bg-abyss/80 p-3 space-y-1 text-xs"
                >
                  <p className="font-mono font-bold text-gold-bright">
                    {pickLocalized(row.difficulty, readerLocale)}
                  </p>
                  <p className="text-parchment">
                    {pickLocalized(row.whenToUse, readerLocale)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {pickLocalized(row.example, readerLocale)}
                  </p>
                </div>
              ))}
            </div>

            {skillCheckRequests.length > 0 && (
              <DmSkillCheckQueuePanel requests={skillCheckRequests} />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 5B. Add New Session / Episode Modal (Blank or Import JSON / Adventure Pack) */}
      <Dialog open={addSessionOpen} onOpenChange={setAddSessionOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/45 bg-obsidian text-parchment sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-lg sm:text-xl text-gold-bright flex items-center gap-2">
              <BookPlus className="size-5 text-gold" /> Tambah Sesi {nextSessionNumber} Baru
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Karakter, Level, XP, Inventori, Koin, Reputasi Faksi, Peta Dunia, dan Toko tetap utuh &amp; berlanjut dari Sesi sebelumnya. Cerita Sesi 1 tetap aman dan tidak akan tertimpa.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-1.5 rounded-md border border-border bg-abyss p-1">
            <button
              type="button"
              onClick={() => setAddSessionTab("blank")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors",
                addSessionTab === "blank"
                  ? "bg-gold text-abyss"
                  : "text-ink-secondary hover:text-parchment",
              )}
            >
              <FilePenLine className="size-3.5 shrink-0" /> Sesi Kosong (Tulis Sendiri)
            </button>
            <button
              type="button"
              onClick={() => setAddSessionTab("import")}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors",
                addSessionTab === "import"
                  ? "bg-gold text-abyss"
                  : "text-ink-secondary hover:text-parchment",
              )}
            >
              <Package className="size-3.5 shrink-0" /> Import / Template Cerita (JSON)
            </button>
          </div>

          {addSessionTab === "blank" ? (
            <form onSubmit={handleCreateBlankSession} className="space-y-3 pt-1">
              <div className="space-y-1">
                <label
                  htmlFor="new-session-title"
                  className="text-xs font-semibold text-parchment"
                >
                  Judul Sesi {nextSessionNumber} *
                </label>
                <Input
                  id="new-session-title"
                  required
                  value={newSessionTitle}
                  onChange={(e) => setNewSessionTitle(e.target.value)}
                  placeholder={`Contoh: Sesi ${nextSessionNumber} — Misteri Menara Utara`}
                  className="bg-abyss border-border text-sm"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-session-subtitle"
                  className="text-xs font-semibold text-parchment"
                >
                  Ringkasan Singkat (Opsional)
                </label>
                <Textarea
                  id="new-session-subtitle"
                  rows={2}
                  value={newSessionSubtitle}
                  onChange={(e) => setNewSessionSubtitle(e.target.value)}
                  placeholder="Ringkasan konflik utama, tujuan party, atau lokasi baru pada sesi ini..."
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <p className="rounded border border-gold/25 bg-abyss/70 px-3 py-2 text-[11px] text-ink-secondary">
                Setelah dibuat, Mode Edit otomatis aktif agar kamu langsung bisa menambahkan Babak, Adegan, Ilustrasi/Peta Handout, dan Pin interaktif baru.
              </p>
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setAddSessionOpen(false)}
                  className="border-border bg-abyss text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingStory}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  {isSavingStory ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  Buat Sesi {nextSessionNumber}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4 pt-1">
              <div className="space-y-1">
                <label
                  htmlFor="import-session-title"
                  className="text-xs font-semibold text-parchment"
                >
                  Judul Sesi Kustom (Opsional — kosongkan untuk memakai judul asli paket/JSON)
                </label>
                <Input
                  id="import-session-title"
                  value={importTitleOverride}
                  onChange={(e) => setImportTitleOverride(e.target.value)}
                  placeholder={`Contoh: Sesi ${nextSessionNumber} — Perjalanan ke Tanjung Kabut`}
                  className="bg-abyss border-border text-xs"
                />
              </div>

              {/* Sub-option A: Load built-in Adventure Pack as Next Session */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-gold-bright">
                  1. Muat Adventure Pack Bawaan sebagai Sesi {nextSessionNumber} (Tidak Menimpa Sesi 1)
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {ADVENTURE_PACKS.map((pack) => (
                    <div
                      key={pack.id}
                      className="flex flex-col justify-between gap-2 rounded-md border border-border bg-abyss/80 p-2.5"
                    >
                      <div className="space-y-1">
                        <p className="font-display text-xs font-semibold text-parchment leading-snug">
                          {pack.title}
                        </p>
                        <p className="text-[10.5px] text-ink-muted">
                          {pack.levelRange} · {pack.storyScenes.length} babak
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        disabled={isSavingStory}
                        onClick={() => handleImportPackAsSession(pack)}
                        className="w-full bg-gold/20 border border-gold/50 text-gold-bright hover:bg-gold hover:text-abyss font-semibold text-[11px]"
                      >
                        + Muat Sesi {nextSessionNumber}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sub-option B: Upload .json file or Paste JSON */}
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-gold-bright">
                    2. Import File JSON / Paste Template Cerita
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-gold/45 bg-abyss px-2.5 py-1 text-[11px] font-semibold text-gold-bright hover:bg-gold/15">
                    <span className="inline-flex items-center gap-1">
                      <Upload className="size-3.5 shrink-0" /> Pilih File .json
                    </span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportJsonFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <Textarea
                  rows={5}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder='Paste JSON hasil Export Codex Arcana atau objek cerita {"title":{"id":"...","en":"..."},"scenes":[...]} di sini...'
                  className="bg-abyss border-border font-mono text-[11px]"
                />
                {importJsonText.trim().length > 0 && (() => {
                  const preview = parseSessionImportJson(importJsonText);
                  return preview.ok ? (
                    <p className="rounded border border-emerald-500/45 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
                      ✓ Siap diimpor: <strong>{importTitleOverride.trim() || preview.detectedTitle}</strong> ({preview.sceneCount} babak) → akan masuk sebagai <strong>Sesi {nextSessionNumber}</strong>.
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 rounded border border-crimson-soft/50 bg-crimson-rpg/15 px-2.5 py-1.5 text-[11px] text-red-200">
                      <AlertTriangle className="size-3.5 shrink-0" /> {preview.error}
                    </p>
                  );
                })()}
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setAddSessionOpen(false)}
                    className="border-border bg-abyss text-parchment"
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSavingStory || importJsonText.trim().length === 0}
                    onClick={handleImportJsonAsSession}
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright disabled:opacity-45"
                  >
                    {isSavingStory ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <BookPlus className="size-3.5" />
                    )}
                    Import sebagai Sesi {nextSessionNumber}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 6. Switch Adventure Pack / Create Blank Custom Story Dialog */}
      <Dialog open={switchPackOpen} onOpenChange={setSwitchPackOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
              <BookOpen className="size-5 text-gold" /> Ganti Paket Cerita atau Buat Cerita Custom
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Ketiga paket bawaan tetap aman sebagai template. Setelah dimuat ke campaign ini, kamu bisa mengedit semuanya lewat Mode Edit.
            </DialogDescription>
          </DialogHeader>
          {renderPackCardsGrid()}
        </DialogContent>
      </Dialog>

      {/* 7. Village / Tavern Shop Modal & Shop Editor */}
      <VillageShopModal
        open={shopOpen}
        onOpenChange={setShopOpen}
        campaignId={campaignId}
        shop={story.shop}
        characters={shopBuyerCharacters}
        locale={readerLocale}
        isDm
        shopOpenToPlayers={shopOpenToPlayers}
        isTogglingShop={isTogglingShop}
        onToggleShopOpen={handleToggleShopOpen}
      />

      <StoryShopEditor
        open={shopEditorOpen}
        onOpenChange={setShopEditorOpen}
        shop={story.shop}
        onChange={(nextShop) =>
          mutateStory((prev) => ({ ...prev, shop: nextShop }))
        }
        onSave={() => handleSaveStoryToDb()}
      />

      <StoryItemEditorDialog
        open={Boolean(itemEditorDraft)}
        onOpenChange={(open) => {
          if (!open) setItemEditorDraft(null);
        }}
        initialDraft={itemEditorDraft}
        userId={userId}
        onSave={handleSaveStoryItemDraft}
      />

      {/* 8. 3-State Floating Mini-Map + Floating ✏️ Mode Edit Button (Panduan Cerita Only!) */}
      <FloatingMiniMap
        title={pickLocalized(story.setting, readerLocale)}
        sceneLocationName={pickLocalized(currentScene.locationName, readerLocale)}
        imageUrl={miniMapImageUrl}
        pins={miniMapPins}
        locale={readerLocale}
        userId={userId}
        editMode={editMode}
        floatingActions={
          <ActionTooltip
            side="left"
            title="Mode Edit Cerita & Peta (Khusus DM)"
            content="Aktifkan untuk mengedit paragraf novel, tambah/hapus babak, upload gambar/map sendiri, klik-pasang pin interaktif, & ubah isi Drawer."
          >
            <Button
              type="button"
              size="sm"
              onClick={handleToggleEditMode}
              className={cn(
                "h-9 rounded-full px-3.5 text-xs font-semibold shadow-[0_8px_28px_-6px_rgba(0,0,0,0.85)] backdrop-blur-md transition-all",
                editMode
                  ? "border border-amber-300 bg-amber-400 text-abyss hover:bg-amber-300"
                  : "border border-gold/60 bg-obsidian/95 text-gold-bright hover:bg-gold hover:text-abyss",
              )}
            >
              <Pencil className="size-3.5" />
              <span>{editMode ? "Selesai Edit" : "Mode Edit"}</span>
            </Button>
          </ActionTooltip>
        }
        availableTriggers={allStoryTriggers}
        onOpenTrigger={(trigId) => setDrawerTriggerId(trigId)}
        onChangeMapUrl={(nextUrl) =>
          mutateStory((prev) => ({ ...prev, worldMapUrl: nextUrl }))
        }
        onAddPin={(x, y) => {
          const pinId = `mappin-${storyUidSlug()}`;
          const newTrigId = `maptrig_${storyUidSlug(5)}`;
          const newTrig: InteractiveTrigger = {
            id: newTrigId,
            phrase: { id: "Pin Peta Baru", en: "New Map Pin" },
            category: "clue",
            contextHint: {
              id: "Interaksi terhubung langsung dari Pin Peta.",
              en: "Interaction linked directly from a Map Pin.",
            },
            actions: [
              {
                id: `act-${storyUidSlug()}`,
                label: { id: "Selidiki Lokasi Pin", en: "Investigate Pin Location" },
                rollMode: "check",
                checkType: "skill",
                skillKey: "perception",
                skillLabel: { id: "Perception", en: "Perception" },
                dc: 12,
                onSuccess: { id: "Party menemukan detail penting di lokasi ini.", en: "Party uncovers vital details here." },
                onFailure: { id: "Lokasi tampak tenang dari kejauhan.", en: "The area seems quiet for now." },
              },
            ],
          };
          const newPin: CustomMapPin = {
            id: pinId,
            label: "Pin Baru",
            pinType: "location",
            x,
            y,
            summary: "Klik untuk edit deskripsi lokasi atau interaksi Drawer.",
            triggerId: newTrigId,
            sceneId: currentScene.id,
            isDmOnly: false,
          };
          mutateStory((prev) => ({
            ...prev,
            mapPins: [...prev.mapPins, newPin],
            scenes: prev.scenes.map((sc) =>
              sc.id === currentScene.id
                ? { ...sc, triggers: [...sc.triggers, newTrig] }
                : sc,
            ),
          }));
          toast.success(`Pin Peta dipasang di (${Math.round(x)}%, ${Math.round(y)}%)!`);
          return pinId;
        }}
        onUpdatePin={(pinId, patch) => {
          mutateStory((prev) => {
            const basePins: CustomMapPin[] =
              prev.mapPins.length > 0
                ? prev.mapPins
                : miniMapPins.map((mp) => ({
                    id: mp.id,
                    label: mp.name,
                    pinType: mp.pinType ?? "location",
                    x: mp.mapX,
                    y: mp.mapY,
                    summary: mp.summary,
                    triggerId: mp.triggerId,
                    isDmOnly: mp.isDmOnly,
                  }));
            return {
              ...prev,
              mapPins: basePins.map((p) =>
                p.id === pinId
                  ? {
                      ...p,
                      label: patch.name ?? p.label,
                      summary: patch.summary ?? p.summary,
                      pinType: patch.pinType ?? p.pinType,
                      x: typeof patch.mapX === "number" ? patch.mapX : p.x,
                      y: typeof patch.mapY === "number" ? patch.mapY : p.y,
                      isDmOnly:
                        patch.isDmOnly !== undefined ? patch.isDmOnly : p.isDmOnly,
                      triggerId:
                        "triggerId" in patch ? patch.triggerId : p.triggerId,
                    }
                  : p,
              ),
            };
          });
        }}
        onDeletePin={(pinId) => {
          mutateStory((prev) => ({
            ...prev,
            mapPins: prev.mapPins.filter((p) => p.id !== pinId),
          }));
        }}
        players={handoutTargetPlayers}
        isProjectingMap={isProjecting && projectingKey === "map:atlas"}
        onProjectMap={(targetUserIds) => {
          const publicMapPins: PublicHandoutPin[] = miniMapPins
            .filter((pin) => resolvePinVisibleToPlayers(pin))
            .map((pin) => {
              let fallbackSummary = pin.summary;
              if (!fallbackSummary && pin.triggerId) {
                for (const sc of story.scenes) {
                  const tr = sc.triggers.find((t) => t.id === pin.triggerId);
                  if (tr) {
                    fallbackSummary = tr.npcQuote
                      ? pickLocalized(tr.npcQuote, readerLocale)
                      : pickLocalized(tr.contextHint, readerLocale);
                    break;
                  }
                }
              }
              return {
                id: pin.id,
                x: pin.mapX,
                y: pin.mapY,
                label: pin.name,
                pinType: pin.pinType ?? "location",
                portraitUrl: pin.triggerId
                  ? (story.triggerPortraits[pin.triggerId] ?? null)
                  : null,
                summary: sanitizePublicPinSummary(fallbackSummary),
              };
            });

          handleProjectHandout({
            key: "map:atlas",
            title: pickLocalized(story.setting, readerLocale),
            subtitle: pickLocalized(currentScene.locationName, readerLocale),
            imageUrl: miniMapImageUrl,
            kind: "map",
            targetUserIds,
            pins: publicMapPins,
          });
        }}
      />

      {/* 8. DM-Only Story Asset Gallery Modal (5 Tabs: NPC, Item, Companion, Adegan/Map, Monster) */}
      <StoryAssetGalleryDialog
        open={assetGalleryOpen}
        onOpenChange={handleGalleryOpenChange}
        initialTab={assetGalleryTab}
        story={story}
        currentSceneId={currentScene.id}
        worldMapUrl={miniMapImageUrl}
        locale={readerLocale}
        userId={userId}
        isDirty={isDirty}
        isSavingStory={isSavingStory}
        isProjecting={isProjecting}
        projectingKey={projectingKey}
        isGrantingItem={isGrantingItem}
        isGrantingCompanion={isGrantingCompanion}
        players={handoutTargetPlayers}
        playerMembers={playerMembers}
        onMutateStory={mutateStory}
        onSaveStory={() => handleSaveStoryToDb()}
        onProjectHandout={handleProjectHandout}
        onGrantItem={(item) =>
          handleGrantNpcItem({
            itemName: item.name,
            description: item.description,
            category: item.category,
            rarity: item.rarity,
            weight: item.weight,
            giverName: item.giverName,
            targetMode: item.targetUserId === "all" ? "all" : "single",
            targetUserId:
              item.targetUserId === "all" ? undefined : item.targetUserId,
          })
        }
        onGrantCompanion={handleGrantCompanion}
      />

      {pendingCheckCount > 0 && !drawerTrigger && !cheatSheetOpen && (
        <button
          type="button"
          onClick={() => setCheatSheetOpen(true)}
          className="fixed bottom-5 left-5 z-30 hidden sm:inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-obsidian/90 px-3 py-1.5 text-xs text-gold-bright shadow-lg backdrop-blur-md hover:bg-gold/15"
        >
          <Dices className="size-3.5 animate-pulse" />
          <span>{pendingCheckCount} cek skill menunggu pemain</span>
        </button>
      )}
    </div>
  );
}
