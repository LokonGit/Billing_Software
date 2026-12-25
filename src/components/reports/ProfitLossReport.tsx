"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "@/components/common/ChartCard";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { Amt } from "@/components/common/Amount";
import { useBooks } from "@/hooks/useBusinessData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { profitAndLoss, type StatementLine } from "@/lib/statements";
import { monthLabel, parseISO, toISODate } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCompact, formatCurrency, formatPercent } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";
import { lineToBlock, TForm, TSide } from "./StatementTable";

/** Months (as yyyy-mm) covered by a period, capped to the last 12. */
function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  const d = parseISO(`${from.slice(0, 7)}-01`);
  while (toISODate(d).slice(0, 7) <= to.slice(0, 7)) {
    out.push(toISODate(d).slice(0, 7));
    d.setMonth(d.getMonth() + 1);
  }
  return out.slice(-12);
}

/**
 * Trading and Profit & Loss Account for any period, straight from the ledger: sales, cost of
 * goods sold (opening stock + purchases − closing stock, all at cost), direct and indirect
 * expenses and incomes. Vertical (Schedule III-like) and horizontal (T-form) layouts.
 */
export function ProfitLossReport() {
  const books = useBooks();
  const t = useChartTheme();
  const [period, setPeriod] = usePeriod();
  const [layout, setLayout] = useState<"vertical" | "horizontal">("vertical");
  const [view, setView] = useState<"summary" | "detailed">("summary");
  const { from, to } = period;
  const pl = useMemo(() => profitAndLoss(books, from, to), [books, from, to]);
  const monthly = useMemo(
    () =>
      monthsIn(from, to).map((k) => {
        const d = parseISO(`${k}-01`);
        const start = `${k}-01` < from ? from : `${k}-01`;
        const endOfMonth = toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
        const p = profitAndLoss(books, start, endOfMonth > to ? to : endOfMonth);
        return { label: monthLabel(k), profit: Math.round(p.netProfit), gross: Math.round(p.grossProfit) };
      }),
    [books, from, to],
  );
  const margin = (v: number) => (pl.netSales ? formatPercent((v / pl.netSales) * 100) : "—");
  const detailed = view === "detailed";

  const excel = () => {
    const rows: { section: string; particulars: string; amount: number }[] = [];
    const push = (section: string, lines: StatementLine[]) => lines.forEach((l) => { rows.push({ section, particulars: l.label, amount: l.amount }); l.detail?.forEach((d) => rows.push({ section, particulars: `   ${d.label}`, amount: d.amount })); });
    push("Trading Dr", pl.trading.debit); push("Trading Cr", pl.trading.credit); push("P&L Dr", pl.pl.debit); push("P&L Cr", pl.pl.credit);
    exportToExcel(`profit-and-loss-${from}-${to}`, rows, [{ header: "Section", value: (r) => r.section }, { header: "Particulars", value: (r) => r.particulars }, { header: "Amount", value: (r) => r.amount }]);
  };

  return (
    <ReportPage
      title="Profit & Loss A/c"
      description={`Trading and Profit & Loss Account · cost of goods sold at ${books.method === "FIFO" ? "FIFO" : "weighted average"} cost · GST excluded`}
      period={period}
      onExcel={excel}
      filters={<PeriodPicker value={period} onChange={setPeriod} />}
      toolbarRight={
        <>
          <ViewToggle value={layout} onChange={setLayout} options={[{ value: "vertical", label: "Vertical" }, { value: "horizontal", label: "T-Form" }]} />
          <ViewToggle value={view} onChange={setView} options={[{ value: "summary", label: "Condensed" }, { value: "detailed", label: "Detailed" }]} />
        </>
      }
      aside={
        <SummaryStrip
          className="no-print mb-3"
          items={[
            { label: "Net Sales", value: formatCurrency(pl.netSales), href: "/reports/sales", hint: `Returns ${formatCurrency(pl.salesReturns)}` },
            { label: "Cost of Goods Sold", value: formatCurrency(pl.cogs), hint: "at cost" },
            { label: `Gross ${pl.grossProfit >= 0 ? "Profit" : "Loss"}`, value: formatCurrency(Math.abs(pl.grossProfit)), hint: `Margin ${margin(pl.grossProfit)}`, tone: pl.grossProfit >= 0 ? "positive" : "negative" },
            { label: "Indirect Expenses", value: formatCurrency(pl.totalIndirectExpenses), hint: `Incomes ${formatCurrency(pl.totalIndirectIncomes)}` },
            { label: `Net ${pl.netProfit >= 0 ? "Profit" : "Loss"}`, value: formatCurrency(Math.abs(pl.netProfit)), hint: `Margin ${margin(pl.netProfit)}`, tone: pl.netProfit >= 0 ? "positive" : "negative" },
          ]}
        />
      }
    >
      {layout === "horizontal" ? (
        <>
          <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Trading Account</p>
          <TForm
            left={<TSide title="Particulars (Dr)" blocks={pl.trading.debit.map(lineToBlock)} total={pl.trading.total} detailed={detailed} />}
            right={<TSide title="Particulars (Cr)" blocks={pl.trading.credit.map(lineToBlock)} total={pl.trading.total} detailed={detailed} />}
          />
          <p className="section-title border-y border-border px-3 py-1.5">Profit &amp; Loss Account</p>
          <TForm
            left={<TSide title="Particulars (Dr)" blocks={pl.pl.debit.map(lineToBlock)} total={pl.pl.total} detailed={detailed} />}
            right={<TSide title="Particulars (Cr)" blocks={pl.pl.credit.map(lineToBlock)} total={pl.pl.total} detailed={detailed} />}
          />
        </>
      ) : (
        <VerticalPL pl={pl} detailed={detailed} />
      )}

      {monthly.length > 1 && (
        <div className="no-print border-t border-border px-3 py-3">
          <div className="mb-2 flex items-baseline justify-between">
            <p className="section-title">Net profit by month</p>
            <p className="text-[11px] text-fg-muted">Each bar is that month&apos;s Profit &amp; Loss Account</p>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                <CartesianGrid stroke={t.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: t.axis, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompact(v)} width={56} />
                <ReferenceLine y={0} stroke={t.axis} />
                <Tooltip cursor={{ fill: t.grid }} content={<ChartTooltip format={(v) => formatCurrency(v)} />} />
                <Bar dataKey="profit" name="Net profit" radius={[2, 2, 0, 0]} maxBarSize={28}>
                  {monthly.map((m) => <Cell key={m.label} fill={m.profit >= 0 ? t.primary : "#c2410c"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </ReportPage>
  );
}

/** Vertical income statement: Revenue → COGS → Gross profit → indirect items → Net profit. */
function VerticalPL({ pl, detailed }: { pl: ReturnType<typeof profitAndLoss>; detailed: boolean }) {
  type Row = { label: string; inner?: number; outer?: number; href?: string; level?: 0 | 1 | 2; strong?: boolean; rule?: boolean };
  const rows: Row[] = [];
  const add = (r: Row) => rows.push(r);
  const lines = (ls: StatementLine[], sign = 1) => ls.forEach((l) => add({ label: l.label, inner: sign * l.amount, href: l.href, level: 1 }));

  add({ label: "Revenue from operations", strong: true });
  add({ label: "Sales", inner: pl.sales, href: "/reports/sales", level: 1 });
  add({ label: "Less: Sales Returns", inner: -pl.salesReturns, href: "/reports/sales", level: 1 });
  if (pl.directIncomes.length) lines(pl.directIncomes);
  add({ label: "Net Revenue", outer: pl.netSales + pl.directIncomes.reduce((s, l) => s + l.amount, 0), strong: true, rule: true });

  add({ label: "Cost of goods sold", strong: true });
  add({ label: "Opening Stock", inner: pl.openingStock, href: "/reports/stock", level: 1 });
  add({ label: "Add: Purchases (net of returns)", inner: pl.netPurchases, href: "/reports/purchase", level: 1 });
  if (detailed) {
    add({ label: "Purchases", inner: pl.purchases, level: 2 });
    add({ label: "Purchase Returns", inner: -pl.purchaseReturns, level: 2 });
  }
  add({ label: "Less: Closing Stock", inner: -pl.closingStock, href: "/reports/stock", level: 1 });
  if (pl.directExpenses.length) {
    add({ label: "Direct Expenses", level: 1 });
    lines(pl.directExpenses);
  }
  add({ label: "Total cost of sales", outer: -(pl.cogs + pl.directExpenses.reduce((s, l) => s + l.amount, 0)), strong: true, rule: true });
  add({ label: pl.grossProfit >= 0 ? "Gross Profit" : "Gross Loss", outer: pl.grossProfit, strong: true, rule: true });

  if (pl.indirectIncomes.length) {
    add({ label: "Add: Indirect Incomes", strong: true });
    if (detailed) lines(pl.indirectIncomes);
    add({ label: "Total indirect incomes", outer: pl.totalIndirectIncomes, level: 1 });
  }
  add({ label: "Less: Indirect Expenses", strong: true });
  if (detailed || pl.indirectExpenses.length <= 8) lines(pl.indirectExpenses, -1);
  add({ label: "Total indirect expenses", outer: -pl.totalIndirectExpenses, level: 1, rule: true });
  add({ label: pl.netProfit >= 0 ? "Net Profit for the period" : "Net Loss for the period", outer: pl.netProfit, strong: true, rule: true });

  return (
    <table className="table-grid">
      <thead>
        <tr><th>Particulars</th><th className="w-36 text-right" aria-label="Breakdown"></th><th className="w-40 text-right">Amount</th></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={r.rule ? "border-t-2 border-border-strong bg-surface-muted/40" : undefined}>
            <td className={r.strong ? "font-bold" : r.level === 2 ? "pl-10 text-[12px] italic text-fg-muted" : r.level === 1 ? "pl-6" : ""}>
              {r.href ? <Link href={r.href} className="hover:text-primary hover:underline">{r.label}</Link> : r.label}
            </td>
            <td className="amt">{r.inner !== undefined ? <Amt value={r.inner} /> : ""}</td>
            <td className={r.strong ? "amt font-bold" : "amt"}>{r.outer !== undefined ? <Amt value={r.outer} /> : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
