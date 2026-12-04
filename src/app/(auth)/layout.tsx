import Link from "next/link";
import { Shield, Sparkles } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col justify-between bg-abyss px-4 py-8 sm:px-6 lg:px-8">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 text-parchment transition-colors hover:text-gold"
        >
          <span className="flex size-8 items-center justify-center rounded border border-gold/40 bg-obsidian text-gold shadow-sm">
            <Shield className="size-4" />
          </span>
          <span className="font-display text-base font-semibold tracking-wider uppercase">
            Codex Arcana
          </span>
        </Link>
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <Sparkles className="size-3.5 text-bronze" />
          SRD 5.1 &amp; 5.2
        </span>
      </header>

      <main className="mx-auto my-8 w-full max-w-md">{children}</main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-ink-muted">
        <div className="manuscript-divider mb-4" />
        <p>
          Built on Dungeons &amp; Dragons 5e System Reference Document rules (CC-BY-4.0).
        </p>
      </footer>
    </div>
  );
}
