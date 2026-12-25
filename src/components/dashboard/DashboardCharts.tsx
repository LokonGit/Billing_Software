"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartCard, ChartTooltip } from "@/components/common/ChartCard";
import { ViewToggle } from "@/components/reports/ReportKit";
import { useBooks } from "@/hooks/useBusinessData";
import { useChartTheme } from "@/hooks/useChartTheme";
import { postedBills } from "@/lib/reports";
import { useBillStore } from "@/lib/store/useBillStore";
import { lastMonths, monthKey, monthLabel } from "@/utils/date";
import { formatCompact, formatCurrency } from "@/utils/format";
import { moneyFlow } from "./DashboardStats";

type Mode = "trade" | "cash";

/**
 * Month-wise comparison for the last 12 months: sales vs purchases (net of returns) or money
 * received vs money paid. Values are hidden on the axis/tooltip when figures are masked.
 */
export function DashboardCharts({ masked }: { masked: boolean }) {
  const bills = useBillStore((s) => s.bills);
  const books = useBooks();
  const t = useChartTheme();
  const [mode, setMode] = useState<Mode>("trade");
  const months = useMemo(() => lastMonths(12), []);

  const data = useMemo(() => {
    const trade = new Map(months.map((m) => [m, { a: 0, b: 0 }]));
    for (const b of postedBills(bills)) {
      const p = trade.get(monthKey(b.date));
      if (!p) continue;
      const amt = b.totals.grandTotal;
      if (b.type === "sales") p.a += amt;
      else if (b.type === "sales-return") p.a -= amt;
      else if (b.type === "purchase") p.b += amt;
      else p.b -= amt;
    }
    return months.map((m) => {
      const last = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();
      const flow = mode === "cash" ? moneyFlow(books, `${m}-01`, `${m}-${String(last).padStart(2, "0")}`) : null;
      const tr = trade.get(m)!;
      return { label: monthLabel(m), a: Math.round(flow ? flow.inflow : tr.a), b: Math.round(flow ? flow.outflow : tr.b) };
    });
  }, [bills, books, months, mode]);

  const names = mode === "trade" ? ["Sales", "Purchases"] : ["Received", "Paid"];
  const fmt = (v: number) => (masked ? "••••" : formatCurrency(v, { decimals: 0 }));

  return (
    <ChartCard
      title={mode === "trade" ? "Sales and purchases by month" : "Money received and paid by month"}
      description={mode === "trade" ? "Invoice value incl. GST, net of credit / debit notes · last 12 months" : "Cash and bank receipts vs payments (transfers excluded) · last 12 months"}
      legend={[{ label: names[0], color: t.series[0] }, { label: names[1], color: t.series[1] }]}
      actions={<ViewToggle value={mode} onChange={setMode} options={[{ value: "trade", label: "Sales / Purchases" }, { value: "cash", label: "Received / Paid" }]} />}
      height={250}
    >
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} width={masked ? 12 : 56} tickFormatter={(v) => (masked ? "" : formatCompact(v))} />
          <Tooltip cursor={{ fill: t.grid, opacity: 0.6 }} content={<ChartTooltip format={fmt} />} />
          <Bar dataKey="a" name={names[0]} fill={t.series[0]} radius={[2, 2, 0, 0]} maxBarSize={18} />
          <Bar dataKey="b" name={names[1]} fill={t.series[1]} radius={[2, 2, 0, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
