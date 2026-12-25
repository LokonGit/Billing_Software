"use client";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import type { PrimaryColor, TableDensity, ThemeMode } from "@/types";
import { Switch } from "@/components/ui/Toggle";
import { PRIMARY_COLORS } from "@/constants/options";
import { useTheme } from "@/context/ThemeContext";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { cn } from "@/utils/cn";
import { SettingsSection } from "./SettingsSection";

const THEMES: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System Default", icon: Monitor },
];

/** Miniature of the desktop: title bar, menu bar, a navy panel head and a grid. */
function ThemePreview({ dark }: { dark: boolean }) {
  const c = dark
    ? { bg: "#1a2130", title: "#2c4166", menu: "#22324f", head: "#163076", grid: "#2d4f86", cell: "#111827", cream: "#2c2a1a" }
    : { bg: "#eaf2fb", title: "#b9d3f0", menu: "#dfeaf7", head: "#000080", grid: "#4f82d0", cell: "#ffffff", cream: "#ffffe1" };
  return (
    <div className="h-20 overflow-hidden border border-border-strong" style={{ background: c.bg }}>
      <div className="h-3" style={{ background: c.title }} />
      <div className="h-2.5 border-b border-black/10" style={{ background: c.menu }} />
      <div className="m-1.5 border border-black/20">
        <div className="h-2" style={{ background: c.head }} />
        <div className="h-2" style={{ background: c.grid }} />
        {[0, 1].map((i) => (
          <div key={i} className="flex h-2.5 border-t border-black/10">
            <div className="w-1/3" style={{ background: c.cream }} />
            <div className="flex-1" style={{ background: c.cell }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Theme, colour, navigation and density preferences – applied instantly and persisted locally. */
export function AppearanceSettings() {
  const { mode, setMode } = useTheme();
  const appearance = useSettingsStore((s) => s.appearance);
  const update = useSettingsStore((s) => s.updateAppearance);

  return (
    <div className="space-y-3">
      <SettingsSection title="Theme" description="Applies globally. Saved in this browser (localStorage).">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button key={value} onClick={() => setMode(value)} className={cn("rounded-sm border p-3 text-left transition-all", mode === value ? "border-primary bg-select/40 outline outline-1 outline-primary" : "border-border hover:border-border-strong")}>
              {value === "system" ? (
                <div className="grid grid-cols-2 gap-1"><ThemePreview dark={false} /><ThemePreview dark /></div>
              ) : (
                <ThemePreview dark={value === "dark"} />
              )}
              <span className="mt-2.5 flex items-center justify-between text-[12px] font-medium">
                <span className="inline-flex items-center gap-2"><Icon className="h-4 w-4 text-fg-subtle" />{label}</span>
                {mode === value && <Check className="h-4 w-4 text-primary" />}
              </span>
            </button>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection title="Primary Color" description="Accent used for buttons, links, active navigation and charts.">
        <div className="flex flex-wrap gap-3">
          {(Object.keys(PRIMARY_COLORS) as PrimaryColor[]).map((c) => (
            <button key={c} onClick={() => update({ primaryColor: c })} className="group flex flex-col items-center gap-1.5" aria-label={PRIMARY_COLORS[c].label}>
              <span className={cn("flex h-10 w-10 items-center justify-center border border-border-strong ring-offset-2 ring-offset-surface transition", appearance.primaryColor === c ? "ring-2 ring-fg/60" : "group-hover:scale-105")} style={{ background: PRIMARY_COLORS[c].hex }}>
                {appearance.primaryColor === c && <Check className="h-4 w-4 text-white" />}
              </span>
              <span className="text-[11px] text-fg-muted">{PRIMARY_COLORS[c].label}</span>
            </button>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection title="Menu Bar & Toolbar" description="The menu bar (Transaction, Master, Report, Accessories, Utility) is the main menu. Alt+Q opens it from anywhere.">
        <div className="space-y-3">
          <Switch checked={!appearance.hideToolbar} onChange={(v) => update({ hideToolbar: !v })} label="Show toolbar" description="The row of quick links (Quit, Company, BackUp, Account Ledger…) under the menu bar." />
          <Switch checked={appearance.stickyHeader} onChange={(v) => update({ stickyHeader: v })} label="Keep title, menu and toolbar visible while scrolling" description="Pins the top bars to the window." />
        </div>
      </SettingsSection>

      <SettingsSection title="Table Density" description="Row height for every data table.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(["compact", "comfortable", "spacious"] as TableDensity[]).map((d) => (
            <button key={d} onClick={() => update({ density: d })} className={cn("rounded-sm border p-3 text-left", appearance.density === d ? "border-primary bg-select/40 outline outline-1 outline-primary" : "border-border hover:border-border-strong")}>
              <div className="space-y-1">
                {[0, 1, 2].map((i) => <div key={i} className="border border-border bg-surface-sunken" style={{ height: d === "compact" ? 6 : d === "comfortable" ? 9 : 12 }} />)}
              </div>
              <span className="mt-2.5 block text-[12px] font-medium capitalize">{d}</span>
            </button>
          ))}
        </div>
      </SettingsSection>
    </div>
  );
}
