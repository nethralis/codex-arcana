"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  Crown,
  Dices,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Sparkles,
  Store,
  Sun,
  Trash2,
  Upload,
  UserMinus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CampaignDetailData,
  RichSessionRecord,
} from "@/lib/data/campaign-data";
import {
  createTimelineEventAction,
  deleteCampaignAction,
  deleteCampaignNoteAction,
  deleteSessionAction,
  deleteTimelineEventAction,
  leaveCampaignAction,
  linkCharacterToCampaignAction,
  regenerateCampaignInviteAction,
  removeCampaignMemberAction,
  saveCampaignNoteAction,
  setCampaignMemberRoleAction,
  updateCampaignAction,
} from "../actions";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { RULESETS, getRuleset } from "@/game/rulesets";
import { useI18n } from "@/lib/i18n/use-i18n";
import type { CampaignDifficulty, CampaignStatus } from "@/types/database";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { CampaignAnalytics } from "@/components/analytics/campaign-analytics";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { SessionEditorDialog } from "@/components/campaigns/session-editor-dialog";
import { DmStoryReader } from "@/components/campaigns/dm-story-reader";
import {
  VillageShopModal,
  type ShopBuyerCharacter,
} from "@/components/campaigns/village-shop-modal";
import {
  DmSkillCheckDialog,
  type DmSkillCheckTarget,
} from "@/components/skill-checks/dm-skill-check-dialog";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { applyPartyRestAction } from "../story-actions";
import { presentHandoutAction } from "@/app/(app)/handouts/actions";
import { getShopForPack } from "@/game/adventures/shops";
import { useCampaignRealtime } from "@/hooks/use-campaign-realtime";
import { fetchCampaignLiveDeduped } from "@/lib/realtime/campaign-live-client";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useDmGalleryStore } from "@/stores/dm-gallery-store";

export function CampaignDetailClient({
  data,
  initialTab,
}: {
  data: CampaignDetailData;
  initialTab?: string;
}) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [isPending, startTransition] = useTransition();
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [playerShopOpen, setPlayerShopOpen] = useState(false);
  const [editInfoOpen, setEditInfoOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  // DM Party Column Quick Actions state
  const [partyCheckOpen, setPartyCheckOpen] = useState(false);
  const [partyCheckMode, setPartyCheckMode] = useState<"single" | "all">("single");
  const [partyCheckTarget, setPartyCheckTarget] =
    useState<DmSkillCheckTarget | null>(null);
  const [partyHandoutTarget, setPartyHandoutTarget] = useState<{
    userId: string;
    displayName: string;
  } | null>(null);
  const [partyHandoutTitle, setPartyHandoutTitle] = useState("");
  const [partyHandoutSubtitle, setPartyHandoutSubtitle] = useState("");
  const [partyHandoutUrl, setPartyHandoutUrl] = useState("");

  const {
    campaign,
    myRole,
    isOwner,
    members,
    myCharacters,
    sessions,
    notes,
    timeline,
    loadedAdventurePackId,
    customStory,
    campaignShop,
    storyProgress,
    skillCheckRequests,
    worldLocations,
  } = data;
  const isDm = myRole === "dm";
  const ruleset = getRuleset(campaign.ruleset_id);
  const [activeTab, setActiveTab] = useState<string>(() =>
    isDm && (initialTab === "story" || useDmGalleryStore.getState().isOpen)
      ? "story"
      : "members",
  );

  useEffect(() => {
    if (!isDm) return;
    return useDmGalleryStore.subscribe((state) => {
      if (state.isOpen) {
        setActiveTab("story");
      }
    });
  }, [isDm]);

  // Instant realtime sync for DM Shop Open/Close & party HP/Rest updates (<500ms)
  const [liveShopOverride, setLiveShopOverride] = useState<{
    campaignId: string;
    shopOpen: boolean;
    propVal: boolean;
  } | null>(null);
  const liveFetchSeqRef = useRef(0);

  const syncLiveCampaignShop = useCallback(async (force = false) => {
    const seq = ++liveFetchSeqRef.current;
    const json = await fetchCampaignLiveDeduped(campaign.id, { force });
    if (seq !== liveFetchSeqRef.current || !json) return;
    if (typeof json.shopOpen === "boolean") {
      setLiveShopOverride({
        campaignId: campaign.id,
        shopOpen: json.shopOpen,
        propVal: campaign.shop_open,
      });
      if (!json.shopOpen) {
        setPlayerShopOpen(false);
      }
    }
  }, [campaign.id, campaign.shop_open]);

  const effectiveShopOpen =
    liveShopOverride &&
    liveShopOverride.campaignId === campaign.id &&
    liveShopOverride.propVal === campaign.shop_open
      ? liveShopOverride.shopOpen
      : campaign.shop_open;

  useCampaignRealtime({
    campaignId: campaign.id,
    tables: ["campaigns", "characters"],
    events: ["shop", "rest", "campaign", "character"],
    debounceMs: 200,
    routerDebounceMs: 1800,
    onUpdate: (eventType, source, meta) => {
      // 0ms direct Shop Open/Close toggle from Broadcast payload (zero HTTP/SSR needed!)
      if (eventType === "shop" && meta && typeof meta.shopOpen === "boolean") {
        setLiveShopOverride({
          campaignId: campaign.id,
          shopOpen: meta.shopOpen,
          propVal: campaign.shop_open,
        });
        if (!meta.shopOpen) {
          setPlayerShopOpen(false);
        }
        return;
      }
      void syncLiveCampaignShop(source === "soft_refresh");
    },
    refreshRouter: true,
  });

  function handleQuickMemberRest(
    restType: "short" | "long",
    characterId: string,
    characterName: string,
  ) {
    startTransition(async () => {
      const res = await applyPartyRestAction({
        campaignId: campaign.id,
        restType,
        characterIds: [characterId],
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal memproses istirahat karakter.");
        return;
      }
      if (res.data.skippedDead && res.data.skippedDead.length > 0) {
        toast.warning(`${characterName} sedang gugur (3× Gagal Death Save) — dilewati.`);
        return;
      }
      const healed = res.data.characters[0]?.healed ?? 0;
      toast.success(
        `${restType === "long" ? "Long Rest" : "Short Rest"} untuk ${characterName} selesai${
          healed > 0 ? ` (+${healed} HP)` : ""
        }!`,
      );
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function handleSendPrivateHandout(e: React.FormEvent) {
    e.preventDefault();
    if (!partyHandoutTarget || !partyHandoutUrl.trim()) {
      toast.error("Pilih atau upload gambar handout terlebih dahulu.");
      return;
    }
    startTransition(async () => {
      const res = await presentHandoutAction({
        campaignId: campaign.id,
        title: partyHandoutTitle.trim() || `Handout untuk ${partyHandoutTarget.displayName}`,
        subtitle: partyHandoutSubtitle.trim(),
        imageUrl: partyHandoutUrl.trim(),
        kind: "scene",
        targetUserIds: [partyHandoutTarget.userId],
        pins: [],
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim handout privat.");
        return;
      }
      if (typeof window !== "undefined" && res.handout) {
        window.dispatchEvent(
          new CustomEvent("codex:handout-live", {
            detail: { campaignId: campaign.id, handout: res.handout },
          }),
        );
      }
      toast.success(`Handout privat dikirim ke ${partyHandoutTarget.displayName}!`);
      setPartyHandoutTarget(null);
      setPartyHandoutTitle("");
      setPartyHandoutSubtitle("");
      setPartyHandoutUrl("");
    });
  }

  // Invite code
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Session dialog
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<RichSessionRecord | null>(
    null,
  );

  // Note dialog
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteCategory, setNoteCategory] = useState<
    "general" | "lore" | "npc" | "quest" | "secret" | "rules"
  >("general");
  const [noteContent, setNoteContent] = useState("");
  const [noteDmOnly, setNoteDmOnly] = useState(false);

  // Timeline dialog
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [tlDateLabel, setTlDateLabel] = useState("");
  const [tlTitle, setTlTitle] = useState("");
  const [tlDesc, setTlDesc] = useState("");
  const [tlDmOnly, setTlDmOnly] = useState(false);

  // Settings form state (DM)
  const [editName, setEditName] = useState(campaign.name);
  const [editSetting, setEditSetting] = useState(campaign.setting ?? "");
  const [editDesc, setEditDesc] = useState(campaign.description ?? "");
  const [editCover, setEditCover] = useState(campaign.cover_path ?? "");
  const [editRuleset, setEditRuleset] = useState(campaign.ruleset_id);
  const [editDifficulty, setEditDifficulty] = useState<CampaignDifficulty>(
    campaign.difficulty,
  );
  const [editStatus, setEditStatus] = useState<CampaignStatus>(campaign.status);
  const [editStartDate, setEditStartDate] = useState(campaign.start_date ?? "");

  // Party aggregate stats for DM overview
  const partyStats = useMemo(() => {
    const linked = members
      .map((m) => m.character)
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const avgLevel =
      linked.length > 0
        ? (linked.reduce((s, c) => s + c.level, 0) / linked.length).toFixed(1)
        : "—";
    const avgAc =
      linked.length > 0
        ? Math.round(linked.reduce((s, c) => s + c.armor_class, 0) / linked.length)
        : "—";
    const totalHp = linked.reduce((s, c) => s + c.hit_points_current, 0);
    const totalMaxHp = linked.reduce((s, c) => s + c.hit_points_max, 0);
    const readyCount = members.filter((m) => m.availability === "available").length;
    return {
      memberCount: members.length,
      avgLevel,
      avgAc,
      hpSummary: linked.length > 0 ? `${totalHp}/${totalMaxHp}` : "—",
      readyCount,
    };
  }, [members]);

  const myMember = members.find((m) => m.userId === data.userId);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(campaign.invite_code);
      setCopiedInvite(true);
      toast.success("Kode undangan berhasil disalin");
      setTimeout(() => setCopiedInvite(false), 1500);
    } catch {
      toast.error("Clipboard tidak tersedia");
    }
  }

  function handleRegenerateInvite() {
    startTransition(async () => {
      const res = await regenerateCampaignInviteAction(campaign.id);
      if (res.ok && res.data) {
        toast.success(`Kode undangan baru: ${res.data.inviteCode}`);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal memperbarui kode undangan");
      }
    });
  }

  function handleChangeRole(targetUserId: string, role: "dm" | "player") {
    startTransition(async () => {
      const res = await setCampaignMemberRoleAction(campaign.id, targetUserId, role);
      if (res.ok) {
        toast.success("Peran anggota diperbarui");
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal mengubah peran");
      }
    });
  }

  async function handleRemoveMember(targetUserId: string, name: string) {
    if (targetUserId === data.userId) {
      setLeaveConfirmOpen(true);
      return;
    }
    const ok = await codexConfirm({
      title: `Keluarkan ${name}?`,
      message: `Anggota ini akan dikeluarkan dari campaign "${campaign.name}".`,
      confirmLabel: "Keluarkan",
      variant: "danger",
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await removeCampaignMemberAction(campaign.id, targetUserId);
      if (res.ok) {
        toast.success(`${name} telah dikeluarkan`);
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Operasi diblokir");
      }
    });
  }

  function handleConfirmLeaveCampaign() {
    startTransition(async () => {
      const res = await leaveCampaignAction(campaign.id);
      if (res.ok) {
        toast.success(`Berhasil keluar dari campaign "${campaign.name}".`);
        setLeaveConfirmOpen(false);
        router.push("/campaigns");
        router.refresh();
      } else {
        toast.error(res.error ?? "Gagal keluar dari campaign.");
      }
    });
  }

  function handleLinkCharacter(charId: string) {
    startTransition(async () => {
      const res = await linkCharacterToCampaignAction(
        campaign.id,
        charId || null,
      );
      if (res.ok) {
        toast.success("Karakter tertaut diperbarui");
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal menautkan karakter");
      }
    });
  }

  function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCampaignNoteAction({
        campaignId: campaign.id,
        title: noteTitle,
        category: noteCategory,
        content: noteContent,
        isDmOnly: isDm ? noteDmOnly : false,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan catatan");
        return;
      }
      toast.success("Catatan campaign disimpan");
      setNoteTitle("");
      setNoteContent("");
      setNoteDmOnly(false);
      setNoteOpen(false);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  function handleDeleteNote(noteId: string) {
    startTransition(async () => {
      const res = await deleteCampaignNoteAction(campaign.id, noteId);
      if (res.ok) {
        toast.success("Catatan dihapus");
        scheduleGlobalRouterRefresh(() => router.refresh());
      }
    });
  }

  function handleAddTimeline(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createTimelineEventAction({
        campaignId: campaign.id,
        inWorldDate: tlDateLabel,
        title: tlTitle,
        description: tlDesc,
        isDmOnly: tlDmOnly,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menambah peristiwa linimasa");
        return;
      }
      toast.success("Peristiwa ditambahkan ke linimasa campaign");
      setTlDateLabel("");
      setTlTitle("");
      setTlDesc("");
      setTlDmOnly(false);
      setTimelineOpen(false);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran sampul maksimal 5 MB.");
      return;
    }
    setIsUploadingCover(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${data.userId}/${campaign.id}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("campaign-covers")
        .upload(filePath, file, { upsert: true });
      if (error) {
        toast.error(error.message);
        return;
      }
      const { data: pub } = supabase.storage
        .from("campaign-covers")
        .getPublicUrl(filePath);
      setEditCover(pub.publicUrl);
      toast.success("Sampul diunggah — klik Simpan Pengaturan untuk menerapkan");
    } finally {
      setIsUploadingCover(false);
    }
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateCampaignAction({
        campaignId: campaign.id,
        name: editName,
        setting: editSetting,
        description: editDesc,
        coverPath: editCover,
        rulesetId: editRuleset,
        difficulty: editDifficulty,
        status: editStatus,
        startDate: editStartDate,
      });
      if (res.ok) {
        toast.success("Pengaturan campaign diperbarui");
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal memperbarui campaign");
      }
    });
  }

  async function handleDeleteCampaign() {
    const ok = await codexConfirm({
      title: `Hapus Permanen "${campaign.name}"?`,
      message: "Tindakan ini tidak dapat dibatalkan.",
      bullets: [
        "Seluruh sesi, catatan, dan linimasa campaign akan dihapus",
        "Seluruh anggota campaign akan dilepas dari campaign ini",
      ],
      confirmLabel: "Hapus Permanen",
      variant: "danger",
    });
    if (!ok) {
      return;
    }
    startTransition(async () => {
      const res = await deleteCampaignAction(campaign.id);
      if (res.ok) {
        toast.success("Campaign berhasil dihapus");
        router.push("/campaigns");
      } else {
        toast.error(res.error ?? "Gagal menghapus campaign");
      }
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
      >
        <ArrowLeft className="size-3.5" /> {t.campaigns.allCampaignsBack}
      </Link>

      {/* Campaign Hero Banner */}
      <section className="panel-parchment-edge relative overflow-hidden rounded-md">
        {campaign.cover_path && (
          <div className="h-36 w-full overflow-hidden border-b border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={campaign.cover_path}
              alt={campaign.name}
              className="size-full object-cover opacity-75"
            />
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
                  {campaign.name}
                </h1>
                <PageHelpTooltip
                  pageKey="campaignDetail"
                  role={isDm ? "dm" : "player"}
                />
                <Badge className="bg-gold/20 text-gold-bright border border-gold/40 uppercase text-[10px]">
                  <Crown className="mr-1 size-3" />
                  {isDm ? t.topbar.dungeonMaster : t.topbar.player}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-border text-[10px] text-ink-secondary"
                >
                  {campaign.status === "active"
                    ? "Aktif"
                    : campaign.status === "planning"
                      ? "Persiapan"
                      : campaign.status === "on_hold"
                        ? "Jeda"
                        : campaign.status === "completed"
                          ? "Selesai"
                          : "Diarsipkan"}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-border text-[10px] text-ink-secondary"
                >
                  {campaign.difficulty === "casual"
                    ? "Santai"
                    : campaign.difficulty === "standard"
                      ? "Standar"
                      : campaign.difficulty === "hard"
                        ? "Sulit"
                        : "Mematikan"}{" "}
                  · {ruleset.shortName}
                </Badge>
                {isDm && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setEditInfoOpen(true)}
                    className="h-6 border-gold/40 bg-abyss/80 text-[11px] text-gold-bright hover:bg-gold hover:text-abyss"
                  >
                    <Pencil className="size-3" /> Edit Info Campaign
                  </Button>
                )}
              </div>
              {campaign.setting && (
                <p className="text-xs text-gold">Latar Dunia: {campaign.setting}</p>
              )}
              {campaign.description && (
                <p className="max-w-3xl text-sm text-ink-secondary">
                  {campaign.description}
                </p>
              )}
            </div>

            {isDm && (
              <div className="flex flex-col gap-2 shrink-0">
                <div className="flex flex-col gap-1.5 rounded-md border border-gold/30 bg-abyss/80 p-3">
                  <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                    {t.campaigns.inviteCodeLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-base font-bold tracking-widest text-gold-bright">
                      {campaign.invite_code}
                    </code>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={copyInvite}
                      aria-label="Copy invite code"
                    >
                      {copiedInvite ? (
                        <Check className="size-3.5 text-emerald-soft" />
                      ) : (
                        <Copy className="size-3.5 text-ink-secondary" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isPending}
                      onClick={handleRegenerateInvite}
                      className="border-border bg-surface text-[11px]"
                    >
                      <RefreshCw className="size-3" /> {t.campaigns.regenerateInvite}
                    </Button>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveTab("story")}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <BookOpen className="size-4" />
                  {loadedAdventurePackId
                    ? "Buka Panduan Cerita DM"
                    : "Muat Paket Cerita (3 Modul)"}
                </Button>
              </div>
            )}

            {/* Player Actions: Village/Tavern Shop Button + Keluar Campaign */}
            {!isOwner && (
              <div className="shrink-0 flex flex-wrap items-center gap-2">
                {!isDm && myMember?.character && effectiveShopOpen && data.campaignShop && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setPlayerShopOpen(true)}
                    className="bg-emerald-rpg text-parchment font-semibold hover:bg-emerald-rpg/90 shadow-md"
                  >
                    <Store className="size-4" />
                    Toko Dibuka DM — Belanja
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setLeaveConfirmOpen(true)}
                  className="border-crimson-rpg/50 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/25"
                >
                  <LogOut className="size-3.5" /> Keluar Campaign
                </Button>
              </div>
            )}
          </div>

          {/* Party Stats Strip */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-4 sm:grid-cols-5">
            <div className="rounded border border-border bg-abyss/60 px-3 py-2 text-xs">
              <p className="text-ink-muted">{t.campaigns.partyMembersStat}</p>
              <p className="font-mono text-base font-semibold text-parchment">
                {partyStats.memberCount} ({partyStats.readyCount})
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/60 px-3 py-2 text-xs">
              <p className="text-ink-muted">{t.analytics.sessionsLabel}</p>
              <p className="font-mono text-base font-semibold text-gold">
                #{campaign.current_session_number}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/60 px-3 py-2 text-xs">
              <p className="text-ink-muted">{t.campaigns.avgPartyLevelStat}</p>
              <p className="font-mono text-base font-semibold text-parchment">
                {partyStats.avgLevel}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/60 px-3 py-2 text-xs">
              <p className="text-ink-muted">{t.campaigns.avgPartyAcStat}</p>
              <p className="font-mono text-base font-semibold text-gold">
                {partyStats.avgAc}
              </p>
            </div>
            <div className="rounded border border-border bg-abyss/60 px-3 py-2 text-xs">
              <p className="text-ink-muted">{t.campaigns.combinedHpStat}</p>
              <p className="font-mono text-base font-semibold text-emerald-soft">
                {partyStats.hpSummary}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Campaign Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto no-scrollbar bg-obsidian border border-border p-1">
          {isDm && (
            <TabsTrigger
              value="story"
              className="shrink-0 text-xs text-gold-bright data-[state=active]:bg-gold/20 data-[state=active]:text-gold-bright"
            >
              <BookOpen className="mr-1.5 size-3.5 text-gold" /> Panduan Cerita
              <Lock className="ml-1 size-2.5 text-amber-400" />
            </TabsTrigger>
          )}
          <TabsTrigger value="members" className="shrink-0 text-xs">
            <Users className="mr-1.5 size-3.5" /> {t.campaigns.membersTab} (
            {members.length})
          </TabsTrigger>
          <TabsTrigger value="sessions" className="shrink-0 text-xs">
            <BookMarked className="mr-1.5 size-3.5" /> {t.campaigns.sessionsTab} (
            {sessions.length})
          </TabsTrigger>
          <TabsTrigger value="notes" className="shrink-0 text-xs">
            <Sparkles className="mr-1.5 size-3.5" /> {t.campaigns.notesTab} (
            {notes.length})
          </TabsTrigger>
          <TabsTrigger value="timeline" className="shrink-0 text-xs">
            <Clock className="mr-1.5 size-3.5" /> {t.campaigns.timelineTab} (
            {timeline.length})
          </TabsTrigger>
          <TabsTrigger value="analytics" className="shrink-0 text-xs">
            <BarChart3 className="mr-1.5 size-3.5" /> {t.campaigns.analyticsTab}
          </TabsTrigger>
          {isDm && (
            <TabsTrigger value="settings" className="shrink-0 text-xs">
              {t.campaigns.settingsTab}
            </TabsTrigger>
          )}
        </TabsList>

        {/* TAB 0 (DM-ONLY): INTERACTIVE DM STORY READER & ADVENTURE PACK LOADER */}
        {isDm && (
          <TabsContent value="story" className="space-y-4">
            <DmStoryReader
              campaignId={campaign.id}
              campaignName={campaign.name}
              campaignSetting={campaign.setting}
              campaignWorldMapPath={campaign.world_map_path}
              campaignShopOpen={effectiveShopOpen}
              userId={data.userId}
              worldLocations={worldLocations}
              loadedPackId={loadedAdventurePackId}
              customStory={customStory}
              storyProgress={storyProgress}
              members={members}
              skillCheckRequests={skillCheckRequests}
            />
          </TabsContent>
        )}

        {/* TAB 1: PARTY & ROLES */}
        <TabsContent value="members" className="space-y-4">
          {isDm && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/30 bg-obsidian/80 px-4 py-2.5">
              <p className="text-xs text-ink-secondary">
                Aksi cepat DM untuk anggota party — kirim Cek Skill, Short/Long Rest, atau Handout privat langsung dari sini.
              </p>
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  setPartyCheckMode("all");
                  setPartyCheckTarget(null);
                  setPartyCheckOpen(true);
                }}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Dices className="size-3.5" /> Kirim Cek Skill (Semua Party)
              </Button>
            </div>
          )}

          {/* Assign My Character to this Campaign */}
          {myCharacters.length > 0 && (
            <div className="panel-stone rounded-md p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-parchment">
                  {t.campaigns.linkCharacterTitle}
                </p>
                <p className="text-xs text-ink-muted">
                  {t.campaigns.linkCharacterSubtitle}
                </p>
              </div>
              <div className="w-60">
                <FantasySelect
                  size="sm"
                  value={myMember?.character?.id ?? ""}
                  onValueChange={handleLinkCharacter}
                  options={[
                    { value: "", label: t.campaigns.noCharacterLinked },
                    ...myCharacters.map((c) => ({
                      value: c.id,
                      label: `${c.name} (Lv ${c.level} ${c.class_name ?? ""})`,
                    })),
                  ]}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {members.map((m) => (
              <article
                key={m.userId}
                className="panel-stone rounded-md p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.character ? (
                      <CharacterAvatar
                        config={m.character.appearance_config}
                        portraitUrl={m.character.portrait_path}
                        speciesSlug={m.character.species_slug}
                        classSlug={m.character.class_slug}
                        name={m.character.name}
                        size="sm"
                      />
                    ) : (
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-md border border-gold/30 bg-abyss font-display text-sm font-bold text-gold">
                        {m.displayName[0]?.toUpperCase() ?? "A"}
                      </div>
                    )}
                    <div className="min-w-0">
                      {m.character ? (
                        <Link
                          href={`/characters/${m.character.id}`}
                          className="truncate block font-display text-base font-semibold text-parchment hover:text-gold"
                        >
                          {m.character.name}
                        </Link>
                      ) : (
                        <p className="truncate font-display text-base font-semibold text-parchment">
                          {m.displayName}
                        </p>
                      )}
                      <p className="text-xs text-ink-muted truncate">
                        {m.displayName}
                        {m.character
                          ? ` · Lv ${m.character.level} ${m.character.species_name ?? ""} ${m.character.class_name ?? ""}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className="border-gold/30 text-[10px] uppercase text-gold shrink-0"
                  >
                    {m.role === "dm" ? "DM" : t.topbar.player}
                  </Badge>
                </div>

                {m.character && (
                  <div className="flex items-center justify-between rounded border border-border bg-abyss/70 px-3 py-2 font-mono text-xs">
                    <span className="inline-flex items-center gap-1 text-emerald-soft">
                      <Heart className="size-3.5" /> {m.character.hit_points_current}/
                      {m.character.hit_points_max} HP
                    </span>
                    <span className="inline-flex items-center gap-1 text-gold">
                      <Shield className="size-3.5" /> AC {m.character.armor_class}
                    </span>
                  </div>
                )}

                {/* DM Quick Actions per Party Member */}
                {isDm && m.role !== "dm" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="xs"
                      disabled={isPending}
                      onClick={() => {
                        setPartyCheckMode("single");
                        setPartyCheckTarget({
                          userId: m.userId,
                          displayName: m.displayName,
                          characterId: m.character?.id ?? null,
                          characterName: m.character?.name ?? null,
                        });
                        setPartyCheckOpen(true);
                      }}
                      className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    >
                      <Dices className="size-3" /> Kirim Cek Skill
                    </Button>

                    {m.character && (
                      <>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            handleQuickMemberRest(
                              "short",
                              m.character!.id,
                              m.character!.name,
                            )
                          }
                          className="border-amber-400/45 bg-abyss text-amber-200 hover:bg-amber-950/40"
                        >
                          <Sun className="size-3" /> Short Rest
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            handleQuickMemberRest(
                              "long",
                              m.character!.id,
                              m.character!.name,
                            )
                          }
                          className="border-sky-400/45 bg-abyss text-sky-200 hover:bg-sky-950/40"
                        >
                          <Moon className="size-3" /> Long Rest
                        </Button>
                      </>
                    )}

                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        setPartyHandoutTarget({
                          userId: m.userId,
                          displayName: m.displayName,
                        });
                        setPartyHandoutTitle("");
                        setPartyHandoutSubtitle("");
                        setPartyHandoutUrl("");
                      }}
                      className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                    >
                      <Eye className="size-3" /> Kirim Handout
                    </Button>

                    {m.character && (
                      <Button
                        asChild
                        size="xs"
                        variant="outline"
                        className="border-border bg-abyss text-ink-secondary hover:text-parchment"
                      >
                        <Link href={`/characters/${m.character.id}`}>
                          <ExternalLink className="size-3" /> Lihat Karakter
                        </Link>
                      </Button>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                  <span
                    className={cn(
                      m.availability === "available"
                        ? "text-emerald-soft"
                        : m.availability === "tentative"
                          ? "text-gold"
                          : "text-crimson-soft",
                    )}
                  >
                    ●{" "}
                    {m.availability === "available"
                      ? t.party.available
                      : m.availability === "tentative"
                        ? t.party.tentative
                        : t.party.unavailable}
                  </span>

                  <div className="flex items-center gap-2">
                    {isDm && (
                      <div className="w-28">
                        <FantasySelect
                          size="sm"
                          disabled={isPending}
                          value={m.role}
                          onValueChange={(v) =>
                            handleChangeRole(m.userId, v as "dm" | "player")
                          }
                          options={[
                            { value: "dm", label: "DM" },
                            { value: "player", label: t.topbar.player },
                          ]}
                        />
                      </div>
                    )}
                    {(isDm || m.userId === data.userId) && (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => handleRemoveMember(m.userId, m.displayName)}
                        title={
                          m.userId === data.userId
                            ? "Keluar dari campaign"
                            : "Keluarkan anggota"
                        }
                        className="text-ink-muted hover:text-crimson-soft"
                      >
                        <UserMinus className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* TAB 2: SESSIONS & RICH JOURNAL */}
        <TabsContent value="sessions" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-secondary">
              Kronik sesi yang terlihat pemain, dipadukan dengan catatan rahasia khusus Dungeon Master.
            </p>
            {isDm && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingSession(null);
                  setSessionDialogOpen(true);
                }}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Plus className="size-4" /> Catat Sesi
              </Button>
            )}
          </div>

          {sessions.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Belum ada sesi yang dicatat.
            </div>
          ) : (
            <div className="space-y-4">
              {sessions.map((sess) => (
                <article
                  key={sess.id}
                  className="panel-stone rounded-md p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-gold">
                          Sesi #{sess.session_number}
                        </span>
                        <h3 className="font-display text-lg font-semibold text-parchment">
                          {sess.title}
                        </h3>
                        <Badge
                          variant="outline"
                          className="border-gold/30 text-[10px] capitalize text-gold"
                        >
                          {sess.status === "completed"
                            ? "Selesai"
                            : sess.status === "scheduled"
                              ? "Terjadwal"
                              : "Dibatalkan"}
                        </Badge>
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {sess.scheduled_at
                          ? new Date(sess.scheduled_at).toLocaleString("id-ID")
                          : "Belum dijadwalkan"}
                        {sess.location_summary ? ` · ${sess.location_summary}` : ""}
                      </p>
                    </div>

                    {isDm && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setEditingSession(sess);
                            setSessionDialogOpen(true);
                          }}
                          className="border-border bg-surface text-xs"
                        >
                          <Pencil className="size-3" /> Ubah
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          onClick={async () => {
                            const ok = await codexConfirm({
                              title: "Hapus Catatan Sesi?",
                              message: "Catatan sesi ini akan dihapus permanen dari linimasa campaign.",
                              confirmLabel: "Hapus",
                              variant: "danger",
                            });
                            if (!ok) return;
                            startTransition(async () => {
                              await deleteSessionAction(campaign.id, sess.id);
                              scheduleGlobalRouterRefresh(() => router.refresh());
                            });
                          }}
                          className="text-ink-muted hover:text-crimson-soft"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {sess.recap && (
                    <p className="whitespace-pre-line text-sm text-ink-secondary">
                      {sess.recap}
                    </p>
                  )}

                  {(sess.events.length > 0 ||
                    sess.decisions.length > 0 ||
                    sess.npcs_met.length > 0 ||
                    sess.loot.length > 0) && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      {sess.events.length > 0 && (
                        <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1">
                          <p className="font-semibold text-gold uppercase">Kejadian Penting</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                            {sess.events.map((ev, i) => (
                              <li key={i}>{ev}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {sess.decisions.length > 0 && (
                        <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1">
                          <p className="font-semibold text-gold uppercase">Keputusan Party</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                            {sess.decisions.map((dec, i) => (
                              <li key={i}>{dec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {sess.npcs_met.length > 0 && (
                        <div className="rounded border border-border bg-abyss/60 p-3 text-xs">
                          <span className="font-semibold text-gold uppercase">
                            NPC Ditemui:{" "}
                          </span>
                          <span className="text-ink-secondary">
                            {sess.npcs_met.join(", ")}
                          </span>
                        </div>
                      )}
                      {sess.loot.length > 0 && (
                        <div className="rounded border border-border bg-abyss/60 p-3 text-xs">
                          <span className="font-semibold text-gold uppercase">
                            Harta / Loot:{" "}
                          </span>
                          <span className="text-ink-secondary">
                            {sess.loot.join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {sess.quest_progress && (
                    <p className="text-xs text-emerald-soft">
                      Progres Quest: {sess.quest_progress}
                    </p>
                  )}

                  {isDm && sess.dmPrivateNotes && (
                    <div className="rounded border border-gold/35 bg-gold/5 p-3 text-xs space-y-1">
                      <p className="inline-flex items-center gap-1 font-semibold text-gold-bright">
                        <Lock className="size-3" /> Catatan {t.campaigns.dmOnlyBadge}
                      </p>
                      <p className="whitespace-pre-line text-ink-secondary">
                        {sess.dmPrivateNotes}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: CAMPAIGN NOTES (Party Shared & DM-Only) */}
        <TabsContent value="notes" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-secondary">
              Catatan bersama &amp; lore campaign. Dungeon Master dapat mengunci catatan rahasia (termasuk Panduan DM) agar tidak terlihat pemain.
            </p>
            <Button
              size="sm"
              onClick={() => setNoteOpen(true)}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-4" /> {t.campaigns.addNote}
            </Button>
          </div>

          {notes.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Belum ada catatan campaign.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {notes.map((n) => (
                <article
                  key={n.id}
                  className={cn(
                    "rounded-md p-4 space-y-2",
                    n.is_dm_only
                      ? "border border-gold/40 bg-gold/5"
                      : "panel-stone",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-semibold text-parchment">
                          {n.title}
                        </h3>
                        <Badge
                          variant="outline"
                          className="border-border text-[10px] text-ink-muted"
                        >
                          {n.category === "general"
                            ? "Umum"
                            : n.category === "lore"
                              ? "Lore"
                              : n.category === "npc"
                                ? "NPC"
                                : n.category === "quest"
                                  ? "Quest"
                                  : n.category === "secret"
                                    ? "Rahasia"
                                    : "Aturan Meja"}
                        </Badge>
                        {n.is_dm_only && (
                          <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px]">
                            <Lock className="mr-1 size-2.5" /> {t.campaigns.dmOnlyBadge}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-muted">
                        Oleh {n.authorName} · {new Date(n.updated_at).toLocaleDateString("id-ID")}
                      </p>
                    </div>
                    {(isDm || n.author_id === data.userId) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(n.id)}
                        className="rounded p-1 text-ink-muted hover:text-crimson-soft"
                        aria-label="Hapus catatan"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-ink-secondary">
                    {n.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </TabsContent>

        {/* TAB 4: CAMPAIGN TIMELINE */}
        <TabsContent value="timeline" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-ink-secondary">
              Rekam jejak kronologis alur cerita besar, pertempuran, dan tanggal dalam dunia campaign.
            </p>
            {isDm && (
              <Button
                size="sm"
                onClick={() => setTimelineOpen(true)}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Plus className="size-4" /> {t.campaigns.addTimelineEvent}
              </Button>
            )}
          </div>

          {timeline.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Belum ada peristiwa linimasa yang tercatat.
            </div>
          ) : (
            <ol className="relative ml-3 space-y-4 border-l-2 border-gold/35 pl-6">
              {timeline.map((ev) => (
                <li key={ev.id} className="relative panel-stone rounded-md p-4 space-y-1.5">
                  <span className="absolute -left-[33px] top-5 size-3 rounded-full border-2 border-gold bg-abyss" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev.in_world_date && (
                        <span className="font-mono text-xs text-gold">
                          {ev.in_world_date}
                        </span>
                      )}
                      <h3 className="font-display text-base font-semibold text-parchment">
                        {ev.title}
                      </h3>
                      {ev.is_dm_only && (
                        <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px]">
                          <Lock className="mr-1 size-2.5" /> Rahasia DM
                        </Badge>
                      )}
                    </div>
                    {isDm && (
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteTimelineEventAction(campaign.id, ev.id);
                            scheduleGlobalRouterRefresh(() => router.refresh());
                          });
                        }}
                        className="text-ink-muted hover:text-crimson-soft"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                  {ev.description && (
                    <p className="text-xs text-ink-secondary">{ev.description}</p>
                  )}
                  <p className="inline-flex items-center gap-1 text-[10px] text-ink-muted">
                    <Calendar className="size-3" /> {ev.event_date}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>

        {/* TAB 5: DM CAMPAIGN SETTINGS */}
        {isDm && (
          <TabsContent value="settings" className="space-y-6">
            <form
              onSubmit={handleSaveSettings}
              className="panel-stone rounded-md p-5 sm:p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold text-parchment">
                Administrasi Campaign
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="cs-name">Nama Campaign</Label>
                  <Input
                    id="cs-name"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="bg-surface border-border"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cs-setting">Latar Dunia / Wilayah</Label>
                  <Input
                    id="cs-setting"
                    value={editSetting}
                    onChange={(e) => setEditSetting(e.target.value)}
                    className="bg-surface border-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <FantasySelect
                    value={editStatus}
                    onValueChange={(v) => setEditStatus(v as CampaignStatus)}
                    options={[
                      { value: "planning", label: "Persiapan" },
                      { value: "active", label: "Aktif" },
                      { value: "on_hold", label: "Ditunda" },
                      { value: "completed", label: "Selesai" },
                      { value: "archived", label: "Diarsipkan" },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tingkat Kesulitan</Label>
                  <FantasySelect
                    value={editDifficulty}
                    onValueChange={(v) =>
                      setEditDifficulty(v as CampaignDifficulty)
                    }
                    options={[
                      { value: "casual", label: "Santai" },
                      { value: "standard", label: "Standar" },
                      { value: "hard", label: "Sulit" },
                      { value: "deadly", label: "Mematikan" },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Sistem Aturan</Label>
                  <FantasySelect
                    value={editRuleset}
                    onValueChange={setEditRuleset}
                    options={Object.values(RULESETS).map((r) => ({
                      value: r.id,
                      label: r.shortName,
                    }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cs-start">Tanggal Mulai</Label>
                  <Input
                    id="cs-start"
                    type="date"
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="bg-surface border-border"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cs-cover">Gambar Sampul Campaign</Label>
                <div className="flex gap-2">
                  <Input
                    id="cs-cover"
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    placeholder="https://… atau unggah spanduk"
                    className="bg-surface border-border"
                  />
                  <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-parchment hover:bg-surface-elevated">
                    {isUploadingCover ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5 text-gold" />
                    )}
                    Unggah
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cs-desc">Deskripsi</Label>
                <Textarea
                  id="cs-desc"
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {isOwner ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDeleteCampaign}
                    className="border-crimson-rpg/60 bg-crimson-rpg/15 text-crimson-soft hover:bg-crimson-rpg/25"
                  >
                    <Trash2 className="size-4" /> Hapus Campaign
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  Simpan Pengaturan
                </Button>
              </div>
            </form>
          </TabsContent>
        )}

        {/* TAB: CAMPAIGN ANALYTICS (Recharts) */}
        <TabsContent value="analytics" className="space-y-4">
          <CampaignAnalytics
            diceRolls={data.analytics.diceRolls}
            partyCharacters={members
              .map((m) => m.character)
              .filter((c): c is NonNullable<typeof c> => Boolean(c))}
            quests={data.analytics.quests}
            worldCounts={data.analytics.worldCounts}
          />
        </TabsContent>
      </Tabs>

      {/* Rich Session Editor Modal */}
      {sessionDialogOpen && (
        <SessionEditorDialog
          key={editingSession?.id ?? "new-session"}
          open={sessionDialogOpen}
          onOpenChange={setSessionDialogOpen}
          campaignId={campaign.id}
          defaultSessionNumber={(sessions[0]?.session_number ?? 0) + 1}
          editingSession={editingSession}
        />
      )}

      {/* New Note Modal */}
      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Tulis Catatan Campaign
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveNote} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2 space-y-1">
                <Label htmlFor="cn-title">Judul</Label>
                <Input
                  id="cn-title"
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Rumor di Tanjung Kelabu"
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label>Kategori</Label>
                <FantasySelect
                  value={noteCategory}
                  onValueChange={(v) =>
                    setNoteCategory(
                      v as "general" | "lore" | "npc" | "quest" | "secret" | "rules",
                    )
                  }
                  options={[
                    { value: "general", label: "Umum" },
                    { value: "lore", label: "Lore / Panduan" },
                    { value: "npc", label: "NPC" },
                    { value: "quest", label: "Quest" },
                    { value: "secret", label: "Rahasia" },
                    { value: "rules", label: "Aturan Meja" },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cn-body">Isi Catatan</Label>
              <Textarea
                id="cn-body"
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="bg-surface border-border"
              />
            </div>

            {isDm && (
              <div className="flex items-center justify-between rounded border border-gold/30 bg-abyss px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-gold-bright">
                    Catatan Rahasia Khusus DM
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Disembunyikan dari semua pemain lewat PostgreSQL RLS
                  </p>
                </div>
                <Switch checked={noteDmOnly} onCheckedChange={setNoteDmOnly} />
              </div>
            )}

            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                Simpan Catatan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Timeline Milestone Modal */}
      <Dialog open={timelineOpen} onOpenChange={setTimelineOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Tambah Peristiwa Linimasa
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddTimeline} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="tl-inworld">Tanggal / Era di Dunia</Label>
              <Input
                id="tl-inworld"
                value={tlDateLabel}
                onChange={(e) => setTlDateLabel(e.target.value)}
                placeholder="Hari ke-4 · Bulan Kabut"
                className="bg-surface border-border"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tl-title">Judul Peristiwa *</Label>
              <Input
                id="tl-title"
                required
                value={tlTitle}
                onChange={(e) => setTlTitle(e.target.value)}
                placeholder="Runtuhnya Segel Benteng Kabut"
                className="bg-surface border-border"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tl-desc">Deskripsi</Label>
              <Textarea
                id="tl-desc"
                rows={3}
                value={tlDesc}
                onChange={(e) => setTlDesc(e.target.value)}
                className="bg-surface border-border"
              />
            </div>
            <div className="flex items-center justify-between rounded border border-gold/30 bg-abyss px-3 py-2">
              <span className="text-xs text-gold-bright">Peristiwa Rahasia Khusus DM</span>
              <Switch checked={tlDmOnly} onCheckedChange={setTlDmOnly} />
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                Tambah ke Linimasa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DM-Only Quick Edit Campaign Header Metadata Modal */}
      {isDm && (
        <Dialog open={editInfoOpen} onOpenChange={setEditInfoOpen}>
          <DialogContent className="border-gold/40 bg-obsidian text-parchment sm:max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
                <Pencil className="size-4 text-gold" /> Edit Info Campaign
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await updateCampaignAction({
                    campaignId: campaign.id,
                    name: editName,
                    setting: editSetting,
                    description: editDesc,
                    coverPath: editCover,
                    rulesetId: editRuleset,
                    difficulty: editDifficulty,
                    status: editStatus,
                    startDate: editStartDate,
                  });
                  if (!res.ok) {
                    toast.error(res.error ?? "Gagal memperbarui info campaign.");
                    return;
                  }
                  toast.success("Info campaign berhasil diperbarui!");
                  setEditInfoOpen(false);
                  scheduleGlobalRouterRefresh(() => router.refresh());
                });
              }}
              className="space-y-3.5"
            >
              <div className="space-y-1">
                <Label htmlFor="hdr-edit-name">Nama Campaign</Label>
                <Input
                  id="hdr-edit-name"
                  required
                  minLength={2}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="bg-abyss border-border"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Gaya Main / Tone</Label>
                  <FantasySelect
                    size="sm"
                    value={editDifficulty}
                    onValueChange={(v) =>
                      setEditDifficulty(v as CampaignDifficulty)
                    }
                    options={[
                      { value: "casual", label: "Santai" },
                      { value: "standard", label: "Standar" },
                      { value: "hard", label: "Sulit" },
                      { value: "deadly", label: "Mematikan" },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Ruleset</Label>
                  <FantasySelect
                    size="sm"
                    value={editRuleset}
                    onValueChange={setEditRuleset}
                    options={Object.values(RULESETS).map((rs) => ({
                      value: rs.id,
                      label: rs.shortName,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Status</Label>
                  <FantasySelect
                    size="sm"
                    value={editStatus}
                    onValueChange={(v) => setEditStatus(v as CampaignStatus)}
                    options={[
                      { value: "planning", label: "Persiapan" },
                      { value: "active", label: "Aktif" },
                      { value: "on_hold", label: "Jeda" },
                      { value: "completed", label: "Selesai" },
                      { value: "archived", label: "Diarsipkan" },
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hdr-edit-setting">Latar Dunia</Label>
                <Input
                  id="hdr-edit-setting"
                  value={editSetting}
                  onChange={(e) => setEditSetting(e.target.value)}
                  placeholder="Mis. Lembah Batu Kelabu"
                  className="bg-abyss border-border"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="hdr-edit-desc">Deskripsi / Sinopsis</Label>
                <Textarea
                  id="hdr-edit-desc"
                  rows={4}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="Ceritakan premis campaign untuk para pemain..."
                  className="bg-abyss border-border"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditInfoOpen(false)}
                  className="border-border bg-abyss text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  Simpan Perubahan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* DM Party Quick Skill Check Dialog */}
      {isDm && (
        <DmSkillCheckDialog
          open={partyCheckOpen}
          onOpenChange={setPartyCheckOpen}
          campaignId={campaign.id}
          rulesetId={campaign.ruleset_id}
          targetMode={partyCheckMode}
          targetMember={partyCheckTarget}
        />
      )}

      {/* DM Party Quick Private Handout Dialog */}
      {isDm && (
        <Dialog
          open={Boolean(partyHandoutTarget)}
          onOpenChange={(open) => {
            if (!open) setPartyHandoutTarget(null);
          }}
        >
          <DialogContent className="max-w-[94vw] sm:max-w-lg border-gold/45 bg-obsidian text-parchment">
            <DialogHeader>
              <DialogTitle className="font-display text-lg text-gold-bright">
                Kirim Handout Privat ke {partyHandoutTarget?.displayName}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSendPrivateHandout} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Judul Handout</Label>
                <Input
                  value={partyHandoutTitle}
                  onChange={(e) => setPartyHandoutTitle(e.target.value)}
                  placeholder="Mis. Surat Rahasia / Potret NPC"
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Deskripsi Singkat (Opsional)</Label>
                <Input
                  value={partyHandoutSubtitle}
                  onChange={(e) => setPartyHandoutSubtitle(e.target.value)}
                  placeholder="Catatan singkat yang terlihat pemain..."
                  className="bg-abyss border-border text-xs"
                />
              </div>
              <StoryAssetPicker
                kind="scene"
                value={partyHandoutUrl}
                userId={data.userId}
                label="Pilih gambar dari galeri atau upload sendiri:"
                onChange={(url) => setPartyHandoutUrl(url)}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPartyHandoutTarget(null)}
                  className="border-border bg-abyss text-parchment"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isPending || !partyHandoutUrl.trim()}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                  Kirim ke {partyHandoutTarget?.displayName}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Player-Accessible Village/Tavern Shop Modal */}
      {!isDm && myMember?.character && (
        <VillageShopModal
          open={playerShopOpen}
          onOpenChange={setPlayerShopOpen}
          campaignId={campaign.id}
          shop={campaignShop ?? getShopForPack(loadedAdventurePackId)}
          characters={
            [
              {
                id: myMember.character.id,
                name: myMember.character.name,
                ownerName: myMember.displayName,
                className: myMember.character.class_name ?? "Adventurer",
                level: myMember.character.level,
                pp: myMember.character.pp ?? 0,
                gp: myMember.character.gp ?? 0,
                ep: myMember.character.ep ?? 0,
                sp: myMember.character.sp ?? 0,
                cp: myMember.character.cp ?? 0,
              },
            ] satisfies ShopBuyerCharacter[]
          }
          locale={locale}
        />
      )}
      {/* Confirmation Dialog: Keluar Campaign */}
      <Dialog open={leaveConfirmOpen} onOpenChange={setLeaveConfirmOpen}>
        <DialogContent className="border-crimson-rpg/50 bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-crimson-soft flex items-center gap-2">
              <LogOut className="size-4" /> Keluar dari Campaign?
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary leading-relaxed">
              Kamu akan keluar dari{" "}
              <strong className="text-parchment">{campaign.name}</strong> dan tautan karaktermu ke campaign ini akan dilepas (karaktermu sendiri tetap aman dan tidak dihapus).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setLeaveConfirmOpen(false)}
              className="border-border bg-surface text-parchment"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleConfirmLeaveCampaign}
              className="bg-crimson-rpg text-parchment font-semibold hover:bg-crimson-rpg/90"
            >
              {isPending && <Loader2 className="size-3.5 animate-spin" />}
              Ya, Keluar Campaign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
