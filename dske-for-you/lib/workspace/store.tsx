import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";

import type { Language } from "./data";

// Device-only preferences. Everything that involves money, sessions or orders lives on the server.
const STORAGE_KEY = "dske-preferences-v2";
type Prefs = { language: Language; kitchenMuted: boolean };
const DEFAULT_PREFS: Prefs = { language: "ar", kitchenMuted: false };

interface WorkspaceContextValue extends Prefs {
  hydrated: boolean;
  isRTL: boolean;
  toggleLanguage: () => void;
  setKitchenMuted: (muted: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: PropsWithChildren) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const saved = JSON.parse(raw) as Partial<Prefs>;
        setPrefs({ language: saved.language === "en" ? "en" : "ar", kitchenMuted: saved.kitchenMuted === true });
      })
      .catch(() => undefined) // unreadable preferences fall back to Arabic defaults
      .finally(() => mounted && setHydrated(true));
    return () => {
      mounted = false;
    };
  }, []);

  const save = useCallback((next: Prefs) => {
    setPrefs(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = prefs.language;
    document.documentElement.dir = prefs.language === "ar" ? "rtl" : "ltr";
  }, [prefs.language]);

  const value = useMemo<WorkspaceContextValue>(() => ({
    ...prefs,
    hydrated,
    isRTL: prefs.language === "ar",
    toggleLanguage: () => save({ ...prefs, language: prefs.language === "ar" ? "en" : "ar" }),
    setKitchenMuted: (kitchenMuted) => save({ ...prefs, kitchenMuted }),
  }), [hydrated, prefs, save]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
