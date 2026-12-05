"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Plus, Save, ScrollText } from "lucide-react";
import { toast } from "sonner";
import type { CharacterFeatureRow, CharacterRow } from "@/types/database";
import {
  addCharacterFeatureAction,
  saveCharacterPrivateNotesAction,
} from "../actions";
import { convertFeetTextToSquares } from "@/game/rules/grid-units";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function FeaturesNotesTab({
  character,
  isOwner,
  features,
  initialPrivateNotes,
}: {
  character: CharacterRow;
  isOwner: boolean;
  features: CharacterFeatureRow[];
  initialPrivateNotes: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [notes, setNotes] = useState(initialPrivateNotes ?? "");
  const [featOpen, setFeatOpen] = useState(false);
  const [fName, setFName] = useState("");
  const [fSource, setFSource] = useState("Feat");
  const [fLevel, setFLevel] = useState(character.level);
  const [fDesc, setFDesc] = useState("");

  function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveCharacterPrivateNotesAction(character.id, notes);
      if (res.ok) {
        toast.success("Private notes saved");
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not save notes");
      }
    });
  }

  function handleAddFeature(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await addCharacterFeatureAction(character.id, {
        name: fName,
        source: fSource,
        levelGained: Number(fLevel) || 1,
        description: fDesc,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not add feature");
        return;
      }
      toast.success("Feature added");
      setFName("");
      setFDesc("");
      setFeatOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Features & Traits */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-parchment flex items-center gap-2">
            <ScrollText className="size-4 text-gold" /> Features &amp; Traits (
            {features.length})
          </h3>
          {isOwner && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setFeatOpen(true)}
              className="border-border bg-surface text-parchment"
            >
              <Plus className="size-3.5 text-gold" /> Add Feature / Feat
            </Button>
          )}
        </div>

        {features.length === 0 ? (
          <p className="rounded border border-dashed border-border py-6 text-center text-xs text-ink-muted">
            No features recorded yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {features.map((feat) => (
              <div
                key={feat.id}
                className="rounded-md border border-border bg-abyss/60 p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-parchment">
                    {convertFeetTextToSquares(feat.name)}
                  </span>
                  <Badge
                    variant="outline"
                    className="border-gold/30 text-[10px] text-gold"
                  >
                    {feat.source} · Lv {feat.level_gained}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {convertFeetTextToSquares(feat.description)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Proficiencies, Languages & Backstory */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-border bg-abyss/60 p-4 space-y-2 text-xs">
          <p className="font-display text-sm font-semibold text-gold-bright">
            Languages &amp; Tools
          </p>
          <p className="text-ink-secondary">
            <span className="text-ink-muted">Languages: </span>
            {character.languages.join(", ") || "Common"}
          </p>
          <p className="text-ink-secondary">
            <span className="text-ink-muted">Tools: </span>
            {character.tool_proficiencies.join(", ") || "None"}
          </p>
          {character.alignment && (
            <p className="text-ink-secondary">
              <span className="text-ink-muted">Alignment: </span>
              {character.alignment}
            </p>
          )}
        </div>

        <div className="rounded-md border border-border bg-abyss/60 p-4 space-y-2 text-xs">
          <p className="font-display text-sm font-semibold text-gold-bright">
            Biography &amp; Traits
          </p>
          {character.personality_traits && (
            <p className="text-ink-secondary">{character.personality_traits}</p>
          )}
          {character.backstory ? (
            <p className="whitespace-pre-line text-ink-secondary">
              {character.backstory}
            </p>
          ) : (
            <p className="italic text-ink-muted">No backstory inscribed.</p>
          )}
        </div>
      </section>

      {/* Owner-Only Private Notes */}
      {isOwner && (
        <form
          onSubmit={handleSaveNotes}
          className="rounded-md border border-gold/30 bg-obsidian p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="size-4 text-gold" />
              <h3 className="font-display text-sm font-semibold text-parchment">
                Private Character Notes
              </h3>
            </div>
            <span className="text-[11px] text-ink-muted">
              Protected by RLS — visible only to you
            </span>
          </div>
          <Textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Personal goals, secrets, session reminders, or roleplay cues…"
            className="bg-surface border-border text-sm"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save Private Notes
            </Button>
          </div>
        </form>
      )}

      <Dialog open={featOpen} onOpenChange={setFeatOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Add Feature or Feat
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddFeature} className="space-y-3.5">
            <div className="space-y-1">
              <Label htmlFor="ft-name">Name</Label>
              <Input
                id="ft-name"
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="Alert, War Caster, Action Surge…"
                className="bg-surface border-border"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="ft-src">Source</Label>
                <Input
                  id="ft-src"
                  value={fSource}
                  onChange={(e) => setFSource(e.target.value)}
                  className="bg-surface border-border"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ft-lvl">Level Gained</Label>
                <Input
                  id="ft-lvl"
                  type="number"
                  min={1}
                  max={20}
                  value={fLevel}
                  onChange={(e) => setFLevel(Number(e.target.value) || 1)}
                  className="bg-surface border-border font-mono"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ft-desc">Description</Label>
              <Textarea
                id="ft-desc"
                rows={3}
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                className="bg-surface border-border"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFeatOpen(false)}
                className="border-border bg-surface"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                Save Feature
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
