"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Amt } from "@/components/common/Amount";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import { AGING_BUCKETS, agingBucket, type DocSide } from "@/lib/outstanding";
import { addDays, todayISO } from "@/utils/date";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import { MASK } from "./DashboardStats";

const BUCKET_LABEL: Record<string, string> = { Current: "Not due", "1-30": "1–30 days", "31-60": "31–60 days", "61-90": "61–90 days", "90+": "Over 90 days" };

/**
 * Receivables (side = receivable) or payables (side = payable) at a glance: ageing, the parties
 * with the largest balances and bills falling due. Everything links to the full report.
 */
export function OutstandingPanel({ side, masked }: { side: DocSide; masked: boolean }) {
  const books = useBooks();
  const today = todayISO();
  const isRec = side === "receivable";
  const data = useMemo(() => {
    const buckets = Object.fromEntries(AGING_BUCKETS.map((b) => [b, 0])) as Record<string, number>;
    const parties = new Map<string, { id: string; name: string; amount: number; overdue: number; bills: number }>();
    const dueSoon: { id: string; party: string; number: string; href?: string; due: string; amount: number }[] = [];
    let total = 0;
    for (const d of books.outstanding.docs.values()) {
      if (d.side !== side || d.outstanding <= 0.0049) continue;
      total += d.outstanding;
      buckets[agingBucket(d.overdueDays)] += d.outstanding;
      const p = parties.get(d.partyId) ?? { id: d.partyId, name: d.partyName, amount: 0, overdue: 0, bills: 0 };
      p.amount += d.outstanding;
      p.bills++;
      if (d.overdueDays > 0) p.overdue += d.outstanding;
      parties.set(d.partyId, p);
      if (d.dueDate >= today && d.dueDate <= addDays(today, 7)) dueSoon.push({ id: d.docId, party: d.partyName, number: d.number, href: d.href, due: d.dueDate, amount: d.outstanding });
    }
    let advances = 0;
    for (const pos of books.outstanding.positions.values()) advances += isRec ? pos.advanceReceived : pos.advancePaid;
    return {
      total: round2(total), advances: round2(advances), buckets,
      top: [...parties.values()].sort((a, b) => b.amount - a.amount).slice(0, 8),
      partyCount: parties.size,
      dueSoon: dueSoon.sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8),
    };
  }, [books, side, today, isRec]);
  const v = (n: number) => (masked ? MASK : formatCurrency(n));
  const report = isRec ? "/reports/debtors" : "/reports/creditors";

  return (
    <div className="space-y-3">
      <SummaryStrip
        items={[
          { label: isRec ? "Total receivable" : "Total payable", value: v(data.total), hint: `${data.partyCount} parties`, href: report },
          ...AGING_BUCKETS.map((b) => ({ label: BUCKET_LABEL[b], value: v(round2(data.buckets[b])), href: report, tone: (b === "90+" && data.buckets[b] > 0 && !masked ? "negative" : "default") as "negative" | "default" })),
          { label: isRec ? "Advances received" : "Advances paid", value: v(data.advances), hint: "unadjusted, on account" },
        ]}
      />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-5">
        <div className="card xl:col-span-3">
          <div className="flex items-center justify-between border-b border-border bg-surface-muted px-2 py-1">
            <h3 className="section-title">{isRec ? "Largest debtor balances" : "Largest creditor balances"}</h3>
            <Link href={report} className="text-xs font-medium text-primary hover:underline">Full report</Link>
          </div>
          <table className="table-grid">
            <thead><tr><th>Party</th><th className="w-16 text-right">Bills</th><th className="w-32 text-right">Overdue</th><th className="w-32 text-right">Pending</th><th className="w-20"></th></tr></thead>
            <tbody>
              {data.top.map((p) => (
                <tr key={p.id}>
                  <td><Link href={`/masters/parties/${p.id}?tab=outstanding`} className="font-medium hover:text-primary hover:underline">{p.name}</Link></td>
                  <td className="amt">{p.bills}</td>
                  <td className={cn("amt", p.overdue > 0 && !masked && "text-red-700 dark:text-red-400")}>{masked ? "••••" : <Amt value={round2(p.overdue)} blankZero />}</td>
                  <td className="amt font-medium">{masked ? "••••" : <Amt value={round2(p.amount)} />}</td>
                  <td className="text-right"><Link href={`/vouchers/${isRec ? "receipt" : "payment"}/new?party=${p.id}`} className="text-xs font-medium text-primary hover:underline">{isRec ? "Receive" : "Pay"}</Link></td>
                </tr>
              ))}
              {data.top.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-fg-muted">Nothing outstanding.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card xl:col-span-2">
          <div className="border-b border-border bg-surface-muted px-2 py-1"><h3 className="section-title">Falling due in 7 days</h3></div>
          <table className="table-grid">
            <tbody>
              {data.dueSoon.map((d) => (
                <tr key={d.id}>
                  <td className="w-20 whitespace-nowrap text-fg-muted">{formatDate(d.due)}</td>
                  <td>{d.href ? <Link href={d.href} className="font-medium text-primary hover:underline">{d.number}</Link> : d.number}<span className="block max-w-[12rem] truncate text-[11px] text-fg-muted">{d.party}</span></td>
                  <td className="amt">{masked ? "••••" : <Amt value={d.amount} />}</td>
                </tr>
              ))}
              {data.dueSoon.length === 0 && <tr><td className="py-6 text-center text-fg-muted">No bills due in the next 7 days.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
