"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto my-16 max-w-lg rounded-md border border-crimson-rpg/50 bg-obsidian p-6 text-center sm:p-8">
      <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full border border-crimson-rpg/50 bg-crimson-rpg/15 text-crimson-soft">
        <AlertTriangle className="size-5" />
      </div>
      <h2 className="font-display text-xl font-semibold text-parchment">
        A Ward Disrupted the Page
      </h2>
      <p className="mt-2 text-sm text-ink-secondary">
        {error.message || "An unexpected error occurred while reading chronicle data."}
      </p>
      {error.digest && (
        <p className="mt-1 font-mono text-xs text-ink-muted">Ref: {error.digest}</p>
      )}
      <Button
        onClick={reset}
        className="mt-5 bg-gold text-abyss font-semibold hover:bg-gold-bright"
      >
        <RotateCcw className="size-4" />
        Retry
      </Button>
    </div>
  );
}
