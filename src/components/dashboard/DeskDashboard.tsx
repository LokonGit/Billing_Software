"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import { ChartTooltip } from "@/components/common/ChartCard";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { downloadBackup, lastBackupAt } from "@/lib/backup";
import type { Books } from "@/lib/ledger";
import { postedBills } from "@/lib/reports";
import { useBillStore } from "@/lib/store/useBillStore";
import type { Bill } from "@/types";
import { cn } from "@/utils/cn";
import { financialYear, lastMonths, monthKey, monthLabel, todayISO } from "@/utils/date";
import { formatCompact, formatCurrency, formatDate, formatNumber, round2 } from "@/utils/format";
import { MASK, moneyFlow } from "./DashboardStats";

export type Period = "today" | "month" | "fy";
export type TxnFilter = "all" | "trade" | "money" | "other";

interface Row {
  key: string;
  label: string;
  group: Exclude<TxnFilter, "all">;
  count: number;
  qty: number;
  amount: number;
  href: string;
}

/**
 * Transaction summary for the period, derived from posted bills and the journal:
 * bills by type (with quantity), receipts / payments split into bank and cash,
 * contra and journal vouchers.
 */
export function transactionSummary(bills: Bill[], books: Books, from: string, to: string): Row[] {
  const rows = new Map<string, Row>();
  const add = (key: string, label: string, group: Row["group"], href: string, amount: number, qty = 0) => {
    const r = rows.get(key) ?? { key, label, group, count: 0, qty: 0, amount: 0, href };
    r.count += 1;
    r.qty += qty;
    r.amount += amount;
    rows.set(key, r);
  };
  const BILL: Record<string, [string, string]> = {
    sales: ["Sales", "/reports/sales"],
    purchase: ["Purchase", "/reports/purchase"],
    "sales-return": ["Sales Return (Credit Note)", "/bills/sales-return"],
    "purchase-return": ["Purchase Return (Debit Note)", "/bills/purchase-return"],
  };
  for (const b of postedBills(bills, undefined, from, to)) {
    const [label, href] = BILL[b.type];
    add(b.type, label, "trade", href, b.totals.grandTotal, b.lines.reduce((s, i) => s + (Number(i.qty) || 0), 0));
  }
  for (const e of books.journal) {
    if (e.date < from || e.date > to) continue;
    if (e.kind === "Receipt" || e.kind === "Payment") {
      const recv = e.kind === "Receipt";
      let bank = 0, cash = 0;
      for (const p of e.postings) {
        const k = books.accounts.get(p.account)?.kind;
        const v = recv ? p.debit : p.credit;
        if (k === "bank") bank += v;
        else if (k === "cash") cash += v;
      }
      if (bank > 0) add(recv ? "bank-receipt" : "bank-payment", recv ? "Bank Receipt" : "Bank Payment", "money", recv ? "/reports/receipts" : "/reports/payments", bank);
      if (cash > 0) add(recv ? "cash-receipt" : "cash-paid", recv ? "Cash Received" : "Cash Paid", "money", recv ? "/reports/receipts" : "/reports/payments", cash);
    } else if (e.kind === "Contra") {
      add("contra", "Contra (Cash / Bank Transfer)", "money", "/vouchers/contra", e.postings.reduce((s, p) => s + p.debit, 0));
    } else if (e.kind === "Journal") {
      add("journal", "Journal Voucher", "other", "/vouchers/journal", e.postings.reduce((s, p) => s + p.debit, 0));
    }
  }
  const ORDER = ["bank-payment", "bank-receipt", "cash-paid", "cash-receipt", "contra", "purchase", "purchase-return", "sales", "sales-return", "journal"];
  return ORDER.map((k) => rows.get(k)).filter((r): r is Row => !!r).map((r) => ({ ...r, qty: round2(r.qty), amount: round2(r.amount) }));
}

/** Green "Dashboard" panel: transaction grid, period filters, chart, last backup. */
export function DashboardPanel({ masked, fyStart }: { masked: boolean; fyStart: "April" | "January" }) {
  const bills = useBillStore((s) => s.bills);
  const books = useBooks();
  const toast = useToast();
  const [tick, setTick] = useState(0);
  const [period, setPeriod] = useState<Period>("fy");
  const [filter, setFilter] = useState<TxnFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const today = useMemo(() => todayISO(), [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const fy = financialYear(today, fyStart);
  const from = period === "today" ? today : period === "month" ? `${today.slice(0, 7)}-01` : fy.from;
  const rows = useMemo(() => transactionSummary(bills, books, from, today), [bills, books, from, today]);
  const shown = rows.filter((r) => filter === "all" || r.group === filter);
  const v = (n: number) => (masked ? "••••" : formatNumber(n, 2));

  const [backup, setBackup] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setBackup(lastBackupAt());
    read();
    window.addEventListener("billbook-backup", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("billbook-backup", read);
      window.removeEventListener("storage", read);
    };
  }, []);

  return (
    <div className="card flex flex-col">
      <div className="panel-head panel-head-green justify-between">
        <span>Dashboard</span>
        <button type="button" className="btn-desk inline-flex h-[18px] items-center gap-1 px-2 text-[11px] font-bold" onClick={() => { setTick((t) => t + 1); toast.info("Dashboard refreshed"); }}>
          <RefreshCw className="h-3 w-3" /> Refresh
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-surface-muted px-2 py-1">
        <span className="font-bold text-[rgb(var(--purple))]">
          Transactions {period === "today" ? "On" : "Up To"} {formatDate(today)}
        </span>
        <label className="flex items-center gap-1.5 font-bold">
          Type
          <select className="field-base h-[22px] w-40 py-0" value={filter} onChange={(e) => setFilter(e.target.value as TxnFilter)} aria-label="Transaction type">
            <option value="all">All Transactions</option>
            <option value="trade">Sales / Purchase</option>
            <option value="money">Cash / Bank</option>
            <option value="other">Journal</option>
          </select>
        </label>
        <label className="flex items-center gap-1 font-bold">
          <input type="checkbox" checked={period === "today"} onChange={(e) => setPeriod(e.target.checked ? "today" : "fy")} /> Only Today
        </label>
        <label className="flex items-center gap-1 font-bold">
          <input type="checkbox" checked={period === "month"} onChange={(e) => setPeriod(e.target.checked ? "month" : "fy")} /> This Month
        </label>
        <label className="flex items-center gap-1 font-bold">
          <input type="checkbox" checked={period === "fy"} onChange={(e) => setPeriod(e.target.checked ? "fy" : "today")} /> Up To Today
        </label>
      </div>
      <div className="max-h-[260px] overflow-auto scrollbar-thin">
        <table className="grid-desk">
          <thead>
            <tr>
              <th>Description</th>
              <th className="w-20 text-right">Vouchers</th>
              <th className="w-24 text-right">Qty</th>
              <th className="w-36 text-right">Bill Amount</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-fg-muted">
                  No transactions {period === "today" ? "today" : period === "month" ? "this month" : `in F.Y. ${fy.label}`} yet. Start with <Link href="/bills/sales/new" className="font-bold text-primary underline">a sales bill</Link>.
                </td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.key} className={cn(selected === r.key && "is-selected")} onClick={() => setSelected(r.key)} onDoubleClick={() => (window.location.href = r.href)}>
                <td className="key-col"><Link href={r.href} className="hover:underline">{r.label}</Link></td>
                <td className="amt">{r.count}</td>
                <td className="amt">{r.qty ? r.qty.toLocaleString("en-IN") : ""}</td>
                <td className="amt font-bold">{v(r.amount)}</td>
              </tr>
            ))}
            {Array.from({ length: Math.max(0, 6 - shown.length) }).map((_, i) => (
              <tr key={`f${i}`} className="filler"><td className="key-col">&nbsp;</td><td /><td /><td /></tr>
            ))}
          </tbody>
        </table>
      </div>
      <SalesChart masked={masked} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-2 py-1.5">
        <button type="button" className="link-red text-[12px]" onClick={() => { downloadBackup(); toast.success("Backup file downloaded"); }} title="Take a backup now">
          Last Backup On : {backup ? `${formatDate(backup.slice(0, 10))} ${backup.slice(11, 16)}` : "Never – click to back up now"}
        </button>
        <span className="text-[11px] text-fg-muted">Double-click a row to open its register</span>
      </div>
    </div>
  );
}

type Series = "sales" | "purchase" | "received" | "paid";
const SERIES_LABEL: Record<Series, string> = { sales: "Sales", purchase: "Purchase", received: "Money Received", paid: "Money Paid" };

/** Month-wise chart (last 12 months) of one series; "Chart Type" switches bar / line. */
export function SalesChart({ masked }: { masked: boolean }) {
  const bills = useBillStore((s) => s.bills);
  const books = useBooks();
  const t = useChartTheme();
  const [kind, setKind] = useState<"bar" | "line">("bar");
  const [series, setSeries] = useState<Series>("sales");
  const months = useMemo(() => lastMonths(12), []);
  const data = useMemo(() => {
    const m = new Map(months.map((k) => [k, 0]));
    if (series === "sales" || series === "purchase") {
      for (const b of postedBills(bills)) {
        const key = monthKey(b.date);
        if (!m.has(key)) continue;
        const sign = b.type === series ? 1 : b.type === `${series}-return` ? -1 : 0;
        m.set(key, m.get(key)! + sign * b.totals.grandTotal);
      }
    } else {
      for (const k of months) {
        const last = new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0).getDate();
        const f = moneyFlow(books, `${k}-01`, `${k}-${String(last).padStart(2, "0")}`);
        m.set(k, series === "received" ? f.inflow : f.outflow);
      }
    }
    return months.map((k) => ({ label: monthLabel(k), value: Math.round(m.get(k)!) }));
  }, [bills, books, months, series]);
  const total = data.reduce((s, d) => s + d.value, 0);
  const fmt = (n: number) => (masked ? "••••" : formatCurrency(n, { decimals: 0 }));
  const color = t.primary;
  const Chart = kind === "bar" ? BarChart : LineChart;

  return (
    <div className="border-t border-border">
      <div className="flex flex-wrap items-center gap-2 px-2 py-1">
        <button type="button" className="btn-desk h-[22px] px-2 text-[11px] font-bold" onClick={() => setKind((k) => (k === "bar" ? "line" : "bar"))} title="Switch bar / line">
          Chart Type : {kind === "bar" ? "Bar" : "Line"}
        </button>
        <select className="field-base h-[22px] w-40 py-0" value={series} onChange={(e) => setSeries(e.target.value as Series)} aria-label="Chart series">
          {(Object.keys(SERIES_LABEL) as Series[]).map((s) => <option key={s} value={s}>{SERIES_LABEL[s]}</option>)}
        </select>
        <span className="ml-auto text-[11px] font-bold text-[rgb(var(--th-fg))]">{SERIES_LABEL[series]} – last 12 months : {masked ? MASK : formatCurrency(total, { decimals: 0 })}</span>
      </div>
      <div className="h-[210px] px-1 pb-1">
        {total === 0 ? (
          <div className="flex h-full items-center justify-center border border-dashed border-border text-fg-muted">No {SERIES_LABEL[series].toLowerCase()} recorded in the last 12 months.</div>
        ) : (
          <ResponsiveContainer>
            <Chart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={t.grid} />
              <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={{ stroke: t.muted }} />
              <YAxis tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickFormatter={(n: number) => (masked ? "" : formatCompact(n))} />
              <Tooltip cursor={{ fill: t.grid }} content={<ChartTooltip format={fmt} />} />
              {kind === "bar" ? (
                <Bar dataKey="value" name={SERIES_LABEL[series]} fill={color} radius={[2, 2, 0, 0]} maxBarSize={28} />
              ) : (
                <Line dataKey="value" name={SERIES_LABEL[series]} stroke={color} strokeWidth={2} dot={{ r: 3, fill: color }} activeDot={{ r: 5 }} />
              )}
            </Chart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

/** Navy list panel of large links (Favourite Modules / Favourite Reports). */
export function FavouriteList({ title, links }: { title: string; links: { label: string; href: string; key?: string }[] }) {
  return (
    <div className="card">
      <div className="panel-head">{title}</div>
      <ul className="py-1">
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className="fav-link flex items-center justify-between gap-2 px-3 py-[3px]">
              <span>{l.label}</span>
              {l.key && <span className="text-[10.5px] font-normal text-fg-muted">{l.key}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
