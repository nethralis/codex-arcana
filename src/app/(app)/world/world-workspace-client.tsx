"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckSquare,
  Compass,
  Crown,
  Dices,
  EyeOff,
  Flag,
  Loader2,
  Lock,
  MapPin,
  MapPinOff,
  Minus,
  Pencil,
  Plus,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Square,
  Store,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  WorldFaction,
  WorldLocation,
  WorldNpc,
  WorldQuest,
  WorldWorkspaceData,
} from "@/lib/data/world-data";
import {
  addQuestObjectiveAction,
  adjustFactionReputationAction,
  createFactionAction,
  createLocationAction,
  createNpcAction,
  createQuestAction,
  deleteFactionAction,
  deleteLocationAction,
  deleteNpcAction,
  deleteQuestAction,
  deleteQuestObjectiveAction,
  pinLocationAction,
  saveNpcSecretsAction,
  toggleQuestObjectiveAction,
  updateCampaignWorldMapAction,
  updateFactionAction,
  updateLocationAction,
  updateNpcAction,
  updateQuestAction,
  updateQuestStatusAction,
} from "./actions";
import { DmAssistantPanel } from "./dm-assistant-panel";
import {
  clampReputationTier,
  getReputationTierMeta,
} from "@/game/world/faction-reputation";
import { InteractiveAtlasMap } from "@/components/world/interactive-atlas-map";
import { StoryAssetPicker } from "@/components/campaigns/story-asset-picker";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n/use-i18n";
import { cn } from "@/lib/utils";

const LOCATION_TYPES = [
  { value: "continent", label: "Benua" },
  { value: "kingdom", label: "Kerajaan" },
  { value: "region", label: "Wilayah" },
  { value: "city", label: "Kota Besar" },
  { value: "town", label: "Kota Kecil" },
  { value: "village", label: "Desa" },
  { value: "dungeon", label: "Dungeon / Reruntuhan" },
  { value: "tavern", label: "Kedai / Penginapan" },
  { value: "landmark", label: "Landmark" },
  { value: "wilderness", label: "Alam Liar" },
  { value: "plane", label: "Alam Dimensi" },
] as const;

const DISPOSITION_LABELS: Record<string, string> = {
  ally: "Sekutu",
  friendly: "Ramah",
  neutral: "Netral",
  suspicious: "Mencurigakan",
  hostile: "Musuh",
  deceased: "Gugur",
};

const QUEST_STATUS_LABELS: Record<string, string> = {
  all: "Semua",
  active: "Aktif",
  available: "Tersedia",
  completed: "Selesai",
  failed: "Gagal",
};

const DISPOSITION_COLORS: Record<string, string> = {
  ally: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  friendly: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  neutral: "border-border bg-obsidian text-ink-secondary",
  suspicious: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  hostile: "border-crimson/50 bg-crimson/20 text-red-300",
  deceased: "border-zinc-700 bg-zinc-900 text-zinc-400 line-through",
};

const QUEST_STATUS_COLORS: Record<string, string> = {
  active: "border-gold/50 bg-gold/15 text-gold-bright",
  available: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  completed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  failed: "border-crimson/50 bg-crimson/20 text-red-300",
};

const RANDOM_NPCS = [
  { name: "Vaelen Ironquill", role: "Arsiparis & Penadah", species: "Elf", personality: "Berbicara dengan teka-teki pelan dan terus memoles kacamata kuningannya.", motivation: "Menemukan buku catatan besar yang dicuri sebelum serikat mengetahuinya.", secret: "Diam-diam membocorkan informasi kepada sindikat pencuri saingan." },
  { name: "Bramwell Copperkettle", role: "Pemilik Kedai Gelas Abu", species: "Halfling", personality: "Tertawa lepas dan mengingat minuman favorit setiap petualang.", motivation: "Menjaga kedainya bebas utang meski pajak kerajaan makin mencekik.", secret: "Menyembunyikan pintu rahasia penyelundup di balik tong anggur." },
  { name: "Nyonya Seraphina Vance", role: "Hakim Distrik Atas", species: "Human", personality: "Sikap sedingin es, tidak pernah meninggikan suara.", motivation: "Mengamankan kursi keluarganya di Dewan Obsidian.", secret: "Terikat perjanjian darah dengan Archfey yang terkurung di bawah benteng." },
  { name: "Thorgar Ashbeard", role: "Empu Rune Master", species: "Dwarf", personality: "Blak-blakan, tidak sabaran pada pemula, memuja baja berkualitas.", motivation: "Menempa ulang Palu Khaz-Dorn yang hancur.", secret: "Tahu terowongan belakang terlupakan menuju tambang tenggelam." },
  { name: "Nyx Emberveil", role: "Apoteker Pengelana", species: "Tiefling", personality: "Senyum jahil, tubuhnya beraroma ozon dan kayu manis.", motivation: "Mengumpulkan bahan langka dari celah dimensi.", secret: "Hewan familiar-nya sebenarnya adalah mentor warlock-nya yang terkena kutukan." },
];

const RANDOM_HOOKS = [
  { title: "Lentera yang Menyala Terbalik", summary: "Setiap tengah malam di mercusuar pelabuhan, apinya berubah ungu dan kapal hantu berlabuh singkat di balik kabut.", reward: "350 GP + Lentera Penyingkap" },
  { title: "Bisikan di Bawah Menara Lonceng", summary: "Penduduk mendengar lonceng perunggu berbunyi dari bawah sungai kering; dua pengintai yang menyelidiki tidak pernah kembali.", reward: "400 GP + Jasa Kepala Desa" },
  { title: "Buku Catatan Kafilah Merah yang Hilang", summary: "Konvoi dagang tiba dengan selamat, namun tak satu pun pengawal mengingat perjalanan tiga hari terakhir.", reward: "500 GP + 2 Ramuan Penyembuh Besar" },
  { title: "Sumpah Ksatria Hampa", summary: "Sebuah zirah kuno berjalan di persimpangan saat senja, menantang pelintas dalam duel non-mematikan demi lambang lama.", reward: "250 GP + Pedang Panjang +1" },
];

function resolveDefaultWorldMap(
  campaignName?: string | null,
  campaignSetting?: string | null,
): string {
  const haystack = `${campaignName ?? ""} ${campaignSetting ?? ""}`.toLowerCase();
  if (haystack.includes("puncak bara") || haystack.includes("khaz-raka") || haystack.includes("naga")) {
    return "/maps/puncak-bara.jpg";
  }
  if (
    haystack.includes("obsidian") ||
    haystack.includes("valdoria") ||
    haystack.includes("makam") ||
    haystack.includes("ksatria") ||
    haystack.includes("lembah batu")
  ) {
    return "/maps/menara-obsidian.jpg";
  }
  return "/maps/benteng-kabut-abu.jpg";
}

export function WorldWorkspaceClient({ data }: { data: WorldWorkspaceData }) {
  const router = useRouter();
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();

  // Search & Filters
  const [search, setSearch] = useState("");
  const [questStatusFilter, setQuestStatusFilter] = useState("all");

  // Interactive Atlas Pin Placement + Custom Map Upload state
  const [pinningLocationId, setPinningLocationId] = useState<string | null>(null);
  const [localPinOverrides, setLocalPinOverrides] = useState<
    Record<string, { map_x: number | null; map_y: number | null }>
  >({});
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    data.locations[0]?.id ?? null,
  );
  const [isUploadingMap, setIsUploadingMap] = useState(false);
  const [worldMapUrl, setWorldMapUrl] = useState<string | null>(data.worldMapUrl);
  const [mapViewMode, setMapViewMode] = useState<"map" | "grid">("map");
  const effectiveMapUrl =
    worldMapUrl || resolveDefaultWorldMap(data.campaignName, data.campaignSetting);

  // Create Location Form
  const [showLocForm, setShowLocForm] = useState(false);
  const [locName, setLocName] = useState("");
  const [locType, setLocType] = useState<(typeof LOCATION_TYPES)[number]["value"]>("city");
  const [locParent, setLocParent] = useState<string>("none");
  const [locSummary, setLocSummary] = useState("");
  const [locLore, setLocLore] = useState("");
  const [locDmOnly, setLocDmOnly] = useState(false);

  // Create NPC Form
  const [showNpcForm, setShowNpcForm] = useState(false);
  const [npcName, setNpcName] = useState("");
  const [npcRole, setNpcRole] = useState("");
  const [npcSpecies, setNpcSpecies] = useState("");
  const [npcAlignment, setNpcAlignment] = useState("Neutral");
  const [npcDisposition, setNpcDisposition] = useState<
    "ally" | "friendly" | "neutral" | "suspicious" | "hostile" | "deceased"
  >("neutral");
  const [npcLocationId, setNpcLocationId] = useState("none");
  const [npcFactionId, setNpcFactionId] = useState("none");
  const [npcAppearance, setNpcAppearance] = useState("");
  const [npcPersonality, setNpcPersonality] = useState("");
  const [npcMotivation, setNpcMotivation] = useState("");
  const [npcDmOnly, setNpcDmOnly] = useState(false);
  const [npcDmSecrets, setNpcDmSecrets] = useState("");
  const [npcDmPlotHooks, setNpcDmPlotHooks] = useState("");
  const [npcDmStatblock, setNpcDmStatblock] = useState("");

  // Inline DM Secret Editor per NPC
  const [editingSecretNpcId, setEditingSecretNpcId] = useState<string | null>(null);
  const [editSecretsText, setEditSecretsText] = useState("");
  const [editHooksText, setEditHooksText] = useState("");
  const [editStatblockText, setEditStatblockText] = useState("");

  // Create Quest Form
  const [showQuestForm, setShowQuestForm] = useState(false);
  const [questTitle, setQuestTitle] = useState("");
  const [questSummary, setQuestSummary] = useState("");
  const [questStatus, setQuestStatus] = useState<
    "available" | "active" | "completed" | "failed"
  >("active");
  const [questPriority, setQuestPriority] = useState<
    "main" | "side" | "personal" | "urgent"
  >("main");
  const [questReward, setQuestReward] = useState("");
  const [questGiverId, setQuestGiverId] = useState("none");
  const [questLocationId, setQuestLocationId] = useState("none");
  const [questDmOnly, setQuestDmOnly] = useState(false);
  const [questObjectivesText, setQuestObjectivesText] = useState("");
  const [newObjectiveByQuest, setNewObjectiveByQuest] = useState<Record<string, string>>({});

  // Create Faction Form
  const [showFactionForm, setShowFactionForm] = useState(false);
  const [facName, setFacName] = useState("");
  const [facAlignment, setFacAlignment] = useState("Neutral");
  const [facStanding, setFacStanding] = useState<
    "allied" | "friendly" | "neutral" | "wary" | "hostile"
  >("neutral");
  const [facHqId, setFacHqId] = useState("none");
  const [facGoals, setFacGoals] = useState("");
  const [facDesc, setFacDesc] = useState("");
  const [facDmOnly, setFacDmOnly] = useState(false);

  // DM Spark Generator state
  const [sparkNpc, setSparkNpc] = useState(RANDOM_NPCS[0]!);
  const [sparkHook, setSparkHook] = useState(RANDOM_HOOKS[0]!);

  // Full CRUD Edit Modals (Location, Faction, NPC, Quest)
  const [editingLocation, setEditingLocation] = useState<WorldLocation | null>(null);
  const [eLocName, setELocName] = useState("");
  const [eLocType, setELocType] = useState<(typeof LOCATION_TYPES)[number]["value"]>("city");
  const [eLocParent, setELocParent] = useState("none");
  const [eLocSummary, setELocSummary] = useState("");
  const [eLocLore, setELocLore] = useState("");
  const [eLocVisible, setELocVisible] = useState(true);

  const [editingFaction, setEditingFaction] = useState<WorldFaction | null>(null);
  const [eFacName, setEFacName] = useState("");
  const [eFacAlignment, setEFacAlignment] = useState("");
  const [eFacStanding, setEFacStanding] = useState<
    "allied" | "friendly" | "neutral" | "wary" | "hostile"
  >("neutral");
  const [eFacHqId, setEFacHqId] = useState("none");
  const [eFacGoals, setEFacGoals] = useState("");
  const [eFacDesc, setEFacDesc] = useState("");
  const [eFacVisible, setEFacVisible] = useState(true);

  const [editingNpc, setEditingNpc] = useState<WorldNpc | null>(null);
  const [eNpcName, setENpcName] = useState("");
  const [eNpcRole, setENpcRole] = useState("");
  const [eNpcSpecies, setENpcSpecies] = useState("");
  const [eNpcAlignment, setENpcAlignment] = useState("");
  const [eNpcDisposition, setENpcDisposition] = useState<
    "ally" | "friendly" | "neutral" | "suspicious" | "hostile" | "deceased"
  >("neutral");
  const [eNpcLocationId, setENpcLocationId] = useState("none");
  const [eNpcFactionId, setENpcFactionId] = useState("none");
  const [eNpcPortrait, setENpcPortrait] = useState("");
  const [eNpcAppearance, setENpcAppearance] = useState("");
  const [eNpcPersonality, setENpcPersonality] = useState("");
  const [eNpcMotivation, setENpcMotivation] = useState("");
  const [eNpcVisible, setENpcVisible] = useState(true);
  const [eNpcSecrets, setENpcSecrets] = useState("");
  const [eNpcPlotHooks, setENpcPlotHooks] = useState("");
  const [eNpcStatblock, setENpcStatblock] = useState("");

  const [editingQuest, setEditingQuest] = useState<WorldQuest | null>(null);
  const [eQuestTitle, setEQuestTitle] = useState("");
  const [eQuestSummary, setEQuestSummary] = useState("");
  const [eQuestStatus, setEQuestStatus] = useState<
    "available" | "active" | "completed" | "failed"
  >("active");
  const [eQuestPriority, setEQuestPriority] = useState<
    "main" | "side" | "personal" | "urgent"
  >("main");
  const [eQuestReward, setEQuestReward] = useState("");
  const [eQuestGiverId, setEQuestGiverId] = useState("none");
  const [eQuestLocationId, setEQuestLocationId] = useState("none");
  const [eQuestVisible, setEQuestVisible] = useState(true);

  // Merge optimistic pin overrides onto server locations for 0ms drag/place/unpin feel
  const effectiveLocations = useMemo(
    () =>
      data.locations.map((loc) => {
        const ov = localPinOverrides[loc.id];
        return ov ? { ...loc, map_x: ov.map_x, map_y: ov.map_y } : loc;
      }),
    [data.locations, localPinOverrides],
  );

  const locationMap = useMemo(
    () => new Map(effectiveLocations.map((l) => [l.id, l])),
    [effectiveLocations],
  );
  const factionMap = useMemo(
    () => new Map(data.factions.map((f) => [f.id, f])),
    [data.factions],
  );
  const npcMap = useMemo(
    () => new Map(data.npcs.map((n) => [n.id, n])),
    [data.npcs],
  );

  const q = search.trim().toLowerCase();
  const filteredLocations = useMemo(
    () =>
      effectiveLocations.filter(
        (l) =>
          !q ||
          l.name.toLowerCase().includes(q) ||
          l.location_type.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q),
      ),
    [effectiveLocations, q],
  );
  const filteredNpcs = useMemo(
    () =>
      data.npcs.filter(
        (n) =>
          !q ||
          n.name.toLowerCase().includes(q) ||
          n.title_role.toLowerCase().includes(q) ||
          n.species.toLowerCase().includes(q),
      ),
    [data.npcs, q],
  );
  const filteredQuests = useMemo(
    () =>
      data.quests.filter((quest) => {
        if (questStatusFilter !== "all" && quest.status !== questStatusFilter) {
          return false;
        }
        return (
          !q ||
          quest.title.toLowerCase().includes(q) ||
          quest.summary.toLowerCase().includes(q)
        );
      }),
    [data.quests, questStatusFilter, q],
  );
  const filteredFactions = useMemo(
    () =>
      data.factions.filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.goals.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q),
      ),
    [data.factions, q],
  );

  const selectedLocation: WorldLocation | null =
    effectiveLocations.find((l) => l.id === selectedLocationId) ??
    effectiveLocations[0] ??
    null;

  if (!data.campaignId) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.world.eyebrow}
          </p>
          <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
            {t.world.titleFallback}
          </h1>
        </div>
        <div className="panel-stone rounded-md p-8 text-center space-y-4">
          <Compass className="mx-auto size-10 text-gold/70" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            {t.world.selectCampaignFirst}
          </h2>
          <Button asChild className="bg-gold text-abyss hover:bg-gold-bright">
            <Link href="/campaigns">{t.world.goToCampaigns}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const campaignId = data.campaignId;

  function startPinningLocation(loc: WorldLocation) {
    if (!data.isDm) return;
    if (pinningLocationId === loc.id) {
      setPinningLocationId(null);
      toast.info("Mode pasang pin dibatalkan.");
      return;
    }
    setSelectedLocationId(loc.id);
    setPinningLocationId(loc.id);
    toast.info(`📍 Klik titik di peta untuk menaruh pin "${loc.name}"`, {
      id: "world-pin-mode",
      duration: 5000,
    });
  }

  function handleSavePinCoordinates(
    targetId: string,
    mapX: number,
    mapY: number,
    isDragMove = false,
  ) {
    if (!data.isDm) return;
    const locName = locationMap.get(targetId)?.name ?? "Lokasi";
    setPinningLocationId(null);
    setSelectedLocationId(targetId);
    setLocalPinOverrides((prev) => ({
      ...prev,
      [targetId]: { map_x: mapX, map_y: mapY },
    }));

    startTransition(async () => {
      const res = await pinLocationAction({ locationId: targetId, mapX, mapY });
      if (res.error) {
        toast.error(res.error);
        setLocalPinOverrides((prev) => {
          const next = { ...prev };
          delete next[targetId];
          return next;
        });
      } else {
        toast.success(
          isDragMove
            ? `📍 Pin "${locName}" dipindahkan ke (${mapX}%, ${mapY}%)`
            : `📍 Pin "${locName}" tersimpan di (${mapX}%, ${mapY}%)`,
          { id: "world-pin-saved", duration: 4000 },
        );
        router.refresh();
      }
    });
  }

  function handleUnpinLocation(loc: WorldLocation) {
    if (!data.isDm) return;
    if (pinningLocationId === loc.id) setPinningLocationId(null);
    setLocalPinOverrides((prev) => ({
      ...prev,
      [loc.id]: { map_x: null, map_y: null },
    }));
    startTransition(async () => {
      const res = await pinLocationAction({
        locationId: loc.id,
        mapX: null,
        mapY: null,
      });
      if (res.error) {
        toast.error(res.error);
        setLocalPinOverrides((prev) => {
          const next = { ...prev };
          delete next[loc.id];
          return next;
        });
      } else {
        toast.success(`Pin "${loc.name}" dilepas dari peta.`, {
          id: "world-pin-removed",
          duration: 4000,
        });
        router.refresh();
      }
    });
  }

  function openEditLocationModal(loc: WorldLocation) {
    setEditingLocation(loc);
    setELocName(loc.name);
    const validType = LOCATION_TYPES.some((lt) => lt.value === loc.location_type)
      ? (loc.location_type as (typeof LOCATION_TYPES)[number]["value"])
      : "city";
    setELocType(validType);
    setELocParent(loc.parent_location_id ?? "none");
    setELocSummary(loc.summary ?? "");
    setELocLore(loc.lore ?? "");
    setELocVisible(!loc.is_dm_only);
  }

  function handleSaveLocationEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLocation) return;
    startTransition(async () => {
      const res = await updateLocationAction({
        locationId: editingLocation.id,
        campaignId,
        name: eLocName,
        locationType: eLocType,
        parentLocationId: eLocParent === "none" ? null : eLocParent,
        summary: eLocSummary,
        lore: eLocLore,
        isVisibleToPlayers: eLocVisible,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`Lokasi "${eLocName.trim()}" berhasil diperbarui!`);
        setEditingLocation(null);
        router.refresh();
      }
    });
  }

  function openEditFactionModal(fac: WorldFaction) {
    setEditingFaction(fac);
    setEFacName(fac.name);
    setEFacAlignment(fac.alignment ?? "");
    const validStanding = (
      ["allied", "friendly", "neutral", "wary", "hostile"] as const
    ).includes(fac.standing as "neutral")
      ? (fac.standing as "allied" | "friendly" | "neutral" | "wary" | "hostile")
      : "neutral";
    setEFacStanding(validStanding);
    setEFacHqId(fac.headquarters_location_id ?? "none");
    setEFacGoals(fac.goals ?? "");
    setEFacDesc(fac.description ?? "");
    setEFacVisible(!fac.is_dm_only);
  }

  function handleSaveFactionEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFaction) return;
    startTransition(async () => {
      const res = await updateFactionAction({
        factionId: editingFaction.id,
        campaignId,
        name: eFacName,
        headquartersLocationId: eFacHqId === "none" ? null : eFacHqId,
        alignment: eFacAlignment,
        standing: eFacStanding,
        goals: eFacGoals,
        description: eFacDesc,
        isVisibleToPlayers: eFacVisible,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`Fraksi "${eFacName.trim()}" berhasil diperbarui!`);
        setEditingFaction(null);
        router.refresh();
      }
    });
  }

  function openEditNpcModal(npc: WorldNpc) {
    setEditingNpc(npc);
    setENpcName(npc.name);
    setENpcRole(npc.title_role ?? "");
    setENpcSpecies(npc.species ?? "");
    setENpcAlignment(npc.alignment ?? "");
    const validDisp = (
      ["ally", "friendly", "neutral", "suspicious", "hostile", "deceased"] as const
    ).includes(npc.disposition as "neutral")
      ? (npc.disposition as
          | "ally"
          | "friendly"
          | "neutral"
          | "suspicious"
          | "hostile"
          | "deceased")
      : "neutral";
    setENpcDisposition(validDisp);
    setENpcLocationId(npc.location_id ?? "none");
    setENpcFactionId(npc.faction_id ?? "none");
    setENpcPortrait(npc.portrait_url ?? "");
    setENpcAppearance(npc.appearance ?? "");
    setENpcPersonality(npc.personality ?? "");
    setENpcMotivation(npc.motivation ?? "");
    setENpcVisible(!npc.is_dm_only);
    setENpcSecrets(npc.dm_secrets?.secrets ?? "");
    setENpcPlotHooks(npc.dm_secrets?.plot_hooks ?? "");
    setENpcStatblock(npc.dm_secrets?.statblock_notes ?? "");
  }

  function handleSaveNpcEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingNpc) return;
    startTransition(async () => {
      const res = await updateNpcAction({
        npcId: editingNpc.id,
        campaignId,
        name: eNpcName,
        titleRole: eNpcRole,
        species: eNpcSpecies,
        alignment: eNpcAlignment,
        disposition: eNpcDisposition,
        locationId: eNpcLocationId === "none" ? null : eNpcLocationId,
        factionId: eNpcFactionId === "none" ? null : eNpcFactionId,
        portraitUrl: eNpcPortrait.trim() || null,
        appearance: eNpcAppearance,
        personality: eNpcPersonality,
        motivation: eNpcMotivation,
        isVisibleToPlayers: eNpcVisible,
        dmSecrets: eNpcSecrets,
        dmPlotHooks: eNpcPlotHooks,
        dmStatblockNotes: eNpcStatblock,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`NPC "${eNpcName.trim()}" berhasil diperbarui!`);
        setEditingNpc(null);
        router.refresh();
      }
    });
  }

  function openEditQuestModal(quest: WorldQuest) {
    setEditingQuest(quest);
    setEQuestTitle(quest.title);
    setEQuestSummary(quest.summary ?? "");
    const validStatus = (
      ["available", "active", "completed", "failed"] as const
    ).includes(quest.status as "active")
      ? (quest.status as "available" | "active" | "completed" | "failed")
      : "active";
    setEQuestStatus(validStatus);
    const validPrio = (
      ["main", "side", "personal", "urgent"] as const
    ).includes(quest.priority as "main")
      ? (quest.priority as "main" | "side" | "personal" | "urgent")
      : "main";
    setEQuestPriority(validPrio);
    setEQuestReward(quest.reward_summary ?? "");
    setEQuestGiverId(quest.quest_giver_npc_id ?? "none");
    setEQuestLocationId(quest.location_id ?? "none");
    setEQuestVisible(!quest.is_dm_only);
  }

  function handleSaveQuestEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingQuest) return;
    startTransition(async () => {
      const res = await updateQuestAction({
        questId: editingQuest.id,
        campaignId,
        title: eQuestTitle,
        summary: eQuestSummary,
        status: eQuestStatus,
        priority: eQuestPriority,
        rewardSummary: eQuestReward,
        questGiverNpcId: eQuestGiverId === "none" ? null : eQuestGiverId,
        locationId: eQuestLocationId === "none" ? null : eQuestLocationId,
        isVisibleToPlayers: eQuestVisible,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`Quest "${eQuestTitle.trim()}" berhasil diperbarui!`);
        setEditingQuest(null);
        router.refresh();
      }
    });
  }

  async function handleWorldMapUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !data.isDm) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Ukuran gambar peta maksimal 10 MB.");
      return;
    }

    setIsUploadingMap(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${data.userId}/${campaignId}-world-map-${Date.now()}.${ext}`;
      const upload = await supabase.storage
        .from("world-maps")
        .upload(filePath, file, { upsert: true });

      if (upload.error) {
        toast.error(upload.error.message);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("world-maps").getPublicUrl(filePath);

      const saved = await updateCampaignWorldMapAction({
        campaignId,
        worldMapPath: publicUrl,
      });
      if (saved.error) {
        toast.error(saved.error);
        return;
      }

      setWorldMapUrl(publicUrl);
      setMapViewMode("map");
      toast.success("Peta dunia kustom berhasil diunggah!");
      router.refresh();
    } finally {
      setIsUploadingMap(false);
    }
  }

  function handleCreateLocation(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createLocationAction({
        campaignId,
        name: locName,
        locationType: locType,
        parentLocationId: locParent === "none" ? null : locParent,
        summary: locSummary,
        lore: locLore,
        isDmOnly: locDmOnly,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Lokasi ditambahkan ke Atlas Dunia");
        setLocName("");
        setLocSummary("");
        setLocLore("");
        setLocDmOnly(false);
        setShowLocForm(false);
        if (res.id) setSelectedLocationId(res.id);
        router.refresh();
      }
    });
  }

  function handleCreateNpc(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createNpcAction({
        campaignId,
        name: npcName,
        titleRole: npcRole,
        species: npcSpecies,
        alignment: npcAlignment,
        disposition: npcDisposition,
        locationId: npcLocationId === "none" ? null : npcLocationId,
        factionId: npcFactionId === "none" ? null : npcFactionId,
        appearance: npcAppearance,
        personality: npcPersonality,
        motivation: npcMotivation,
        isDmOnly: npcDmOnly,
        dmSecrets: npcDmSecrets,
        dmPlotHooks: npcDmPlotHooks,
        dmStatblockNotes: npcDmStatblock,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("NPC berhasil ditambahkan ke campaign");
        setNpcName("");
        setNpcRole("");
        setNpcSpecies("");
        setNpcAppearance("");
        setNpcPersonality("");
        setNpcMotivation("");
        setNpcDmSecrets("");
        setNpcDmPlotHooks("");
        setNpcDmStatblock("");
        setNpcDmOnly(false);
        setShowNpcForm(false);
        router.refresh();
      }
    });
  }

  function handleCreateQuest(e: React.FormEvent) {
    e.preventDefault();
    const objectives = questObjectivesText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    startTransition(async () => {
      const res = await createQuestAction({
        campaignId,
        title: questTitle,
        summary: questSummary,
        status: questStatus,
        priority: questPriority,
        rewardSummary: questReward,
        questGiverNpcId: questGiverId === "none" ? null : questGiverId,
        locationId: questLocationId === "none" ? null : questLocationId,
        isDmOnly: questDmOnly,
        objectives,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Quest dipasang di papan quest");
        setQuestTitle("");
        setQuestSummary("");
        setQuestReward("");
        setQuestObjectivesText("");
        setQuestDmOnly(false);
        setShowQuestForm(false);
        router.refresh();
      }
    });
  }

  function handleCreateFaction(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createFactionAction({
        campaignId,
        name: facName,
        headquartersLocationId: facHqId === "none" ? null : facHqId,
        alignment: facAlignment,
        standing: facStanding,
        goals: facGoals,
        description: facDesc,
        isDmOnly: facDmOnly,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Faksi berhasil didaftarkan");
        setFacName("");
        setFacGoals("");
        setFacDesc("");
        setFacDmOnly(false);
        setShowFactionForm(false);
        router.refresh();
      }
    });
  }

  function startEditNpcSecret(npc: WorldNpc) {
    setEditingSecretNpcId(npc.id);
    setEditSecretsText(npc.dm_secrets?.secrets ?? "");
    setEditHooksText(npc.dm_secrets?.plot_hooks ?? "");
    setEditStatblockText(npc.dm_secrets?.statblock_notes ?? "");
  }

  function handleSaveNpcSecrets(npcId: string) {
    startTransition(async () => {
      const res = await saveNpcSecretsAction({
        npcId,
        campaignId,
        secrets: editSecretsText,
        plotHooks: editHooksText,
        statblockNotes: editStatblockText,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Rahasia NPC khusus DM berhasil disimpan");
        setEditingSecretNpcId(null);
        router.refresh();
      }
    });
  }

  function rollSparkNpc() {
    const next = RANDOM_NPCS[Math.floor(Math.random() * RANDOM_NPCS.length)]!;
    setSparkNpc(next);
  }

  function rollSparkHook() {
    const next = RANDOM_HOOKS[Math.floor(Math.random() * RANDOM_HOOKS.length)]!;
    setSparkHook(next);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.world.eyebrow} · {data.campaignName}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl truncate">
              {data.campaignSetting || t.world.titleFallback}
            </h1>
            <PageHelpTooltip
              pageKey="world"
              role={data.isDm ? "dm" : "player"}
            />
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            {data.isDm ? t.world.dmSubtitle : t.world.playerSubtitle}
          </p>
        </div>
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={
              data.isDm
                ? "border-gold/50 bg-gold/10 text-gold-bright"
                : "border-border bg-obsidian text-ink-secondary"
            }
          >
            {data.isDm ? (
              <>
                <Crown className="mr-1 size-3" /> {t.world.dmMode}
              </>
            ) : (
              t.world.playerView
            )}
          </Badge>
          <div className="relative flex-1 sm:flex-none sm:w-56">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.world.searchPlaceholder}
              className="pl-8 bg-obsidian border-border text-sm"
            />
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="panel-stone rounded-md p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.world.locations}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-parchment">
            {data.locations.length}
          </p>
        </div>
        <div className="panel-stone rounded-md p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.world.npcs}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-parchment">
            {data.npcs.length}
          </p>
        </div>
        <div className="panel-stone rounded-md p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.world.activeQuests}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-gold-bright">
            {data.quests.filter((x) => x.status === "active").length}
          </p>
        </div>
        <div className="panel-stone rounded-md p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted">{t.world.factions}</p>
          <p className="mt-1 font-display text-2xl font-semibold text-parchment">
            {data.factions.length}
          </p>
        </div>
      </div>

      {/* Main Workspace Tabs */}
      <Tabs defaultValue="atlas" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto chapter-scrollbar touch-pan-x border border-border bg-obsidian p-1">
          <ActionTooltip
            title={{ id: "Peta & Lokasi Dunia", en: "World Atlas & Locations" }}
            content={{
              id: "Jelajahi peta wilayah interaktif, pin kota/dungeon, dan lore tiap lokasi.",
              en: "Explore the interactive regional map, location pins, and lore.",
            }}
          >
            <TabsTrigger value="atlas" className="shrink-0 gap-1.5 text-xs data-[state=active]:bg-gold/15 data-[state=active]:text-gold-bright">
              <Compass className="size-3.5" /> {t.world.atlasTab} ({data.locations.length})
            </TabsTrigger>
          </ActionTooltip>
          <ActionTooltip
            title={{ id: "Daftar Tokoh & NPC", en: "NPC Directory" }}
            content={{
              id: "Lihat seluruh tokoh penting, sifat, motivasi, dan rahasia khusus DM.",
              en: "Browse important NPCs, traits, motivations, and DM-only secrets.",
            }}
          >
            <TabsTrigger value="npcs" className="shrink-0 gap-1.5 text-xs data-[state=active]:bg-gold/15 data-[state=active]:text-gold-bright">
              <Users className="size-3.5" /> {t.world.npcsTab} ({data.npcs.length})
            </TabsTrigger>
          </ActionTooltip>
          <ActionTooltip
            title={{ id: "Misi & Objektif", en: "Quests & Objectives" }}
            content={{
              id: "Pantau quest utama & sampingan beserta checklist target party.",
              en: "Track main and side quests along with party objective checklists.",
            }}
          >
            <TabsTrigger value="quests" className="shrink-0 gap-1.5 text-xs data-[state=active]:bg-gold/15 data-[state=active]:text-gold-bright">
              <ScrollText className="size-3.5" /> {t.world.questsTab} ({data.quests.length})
            </TabsTrigger>
          </ActionTooltip>
          <ActionTooltip
            title={{ id: "Faksi & Organisasi", en: "Factions & Guilds" }}
            content={{
              id: "Cek reputasi party, markas, dan tujuan tiap faksi dalam campaign.",
              en: "Review party standing, headquarters, and goals of each faction.",
            }}
          >
            <TabsTrigger value="factions" className="shrink-0 gap-1.5 text-xs data-[state=active]:bg-gold/15 data-[state=active]:text-gold-bright">
              <Flag className="size-3.5" /> {t.world.factionsTab} ({data.factions.length})
            </TabsTrigger>
          </ActionTooltip>
          {data.isDm && (
            <ActionTooltip
              title={{ id: "Asisten & Alat DM", en: "DM Assistant & Tools" }}
              content={{
                id: "Generator ide cepat & alat bantu khusus Dungeon Master.",
                en: "Quick idea generators and Dungeon Master utility tools.",
              }}
            >
              <TabsTrigger value="dm-tools" className="shrink-0 gap-1.5 text-xs data-[state=active]:bg-gold/15 data-[state=active]:text-gold-bright">
                <Sparkles className="size-3.5" /> {t.world.dmToolsTab}
              </TabsTrigger>
            </ActionTooltip>
          )}
        </TabsList>

        {/* ── TAB 1: ATLAS & LOCATIONS ───────────────────────────────────────── */}
        <TabsContent value="atlas" className="space-y-4">
          {data.isDm && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-secondary">
                {pinningLocationId
                  ? `Klik di mana saja pada Atlas Wilayah di bawah untuk menancapkan pin "${locationMap.get(pinningLocationId)?.name}".`
                  : "Kelola kerajaan, wilayah, kota, kedai, dan dungeon — klik \"Pasang Pin\" pada lokasi mana pun untuk menandainya di peta."}
              </p>
              <ActionTooltip
                title={{ id: "Tambah Lokasi Baru", en: "Add New Location" }}
                content={{
                  id: "Buat kota, desa, kedai, atau dungeon baru lalu tancapkan pin-nya di peta Atlas.",
                  en: "Create a new city, village, tavern, or dungeon and pin it on the Atlas.",
                }}
              >
                <Button
                  size="sm"
                  onClick={() => setShowLocForm((v) => !v)}
                  className="bg-gold text-abyss hover:bg-gold-bright"
                >
                  <Plus className="size-4" /> Lokasi Baru
                </Button>
              </ActionTooltip>
            </div>
          )}

          {showLocForm && data.isDm && (
            <form
              onSubmit={handleCreateLocation}
              className="panel-stone rounded-md p-4 space-y-3 border-gold/40"
            >
              <h3 className="font-display text-sm font-semibold text-gold-bright">
                Tambah Lokasi Dunia
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Nama *</Label>
                  <Input
                    required
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    placeholder="cth. Benteng Kabut Abu"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Jenis</Label>
                  <FantasySelect
                    value={locType}
                    onValueChange={(v) =>
                      setLocType(v as (typeof LOCATION_TYPES)[number]["value"])
                    }
                    options={LOCATION_TYPES.map((t) => ({
                      value: t.value,
                      label: t.label,
                    }))}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Wilayah / Lokasi Induk</Label>
                  <FantasySelect
                    value={locParent}
                    onValueChange={setLocParent}
                    options={[
                      { value: "none", label: "Tingkat Atas (Tanpa Induk)" },
                      ...data.locations.map((l) => ({
                        value: l.id,
                        label: `${l.name} (${l.location_type})`,
                      })),
                    ]}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Ringkasan</Label>
                  <Textarea
                    rows={2}
                    value={locSummary}
                    onChange={(e) => setLocSummary(e.target.value)}
                    placeholder="Gambaran singkat atau suasana lokasi..."
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Sejarah &amp; Lore</Label>
                  <Textarea
                    rows={2}
                    value={locLore}
                    onChange={(e) => setLocLore(e.target.value)}
                    placeholder="Landmark penting, penguasa, rumor warga..."
                    className="bg-abyss border-border"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={locDmOnly}
                    onChange={(e) => setLocDmOnly(e.target.checked)}
                    className="accent-gold"
                  />
                  <EyeOff className="size-3.5 text-amber-400" /> Lokasi Rahasia Khusus DM (tersembunyi dari pemain)
                </label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowLocForm(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPending}
                    className="bg-gold text-abyss hover:bg-gold-bright"
                  >
                    Simpan Lokasi
                  </Button>
                </div>
              </div>
            </form>
          )}

          {/* Interactive Coordinate Pin Atlas + Detail Panel */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <InteractiveAtlasMap
                key={effectiveMapUrl}
                campaignName={data.campaignName ?? "Campaign"}
                campaignSetting={data.campaignSetting}
                effectiveMapUrl={effectiveMapUrl}
                hasCustomMap={Boolean(worldMapUrl)}
                mapViewMode={mapViewMode}
                onMapViewModeChange={setMapViewMode}
                locations={effectiveLocations}
                selectedLocationId={selectedLocation?.id ?? null}
                onSelectLocation={setSelectedLocationId}
                pinningLocationId={pinningLocationId}
                pinningLocationName={
                  pinningLocationId
                    ? (locationMap.get(pinningLocationId)?.name ?? null)
                    : null
                }
                onCancelPinning={() => {
                  setPinningLocationId(null);
                  toast.info("Mode pasang pin dibatalkan.");
                }}
                onPlacePin={(locId, mapX, mapY) =>
                  handleSavePinCoordinates(locId, mapX, mapY, false)
                }
                onMovePin={(locId, mapX, mapY) =>
                  handleSavePinCoordinates(locId, mapX, mapY, true)
                }
                isDm={data.isDm}
                isUploadingMap={isUploadingMap}
                onWorldMapUpload={handleWorldMapUpload}
                uploadLabel={worldMapUrl ? t.assistant.replaceMap : t.assistant.uploadMap}
              />
            </div>

            {/* Selected Location Inspector & List */}
            <div className="lg:col-span-5 space-y-3">
              {selectedLocation ? (
                <div className="panel-stone rounded-md p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="border-gold/40 text-[10px] uppercase text-gold">
                          {LOCATION_TYPES.find((lt) => lt.value === selectedLocation.location_type)?.label ?? selectedLocation.location_type}
                        </Badge>
                        {selectedLocation.is_dm_only && (
                          <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-300">
                            <Lock className="mr-1 size-2.5" /> Khusus DM
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-semibold text-parchment">
                        {selectedLocation.name}
                      </h3>
                      {selectedLocation.parent_location_id && (
                        <p className="text-xs text-ink-muted">
                          Di dalam: {locationMap.get(selectedLocation.parent_location_id)?.name ?? "Tidak diketahui"}
                        </p>
                      )}
                    </div>
                    {data.isDm && (
                      <div className="flex flex-wrap shrink-0 items-center justify-end gap-1">
                        <ActionTooltip
                          title="Pin di Peta"
                          content="Klik tombol ini lalu klik titik mana saja pada World Map untuk menaruh pin lokasi ini."
                        >
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => startPinningLocation(selectedLocation)}
                            className={cn(
                              "border-gold/40 text-gold-bright",
                              pinningLocationId === selectedLocation.id &&
                                "bg-gold text-abyss font-semibold",
                            )}
                          >
                            <MapPin className="size-3" />
                            {pinningLocationId === selectedLocation.id
                              ? "Batal Pin"
                              : "Pin di Peta"}
                          </Button>
                        </ActionTooltip>
                        {selectedLocation.map_x !== null && (
                          <ActionTooltip content="Lepas pin lokasi ini dari peta">
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => handleUnpinLocation(selectedLocation)}
                              className="border-border text-ink-secondary hover:text-amber-300"
                            >
                              <MapPinOff className="size-3" /> Unpin
                            </Button>
                          </ActionTooltip>
                        )}
                        <ActionTooltip content="Edit detail lokasi ini">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openEditLocationModal(selectedLocation)}
                            className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                          >
                            <Pencil className="size-3" /> Edit
                          </Button>
                        </ActionTooltip>
                        <ActionTooltip content="Hapus lokasi ini dari atlas campaign">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              startTransition(async () => {
                                const r = await deleteLocationAction(selectedLocation.id);
                                if (r.error) toast.error(r.error);
                                else {
                                  toast.success("Lokasi dihapus");
                                  setSelectedLocationId(null);
                                  router.refresh();
                                }
                              })
                            }
                            className="text-ink-muted hover:text-red-400"
                            title="Hapus lokasi"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </ActionTooltip>
                      </div>
                    )}
                  </div>
                  {selectedLocation.summary && (
                    <p className="text-sm text-parchment/90">{selectedLocation.summary}</p>
                  )}
                  {selectedLocation.lore && (
                    <div className="rounded border border-border bg-abyss/70 p-3 text-xs leading-relaxed text-ink-secondary whitespace-pre-wrap">
                      {selectedLocation.lore}
                    </div>
                  )}
                  <div className="text-[11px] text-ink-muted">
                    {selectedLocation.map_x !== null
                      ? `Koordinat Atlas: (${selectedLocation.map_x}%, ${selectedLocation.map_y}%) — DM bisa seret pin langsung di peta`
                      : "Belum dipasang pin di atlas"}
                  </div>
                </div>
              ) : null}

              <div className="panel-stone rounded-md p-3 space-y-1.5 max-h-72 overflow-y-auto">
                <p className="px-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Daftar Lokasi ({filteredLocations.length})
                </p>
                {filteredLocations.length === 0 ? (
                  <p className="px-1 py-4 text-center text-xs text-ink-muted">
                    Belum ada lokasi tercatat.
                  </p>
                ) : (
                  filteredLocations.map((loc) => (
                    <div
                      key={loc.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs transition-colors",
                        selectedLocation?.id === loc.id
                          ? "bg-gold/15 text-gold-bright"
                          : "hover:bg-surface text-parchment",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLocationId(loc.id)}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                      >
                        <span className="truncate font-medium">
                          {loc.parent_location_id ? "↳ " : ""}
                          {loc.name}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[10px] text-ink-muted">
                          {loc.map_x !== null && (
                            <MapPin className="size-3 text-gold" />
                          )}
                          {loc.is_dm_only && <Lock className="size-3 text-amber-400" />}
                          {LOCATION_TYPES.find((lt) => lt.value === loc.location_type)?.label ?? loc.location_type}
                        </span>
                      </button>
                      {data.isDm && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            title={`Pin "${loc.name}" di peta`}
                            onClick={() => startPinningLocation(loc)}
                            className={cn(
                              "text-gold hover:bg-gold/15",
                              pinningLocationId === loc.id && "bg-gold text-abyss",
                            )}
                          >
                            <MapPin className="size-3" />
                          </Button>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            title={`Edit "${loc.name}"`}
                            onClick={() => openEditLocationModal(loc)}
                            className="text-ink-muted hover:text-gold-bright"
                          >
                            <Pencil className="size-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── TAB 2: NPCs & DM-ONLY SECRETS ──────────────────────────────────── */}
        <TabsContent value="npcs" className="space-y-4">
          {data.isDm && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-ink-secondary">
                Rahasia NPC, pancingan plot, dan catatan statblock disimpan di tabel terisolasi <code className="font-mono text-gold">npc_dm_secrets</code> (tidak dapat dibaca pemain).
              </p>
              <Button
                size="sm"
                onClick={() => setShowNpcForm((v) => !v)}
                className="bg-gold text-abyss hover:bg-gold-bright"
              >
                <Plus className="size-4" /> NPC Baru
              </Button>
            </div>
          )}

          {showNpcForm && data.isDm && (
            <form
              onSubmit={handleCreateNpc}
              className="panel-stone rounded-md p-4 space-y-3 border-gold/40"
            >
              <h3 className="font-display text-sm font-semibold text-gold-bright">
                Buat Karakter NPC Baru
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-xs">Nama *</Label>
                  <Input
                    required
                    value={npcName}
                    onChange={(e) => setNpcName(e.target.value)}
                    placeholder="cth. Kapten Bram"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Peran / Gelar</Label>
                  <Input
                    value={npcRole}
                    onChange={(e) => setNpcRole(e.target.value)}
                    placeholder="cth. Kepala Pelabuhan"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Ras</Label>
                  <Input
                    value={npcSpecies}
                    onChange={(e) => setNpcSpecies(e.target.value)}
                    placeholder="cth. Elf, Dwarf"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Sikap</Label>
                  <FantasySelect
                    value={npcDisposition}
                    onValueChange={(v) =>
                      setNpcDisposition(
                        v as
                          | "ally"
                          | "friendly"
                          | "neutral"
                          | "suspicious"
                          | "hostile"
                          | "deceased",
                      )
                    }
                    options={[
                      { value: "ally", label: "Sekutu" },
                      { value: "friendly", label: "Ramah" },
                      { value: "neutral", label: "Netral" },
                      { value: "suspicious", label: "Mencurigakan" },
                      { value: "hostile", label: "Musuh" },
                      { value: "deceased", label: "Gugur" },
                    ]}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Lokasi</Label>
                  <FantasySelect
                    value={npcLocationId}
                    onValueChange={setNpcLocationId}
                    options={[
                      { value: "none", label: "Belum ditentukan" },
                      ...data.locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Faksi</Label>
                  <FantasySelect
                    value={npcFactionId}
                    onValueChange={setNpcFactionId}
                    options={[
                      { value: "none", label: "Independen" },
                      ...data.factions.map((f) => ({ value: f.id, label: f.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Alignment</Label>
                  <Input
                    value={npcAlignment}
                    onChange={(e) => setNpcAlignment(e.target.value)}
                    placeholder="cth. Lawful Neutral"
                    className="bg-abyss border-border"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Penampilan</Label>
                  <Textarea
                    rows={2}
                    value={npcAppearance}
                    onChange={(e) => setNpcAppearance(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Kepribadian</Label>
                  <Textarea
                    rows={2}
                    value={npcPersonality}
                    onChange={(e) => setNpcPersonality(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Motivasi</Label>
                  <Textarea
                    rows={2}
                    value={npcMotivation}
                    onChange={(e) => setNpcMotivation(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
              </div>

              {/* Isolated DM-Only Secrets Section */}
              <div className="rounded-md border border-amber-500/35 bg-amber-950/15 p-3 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Lock className="size-3.5" /> Brankas Khusus DM (Disembunyikan dari Pemain via RLS)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-amber-200/80">Rahasia</Label>
                    <Textarea
                      rows={2}
                      value={npcDmSecrets}
                      onChange={(e) => setNpcDmSecrets(e.target.value)}
                      placeholder="Identitas asli, kesetiaan tersembunyi..."
                      className="bg-abyss border-amber-500/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-amber-200/80">Pancingan Plot</Label>
                    <Textarea
                      rows={2}
                      value={npcDmPlotHooks}
                      onChange={(e) => setNpcDmPlotHooks(e.target.value)}
                      placeholder="Quest atau twist cerita terkait NPC ini..."
                      className="bg-abyss border-amber-500/30"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-amber-200/80">Catatan Statblock / Tempur</Label>
                    <Textarea
                      rows={2}
                      value={npcDmStatblock}
                      onChange={(e) => setNpcDmStatblock(e.target.value)}
                      placeholder="cth. Gunakan statblock Mage, AC 15"
                      className="bg-abyss border-amber-500/30"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={npcDmOnly}
                    onChange={(e) => setNpcDmOnly(e.target.checked)}
                    className="accent-gold"
                  />
                  <EyeOff className="size-3.5 text-amber-400" /> Sembunyikan seluruh kartu NPC dari pemain
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowNpcForm(false)}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending} className="bg-gold text-abyss hover:bg-gold-bright">
                    Simpan NPC
                  </Button>
                </div>
              </div>
            </form>
          )}

          {filteredNpcs.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Belum ada NPC yang tercatat di campaign ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredNpcs.map((npc) => (
                <div key={npc.id} className="panel-stone rounded-md p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {npc.portrait_url && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={npc.portrait_url}
                          alt={npc.name}
                          className="size-10 shrink-0 rounded-full border border-gold/40 object-cover bg-abyss"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-base font-semibold text-parchment">
                            {npc.name}
                          </h3>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px]",
                              DISPOSITION_COLORS[npc.disposition] ?? "",
                            )}
                          >
                            {DISPOSITION_LABELS[npc.disposition] ?? npc.disposition}
                          </Badge>
                          {npc.is_dm_only && (
                            <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-300">
                              <Lock className="mr-1 size-2.5" /> Rahasia
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-gold">
                          {[npc.title_role, npc.species, npc.alignment]
                            .filter(Boolean)
                            .join(" · ") || "Karakter Campaign"}
                        </p>
                      </div>
                    </div>
                    {data.isDm && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => openEditNpcModal(npc)}
                          className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                        >
                          <Pencil className="size-3" /> Edit
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            startTransition(async () => {
                              const r = await deleteNpcAction(npc.id);
                              if (r.error) toast.error(r.error);
                              else {
                                toast.success("NPC dihapus");
                                router.refresh();
                              }
                            })
                          }
                          className="text-ink-muted hover:text-red-400"
                          title="Hapus NPC"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] text-ink-muted">
                    {npc.location_id && locationMap.get(npc.location_id) && (
                      <span className="inline-flex items-center gap-1 rounded bg-abyss px-2 py-0.5">
                        <MapPin className="size-3 text-gold" />
                        {locationMap.get(npc.location_id)?.name}
                      </span>
                    )}
                    {npc.faction_id && factionMap.get(npc.faction_id) && (
                      <span className="inline-flex items-center gap-1 rounded bg-abyss px-2 py-0.5">
                        <Flag className="size-3 text-gold" />
                        {factionMap.get(npc.faction_id)?.name}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-ink-secondary">
                    {npc.appearance && (
                      <p>
                        <span className="font-semibold text-parchment">Penampilan:</span>{" "}
                        {npc.appearance}
                      </p>
                    )}
                    {npc.personality && (
                      <p>
                        <span className="font-semibold text-parchment">Kepribadian:</span>{" "}
                        {npc.personality}
                      </p>
                    )}
                    {npc.motivation && (
                      <p>
                        <span className="font-semibold text-parchment">Motivasi:</span>{" "}
                        {npc.motivation}
                      </p>
                    )}
                  </div>

                  {/* DM-Only Secrets Box */}
                  {data.isDm && (
                    <div className="rounded border border-amber-500/30 bg-amber-950/15 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                          <Lock className="size-3" /> Rahasia &amp; Plot Khusus DM
                        </span>
                        {editingSecretNpcId !== npc.id ? (
                          <button
                            type="button"
                            onClick={() => startEditNpcSecret(npc)}
                            className="text-[11px] text-gold hover:underline"
                          >
                            {npc.dm_secrets ? "Ubah" : "+ Tambah Rahasia"}
                          </button>
                        ) : null}
                      </div>

                      {editingSecretNpcId === npc.id ? (
                        <div className="space-y-2">
                          <Textarea
                            rows={2}
                            value={editSecretsText}
                            onChange={(e) => setEditSecretsText(e.target.value)}
                            placeholder="Rahasia DM..."
                            className="bg-abyss border-amber-500/30 text-xs"
                          />
                          <Textarea
                            rows={2}
                            value={editHooksText}
                            onChange={(e) => setEditHooksText(e.target.value)}
                            placeholder="Pancingan plot..."
                            className="bg-abyss border-amber-500/30 text-xs"
                          />
                          <Input
                            value={editStatblockText}
                            onChange={(e) => setEditStatblockText(e.target.value)}
                            placeholder="Catatan statblock..."
                            className="bg-abyss border-amber-500/30 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="xs"
                              variant="ghost"
                              onClick={() => setEditingSecretNpcId(null)}
                            >
                              Batal
                            </Button>
                            <Button
                              size="xs"
                              disabled={isPending}
                              onClick={() => handleSaveNpcSecrets(npc.id)}
                              className="bg-gold text-abyss hover:bg-gold-bright"
                            >
                              Simpan Rahasia
                            </Button>
                          </div>
                        </div>
                      ) : npc.dm_secrets &&
                        (npc.dm_secrets.secrets ||
                          npc.dm_secrets.plot_hooks ||
                          npc.dm_secrets.statblock_notes) ? (
                        <div className="space-y-1 text-xs text-amber-100/90">
                          {npc.dm_secrets.secrets && (
                            <p>
                              <span className="font-semibold text-amber-300">Rahasia:</span>{" "}
                              {npc.dm_secrets.secrets}
                            </p>
                          )}
                          {npc.dm_secrets.plot_hooks && (
                            <p>
                              <span className="font-semibold text-amber-300">Plot:</span>{" "}
                              {npc.dm_secrets.plot_hooks}
                            </p>
                          )}
                          {npc.dm_secrets.statblock_notes && (
                            <p className="font-mono text-[11px] text-amber-200/80">
                              {npc.dm_secrets.statblock_notes}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-ink-muted italic">
                          Belum ada rahasia DM yang disimpan.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── TAB 3: QUEST BOARD ─────────────────────────────────────────────── */}
        <TabsContent value="quests" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "active", "available", "completed", "failed"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQuestStatusFilter(st)}
                    className={cn(
                      "rounded border px-2.5 py-1 text-xs transition-colors",
                      questStatusFilter === st
                        ? "border-gold bg-gold/15 text-gold-bright font-medium"
                        : "border-border bg-obsidian text-ink-secondary hover:text-parchment",
                    )}
                  >
                    {QUEST_STATUS_LABELS[st] ?? st}
                  </button>
                ),
              )}
            </div>
            {data.isDm && (
              <Button
                size="sm"
                onClick={() => setShowQuestForm((v) => !v)}
                className="bg-gold text-abyss hover:bg-gold-bright"
              >
                <Plus className="size-4" /> Quest Baru
              </Button>
            )}
          </div>

          {showQuestForm && data.isDm && (
            <form
              onSubmit={handleCreateQuest}
              className="panel-stone rounded-md p-4 space-y-3 border-gold/40"
            >
              <h3 className="font-display text-sm font-semibold text-gold-bright">
                Pasang Quest Baru
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Judul *</Label>
                  <Input
                    required
                    value={questTitle}
                    onChange={(e) => setQuestTitle(e.target.value)}
                    placeholder="cth. Hancurkan Segel Obsidian"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Status</Label>
                  <FantasySelect
                    value={questStatus}
                    onValueChange={(v) =>
                      setQuestStatus(
                        v as "available" | "active" | "completed" | "failed",
                      )
                    }
                    options={[
                      { value: "active", label: "Aktif" },
                      { value: "available", label: "Tersedia" },
                      { value: "completed", label: "Selesai" },
                      { value: "failed", label: "Gagal" },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Prioritas</Label>
                  <FantasySelect
                    value={questPriority}
                    onValueChange={(v) =>
                      setQuestPriority(
                        v as "main" | "side" | "personal" | "urgent",
                      )
                    }
                    options={[
                      { value: "main", label: "Alur Utama" },
                      { value: "urgent", label: "Mendesak" },
                      { value: "side", label: "Misi Sampingan" },
                      { value: "personal", label: "Pribadi" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Pemberi Quest (NPC)</Label>
                  <FantasySelect
                    value={questGiverId}
                    onValueChange={setQuestGiverId}
                    options={[
                      { value: "none", label: "Tidak ada / Tidak diketahui" },
                      ...data.npcs.map((n) => ({ value: n.id, label: n.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Lokasi</Label>
                  <FantasySelect
                    value={questLocationId}
                    onValueChange={setQuestLocationId}
                    options={[
                      { value: "none", label: "Berbagai lokasi" },
                      ...data.locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Hadiah</Label>
                  <Input
                    value={questReward}
                    onChange={(e) => setQuestReward(e.target.value)}
                    placeholder="cth. 500 GP + Jubah Pelindung"
                    className="bg-abyss border-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Ringkasan</Label>
                  <Textarea
                    rows={3}
                    value={questSummary}
                    onChange={(e) => setQuestSummary(e.target.value)}
                    placeholder="Pengantar misi & taruhannya..."
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Objektif (satu per baris)</Label>
                  <Textarea
                    rows={3}
                    value={questObjectivesText}
                    onChange={(e) => setQuestObjectivesText(e.target.value)}
                    placeholder={"Temui penjaga pelabuhan\nTemukan ruang bawah tanah\nAmbil cincin segel"}
                    className="bg-abyss border-border"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={questDmOnly}
                    onChange={(e) => setQuestDmOnly(e.target.checked)}
                    className="accent-gold"
                  />
                  <EyeOff className="size-3.5 text-amber-400" /> Quest Rahasia Khusus DM
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowQuestForm(false)}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending} className="bg-gold text-abyss hover:bg-gold-bright">
                    Buat Quest
                  </Button>
                </div>
              </div>
            </form>
          )}

          {filteredQuests.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Tidak ada quest yang sesuai dengan filter ini.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredQuests.map((quest: WorldQuest) => {
                const doneCount = quest.objectives.filter((o) => o.is_completed).length;
                return (
                  <div key={quest.id} className="panel-stone rounded-md p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] uppercase",
                              QUEST_STATUS_COLORS[quest.status] ?? "",
                            )}
                          >
                            {QUEST_STATUS_LABELS[quest.status] ?? quest.status}
                          </Badge>
                          <Badge variant="outline" className="border-border text-[10px] uppercase text-ink-secondary">
                            {quest.priority === "main"
                              ? "Utama"
                              : quest.priority === "urgent"
                                ? "Mendesak"
                                : quest.priority === "side"
                                  ? "Sampingan"
                                  : "Pribadi"}
                          </Badge>
                          {quest.is_dm_only && (
                            <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-300">
                              <Lock className="mr-1 size-2.5" /> Khusus DM
                            </Badge>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-parchment">
                          {quest.title}
                        </h3>
                        <div className="flex flex-wrap gap-3 text-xs text-ink-muted">
                          {quest.quest_giver_npc_id && npcMap.get(quest.quest_giver_npc_id) && (
                            <span>Pemberi: {npcMap.get(quest.quest_giver_npc_id)?.name}</span>
                          )}
                          {quest.location_id && locationMap.get(quest.location_id) && (
                            <span>Lokasi: {locationMap.get(quest.location_id)?.name}</span>
                          )}
                          {quest.reward_summary && (
                            <span className="text-gold">Hadiah: {quest.reward_summary}</span>
                          )}
                        </div>
                      </div>

                      {data.isDm && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div className="w-32">
                            <FantasySelect
                              size="sm"
                              value={quest.status}
                              onValueChange={(v) =>
                                startTransition(async () => {
                                  const r = await updateQuestStatusAction({
                                    questId: quest.id,
                                    status: v as "available" | "active" | "completed" | "failed",
                                  });
                                  if (r.error) toast.error(r.error);
                                  else router.refresh();
                                })
                              }
                              options={[
                                { value: "available", label: "Tersedia" },
                                { value: "active", label: "Aktif" },
                                { value: "completed", label: "Selesai" },
                                { value: "failed", label: "Gagal" },
                              ]}
                            />
                          </div>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openEditQuestModal(quest)}
                            className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                          >
                            <Pencil className="size-3" /> Edit
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              startTransition(async () => {
                                const r = await deleteQuestAction(quest.id);
                                if (r.error) toast.error(r.error);
                                else {
                                  toast.success("Quest dihapus");
                                  router.refresh();
                                }
                              })
                            }
                            className="text-ink-muted hover:text-red-400"
                            title="Hapus quest"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {quest.summary && (
                      <p className="text-sm text-ink-secondary">{quest.summary}</p>
                    )}

                    {/* Objectives Checklist */}
                    <div className="rounded border border-border bg-abyss/60 p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-ink-muted">
                        <span>Objektif</span>
                        <span>
                          {doneCount}/{quest.objectives.length} Selesai
                        </span>
                      </div>

                      {quest.objectives.length === 0 ? (
                        <p className="text-xs text-ink-muted italic">Belum ada objektif.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {quest.objectives.map((obj) => (
                            <li
                              key={obj.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <button
                                type="button"
                                disabled={!data.isDm || isPending}
                                onClick={() =>
                                  startTransition(async () => {
                                    const r = await toggleQuestObjectiveAction({
                                      objectiveId: obj.id,
                                      isCompleted: !obj.is_completed,
                                    });
                                    if (r.error) toast.error(r.error);
                                    else router.refresh();
                                  })
                                }
                                className={cn(
                                  "flex items-center gap-2 text-left",
                                  obj.is_completed
                                    ? "text-ink-muted line-through"
                                    : "text-parchment",
                                  data.isDm && "hover:text-gold-bright cursor-pointer",
                                )}
                              >
                                {obj.is_completed ? (
                                  <CheckSquare className="size-4 shrink-0 text-emerald-400" />
                                ) : (
                                  <Square className="size-4 shrink-0 text-ink-muted" />
                                )}
                                {obj.title}
                              </button>
                              {data.isDm && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    startTransition(async () => {
                                      const r = await deleteQuestObjectiveAction(obj.id);
                                      if (r.error) toast.error(r.error);
                                      else router.refresh();
                                    })
                                  }
                                  className="text-ink-muted hover:text-red-400"
                                >
                                  <Trash2 className="size-3" />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {data.isDm && (
                        <div className="flex gap-2 pt-1">
                          <Input
                            value={newObjectiveByQuest[quest.id] ?? ""}
                            onChange={(e) =>
                              setNewObjectiveByQuest((prev) => ({
                                ...prev,
                                [quest.id]: e.target.value,
                              }))
                            }
                            placeholder="Tambah objektif baru..."
                            className="h-8 bg-obsidian border-border text-xs"
                          />
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={isPending || !(newObjectiveByQuest[quest.id] ?? "").trim()}
                            onClick={() => {
                              const title = (newObjectiveByQuest[quest.id] ?? "").trim();
                              if (!title) return;
                              startTransition(async () => {
                                const r = await addQuestObjectiveAction({
                                  questId: quest.id,
                                  campaignId,
                                  title,
                                });
                                if (r.error) toast.error(r.error);
                                else {
                                  setNewObjectiveByQuest((prev) => ({
                                    ...prev,
                                    [quest.id]: "",
                                  }));
                                  router.refresh();
                                }
                              });
                            }}
                            className="border-gold/40 text-gold-bright"
                          >
                            <Plus className="size-3" /> Tambah
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── TAB 4: FACTIONS ────────────────────────────────────────────────── */}
        <TabsContent value="factions" className="space-y-4">
          {data.isDm && (
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={() => setShowFactionForm((v) => !v)}
                className="bg-gold text-abyss hover:bg-gold-bright"
              >
                <Plus className="size-4" /> Faksi Baru
              </Button>
            </div>
          )}

          {showFactionForm && data.isDm && (
            <form
              onSubmit={handleCreateFaction}
              className="panel-stone rounded-md p-4 space-y-3 border-gold/40"
            >
              <h3 className="font-display text-sm font-semibold text-gold-bright">
                Daftarkan Faksi atau Ordo
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-xs">Nama *</Label>
                  <Input
                    required
                    value={facName}
                    onChange={(e) => setFacName(e.target.value)}
                    placeholder="cth. Ordo Lentera Perak"
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Hubungan dengan Party</Label>
                  <FantasySelect
                    value={facStanding}
                    onValueChange={(v) =>
                      setFacStanding(
                        v as "allied" | "friendly" | "neutral" | "wary" | "hostile",
                      )
                    }
                    options={[
                      { value: "allied", label: "Bersekutu" },
                      { value: "friendly", label: "Ramah" },
                      { value: "neutral", label: "Netral" },
                      { value: "wary", label: "Waspada" },
                      { value: "hostile", label: "Bermusuhan" },
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Markas Besar</Label>
                  <FantasySelect
                    value={facHqId}
                    onValueChange={setFacHqId}
                    options={[
                      { value: "none", label: "Tidak diketahui / Berpindah" },
                      ...data.locations.map((l) => ({ value: l.id, label: l.name })),
                    ]}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Alignment</Label>
                  <Input
                    value={facAlignment}
                    onChange={(e) => setFacAlignment(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Tujuan &amp; Pengaruh</Label>
                  <Textarea
                    rows={2}
                    value={facGoals}
                    onChange={(e) => setFacGoals(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Deskripsi</Label>
                  <Textarea
                    rows={2}
                    value={facDesc}
                    onChange={(e) => setFacDesc(e.target.value)}
                    className="bg-abyss border-border"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={facDmOnly}
                    onChange={(e) => setFacDmOnly(e.target.checked)}
                    className="accent-gold"
                  />
                  <EyeOff className="size-3.5 text-amber-400" /> Perkumpulan Rahasia Khusus DM
                </label>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setShowFactionForm(false)}>
                    Batal
                  </Button>
                  <Button type="submit" size="sm" disabled={isPending} className="bg-gold text-abyss hover:bg-gold-bright">
                    Simpan Faksi
                  </Button>
                </div>
              </div>
            </form>
          )}

          {filteredFactions.length === 0 ? (
            <div className="panel-stone rounded-md p-8 text-center text-sm text-ink-muted">
              Belum ada faksi yang tercatat.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredFactions.map((fac: WorldFaction) => {
                const repTier = clampReputationTier(fac.reputation_tier);
                const repMeta = getReputationTierMeta(repTier);
                const shopLocked = Boolean(fac.shop_locked);
                return (
                <div key={fac.id} className="panel-stone rounded-md p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Shield className="size-4 text-gold shrink-0" />
                        <h3 className="font-display text-base font-semibold text-parchment">
                          {fac.name}
                        </h3>
                        <Badge
                          variant="outline"
                          className={cn("text-[10px] font-semibold", repMeta.badgeClassName)}
                        >
                          {repMeta.emoji} {repMeta.labelId} ({repTier > 0 ? `+${repTier}` : repTier})
                        </Badge>
                        {fac.is_dm_only && (
                          <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-300">
                            <Lock className="mr-1 size-2.5" /> Khusus DM
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {[
                          fac.alignment,
                          fac.headquarters_location_id
                            ? `Markas: ${locationMap.get(fac.headquarters_location_id)?.name ?? ""}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {data.isDm && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => openEditFactionModal(fac)}
                          className="border-gold/40 bg-abyss text-gold-bright hover:bg-gold/15"
                        >
                          <Pencil className="size-3" /> Edit
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          onClick={() =>
                            startTransition(async () => {
                              const r = await deleteFactionAction(fac.id);
                              if (r.error) toast.error(r.error);
                              else {
                                toast.success("Faksi dihapus");
                                router.refresh();
                              }
                            })
                          }
                          className="text-ink-muted hover:text-red-400"
                          title="Hapus fraksi"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Gameplay Effects Summary + 1-Click DM Reputation Controls (-2..+2) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/80 bg-abyss/80 px-2.5 py-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn("inline-flex items-center gap-1 text-[10px]", repMeta.badgeClassName)}
                      >
                        <Store className="size-3 shrink-0" />
                        {repTier <= -2 && shopLocked ? "Toko Dikunci" : repMeta.priceBadgeId}
                      </Badge>
                      {repMeta.persuasionMode === "advantage" && (
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 border-emerald-400/55 bg-emerald-500/15 text-[10px] text-emerald-200"
                        >
                          <Sparkles className="size-3 shrink-0" /> Advantage Persuasion
                        </Badge>
                      )}
                      {repMeta.persuasionMode === "disadvantage" && (
                        <Badge
                          variant="outline"
                          className="inline-flex items-center gap-1 border-crimson-soft/70 bg-crimson-rpg/20 text-[10px] text-red-200"
                        >
                          <AlertTriangle className="size-3 shrink-0" /> Disadvantage Persuasion
                        </Badge>
                      )}
                    </div>

                    {data.isDm && (
                      <div className="flex flex-wrap items-center gap-1">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={isPending || repTier <= -2}
                          title="Turunkan reputasi faksi (-1)"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await adjustFactionReputationAction({
                                campaignId,
                                factionId: fac.id,
                                reputationTier: repTier - 1,
                                shopLocked,
                              });
                              if (res.error) toast.error(res.error);
                              else {
                                toast.success(`Reputasi ${fac.name} diturunkan.`);
                                router.refresh();
                              }
                            })
                          }
                          className="border-crimson-soft/50 bg-obsidian text-crimson-soft hover:bg-crimson-rpg/20"
                        >
                          <Minus className="size-3" />
                        </Button>
                        <span className="w-7 text-center font-mono text-xs font-bold text-gold-bright">
                          {repTier > 0 ? `+${repTier}` : repTier}
                        </span>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={isPending || repTier >= 2}
                          title="Naikkan reputasi faksi (+1)"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await adjustFactionReputationAction({
                                campaignId,
                                factionId: fac.id,
                                reputationTier: repTier + 1,
                                shopLocked: false,
                              });
                              if (res.error) toast.error(res.error);
                              else {
                                toast.success(`Reputasi ${fac.name} dinaikkan!`);
                                router.refresh();
                              }
                            })
                          }
                          className="border-emerald-400/55 bg-obsidian text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <Plus className="size-3" />
                        </Button>

                        {repTier <= -2 && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const res = await adjustFactionReputationAction({
                                  campaignId,
                                  factionId: fac.id,
                                  reputationTier: -2,
                                  shopLocked: !shopLocked,
                                });
                                if (res.error) toast.error(res.error);
                                else {
                                  toast.info(
                                    !shopLocked
                                      ? `🔒 Toko ${fac.name} dikunci untuk pemain.`
                                      : `🔓 Toko ${fac.name} dibuka kembali (+30% harga).`,
                                  );
                                  router.refresh();
                                }
                              })
                            }
                            className={cn(
                              "h-6 px-2 text-[10px]",
                              shopLocked
                                ? "border-crimson-soft bg-crimson-rpg/30 text-red-100"
                                : "border-amber-400/50 bg-obsidian text-amber-200",
                            )}
                          >
                            {shopLocked ? (
                              <>
                                <Unlock className="size-2.5" /> Buka Toko
                              </>
                            ) : (
                              <>
                                <Lock className="size-2.5" /> Kunci Toko
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {fac.goals && (
                    <p className="text-xs text-parchment/90">
                      <span className="font-semibold text-gold">Tujuan:</span> {fac.goals}
                    </p>
                  )}
                  {fac.description && (
                    <p className="text-xs text-ink-secondary">{fac.description}</p>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── TAB 5: DM GENERATORS & TOOL-GATED ASSISTANT ───────────────────── */}
        {data.isDm && (
          <TabsContent value="dm-tools" className="space-y-4">
            <DmAssistantPanel campaignId={campaignId} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Instant NPC Spark */}
            <div className="panel-stone rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-gold-bright">
                  Generator NPC Instan
                </h3>
                <Button size="xs" variant="outline" onClick={rollSparkNpc} className="border-gold/40 text-gold-bright">
                  <Dices className="size-3.5" /> Acak Baru
                </Button>
              </div>
              <div className="rounded border border-border bg-abyss/70 p-3.5 space-y-1.5 text-xs">
                <p className="font-display text-base font-semibold text-parchment">
                  {sparkNpc.name}
                </p>
                <p className="text-gold">
                  {sparkNpc.role} · {sparkNpc.species}
                </p>
                <p className="text-ink-secondary">
                  <strong className="text-parchment">Sifat:</strong> {sparkNpc.personality}
                </p>
                <p className="text-ink-secondary">
                  <strong className="text-parchment">Tujuan:</strong> {sparkNpc.motivation}
                </p>
                <p className="text-amber-300/90">
                  <strong>Rahasia DM:</strong> {sparkNpc.secret}
                </p>
              </div>
              <Button
                size="sm"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await createNpcAction({
                      campaignId,
                      name: sparkNpc.name,
                      titleRole: sparkNpc.role,
                      species: sparkNpc.species,
                      alignment: "Neutral",
                      disposition: "neutral",
                      appearance: "",
                      personality: sparkNpc.personality,
                      motivation: sparkNpc.motivation,
                      isDmOnly: false,
                      dmSecrets: sparkNpc.secret,
                      dmPlotHooks: "",
                      dmStatblockNotes: "",
                    });
                    if (r.error) toast.error(r.error);
                    else {
                      toast.success(`${sparkNpc.name} disimpan ke daftar NPC Campaign!`);
                      router.refresh();
                    }
                  })
                }
                className="w-full bg-gold text-abyss hover:bg-gold-bright"
              >
                <Plus className="size-4" /> Simpan Langsung ke NPC Campaign
              </Button>
            </div>

            {/* Instant Quest Hook Spark */}
            <div className="panel-stone rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-gold-bright">
                  Generator Pancingan Quest Instan
                </h3>
                <Button size="xs" variant="outline" onClick={rollSparkHook} className="border-gold/40 text-gold-bright">
                  <Dices className="size-3.5" /> Acak Baru
                </Button>
              </div>
              <div className="rounded border border-border bg-abyss/70 p-3.5 space-y-1.5 text-xs">
                <p className="font-display text-base font-semibold text-parchment">
                  {sparkHook.title}
                </p>
                <p className="text-ink-secondary">{sparkHook.summary}</p>
                <p className="text-gold">
                  <strong>Saran Hadiah:</strong> {sparkHook.reward}
                </p>
              </div>
              <Button
                size="sm"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await createQuestAction({
                      campaignId,
                      title: sparkHook.title,
                      summary: sparkHook.summary,
                      status: "available",
                      priority: "side",
                      rewardSummary: sparkHook.reward,
                      isDmOnly: false,
                      objectives: ["Selidiki rumor awal di lokasi", "Hadapi sumber misteri tersebut"],
                    });
                    if (r.error) toast.error(r.error);
                    else {
                      toast.success(`Quest "${sparkHook.title}" dipasang di Papan Quest!`);
                      router.refresh();
                    }
                  })
                }
                className="w-full bg-gold text-abyss hover:bg-gold-bright"
              >
                <Plus className="size-4" /> Pasang Langsung ke Papan Quest
              </Button>
            </div>
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* ── EDIT LOCATION DIALOG ──────────────────────────────────────────── */}
      <Dialog
        open={Boolean(editingLocation)}
        onOpenChange={(open) => !open && setEditingLocation(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <Pencil className="size-4 text-gold" /> Edit Lokasi
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Perbarui nama, kategori, deskripsi, catatan lore, dan visibilitas pemain untuk lokasi ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveLocationEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="eloc-name" className="text-xs">Nama Lokasi *</Label>
                <Input
                  id="eloc-name"
                  required
                  value={eLocName}
                  onChange={(e) => setELocName(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tipe / Kategori</Label>
                <FantasySelect
                  size="sm"
                  value={eLocType}
                  onValueChange={(v) =>
                    setELocType(v as (typeof LOCATION_TYPES)[number]["value"])
                  }
                  options={LOCATION_TYPES.map((lt) => ({
                    value: lt.value,
                    label: lt.label,
                  }))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Lokasi Induk (Opsional)</Label>
              <FantasySelect
                size="sm"
                value={eLocParent}
                onValueChange={setELocParent}
                options={[
                  { value: "none", label: "— Tidak ada induk —" },
                  ...effectiveLocations
                    .filter((l) => l.id !== editingLocation?.id)
                    .map((l) => ({ value: l.id, label: l.name })),
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="eloc-summary" className="text-xs">Ringkasan / Deskripsi Publik</Label>
              <Textarea
                id="eloc-summary"
                rows={2}
                value={eLocSummary}
                onChange={(e) => setELocSummary(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="eloc-lore" className="text-xs">Catatan / Lore Lengkap</Label>
              <Textarea
                id="eloc-lore"
                rows={4}
                value={eLocLore}
                onChange={(e) => setELocLore(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={eLocVisible}
                onChange={(e) => setELocVisible(e.target.checked)}
                className="accent-gold"
              />
              <span>Terlihat oleh Pemain (hapus centang untuk Khusus DM)</span>
            </label>
            <DialogFooter className="gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingLocation(null)}
                className="border-border bg-surface"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                Simpan Lokasi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── EDIT FACTION DIALOG ───────────────────────────────────────────── */}
      <Dialog
        open={Boolean(editingFaction)}
        onOpenChange={(open) => !open && setEditingFaction(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <Pencil className="size-4 text-gold" /> Edit Fraksi
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Perbarui nama, sikap/reputasi, markas, agenda, deskripsi, dan visibilitas pemain.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveFactionEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="efac-name" className="text-xs">Nama Fraksi *</Label>
                <Input
                  id="efac-name"
                  required
                  value={eFacName}
                  onChange={(e) => setEFacName(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sikap / Reputasi</Label>
                <FantasySelect
                  size="sm"
                  value={eFacStanding}
                  onValueChange={(v) =>
                    setEFacStanding(
                      v as "allied" | "friendly" | "neutral" | "wary" | "hostile",
                    )
                  }
                  options={[
                    { value: "allied", label: "Bersekutu" },
                    { value: "friendly", label: "Ramah" },
                    { value: "neutral", label: "Netral" },
                    { value: "wary", label: "Waspada" },
                    { value: "hostile", label: "Bermusuhan" },
                  ]}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="efac-align" className="text-xs">Alignment</Label>
                <Input
                  id="efac-align"
                  value={eFacAlignment}
                  onChange={(e) => setEFacAlignment(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Markas Lokasi</Label>
                <FantasySelect
                  size="sm"
                  value={eFacHqId}
                  onValueChange={setEFacHqId}
                  options={[
                    { value: "none", label: "— Tanpa Markas —" },
                    ...effectiveLocations.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="efac-goals" className="text-xs">Tujuan / Agenda</Label>
              <Textarea
                id="efac-goals"
                rows={2}
                value={eFacGoals}
                onChange={(e) => setEFacGoals(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="efac-desc" className="text-xs">Deskripsi Fraksi</Label>
              <Textarea
                id="efac-desc"
                rows={3}
                value={eFacDesc}
                onChange={(e) => setEFacDesc(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={eFacVisible}
                onChange={(e) => setEFacVisible(e.target.checked)}
                className="accent-gold"
              />
              <span>Terlihat oleh Pemain (hapus centang untuk Khusus DM)</span>
            </label>
            <DialogFooter className="gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingFaction(null)}
                className="border-border bg-surface"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                Simpan Fraksi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── EDIT NPC DIALOG ───────────────────────────────────────────────── */}
      <Dialog
        open={Boolean(editingNpc)}
        onOpenChange={(open) => !open && setEditingNpc(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <Pencil className="size-4 text-gold" /> Edit NPC
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Perbarui profil publik, avatar, relasi lokasi/fraksi, visibilitas pemain, serta rahasia DM NPC ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNpcEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="enpc-name" className="text-xs">Nama NPC *</Label>
                <Input
                  id="enpc-name"
                  required
                  value={eNpcName}
                  onChange={(e) => setENpcName(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="enpc-role" className="text-xs">Gelar / Peran</Label>
                <Input
                  id="enpc-role"
                  value={eNpcRole}
                  onChange={(e) => setENpcRole(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="enpc-species" className="text-xs">Ras / Spesies</Label>
                <Input
                  id="enpc-species"
                  value={eNpcSpecies}
                  onChange={(e) => setENpcSpecies(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="enpc-align" className="text-xs">Alignment</Label>
                <Input
                  id="enpc-align"
                  value={eNpcAlignment}
                  onChange={(e) => setENpcAlignment(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Sikap</Label>
                <FantasySelect
                  size="sm"
                  value={eNpcDisposition}
                  onValueChange={(v) =>
                    setENpcDisposition(
                      v as
                        | "ally"
                        | "friendly"
                        | "neutral"
                        | "suspicious"
                        | "hostile"
                        | "deceased",
                    )
                  }
                  options={[
                    { value: "ally", label: "Sekutu" },
                    { value: "friendly", label: "Ramah" },
                    { value: "neutral", label: "Netral" },
                    { value: "suspicious", label: "Mencurigakan" },
                    { value: "hostile", label: "Musuh" },
                    { value: "deceased", label: "Gugur" },
                  ]}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Lokasi</Label>
                <FantasySelect
                  size="sm"
                  value={eNpcLocationId}
                  onValueChange={setENpcLocationId}
                  options={[
                    { value: "none", label: "— Tanpa Lokasi —" },
                    ...effectiveLocations.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Fraksi</Label>
                <FantasySelect
                  size="sm"
                  value={eNpcFactionId}
                  onValueChange={setENpcFactionId}
                  options={[
                    { value: "none", label: "— Tanpa Fraksi —" },
                    ...data.factions.map((f) => ({ value: f.id, label: f.name })),
                  ]}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Gambar / Avatar NPC</Label>
              <StoryAssetPicker
                kind="portrait"
                value={eNpcPortrait}
                onChange={setENpcPortrait}
                userId={data.userId}
                compact
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="enpc-app" className="text-xs">Penampilan</Label>
                <Textarea
                  id="enpc-app"
                  rows={2}
                  value={eNpcAppearance}
                  onChange={(e) => setENpcAppearance(e.target.value)}
                  className="bg-surface border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="enpc-pers" className="text-xs">Kepribadian</Label>
                <Textarea
                  id="enpc-pers"
                  rows={2}
                  value={eNpcPersonality}
                  onChange={(e) => setENpcPersonality(e.target.value)}
                  className="bg-surface border-border text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="enpc-mot" className="text-xs">Motivasi</Label>
                <Textarea
                  id="enpc-mot"
                  rows={2}
                  value={eNpcMotivation}
                  onChange={(e) => setENpcMotivation(e.target.value)}
                  className="bg-surface border-border text-xs"
                />
              </div>
            </div>
            <div className="rounded border border-amber-500/35 bg-amber-500/5 p-2.5 space-y-2">
              <p className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                <Lock className="size-3" /> Catatan Rahasia DM (Sinkron dengan Rahasia NPC)
              </p>
              <Textarea
                rows={2}
                placeholder="Rahasia tersembunyi NPC…"
                value={eNpcSecrets}
                onChange={(e) => setENpcSecrets(e.target.value)}
                className="bg-surface border-border text-xs"
              />
              <Textarea
                rows={2}
                placeholder="Plot hooks / pemicu cerita…"
                value={eNpcPlotHooks}
                onChange={(e) => setENpcPlotHooks(e.target.value)}
                className="bg-surface border-border text-xs"
              />
              <Input
                placeholder="Catatan statblock (mis. Noble, AC 15, HP 9)…"
                value={eNpcStatblock}
                onChange={(e) => setENpcStatblock(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={eNpcVisible}
                onChange={(e) => setENpcVisible(e.target.checked)}
                className="accent-gold"
              />
              <span>Terlihat oleh Pemain (hapus centang untuk NPC Rahasia DM)</span>
            </label>
            <DialogFooter className="gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingNpc(null)}
                className="border-border bg-surface"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                Simpan NPC
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── EDIT QUEST DIALOG ─────────────────────────────────────────────── */}
      <Dialog
        open={Boolean(editingQuest)}
        onOpenChange={(open) => !open && setEditingQuest(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-gold-bright flex items-center gap-2">
              <Pencil className="size-4 text-gold" /> Edit Quest
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Perbarui judul, deskripsi, pemberi quest, lokasi, hadiah, status, dan visibilitas pemain.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveQuestEdit} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label htmlFor="equest-title" className="text-xs">Judul Quest *</Label>
              <Input
                id="equest-title"
                required
                value={eQuestTitle}
                onChange={(e) => setEQuestTitle(e.target.value)}
                className="bg-surface border-border"
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <FantasySelect
                  size="sm"
                  value={eQuestStatus}
                  onValueChange={(v) =>
                    setEQuestStatus(
                      v as "available" | "active" | "completed" | "failed",
                    )
                  }
                  options={[
                    { value: "available", label: "Tersedia" },
                    { value: "active", label: "Aktif" },
                    { value: "completed", label: "Selesai" },
                    { value: "failed", label: "Gagal" },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Prioritas</Label>
                <FantasySelect
                  size="sm"
                  value={eQuestPriority}
                  onValueChange={(v) =>
                    setEQuestPriority(
                      v as "main" | "side" | "personal" | "urgent",
                    )
                  }
                  options={[
                    { value: "main", label: "Utama (Main)" },
                    { value: "side", label: "Sampingan (Side)" },
                    { value: "personal", label: "Personal" },
                    { value: "urgent", label: "Mendesak (Urgent)" },
                  ]}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Pemberi Quest (NPC)</Label>
                <FantasySelect
                  size="sm"
                  value={eQuestGiverId}
                  onValueChange={setEQuestGiverId}
                  options={[
                    { value: "none", label: "— Tanpa Pemberi —" },
                    ...data.npcs.map((n) => ({ value: n.id, label: n.name })),
                  ]}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Lokasi</Label>
                <FantasySelect
                  size="sm"
                  value={eQuestLocationId}
                  onValueChange={setEQuestLocationId}
                  options={[
                    { value: "none", label: "— Tanpa Lokasi —" },
                    ...effectiveLocations.map((l) => ({ value: l.id, label: l.name })),
                  ]}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="equest-reward" className="text-xs">Hadiah</Label>
              <Input
                id="equest-reward"
                value={eQuestReward}
                onChange={(e) => setEQuestReward(e.target.value)}
                placeholder="Mis. 300 GP + Potion of Healing"
                className="bg-surface border-border"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="equest-summary" className="text-xs">Deskripsi Quest</Label>
              <Textarea
                id="equest-summary"
                rows={3}
                value={eQuestSummary}
                onChange={(e) => setEQuestSummary(e.target.value)}
                className="bg-surface border-border text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={eQuestVisible}
                onChange={(e) => setEQuestVisible(e.target.checked)}
                className="accent-gold"
              />
              <span>Terlihat oleh Pemain (hapus centang untuk Khusus DM)</span>
            </label>
            <DialogFooter className="gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingQuest(null)}
                className="border-border bg-surface"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                Simpan Quest
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
