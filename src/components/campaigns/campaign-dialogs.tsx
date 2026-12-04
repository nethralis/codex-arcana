"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Castle, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createCampaignAction,
  joinCampaignAction,
} from "@/app/(app)/actions";
import {
  createCampaignSchema,
  joinCampaignSchema,
  type CreateCampaignInput,
} from "@/lib/validation/schemas";
import { DEFAULT_RULESET, RULESETS } from "@/game/rulesets";
import { useUiStore } from "@/stores/ui-store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FantasySelect } from "@/components/ui/fantasy-select";

export function GlobalCampaignDialogs({
  defaultRulesetId = DEFAULT_RULESET,
}: {
  defaultRulesetId?: string;
}) {
  const router = useRouter();
  const createOpen = useUiStore((s) => s.createCampaignOpen);
  const setCreateOpen = useUiStore((s) => s.setCreateCampaignOpen);
  const joinOpen = useUiStore((s) => s.joinCampaignOpen);
  const setJoinOpen = useUiStore((s) => s.setJoinCampaignOpen);

  const [isCreating, startCreate] = useTransition();
  const [isJoining, startJoin] = useTransition();
  const [inviteCode, setInviteCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const createForm = useForm<CreateCampaignInput>({
    resolver: zodResolver(createCampaignSchema),
    defaultValues: {
      name: "",
      setting: "",
      description: "",
      rulesetId: defaultRulesetId,
      difficulty: "standard",
    },
  });
  const selectedDifficulty = useWatch({
    control: createForm.control,
    name: "difficulty",
  });
  const selectedRuleset = useWatch({
    control: createForm.control,
    name: "rulesetId",
  });

  const onSubmitCreate = createForm.handleSubmit((values) => {
    startCreate(async () => {
      const res = await createCampaignAction(values);
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Could not create campaign.");
        return;
      }
      toast.success(`Campaign created! Invite code: ${res.data.inviteCode}`);
      createForm.reset();
      setCreateOpen(false);
      router.refresh();
    });
  });

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setJoinError(null);
    const parsed = joinCampaignSchema.safeParse({ inviteCode });
    if (!parsed.success) {
      setJoinError(parsed.error.issues[0]?.message ?? "Invalid code.");
      return;
    }

    startJoin(async () => {
      const res = await joinCampaignAction(parsed.data);
      if (!res.ok) {
        setJoinError(res.error ?? "Unable to join campaign.");
        return;
      }
      toast.success("Joined campaign party!");
      setInviteCode("");
      setJoinOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      {/* Create Campaign Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Buat Campaign Baru
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Kamu otomatis menjadi Dungeon Master dan mendapatkan kode undangan party 8 karakter.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmitCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="camp-name">Nama Campaign</Label>
              <Input
                id="camp-name"
                placeholder="Misteri Benteng Kabut Abu"
                className="bg-surface border-border"
                {...createForm.register("name")}
              />
              {createForm.formState.errors.name && (
                <p className="text-xs text-crimson-soft">
                  {createForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="camp-setting">Dunia / Latar</Label>
                <Input
                  id="camp-setting"
                  placeholder="Tanjung Kelabu, Dunia Homebrew…"
                  className="bg-surface border-border"
                  {...createForm.register("setting")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="camp-difficulty">Tingkat Kesulitan</Label>
                <FantasySelect
                  id="camp-difficulty"
                  value={selectedDifficulty}
                  onValueChange={(v) =>
                    createForm.setValue(
                      "difficulty",
                      v as CreateCampaignInput["difficulty"],
                    )
                  }
                  options={[
                    { value: "casual", label: "Santai (Casual)" },
                    { value: "standard", label: "Standar" },
                    { value: "hard", label: "Sulit (Hard)" },
                    { value: "deadly", label: "Mematikan (Deadly)" },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-ruleset">Aturan (Ruleset)</Label>
              <FantasySelect
                id="camp-ruleset"
                value={selectedRuleset}
                onValueChange={(v) => createForm.setValue("rulesetId", v)}
                options={Object.values(RULESETS).map((r) => ({
                  value: r.id,
                  label: r.name,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-desc">Sinopsis &amp; Premis</Label>
              <Textarea
                id="camp-desc"
                rows={3}
                placeholder="Ceritakan suasana dunia, konflik awal, dan ekspektasi meja…"
                className="bg-surface border-border"
                {...createForm.register("description")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                className="border-border bg-surface text-parchment"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isCreating}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isCreating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Castle className="size-4" />
                )}
                Buat Campaign
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Join Campaign Dialog */}
      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent className="border-border bg-obsidian text-parchment sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-parchment">
              Gabung ke Party Campaign
            </DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Masukkan kode undangan 8 karakter yang dibagikan oleh Dungeon Master kamu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleJoinSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invite-code">Kode Undangan</Label>
              <Input
                id="invite-code"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="mis. K7M4P9X2"
                maxLength={10}
                className="bg-surface border-border font-mono tracking-widest uppercase"
              />
              {joinError && (
                <p className="text-xs text-crimson-soft">{joinError}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setJoinOpen(false)}
                className="border-border bg-surface text-parchment"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isJoining}
                className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
              >
                {isJoining ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <KeyRound className="size-4" />
                )}
                Gabung Party
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
