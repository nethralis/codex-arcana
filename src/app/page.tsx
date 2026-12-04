import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Castle,
  Dices,
  ScrollText,
  Shield,
  Swords,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const pillars = [
    {
      icon: ScrollText,
      title: "Character Sheets & Rules Engine",
      description:
        "Deterministic D&D 5e (2014 & 2024 SRD) modifiers, proficiency scaling, skills, inventory, and spell slots.",
    },
    {
      icon: Castle,
      title: "Campaign & Party Sanctuary",
      description:
        "Row-level-secured campaigns with Dungeon Master and Player permissions, invite codes, and session logs.",
    },
    {
      icon: Dices,
      title: "Authoritative Dice & Combat",
      description:
        "Cryptographically unbiased polyhedral roller with advantage, keep/drop notation, and persistent history.",
    },
    {
      icon: BookOpen,
      title: "SRD Compendium & Homebrew",
      description:
        "Licensed CC-BY-4.0 System Reference Document foundations cleanly separated from custom homebrew.",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-abyss text-parchment">
      <header className="border-b border-border/80 bg-obsidian/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded border border-gold/40 bg-abyss text-gold">
              <Shield className="size-4" />
            </span>
            <span className="font-display text-base font-semibold tracking-wider uppercase">
              Codex Arcana
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button asChild variant="ghost" size="sm" className="text-ink-secondary hover:text-parchment">
              <Link href="/login">Sign In</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Link href="/register">Create Account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-3xl space-y-5">
          <p className="inline-flex items-center gap-2 rounded border border-gold/30 bg-obsidian px-3 py-1 text-xs font-medium tracking-widest text-gold uppercase">
            <Swords className="size-3.5" /> Dungeons &amp; Dragons 5e Companion
          </p>
          <h1 className="font-display text-3xl font-semibold leading-tight text-parchment sm:text-5xl">
            Command Every Session Without Leaving the Table
          </h1>
          <p className="text-base leading-relaxed text-ink-secondary sm:text-lg">
            A tabletop companion engineered for live play — uniting campaigns, character sheets,
            authoritative dice rolls, party vitals, and session chronicles in one dark-stone workspace.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Link href="/register">
                Begin Your Chronicle
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="border-border bg-obsidian text-parchment hover:bg-surface"
            >
              <Link href="/login">Sign In to Existing Table</Link>
            </Button>
          </div>
        </div>

        <div className="manuscript-divider my-12" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="panel-stone rounded-md p-5 space-y-2.5"
              >
                <span className="inline-flex size-9 items-center justify-center rounded border border-gold/30 bg-abyss text-gold">
                  <Icon className="size-4" />
                </span>
                <h2 className="font-display text-base font-semibold text-parchment">
                  {pillar.title}
                </h2>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-border bg-obsidian/60 py-6 text-xs text-ink-muted">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>Codex Arcana · Tabletop RPG Platform</p>
          <p>
            Includes material from SRD 5.1 &amp; SRD 5.2 by Wizards of the Coast LLC (CC-BY-4.0).
          </p>
        </div>
      </footer>
    </div>
  );
}
