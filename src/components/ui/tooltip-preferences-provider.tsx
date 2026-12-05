"use client";

import * as React from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

const STORAGE_KEY = "codex-arcana:tooltips-enabled";
const CHANGE_EVENT = "codex-arcana:tooltips-pref-change";
const GLOSSARY_STORAGE_KEY = "codex-arcana:glossary-enabled";
const GLOSSARY_CHANGE_EVENT = "codex-arcana:glossary-pref-change";
export const TOOLTIP_DESKTOP_DELAY_MS = 650;
export const TOOLTIP_MOBILE_LONG_PRESS_MS = 450;

function readTooltipsEnabledSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function readGlossaryEnabledSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(GLOSSARY_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function getEnabledServerSnapshot(): boolean {
  return true;
}

function subscribeTooltipsEnabled(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function subscribeGlossaryEnabled(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === GLOSSARY_STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(GLOSSARY_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(GLOSSARY_CHANGE_EVENT, callback);
  };
}

interface TooltipPreferencesContextValue {
  tooltipsEnabled: boolean;
  setTooltipsEnabled: (enabled: boolean) => void;
  toggleTooltips: () => void;
  glossaryEnabled: boolean;
  setGlossaryEnabled: (enabled: boolean) => void;
  toggleGlossary: () => void;
  hoverDelayMs: number;
  longPressMs: number;
}

const TooltipPreferencesContext =
  React.createContext<TooltipPreferencesContextValue>({
    tooltipsEnabled: true,
    setTooltipsEnabled: () => {},
    toggleTooltips: () => {},
    glossaryEnabled: true,
    setGlossaryEnabled: () => {},
    toggleGlossary: () => {},
    hoverDelayMs: TOOLTIP_DESKTOP_DELAY_MS,
    longPressMs: TOOLTIP_MOBILE_LONG_PRESS_MS,
  });

export function TooltipPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const tooltipsEnabled = React.useSyncExternalStore(
    subscribeTooltipsEnabled,
    readTooltipsEnabledSnapshot,
    getEnabledServerSnapshot,
  );
  const glossaryEnabled = React.useSyncExternalStore(
    subscribeGlossaryEnabled,
    readGlossaryEnabledSnapshot,
    getEnabledServerSnapshot,
  );

  const setTooltipsEnabled = React.useCallback((enabled: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const toggleTooltips = React.useCallback(() => {
    setTooltipsEnabled(!tooltipsEnabled);
  }, [setTooltipsEnabled, tooltipsEnabled]);

  const setGlossaryEnabled = React.useCallback((enabled: boolean) => {
    try {
      window.localStorage.setItem(GLOSSARY_STORAGE_KEY, enabled ? "true" : "false");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(GLOSSARY_CHANGE_EVENT));
  }, []);

  const toggleGlossary = React.useCallback(() => {
    setGlossaryEnabled(!glossaryEnabled);
  }, [setGlossaryEnabled, glossaryEnabled]);

  const value = React.useMemo<TooltipPreferencesContextValue>(
    () => ({
      tooltipsEnabled,
      setTooltipsEnabled,
      toggleTooltips,
      glossaryEnabled,
      setGlossaryEnabled,
      toggleGlossary,
      hoverDelayMs: TOOLTIP_DESKTOP_DELAY_MS,
      longPressMs: TOOLTIP_MOBILE_LONG_PRESS_MS,
    }),
    [
      tooltipsEnabled,
      setTooltipsEnabled,
      toggleTooltips,
      glossaryEnabled,
      setGlossaryEnabled,
      toggleGlossary,
    ],
  );

  return (
    <TooltipPreferencesContext.Provider value={value}>
      <TooltipProvider
        delayDuration={TOOLTIP_DESKTOP_DELAY_MS}
        skipDelayDuration={0}
      >
        {children}
      </TooltipProvider>
    </TooltipPreferencesContext.Provider>
  );
}

export function useTooltipPreferences() {
  return React.useContext(TooltipPreferencesContext);
}
