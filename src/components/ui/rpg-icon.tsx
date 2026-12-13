"use client";

import type { ComponentType } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  Axe,
  Backpack,
  Ban,
  BarChart3,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleDot,
  ClipboardCheck,
  Clock,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Flame,
  FlaskConical,
  Footprints,
  Frown,
  Gem,
  Ghost,
  Gift,
  Hand,
  Handshake,
  Heart,
  HeartPulse,
  HelpCircle,
  History,
  Hourglass,
  Image as ImageIcon,
  Info,
  Layers,
  Link2,
  ListChecks,
  Lock,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Moon,
  Mountain,
  Music,
  Package,
  Palette,
  PawPrint,
  Pencil,
  RefreshCw,
  Ruler,
  Scale,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Store,
  Sun,
  Sword,
  Swords,
  Target,
  Trees,
  TrendingUp,
  Trophy,
  Unlock,
  Upload,
  User,
  Users,
  Wand2,
  Waves,
  Wind,
  Wrench,
  X,
  XCircle,
  Zap,
  type LucideProps,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type RpgIconName =
  | "activity"
  | "alert"
  | "award"
  | "axe"
  | "backpack"
  | "ban"
  | "barchart"
  | "book"
  | "book_marked"
  | "bow"
  | "check"
  | "check_circle"
  | "circle_alert"
  | "circle_dot"
  | "clipboard_check"
  | "clock"
  | "coins"
  | "compass"
  | "crosshair"
  | "crown"
  | "dices"
  | "download"
  | "droplets"
  | "eye"
  | "eye_off"
  | "file_text"
  | "flag"
  | "flame"
  | "flask"
  | "footprints"
  | "frown"
  | "gem"
  | "ghost"
  | "gift"
  | "hand"
  | "handshake"
  | "heart"
  | "heart_pulse"
  | "help"
  | "history"
  | "hourglass"
  | "image"
  | "info"
  | "layers"
  | "link"
  | "list_checks"
  | "lock"
  | "map"
  | "map_pin"
  | "megaphone"
  | "moon"
  | "mountain"
  | "music"
  | "package"
  | "palette"
  | "paw"
  | "pencil"
  | "rain"
  | "refresh"
  | "ruler"
  | "scale"
  | "scroll"
  | "settings"
  | "shield"
  | "shield_alert"
  | "shield_check"
  | "skull"
  | "snowflake"
  | "sparkles"
  | "star"
  | "store"
  | "sun"
  | "sword"
  | "swords"
  | "target"
  | "trees"
  | "trending_up"
  | "trophy"
  | "unlock"
  | "upload"
  | "user"
  | "users"
  | "wand"
  | "waves"
  | "wind"
  | "wrench"
  | "x"
  | "x_circle"
  | "zap";

const ICON_MAP: Record<RpgIconName, ComponentType<LucideProps>> = {
  activity: Activity,
  alert: AlertTriangle,
  award: Award,
  axe: Axe,
  backpack: Backpack,
  ban: Ban,
  barchart: BarChart3,
  book: BookOpen,
  book_marked: BookMarked,
  bow: Crosshair,
  check: Check,
  check_circle: CheckCircle2,
  circle_alert: CircleAlert,
  circle_dot: CircleDot,
  clipboard_check: ClipboardCheck,
  clock: Clock,
  coins: Coins,
  compass: Compass,
  crosshair: Crosshair,
  crown: Crown,
  dices: Dices,
  download: Download,
  droplets: Droplets,
  eye: Eye,
  eye_off: EyeOff,
  file_text: FileText,
  flag: Flag,
  flame: Flame,
  flask: FlaskConical,
  footprints: Footprints,
  frown: Frown,
  gem: Gem,
  ghost: Ghost,
  gift: Gift,
  hand: Hand,
  handshake: Handshake,
  heart: Heart,
  heart_pulse: HeartPulse,
  help: HelpCircle,
  history: History,
  hourglass: Hourglass,
  image: ImageIcon,
  info: Info,
  layers: Layers,
  link: Link2,
  list_checks: ListChecks,
  lock: Lock,
  map: MapIcon,
  map_pin: MapPin,
  megaphone: Megaphone,
  moon: Moon,
  mountain: Mountain,
  music: Music,
  package: Package,
  palette: Palette,
  paw: PawPrint,
  pencil: Pencil,
  rain: CloudRain,
  refresh: RefreshCw,
  ruler: Ruler,
  scale: Scale,
  scroll: ScrollText,
  settings: Settings,
  shield: Shield,
  shield_alert: ShieldAlert,
  shield_check: ShieldCheck,
  skull: Skull,
  snowflake: Snowflake,
  sparkles: Sparkles,
  star: Star,
  store: Store,
  sun: Sun,
  sword: Sword,
  swords: Swords,
  target: Target,
  trees: Trees,
  trending_up: TrendingUp,
  trophy: Trophy,
  unlock: Unlock,
  upload: Upload,
  user: User,
  users: Users,
  wand: Wand2,
  waves: Waves,
  wind: Wind,
  wrench: Wrench,
  x: X,
  x_circle: XCircle,
  zap: Zap,
};

/**
 * Resolves either a semantic RpgIconName or a legacy emoji string from pure data modules
 * into a crisp Lucide vector icon so zero Unicode emojis leak into rendered UI.
 */
export function resolveRpgIconName(input: string | null | undefined): RpgIconName {
  if (!input) return "sparkles";
  const trimmed = input.trim();
  if (trimmed in ICON_MAP) return trimmed as RpgIconName;

  // Strip variation selector-16 for reliable lookup
  const clean = trimmed.replace(/\uFE0F/g, "");
  switch (clean) {
    case "⚔":
      return "swords";
    case "🗡":
      return "sword";
    case "🏹":
      return "crosshair";
    case "🪓":
      return "axe";
    case "🛡":
      return "shield";
    case "✨":
      return "sparkles";
    case "🔮":
    case "🪄":
      return "wand";
    case "🎒":
      return "backpack";
    case "👑":
      return "crown";
    case "🎲":
      return "dices";
    case "⏳":
      return "hourglass";
    case "⏱":
      return "clock";
    case "🏪":
      return "store";
    case "📜":
      return "scroll";
    case "📖":
      return "book";
    case "🔥":
      return "flame";
    case "💥":
    case "💢":
      return "zap";
    case "💚":
    case "❤":
      return "heart";
    case "🧪":
      return "flask";
    case "⭐":
    case "★":
    case "🌟":
      return "star";
    case "📈":
      return "trending_up";
    case "📊":
      return "barchart";
    case "👥":
      return "users";
    case "👤":
      return "user";
    case "🏃":
      return "footprints";
    case "🌀":
    case "💨":
      return "wind";
    case "🤝":
      return "handshake";
    case "🎯":
      return "target";
    case "💀":
    case "☠":
      return "skull";
    case "⚡":
      return "zap";
    case "🧊":
      return "snowflake";
    case "🩸":
      return "droplets";
    case "🙈":
      return "eye_off";
    case "👁":
      return "eye";
    case "😱":
      return "frown";
    case "⛓":
      return "link";
    case "🤼":
    case "👊":
      return "hand";
    case "👻":
      return "ghost";
    case "🎵":
      return "music";
    case "🐻":
    case "🐾":
      return "paw";
    case "🐉":
      return "flame";
    case "⚠":
      return "alert";
    case "✅":
    case "✓":
      return "check_circle";
    case "❌":
    case "✕":
      return "x_circle";
    case "🔒":
      return "lock";
    case "🔓":
      return "unlock";
    case "🔄":
      return "refresh";
    case "🗺":
      return "map";
    case "📍":
      return "map_pin";
    case "🧭":
      return "compass";
    case "🎁":
      return "gift";
    case "📦":
      return "package";
    case "💎":
      return "gem";
    case "💰":
      return "coins";
    case "⚖":
      return "scale";
    case "📏":
      return "ruler";
    case "🛠":
      return "wrench";
    case "🎨":
      return "palette";
    case "🖼":
    case "🏞":
      return "image";
    case "📤":
      return "upload";
    case "📥":
      return "download";
    case "📢":
      return "megaphone";
    case "🏆":
      return "trophy";
    case "🎉":
      return "sparkles";
    case "🚩":
      return "flag";
    case "✏":
      return "pencil";
    case "🌧":
      return "rain";
    case "🌲":
      return "trees";
    case "⛰":
    case "🌋":
      return "mountain";
    case "🌊":
      return "waves";
    case "🟢":
      return "circle_dot";
    case "🟠":
    case "🟡":
      return "zap";
    case "🟣":
      return "shield";
    case "🔴":
      return "circle_alert";
    case "📉":
      return "alert";
    case "⚡":
      return "zap";
    default:
      return "sparkles";
  }
}

export function RpgIcon({
  name,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  name: string | null | undefined;
  className?: string;
}) {
  const key = resolveRpgIconName(name);
  const Icon = ICON_MAP[key] ?? Sparkles;
  return <Icon className={cn("shrink-0", className)} aria-hidden="true" />;
}

/**
 * Standardized Lucide vector icon + color for any D&D 5e condition / buff / debuff.
 */
export function ConditionIcon({
  condition,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  condition: string;
  className?: string;
}) {
  const k = condition.trim().toLowerCase();
  if (k.includes("hunter") || k.includes("mark")) {
    return <Target className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k === "hex") {
    return <Wand2 className={cn("text-purple-300", className)} aria-hidden="true" />;
  }
  if (k === "bane") {
    return <AlertTriangle className={cn("text-crimson-soft", className)} aria-hidden="true" />;
  }
  if (k === "bless" || k === "guidance" || k.includes("faerie") || k.includes("guiding")) {
    return <Sparkles className={cn("text-gold-bright", className)} aria-hidden="true" />;
  }
  if (k.includes("help") || k.includes("dibantu")) {
    return <Handshake className={cn("text-emerald-300", className)} aria-hidden="true" />;
  }
  if (k.includes("bardic") || k.includes("inspiration")) {
    return <Music className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k.includes("shield") || k === "dodging" || k.includes("patient defense")) {
    return <Shield className={cn("text-sky-300", className)} aria-hidden="true" />;
  }
  if (k === "dash" || k === "dashing") {
    return <Footprints className={cn("text-emerald-300", className)} aria-hidden="true" />;
  }
  if (k === "disengage" || k === "disengaging") {
    return <Wind className={cn("text-sky-300", className)} aria-hidden="true" />;
  }
  if (k === "poisoned") {
    return <FlaskConical className={cn("text-lime-300", className)} aria-hidden="true" />;
  }
  if (k === "prone") {
    return <AlertTriangle className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k === "stunned" || k === "paralyzed") {
    return <Zap className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k === "blinded") {
    return <EyeOff className={cn("text-ink-muted", className)} aria-hidden="true" />;
  }
  if (k === "frightened") {
    return <Frown className={cn("text-purple-300", className)} aria-hidden="true" />;
  }
  if (k === "restrained" || k === "grappled") {
    return <Link2 className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k === "unconscious" || k === "incapacitated" || k === "petrified") {
    return <Skull className={cn("text-crimson-soft", className)} aria-hidden="true" />;
  }
  if (k === "invisible") {
    return <Ghost className={cn("text-sky-300", className)} aria-hidden="true" />;
  }
  if (k.includes("rage") || k.includes("reckless")) {
    return <Flame className={cn("text-orange-400", className)} aria-hidden="true" />;
  }
  if (k.includes("sneak")) {
    return <Sword className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (k.includes("action surge") || k.includes("flurry") || k.includes("innate")) {
    return <Zap className={cn("text-gold-bright", className)} aria-hidden="true" />;
  }
  if (k.includes("wild shape")) {
    return <PawPrint className={cn("text-emerald-300", className)} aria-hidden="true" />;
  }
  if (k === "stabilized") {
    return <HeartPulse className={cn("text-emerald-300", className)} aria-hidden="true" />;
  }
  if (k.includes("slow") || k.includes("frost")) {
    return <Snowflake className={cn("text-sky-300", className)} aria-hidden="true" />;
  }
  if (k.includes("bleed")) {
    return <Droplets className={cn("text-crimson-soft", className)} aria-hidden="true" />;
  }
  return <Sparkles className={cn("text-gold-bright", className)} aria-hidden="true" />;
}

/**
 * Standardized Lucide vector icon for D&D 5e Action Economy pills (Action / Bonus / Reaction / Free).
 */
export function ActionEconomyIcon({
  economy,
  className = "w-3 h-3 shrink-0",
}: {
  economy: "action" | "bonus_action" | "reaction" | "free" | "other";
  className?: string;
}) {
  if (economy === "bonus_action") {
    return <Zap className={cn("text-amber-300", className)} aria-hidden="true" />;
  }
  if (economy === "reaction") {
    return <Shield className={cn("text-purple-300", className)} aria-hidden="true" />;
  }
  if (economy === "free") {
    return <Sparkles className={cn("text-sky-300", className)} aria-hidden="true" />;
  }
  if (economy === "other") {
    return <Clock className={cn("text-ink-muted", className)} aria-hidden="true" />;
  }
  return <CircleDot className={cn("text-emerald-300", className)} aria-hidden="true" />;
}
