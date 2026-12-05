"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Grid3X3,
  Heart,
  Loader2,
  Map as MapIcon,
  Printer,
  ScrollText,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import type { AbilityScores } from "@/game/character/calculations";
import { CharacterAvatar } from "@/components/characters/character-avatar";
import { downloadCharacterCardPng } from "@/components/characters/character-card-exporter";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { PageHelpTooltip } from "@/components/ui/page-help-tooltip";

export interface PrintableMapAsset {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  filename: string;
  sourceLabel: string;
  locations: string[];
}

export interface PrintableCharacterSummary {
  id: string;
  name: string;
  level: number;
  speciesName: string | null;
  speciesSlug: string | null;
  className: string | null;
  classSlug: string | null;
  subclassName: string | null;
  backgroundName: string | null;
  alignment: string | null;
  genderPresentation: string | null;
  portraitPath: string | null;
  appearanceConfig: unknown;
  armorClass: number;
  hpCurrent: number;
  hpMax: number;
  speed: number;
  languages: string[];
  abilities: AbilityScores | null;
  proficientSkills: string[];
  equipmentNames: string[];
  spellNames: string[];
}

export function PrintablesClient({
  maps,
  characters,
}: {
  maps: PrintableMapAsset[];
  characters: PrintableCharacterSummary[];
}) {
  const { t } = useI18n();
  const [printingMap, setPrintingMap] = useState<PrintableMapAsset | null>(null);
  const [showPrintGrid, setShowPrintGrid] = useState(false);
  const [downloadingMapId, setDownloadingMapId] = useState<string | null>(null);
  const [exportingCharId, setExportingCharId] = useState<string | null>(null);

  async function handleDownloadMap(map: PrintableMapAsset) {
    setDownloadingMapId(map.id);
    try {
      const response = await fetch(map.imageUrl);
      if (!response.ok) throw new Error("Gagal mengambil file peta.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = map.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Peta "${map.title}" berhasil diunduh!`);
    } catch {
      // Fallback: open directly for manual save
      window.open(map.imageUrl, "_blank", "noopener,noreferrer");
      toast.info("Peta dibuka di tab baru untuk disimpan.");
    } finally {
      setDownloadingMapId(null);
    }
  }

  async function handleDownloadCharPng(char: PrintableCharacterSummary) {
    setExportingCharId(char.id);
    try {
      await downloadCharacterCardPng({
        ...char,
        alignment: char.alignment
          ? (t.builder.alignments[char.alignment] ?? char.alignment)
          : null,
      });
      toast.success(`Kartu karakter "${char.name}" berhasil diunduh!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengekspor kartu PNG.",
      );
    } finally {
      setExportingCharId(null);
    }
  }

  // Dedicated Clean Map Print Preview (A4 Landscape-friendly)
  if (printingMap) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="panel-stone flex flex-wrap items-center justify-between gap-3 rounded-md p-3.5 print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setPrintingMap(null)}
              className="border-border/90 bg-surface/85 text-gold hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
            >
              <ArrowLeft className="size-3.5" /> Kembali ke Daftar Peta
            </Button>
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={showPrintGrid}
                onChange={(e) => setShowPrintGrid(e.target.checked)}
                className="accent-gold"
              />
              <Grid3X3 className="size-3.5 text-gold" /> Tambahkan Garis Grid Cetak
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleDownloadMap(printingMap)}
              className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
            >
              <Download className="size-4" /> Unduh Gambar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => window.print()}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              <Printer className="size-4" /> Cetak / Simpan PDF
            </Button>
          </div>
        </div>

        <article className="rounded-md border-2 border-[#8a6d3b] bg-white p-5 text-[#14171b] shadow-xl print:rounded-none print:border print:p-3 print:shadow-none space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#c6a76b] pb-2">
            <div>
              <p className="text-[10px] font-bold tracking-widest text-[#7a5d29] uppercase">
                Codex Arcana · Peta Meja Tabletop Siap Cetak
              </p>
              <h1 className="font-display text-2xl font-bold text-[#111418]">
                {printingMap.title}
              </h1>
            </div>
            <p className="text-xs font-medium text-[#4b5563]">
              {printingMap.subtitle}
            </p>
          </div>

          <div className="relative overflow-hidden rounded border-2 border-[#8a6d3b] bg-[#12151a]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={printingMap.imageUrl}
              alt={printingMap.title}
              className="w-full h-auto block object-contain"
            />
            {showPrintGrid && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)",
                  backgroundSize: "5% 8%",
                }}
              />
            )}
          </div>

          {printingMap.locations.length > 0 && (
            <div className="rounded border border-[#d6c39c] bg-[#faf6ec] px-3 py-2 text-xs">
              <span className="font-bold text-[#7a5d29]">
                Lokasi Penting di Peta:{" "}
              </span>
              <span className="text-[#374151]">
                {printingMap.locations.join(" · ")}
              </span>
            </div>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-gold uppercase">
          Aset Fisik &amp; Meja Tabletop
        </p>
        <div className="flex items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-parchment sm:text-3xl">
            Unduh &amp; Cetak Peta / Karakter
          </h1>
          <PageHelpTooltip pageKey="printables" />
        </div>
        <p className="text-sm text-ink-secondary">
          Unduh aset peta resolusi tinggi untuk dicetak di kertas A4/A3, serta
          ekspor lembar karakter dari akunmu dalam format PDF cetak atau kartu
          PNG.
        </p>
      </div>

      <Tabs defaultValue="maps" className="space-y-5">
        <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto no-scrollbar bg-obsidian border border-border p-1">
          <TabsTrigger value="maps" className="shrink-0 gap-1.5 text-xs">
            <MapIcon className="size-3.5" /> Aset Peta Dunia ({maps.length})
          </TabsTrigger>
          <TabsTrigger value="characters" className="shrink-0 gap-1.5 text-xs">
            <ScrollText className="size-3.5" /> Karakter Kamu ({characters.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PRINTABLE WORLD MAP ASSETS */}
        <TabsContent value="maps" className="space-y-4">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {maps.map((map) => (
              <article
                key={map.id}
                className="panel-stone overflow-hidden rounded-md flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-abyss">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={map.imageUrl}
                      alt={map.title}
                      className="size-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                    <Badge className="absolute top-2.5 left-2.5 bg-abyss/85 border border-gold/40 text-[10px] text-gold-bright backdrop-blur-xs">
                      {map.sourceLabel}
                    </Badge>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <h2 className="font-display text-lg font-semibold text-parchment">
                      {map.title}
                    </h2>
                    <p className="text-xs font-medium text-gold">
                      {map.subtitle}
                    </p>
                    <p className="text-xs text-ink-secondary line-clamp-2">
                      {map.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-border p-3.5">
                  <Button
                    type="button"
                    size="xs"
                    disabled={downloadingMapId === map.id}
                    onClick={() => void handleDownloadMap(map)}
                    className="flex-1 bg-gold text-abyss font-semibold hover:bg-gold-bright"
                  >
                    {downloadingMapId === map.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    Unduh Peta
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setShowPrintGrid(false);
                      setPrintingMap(map);
                    }}
                    className="flex-1 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                  >
                    <Printer className="size-3.5" /> Cetak / PDF
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* TAB 2: PRINTABLE CHARACTER SHEETS FROM USER ACCOUNT */}
        <TabsContent value="characters" className="space-y-4">
          {characters.length === 0 ? (
            <div className="panel-stone rounded-md p-10 text-center space-y-3">
              <ScrollText className="mx-auto size-8 text-gold" />
              <h2 className="font-display text-lg font-semibold text-parchment">
                Belum Ada Karakter di Akunmu
              </h2>
              <p className="text-sm text-ink-secondary">
                Buat karakter terlebih dahulu agar bisa diunduh dan dicetak untuk
                sesi tabletop.
              </p>
              <Button
                asChild
                size="sm"
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                <Link href="/characters/new">Buat Karakter Baru</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {characters.map((char) => (
                <article
                  key={char.id}
                  className="panel-stone rounded-md p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <CharacterAvatar
                      config={char.appearanceConfig}
                      portraitUrl={char.portraitPath}
                      speciesSlug={char.speciesSlug}
                      classSlug={char.classSlug}
                      name={char.name}
                      size="md"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={`/characters/${char.id}`}
                        className="block truncate font-display text-base font-semibold text-parchment hover:text-gold-bright"
                      >
                        {char.name}
                      </Link>
                      <p className="truncate text-xs text-ink-secondary">
                        Lv {char.level} {char.speciesName ?? "Petualang"}{" "}
                        {char.className ?? ""}
                      </p>
                      <div className="flex items-center gap-3 font-mono text-xs">
                        <span className="inline-flex items-center gap-1 text-gold">
                          <Shield className="size-3" /> AC {char.armorClass}
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-soft">
                          <Heart className="size-3" /> {char.hpCurrent}/
                          {char.hpMax} HP
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-border pt-3">
                    <Button
                      asChild
                      size="xs"
                      className="flex-1 bg-gold text-abyss font-semibold hover:bg-gold-bright"
                    >
                      <Link href={`/characters/${char.id}/print`}>
                        <Printer className="size-3.5" /> Cetak / PDF
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={exportingCharId === char.id}
                      onClick={() => void handleDownloadCharPng(char)}
                      className="flex-1 border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
                    >
                      {exportingCharId === char.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Download className="size-3.5" />
                      )}
                      Unduh PNG
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
