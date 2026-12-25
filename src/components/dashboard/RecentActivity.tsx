"use client";
import Link from "next/link";
import { useMemo } from "react";
import { AlertTriangle, CalendarClock, PackageX, Scale, Wallet } from "lucide-react";
import { Amt } from "@/components/common/Amount";
import { useBooks, useStock } from "@/hooks/useBusinessData";
import { useBillStore } from "@/lib/store/useBillStore";
import { addDays, todayISO } from "@/utils/date";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import { MASK } from "./DashboardStats";

/** The latest vouchers posted to the books (any type), newest first. */
export function RecentActivity({ masked, limit = 10 }: { masked: boolean; limit?: number }) {
  const books = useBooks();
  const entries = useMemo(
    () => [...books.journal].filter((e) => e.kind !== "Opening" && e.kind !== "Stock Journal").sort((a, b) => b.date.localeCompare(a.date) || b.seq.localeCompare(a.seq)).slice(0, limit),
    [books, limit],
  );
  const name = (id?: string) => (id ? books.accounts.get(id)?.name : undefined);
  return (
    <div className="card">
      <div className="flex items-center justify-between border-b border-border bg-surface-muted px-2 py-1">
        <h3 className="section-title">Recent vouchers</h3>
        <Link href="/reports/day-book" className="text-xs font-medium text-primary hover:underline">Day Book</Link>
      </div>
      <table className="table-grid">
        <tbody>
          {entries.map((e) => (
            <tr key={`${e.sourceId}|${e.seq}|${e.kind}`}>
              <td className="w-20 whitespace-nowrap text-fg-muted">{formatDate(e.date)}</td>
              <td className="w-24 text-fg-muted">{e.kind}</td>
              <td className="w-28">{e.href ? <Link href={e.href} className="font-medium text-primary hover:underline">{e.voucherNo}</Link> : e.voucherNo}</td>
              <td className="max-w-0 truncate">{name(e.partyId) ?? e.narration}</td>
              <td className="amt w-32">{masked ? <span className="text-fg-subtle">••••</span> : <Amt value={round2(e.postings.reduce((s, p) => s + p.debit, 0))} />}</td>
            </tr>
          ))}
          {entries.length === 0 && <tr><td className="py-6 text-center text-fg-muted">No vouchers yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

/** Exceptions that need attention: overdue bills, payables falling due, stock-outs, overdrawn accounts. */
export function DashboardAlerts({ masked }: { masked: boolean }) {
  const books = useBooks();
  const stock = useStock();
  const drafts = useBillStore((s) => s.bills.filter((b) => b.status === "Draft").length);
  const today = todayISO();
  const a = useMemo(() => {
    let overdueRec = 0, overdueRecN = 0, duePay = 0, duePayN = 0;
    const week = addDays(today, 7);
    for (const d of books.outstanding.docs.values()) {
      if (d.outstanding <= 0.0049) continue;
      if (d.side === "receivable" && d.overdueDays > 0) { overdueRec += d.outstanding; overdueRecN++; }
      if (d.side === "payable" && d.dueDate <= week) { duePay += d.outstanding; duePayN++; }
    }
    const out = [...stock.values()].filter((s) => s.status === "Out of Stock").length;
    const low = [...stock.values()].filter((s) => s.status === "Low Stock").length;
    const overdrawn = [...books.accounts.values()].filter((x) => (x.kind === "bank" || x.kind === "cash") && (books.byAccount.get(x.id) ?? []).reduce((s, p) => s + p.debit - p.credit, 0) < -0.005);
    return { overdueRec: round2(overdueRec), overdueRecN, duePay: round2(duePay), duePayN, out, low, overdrawn, unbalanced: books.unbalanced.length };
  }, [books, stock, today]);
  const v = (n: number) => (masked ? MASK : formatCurrency(n));
  const items = [
    { show: a.overdueRecN > 0, icon: AlertTriangle, tone: "text-red-700 dark:text-red-400", text: `${a.overdueRecN} sales bills overdue`, value: v(a.overdueRec), href: "/reports/debtors" },
    { show: a.duePayN > 0, icon: CalendarClock, tone: "text-amber-700 dark:text-amber-400", text: `${a.duePayN} purchase bills due within 7 days`, value: v(a.duePay), href: "/reports/creditors" },
    { show: a.out + a.low > 0, icon: PackageX, tone: "text-amber-700 dark:text-amber-400", text: `${a.out} items out of stock, ${a.low} below minimum`, value: "", href: "/reports/stock" },
    ...a.overdrawn.map((x) => ({ show: true, icon: Wallet, tone: "text-red-700 dark:text-red-400", text: `${x.name} has a credit (negative) balance`, value: "", href: x.href })),
    { show: a.unbalanced > 0, icon: Scale, tone: "text-red-700 dark:text-red-400", text: `${a.unbalanced} entries do not balance`, value: "", href: "/reports/trial-balance" },
    { show: drafts > 0, icon: CalendarClock, tone: "text-fg-muted", text: `${drafts} draft bills not yet posted`, value: "", href: "/bills" },
  ].filter((x) => x.show);
  return (
    <div className="card">
      <div className="border-b border-border bg-surface-muted px-2 py-1"><h3 className="section-title">Needs attention</h3></div>
      {items.length === 0 ? (
        <p className="px-3 py-4 text-[12px] text-fg-muted">Nothing pending. All bills are within terms and stock is above minimum levels.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((x) => (
            <li key={x.text}>
              <Link href={x.href} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-muted">
                <x.icon className={cn("h-4 w-4 shrink-0", x.tone)} />
                <span className="flex-1 text-[12px]">{x.text}</span>
                {x.value && <span className="text-[12px] font-medium tabular-nums">{x.value}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
