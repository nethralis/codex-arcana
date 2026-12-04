"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import type { RichSessionRecord } from "@/lib/data/campaign-data";
import { saveRichSessionAction } from "@/app/(app)/campaigns/actions";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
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

function linesToArray(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

interface SessionEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  defaultSessionNumber: number;
  editingSession?: RichSessionRecord | null;
}

export function SessionEditorDialog({
  open,
  onOpenChange,
  campaignId,
  defaultSessionNumber,
  editingSession,
}: SessionEditorDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [sessionNumber, setSessionNumber] = useState(
    editingSession?.session_number ?? defaultSessionNumber,
  );
  const [title, setTitle] = useState(editingSession?.title ?? "");
  const [status, setStatus] = useState<"scheduled" | "completed" | "cancelled">(
    editingSession?.status ?? "completed",
  );
  const [scheduledAt, setScheduledAt] = useState(
    editingSession?.scheduled_at
      ? editingSession.scheduled_at.slice(0, 16)
      : "",
  );
  const [locationSummary, setLocationSummary] = useState(
    editingSession?.location_summary ?? "",
  );
  const [recap, setRecap] = useState(editingSession?.recap ?? "");
  const [eventsText, setEventsText] = useState(
    (editingSession?.events ?? []).join("\n"),
  );
  const [decisionsText, setDecisionsText] = useState(
    (editingSession?.decisions ?? []).join("\n"),
  );
  const [npcsText, setNpcsText] = useState(
    (editingSession?.npcs_met ?? []).join("\n"),
  );
  const [lootText, setLootText] = useState(
    (editingSession?.loot ?? []).join("\n"),
  );
  const [questProgress, setQuestProgress] = useState(
    editingSession?.quest_progress ?? "",
  );
  const [dmPrivateNotes, setDmPrivateNotes] = useState(
    editingSession?.dmPrivateNotes ?? "",
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveRichSessionAction({
        id: editingSession?.id,
        campaignId,
        sessionNumber: Number(sessionNumber) || 1,
        title,
        scheduledAt: scheduledAt || undefined,
        status,
        locationSummary: locationSummary || undefined,
        recap: recap || undefined,
        events: linesToArray(eventsText),
        decisions: linesToArray(decisionsText),
        npcsMet: linesToArray(npcsText),
        loot: linesToArray(lootText),
        questProgress: questProgress || undefined,
        dmPrivateNotes,
      });

      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan sesi.");
        return;
      }

      toast.success(
        editingSession ? "Kronik sesi diperbarui" : "Kronik sesi disimpan",
      );
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-border bg-obsidian text-parchment sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-parchment">
            {editingSession ? "Ubah Kronik Sesi" : "Catat Kronik Sesi"}
          </DialogTitle>
          <DialogDescription className="text-ink-secondary">
            Simpan rekap yang terlihat pemain, kejadian penting, keputusan party, NPC, harta rampasan, serta catatan rahasia khusus DM.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="rs-num">Sesi #</Label>
              <Input
                id="rs-num"
                type="number"
                min={1}
                value={sessionNumber}
                onChange={(e) => setSessionNumber(Number(e.target.value) || 1)}
                className="bg-surface border-border font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rs-status">Status</Label>
              <FantasySelect
                id="rs-status"
                value={status}
                onValueChange={(v) =>
                  setStatus(v as "scheduled" | "completed" | "cancelled")
                }
                options={[
                  { value: "completed", label: "Selesai" },
                  { value: "scheduled", label: "Terjadwal" },
                  { value: "cancelled", label: "Dibatalkan" },
                ]}
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <Label htmlFor="rs-date">Tanggal &amp; Waktu</Label>
              <Input
                id="rs-date"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="bg-surface border-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rs-title">Judul Sesi *</Label>
              <Input
                id="rs-title"
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Di Bawah Benteng Runtuh"
                className="bg-surface border-border"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rs-loc">Lokasi yang Dikunjungi</Label>
              <Input
                id="rs-loc"
                value={locationSummary}
                onChange={(e) => setLocationSummary(e.target.value)}
                placeholder="Tanjung Kelabu, Gua Pantai"
                className="bg-surface border-border"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="rs-recap">Rekap Sesi (Terlihat Pemain)</Label>
            <Textarea
              id="rs-recap"
              rows={3}
              value={recap}
              onChange={(e) => setRecap(e.target.value)}
              placeholder="Ringkasan naratif yang dapat dibaca seluruh anggota party…"
              className="bg-surface border-border"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rs-events">Kejadian Penting (1 per baris)</Label>
              <Textarea
                id="rs-events"
                rows={3}
                value={eventsText}
                onChange={(e) => setEventsText(e.target.value)}
                placeholder={"Disergap pengintai goblin\nMembuka pintu segel naga"}
                className="bg-surface border-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rs-dec">Keputusan Party (1 per baris)</Label>
              <Textarea
                id="rs-dec"
                rows={3}
                value={decisionsText}
                onChange={(e) => setDecisionsText(e.target.value)}
                placeholder={"Mengampuni penjaga tawanan\nSepakat mencari pusaka pelabuhan"}
                className="bg-surface border-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rs-npcs">NPC yang Ditemui (1 per baris)</Label>
              <Textarea
                id="rs-npcs"
                rows={2}
                value={npcsText}
                onChange={(e) => setNpcsText(e.target.value)}
                placeholder={"Kapten Bram\nNyonya Seraphina"}
                className="bg-surface border-border text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="rs-loot">Harta &amp; Rampasan (1 per baris)</Label>
              <Textarea
                id="rs-loot"
                rows={2}
                value={lootText}
                onChange={(e) => setLootText(e.target.value)}
                placeholder={"120 GP\nCincin segel perak\n2× Ramuan Penyembuh"}
                className="bg-surface border-border text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="rs-quest">Progres Quest</Label>
            <Input
              id="rs-quest"
              value={questProgress}
              onChange={(e) => setQuestProgress(e.target.value)}
              placeholder="Menemukan petunjuk menuju ruang bawah tanah…"
              className="bg-surface border-border"
            />
          </div>

          {/* Strictly DM-Only Notes */}
          <div className="rounded-md border border-gold/35 bg-abyss/80 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="rs-dm" className="inline-flex items-center gap-1.5 text-gold-bright">
                <Lock className="size-3.5" /> Catatan Rahasia Khusus DM
              </Label>
              <span className="text-[10px] text-ink-muted">
                Dilindungi PostgreSQL RLS — Pemain tidak bisa membaca
              </span>
            </div>
            <Textarea
              id="rs-dm"
              rows={3}
              value={dmPrivateNotes}
              onChange={(e) => setDmPrivateNotes(e.target.value)}
              placeholder="Rencana antagonis, DC rahasia, twist cerita berikutnya…"
              className="bg-surface border-border text-xs"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-border bg-surface"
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
              Simpan Sesi
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
