import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-abyss px-4 text-center text-parchment">
      <div className="panel-parchment-edge max-w-md rounded-md p-8 space-y-4">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-gold/40 bg-obsidian text-gold">
          <Compass className="size-5" />
        </span>
        <p className="font-mono text-xs uppercase tracking-widest text-gold">
          404 · Uncharted Territory
        </p>
        <h1 className="font-display text-2xl font-semibold text-parchment">
          Beyond the Edge of the Map
        </h1>
        <p className="text-sm text-ink-secondary">
          The page or chronicle entry you sought does not exist in this realm.
        </p>
        <Button
          asChild
          className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
        >
          <Link href="/dashboard">Return to Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
