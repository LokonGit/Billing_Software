import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Bill, BillType, Payment } from "@/types";
import { BILL_TYPES } from "@/constants/bills";
import { deriveStatus } from "../billing";
import { financialYear, todayISO } from "@/utils/date";
import { formatCurrency, round2 } from "@/utils/format";
import { uid } from "@/utils/id";
import { logActivity } from "./useActivityStore";
import { useSettingsStore } from "./useSettingsStore";

interface BillState {
  bills: Bill[];
  counters: Record<BillType, number>;
  /** Preview of the next number without consuming it. */
  peekNumber: (type: BillType) => string;
  saveBill: (bill: Omit<Bill, "id" | "createdAt" | "updatedAt"> & { id?: string }) => Bill;
  deleteBill: (id: string) => void;
  cancelBill: (id: string) => void;
  addPayment: (id: string, payment: Omit<Payment, "id">) => void;
  reset: () => void;
}

function formatNumber(type: BillType, seq: number): string {
  const { bill, general } = useSettingsStore.getState();
  const fy = bill.includeFinancialYear ? `${financialYear(todayISO(), general.financialYearStart).label}/` : "";
  return `${bill.prefixes[type]}${fy}${String(seq).padStart(bill.padding, "0")}`;
}

const initial = () => ({
  bills: [] as Bill[],
  counters: { sales: 0, purchase: 0, "sales-return": 0, "purchase-return": 0 } as Record<BillType, number>,
});

export const useBillStore = create<BillState>()(
  persist(
    (set, get) => ({
      ...initial(),
      peekNumber: (type) => formatNumber(type, get().counters[type] + 1),
      saveBill: (data) => {
        const now = new Date().toISOString();
        const existing = data.id ? get().bills.find((b) => b.id === data.id) : undefined;
        if (existing) {
          const updated: Bill = { ...existing, ...data, id: existing.id, updatedAt: now } as Bill;
          set((s) => ({ bills: s.bills.map((b) => (b.id === existing.id ? updated : b)) }));
          logActivity("bill", `${BILL_TYPES[updated.type].label} ${updated.number} updated`);
          return updated;
        }
        const counters = { ...get().counters, [data.type]: get().counters[data.type] + 1 };
        const bill: Bill = { ...data, id: uid("bil"), createdAt: now, updatedAt: now } as Bill;
        set((s) => ({ bills: [...s.bills, bill], counters }));
        logActivity("bill", `${BILL_TYPES[bill.type].label} ${bill.number} ${bill.status === "Draft" ? "saved as draft" : "created"} for ${bill.partyName} – ${formatCurrency(bill.totals.grandTotal)}`);
        return bill;
      },
      deleteBill: (id) => set((s) => ({ bills: s.bills.filter((b) => b.id !== id) })),
      cancelBill: (id) => {
        set((s) => ({ bills: s.bills.map((b) => (b.id === id ? { ...b, status: "Cancelled", updatedAt: new Date().toISOString() } : b)) }));
        const b = get().bills.find((x) => x.id === id);
        if (b) logActivity("bill", `${BILL_TYPES[b.type].label} ${b.number} cancelled`);
      },
      addPayment: (id, payment) => {
        set((s) => ({
          bills: s.bills.map((b) => {
            if (b.id !== id) return b;
            const payments = [...b.payments, { ...payment, id: uid("pay") }];
            const paid = round2(payments.reduce((sum, p) => sum + p.amount, 0));
            const totals = { ...b.totals, paid, balance: round2(b.totals.grandTotal - paid) };
            return { ...b, payments, totals, status: deriveStatus(totals, false), updatedAt: new Date().toISOString() };
          }),
        }));
        const b = get().bills.find((x) => x.id === id);
        if (b) logActivity("payment", `${BILL_TYPES[b.type].direction === "receivable" ? "Receipt" : "Payment"} of ${formatCurrency(payment.amount)} recorded against ${b.number}`);
      },
      reset: () => set(initial()),
    }),
    {
      name: "billbook-bills",
      version: 2,
      // v1 seed data could contain duplicate bill ids. Keep every stored bill and give duplicates a
      // fresh id instead of discarding the user's data; only an empty store is re-seeded.
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<BillState>;
        if (!Array.isArray(p.bills) || p.bills.length === 0) return initial() as unknown as BillState;
        const seen = new Set<string>();
        const bills = p.bills.map((b) => {
          if (!seen.has(b.id)) { seen.add(b.id); return b; }
          const id = uid("bil");
          seen.add(id);
          return { ...b, id };
        });
        const counters = p.counters ?? { sales: 0, purchase: 0, "sales-return": 0, "purchase-return": 0 };
        for (const t of Object.keys(counters) as BillType[]) counters[t] = Math.max(counters[t] ?? 0, bills.filter((b) => b.type === t).length);
        return { ...p, bills, counters } as BillState;
      },
    },
  ),
);
