"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import type { FullCharacterSheetData } from "@/lib/data/character-data";
import { ABILITIES, getRuleset, isRulesetId } from "@/game/rulesets";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
} from "@/game/rules/core";
import {
  calculateWeaponAttack,
  initiativeModifier,
  passivePerception,
  savingThrowModifier,
  skillModifier,
  type SkillProficiencyLevel,
} from "@/game/character/calculations";
import {
  RPG_PORTRAIT_PRESETS,
  parseAppearanceConfig,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
} from "@/components/characters/appearance-types";
import { downloadCharacterCardPng } from "@/components/characters/character-card-exporter";
import { useI18n } from "@/lib/i18n/use-i18n";
import { Button } from "@/components/ui/button";

export function PrintableCharacterSheet({
  sheet,
}: {
  sheet: FullCharacterSheetData;
}) {
  const { t } = useI18n();
  const { character, isOwner, abilities, skills, features, inventory, spells } =
    sheet;
  const [includePrivateNotes, setIncludePrivateNotes] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const rulesetId = isRulesetId(character.ruleset_id)
    ? character.ruleset_id
    : "dnd5e-2024";
  const ruleset = getRuleset(rulesetId);

  const skillMap = useMemo(
    () => new Map(skills.map((s) => [s.skill_key, s.proficiency])),
    [skills],
  );

  const percProf = (skillMap.get("perception") ?? "none") as SkillProficiencyLevel;
  const passPerc = passivePerception(abilities.wis, character.level, percProf);
  const initMod = initiativeModifier(abilities.dex);
  const profBonus = proficiencyBonus(character.level);

  const parsedAppearance = parseAppearanceConfig(
    character.appearance_config,
    character.species_slug ?? "human",
    character.class_slug ?? "fighter",
  );
  const preset =
    RPG_PORTRAIT_PRESETS.find((p) => p.key === parsedAppearance.portraitKey) ??
    resolvePortraitForSpecies(
      parsedAppearance.speciesSlug,
      parsedAppearance.gender,
    );
  const portraitSrc =
    character.portrait_path && character.portrait_path.trim().length > 0
      ? character.portrait_path
      : resolvePresetPortraitPath(preset, parsedAppearance.expression ?? 1);
  const isPixelArt = !(
    character.portrait_path && character.portrait_path.trim().length > 0
  );

  const computedAttacks = useMemo(() => {
    return inventory
      .filter((item) => item.damage_dice)
      .slice(0, 6)
      .map((item) =>
        calculateWeaponAttack(
          {
            name: item.name,
            damageDice: item.damage_dice!,
            damageType: item.damage_type ?? "slashing",
            finesse: item.weapon_finesse,
            ranged: item.weapon_ranged,
            magicBonus: item.magic_bonus,
          },
          abilities,
          character.level,
        ),
      );
  }, [inventory, abilities, character.level]);

  async function handleDownloadPng() {
    setIsExportingPng(true);
    try {
      await downloadCharacterCardPng({
        name: character.name,
        level: character.level,
        speciesName: character.species_name,
        speciesSlug: character.species_slug,
        className: character.class_name,
        classSlug: character.class_slug,
        subclassName: character.subclass_name,
        backgroundName: character.background_name,
        alignment: character.alignment
          ? (t.builder.alignments[character.alignment] ?? character.alignment)
          : null,
        genderPresentation: character.gender_presentation,
        portraitPath: character.portrait_path,
        appearanceConfig: character.appearance_config,
        armorClass: character.armor_class,
        hpCurrent: character.hit_points_current,
        hpMax: character.hit_points_max,
        speed: character.speed,
        abilities,
        proficientSkills: ruleset.skills
          .filter((sk) => (skillMap.get(sk.key) ?? "none") !== "none")
          .map((sk) => {
            const prof = (skillMap.get(sk.key) ?? "none") as SkillProficiencyLevel;
            const mod = skillModifier(
              abilities[sk.ability],
              character.level,
              prof,
            );
            return `${sk.name} (${formatModifier(mod)})`;
          }),
        languages: character.languages,
        equipmentNames: inventory.map((i) =>
          i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name,
        ),
        spellNames: spells.map((sp) => sp.spell.name),
      });
      toast.success("Kartu karakter PNG berhasil diunduh!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mengunduh kartu PNG.",
      );
    } finally {
      setIsExportingPng(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Screen-only Action Toolbar */}
      <div className="panel-stone flex flex-wrap items-center justify-between gap-3 rounded-md p-3.5 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/characters/${character.id}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border/90 bg-surface/85 px-3 py-1.5 text-xs font-medium text-gold shadow-xs transition-all hover:border-gold/55 hover:bg-surface-elevated hover:text-gold-bright active:scale-[0.98]"
          >
            <ArrowLeft className="size-3.5" /> Kembali ke Lembar Karakter
          </Link>
          {isOwner && sheet.privateNotes && (
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={includePrivateNotes}
                onChange={(e) => setIncludePrivateNotes(e.target.checked)}
                className="accent-gold"
              />
              Sertakan Catatan Pribadi
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isExportingPng}
            onClick={() => void handleDownloadPng()}
            className="border-gold/40 bg-obsidian text-gold-bright hover:bg-gold/15"
          >
            {isExportingPng ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Unduh Kartu PNG
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="bg-gold text-abyss font-semibold hover:bg-gold-bright"
          >
            <Printer className="size-4" /> Cetak / Simpan PDF (A4)
          </Button>
        </div>
      </div>

      {/* Crisp Printer-Friendly A4 Character Sheet */}
      <article className="rounded-md border-2 border-[#8a6d3b] bg-[#fcfaf4] p-6 sm:p-8 text-[#14171b] shadow-xl print:rounded-none print:border print:p-5 print:shadow-none space-y-5">
        {/* Sheet Header */}
        <header className="flex flex-col gap-4 border-b-2 border-[#8a6d3b] pb-4 sm:flex-row sm:items-center">
          <div className="size-24 shrink-0 overflow-hidden rounded-md border-2 border-[#8a6d3b] bg-[#161a21]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={portraitSrc}
              alt={character.name}
              className={
                isPixelArt
                  ? "size-full object-contain object-bottom [image-rendering:pixelated]"
                  : "size-full object-cover"
              }
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[10px] font-bold tracking-widest text-[#7a5d29] uppercase">
              Codex Arcana · Lembar Karakter Resmi ({ruleset.shortName})
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111418]">
              {character.name}
            </h1>
            <p className="text-sm font-semibold text-[#2d3440]">
              Level {character.level} {character.species_name ?? "Petualang"}{" "}
              {character.class_name ?? ""}
              {character.subclass_name ? ` (${character.subclass_name})` : ""}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-[#4b5563]">
              {character.background_name && (
                <span>
                  <strong>Latar:</strong> {character.background_name}
                </span>
              )}
              {character.alignment && (
                <span>
                  <strong>Alignment:</strong>{" "}
                  {t.builder.alignments[character.alignment] ??
                    character.alignment}
                </span>
              )}
              {character.gender_presentation && (
                <span>
                  <strong>Gender:</strong> {character.gender_presentation}
                </span>
              )}
              {character.age && (
                <span>
                  <strong>Usia:</strong> {character.age}
                </span>
              )}
            </div>
          </div>

          {/* Core Combat Vitals Grid */}
          <div className="grid grid-cols-3 gap-2 shrink-0 text-center">
            <div className="rounded border-2 border-[#8a6d3b] bg-white px-3 py-1.5">
              <p className="text-[9px] font-bold uppercase text-[#7a5d29]">AC</p>
              <p className="font-mono text-xl font-bold">{character.armor_class}</p>
            </div>
            <div className="rounded border-2 border-[#8a6d3b] bg-white px-3 py-1.5">
              <p className="text-[9px] font-bold uppercase text-[#7a5d29]">HP</p>
              <p className="font-mono text-lg font-bold">
                {character.hit_points_current}/{character.hit_points_max}
              </p>
            </div>
            <div className="rounded border-2 border-[#8a6d3b] bg-white px-3 py-1.5">
              <p className="text-[9px] font-bold uppercase text-[#7a5d29]">Init</p>
              <p className="font-mono text-xl font-bold">
                {formatModifier(initMod)}
              </p>
            </div>
            <div className="rounded border border-[#bfa574] bg-white px-2.5 py-1">
              <p className="text-[9px] font-bold uppercase text-[#6b7280]">Gerak</p>
              <p className="font-mono text-xs font-bold">{character.speed} kaki</p>
            </div>
            <div className="rounded border border-[#bfa574] bg-white px-2.5 py-1">
              <p className="text-[9px] font-bold uppercase text-[#6b7280]">Prof.</p>
              <p className="font-mono text-xs font-bold">
                {formatModifier(profBonus)}
              </p>
            </div>
            <div className="rounded border border-[#bfa574] bg-white px-2.5 py-1">
              <p className="text-[9px] font-bold uppercase text-[#6b7280]">Persepsi</p>
              <p className="font-mono text-xs font-bold">{passPerc}</p>
            </div>
          </div>
        </header>

        {/* 6 Ability Scores Strip */}
        <section className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 text-center">
          {ABILITIES.map((ab) => {
            const score = abilities[ab];
            const mod = abilityModifier(score);
            return (
              <div
                key={ab}
                className="rounded-md border-2 border-[#8a6d3b] bg-white py-2 px-1"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#7a5d29]">
                  {ab}
                </p>
                <p className="font-display text-2xl font-bold text-[#111418]">
                  {formatModifier(mod)}
                </p>
                <p className="mx-auto mt-0.5 inline-block rounded-full border border-[#c6a76b] bg-[#f7f2e7] px-2.5 py-0.5 font-mono text-xs font-bold">
                  {score}
                </p>
              </div>
            );
          })}
        </section>

        {/* Main 2-Column Sheet Body */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Left Column: Saving Throws, Skills, Languages & Tools */}
          <div className="md:col-span-5 space-y-4">
            <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-2">
              <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                Saving Throws
              </h2>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {ABILITIES.map((ab) => {
                  const isProf =
                    character.saving_throw_proficiencies.includes(ab);
                  const mod = savingThrowModifier(
                    abilities[ab],
                    character.level,
                    isProf,
                  );
                  return (
                    <div
                      key={ab}
                      className="flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-[10px]">
                          {isProf ? "●" : "○"}
                        </span>
                        <span className={isProf ? "font-semibold" : "text-[#4b5563]"}>
                          {ab.toUpperCase()}
                        </span>
                      </span>
                      <span className="font-mono font-bold">
                        {formatModifier(mod)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-1.5">
              <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                Daftar Skill (18)
              </h2>
              <div className="space-y-1 text-[11px]">
                {ruleset.skills.map((sk) => {
                  const prof = (skillMap.get(sk.key) ??
                    "none") as SkillProficiencyLevel;
                  const mod = skillModifier(
                    abilities[sk.ability],
                    character.level,
                    prof,
                  );
                  return (
                    <div
                      key={sk.key}
                      className="flex items-center justify-between border-b border-dotted border-[#e8dfd0] pb-0.5 last:border-0"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#7a5d29]">
                          {prof === "expertise"
                            ? "◉"
                            : prof === "proficient"
                              ? "●"
                              : "○"}
                        </span>
                        <span
                          className={
                            prof !== "none" ? "font-semibold" : "text-[#4b5563]"
                          }
                        >
                          {sk.name}
                        </span>
                        <span className="text-[9px] uppercase text-[#9ca3af]">
                          ({sk.ability})
                        </span>
                      </span>
                      <span className="font-mono font-bold">
                        {formatModifier(mod)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-1.5 text-xs">
              <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                Bahasa &amp; Profisiensi Alat
              </h2>
              <p>
                <strong>Bahasa:</strong>{" "}
                {character.languages.join(", ") || "Common"}
              </p>
              <p>
                <strong>Alat:</strong>{" "}
                {character.tool_proficiencies.join(", ") || "Tidak ada"}
              </p>
            </section>
          </div>

          {/* Right Column: Attacks, Features, Equipment, Spells, Backstory */}
          <div className="md:col-span-7 space-y-4">
            {computedAttacks.length > 0 && (
              <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-2">
                <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                  Serangan &amp; Senjata
                </h2>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#e5d9be] text-[10px] uppercase text-[#6b7280]">
                      <th className="py-1">Senjata</th>
                      <th className="py-1 text-center">To Hit</th>
                      <th className="py-1">Damage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0e9db]">
                    {computedAttacks.map((atk) => (
                      <tr key={atk.name}>
                        <td className="py-1 font-semibold">{atk.name}</td>
                        <td className="py-1 text-center font-mono font-bold">
                          {atk.toHitFormatted}
                        </td>
                        <td className="py-1 font-mono">
                          {atk.damageNotation} {atk.damageType}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-2">
              <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                Fitur &amp; Kemampuan ({features.length})
              </h2>
              {features.length === 0 ? (
                <p className="text-xs text-[#6b7280]">Belum ada fitur tercatat.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {features.map((f) => (
                    <div key={f.id}>
                      <span className="font-bold">{f.name}:</span>{" "}
                      <span className="text-[#374151]">{f.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#e5d9be] pb-1">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                  Perlengkapan &amp; Koin
                </h2>
                <span className="font-mono text-[11px] font-bold text-[#7a5d29]">
                  {character.gp} GP · {character.sp} SP · {character.cp} CP
                </span>
              </div>
              {inventory.length === 0 ? (
                <p className="text-[#6b7280]">Inventori kosong.</p>
              ) : (
                <p className="leading-relaxed text-[#374151]">
                  {inventory
                    .map((i) =>
                      i.quantity > 1 ? `${i.name} (×${i.quantity})` : i.name,
                    )
                    .join(" · ")}
                </p>
              )}
            </section>

            {spells.length > 0 && (
              <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-1.5 text-xs">
                <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                  Kitab Mantra ({spells.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {spells.map((sp) => (
                    <span
                      key={sp.id}
                      className="rounded border border-[#d6c39c] bg-[#faf6ec] px-2 py-0.5 text-[11px]"
                    >
                      <strong>{sp.spell.name}</strong>{" "}
                      <span className="text-[#6b7280]">
                        ({sp.spell.level === 0 ? "Cantrip" : `Lv ${sp.spell.level}`})
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            {(character.appearance ||
              character.personality_traits ||
              character.backstory) && (
              <section className="rounded border border-[#c6a76b] bg-white p-3 space-y-1.5 text-xs">
                <h2 className="border-b border-[#e5d9be] pb-1 font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                  Kepribadian &amp; Latar Kisah
                </h2>
                {character.appearance && (
                  <p>
                    <strong>Fisik:</strong> {character.appearance}
                  </p>
                )}
                {character.personality_traits && (
                  <p>
                    <strong>Sifat:</strong> {character.personality_traits}
                  </p>
                )}
                {character.backstory && (
                  <p className="whitespace-pre-line text-[#374151]">
                    <strong>Kisah:</strong> {character.backstory}
                  </p>
                )}
              </section>
            )}

            {includePrivateNotes && isOwner && sheet.privateNotes && (
              <section className="rounded border border-dashed border-[#8a6d3b] bg-[#fffdf7] p-3 space-y-1 text-xs">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#7a5d29]">
                  Catatan Pribadi Pemain
                </h2>
                <p className="whitespace-pre-line text-[#374151]">
                  {sheet.privateNotes}
                </p>
              </section>
            )}
          </div>
        </div>

        <footer className="border-t border-[#e5d9be] pt-2 text-center text-[10px] text-[#6b7280]">
          Codex Arcana · Lembar Karakter Siap Cetak A4 · Hit Dice: {character.level}d
          {character.hit_die}
        </footer>
      </article>
    </div>
  );
}
