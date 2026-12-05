"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, ExternalLink, HelpCircle, Loader2, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { updateProfileAction } from "@/app/(app)/actions";
import {
  profileUpdateSchema,
  type ProfileUpdateInput,
} from "@/lib/validation/schemas";
import { RULESETS } from "@/game/rulesets";
import type { ContentSourceRow, ProfileRow } from "@/types/database";
import { useTooltipPreferences } from "@/components/ui/tooltip-preferences-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { FantasySelect } from "@/components/ui/fantasy-select";

export function SettingsForm({
  profile,
  email,
  sources,
}: {
  profile: ProfileRow;
  email: string;
  sources: ContentSourceRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const {
    tooltipsEnabled,
    setTooltipsEnabled,
    glossaryEnabled,
    setGlossaryEnabled,
  } = useTooltipPreferences();

  const form = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      displayName: profile.display_name,
      username: profile.username ?? "",
      bio: profile.bio ?? "",
      preferredRulesetId: profile.preferred_ruleset_id,
    },
  });
  const selectedRuleset = useWatch({
    control: form.control,
    name: "preferredRulesetId",
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const res = await updateProfileAction(values);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan profil.");
        return;
      }
      toast.success("Profil berhasil disimpan");
      router.refresh();
    });
  });

  return (
    <div className="space-y-6">
      <form
        onSubmit={onSubmit}
        className="panel-stone rounded-md p-5 sm:p-6 space-y-4"
        noValidate
      >
        <h2 className="font-display text-lg font-semibold text-parchment">
          Profil Petualang
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prof-display">Nama Tampilan</Label>
            <Input
              id="prof-display"
              className="bg-surface border-border"
              {...form.register("displayName")}
            />
            {form.formState.errors.displayName && (
              <p className="text-xs text-crimson-soft">
                {form.formState.errors.displayName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-username">Username Unik (opsional)</Label>
            <Input
              id="prof-username"
              placeholder="mis. juru_kronik"
              className="bg-surface border-border font-mono"
              {...form.register("username")}
            />
            {form.formState.errors.username && (
              <p className="text-xs text-crimson-soft">
                {form.formState.errors.username.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Alamat Email</Label>
            <Input
              value={email}
              disabled
              className="bg-abyss border-border text-ink-muted"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prof-ruleset">Aturan Default (Ruleset)</Label>
            <FantasySelect
              id="prof-ruleset"
              value={selectedRuleset}
              onValueChange={(v) =>
                form.setValue("preferredRulesetId", v, { shouldDirty: true })
              }
              options={Object.values(RULESETS).map((r) => ({
                value: r.id,
                label: r.name,
              }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prof-bio">Bio Meja RPG</Label>
          <Textarea
            id="prof-bio"
            rows={3}
            placeholder="Peran favorit, gaya bermain, atau catatan singkat…"
            className="bg-surface border-border"
            {...form.register("bio")}
          />
          {form.formState.errors.bio && (
            <p className="text-xs text-crimson-soft">
              {form.formState.errors.bio.message}
            </p>
          )}
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isPending}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            Simpan Perubahan
          </Button>
        </div>
      </form>

      {/* Global Smart Tooltip / Mode Pro Toggle */}
      <section className="panel-stone rounded-md p-5 sm:p-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <HelpCircle className="size-4 text-gold" />
              <h2 className="font-display text-lg font-semibold text-parchment">
                Panduan Hover / Mode Pro
              </h2>
              <Badge
                variant="outline"
                className={
                  tooltipsEnabled
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[10px]"
                    : "border-gold/40 bg-gold/10 text-gold-bright text-[10px]"
                }
              >
                {tooltipsEnabled ? "Panduan Aktif" : "Mode Pro"}
              </Badge>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed max-w-2xl">
              Tampilkan tooltip pintar di Sidebar, Story Reader, Battle Map Combat, Character Sheet, dan World Atlas.
              Di <strong>Desktop</strong> muncul otomatis saat kursor diam <strong>~650ms</strong> (tidak mengganggu saat lewat); di <strong>HP/Mobile</strong> muncul saat tekan-tahan <strong>~450ms</strong>.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 rounded-md border border-border bg-abyss/80 px-3 py-2">
            <Sparkles className="size-3.5 text-gold" />
            <Label
              htmlFor="toggle-global-tooltips"
              className="text-xs font-medium text-parchment cursor-pointer"
            >
              Tampilkan Panduan Hover
            </Label>
            <Switch
              id="toggle-global-tooltips"
              checked={tooltipsEnabled}
              onCheckedChange={(checked) => {
                setTooltipsEnabled(checked);
                toast.success(
                  checked
                    ? "Panduan Hover & Tekan-Tahan diaktifkan di seluruh aplikasi."
                    : "Mode Pro aktif — seluruh tooltip hover global dimatikan.",
                );
              }}
            />
          </div>
        </div>

        {/* Dedicated GlossaryTerm Underline & Tooltip Toggle (DM & Players) */}
        <div className="flex flex-col gap-3 border-t border-border/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="size-4 text-gold" />
              <h3 className="font-display text-sm font-semibold text-parchment">
                Garis Bawah &amp; Kamus Istilah D&amp;D (Glossary)
              </h3>
              <Badge
                variant="outline"
                className={
                  glossaryEnabled
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-[10px]"
                    : "border-border bg-abyss text-ink-muted text-[10px]"
                }
              >
                {glossaryEnabled ? "Aktif" : "Nonaktif"}
              </Badge>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed max-w-2xl">
              Tampilkan garis bawah titik-titik &amp; penjelasan otomatis untuk istilah D&amp;D seperti{" "}
              <span className="text-parchment font-medium">AC, Fase Formasi, Advantage, Death Saves, sq</span>{" "}
              untuk DM maupun Pemain. Jika dimatikan, teks tampil bersih tanpa garis bawah dan tanpa pop-up.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 rounded-md border border-border bg-abyss/80 px-3 py-2">
            <BookOpen className="size-3.5 text-gold" />
            <Label
              htmlFor="toggle-glossary-terms"
              className="text-xs font-medium text-parchment cursor-pointer"
            >
              Garis Bawah Istilah D&amp;D
            </Label>
            <Switch
              id="toggle-glossary-terms"
              checked={glossaryEnabled}
              onCheckedChange={(checked) => {
                setGlossaryEnabled(checked);
                toast.success(
                  checked
                    ? "Garis bawah & kamus istilah D&D diaktifkan."
                    : "Garis bawah & kamus istilah D&D dinonaktifkan.",
                );
              }}
            />
          </div>
        </div>
      </section>

      <section className="panel-stone rounded-md p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-gold" />
          <h2 className="font-display text-lg font-semibold text-parchment">
            Sumber Konten &amp; Lisensi SRD
          </h2>
        </div>
        <p className="text-xs text-ink-secondary">
          Codex Arcana hanya menggunakan data aturan terbuka resmi (CC-BY-4.0) dan memisahkan konten Homebrew secara ketat.
        </p>
        <div className="space-y-2.5">
          {sources.map((src) => (
            <div
              key={src.id}
              className="rounded border border-border bg-abyss/70 p-3 text-xs space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-parchment">{src.name}</span>
                <Badge
                  variant="outline"
                  className="border-gold/40 font-mono text-[10px] text-gold"
                >
                  {src.license}
                </Badge>
              </div>
              <p className="text-ink-secondary">{src.attribution}</p>
              {src.source_url && (
                <a
                  href={src.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-gold hover:underline"
                >
                  Dokumen Referensi <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
