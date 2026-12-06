"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Crown,
  Dices,
  Heart,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { CampaignWithRole, PartyMemberSummary } from "@/lib/data/app-data";
import type { SkillCheckRequestView } from "@/lib/data/skill-checks-data";
import type { CampaignFactionReputationSummary } from "@/game/world/faction-reputation";
import { FactionReputationBadges } from "@/components/world/faction-reputation-badges";
import { updateMemberAvailabilityAction } from "@/app/(app)/actions";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { DmPlayerInspectDrawer } from "@/components/party/dm-player-inspect-drawer";
import {
  DmSkillCheckDialog,
  DmSkillCheckQueuePanel,
  type DmSkillCheckTarget,
} from "@/components/skill-checks/dm-skill-check-dialog";
import { useUiStore } from "@/stores/ui-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";
import { cn } from "@/lib/utils";

export function PartyClient({
  activeCampaign,
  currentUserId,
  members,
  skillCheckRequests = [],
  factionReputations = [],
}: {
  activeCampaign: CampaignWithRole | null;
  currentUserId: string;
  members: PartyMemberSummary[];
  skillCheckRequests?: SkillCheckRequestView[];
  factionReputations?: CampaignFactionReputationSummary[];
}) {
  const router = useRouter();
  const { t } = useI18n();
  const setCreateOpen = useUiStore((s) => s.setCreateCampaignOpen);
  const setJoinOpen = useUiStore((s) => s.setJoinCampaignOpen);
  const [isPending, startTransition] = useTransition();

  const isDm = activeCampaign?.myRole === "dm";
  const [skillCheckOpen, setSkillCheckOpen] = useState(false);
  const [skillCheckMode, setSkillCheckMode] = useState<"single" | "all">("single");
  const [skillCheckTarget, setSkillCheckTarget] =
    useState<DmSkillCheckTarget | null>(null);
  const [inspectMember, setInspectMember] =
    useState<PartyMemberSummary | null>(null);

  function openSkillCheckForMember(member: PartyMemberSummary) {
    setSkillCheckMode("single");
    setSkillCheckTarget({
      userId: member.userId,
      displayName: member.displayName,
      characterId: member.character?.id ?? null,
      characterName: member.character?.name ?? null,
    });
    setSkillCheckOpen(true);
  }

  function openSkillCheckForParty() {
    setSkillCheckMode("all");
    setSkillCheckTarget(null);
    setSkillCheckOpen(true);
  }

  function handleAvailabilityChange(
    value: "available" | "tentative" | "unavailable",
  ) {
    if (!activeCampaign) return;
    startTransition(async () => {
      const res = await updateMemberAvailabilityAction(activeCampaign.id, value);
      if (res.ok) {
        toast.success("Status kehadiran diperbarui");
        router.refresh();
      } else {
        toast.error(res.error ?? "Gagal memperbarui status kehadiran");
      }
    });
  }

  const me = members.find((m) => m.userId === currentUserId);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-gold uppercase">
            {t.party.eyebrow}
          </p>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
              {t.party.title}
            </h1>
            <PageHelpTooltip pageKey="party" role={isDm ? "dm" : "player"} />
          </div>
          <p className="text-sm text-ink-secondary">
            {activeCampaign ? `${t.party.subtitle} (${activeCampaign.name})` : t.party.subtitle}
          </p>
        </div>

        {activeCampaign && (
          <div className="flex flex-wrap items-center gap-2">
            {isDm && (
              <ActionTooltip
                title="Izin Cek Skill Semua Party"
                content="Kirim permintaan lempar skill (mis. Perception atau Stealth) ke layar HP seluruh pemain sekaligus."
              >
                <Button
                  type="button"
                  size="sm"
                  onClick={openSkillCheckForParty}
                  className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
                >
                  <ShieldCheck className="size-4" /> Cek Skill Semua Party
                </Button>
              </ActionTooltip>
            )}
            {me && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-muted shrink-0">
                  {t.party.yourAvailability}:
                </span>
                <div className="w-36">
                  <FantasySelect
                    size="sm"
                    disabled={isPending}
                    value={me.availability}
                    onValueChange={(v) =>
                      handleAvailabilityChange(
                        v as "available" | "tentative" | "unavailable",
                      )
                    }
                    options={[
                      { value: "available", label: t.party.available },
                      { value: "tentative", label: t.party.tentative },
                      { value: "unavailable", label: t.party.unavailable },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {activeCampaign && factionReputations.length > 0 && (
        <div className="panel-stone rounded-md px-3.5 py-2.5 space-y-1.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-gold">
            Reputasi Faksi Party
          </p>
          <FactionReputationBadges factions={factionReputations} />
        </div>
      )}

      {activeCampaign && isDm && (
        <DmSkillCheckQueuePanel requests={skillCheckRequests} />
      )}

      {!activeCampaign ? (
        <div className="panel-stone rounded-md p-10 text-center space-y-3">
          <Users className="mx-auto size-8 text-gold" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            {t.party.noCampaignTitle}
          </h2>
          <div className="flex justify-center gap-2 pt-2">
            <Button
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Plus className="size-4" /> {t.dashboard.createCampaign}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setJoinOpen(true)}
              className="border-border bg-surface"
            >
              <KeyRound className="size-4" /> {t.dashboard.joinCampaign}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const availabilityLabel =
              member.availability === "available"
                ? t.party.available
                : member.availability === "tentative"
                  ? t.party.tentative
                  : t.party.unavailable;
            const canDmInspect = Boolean(isDm && member.role !== "dm");
            return (
              <article
                key={member.userId}
                onClick={() => {
                  if (canDmInspect) setInspectMember(member);
                }}
                className={cn(
                  "panel-stone rounded-md p-5 space-y-3 transition-colors",
                  canDmInspect &&
                    "cursor-pointer hover:border-gold/60 hover:bg-surface/40",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {member.character && (
                      <CharacterAvatar
                        config={member.character.appearance_config}
                        portraitUrl={member.character.portrait_path}
                        speciesSlug={member.character.species_slug}
                        classSlug={member.character.class_slug}
                        name={member.character.name}
                        size="sm"
                        className="size-11 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      {member.character ? (
                        isDm ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectMember(member);
                            }}
                            className="text-left font-display text-base font-semibold text-parchment hover:text-gold truncate block"
                          >
                            {member.character.name}
                          </button>
                        ) : (
                          <Link
                            href={`/characters/${member.character.id}`}
                            className="font-display text-base font-semibold text-parchment hover:text-gold truncate block"
                          >
                            {member.character.name}
                          </Link>
                        )
                      ) : (
                        <p className="font-display text-base font-semibold text-parchment truncate">
                          {member.displayName}
                        </p>
                      )}
                      <p className="text-xs text-ink-muted truncate">
                        {t.topbar.player}: {member.displayName}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-gold/30 text-[10px] uppercase text-gold"
                  >
                    {member.role === "dm" ? (
                      <span className="inline-flex items-center gap-1">
                        <Crown className="size-3" /> DM
                      </span>
                    ) : (
                      t.topbar.player
                    )}
                  </Badge>
                </div>

                {member.character ? (
                  <div className="rounded border border-border bg-abyss p-3 space-y-2 text-xs">
                    <p className="text-ink-secondary">
                      Lv {member.character.level} {member.character.species_name ?? ""}{" "}
                      {member.character.class_name ?? ""}
                    </p>
                    <div className="flex items-center justify-between font-mono text-parchment">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="size-3 text-emerald-soft" />{" "}
                        {member.character.hit_points_current}/
                        {member.character.hit_points_max} HP
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Shield className="size-3 text-gold" /> AC{" "}
                        {member.character.armor_class}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="rounded border border-dashed border-border py-3 text-center text-xs text-ink-muted">
                    {member.role === "dm"
                      ? "Dungeon Master Pengelola"
                      : "Belum ada karakter yang ditautkan"}
                  </p>
                )}

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-ink-muted">Kehadiran Sesi</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 font-medium",
                      member.availability === "available"
                        ? "text-emerald-soft"
                        : member.availability === "tentative"
                          ? "text-gold"
                          : "text-crimson-soft",
                    )}
                  >
                    <span className="size-2 rounded-full bg-current" />
                    {availabilityLabel}
                  </span>
                </div>

                {isDm && (
                  <div
                    className="flex items-center gap-1.5 border-t border-border/70 pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {member.character && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setInspectMember(member)}
                        className="flex-1 bg-gold text-abyss font-semibold hover:bg-gold-bright"
                      >
                        <Pencil className="size-3.5" /> Inspect &amp; Edit
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => openSkillCheckForMember(member)}
                      className={cn(
                        "border-gold/40 bg-gold/10 text-gold-bright hover:bg-gold/20",
                        member.character ? "shrink-0" : "w-full",
                      )}
                    >
                      <Dices className="size-3.5" />{" "}
                      {member.character ? "Cek Skill" : "Beri Izin Cek Skill"}
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {activeCampaign && isDm && (
        <>
          <DmSkillCheckDialog
            open={skillCheckOpen}
            onOpenChange={setSkillCheckOpen}
            campaignId={activeCampaign.id}
            rulesetId={activeCampaign.ruleset_id}
            targetMode={skillCheckMode}
            targetMember={skillCheckTarget}
          />
          <DmPlayerInspectDrawer
            key={inspectMember?.userId ?? "none"}
            open={Boolean(inspectMember)}
            onOpenChange={(open) => {
              if (!open) setInspectMember(null);
            }}
            campaignId={activeCampaign.id}
            characterId={inspectMember?.character?.id ?? null}
            playerDisplayName={inspectMember?.displayName ?? ""}
            onMutated={() => router.refresh()}
          />
        </>
      )}
    </div>
  );
}
