import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Voucher, VoucherType } from "@/types";
import { VOUCHER_TYPES } from "@/constants/accounts";
import { financialYear, todayISO } from "@/utils/date";
import { formatCurrency } from "@/utils/format";
import { uid } from "@/utils/id";
import { logActivity } from "./useActivityStore";
import { useSettingsStore } from "./useSettingsStore";

/**
 * Receipt, Payment, Contra and Journal vouchers. Validation and cross-store effects
 * (e.g. bill-wise allocation limits) live in lib/store/transactions.ts – components
 * should call those functions rather than these primitive actions.
 */
interface VoucherState {
  vouchers: Voucher[];
  counters: Record<VoucherType, number>;
  peekNumber: (type: VoucherType) => string;
  /** Primitive upsert – no validation. Use `saveVoucher` from transactions.ts. */
  putVoucher: (voucher: Omit<Voucher, "id" | "createdAt" | "updatedAt" | "number"> & { id?: string; number?: string }) => Voucher;
  setStatus: (id: string, status: Voucher["status"]) => void;
  removeVoucher: (id: string) => void;
  /** Replaces allocations of several vouchers at once (used when bills are cancelled). */
  replaceAllocations: (changes: { id: string; allocations: Voucher["allocations"] }[]) => void;
  reset: () => void;
}

function formatNumber(type: VoucherType, seq: number): string {
  const { accounting, bill, general } = useSettingsStore.getState();
  const prefix = accounting?.voucherPrefixes?.[type] ?? `${VOUCHER_TYPES[type].short.slice(0, 2).toUpperCase()}V-`;
  const fy = bill.includeFinancialYear ? `${financialYear(todayISO(), general.financialYearStart).label}/` : "";
  return `${prefix}${fy}${String(seq).padStart(bill.padding, "0")}`;
}

const EMPTY_COUNTERS: Record<VoucherType, number> = { receipt: 0, payment: 0, contra: 0, journal: 0 };

const initial = () => ({ vouchers: [] as Voucher[], counters: { ...EMPTY_COUNTERS } });

export const useVoucherStore = create<VoucherState>()(
  persist(
    (set, get) => ({
      ...initial(),
      peekNumber: (type) => formatNumber(type, (get().counters[type] ?? 0) + 1),
      putVoucher: (data) => {
        const now = new Date().toISOString();
        const existing = data.id ? get().vouchers.find((v) => v.id === data.id) : undefined;
        if (existing) {
          const updated: Voucher = { ...existing, ...data, id: existing.id, number: data.number || existing.number, updatedAt: now } as Voucher;
          set((s) => ({ vouchers: s.vouchers.map((v) => (v.id === existing.id ? updated : v)) }));
          logActivity("payment", `${VOUCHER_TYPES[updated.type].label} ${updated.number} altered`);
          return updated;
        }
        const seq = (get().counters[data.type] ?? 0) + 1;
        const voucher: Voucher = { ...data, id: uid("vch"), number: data.number || formatNumber(data.type, seq), createdAt: now, updatedAt: now } as Voucher;
        set((s) => ({ vouchers: [...s.vouchers, voucher], counters: { ...s.counters, [data.type]: seq } }));
        logActivity("payment", `${VOUCHER_TYPES[voucher.type].label} ${voucher.number}${voucher.partyName ? ` – ${voucher.partyName}` : ""} – ${formatCurrency(voucher.amount || voucher.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0))}`);
        return voucher;
      },
      setStatus: (id, status) => {
        set((s) => ({ vouchers: s.vouchers.map((v) => (v.id === id ? { ...v, status, updatedAt: new Date().toISOString() } : v)) }));
        const v = get().vouchers.find((x) => x.id === id);
        if (v) logActivity("payment", `${VOUCHER_TYPES[v.type].label} ${v.number} ${status === "Cancelled" ? "cancelled" : "restored"}`);
      },
      removeVoucher: (id) => {
        const v = get().vouchers.find((x) => x.id === id);
        set((s) => ({ vouchers: s.vouchers.filter((x) => x.id !== id) }));
        if (v) logActivity("payment", `${VOUCHER_TYPES[v.type].label} ${v.number} deleted`);
      },
      replaceAllocations: (changes) => {
        const map = new Map(changes.map((c) => [c.id, c.allocations]));
        set((s) => ({ vouchers: s.vouchers.map((v) => (map.has(v.id) ? { ...v, allocations: map.get(v.id)!, updatedAt: new Date().toISOString() } : v)) }));
      },
      reset: () => set(initial()),
    }),
    { name: "billbook-vouchers", version: 1 },
  ),
);
