"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Crown,
  Dices,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ScrollText,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  DM_FOCUS_NAV_GROUPS,
  MAIN_NAVIGATION,
  NAVIGATION_GROUPS,
  PLAYER_FOCUS_NAV_GROUPS,
} from "@/config/navigation";
import type { AppShellData } from "@/lib/data/app-data";
import {
  markNotificationsSeenAction,
  setActiveCampaignAction,
} from "@/app/(app)/actions";
import { signOutAction } from "@/app/(auth)/actions";
import { getRuleset } from "@/game/rulesets";
import { useUiStore } from "@/stores/ui-store";
import { useI18n } from "@/lib/i18n/use-i18n";
import { DiceRollerPanel } from "@/components/dice/dice-roller-panel";
import { CenterDiceOverlay } from "@/components/dice/center-dice-overlay";
import { CodexConfirmDialog } from "@/components/ui/codex-confirm-dialog";
import { GlobalCampaignDialogs } from "@/components/campaigns/campaign-dialogs";
import { SkillCheckLiveBanner } from "@/components/skill-checks/skill-check-live-banner";
import { LiveHandoutOverlay } from "@/components/handouts/live-handout-overlay";
import { PlayerActionHub } from "@/components/shell/player-action-hub";
import { DmActionHub } from "@/components/shell/dm-action-hub";
import { ItemGiftPopup } from "@/components/shell/item-gift-popup";
import { CombatConditionPopup } from "@/components/shell/combat-condition-popup";
import { SoftRefreshButton } from "@/components/shell/soft-refresh-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { ActiveRoleProvider } from "@/components/shell/active-role-context";
import { SidebarNavItem } from "@/components/shell/sidebar-nav-item";
import { APP_VERSION_LABEL } from "@/lib/version";
import { cn } from "@/lib/utils";

export function AppShell({
  data,
  children,
}: {
  data: AppShellData;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale } = useI18n();

  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const diceOpen = useUiStore((s) => s.diceDrawerOpen);
  const dicePreset = useUiStore((s) => s.dicePresetExpression);
  const setDiceOpen = useUiStore((s) => s.setDiceDrawerOpen);
  const openDiceDrawer = useUiStore((s) => s.openDiceDrawer);
  const searchOpen = useUiStore((s) => s.searchOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setCreateCampaignOpen = useUiStore((s) => s.setCreateCampaignOpen);
  const setJoinCampaignOpen = useUiStore((s) => s.setJoinCampaignOpen);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const viewerRole = data.activeCampaign?.myRole === "dm" ? "dm" : "player";
  const isPlayerFocusMode = Boolean(data.activeCampaign) && viewerRole === "player";
  const isDmFocusMode = Boolean(data.activeCampaign) && viewerRole === "dm";
  const activeNavGroups = isPlayerFocusMode
    ? PLAYER_FOCUS_NAV_GROUPS
    : isDmFocusMode
      ? DM_FOCUS_NAV_GROUPS
      : NAVIGATION_GROUPS;
  const isToolRouteActive = activeNavGroups
    .find((g) => g.id === "tools")
    ?.items.some((it) => pathname === it.href || pathname.startsWith(`${it.href}/`));
  const [toolsExpanded, setToolsExpanded] = useState<boolean>(
    Boolean(isToolRouteActive),
  );
  const [isSwitchingCampaign, startSwitchCampaign] = useTransition();
  const [isMarkingSeen, startMarkSeen] = useTransition();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, setSearchOpen]);

  function handleSelectCampaign(campaignId: string) {
    startSwitchCampaign(async () => {
      if (campaignId !== data.activeCampaign?.id) {
        const res = await setActiveCampaignAction(campaignId);
        if (!res.ok) {
          toast.error(res.error ?? "Gagal berpindah campaign.");
          return;
        }
        toast.success("Campaign aktif diperbarui");
      }
      router.push(`/campaigns/${campaignId}`);
      router.refresh();
    });
  }

  function handleMarkAllNotificationsRead() {
    startMarkSeen(async () => {
      const res = await markNotificationsSeenAction();
      if (res.ok) {
        router.refresh();
      }
    });
  }

  const initials = data.profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const ruleset = getRuleset(
    data.activeCampaign?.ruleset_id ?? data.profile.preferred_ruleset_id,
  );

  // Stay in active campaign when clicking "Campaign" in navigation
  function resolveNavHref(itemKey: string, defaultHref: string): string {
    if (itemKey === "campaigns" && data.activeCampaign?.id) {
      return `/campaigns/${data.activeCampaign.id}`;
    }
    return defaultHref;
  }

  function resolveSidebarLabel(item: (typeof MAIN_NAVIGATION)[number]): string {
    if (item.key === "campaigns" && data.activeCampaign) {
      if (isPlayerFocusMode) {
        return locale === "en" ? "Active Campaign Session" : "Sesi Campaign Aktif";
      }
      return locale === "en" ? "Active Campaign" : "Campaign Aktif";
    }
    if (item.key === "party" && isDmFocusMode) {
      return locale === "en" ? "Party & Players" : "Party & Pemain";
    }
    if (item.key === "characters" && (isPlayerFocusMode || isDmFocusMode)) {
      return locale === "en" ? "My Characters" : "Karakter Saya";
    }
    return (
      t.nav[item.key as keyof typeof t.nav] ??
      (locale === "en" ? item.labelBi.en : item.labelBi.id)
    );
  }

  return (
    <ActiveRoleProvider role={viewerRole}>
    <div className="min-h-dvh bg-abyss text-parchment">
      {/* Desktop Dead-Fixed Collapsible Sidebar (stays pinned permanently on scroll & when Action Panels open) */}
      <aside
        className={cn(
          "hidden md:flex md:flex-col md:fixed md:left-0 md:top-0 md:bottom-0 md:z-40 md:h-screen md:overflow-y-auto border-r border-border bg-obsidian transition-[width] duration-200 print:hidden",
          collapsed ? "md:w-16" : "md:w-64",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-border px-3",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2.5 overflow-hidden text-parchment hover:text-gold"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded border border-gold/40 bg-abyss text-gold">
              <Shield className="size-4" />
            </span>
            {!collapsed && (
              <span className="truncate font-display text-sm font-semibold tracking-wider uppercase">
                Codex Arcana
              </span>
            )}
          </Link>

          {!collapsed && (
            <ActionTooltip side="right" content="Ciutkan bilah menu kiri agar layar lebih lega">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Ciutkan sidebar"
                className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-parchment"
              >
                <PanelLeftClose className="size-4" />
              </button>
            </ActionTooltip>
          )}
        </div>

        <nav
          className="flex-1 space-y-3 overflow-y-auto p-2"
          aria-label="Navigasi Utama"
        >
          {activeNavGroups.map((group) => {
            const isCollapsible = Boolean(group.collapsible);
            const expanded = !isCollapsible || collapsed || toolsExpanded;
            const groupTitle = locale === "en" ? group.title.en : group.title.id;

            return (
              <div key={group.id} className="space-y-0.5">
                {!collapsed &&
                  (isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => setToolsExpanded((prev) => !prev)}
                      className="flex w-full items-center justify-between rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink-muted hover:text-gold-bright transition-colors"
                    >
                      <span>{groupTitle}</span>
                      {expanded ? (
                        <ChevronDown className="size-3 text-gold/80" />
                      ) : (
                        <ChevronRight className="size-3 text-ink-muted" />
                      )}
                    </button>
                  ) : (
                    <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      {groupTitle}
                    </p>
                  ))}

                {collapsed && group.id !== "play" && (
                  <div className="mx-2 my-1 border-t border-border/70" />
                )}

                {expanded && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active =
                        pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                      const navLabel = resolveSidebarLabel(item);
                      const targetHref = resolveNavHref(item.key, item.href);

                      return (
                        <SidebarNavItem
                          key={item.key}
                          item={item}
                          label={navLabel}
                          href={targetHref}
                          active={active}
                          collapsed={collapsed}
                          locale={locale}
                          role={viewerRole}
                          mode="desktop"
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-border p-2 space-y-1.5">
          {data.isDevAdmin && (
            <Link
              href="/admin"
              className={cn(
                "flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors",
                collapsed ? "justify-center px-0" : "justify-start",
                pathname.startsWith("/admin")
                  ? "border-gold bg-gold text-abyss shadow"
                  : "border-gold/45 bg-gold/10 text-gold-bright hover:bg-gold/20",
              )}
              title="Dev Studio — Pengelolaan Konten Global"
            >
              <Wrench className="size-4 shrink-0" />
              {!collapsed && <span className="truncate">Dev Studio</span>}
            </Link>
          )}
          {isPlayerFocusMode && !collapsed && (
            <Link
              href="/campaigns"
              className="flex w-full items-center justify-center gap-1.5 rounded border border-border/80 bg-abyss/80 px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-gold/50 hover:text-gold-bright"
            >
              Semua Campaign
            </Link>
          )}
          {collapsed ? (
            <ActionTooltip side="right" content="Perluas bilah menu kiri">
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Perluas sidebar"
                className="flex w-full items-center justify-center rounded-md py-2 text-ink-muted hover:bg-surface hover:text-parchment"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            </ActionTooltip>
          ) : (
            <ActionTooltip
              side="right"
              title="Sistem Aturan Aktif"
              content="Versi buku aturan D&D 5e yang dipakai campaign ini (bisa diubah di Pengaturan)."
            >
              <div className="flex items-center justify-between rounded bg-abyss/70 px-2.5 py-2 text-xs text-ink-muted">
                <span>{t.topbar.ruleset}</span>
                <span className="font-mono text-gold">{ruleset.shortName}</span>
              </div>
            </ActionTooltip>
          )}
          <div
            className={cn(
              "flex items-center px-2 pt-0.5 font-mono text-[10px] text-ink-muted/80",
              collapsed ? "justify-center" : "justify-between",
            )}
          >
            {!collapsed && <span>Codex Arcana</span>}
            <span>{APP_VERSION_LABEL}</span>
          </div>
        </div>
      </aside>

      {/* Main Column (compensated for Dead-Fixed Desktop Sidebar + Fixed iOS PWA Safe-Area Topbar) */}
      <div
        className={cn(
          "flex min-w-0 min-h-dvh flex-1 flex-col transition-[padding-left] duration-200 print:pl-0",
          collapsed ? "md:pl-16" : "md:pl-64",
        )}
      >
        {/* Global Fixed Top Navigation (iOS Standalone PWA notch/Dynamic Island safe-area protected) */}
        <header
          className={cn(
            "fixed top-0 right-0 left-0 z-40 border-b border-border bg-obsidian/95 backdrop-blur transition-[left] duration-200 print:hidden",
            collapsed ? "md:left-16" : "md:left-64",
          )}
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="flex h-14 items-center justify-between gap-2 px-2.5 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 overflow-hidden">
            {/* Mobile menu trigger */}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0 md:hidden text-ink-secondary"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <Menu className="size-4" />
            </Button>

            {/* Current Campaign Selector */}
            <DropdownMenu modal={false}>
              <ActionTooltip
                side="bottom"
                title="Pilih Campaign Aktif"
                content="Ganti meja petualangan aktif, buat campaign baru, atau gabung pakai kode undangan."
              >
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isSwitchingCampaign}
                    className="min-w-0 max-w-[165px] sm:max-w-52 lg:max-w-64 justify-between gap-1.5 sm:gap-2 overflow-hidden border-border bg-surface px-2.5 text-parchment hover:bg-surface-elevated"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 overflow-hidden">
                      <Crown className="size-3.5 shrink-0 text-gold" />
                      <span className="truncate text-xs sm:text-sm">
                        {data.activeCampaign
                          ? data.activeCampaign.name
                          : t.topbar.noActiveCampaign}
                      </span>
                    </span>
                    <ChevronsUpDown className="size-3.5 shrink-0 text-ink-muted" />
                  </Button>
                </DropdownMenuTrigger>
              </ActionTooltip>
              <DropdownMenuContent
                align="start"
                className="w-72 border-border bg-popover text-parchment"
              >
                <DropdownMenuLabel className="text-xs text-ink-muted uppercase tracking-wider">
                  {t.topbar.yourCampaigns}
                </DropdownMenuLabel>
                {data.campaigns.length === 0 ? (
                  <div className="px-2 py-3 text-xs text-ink-muted">
                    {t.topbar.noCampaignsYet}
                  </div>
                ) : (
                  data.campaigns.map((camp) => {
                    const isCurrent = camp.id === data.activeCampaign?.id;
                    return (
                      <DropdownMenuItem
                        key={camp.id}
                        onClick={() => handleSelectCampaign(camp.id)}
                        className="flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-parchment">
                            {camp.name}
                          </p>
                          <p className="text-[11px] text-ink-muted uppercase">
                            {camp.myRole === "dm"
                              ? t.topbar.dungeonMaster
                              : t.topbar.player}{" "}
                            · {getRuleset(camp.ruleset_id).shortName}
                          </p>
                        </div>
                        {isCurrent && <Check className="size-4 text-gold shrink-0" />}
                      </DropdownMenuItem>
                    );
                  })
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="gap-2 cursor-pointer">
                  <Link href="/campaigns">
                    <ScrollText className="size-4 text-ink-secondary" /> Semua Campaign
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setCreateCampaignOpen(true)}
                  className="gap-2 text-gold focus:text-gold-bright cursor-pointer"
                >
                  <Plus className="size-4" /> {t.topbar.createNewCampaign}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setJoinCampaignOpen(true)}
                  className="gap-2 cursor-pointer"
                >
                  <KeyRound className="size-4" /> {t.topbar.joinWithCode}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Right Controls: Search, Quick Dice, Notifications, User Profile */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Global Search Trigger */}
            <ActionTooltip
              side="bottom"
              title="Pencarian Cepat (Ctrl+K)"
              content="Cari campaign, karakter, atau langsung lompat ke halaman mana pun."
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSearchOpen(true)}
                aria-label="Cari cepat"
                className="px-2 sm:px-3 border-border bg-surface text-ink-secondary hover:bg-surface-elevated hover:text-parchment"
              >
                <Search className="size-3.5" />
                <span className="hidden sm:inline text-xs">{t.topbar.searchShort}</span>
                <kbd className="hidden lg:inline-flex ml-2 rounded border border-border bg-abyss px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                  Ctrl K
                </kbd>
              </Button>
            </ActionTooltip>

            {/* Quick Dice Roll Button */}
            <ActionTooltip
              side="bottom"
              title="Baki Dadu Cepat"
              content="Lempar dadu D&D (d4–d20) kapan saja tanpa meninggalkan halaman ini."
            >
              <Button
                type="button"
                size="sm"
                onClick={() => openDiceDrawer()}
                aria-label="Buka lempar dadu cepat"
                className="px-2 sm:px-3 bg-gold/15 border border-gold/40 text-gold-bright hover:bg-gold/25"
              >
                <Dices className="size-4" />
                <span className="hidden sm:inline">{t.topbar.roll}</span>
              </Button>
            </ActionTooltip>

            {/* Notifications Popover */}
            <Popover>
              <ActionTooltip
                side="bottom"
                title="Notifikasi Meja"
                content="Lihat pemberitahuan aktivitas terbaru di campaign-mu."
              >
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Notifikasi"
                    className="relative text-ink-secondary hover:bg-surface hover:text-parchment"
                  >
                    <Bell className="size-4" />
                    {data.unreadNotificationCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-abyss">
                        {Math.min(data.unreadNotificationCount, 9)}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
              </ActionTooltip>
              <PopoverContent
                align="end"
                className="w-80 border-border bg-popover p-0 text-parchment"
              >
                <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                  <span className="font-display text-xs font-semibold uppercase tracking-wider">
                    {t.topbar.notificationsTitle}
                  </span>
                  {data.notifications.length > 0 && (
                    <button
                      type="button"
                      disabled={isMarkingSeen}
                      onClick={handleMarkAllNotificationsRead}
                      className="text-xs text-gold hover:text-gold-bright hover:underline"
                    >
                      {t.topbar.markRead}
                    </button>
                  )}
                </div>
                {data.notifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-ink-muted">
                    {t.topbar.noDispatches}
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                    {data.notifications.slice(0, 10).map((item) => (
                      <li key={item.id} className="px-3.5 py-2.5 text-xs">
                        <p className="text-parchment">
                          <span className="font-medium text-gold-bright">
                            {item.actorName}
                          </span>{" "}
                          {item.summary}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </PopoverContent>
            </Popover>

            {/* User Profile Dropdown (modal={false} prevents scrollbar hide / layout shift on click) */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 px-2 text-parchment hover:bg-surface"
                >
                  <span className="flex size-7 items-center justify-center rounded-full border border-gold/40 bg-surface font-display text-xs font-semibold text-gold">
                    {initials || <UserIcon className="size-3.5" />}
                  </span>
                  <span className="hidden lg:inline max-w-28 truncate text-xs font-medium">
                    {data.profile.display_name}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 border-border bg-popover text-parchment"
              >
                <DropdownMenuLabel className="space-y-0.5">
                  <p className="truncate text-sm font-medium text-parchment">
                    {data.profile.display_name}
                  </p>
                  <p className="truncate text-xs font-normal text-ink-muted">
                    {data.email}
                  </p>
                  <Badge
                    variant="outline"
                    className="mt-1 border-bronze/50 text-[10px] text-gold"
                  >
                    {ruleset.shortName}
                  </Badge>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer">
                  <Link href="/settings" className="gap-2">
                    <Settings className="size-4" /> {t.topbar.profileSettings}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    void signOutAction();
                  }}
                  className="gap-2 text-crimson-soft focus:text-crimson-soft cursor-pointer"
                >
                  <LogOut className="size-4" /> {t.topbar.signOut}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          </div>
        </header>

        {/* Fixed Topbar Spacer (matches h-14 + iOS safe-area-inset-top) */}
        <div
          aria-hidden="true"
          className="shrink-0 print:hidden"
          style={{ height: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
        />

        {/* Global Real-Time Live Handout Projector (DM -> Players) */}
        <LiveHandoutOverlay
          campaignId={data.activeCampaign?.id ?? null}
          isDm={data.activeCampaign?.myRole === "dm"}
          activeHandout={data.activeHandout}
        />

        {/* Global Real-Time DM-Approved Skill Check Banner (Mobile-Friendly) */}
        <div className="print:hidden">
          <SkillCheckLiveBanner
            campaignId={data.activeCampaign?.id ?? null}
            currentUserId={data.userId}
            isDm={data.activeCampaign?.myRole === "dm"}
            requests={data.skillCheckRequests}
          />
        </div>

        {/* Page Workspace (pb-28 + safe-area-inset-bottom so floating Aksi & Soft Refresh never block bottom buttons) */}
        <main
          className="flex-1 min-w-0 p-3 pb-28 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24 print:p-0"
          style={{
            paddingBottom: "calc(7rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {children}
        </main>
      </div>

      {/* Mobile Navigation Sheet */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent
          side="left"
          className="w-[84vw] max-w-xs border-border bg-obsidian p-0 text-parchment flex flex-col"
        >
          <SheetHeader className="shrink-0 border-b border-border px-4 py-3.5 text-left">
            <SheetTitle className="font-display text-base text-gold">
              Codex Arcana
            </SheetTitle>
            <SheetDescription className="text-xs text-ink-muted">
              Pendamping D&amp;D 5e · {ruleset.shortName}
            </SheetDescription>
          </SheetHeader>
          <nav
            style={{ WebkitOverflowScrolling: "touch" }}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain touch-pan-y p-3"
          >
            {activeNavGroups.map((group) => {
              const isCollapsible = Boolean(group.collapsible);
              const expanded = !isCollapsible || toolsExpanded;
              const groupTitle =
                locale === "en" ? group.title.en : group.title.id;

              return (
                <div key={group.id} className="space-y-1">
                  {isCollapsible ? (
                    <button
                      type="button"
                      onClick={() => setToolsExpanded((prev) => !prev)}
                      className="flex w-full items-center justify-between rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink-muted hover:text-gold-bright"
                    >
                      <span>{groupTitle}</span>
                      {expanded ? (
                        <ChevronDown className="size-3.5 text-gold" />
                      ) : (
                        <ChevronRight className="size-3.5" />
                      )}
                    </button>
                  ) : (
                    <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                      {groupTitle}
                    </p>
                  )}

                  {expanded && (
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const active =
                          pathname === item.href ||
                          pathname.startsWith(`${item.href}/`);
                        const navLabel = resolveSidebarLabel(item);
                        const targetHref = resolveNavHref(item.key, item.href);

                        return (
                          <SidebarNavItem
                            key={item.key}
                            item={item}
                            label={navLabel}
                            href={targetHref}
                            active={active}
                            locale={locale}
                            role={viewerRole}
                            mode="mobile"
                            onNavigate={() => setMobileNavOpen(false)}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          {isPlayerFocusMode && (
            <div className="border-t border-border px-3 py-2">
              <Link
                href="/campaigns"
                onClick={() => setMobileNavOpen(false)}
                className="flex w-full items-center justify-center rounded border border-border/80 bg-abyss/80 px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-gold/50 hover:text-gold-bright"
              >
                Semua Campaign
              </Link>
            </div>
          )}
          {data.isDevAdmin && (
            <div className="border-t border-border px-3 py-2">
              <Link
                href="/admin"
                onClick={() => setMobileNavOpen(false)}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-gold/50 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-gold-bright hover:bg-gold/25"
              >
                <Wrench className="size-3.5 shrink-0" /> Dev Studio
              </Link>
            </div>
          )}
          <div className="border-t border-border px-4 py-2.5 flex items-center justify-between gap-2 text-[10.5px] text-ink-muted">
            <span className="truncate">
              {locale === "en"
                ? "Tap to open · Hold (~0.4s) for help"
                : "Ketuk buka · Tahan (~0,4 dtk) info"}
            </span>
            <span className="shrink-0 font-mono text-gold/80">
              {APP_VERSION_LABEL}
            </span>
          </div>
        </SheetContent>
      </Sheet>

      {/* Global Quick Dice Roller Sheet */}
      <Sheet open={diceOpen} onOpenChange={setDiceOpen}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md border-border bg-obsidian text-parchment overflow-y-auto"
        >
          <SheetHeader className="mb-4 text-left">
            <SheetTitle className="font-display text-lg text-parchment flex items-center gap-2">
              <Dices className="size-5 text-gold" /> Baki Dadu Cepat
            </SheetTitle>
            <SheetDescription className="text-xs text-ink-secondary">
              Lemparan dadu acak kriptografis (CSPRNG) tercatat otomatis di kronikmu.
            </SheetDescription>
          </SheetHeader>
          <DiceRollerPanel
            key={dicePreset ?? "default-tray"}
            initialRolls={data.recentRolls}
            activeCampaignId={data.activeCampaign?.id ?? null}
            presetExpression={dicePreset}
          />
        </SheetContent>
      </Sheet>

      {/* Global Command Search Palette */}
      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder="Cari campaign, karakter, atau lompat ke menu…" />
        <CommandList>
          <CommandEmpty>Tidak ada hasil yang cocok.</CommandEmpty>

          {data.campaigns.length > 0 && (
            <CommandGroup heading="Daftar Campaign">
              {data.campaigns.map((camp) => (
                <CommandItem
                  key={camp.id}
                  value={`campaign ${camp.name} ${camp.setting ?? ""}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    handleSelectCampaign(camp.id);
                    router.push(`/campaigns/${camp.id}`);
                  }}
                >
                  <Crown className="mr-2 size-4 text-gold" />
                  <span>{camp.name}</span>
                  <span className="ml-auto text-xs text-ink-muted uppercase">
                    {camp.myRole === "dm" ? "DM" : "Pemain"}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {data.characters.length > 0 && (
            <CommandGroup heading="Karakter Kamu">
              {data.characters.map((char) => (
                <CommandItem
                  key={char.id}
                  value={`character ${char.name} ${char.class_name ?? ""} ${char.species_name ?? ""}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    router.push(`/characters/${char.id}`);
                  }}
                >
                  <ScrollText className="mr-2 size-4 text-gold" />
                  <span>{char.name}</span>
                  <span className="ml-auto text-xs text-ink-muted">
                    Lv {char.level} {char.species_name ?? ""} {char.class_name ?? ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          <CommandSeparator />

          <CommandGroup heading="Aksi Cepat">
            <CommandItem
              value="roll dice lempar dadu d20"
              onSelect={() => {
                setSearchOpen(false);
                openDiceDrawer("1d20");
              }}
            >
              <Dices className="mr-2 size-4 text-gold" />
              <span>Buka Lempar Dadu</span>
            </CommandItem>
            <CommandItem
              value="create buat campaign baru dm"
              onSelect={() => {
                setSearchOpen(false);
                setCreateCampaignOpen(true);
              }}
            >
              <Plus className="mr-2 size-4 text-gold" />
              <span>Buat Campaign Baru</span>
            </CommandItem>
            <CommandItem
              value="join gabung campaign kode undangan"
              onSelect={() => {
                setSearchOpen(false);
                setJoinCampaignOpen(true);
              }}
            >
              <KeyRound className="mr-2 size-4 text-gold" />
              <span>Gabung Campaign Pakai Kode</span>
            </CommandItem>
          </CommandGroup>

          <CommandSeparator />

          <CommandGroup heading="Navigasi">
            {MAIN_NAVIGATION.filter(
              (item) => !(isPlayerFocusMode && item.key === "monsters"),
            ).map((item) => {
              const Icon = item.icon;
              const navLabel =
                t.nav[item.key as keyof typeof t.nav] ?? item.label;
              return (
                <CommandItem
                  key={item.key}
                  value={`go ${navLabel} ${item.label} ${item.summary}`}
                  onSelect={() => {
                    setSearchOpen(false);
                    router.push(resolveNavHref(item.key, item.href));
                  }}
                >
                  <Icon className="mr-2 size-4 text-ink-secondary" />
                  <span>{navLabel}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </CommandDialog>

      <GlobalCampaignDialogs defaultRulesetId={data.profile.preferred_ruleset_id} />
      {data.activeCampaign && viewerRole === "player" ? (
        <PlayerActionHub
          campaignId={data.activeCampaign.id}
          currentUserId={data.userId}
          initialShopOpen={Boolean(data.activeCampaign.shop_open)}
          initialSkillChecks={data.skillCheckRequests}
          initialHandout={data.activeHandout}
          initialCharacter={data.activePlayerCharacter}
          initialExtras={data.campaignLiveExtras}
        />
      ) : data.activeCampaign && viewerRole === "dm" ? (
        <DmActionHub
          campaignId={data.activeCampaign.id}
          rulesetId={data.activeCampaign.ruleset_id}
          initialShopOpen={Boolean(data.activeCampaign.shop_open)}
          initialSkillChecks={data.skillCheckRequests}
          initialHandout={data.activeHandout}
          initialExtras={data.campaignLiveExtras}
          initialActivities={data.notifications}
        />
      ) : (
        <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 print:hidden">
          <SoftRefreshButton campaignId={data.activeCampaign?.id ?? null} />
        </div>
      )}
      <CenterDiceOverlay />
      <CodexConfirmDialog />
      {data.activeCampaign && (
        <>
          <ItemGiftPopup
            campaignId={data.activeCampaign.id}
            currentUserId={data.userId}
          />
          <CombatConditionPopup
            campaignId={data.activeCampaign.id}
            currentUserId={data.userId}
          />
        </>
      )}
    </div>
    </ActiveRoleProvider>
  );
}
