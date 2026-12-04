"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Compass,
  Download,
  Flame,
  Loader2,
  MapPin,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ADVENTURE_PACKS, type AdventurePack } from "@/game/adventures/packs";
import { loadAdventurePackAction } from "@/app/(app)/campaigns/adventure-actions";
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
import { cn } from "@/lib/utils";

const DIFFICULTY_META: Record<
  AdventurePack["difficulty"],
  { label: string; className: string }
> = {
  casual: {
    label: "Santai",
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  standard: {
    label: "Standar",
    className: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  },
  hard: {
    label: "Sulit",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
  deadly: {
    label: "Mematikan",
    className: "border-crimson-soft/50 bg-crimson-rpg/20 text-red-300",
  },
};

export function AdventurePacksGallery({
  activeDmCampaign,
}: {
  activeDmCampaign: { id: string; name: string } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [previewPack, setPreviewPack] = useState<AdventurePack | null>(null);

  function handleLoadPack(pack: AdventurePack, targetCampaignId: string | null) {
    const key = `${pack.id}:${targetCampaignId ?? "new"}`;
    setLoadingKey(key);
    startTransition(async () => {
      const res = await loadAdventurePackAction({
        packId: pack.id,
        targetCampaignId,
      });
      setLoadingKey(null);
      if (!res.ok || !res.campaignId) {
        toast.error(res.error ?? "Gagal memuat paket cerita.");
        return;
      }

      toast.success(
        targetCampaignId
          ? `Paket "${pack.title}" berhasil dimuat ke campaign! Membuka Panduan Cerita DM…`
          : `Campaign baru "${pack.title}" siap dimainkan! Membuka Panduan Cerita DM…`,
      );
      setPreviewPack(null);
      router.push(`/campaigns/${res.campaignId}?tab=story`);
      router.refresh();
    });
  }

  return (
    <section id="paket-cerita" className="space-y-4 scroll-mt-20">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase flex items-center gap-1.5">
            <Sparkles className="size-3.5" /> Modul Petualangan Siap Main
          </p>
          <h2 className="font-display text-xl font-semibold text-parchment sm:text-2xl">
            3 Paket Cerita D&amp;D (1-Klik Muat ke Campaign)
          </h2>
          <p className="text-sm text-ink-secondary">
            Setiap paket langsung mengisi Peta Dunia lengkap dengan pin lokasi, Faksi, NPC beserta rahasia DM, Papan Quest, Encounter &amp; Boss Battle, serta Panduan DM 3 Babak.
          </p>
        </div>
        {activeDmCampaign && (
          <Badge
            variant="outline"
            className="border-gold/40 bg-gold/10 text-gold-bright text-xs self-start sm:self-auto"
          >
            Campaign DM Aktif: {activeDmCampaign.name}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {ADVENTURE_PACKS.map((pack) => {
          const diff = DIFFICULTY_META[pack.difficulty];
          const isCreatingNew = isPending && loadingKey === `${pack.id}:new`;
          const isLoadingIntoActive =
            isPending &&
            Boolean(activeDmCampaign) &&
            loadingKey === `${pack.id}:${activeDmCampaign?.id}`;

          return (
            <article
              key={pack.id}
              className="panel-stone flex flex-col overflow-hidden rounded-md border-gold/25 hover:border-gold/50 transition-colors"
            >
              {/* Bespoke Cartographic Map Preview */}
              <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-abyss">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pack.worldMapPath}
                  alt={`Peta ${pack.title}`}
                  className="size-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                  <Badge className="bg-abyss/90 border border-gold/40 text-gold-bright font-mono text-[10px]">
                    {pack.levelRange}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn("bg-abyss/85 text-[10px]", diff.className)}
                  >
                    {diff.label}
                  </Badge>
                </div>
                <div className="absolute bottom-2 right-2 rounded bg-abyss/90 border border-border px-2 py-0.5 text-[10px] text-ink-secondary">
                  {pack.durationEstimate}
                </div>
              </div>

              {/* Pack Details */}
              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <div className="space-y-2.5">
                  <div>
                    <p className="text-[11px] font-medium text-gold uppercase tracking-wider">
                      {pack.setting}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-parchment leading-snug">
                      {pack.title}
                    </h3>
                    <p className="text-xs text-ink-muted">{pack.subtitle}</p>
                  </div>

                  <p className="text-xs leading-relaxed text-ink-secondary line-clamp-3">
                    {pack.hookSummary}
                  </p>

                  {/* Included Content Counts */}
                  <div className="grid grid-cols-2 gap-1.5 rounded border border-border bg-abyss/60 p-2.5 text-[11px] text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3 text-gold shrink-0" />
                      {pack.locations.length} Lokasi + Peta
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="size-3 text-gold shrink-0" />
                      {pack.npcs.length} NPC + Rahasia
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ScrollText className="size-3 text-gold shrink-0" />
                      {pack.quests.length} Quest Siap Jalan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Swords className="size-3 text-crimson-soft shrink-0" />
                      {pack.encounters.length} Encounter + Boss
                    </span>
                  </div>

                  {/* Boss Spotlight */}
                  <div className="rounded border border-crimson-rpg/35 bg-crimson-rpg/10 px-2.5 py-2 text-[11px]">
                    <p className="font-semibold text-parchment flex items-center gap-1.5">
                      <Skull className="size-3 text-crimson-soft shrink-0" />
                      Boss: {pack.bossName}
                    </p>
                    <p className="text-ink-secondary line-clamp-2 mt-0.5">
                      {pack.bossSummary}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleLoadPack(pack, null)}
                    className="w-full bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    {isCreatingNew ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Flame className="size-4" />
                    )}
                    1-Klik: Buat Campaign Baru
                  </Button>

                  <div className="flex gap-2">
                    {activeDmCampaign && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleLoadPack(pack, activeDmCampaign.id)}
                        className="flex-1 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                      >
                        {isLoadingIntoActive ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Download className="size-3.5" />
                        )}
                        Muat ke Campaign Aktif
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setPreviewPack(pack)}
                      className={cn(
                        "border-border bg-surface text-parchment hover:bg-surface-elevated",
                        !activeDmCampaign && "w-full",
                      )}
                    >
                      <BookOpen className="size-3.5 text-gold" /> Panduan DM
                    </Button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Preview Modal: Map, NPCs, Quests, Boss & Full 3-Act DM Guide */}
      <Dialog
        open={Boolean(previewPack)}
        onOpenChange={(open) => !open && setPreviewPack(null)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-gold/40 bg-obsidian text-parchment sm:max-w-3xl">
          {previewPack && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-gold/20 text-gold-bright border border-gold/40 font-mono text-[10px]">
                    {previewPack.levelRange}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px]",
                      DIFFICULTY_META[previewPack.difficulty].className,
                    )}
                  >
                    {DIFFICULTY_META[previewPack.difficulty].label}
                  </Badge>
                  <span className="text-xs text-ink-muted">
                    {previewPack.durationEstimate}
                  </span>
                </div>
                <DialogTitle className="font-display text-2xl text-gold-bright">
                  {previewPack.title}
                </DialogTitle>
                <DialogDescription className="text-ink-secondary">
                  {previewPack.hookSummary}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="overflow-hidden rounded-md border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewPack.worldMapPath}
                    alt={previewPack.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded border border-border bg-abyss/70 p-3 space-y-1.5">
                    <p className="font-semibold text-gold flex items-center gap-1.5">
                      <Compass className="size-3.5" /> Lokasi di Peta ({previewPack.locations.length})
                    </p>
                    <ul className="space-y-1 text-ink-secondary">
                      {previewPack.locations.map((l) => (
                        <li key={l.slug}>
                          • <strong className="text-parchment">{l.name}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded border border-border bg-abyss/70 p-3 space-y-1.5">
                    <p className="font-semibold text-gold flex items-center gap-1.5">
                      <Users className="size-3.5" /> NPC &amp; Encounter ({previewPack.npcs.length} NPC · {previewPack.encounters.length} Tempur)
                    </p>
                    <ul className="space-y-1 text-ink-secondary">
                      {previewPack.npcs.map((n) => (
                        <li key={n.slug}>
                          • <strong className="text-parchment">{n.name}</strong> — {n.titleRole}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Full DM Guide Preview */}
                <div className="rounded-md border border-gold/35 bg-abyss/80 p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-gold-bright flex items-center gap-1.5">
                    <BookOpen className="size-4" /> {previewPack.dmGuideTitle}
                  </p>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink-secondary">
                    {previewPack.dmGuideContent}
                  </pre>
                </div>
              </div>

              <DialogFooter className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewPack(null)}
                  className="border-border bg-surface"
                >
                  Tutup
                </Button>
                {activeDmCampaign && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleLoadPack(previewPack, activeDmCampaign.id)}
                    className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                  >
                    <Download className="size-4" /> Muat ke &ldquo;{activeDmCampaign.name}&rdquo;
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleLoadPack(previewPack, null)}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  {isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Flame className="size-4" />
                  )}
                  1-Klik: Buat Campaign Baru
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
