"use client";

import { useEffect } from "react";

let activeLockCount = 0;
let savedBodyOverflow = "";
let savedHtmlOverflow = "";

/**
 * Global reference-counted scroll lock hook to prevent background scroll-bleed
 * behind any open pop-up, modal, drawer, handout overlay, or fullscreen Battle Map.
 */
export function useBodyScrollLock(isOpen: boolean) {
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;

    if (activeLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      savedHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0 && typeof document !== "undefined") {
        document.body.style.overflow = savedBodyOverflow;
        document.documentElement.style.overflow = savedHtmlOverflow;
      }
    };
  }, [isOpen]);
}

/** Pure helper exported for unit testing ref-count lock behavior. */
export function getActiveBodyScrollLockCount(): number {
  return activeLockCount;
}
