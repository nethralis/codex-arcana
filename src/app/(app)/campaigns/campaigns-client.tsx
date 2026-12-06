"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookPlus,
  Castle,
  Check,
  Copy,
  CopyPlus,
  Crown,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import type { CampaignWithRole } from "@/lib/data/app-data";
import { setActiveCampaignAction } from "@/app/(app)/actions";
import {
  deleteCampaignAction,
  leaveCampaignAction,
} from "@/app/(app)/campaigns/actions";
import {
  createBlankCustomCampaignAction,
  duplicateCampaignAction,
  exportCampaignJsonAction,
  importCampaignJsonAction,
} from "@/app/(app)/campaigns/story-actions";
import { getRuleset } from "@/game/rulesets";
import { useUiStore } from "@/stores/ui-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import { AdventurePacksGallery } from "@/components/campaigns/adventure-packs-gallery";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

export function CampaignsClient({
  campaigns,
  activeCampaignId,
}: {
  campaigns: CampaignWithRole[];
  activeCampaignId: string | null;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const setCreateOpen = useUiStore((s) => s.setCreateCampaignOpen);
  const setJoinOpen = useUiStore((s) => s.setJoinCampaignOpen);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [leaveTargetCamp, setLeaveTargetCamp] =
    useState<CampaignWithRole | null>(null);
  const [isPending, startTransition] = useTransition();

  // "+ Buat Cerita Custom" quick dialog
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customSetting, setCustomSetting] = useState("");
  const [customDesc, setCustomDesc] = useState("");

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activeDmCampaign = (() => {
    const active = campaigns.find(
      (c) => c.id === activeCampaignId && c.myRole === "dm",
    );
    return active ? { id: active.id, name: active.name } : null;
  })();

  function activateCampaign(id: string) {
    setBusyCampaignId(id);
    startTransition(async () => {
      try {
        const res = await setActiveCampaignAction(id);
        if (res.ok) {
          toast.success("Campaign aktif berhasil diperbarui");
          router.refresh();
        } else {
          toast.error(res.error ?? "Gagal mengganti campaign");
        }
      } finally {
        setBusyCampaignId(null);
      }
    });
  }

  function handleDuplicate(camp: CampaignWithRole) {
    setBusyCampaignId(camp.id);
    startTransition(async () => {
      try {
        const res = await duplicateCampaignAction(camp.id);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal menduplikasi campaign.");
          return;
        }
        toast.success(
          `Campaign "${res.data.name}" berhasil diduplikasi lengkap dengan cerita, map, NPC, quest & encounter!`,
        );
        router.push(`/campaigns/${res.data.campaignId}?tab=story`);
      } finally {
        setBusyCampaignId(null);
      }
    });
  }

  async function handleDelete(camp: CampaignWithRole) {
    const ok = await codexConfirm({
      title: `Hapus Permanen "${camp.name}"?`,
      message: "Tindakan ini tidak bisa dibatalkan.",
      bullets: [
        "Seluruh naskah cerita, peta, NPC, dan catatan sesi akan terhapus",
        "Anggota party tidak lagi dapat mengakses campaign ini",
      ],
      confirmLabel: "Hapus Permanen",
      variant: "danger",
    });
    if (!ok) {
      return;
    }
    setBusyCampaignId(camp.id);
    startTransition(async () => {
      try {
        const res = await deleteCampaignAction(camp.id);
        if (!res.ok) {
          toast.error(res.error ?? "Gagal menghapus campaign.");
          return;
        }
        toast.success(`Campaign "${camp.name}" telah dihapus.`);
        router.refresh();
      } finally {
        setBusyCampaignId(null);
      }
    });
  }

  function handleConfirmLeaveCampaign() {
    if (!leaveTargetCamp) return;
    const camp = leaveTargetCamp;
    setBusyCampaignId(camp.id);
    startTransition(async () => {
      try {
        const res = await leaveCampaignAction(camp.id);
        if (!res.ok) {
          toast.error(res.error ?? "Gagal keluar dari campaign.");
          return;
        }
        toast.success(`Berhasil keluar dari campaign "${camp.name}".`);
        setLeaveTargetCamp(null);
        router.refresh();
      } finally {
        setBusyCampaignId(null);
      }
    });
  }

  function handleExportJson(camp: CampaignWithRole) {
    setBusyCampaignId(camp.id);
    startTransition(async () => {
      try {
        const res = await exportCampaignJsonAction(camp.id);
        if (!res.ok || !res.data) {
          toast.error(res.error ?? "Gagal mengekspor campaign JSON.");
          return;
        }
        const blob = new Blob([JSON.stringify(res.data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const safeSlug = camp.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        a.href = url;
        a.download = `codex-campaign-${safeSlug || "backup"}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success("Backup JSON campaign berhasil diunduh!");
      } finally {
        setBusyCampaignId(null);
      }
    });
  }

  async function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    startTransition(async () => {
      const res = await importCampaignJsonAction(text);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal mengimpor file JSON campaign.");
        return;
      }
      toast.success(`Campaign "${res.data.name}" berhasil diimpor!`);
      router.push(`/campaigns/${res.data.campaignId}?tab=story`);
    });
  }

  function handleCreateCustomStory(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await createBlankCustomCampaignAction({
        name: customName,
        setting: customSetting,
        description: customDesc,
        rulesetId: "dnd5e-2024",
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Gagal membuat cerita custom.");
        return;
      }
      setCustomOpen(false);
      setCustomName("");
      setCustomSetting("");
      setCustomDesc("");
      toast.success("Cerita Custom siap diedit di DM Story Builder!");
      router.push(`/campaigns/${res.data.campaignId}?tab=story`);
    });
  }

  async function copyCode(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      toast.success("Kode undangan berhasil disalin");
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error("Clipboard tidak tersedia");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            Manajemen Meja Bermain &amp; Story Builder
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              Campaign &amp; Paket Cerita
            </h1>
            <PageHelpTooltip pageKey="campaigns" />
          </div>
          <p className="text-sm text-ink-secondary">
            Buat cerita kustom dari nol, duplikasi atau backup JSON campaign, muat paket cerita siap main, atau gabung party dengan kode.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() => setCustomOpen(true)}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <BookPlus className="size-4" /> + Buat Cerita Custom
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCreateOpen(true)}
            className="border-gold/40 bg-surface text-gold-bright hover:bg-gold/15"
          >
            <Plus className="size-4" /> Buat Campaign
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() => importInputRef.current?.click()}
            className="border-border bg-surface text-parchment"
          >
            <Upload className="size-4 text-gold" /> Import JSON
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportJsonFile(e)}
            className="hidden"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => setJoinOpen(true)}
            className="border-border bg-surface text-parchment"
          >
            <KeyRound className="size-4 text-gold" /> Gabung Kode
          </Button>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-3">
          <Castle className="mx-auto size-8 text-gold" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            Belum Ada Campaign
          </h2>
          <p className="mx-auto max-w-md text-sm text-ink-secondary">
            Klik <strong>+ Buat Cerita Custom</strong> untuk merancang kampanye dari nol, atau muat salah satu Paket Cerita Siap Main di bawah ini!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((camp) => {
            const isActive = camp.id === activeCampaignId;
            const isBusy = isPending && busyCampaignId === camp.id;
            return (
              <article
                key={camp.id}
                className={cn(
                  "rounded-md p-5 space-y-4 transition-colors",
                  isActive ? "panel-parchment-edge" : "panel-stone",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/campaigns/${camp.id}`}
                        className="font-display text-lg font-semibold text-parchment hover:text-gold-bright truncate"
                      >
                        {camp.name}
                      </Link>
                      {isActive && (
                        <Badge className="bg-gold/20 text-gold-bright border border-gold/40 text-[10px]">
                          {t.campaigns.activeBadge}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">
                      {camp.setting || "Latar Kustom"} ·{" "}
                      {getRuleset(camp.ruleset_id).shortName} · Sesi #
                      {camp.current_session_number}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-gold/30 text-gold uppercase text-[10px] shrink-0"
                  >
                    <Crown className="mr-1 size-3" />
                    {camp.myRole === "dm" ? "DM" : "Pemain"}
                  </Badge>
                </div>

                {camp.description && (
                  <p className="text-sm text-ink-secondary line-clamp-3">
                    {camp.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                  {camp.myRole === "dm" ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyCode(camp.id, camp.invite_code)}
                        className="inline-flex items-center gap-1.5 rounded border border-border bg-abyss px-2 py-1 text-[11px] font-mono text-gold hover:border-gold/40"
                      >
                        {camp.invite_code}
                        {copiedId === camp.id ? (
                          <Check className="size-3 text-emerald-soft" />
                        ) : (
                          <Copy className="size-3 text-ink-muted" />
                        )}
                      </button>

                      <ActionTooltip content="Duplikat seluruh campaign, cerita, map, NPC, & encounter ke campaign baru">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleDuplicate(camp)}
                          aria-label="Duplikat campaign"
                          className="border-border bg-abyss text-parchment hover:border-gold/50 hover:text-gold-bright"
                        >
                          {isBusy ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <CopyPlus className="size-3" />
                          )}
                        </Button>
                      </ActionTooltip>

                      <ActionTooltip content="Export backup JSON campaign & seluruh naskah cerita">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleExportJson(camp)}
                          aria-label="Export JSON"
                          className="border-border bg-abyss text-parchment hover:border-gold/50 hover:text-gold-bright"
                        >
                          <Download className="size-3" />
                        </Button>
                      </ActionTooltip>

                      <ActionTooltip content="Hapus permanen campaign ini">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => handleDelete(camp)}
                          aria-label="Hapus campaign"
                          className="border-crimson-rpg/40 bg-abyss text-crimson-soft hover:bg-crimson-rpg/20"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </ActionTooltip>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-ink-muted">
                        Kesulitan:{" "}
                        {camp.difficulty === "casual"
                          ? "Santai"
                          : camp.difficulty === "standard"
                            ? "Standar"
                            : camp.difficulty === "hard"
                              ? "Sulit"
                              : "Mematikan"}
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => setLeaveTargetCamp(camp)}
                        className="border-crimson-rpg/45 bg-crimson-rpg/10 text-crimson-soft hover:bg-crimson-rpg/25"
                      >
                        <LogOut className="size-3" /> Keluar Campaign
                      </Button>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {!isActive && (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => activateCampaign(camp.id)}
                        className="border-border bg-surface text-parchment"
                      >
                        {t.campaigns.setActive}
                      </Button>
                    )}
                    <Button
                      asChild
                      size="xs"
                      className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    >
                      <Link href={`/campaigns/${camp.id}`}>
                        {t.campaigns.openWorkspace}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 3 Paket Cerita D&D Siap Main (1-Klik Muat) */}
      <AdventurePacksGallery activeDmCampaign={activeDmCampaign} />

      {/* Confirmation Dialog: Keluar Campaign */}
      <Dialog
        open={Boolean(leaveTargetCamp)}
        onOpenChange={(open) => {
          if (!open) setLeaveTargetCamp(null);
        }}
      >
        <DialogContent className="border-crimson-rpg/50 bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg text-crimson-soft flex items-center gap-2">
              <LogOut className="size-4" /> Keluar dari Campaign?
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary leading-relaxed">
              Kamu akan keluar dari{" "}
              <strong className="text-parchment">{leaveTargetCamp?.name}</strong>{" "}
              dan tautan karaktermu ke campaign ini akan dilepas (karaktermu sendiri tetap aman dan tidak dihapus). Kamu bisa bergabung lagi kapan saja dengan kode undangan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setLeaveTargetCamp(null)}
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

      {/* "+ Buat Cerita Custom" Dialog */}
      <Dialog open={customOpen} onOpenChange={setCustomOpen}>
        <DialogContent className="border-gold/40 bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-gold-bright flex items-center gap-2">
              <BookPlus className="size-5 text-gold" /> Buat Cerita Custom dari Nol
            </DialogTitle>
            <DialogDescription className="text-xs text-ink-secondary">
              Buat campaign baru lengkap dengan kanvas Story Builder kosong—bebas tambah babak, upload map sendiri, pasang pin klik-langsung, dan atur toko desa!
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCustomStory} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="custom-story-name">Judul Campaign / Cerita</Label>
              <Input
                id="custom-story-name"
                required
                minLength={2}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Mis. Kutukan Menara Bintang"
                className="bg-abyss border-border"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="custom-story-setting">Latar Dunia / Wilayah</Label>
              <Input
                id="custom-story-setting"
                value={customSetting}
                onChange={(e) => setCustomSetting(e.target.value)}
                placeholder="Mis. Kerajaan Utara Valoria"
                className="bg-abyss border-border"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="custom-story-desc">Sinopsis Singkat</Label>
              <Textarea
                id="custom-story-desc"
                rows={3}
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Ceritakan premis petualanganmu secara singkat..."
                className="bg-abyss border-border"
              />
            </div>
            <DialogFooter>
              <Button
                type="submit"
                disabled={isPending || customName.trim().length < 2}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <BookPlus className="size-4" />
                )}
                Buat &amp; Buka Story Builder
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
