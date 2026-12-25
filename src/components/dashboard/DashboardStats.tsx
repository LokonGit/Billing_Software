"use client";
import { useMemo } from "react";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import type { Books } from "@/lib/ledger";
import { postedBills } from "@/lib/reports";
import { useBillStore } from "@/lib/store/useBillStore";
import { todayISO } from "@/utils/date";
import { formatCurrency, round2 } from "@/utils/format";

export const MASK = "₹ ••••••";

/** Money received / paid through cash & bank accounts between two dates (from the journal). */
export function moneyFlow(books: Books, from: string, to: string) {
  let inflow = 0;
  let outflow = 0;
  for (const e of books.journal) {
    if (e.date < from || e.date > to || e.kind === "Contra" || e.kind === "Opening") continue;
    for (const p of e.postings) {
      const kind = books.accounts.get(p.account)?.kind;
      if (kind !== "bank" && kind !== "cash") continue;
      inflow += p.debit;
      outflow += p.credit;
    }
  }
  return { inflow: round2(inflow), outflow: round2(outflow) };
}

/** Key figures of the current month – each opens the register it comes from. */
export function DashboardStats({ masked }: { masked: boolean }) {
  const books = useBooks();
  const bills = useBillStore((s) => s.bills);
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;
  const f = useMemo(() => {
    const net = (types: [string, string], from: string) => {
      const list = postedBills(bills, types as never, from, today);
      return round2(list.reduce((s, b) => s + (b.type === types[0] ? 1 : -1) * b.totals.grandTotal, 0));
    };
    const flow = moneyFlow(books, monthStart, today);
    return {
      todaySales: net(["sales", "sales-return"], today),
      todayCount: postedBills(bills, ["sales"], today, today).length,
      sales: net(["sales", "sales-return"], monthStart),
      purchases: net(["purchase", "purchase-return"], monthStart),
      ...flow,
    };
  }, [bills, books, today, monthStart]);
  const v = (n: number) => (masked ? MASK : formatCurrency(n));
  return (
    <SummaryStrip
      items={[
        { label: "Sales today", value: v(f.todaySales), hint: `${f.todayCount} invoice${f.todayCount === 1 ? "" : "s"}`, href: "/reports/sales" },
        { label: "Sales this month", value: v(f.sales), hint: "net of credit notes, incl. GST", href: "/reports/sales" },
        { label: "Purchases this month", value: v(f.purchases), hint: "net of debit notes, incl. GST", href: "/reports/purchase" },
        { label: "Money received (MTD)", value: v(f.inflow), hint: "cash & bank", href: "/reports/receipts", tone: masked ? "default" : "positive" },
        { label: "Money paid (MTD)", value: v(f.outflow), hint: "cash & bank", href: "/reports/payments" },
      ]}
    />
  );
}
