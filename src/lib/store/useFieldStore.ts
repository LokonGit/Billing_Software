import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FieldConfig, FieldConfigMap, FieldModule } from "@/types";
import { DEFAULT_FIELD_CONFIG } from "@/constants/fieldDefaults";
import { logActivity } from "./useActivityStore";

/** Central registry of dynamic field configuration for every customizable module. */
interface FieldState {
  config: FieldConfigMap;
  addField: (module: FieldModule, field: Omit<FieldConfig, "order">) => void;
  updateField: (module: FieldModule, id: string, patch: Partial<FieldConfig>) => void;
  removeField: (module: FieldModule, id: string) => void;
  moveField: (module: FieldModule, id: string, direction: -1 | 1) => void;
  reorder: (module: FieldModule, orderedIds: string[]) => void;
  resetModule: (module: FieldModule) => void;
  resetAll: () => void;
}

const normalize = (fields: FieldConfig[]) => [...fields].sort((a, b) => a.order - b.order).map((f, i) => ({ ...f, order: i + 1 }));

export const useFieldStore = create<FieldState>()(
  persist(
    (set) => ({
      config: DEFAULT_FIELD_CONFIG,
      addField: (module, field) => {
        set((s) => ({ config: { ...s.config, [module]: normalize([...s.config[module], { ...field, order: s.config[module].length + 1 }]) } }));
        logActivity("settings", `Field '${field.label}' added to ${module}`);
      },
      updateField: (module, id, patch) =>
        set((s) => ({ config: { ...s.config, [module]: s.config[module].map((f) => (f.id === id ? { ...f, ...patch } : f)) } })),
      removeField: (module, id) => {
        set((s) => ({ config: { ...s.config, [module]: normalize(s.config[module].filter((f) => f.id !== id)) } }));
        logActivity("settings", `Field removed from ${module}`);
      },
      moveField: (module, id, direction) =>
        set((s) => {
          const list = normalize(s.config[module]);
          const idx = list.findIndex((f) => f.id === id);
          const target = idx + direction;
          if (idx < 0 || target < 0 || target >= list.length) return s;
          [list[idx], list[target]] = [list[target], list[idx]];
          return { config: { ...s.config, [module]: list.map((f, i) => ({ ...f, order: i + 1 })) } };
        }),
      reorder: (module, ids) =>
        set((s) => {
          const map = new Map(s.config[module].map((f) => [f.id, f]));
          const list = ids.map((id) => map.get(id)).filter(Boolean) as FieldConfig[];
          return { config: { ...s.config, [module]: list.map((f, i) => ({ ...f, order: i + 1 })) } };
        }),
      resetModule: (module) => set((s) => ({ config: { ...s.config, [module]: DEFAULT_FIELD_CONFIG[module] } })),
      resetAll: () => set({ config: DEFAULT_FIELD_CONFIG }),
    }),
    {
      name: "billbook-fields",
      version: 2,
      // v1 → v2: party categories use accounting terms; new system fields are added. Custom fields and order are kept.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<FieldState>;
        if (version < 2 && state.config) {
          const config = { ...state.config } as FieldConfigMap;
          config.party = config.party.map((f) =>
            f.key === "type" ? { ...f, label: "Party Category", options: ["Debtor", "Creditor", "Both"], defaultValue: "Debtor", helpText: "Debtor = sales party · Creditor = purchase party" } : f,
          );
          for (const module of Object.keys(DEFAULT_FIELD_CONFIG) as FieldModule[]) {
            const have = new Set((config[module] ?? []).map((f) => f.key));
            const missing = DEFAULT_FIELD_CONFIG[module].filter((f) => f.system && !have.has(f.key));
            if (missing.length) config[module] = normalize([...(config[module] ?? []), ...missing.map((f, i) => ({ ...f, order: (config[module]?.length ?? 0) + i + 1 }))]);
          }
          state.config = config;
        }
        return state as FieldState;
      },
    },
  ),
);
