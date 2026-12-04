"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

function isTimeoutOrNetworkError(error: Error): boolean {
  const msg = `${error.name} ${error.message}`.toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("abort") ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("econnreset")
  );
}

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

  const isTimeout = isTimeoutOrNetworkError(error);

  return (
    <div className="mx-auto my-16 max-w-lg rounded-md border border-crimson-rpg/50 bg-obsidian p-6 text-center sm:p-8 shadow-xl">
      <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full border border-crimson-rpg/50 bg-crimson-rpg/15 text-crimson-soft">
        {isTimeout ? (
          <WifiOff className="size-5" />
        ) : (
          <AlertTriangle className="size-5" />
        )}
      </div>
      <h2 className="font-display text-xl font-semibold text-parchment">
        {isTimeout
          ? "Koneksi ke Server Sempat Terputus"
          : "Terjadi Gangguan Saat Memuat Halaman"}
      </h2>
      <p className="mt-2 text-sm text-ink-secondary">
        {isTimeout
          ? "Permintaan database melewati batas waktu aman (10 detik). Kemungkinan koneksi sempat kedip atau server sedang sibuk — silakan tekan Coba Lagi."
          : error.message ||
            "Terjadi kesalahan tak terduga saat memuat data petualangan."}
      </p>
      {error.digest && (
        <p className="mt-1.5 font-mono text-[11px] text-ink-muted">
          Ref: {error.digest}
        </p>
      )}
      <Button
        onClick={reset}
        className="mt-5 bg-gold text-abyss font-semibold hover:bg-gold-bright"
      >
        <RotateCcw className="size-4" />
        Coba Lagi
      </Button>
    </div>
  );
}
