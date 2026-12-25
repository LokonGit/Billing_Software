import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizeCombo, SHORTCUTS, SHORTCUT_MAP, type ShortcutDef } from "@/constants/shortcuts";

/**
 * User overrides of the default keyboard shortcuts. Only changed bindings are stored, so
 * new shortcuts added in future versions appear automatically with their defaults.
 * An empty string means the shortcut is disabled.
 */
interface ShortcutState {
  overrides: Record<string, string>;
  setBinding: (id: string, keys: string) => void;
  resetOne: (id: string) => void;
  resetAll: () => void;
}

export const useShortcutStore = create<ShortcutState>()(
  persist(
    (set) => ({
      overrides: {},
      setBinding: (id, keys) =>
        set((s) => {
          const def = SHORTCUT_MAP.get(id);
          const next = { ...s.overrides };
          const norm = keys ? normalizeCombo(keys) : "";
          if (def && norm === def.keys) delete next[id];
          else next[id] = norm;
          return { overrides: next };
        }),
      resetOne: (id) =>
        set((s) => {
          const next = { ...s.overrides };
          delete next[id];
          return { overrides: next };
        }),
      resetAll: () => set({ overrides: {} }),
    }),
    {
      name: "billbook-shortcuts",
      version: 1,
      // Drop overrides for shortcuts that no longer exist.
      merge: (persisted, current) => {
        const p = (persisted as Partial<ShortcutState>) ?? {};
        const overrides = Object.fromEntries(Object.entries(p.overrides ?? {}).filter(([id]) => SHORTCUT_MAP.has(id)));
        return { ...current, overrides };
      },
    },
  ),
);

export function effectiveBindings(overrides: Record<string, string>): (ShortcutDef & { default: string })[] {
  return SHORTCUTS.map((s) => ({ ...s, default: s.keys, keys: s.id in overrides ? overrides[s.id] : s.keys }));
}

/** Map of shortcut id → ids it collides with (same keys; context shortcuts may shadow each other only within forms). */
export function findConflicts(overrides: Record<string, string>): Map<string, string[]> {
  const list = effectiveBindings(overrides).filter((s) => s.keys);
  const byKeys = new Map<string, string[]>();
  for (const s of list) byKeys.set(s.keys, [...(byKeys.get(s.keys) ?? []), s.id]);
  const out = new Map<string, string[]>();
  for (const ids of byKeys.values()) {
    if (ids.length < 2) continue;
    for (const id of ids) out.set(id, ids.filter((x) => x !== id));
  }
  return out;
}
