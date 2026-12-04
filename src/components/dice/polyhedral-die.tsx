"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface PolyhedralDieProps {
  sides: number;
  value?: number | string;
  size?: "xs" | "sm" | "md" | "lg";
  kept?: boolean;
  isRolling?: boolean;
  isCrit?: boolean;
  isFail?: boolean;
  index?: number;
  className?: string;
}

const SIZE_MAP = {
  xs: "size-6 text-[9px]",
  sm: "size-9 text-xs",
  md: "size-14 text-base",
  lg: "size-20 text-xl",
};

function DieShapeSvg({
  sides,
  strokeClass,
  fillClass,
}: {
  sides: number;
  strokeClass: string;
  fillClass: string;
}) {
  switch (sides) {
    case 4:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <polygon
            points="50,8 92,86 8,86"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <line x1="50" y1="8" x2="50" y2="86" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
        </svg>
      );
    case 6:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <rect
            x="12"
            y="12"
            width="76"
            height="76"
            rx="12"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
          />
          <rect
            x="22"
            y="22"
            width="56"
            height="56"
            rx="6"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="2"
          />
        </svg>
      );
    case 8:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <polygon
            points="50,6 92,50 50,94 8,50"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polygon
            points="50,20 78,50 50,80 22,50"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="2"
          />
        </svg>
      );
    case 10:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <polygon
            points="50,6 90,42 74,90 26,90 10,42"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polyline
            points="10,42 50,58 90,42"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="2"
          />
          <line x1="50" y1="6" x2="50" y2="58" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
        </svg>
      );
    case 12:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <polygon
            points="50,6 84,22 94,58 72,90 28,90 6,58 16,22"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polygon
            points="50,24 73,41 64,69 36,69 27,41"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="2"
          />
        </svg>
      );
    case 100:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <circle
            cx="50"
            cy="50"
            r="43"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
          />
          <circle
            cx="50"
            cy="50"
            r="34"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeDasharray="4 4"
            strokeWidth="2"
          />
        </svg>
      );
    case 20:
    default:
      return (
        <svg viewBox="0 0 100 100" className="size-full overflow-visible">
          <polygon
            points="50,5 91,27 91,73 50,95 9,73 9,27"
            className={cn(fillClass, strokeClass)}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polygon
            points="50,22 78,68 22,68"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="2"
          />
          <line x1="50" y1="5" x2="50" y2="22" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="91" y1="27" x2="78" y2="68" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="9" y1="27" x2="22" y2="68" stroke="currentColor" strokeOpacity="0.18" strokeWidth="2" />
        </svg>
      );
  }
}

export function PolyhedralDie({
  sides,
  value,
  size = "md",
  kept = true,
  isRolling = false,
  isCrit = false,
  isFail = false,
  index = 0,
  className,
}: PolyhedralDieProps) {
  const strokeClass = isCrit
    ? "stroke-[#e6c989]"
    : isFail
      ? "stroke-[#cf5c5c]"
      : kept
        ? "stroke-[#c6a76b]"
        : "stroke-[#4b515c]";

  const fillClass = isCrit
    ? "fill-[#362c18]"
    : isFail
      ? "fill-[#33181a]"
      : kept
        ? "fill-[#1b1f26]"
        : "fill-[#121418]";

  const spinDir = index % 2 === 0 ? 1 : -1;

  return (
    <motion.div
      animate={
        isRolling
          ? {
              rotate: [0, 140 * spinDir, 275 * spinDir, 390 * spinDir, 360 * spinDir],
              y: [0, -14, 4, -8, 0],
              scale: [1, 1.12, 0.92, 1.06, 1],
            }
          : isCrit
            ? { scale: [0.92, 1.12, 1], rotate: 0, y: 0 }
            : isFail
              ? { x: [0, -4, 4, -3, 3, 0], rotate: 0, y: 0 }
              : { rotate: 0, y: 0, scale: 1 }
      }
      transition={
        isRolling
          ? {
              duration: 0.58,
              repeat: Infinity,
              ease: "easeInOut",
              delay: (index % 5) * 0.04,
            }
          : { duration: 0.32, ease: "easeOut" }
      }
      className={cn(
        "relative inline-flex select-none items-center justify-center font-mono font-bold",
        SIZE_MAP[size],
        !kept && "opacity-45",
        isCrit && "drop-shadow-[0_0_12px_rgba(198,167,107,0.45)]",
        isFail && "drop-shadow-[0_0_10px_rgba(207,92,92,0.4)]",
        className,
      )}
    >
      <DieShapeSvg sides={sides} strokeClass={strokeClass} fillClass={fillClass} />
      <span
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center tabular-nums",
          sides === 4 && "pt-2.5",
          isCrit
            ? "text-gold-bright"
            : isFail
              ? "text-crimson-soft"
              : kept
                ? "text-parchment"
                : "text-ink-muted line-through",
        )}
      >
        {value !== undefined ? value : `d${sides}`}
      </span>
    </motion.div>
  );
}
