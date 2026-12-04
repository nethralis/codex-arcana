"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Anvil,
  Copy,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type {
  HomebrewItem,
  HomebrewWorkspaceData,
} from "@/lib/data/homebrew-data";
import {
  deleteHomebrewAction,
  duplicateHomebrewAction,
  saveHomebrewAction,
} from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { useI18n } from "@/lib/i18n/use-i18n";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { value: "spell", label: "Sihir" },
  { value: "item", label: "Item Sihir" },
  { value: "monster", label: "Monster" },
  { value: "subclass", label: "Subkelas" },
  { value: "class", label: "Kelas" },
  { value: "species", label: "Ras" },
  { value: "background", label: "Latar Belakang" },
  { value: "feat", label: "Bakat (Feat)" },
  { value: "rule", label: "Aturan Meja" },
] as const;

type CategoryValue = (typeof CATEGORIES)[number]["value"];

export function HomebrewWorkshopClient({
  data,
}: {
  data: HomebrewWorkspaceData;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<string>("all");

  // Editor form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<CategoryValue>("spell");
  const [rulesetId, setRulesetId] = useState<"dnd5e-2024" | "dnd5e-2014">(
    "dnd5e-2024",
  );
  const [visibility, setVisibility] = useState<
    "private" | "campaign" | "shared"
  >("private");
  const [campaignId, setCampaignId] = useState<string>(
    data.activeCampaignId ?? "none",
  );
  const [rarityOrTier, setRarityOrTier] = useState("");
  const [mechanicsNote, setMechanicsNote] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");

  const campaignNameById = useMemo(
    () => new Map(data.campaigns.map((c) => [c.id, c.name])),
    [data.campaigns],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (visibilityFilter === "mine" && item.owner_id !== data.userId) {
        return false;
      }
      if (
        visibilityFilter !== "all" &&
        visibilityFilter !== "mine" &&
        item.visibility !== visibilityFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [data.items, data.userId, search, categoryFilter, visibilityFilter]);

  function openNewForm() {
    setEditingId(null);
    setName("");
    setCategory("spell");
    setRulesetId("dnd5e-2024");
    setVisibility("private");
    setCampaignId(data.activeCampaignId ?? "none");
    setRarityOrTier("");
    setMechanicsNote("");
    setTagsInput("");
    setSummary("");
    setBody("");
    setShowForm(true);
  }

  function openEditForm(item: HomebrewItem) {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category as CategoryValue);
    setRulesetId(
      item.ruleset_id === "dnd5e-2014" ? "dnd5e-2014" : "dnd5e-2024",
    );
    setVisibility(
      item.visibility === "campaign" || item.visibility === "shared"
        ? item.visibility
        : "private",
    );
    setCampaignId(item.campaign_id ?? "none");
    setRarityOrTier(
      typeof item.payload.rarityOrTier === "string"
        ? item.payload.rarityOrTier
        : "",
    );
    setMechanicsNote(
      typeof item.payload.mechanicsNote === "string"
        ? item.payload.mechanicsNote
        : "",
    );
    setTagsInput(item.tags.join(", "));
    setSummary(item.summary);
    setBody(item.body);
    setShowForm(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const tags = tagsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await saveHomebrewAction({
        id: editingId ?? undefined,
        name,
        category,
        rulesetId,
        visibility,
        campaignId: campaignId === "none" ? null : campaignId,
        summary,
        body,
        tags,
        mechanicsNote,
        rarityOrTier,
      });

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          editingId ? "Kreasi Homebrew diperbarui" : "Kreasi Homebrew berhasil ditempa!",
        );
        setShowForm(false);
        setEditingId(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.homebrew.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.homebrew.title}
            </h1>
            <PageHelpTooltip pageKey="homebrew" />
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            {t.homebrew.subtitle}
          </p>
        </div>
        <Button
          onClick={openNewForm}
          className="shrink-0 bg-gold text-abyss hover:bg-gold-bright"
        >
          <Plus className="size-4" /> {t.homebrew.forgeBtn}
        </Button>
      </div>

      {/* Create / Edit Workbench */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="panel-stone rounded-md border-gold/40 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-gold-bright flex items-center gap-2">
              <Anvil className="size-4" />
              {editingId ? "Ubah Kreasi Homebrew" : "Kreasi Homebrew Baru"}
            </h2>
            <Badge
              variant="outline"
              className="border-purple-400/40 bg-purple-500/10 text-[10px] uppercase text-purple-300"
            >
              Sumber: Homebrew
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Judul / Nama *</Label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth. Pedang Astral, Sumpah Gerhana, Naga Bara"
                className="bg-abyss border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Kategori</Label>
              <FantasySelect
                value={category}
                onValueChange={(v) => setCategory(v as CategoryValue)}
                options={CATEGORIES.map((c) => ({
                  value: c.value,
                  label: c.label,
                }))}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Sistem Aturan</Label>
              <FantasySelect
                value={rulesetId}
                onValueChange={(v) =>
                  setRulesetId(v as "dnd5e-2024" | "dnd5e-2014")
                }
                options={[
                  { value: "dnd5e-2024", label: "5e (2024 / SRD 5.2)" },
                  { value: "dnd5e-2014", label: "5e (2014 / SRD 5.1)" },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs">Visibilitas</Label>
              <FantasySelect
                value={visibility}
                onValueChange={(v) =>
                  setVisibility(v as "private" | "campaign" | "shared")
                }
                options={[
                  { value: "private", label: "Pribadi (Hanya Saya)" },
                  { value: "campaign", label: "Anggota Campaign" },
                  { value: "shared", label: "Publik (Semua Pengguna)" },
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tautkan ke Campaign</Label>
              <FantasySelect
                value={campaignId}
                onValueChange={setCampaignId}
                options={[
                  { value: "none", label: "Global / Tanpa Campaign" },
                  ...data.campaigns.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tier / Kelangkaan / Level / CR</Label>
              <Input
                value={rarityOrTier}
                onChange={(e) => setRarityOrTier(e.target.value)}
                placeholder="cth. Level 3 Evokasi · Sangat Langka · CR 5"
                className="bg-abyss border-border"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tag (pisahkan koma)</Label>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="cth. api, paladin, radiant"
                className="bg-abyss border-border"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Mekanik Utama / Baris Statistik</Label>
            <Input
              value={mechanicsNote}
              onChange={(e) => setMechanicsNote(e.target.value)}
              placeholder="cth. 1 Aksi · 60 kaki · Konsentrasi hingga 1 mnt · 4d8 damage radiant"
              className="bg-abyss border-border font-mono text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Ringkasan Singkat</Label>
            <Input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Deskripsi satu baris yang tampil di kartu..."
              className="bg-abyss border-border"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs">Teks Aturan Lengkap &amp; Lore</Label>
            <Textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis aturan mekanik lengkap, scaling level, tabel, dan cerita latar..."
              className="bg-abyss border-border"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="bg-gold text-abyss hover:bg-gold-bright"
            >
              {editingId ? "Perbarui Homebrew" : "Simpan Homebrew"}
            </Button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="panel-stone rounded-md p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-ink-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.homebrew.searchPlaceholder}
              className="pl-8 bg-abyss border-border"
            />
          </div>
          <div className="sm:col-span-3">
            <FantasySelect
              value={categoryFilter}
              onValueChange={setCategoryFilter}
              options={[
                { value: "all", label: t.homebrew.allCategories },
                ...CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
              ]}
            />
          </div>
          <div className="sm:col-span-3">
            <FantasySelect
              value={visibilityFilter}
              onValueChange={setVisibilityFilter}
              options={[
                { value: "all", label: t.homebrew.allVisible },
                { value: "mine", label: t.homebrew.createdByMe },
                { value: "private", label: t.homebrew.privateVis },
                { value: "campaign", label: t.homebrew.campaignVis },
                { value: "shared", label: t.homebrew.sharedVis },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "rounded border px-2 py-0.5 text-[11px] transition-colors",
              categoryFilter === "all"
                ? "border-gold bg-gold/15 text-gold-bright font-medium"
                : "border-border bg-obsidian text-ink-muted hover:text-parchment",
            )}
          >
            Semua ({data.items.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = data.items.filter((i) => i.category === cat.value).length;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategoryFilter(cat.value)}
                className={cn(
                  "rounded border px-2 py-0.5 text-[11px] transition-colors",
                  categoryFilter === cat.value
                    ? "border-gold bg-gold/15 text-gold-bright font-medium"
                    : "border-border bg-obsidian text-ink-muted hover:text-parchment",
                )}
              >
                {cat.label} {count > 0 ? `(${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Homebrew Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-3">
          <Sparkles className="mx-auto size-9 text-gold/50" />
          <h3 className="font-display text-lg font-semibold text-parchment">
            {t.homebrew.emptyTitle}
          </h3>
          <p className="mx-auto max-w-md text-xs text-ink-secondary">
            {t.homebrew.emptySubtitle}
          </p>
          <Button
            size="sm"
            onClick={openNewForm}
            className="bg-gold text-abyss hover:bg-gold-bright"
          >
            <Plus className="size-4" /> {t.homebrew.createFirst}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const isOwner = item.owner_id === data.userId;
            const rarity =
              typeof item.payload.rarityOrTier === "string"
                ? item.payload.rarityOrTier
                : "";
            const mechanics =
              typeof item.payload.mechanicsNote === "string"
                ? item.payload.mechanicsNote
                : "";
            const attachedCampaign = item.campaign_id
              ? campaignNameById.get(item.campaign_id)
              : null;

            return (
              <article
                key={item.id}
                className="panel-stone rounded-md p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="border-purple-400/40 bg-purple-500/15 text-[10px] uppercase text-purple-300"
                        >
                          Homebrew
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-gold/40 text-[10px] uppercase text-gold"
                        >
                          {CATEGORIES.find((c) => c.value === item.category)?.label ??
                            item.category}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-border text-[10px] text-ink-muted"
                        >
                          {item.visibility === "private" && (
                            <Lock className="mr-1 size-2.5" />
                          )}
                          {item.visibility === "campaign" && (
                            <Users className="mr-1 size-2.5" />
                          )}
                          {item.visibility === "shared" && (
                            <Globe className="mr-1 size-2.5" />
                          )}
                          {item.visibility === "private"
                            ? t.homebrew.privateVis
                            : item.visibility === "campaign"
                              ? t.homebrew.campaignVis
                              : t.homebrew.sharedVis}
                        </Badge>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-parchment">
                        {item.name}
                      </h3>
                      {(rarity || attachedCampaign) && (
                        <p className="text-xs text-gold">
                          {[
                            rarity,
                            attachedCampaign ? `Campaign: ${attachedCampaign}` : "",
                            item.ruleset_id === "dnd5e-2024" ? "2024" : "2014",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        title="Duplikat ke bengkel pribadimu"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const r = await duplicateHomebrewAction(item.id);
                            if (r.error) toast.error(r.error);
                            else {
                              toast.success("Diduplikat ke bengkel pribadimu");
                              router.refresh();
                            }
                          })
                        }
                        className="text-ink-muted hover:text-gold-bright"
                      >
                        <Copy className="size-3.5" />
                      </Button>
                      {isOwner && (
                        <>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Ubah homebrew"
                            onClick={() => openEditForm(item)}
                            className="text-ink-muted hover:text-parchment"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Hapus homebrew"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                const r = await deleteHomebrewAction(item.id);
                                if (r.error) toast.error(r.error);
                                else {
                                  toast.success("Homebrew dihapus");
                                  router.refresh();
                                }
                              })
                            }
                            className="text-ink-muted hover:text-red-400"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  {mechanics && (
                    <div className="rounded border border-gold/20 bg-abyss/80 px-2.5 py-1.5 font-mono text-[11px] text-gold-bright">
                      {mechanics}
                    </div>
                  )}

                  {item.summary && (
                    <p className="text-xs font-medium text-parchment/90">
                      {item.summary}
                    </p>
                  )}

                  {item.body && (
                    <div className="max-h-40 overflow-y-auto rounded border border-border bg-abyss/60 p-2.5 text-xs leading-relaxed text-ink-secondary whitespace-pre-wrap">
                      {item.body}
                    </div>
                  )}
                </div>

                {item.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-border/60">
                    <Tag className="size-3 text-ink-muted" />
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-obsidian px-1.5 py-0.5 text-[10px] text-ink-secondary"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
