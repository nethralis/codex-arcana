"use client";

import { codexConfirm } from "@/stores/confirm-dialog-store";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  Calendar,
  ExternalLink,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { CampaignWithRole } from "@/lib/data/app-data";
import type { RichSessionRecord } from "@/lib/data/campaign-data";
import { deleteSessionAction } from "@/app/(app)/campaigns/actions";
import { SessionEditorDialog } from "@/components/campaigns/session-editor-dialog";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";

export function JournalClient({
  activeCampaign,
  sessions,
}: {
  activeCampaign: CampaignWithRole | null;
  sessions: RichSessionRecord[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const isDm = activeCampaign?.myRole === "dm";
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RichSessionRecord | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.journal.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.journal.title}
            </h1>
            <PageHelpTooltip pageKey="journal" role={isDm ? "dm" : "player"} />
          </div>
          <p className="text-sm text-ink-secondary">
            {activeCampaign
              ? `${t.journal.subtitle} (${activeCampaign.name})`
              : t.journal.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeCampaign && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-border bg-surface text-parchment"
            >
              <Link href={`/campaigns/${activeCampaign.id}`}>
                {t.campaigns.openWorkspace} <ExternalLink className="size-3.5 text-gold" />
              </Link>
            </Button>
          )}
          {activeCampaign && isDm && (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-4" /> {t.journal.newSession}
            </Button>
          )}
        </div>
      </div>

      {!activeCampaign ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-2">
          <BookMarked className="mx-auto size-8 text-gold" />
          <p className="text-sm text-ink-secondary">
            {t.party.noCampaignTitle}
          </p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-2">
          <BookMarked className="mx-auto size-8 text-gold" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            {t.journal.emptyTitle}
          </h2>
          <p className="text-sm text-ink-secondary">
            {isDm
              ? "Catat sesi petualangan pertamamu atau jadwalkan pertemuan berikutnya."
              : "Dungeon Master belum menerbitkan catatan sesi apa pun."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => (
            <article key={s.id} className="panel-stone rounded-md p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-gold">
                      Sesi #{s.session_number}
                    </span>
                    <h2 className="font-display text-lg font-semibold text-parchment">
                      {s.title}
                    </h2>
                    <Badge
                      variant="outline"
                      className="border-gold/30 text-[10px] text-gold"
                    >
                      {s.status === "completed"
                        ? "Selesai"
                        : s.status === "scheduled"
                          ? "Terjadwal"
                          : "Dibatalkan"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted inline-flex items-center gap-1.5">
                    <Calendar className="size-3" />
                    {s.scheduled_at
                      ? new Date(s.scheduled_at).toLocaleString("id-ID")
                      : "Jadwal menyusul"}
                    {s.location_summary ? ` · ${s.location_summary}` : ""}
                  </p>
                </div>

                {isDm && (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setEditing(s);
                        setOpen(true);
                      }}
                      className="border-border bg-surface text-xs"
                    >
                      <Pencil className="size-3" /> {t.common.edit}
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      onClick={async () => {
                        const ok = await codexConfirm({
                          title: "Hapus Catatan Sesi?",
                          message: "Catatan sesi ini akan dihapus permanen dari jurnal campaign.",
                          confirmLabel: "Hapus",
                          variant: "danger",
                        });
                        if (!ok) return;
                        startTransition(async () => {
                          await deleteSessionAction(activeCampaign.id, s.id);
                          router.refresh();
                        });
                      }}
                      className="text-ink-muted hover:text-crimson-soft"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {s.recap ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                  {s.recap}
                </p>
              ) : (
                <p className="text-xs italic text-ink-muted">Belum ada rekap yang ditulis.</p>
              )}

              {(s.events.length > 0 ||
                s.decisions.length > 0 ||
                s.npcs_met.length > 0 ||
                s.loot.length > 0) && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {s.events.length > 0 && (
                    <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1">
                      <p className="font-semibold text-gold uppercase">Kejadian Penting</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                        {s.events.map((ev, i) => (
                          <li key={i}>{ev}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {s.decisions.length > 0 && (
                    <div className="rounded border border-border bg-abyss/60 p-3 text-xs space-y-1">
                      <p className="font-semibold text-gold uppercase">Keputusan Party</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-ink-secondary">
                        {s.decisions.map((dec, i) => (
                          <li key={i}>{dec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {s.npcs_met.length > 0 && (
                    <div className="rounded border border-border bg-abyss/60 p-3 text-xs">
                      <span className="font-semibold text-gold uppercase">NPC Ditemui: </span>
                      <span className="text-ink-secondary">{s.npcs_met.join(", ")}</span>
                    </div>
                  )}
                  {s.loot.length > 0 && (
                    <div className="rounded border border-border bg-abyss/60 p-3 text-xs">
                      <span className="font-semibold text-gold uppercase">Harta / Loot: </span>
                      <span className="text-ink-secondary">{s.loot.join(", ")}</span>
                    </div>
                  )}
                </div>
              )}

              {s.quest_progress && (
                <p className="text-xs text-emerald-soft">
                  Progres Quest: {s.quest_progress}
                </p>
              )}

              {isDm && s.dmPrivateNotes && (
                <div className="rounded border border-gold/35 bg-gold/5 p-3 text-xs space-y-1">
                  <p className="inline-flex items-center gap-1 font-semibold text-gold-bright">
                    <Lock className="size-3" /> Catatan Rahasia Khusus DM
                  </p>
                  <p className="whitespace-pre-line text-ink-secondary">
                    {s.dmPrivateNotes}
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {activeCampaign && open && (
        <SessionEditorDialog
          key={editing?.id ?? "new-journal-session"}
          open={open}
          onOpenChange={setOpen}
          campaignId={activeCampaign.id}
          defaultSessionNumber={(sessions[0]?.session_number ?? 0) + 1}
          editingSession={editing}
        />
      )}
    </div>
  );
}
