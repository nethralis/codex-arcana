"use client";

import { PawPrint, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  CLASS_TAG_PRESETS,
  matchClassPresetValue,
} from "@/game/adventures/custom-story";
import { COMPANION_PRESETS } from "@/game/adventures/companion-presets";
import type {
  InteractiveActionOption,
  InteractiveTrigger,
  TriggerCategory,
} from "@/game/adventures/story-parser";
import { ABILITIES, getRuleset } from "@/game/rulesets";
import type { Locale } from "@/lib/i18n/translations";
import { StoryAssetPicker } from "./story-asset-picker";
import { FantasySelect } from "@/components/ui/fantasy-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const RULESET_SKILLS = getRuleset("dnd5e-2024").skills;

const SKILL_OPTIONS = [
  {
    value: "ability:initiative",
    label: "Initiative (DEX)",
  },
  ...RULESET_SKILLS.map((s) => ({
    value: `skill:${s.key}`,
    label: `Skill · ${s.name} (${s.ability.toUpperCase()})`,
  })),
  ...ABILITIES.map((ab) => ({
    value: `saving_throw:${ab}`,
    label: `Saving Throw · ${ab.toUpperCase()} Save`,
  })),
];

interface StoryTriggerEditorProps {
  trigger: InteractiveTrigger;
  portraitUrl: string;
  locale: Locale;
  userId?: string;
  onChange: (nextTrigger: InteractiveTrigger) => void;
  onChangePortrait: (nextUrl: string) => void;
  onDeleteTrigger: () => void;
}

export function StoryTriggerEditor({
  trigger,
  portraitUrl,
  locale,
  userId,
  onChange,
  onChangePortrait,
  onDeleteTrigger,
}: StoryTriggerEditorProps) {
  function updateField<K extends keyof InteractiveTrigger>(
    key: K,
    val: InteractiveTrigger[K],
  ) {
    onChange({ ...trigger, [key]: val });
  }

  function updateAction(
    actionIdx: number,
    patch: Partial<InteractiveActionOption>,
  ) {
    const nextActions = trigger.actions.map((act, i) =>
      i === actionIdx ? { ...act, ...patch } : act,
    );
    onChange({ ...trigger, actions: nextActions });
  }

  function handleAddAction() {
    const newAction: InteractiveActionOption = {
      id: `act-${Date.now().toString(36)}`,
      label: { id: "Aksi Interaksi Baru", en: "New Interaction Action" },
      rollMode: "check",
      checkType: "skill",
      skillKey: "persuasion",
      skillLabel: { id: "Persuasion", en: "Persuasion" },
      dc: 12,
      onSuccess: {
        id: "Aksi berhasil membuka petunjuk atau jalur baru bagi party.",
        en: "Success reveals a fresh clue or path forward for the party.",
      },
      onFailure: {
        id: "Percobaan gagal dan memicu komplikasi atau kewaspadaan lawan.",
        en: "The attempt fails, raising tension or alerting foes.",
      },
    };
    onChange({ ...trigger, actions: [...trigger.actions, newAction] });
  }

  function handleDeleteAction(idx: number) {
    onChange({
      ...trigger,
      actions: trigger.actions.filter((_, i) => i !== idx),
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-3 py-2">
        <span className="text-[11px] font-semibold text-amber-200">
          Mode Edit Interaksi · ID: <code className="font-mono">{trigger.id}</code>
        </span>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={onDeleteTrigger}
          className="h-6 text-crimson-soft hover:bg-crimson-rpg/20 hover:text-red-200"
        >
          <Trash2 className="size-3" /> Hapus Pemicu
        </Button>
      </div>

      {/* Identity & Avatar */}
      <div className="space-y-3 rounded-md border border-border bg-abyss/80 p-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Nama / Frasa Pemicu</Label>
            <Input
              value={locale === "en" ? trigger.phrase.en : trigger.phrase.id}
              onChange={(e) =>
                updateField("phrase", {
                  id: e.target.value,
                  en: e.target.value,
                })
              }
              className="h-8 bg-obsidian border-border text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px]">Kategori</Label>
            <FantasySelect
              size="sm"
              value={trigger.category}
              onValueChange={(v) => updateField("category", v as TriggerCategory)}
              options={[
                { value: "npc", label: "Interaksi NPC" },
                { value: "object", label: "Objek & Artefak" },
                { value: "obstacle", label: "Rintangan & Jebakan" },
                { value: "clue", label: "Petunjuk Investigasi" },
                { value: "boss", label: "Konfrontasi BOSS" },
              ]}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px]">Ringkasan Peran / Petunjuk DM</Label>
          <Input
            value={
              locale === "en" ? trigger.contextHint.en : trigger.contextHint.id
            }
            onChange={(e) =>
              updateField("contextHint", {
                id: e.target.value,
                en: e.target.value,
              })
            }
            className="h-8 bg-obsidian border-border text-xs"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-[11px]">Dialog Khas NPC / Kutipan (Opsional)</Label>
          <Textarea
            rows={2}
            value={
              trigger.npcQuote
                ? locale === "en"
                  ? trigger.npcQuote.en
                  : trigger.npcQuote.id
                : ""
            }
            onChange={(e) =>
              updateField(
                "npcQuote",
                e.target.value.trim()
                  ? { id: e.target.value, en: e.target.value }
                  : undefined,
              )
            }
            placeholder="“Selamat datang, para petualang...”"
            className="bg-obsidian border-border text-xs"
          />
        </div>

        <div className="space-y-1">
          <Label className="inline-flex items-center gap-1 text-[11px]">
            <PawPrint className="size-3.5 shrink-0 text-gold" /> Preset Companion / Satwa (Opsional — untuk Animal Handling)
          </Label>
          <FantasySelect
            size="sm"
            value={trigger.companionPresetId ?? "none"}
            onValueChange={(v) =>
              updateField("companionPresetId", v === "none" ? undefined : v)
            }
            options={[
              { value: "none", label: "Tidak ada / Deteksi otomatis" },
              ...COMPANION_PRESETS.map((p) => ({
                value: p.id,
                label: `${p.name} (${p.species} · AC ${p.ac} · HP ${p.hp})`,
              })),
            ]}
          />
        </div>

        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
          <div className="flex items-center gap-2.5">
            {portraitUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={portraitUrl}
                alt="Avatar preview"
                className="size-11 rounded border border-gold/40 object-cover shrink-0"
              />
            )}
            <div className="flex-1 min-w-0">
              <StoryAssetPicker
                kind={trigger.category === "object" ? "item" : "portrait"}
                value={portraitUrl}
                onChange={onChangePortrait}
                userId={userId}
                label="Avatar NPC / Gambar Item di Drawer"
                compact
              />
            </div>
          </div>
        </div>
      </div>

      {/* Actions CRUD List (General + BG3 Class-Specific + Auto/Check) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
            Daftar Aksi &amp; Skill Check ({trigger.actions.length})
          </p>
          <Button
            type="button"
            size="xs"
            onClick={handleAddAction}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <Plus className="size-3" /> Tambah Opsi
          </Button>
        </div>

        {trigger.actions.map((action, idx) => {
          const isAuto = action.rollMode === "auto" || action.dc <= 0;
          const skillComboValue =
            action.skillKey === "initiative"
              ? "ability:initiative"
              : `${action.checkType === "saving_throw" ? "saving_throw" : "skill"}:${action.skillKey}`;
          const classPresetVal = matchClassPresetValue(action.classTags);

          return (
            <div
              key={action.id}
              className="rounded-md border border-border bg-abyss/85 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-gold">
                  <Sparkles className="size-3" /> Opsi #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteAction(idx)}
                  className="text-[11px] text-crimson-soft hover:text-red-200 inline-flex items-center gap-1"
                >
                  <Trash2 className="size-3" /> Hapus
                </button>
              </div>

              <div className="space-y-1">
                <Label className="text-[10.5px]">Judul Aksi</Label>
                <Input
                  value={locale === "en" ? action.label.en : action.label.id}
                  onChange={(e) =>
                    updateAction(idx, {
                      label: { id: e.target.value, en: e.target.value },
                    })
                  }
                  className="h-8 bg-obsidian border-border text-xs"
                />
              </div>

              {/* BG3 Class Tag Dropdown */}
              <div className="space-y-1">
                <Label className="text-[10.5px]">Khusus Class (Gaya BG3)</Label>
                <FantasySelect
                  size="sm"
                  value={classPresetVal}
                  onValueChange={(val) => {
                    const preset = CLASS_TAG_PRESETS.find((p) => p.value === val);
                    updateAction(idx, {
                      classTags:
                        preset && preset.tags.length > 0 ? preset.tags : undefined,
                    });
                  }}
                  options={CLASS_TAG_PRESETS.map((p) => ({
                    value: p.value,
                    label: locale === "en" ? p.labelEn : p.labelId,
                  }))}
                />
              </div>

              {/* Toggle Auto vs Skill Check */}
              <div className="flex items-center justify-between rounded border border-border/70 bg-obsidian px-2.5 py-1.5">
                <span className="text-[11px] text-parchment">
                  Tanpa Roll (Otomatis)
                </span>
                <Switch
                  checked={isAuto}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      updateAction(idx, {
                        rollMode: "auto",
                        dc: 0,
                        skillLabel: { id: "Otomatis", en: "Automatic" },
                      });
                    } else {
                      const found = RULESET_SKILLS.find(
                        (s) => s.key === action.skillKey,
                      );
                      const lbl = found?.name ?? "Persuasion";
                      updateAction(idx, {
                        rollMode: "check",
                        dc: action.dc > 0 ? action.dc : 12,
                        skillLabel: { id: lbl, en: lbl },
                      });
                    }
                  }}
                />
              </div>

              {/* Skill & DC Controls when Roll is Required */}
              {!isAuto && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[10.5px]">Skill / Save</Label>
                    <FantasySelect
                      size="sm"
                      value={skillComboValue}
                      onValueChange={(val) => {
                        const [cType, key] = val.split(":");
                        if (cType === "ability" && key === "initiative") {
                          updateAction(idx, {
                            checkType: "ability",
                            skillKey: "initiative",
                            skillLabel: {
                              id: "Initiative (DEX)",
                              en: "Initiative (DEX)",
                            },
                          });
                        } else if (cType === "saving_throw" && key) {
                          const lbl = `${key.toUpperCase()} Save`;
                          updateAction(idx, {
                            checkType: "saving_throw",
                            skillKey: key,
                            skillLabel: { id: lbl, en: lbl },
                          });
                        } else if (key) {
                          const sk = RULESET_SKILLS.find((s) => s.key === key);
                          const lbl = sk?.name ?? key;
                          updateAction(idx, {
                            checkType: "skill",
                            skillKey: key,
                            skillLabel: { id: lbl, en: lbl },
                          });
                        }
                      }}
                      options={SKILL_OPTIONS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10.5px]">DC</Label>
                    <Input
                      type="number"
                      min={5}
                      max={30}
                      value={action.dc}
                      onChange={(e) =>
                        updateAction(idx, {
                          dc: Math.max(5, Math.min(30, Number(e.target.value) || 12)),
                        })
                      }
                      className="h-8 bg-obsidian border-border font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Success / Failure 1-Sentence Outcomes */}
              <div className="space-y-1.5">
                <div className="space-y-1">
                  <Label className="text-[10.5px] text-emerald-soft">
                    {isAuto ? "Hasil Otomatis (1 Kalimat)" : "Hasil Berhasil (1 Kalimat)"}
                  </Label>
                  <Textarea
                    rows={2}
                    value={
                      locale === "en" ? action.onSuccess.en : action.onSuccess.id
                    }
                    onChange={(e) =>
                      updateAction(idx, {
                        onSuccess: { id: e.target.value, en: e.target.value },
                      })
                    }
                    className="bg-obsidian border-border text-xs"
                  />
                </div>
                {!isAuto && (
                  <div className="space-y-1">
                    <Label className="text-[10.5px] text-crimson-soft">
                      Hasil Gagal (1 Kalimat)
                    </Label>
                    <Textarea
                      rows={2}
                      value={
                        locale === "en" ? action.onFailure.en : action.onFailure.id
                      }
                      onChange={(e) =>
                        updateAction(idx, {
                          onFailure: { id: e.target.value, en: e.target.value },
                        })
                      }
                      className="bg-obsidian border-border text-xs"
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
