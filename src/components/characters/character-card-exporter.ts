"use client";

import { ABILITIES, type Ability } from "@/game/rulesets";
import {
  abilityModifier,
  formatModifier,
  proficiencyBonus,
} from "@/game/rules/core";
import {
  initiativeModifier,
  type AbilityScores,
} from "@/game/character/calculations";
import {
  RPG_PORTRAIT_PRESETS,
  parseAppearanceConfig,
  resolvePortraitForSpecies,
  resolvePresetPortraitPath,
} from "@/components/characters/appearance-types";

export interface CharacterCardExportInput {
  name: string;
  level: number;
  speciesName?: string | null;
  speciesSlug?: string | null;
  className?: string | null;
  classSlug?: string | null;
  subclassName?: string | null;
  backgroundName?: string | null;
  alignment?: string | null;
  genderPresentation?: string | null;
  portraitPath?: string | null;
  appearanceConfig?: unknown;
  armorClass: number;
  hpCurrent: number;
  hpMax: number;
  speed: number;
  abilities?: AbilityScores | null;
  proficientSkills?: string[];
  languages?: string[];
  equipmentNames?: string[];
  spellNames?: string[];
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i]!;
    if (ctx.measureText(test).width > maxWidth && line) {
      lineCount += 1;
      if (lineCount === maxLines) {
        ctx.fillText(`${line.slice(0, -1)}…`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      line = words[i]!;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Generates a high-resolution (1200×1500) printable parchment RPG Character Card PNG
 * directly in the browser and triggers a file download.
 */
export async function downloadCharacterCardPng(
  input: CharacterCardExportInput,
): Promise<void> {
  const W = 1200;
  const H = 1500;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung di browser ini.");

  // Background — warm printer-friendly parchment ivory
  ctx.fillStyle = "#f7f2e7";
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative double border
  ctx.strokeStyle = "#8a6d3b";
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = "#c6a76b";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header band
  ctx.fillStyle = "#191c22";
  drawRoundedRect(ctx, 56, 56, W - 112, 340, 14);
  ctx.fill();
  ctx.strokeStyle = "#c6a76b";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Resolve portrait image (custom URL or pixel-art preset)
  const parsedAppearance = parseAppearanceConfig(
    input.appearanceConfig,
    input.speciesSlug ?? "human",
    input.classSlug ?? "fighter",
  );
  const preset =
    RPG_PORTRAIT_PRESETS.find((p) => p.key === parsedAppearance.portraitKey) ??
    resolvePortraitForSpecies(
      parsedAppearance.speciesSlug,
      parsedAppearance.gender,
    );
  const portraitSrc =
    input.portraitPath && input.portraitPath.trim().length > 0
      ? input.portraitPath
      : resolvePresetPortraitPath(preset, parsedAppearance.expression ?? 1);
  const isPixelPreset = !(input.portraitPath && input.portraitPath.trim().length > 0);
  const portraitImg = await loadImage(portraitSrc);

  // Portrait frame
  const pX = 86;
  const pY = 86;
  const pSize = 280;
  ctx.save();
  drawRoundedRect(ctx, pX, pY, pSize, pSize, 12);
  ctx.fillStyle = "#0f1217";
  ctx.fill();
  ctx.clip();
  if (portraitImg) {
    ctx.imageSmoothingEnabled = !isPixelPreset;
    const scale = Math.min(pSize / portraitImg.width, pSize / portraitImg.height);
    const dw = portraitImg.width * scale;
    const dh = portraitImg.height * scale;
    ctx.drawImage(
      portraitImg,
      pX + (pSize - dw) / 2,
      pY + pSize - dh,
      dw,
      dh,
    );
  }
  ctx.restore();
  ctx.strokeStyle = "#c6a76b";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, pX, pY, pSize, pSize, 12);
  ctx.stroke();

  // Character Title & Identity
  const textX = 398;
  ctx.fillStyle = "#d9be86";
  ctx.font = "600 20px Georgia, serif";
  ctx.fillText("CODEX ARCANA · KARTU KARAKTER D&D 5E", textX, 120);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 54px Georgia, serif";
  ctx.fillText(input.name.slice(0, 26), textX, 186);

  const subtitle = [
    `Level ${input.level}`,
    input.speciesName ?? "Petualang",
    input.className ?? "",
    input.subclassName ? `(${input.subclassName})` : "",
  ]
    .filter(Boolean)
    .join(" ");
  ctx.fillStyle = "#8bc8ff";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText(subtitle.slice(0, 48), textX, 234);

  const metaParts = [
    input.backgroundName ? `Latar: ${input.backgroundName}` : null,
    input.alignment ? `Alignment: ${input.alignment}` : null,
    input.genderPresentation ? `Gender: ${input.genderPresentation}` : null,
  ].filter(Boolean);
  ctx.fillStyle = "#c8c2b6";
  ctx.font = "500 21px system-ui, sans-serif";
  if (metaParts.length > 0) {
    ctx.fillText(metaParts.join("  ·  ").slice(0, 62), textX, 278);
  }

  // Vitals pills inside header
  const abilities: AbilityScores = input.abilities ?? {
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    wis: 10,
    cha: 10,
  };
  const vitals = [
    { label: "ARMOR CLASS", value: String(input.armorClass) },
    { label: "HIT POINTS", value: `${input.hpCurrent}/${input.hpMax}` },
    { label: "KECEPATAN", value: `${input.speed} kaki` },
    { label: "INISIATIF", value: formatModifier(initiativeModifier(abilities.dex)) },
    { label: "PROFISIENSI", value: formatModifier(proficiencyBonus(input.level)) },
  ];
  const pillW = 138;
  const pillGap = 12;
  vitals.forEach((v, idx) => {
    const x = textX + idx * (pillW + pillGap);
    const y = 304;
    drawRoundedRect(ctx, x, y, pillW, 66, 8);
    ctx.fillStyle = "#262b35";
    ctx.fill();
    ctx.strokeStyle = "#8a6d3b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#b8b1a3";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(v.label, x + pillW / 2, y + 22);

    ctx.fillStyle = "#f2d694";
    ctx.font = "700 24px ui-monospace, monospace";
    ctx.fillText(v.value, x + pillW / 2, y + 52);
  });
  ctx.textAlign = "left";

  // 6 Ability Score Cards
  const abLabels: Record<Ability, string> = {
    str: "STR",
    dex: "DEX",
    con: "CON",
    int: "INT",
    wis: "WIS",
    cha: "CHA",
  };
  const abY = 428;
  const abW = 166;
  const abGap = 18;
  ABILITIES.forEach((ab, idx) => {
    const x = 56 + idx * (abW + abGap);
    const score = abilities[ab];
    const mod = abilityModifier(score);

    drawRoundedRect(ctx, x, abY, abW, 176, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#8a6d3b";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#5c4a28";
    ctx.font = "700 20px Georgia, serif";
    ctx.fillText(abLabels[ab], x + abW / 2, abY + 34);

    ctx.fillStyle = "#14171b";
    ctx.font = "700 54px Georgia, serif";
    ctx.fillText(formatModifier(mod), x + abW / 2, abY + 104);

    drawRoundedRect(ctx, x + 43, abY + 122, 80, 38, 19);
    ctx.fillStyle = "#f2ead9";
    ctx.fill();
    ctx.strokeStyle = "#8a6d3b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#1f242d";
    ctx.font = "700 22px ui-monospace, monospace";
    ctx.fillText(String(score), x + abW / 2, abY + 148);
  });
  ctx.textAlign = "left";

  // Bottom 2-column detail panels
  const panelY = 636;
  const colW = 528;
  const colGap = 32;

  // Left Panel: Skills & Languages
  drawRoundedRect(ctx, 56, panelY, colW, 748, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#b89f6d";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#5c4a28";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillText("SKILL DIKUASAI", 84, panelY + 46);
  ctx.fillStyle = "#c6a76b";
  ctx.fillRect(84, panelY + 58, colW - 56, 2);

  ctx.fillStyle = "#1f242d";
  ctx.font = "500 22px system-ui, sans-serif";
  const skillsText =
    input.proficientSkills && input.proficientSkills.length > 0
      ? input.proficientSkills.join("  •  ")
      : "Lihat lembar cetak A4 lengkap untuk daftar semua 18 skill.";
  let leftY = drawWrappedText(ctx, skillsText, 84, panelY + 100, colW - 56, 34, 8);

  leftY += 28;
  ctx.fillStyle = "#5c4a28";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillText("BAHASA", 84, leftY);
  ctx.fillStyle = "#c6a76b";
  ctx.fillRect(84, leftY + 12, colW - 56, 2);

  ctx.fillStyle = "#1f242d";
  ctx.font = "500 22px system-ui, sans-serif";
  drawWrappedText(
    ctx,
    input.languages && input.languages.length > 0
      ? input.languages.join(", ")
      : "Common",
    84,
    leftY + 52,
    colW - 56,
    34,
    4,
  );

  // Right Panel: Equipment & Spells
  const rightX = 56 + colW + colGap;
  drawRoundedRect(ctx, rightX, panelY, colW, 748, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#b89f6d";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#5c4a28";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillText("PERLENGKAPAN UTAMA", rightX + 28, panelY + 46);
  ctx.fillStyle = "#c6a76b";
  ctx.fillRect(rightX + 28, panelY + 58, colW - 56, 2);

  ctx.fillStyle = "#1f242d";
  ctx.font = "500 22px system-ui, sans-serif";
  const eqText =
    input.equipmentNames && input.equipmentNames.length > 0
      ? input.equipmentNames.slice(0, 14).join("  •  ")
      : "Belum ada perlengkapan tercatat.";
  let rightY = drawWrappedText(
    ctx,
    eqText,
    rightX + 28,
    panelY + 100,
    colW - 56,
    34,
    8,
  );

  rightY += 28;
  ctx.fillStyle = "#5c4a28";
  ctx.font = "700 24px Georgia, serif";
  ctx.fillText("MANTRA DIKUASAI", rightX + 28, rightY);
  ctx.fillStyle = "#c6a76b";
  ctx.fillRect(rightX + 28, rightY + 12, colW - 56, 2);

  ctx.fillStyle = "#1f242d";
  ctx.font = "500 22px system-ui, sans-serif";
  const spellText =
    input.spellNames && input.spellNames.length > 0
      ? input.spellNames.slice(0, 14).join("  •  ")
      : "Karakter non-penyihir atau belum menyiapkan mantra.";
  drawWrappedText(ctx, spellText, rightX + 28, rightY + 52, colW - 56, 34, 8);

  // Footer
  ctx.fillStyle = "#6b5b3e";
  ctx.font = "600 18px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Dicetak dari Codex Arcana — Siap Cetak Fisik & Meja Tabletop D&D 5e",
    W / 2,
    H - 54,
  );

  // Trigger download
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "karakter";

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${slug}-kartu-karakter.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
