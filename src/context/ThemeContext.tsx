"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ThemeMode } from "@/types";
import { PRIMARY_COLORS } from "@/constants/options";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

const STORAGE_KEY = "billbook-theme";

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
  /** Hex of the active primary colour for charts. */
  primaryHex: string;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Inline script that applies the theme before first paint (prevents flashing). */
export const themeInitScript = `(function(){try{var m=localStorage.getItem('${STORAGE_KEY}')||'light';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

function hexToChannels(hex: string): string {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");
  const [systemDark, setSystemDark] = useState(false);
  const primary = useSettingsStore((s) => s.appearance.primaryColor);
  const density = useSettingsStore((s) => s.appearance.density);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
    if (saved) setModeState(saved);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolved: "light" | "dark" = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    const p = PRIMARY_COLORS[primary] ?? PRIMARY_COLORS.indigo;
    root.style.setProperty("--primary", resolved === "dark" ? hexToChannels(p.hexDark) : p.base);
    root.style.setProperty("--primary-hover", resolved === "dark" ? hexToChannels(p.hexDark) : p.hover);
    root.style.setProperty("--primary-soft", resolved === "dark" ? p.softDark : p.soft);
    root.dataset.density = density;
  }, [resolved, primary, density]);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    localStorage.setItem(STORAGE_KEY, m);
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const p = PRIMARY_COLORS[primary] ?? PRIMARY_COLORS.indigo;
    return {
      mode,
      resolved,
      setMode,
      toggle: () => setMode(resolved === "dark" ? "light" : "dark"),
      primaryHex: resolved === "dark" ? p.hexDark : p.hex,
    };
  }, [mode, resolved, setMode, primary]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
