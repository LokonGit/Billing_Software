"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Amt, DrCr } from "@/components/common/Amount";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance, moneyAccounts } from "@/lib/ledger";
import { addDays, todayISO } from "@/utils/date";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { MASK } from "./DashboardStats";

/** Cash and bank position: balance of each account, last-30-day movement and recent entries. */
export function CashBankPanel({ masked }: { masked: boolean }) {
  const books = useBooks();
  const today = todayISO();
  const from = addDays(today, -29);
  const data = useMemo(() => {
    const accounts = moneyAccounts(books).map((a) => ({ ...a, period: accountBalance(books, a.id, from, today) }));
    const ids = new Set(accounts.map((a) => a.id));
    const recent = books.postings
      .filter((p) => ids.has(p.account) && p.kind !== "Opening")
      .sort((a, b) => b.date.localeCompare(a.date) || b.seq.localeCompare(a.seq))
      .slice(0, 10);
    return { accounts, recent };
  }, [books, from, today]);
  const total = (f: (a: (typeof data.accounts)[number]) => number) => round2(data.accounts.reduce((s, a) => s + f(a), 0));
  const cash = total((a) => (a.kind === "cash" ? a.balance : 0));
  const bank = total((a) => (a.kind === "bank" ? a.balance : 0));
  const v = (n: number) => (masked ? MASK : formatCurrency(n));
  const name = (id: string) => books.accounts.get(id)?.name ?? id;

  return (
    <div className="space-y-3">
      <SummaryStrip
        items={[
          { label: "Cash-in-hand", value: v(cash), href: "/reports/cash-book" },
          { label: "Bank balances", value: v(bank), hint: `${data.accounts.filter((a) => a.kind === "bank").length} accounts`, href: "/banking" },
          { label: "Received (30 days)", value: v(total((a) => a.period.debit)), hint: "incl. transfers in" },
          { label: "Paid (30 days)", value: v(total((a) => a.period.credit)), hint: "incl. transfers out" },
        ]}
      />
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between border-b border-border bg-surface-muted px-2 py-1">
            <h3 className="section-title">Accounts</h3>
            <Link href="/banking" className="text-xs font-medium text-primary hover:underline">Banking</Link>
          </div>
          <table className="table-grid">
            <thead><tr><th>Account</th><th className="w-32 text-right">In (30d)</th><th className="w-32 text-right">Out (30d)</th><th className="w-36 text-right">Balance</th></tr></thead>
            <tbody>
              {data.accounts.map((a) => (
                <tr key={a.id}>
                  <td><Link href={a.kind === "cash" ? "/reports/cash-book" : `/banking/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.name}</Link></td>
                  <td className="amt">{masked ? "••••" : <Amt value={a.period.debit} blankZero />}</td>
                  <td className="amt">{masked ? "••••" : <Amt value={a.period.credit} blankZero />}</td>
                  <td className="amt font-medium">{masked ? "••••" : <DrCr value={a.balance} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="border-b border-border bg-surface-muted px-2 py-1"><h3 className="section-title">Latest cash &amp; bank entries</h3></div>
          <table className="table-grid">
            <tbody>
              {data.recent.map((p) => (
                <tr key={p.id}>
                  <td className="w-20 whitespace-nowrap text-fg-muted">{formatDate(p.date)}</td>
                  <td>{p.href ? <Link href={p.href} className="font-medium text-primary hover:underline">{p.voucherNo}</Link> : p.voucherNo}<span className="block max-w-[14rem] truncate text-[11px] text-fg-muted">{name(p.account)} · {p.kind}</span></td>
                  <td className="amt w-32">{masked ? "••••" : p.debit ? <span><Amt value={p.debit} /> <span className="text-[11px] text-fg-muted">In</span></span> : <span><Amt value={p.credit} /> <span className="text-[11px] text-fg-muted">Out</span></span>}</td>
                </tr>
              ))}
              {data.recent.length === 0 && <tr><td className="py-6 text-center text-fg-muted">No cash or bank entries yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
