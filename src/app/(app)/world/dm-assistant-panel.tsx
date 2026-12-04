"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  Dices,
  Loader2,
  Plus,
  ScrollText,
  Send,
  ShieldCheck,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { DmToolResult } from "@/game/assistant/tools";
import { createNpcAction, createQuestAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/use-i18n";

interface AssistantEntry {
  id: string;
  prompt: string;
  result: DmToolResult;
}

const QUICK_PROMPTS = [
  "Buat encounter sulit untuk 4 pemain level 3",
  "Lempar 2d20kh1+5",
  "Buat NPC pelabuhan yang mencurigakan lengkap dengan rahasia",
  "Buat quest utama petualangan baru",
  "Bagaimana aturan konsentrasi sihir?",
];

export function DmAssistantPanel({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [entries, setEntries] = useState<AssistantEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, startSaveTransition] = useTransition();

  async function submitPrompt(text: string) {
    const clean = text.trim();
    if (!clean || isLoading) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/dm-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId, prompt: clean }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: DmToolResult;
      };
      if (!res.ok || !json.result) {
        toast.error(json.error ?? "Permintaan Asisten DM gagal");
        return;
      }
      setEntries((prev) => [
        { id: `${Date.now()}-${prev.length}`, prompt: clean, result: json.result! },
        ...prev,
      ]);
      setPrompt("");
    } catch {
      toast.error("Gagal menghubungi server Asisten DM");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="panel-stone rounded-md p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-gold-bright flex items-center gap-2">
            <Bot className="size-4" /> {t.assistant.title}
          </h3>
          <p className="text-xs text-ink-secondary">
            {t.assistant.subtitle}
          </p>
        </div>
        <Badge
          variant="outline"
          className="border-emerald-500/40 bg-emerald-500/10 text-[10px] text-emerald-300"
        >
          <ShieldCheck className="mr-1 size-3" /> {t.assistant.validatedBadge}
        </Badge>
      </div>

      {/* Quick Command Chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            disabled={isLoading}
            onClick={() => void submitPrompt(qp)}
            className="rounded border border-border bg-obsidian px-2.5 py-1 text-[11px] text-ink-secondary hover:border-gold/40 hover:text-gold-bright transition-colors"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt(prompt);
        }}
        className="flex gap-2"
      >
        <Input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={t.assistant.placeholder}
          className="bg-abyss border-border text-sm"
        />
        <Button
          type="submit"
          disabled={isLoading || !prompt.trim()}
          className="shrink-0 bg-gold text-abyss hover:bg-gold-bright"
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Send className="size-4" />
          )}
          {t.assistant.runTool}
        </Button>
      </form>

      {/* Validated Tool Output Feed */}
      {entries.length > 0 && (
        <div className="space-y-3 pt-1">
          {entries.map(({ id, prompt: q, result }) => (
            <div
              key={id}
              className="rounded-md border border-gold/30 bg-abyss/80 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-ink-muted italic">&ldquo;{q}&rdquo;</p>
                <Badge
                  variant="outline"
                  className="border-gold/40 font-mono text-[10px] uppercase text-gold"
                >
                  tool: {result.tool}
                </Badge>
              </div>

              <h4 className="font-display text-sm font-semibold text-parchment flex items-center gap-1.5">
                {result.tool === "roll_dice" && <Dices className="size-4 text-gold" />}
                {result.tool === "encounter_builder" && <Swords className="size-4 text-gold" />}
                {result.tool === "draft_npc" && <Users className="size-4 text-gold" />}
                {result.tool === "draft_quest" && <ScrollText className="size-4 text-gold" />}
                {result.tool === "rules_lookup" && <Sparkles className="size-4 text-gold" />}
                {result.title}
              </h4>

              <p className="text-xs text-ink-secondary">{result.summary}</p>

              {/* Tool-specific structured output */}
              {result.tool === "encounter_builder" && (
                <div className="rounded border border-border bg-obsidian p-2.5 text-xs space-y-1">
                  <p className="font-mono text-gold-bright">
                    Kesulitan: {result.payload.difficulty.toUpperCase()} · Total XP Disesuaikan:{" "}
                    {result.payload.totalXp}
                  </p>
                  <ul className="space-y-0.5 text-ink-secondary">
                    {result.payload.suggestedMonsters.map((m) => (
                      <li key={m.name}>
                        • {m.count}× {m.name} (CR {m.cr}, {m.xp} XP / ekor)
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.tool === "draft_npc" && (
                <div className="space-y-2">
                  <div className="rounded border border-border bg-obsidian p-2.5 text-xs space-y-1">
                    <p className="text-parchment">
                      <strong>{result.payload.name}</strong> — {result.payload.species}{" "}
                      {result.payload.titleRole}
                    </p>
                    <p className="text-ink-secondary">{result.payload.personality}</p>
                    <p className="text-amber-300/90">
                      <strong>Rahasia DM:</strong> {result.payload.dmSecrets}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    disabled={isSaving}
                    onClick={() =>
                      startSaveTransition(async () => {
                        const r = await createNpcAction({
                          campaignId,
                          name: result.payload.name,
                          titleRole: result.payload.titleRole,
                          species: result.payload.species,
                          alignment: result.payload.alignment,
                          disposition: result.payload.disposition,
                          appearance: "",
                          personality: result.payload.personality,
                          motivation: result.payload.motivation,
                          isDmOnly: false,
                          dmSecrets: result.payload.dmSecrets,
                          dmPlotHooks: result.payload.dmPlotHooks,
                          dmStatblockNotes: "",
                        });
                        if (r.error) toast.error(r.error);
                        else {
                          toast.success(`${result.payload.name} disimpan ke daftar NPC Campaign!`);
                          router.refresh();
                        }
                      })
                    }
                    className="bg-gold text-abyss hover:bg-gold-bright"
                  >
                    <Plus className="size-3.5" /> Simpan Draf NPC ke Campaign
                  </Button>
                </div>
              )}

              {result.tool === "draft_quest" && (
                <div className="space-y-2">
                  <div className="rounded border border-border bg-obsidian p-2.5 text-xs space-y-1">
                    <p className="text-gold">Hadiah: {result.payload.rewardSummary}</p>
                    <ul className="list-disc pl-4 text-ink-secondary">
                      {result.payload.objectives.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  </div>
                  <Button
                    size="xs"
                    disabled={isSaving}
                    onClick={() =>
                      startSaveTransition(async () => {
                        const r = await createQuestAction({
                          campaignId,
                          title: result.payload.title,
                          summary: result.payload.summary,
                          status: "available",
                          priority: result.payload.priority,
                          rewardSummary: result.payload.rewardSummary,
                          isDmOnly: false,
                          objectives: result.payload.objectives,
                        });
                        if (r.error) toast.error(r.error);
                        else {
                          toast.success(`Quest "${result.payload.title}" dipasang di Papan Quest!`);
                          router.refresh();
                        }
                      })
                    }
                    className="bg-gold text-abyss hover:bg-gold-bright"
                  >
                    <Plus className="size-3.5" /> Pasang Draf Quest ke Papan
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
