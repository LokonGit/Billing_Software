"use client";
import { useMemo } from "react";
import { getBooks } from "@/lib/books";
import { stockSummaries } from "@/lib/inventory";
import type { Books } from "@/lib/ledger";
import { outstandingRows } from "@/lib/outstanding";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useBillStore } from "@/lib/store/useBillStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";

/** The centralised books (journal, valuation, bill-wise outstanding) – rebuilt when any source changes. */
export function useBooks(): Books {
  const bills = useBillStore((s) => s.bills);
  const vouchers = useVoucherStore((s) => s.vouchers);
  const items = useMasterStore((s) => s.items);
  const parties = useMasterStore((s) => s.parties);
  const adjustments = useMasterStore((s) => s.adjustments);
  const ledgers = useAccountStore((s) => s.ledgers);
  const banks = useAccountStore((s) => s.banks);
  const companyState = useSettingsStore((s) => s.general.state);
  const accounting = useSettingsStore((s) => s.accounting);
  return useMemo(
    () => getBooks({ bills, vouchers, items, parties, adjustments, ledgers, banks, companyState, accounting }),
    [bills, vouchers, items, parties, adjustments, ledgers, banks, companyState, accounting],
  );
}

/** Live stock levels and values (at cost) derived from the valuation engine. */
export function useStock(asOf?: string) {
  const books = useBooks();
  const items = useMasterStore((s) => s.items);
  return useMemo(() => stockSummaries(items, books.valuation, asOf), [items, books, asOf]);
}

/** Bill-wise pending receivables & payables. */
export function useOutstanding() {
  const books = useBooks();
  const parties = useMasterStore((s) => s.parties);
  return useMemo(() => outstandingRows(books.outstanding, parties), [books, parties]);
}

/** Net balance of every party (positive = Dr / receivable). Equals the party ledger closing balance. */
export function usePartyBalances(): Map<string, number> {
  const books = useBooks();
  return useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, p] of books.outstanding.positions) map.set(id, p.net);
    return map;
  }, [books]);
}
