"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookMarked,
  Calendar,
  Castle,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Dices,
  Heart,
  KeyRound,
  Loader2,
  Plus,
  Printer,
  ScrollText,
  Shield,
  Swords,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { DashboardData } from "@/lib/data/app-data";
import {
  createSessionAction,
  setActiveCampaignAction,
} from "@/app/(app)/actions";
import { formatModifier, proficiencyBonus } from "@/game/rules/core";
import { getRuleset } from "@/game/rulesets";
import { useUiStore } from "@/stores/ui-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import { scheduleGlobalRouterRefresh } from "@/lib/realtime/refresh-scheduler";
import { DiceRollerPanel } from "@/components/dice/dice-roller-panel";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { GlossaryTerm } from "@/components/ui/glossary-term";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

export function DashboardClient({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { t } = useI18n();
  const {
    shell,
    myCharactersFull,
    partyMembers,
    upcomingSession,
    recentJournalSessions,
    campaignActivity,
  } = data;
  const activeCampaign = shell.activeCampaign;
  const isDm = activeCampaign?.myRole === "dm";
  const ruleset = getRuleset(
    activeCampaign?.ruleset_id ?? shell.profile.preferred_ruleset_id,
  );

  const setCreateCampaignOpen = useUiStore((s) => s.setCreateCampaignOpen);
  const setJoinCampaignOpen = useUiStore((s) => s.setJoinCampaignOpen);
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);

  const [copiedCode, setCopiedCode] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [sessionNumber, setSessionNumber] = useState(
    (activeCampaign?.current_session_number ?? 0) + 1,
  );
  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [sessionRecap, setSessionRecap] = useState("");

  async function copyInviteCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      toast.success("Kode undangan berhasil disalin");
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      toast.error("Gagal menyalin kode");
    }
  }

  function handleSwitchCampaign(campaignId: string) {
    startTransition(async () => {
      const res = await setActiveCampaignAction(campaignId);
      if (res.ok) {
        toast.success("Campaign aktif diperbarui");
        scheduleGlobalRouterRefresh(() => router.refresh());
      } else {
        toast.error(res.error ?? "Gagal mengganti campaign");
      }
    });
  }

  function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    startTransition(async () => {
      const res = await createSessionAction({
        campaignId: activeCampaign.id,
        sessionNumber: Number(sessionNumber),
        title: sessionTitle,
        scheduledAt: sessionDate || undefined,
        status: "scheduled",
        recap: sessionRecap || undefined,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menjadwalkan sesi.");
        return;
      }
      toast.success("Sesi berhasil dijadwalkan");
      setSessionTitle("");
      setSessionDate("");
      setSessionRecap("");
      setScheduleOpen(false);
      scheduleGlobalRouterRefresh(() => router.refresh());
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Welcome Banner + Quick Actions */}
      <section className="panel-parchment-edge rounded-md p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-widest text-gold uppercase">
              {t.dashboard.sanctumLabel} · {ruleset.shortName}
            </p>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
                {t.dashboard.welcomeBack}, {shell.profile.display_name}
              </h1>
              <PageHelpTooltip pageKey="dashboard" role={isDm ? "dm" : "player"} />
            </div>
            <p className="text-sm text-ink-secondary">
              {activeCampaign
                ? `${t.dashboard.seatedAt} "${activeCampaign.name}" ${t.dashboard.asRole} ${
                    isDm ? t.topbar.dungeonMaster : t.topbar.player
                  }.`
                : t.dashboard.emptyWelcome}
            </p>
          </div>

          {/* Mobile Quick Actions */}
          <div className="flex items-center gap-2 sm:hidden">
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateCampaignOpen(true)}
              className="flex-1 bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Castle className="size-4" /> Campaign
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openDiceDrawer("1d20")}
              className="border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
            >
              <Dices className="size-4" /> Dadu
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="border-border bg-surface text-parchment"
                >
                  Menu <ChevronDown className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 border-border bg-popover text-parchment"
              >
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/characters/new" className="gap-2">
                    <ScrollText className="size-4 text-gold" />{" "}
                    {t.dashboard.createCharacter}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setJoinCampaignOpen(true)}
                  className="gap-2 cursor-pointer"
                >
                  <KeyRound className="size-4 text-gold" />{" "}
                  {t.dashboard.joinCampaign}
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/combat" className="gap-2">
                    <Swords className="size-4 text-crimson-soft" />{" "}
                    {t.dashboard.startEncounter}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/campaigns#paket-cerita" className="gap-2">
                    <BookMarked className="size-4 text-gold" /> Paket Cerita Siap Main
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/printables" className="gap-2">
                    <Printer className="size-4 text-gold" /> Unduh &amp; Cetak Peta/Karakter
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Desktop Quick Actions */}
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            <ActionTooltip
              title="Buat Campaign Baru"
              content="Mulai cerita D&D baru sebagai Dungeon Master dan dapatkan kode undangan untuk temanmu."
            >
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateCampaignOpen(true)}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Castle className="size-4" /> {t.dashboard.createCampaign}
              </Button>
            </ActionTooltip>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-border bg-surface text-parchment hover:bg-surface-elevated"
            >
              <Link href="/characters/new">
                <ScrollText className="size-4 text-gold" />{" "}
                {t.dashboard.createCharacter}
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setJoinCampaignOpen(true)}
              className="border-border bg-surface text-parchment hover:bg-surface-elevated"
            >
              <KeyRound className="size-4 text-gold" /> {t.dashboard.joinCampaign}
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="border-border bg-surface text-parchment hover:bg-surface-elevated"
            >
              <Link href="/combat">
                <Swords className="size-4 text-crimson-soft" />{" "}
                {t.dashboard.startEncounter}
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openDiceDrawer("1d20")}
              className="border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
            >
              <Dices className="size-4" /> {t.dashboard.rollDice}
            </Button>
          </div>
        </div>
      </section>

      {/* Core 3 Cards: 1) Lanjut Sesi Campaign Aktif, 2) Karakter Saya, 3) Aktivitas Terbaru */}
      <div className="space-y-6">
        {/* 1. Lanjut Sesi Campaign Aktif */}
        <section className="panel-stone rounded-md p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Crown className="size-4 text-gold" />
              <h2 className="font-display text-lg font-semibold text-parchment">
                Lanjut Sesi Campaign Aktif
              </h2>
            </div>
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-2.5 py-1 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
            >
              Semua Campaign ({shell.campaigns.length})
            </Link>
          </div>

          {!activeCampaign ? (
            <div className="rounded-md border border-dashed border-border bg-abyss/50 p-6 text-center space-y-3">
              <p className="text-sm text-ink-secondary">
                Belum ada campaign aktif yang dipilih.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setCreateCampaignOpen(true)}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <Plus className="size-4" /> Buat Campaign Baru
                </Button>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20"
                >
                  <Link href="/campaigns#paket-cerita">
                    <BookMarked className="size-4" /> Paket Cerita Siap Main
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setJoinCampaignOpen(true)}
                  className="border-border bg-surface"
                >
                  <KeyRound className="size-4" /> Masukkan Kode Undangan
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-semibold text-parchment">
                      {activeCampaign.name}
                    </h3>
                    <Badge
                      variant="outline"
                      className="border-gold/40 text-gold uppercase text-[10px]"
                    >
                      {activeCampaign.myRole === "dm" ? "Dungeon Master" : "Pemain"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-border text-ink-secondary capitalize text-[10px]"
                    >
                      {activeCampaign.status === "active"
                        ? "Aktif"
                        : activeCampaign.status === "planning"
                          ? "Persiapan"
                          : activeCampaign.status === "on_hold"
                            ? "Ditunda"
                            : activeCampaign.status === "completed"
                              ? "Selesai"
                              : "Diarsipkan"}
                    </Badge>
                  </div>
                  {activeCampaign.description && (
                    <p className="text-xs sm:text-sm text-ink-secondary line-clamp-2">
                      {activeCampaign.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    asChild
                    size="sm"
                    className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    <Link href={`/campaigns/${activeCampaign.id}`}>
                      <Crown className="size-4" /> Lanjut Sesi
                    </Link>
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="border-border bg-surface text-parchment hover:border-gold/40"
                  >
                    <Link href="/combat">
                      <Swords className="size-4 text-crimson-soft" /> Combat
                    </Link>
                  </Button>
                  {isDm && (
                    <div className="flex items-center gap-1 rounded border border-gold/30 bg-abyss px-2.5 py-1">
                      <code className="font-mono text-xs font-semibold tracking-wider text-gold-bright">
                        {activeCampaign.invite_code}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyInviteCode(activeCampaign.invite_code)}
                        aria-label="Salin kode undangan"
                        className="rounded p-1 text-ink-muted hover:bg-surface hover:text-parchment"
                      >
                        {copiedCode ? (
                          <Check className="size-3.5 text-emerald-soft" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {upcomingSession && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-abyss/60 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Calendar className="size-4 shrink-0 text-gold" />
                    <span className="truncate text-parchment font-medium">
                      Sesi #{upcomingSession.session_number}: {upcomingSession.title}
                    </span>
                    <span className="text-ink-muted shrink-0" suppressHydrationWarning>
                      {upcomingSession.scheduled_at
                        ? new Date(upcomingSession.scheduled_at).toLocaleString("id-ID")
                        : "Jadwal menyusul"}
                    </span>
                  </div>
                  {isDm && (
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setSessionNumber(activeCampaign.current_session_number + 1);
                        setScheduleOpen(true);
                      }}
                      className="border-border bg-surface text-parchment shrink-0"
                    >
                      <Plus className="size-3 text-gold" /> Jadwal
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2 & 3. Karakter Saya + Aktivitas Terbaru */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 2. Karakter Saya */}
          <section className="panel-stone rounded-md p-5 lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ScrollText className="size-4 text-gold" />
                  <h2 className="font-display text-base font-semibold text-parchment">
                    Karakter Saya
                  </h2>
                </div>
                <Link
                  href="/characters"
                  className="text-xs text-gold hover:text-gold-bright hover:underline"
                >
                  Kelola ({myCharactersFull.length})
                </Link>
              </div>

              {myCharactersFull.length === 0 ? (
                <div className="rounded border border-dashed border-border py-8 px-4 text-center space-y-2.5">
                  <p className="text-xs text-ink-secondary">
                    Belum ada petualang di daftar karaktermu.
                  </p>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="border-gold/40 text-gold-bright hover:bg-gold/10"
                  >
                    <Link href="/characters/new">
                      <Plus className="size-3.5" /> Buat Karakter
                    </Link>
                  </Button>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {myCharactersFull.slice(0, 4).map((char) => {
                    const hpPercent = Math.max(
                      0,
                      Math.min(
                        100,
                        Math.round(
                          (char.hit_points_current / Math.max(1, char.hit_points_max)) *
                            100,
                        ),
                      ),
                    );
                    const prof = proficiencyBonus(char.level);
                    return (
                      <li
                        key={char.id}
                        className="rounded border border-border bg-abyss/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CharacterAvatar
                              config={char.appearance_config}
                              portraitUrl={char.portrait_path}
                              speciesSlug={char.species_slug}
                              classSlug={char.class_slug}
                              name={char.name}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/characters/${char.id}`}
                                className="truncate block text-sm font-semibold text-parchment hover:text-gold"
                              >
                                {char.name}
                              </Link>
                              <p className="text-xs text-ink-secondary">
                                Lv {char.level} {char.species_name ?? "Petualang"}{" "}
                                {char.class_name ?? ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs font-mono shrink-0">
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-obsidian px-2 py-0.5 text-parchment">
                              <Shield className="size-3 text-gold" />{" "}
                              <GlossaryTerm term="ac">{char.armor_class}</GlossaryTerm>
                            </span>
                            <span className="rounded border border-border bg-obsidian px-2 py-0.5 text-gold">
                              <GlossaryTerm term="proficiency">
                                {formatModifier(prof)}
                              </GlossaryTerm>
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-ink-muted">
                            <span className="inline-flex items-center gap-1">
                              <Heart className="size-3 text-emerald-soft" />{" "}
                              <GlossaryTerm term="hp">HP</GlossaryTerm>
                            </span>
                            <span className="font-mono text-parchment">
                              {char.hit_points_current} / {char.hit_points_max}
                            </span>
                          </div>
                          <Progress value={hpPercent} className="h-1.5 bg-surface" />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* 3. Aktivitas Terbaru */}
          <section className="panel-stone rounded-md p-5 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-gold" />
                <h2 className="font-display text-base font-semibold text-parchment">
                  Aktivitas Terbaru
                </h2>
              </div>
              <span className="font-mono text-[10px] text-ink-muted">
                {campaignActivity.length} log
              </span>
            </div>

            {campaignActivity.length === 0 ? (
              <p className="rounded border border-dashed border-border py-8 px-3 text-center text-xs text-ink-muted">
                Aktivitas meja bermain (pembuatan campaign, pemain bergabung, cek skill, hadiah item) muncul di sini.
              </p>
            ) : (
              <ul className="space-y-2">
                {campaignActivity.slice(0, 6).map((act) => (
                  <li
                    key={act.id}
                    className="border-l-2 border-gold/40 pl-3 py-1 text-xs"
                  >
                    <p className="text-parchment leading-snug">
                      <span className="font-medium text-gold-bright">
                        {act.actorName}
                      </span>{" "}
                      {act.summary}
                    </p>
                    <p className="text-[10.5px] text-ink-muted" suppressHydrationWarning>
                      {new Date(act.created_at).toLocaleString("id-ID")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Progressive Disclosure Accordion: Secondary Stats, Party, Journal & Quick Dice */}
        <section className="rounded-md border border-border bg-obsidian/70 overflow-hidden">
          <button
            type="button"
            onClick={() => setDetailsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-surface/40"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Users className="size-4 shrink-0 text-gold" />
              <span className="font-display text-sm font-semibold text-parchment">
                Lihat Statistik &amp; Detail
              </span>
              <span className="hidden sm:inline text-xs text-ink-muted">
                · Party ({partyMembers.length}), Jurnal ({recentJournalSessions.length}), Campaign Lain &amp; Dadu Cepat
              </span>
            </div>
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-gold transition-transform",
                detailsOpen && "rotate-180",
              )}
            />
          </button>

          {detailsOpen && (
            <div className="border-t border-border p-4 sm:p-5 space-y-5 bg-abyss/40">
              {activeCampaign && shell.campaigns.length > 1 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Pindah Campaign Lainnya
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {shell.campaigns
                      .filter((c) => c.id !== activeCampaign.id)
                      .slice(0, 4)
                      .map((camp) => (
                        <button
                          key={camp.id}
                          type="button"
                          disabled={isPending}
                          onClick={() => handleSwitchCampaign(camp.id)}
                          className="flex items-center justify-between rounded border border-border bg-obsidian px-3 py-2 text-left transition-colors hover:border-gold/40 hover:bg-surface"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-parchment">
                              {camp.name}
                            </p>
                            <p className="text-[10px] text-ink-muted uppercase">
                              {camp.myRole === "dm" ? "DM" : "Pemain"} ·{" "}
                              {getRuleset(camp.ruleset_id).shortName}
                            </p>
                          </div>
                          <span className="text-[11px] text-gold shrink-0">Pindah</span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Party Members */}
                <div className="panel-stone rounded-md p-4 lg:col-span-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-parchment flex items-center gap-1.5">
                      <Users className="size-4 text-gold" /> Daftar Party
                    </h3>
                    <Link
                      href="/party"
                      className="text-xs text-gold hover:underline"
                    >
                      Lihat party
                    </Link>
                  </div>
                  {!activeCampaign || partyMembers.length === 0 ? (
                    <p className="text-xs text-ink-muted py-4 text-center">
                      Belum ada anggota party.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {partyMembers.map((member) => (
                        <li
                          key={member.userId}
                          className="flex items-center justify-between gap-2 rounded border border-border bg-abyss/60 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-parchment">
                              {member.character
                                ? member.character.name
                                : member.displayName}
                            </p>
                            <p className="truncate text-[10.5px] text-ink-muted">
                              {member.character
                                ? `Lv ${member.character.level} ${member.character.class_name ?? ""}`
                                : member.role === "dm"
                                  ? "Dungeon Master"
                                  : "Belum ada karakter"}
                            </p>
                          </div>
                          {member.character ? (
                            <span className="font-mono text-[11px] text-ink-secondary shrink-0">
                              {member.character.hit_points_current}/
                              {member.character.hit_points_max} · AC{" "}
                              {member.character.armor_class}
                            </span>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-gold/30 text-[10px] uppercase text-gold"
                            >
                              {member.role === "dm" ? "DM" : t.topbar.player}
                            </Badge>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Recent Journal Entries */}
                <div className="panel-stone rounded-md p-4 lg:col-span-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-parchment flex items-center gap-1.5">
                      <BookMarked className="size-4 text-gold" /> Jurnal Sesi Terbaru
                    </h3>
                    <Link
                      href="/journal"
                      className="text-xs text-gold hover:underline"
                    >
                      Buka jurnal
                    </Link>
                  </div>
                  {recentJournalSessions.length === 0 ? (
                    <p className="text-xs text-ink-muted py-4 text-center">
                      Belum ada catatan sesi.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {recentJournalSessions.map((sess) => (
                        <li
                          key={sess.id}
                          className="rounded border border-border bg-abyss/60 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono text-gold">
                              Sesi #{sess.session_number}
                            </span>
                            <Badge
                              variant="outline"
                              className="border-border text-[9.5px] text-ink-muted"
                            >
                              {sess.status === "completed"
                                ? "Selesai"
                                : sess.status === "scheduled"
                                  ? "Terjadwal"
                                  : "Dibatalkan"}
                            </Badge>
                          </div>
                          <p className="text-xs font-medium text-parchment">
                            {sess.title}
                          </p>
                          {sess.recap && (
                            <p className="line-clamp-2 text-[11px] text-ink-secondary">
                              {sess.recap}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Embedded Quick Dice Roller */}
                <div className="panel-parchment-edge rounded-md p-4 lg:col-span-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-parchment flex items-center gap-1.5">
                      <Dices className="size-4 text-gold" /> Lempar Dadu Cepat
                    </h3>
                    <GlossaryTerm
                      title="Dadu Adil (CSPRNG)"
                      description="Pengacak angka kriptografis yang menjamin hasil dadu 100% adil tanpa manipulasi."
                      className="font-mono text-[10.5px] text-ink-muted"
                    >
                      CSPRNG
                    </GlossaryTerm>
                  </div>
                  <DiceRollerPanel
                    initialRolls={shell.recentRolls}
                    activeCampaignId={activeCampaign?.id ?? null}
                    compact
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Schedule Session Dialog (DM) */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Jadwalkan Sesi Campaign
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Tambahkan jadwal sesi bermain agar tampil di dashboard dan jurnal party.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateSession} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sess-num">Sesi #</Label>
                <Input
                  id="sess-num"
                  type="number"
                  min={1}
                  value={sessionNumber}
                  onChange={(e) => setSessionNumber(Number(e.target.value))}
                  className="bg-surface border-border font-mono"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="sess-date">Tanggal &amp; Jam</Label>
                <Input
                  id="sess-date"
                  type="datetime-local"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sess-title">Judul Sesi</Label>
              <Input
                id="sess-title"
                required
                minLength={2}
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Menyelusuri Ruang Bawah Tanah Benteng"
                className="bg-surface border-border"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sess-recap">Pengantar / Catatan (Terlihat Pemain)</Label>
              <Textarea
                id="sess-recap"
                rows={3}
                value={sessionRecap}
                onChange={(e) => setSessionRecap(e.target.value)}
                placeholder="Ringkasan atau pancingan cerita opsional…"
                className="bg-surface border-border"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setScheduleOpen(false)}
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
                  <Calendar className="size-4" />
                )}
                Jadwalkan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
