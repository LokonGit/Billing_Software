import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Category, HsnCode, Item, ItemInput, Party, PartyInput, StockAdjustment, TaxRate, Unit } from "@/types";
import { DEFAULT_CATEGORIES, DEFAULT_TAX_RATES, DEFAULT_UNITS } from "@/constants/defaults";
import { uid } from "@/utils/id";
import { logActivity } from "./useActivityStore";

/**
 * Master data store. Each action is the seam where a future API call goes
 * (e.g. `addItem` → POST /api/items); components never touch storage directly.
 */
interface MasterState {
  items: Item[];
  parties: Party[];
  units: Unit[];
  categories: Category[];
  taxRates: TaxRate[];
  hsnCodes: HsnCode[];
  adjustments: StockAdjustment[];

  addItem: (item: ItemInput) => Item;
  updateItem: (id: string, patch: Partial<Item>) => void;
  deleteItem: (id: string) => void;
  importItems: (items: ItemInput[]) => number;

  addParty: (party: PartyInput) => Party;
  updateParty: (id: string, patch: Partial<Party>) => void;
  deleteParty: (id: string) => void;
  importParties: (parties: PartyInput[]) => number;

  upsertUnit: (unit: Unit) => void;
  deleteUnit: (id: string) => void;
  upsertCategory: (category: Category) => void;
  deleteCategory: (id: string) => void;
  upsertTaxRate: (rate: TaxRate) => void;
  deleteTaxRate: (id: string) => void;
  upsertHsn: (hsn: HsnCode) => void;
  deleteHsn: (id: string) => void;

  addAdjustment: (adj: Omit<StockAdjustment, "id">) => void;
  reset: () => void;
}

export function migratePartyType(t: string): Party["type"] {
  if (t === "Customer") return "Debtor";
  if (t === "Supplier") return "Creditor";
  return t === "Debtor" || t === "Creditor" ? t : "Both";
}

function upsert<T extends { id: string }>(list: T[], entry: T): T[] {
  const exists = list.some((x) => x.id === entry.id);
  return exists ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry];
}

/** A fresh installation: standard units and GST slabs only – no parties, items or stock. */
const initial = () => ({
  items: [] as Item[],
  parties: [] as Party[],
  units: DEFAULT_UNITS,
  categories: DEFAULT_CATEGORIES,
  taxRates: DEFAULT_TAX_RATES,
  hsnCodes: [] as HsnCode[],
  adjustments: [] as StockAdjustment[],
});

export const useMasterStore = create<MasterState>()(
  persist(
    (set) => ({
      ...initial(),

      addItem: (data) => {
        const item = { ...data, openingRate: data.openingRate ?? data.purchasePrice, id: uid("itm"), createdAt: new Date().toISOString() } as Item;
        set((s) => ({ items: [item, ...s.items] }));
        logActivity("item", `Item '${item.name}' added to Item Master`);
        return item;
      },
      updateItem: (id, patch) => {
        set((s) => ({ items: s.items.map((i) => (i.id === id ? ({ ...i, ...patch } as Item) : i)) }));
        logActivity("item", `Item '${patch.name ?? id}' updated`);
      },
      deleteItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      importItems: (rows) => {
        const created = rows.map((r) => ({ ...r, openingRate: r.openingRate ?? r.purchasePrice, id: uid("itm"), createdAt: new Date().toISOString() }) as Item);
        set((s) => ({ items: [...created, ...s.items] }));
        logActivity("item", `${created.length} items imported`);
        return created.length;
      },

      addParty: (data) => {
        const party = { ...data, type: migratePartyType(String(data.type)), id: uid("pty"), createdAt: new Date().toISOString() } as Party;
        set((s) => ({ parties: [party, ...s.parties] }));
        logActivity("party", `Party '${party.name}' added (${party.type})`);
        return party;
      },
      updateParty: (id, patch) => {
        set((s) => ({ parties: s.parties.map((p) => (p.id === id ? ({ ...p, ...patch } as Party) : p)) }));
        logActivity("party", `Party '${patch.name ?? id}' updated`);
      },
      deleteParty: (id) => set((s) => ({ parties: s.parties.filter((p) => p.id !== id) })),
      importParties: (rows) => {
        const created = rows.map((r) => ({ ...r, type: migratePartyType(String(r.type)), id: uid("pty"), createdAt: new Date().toISOString() }) as Party);
        set((s) => ({ parties: [...created, ...s.parties] }));
        logActivity("party", `${created.length} parties imported`);
        return created.length;
      },

      upsertUnit: (unit) => set((s) => ({ units: upsert(s.units, unit) })),
      deleteUnit: (id) => set((s) => ({ units: s.units.filter((u) => u.id !== id) })),
      upsertCategory: (c) => set((s) => ({ categories: upsert(s.categories, c) })),
      deleteCategory: (id) => set((s) => ({ categories: s.categories.filter((c) => c.id !== id) })),
      upsertTaxRate: (r) => set((s) => ({ taxRates: upsert(s.taxRates, r).sort((a, b) => a.rate - b.rate) })),
      deleteTaxRate: (id) => set((s) => ({ taxRates: s.taxRates.filter((r) => r.id !== id) })),
      upsertHsn: (h) => set((s) => ({ hsnCodes: upsert(s.hsnCodes, h) })),
      deleteHsn: (id) => set((s) => ({ hsnCodes: s.hsnCodes.filter((h) => h.id !== id) })),

      addAdjustment: (adj) => {
        set((s) => ({ adjustments: [...s.adjustments, { ...adj, id: uid("adj") }] }));
        logActivity("item", `Stock adjusted by ${adj.quantity > 0 ? "+" : ""}${adj.quantity} – ${adj.reason}`);
      },
      reset: () => set(initial()),
    }),
    {
      name: "billbook-masters",
      version: 2,
      // v1 → v2: party categories renamed to accounting terms; opening stock gets an explicit cost rate.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<MasterState>;
        if (version < 2) {
          state.parties = (state.parties ?? []).map((p) => ({ ...p, type: migratePartyType(String(p.type)) }));
          state.items = (state.items ?? []).map((i) => (i.openingRate === undefined ? { ...i, openingRate: Number(i.purchasePrice) || 0 } : i));
        }
        return state as MasterState;
      },
    },
  ),
);
