"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { History, SlidersHorizontal } from "lucide-react";
import type { Item } from "@/types";
import { Amt } from "@/components/common/Amount";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { stockSummaries, type StockSummary } from "@/lib/inventory";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatNumber, round2 } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";
import { StockAdjustmentModal } from "./StockAdjustmentModal";
import { StockMovementModal } from "./StockMovementModal";

type Row = { id: string; item: Item; s: StockSummary; inQty: number; outQty: number };
type StatusTab = "all" | "In Stock" | "Low Stock" | "Out of Stock";

/**
 * Stock Summary for a period: opening, inwards, outwards and closing quantity with values at
 * cost (FIFO or weighted average, per Settings). The closing value equals the Stock-in-Hand
 * ledger and the Balance Sheet.
 */
export function StockReport() {
  const items = useMasterStore((s) => s.items);
  const categories = useMasterStore((s) => s.categories);
  const books = useBooks();
  const [period, setPeriod] = usePeriod();
  const [view, setView] = useState<"item" | "category">("item");
  const [tab, setTab] = useState<StatusTab>("all");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<Item | null>(null);
  const [adjust, setAdjust] = useState<{ open: boolean; item?: Item | null }>({ open: false });
  const q = useDebounce(search.toLowerCase());

  const stock = useMemo(() => stockSummaries(items, books.valuation, period.to, period.from), [items, books, period]);
  const rows = useMemo<Row[]>(
    () =>
      items
        .map((i) => {
          const s = stock.get(i.id)!;
          return { id: i.id, item: i, s, inQty: s.purchased + s.salesReturns + Math.max(s.adjustments, 0), outQty: s.sold + s.purchaseReturns + Math.max(-s.adjustments, 0) };
        })
        .filter((r) => r.s),
    [items, stock],
  );
  const filtered = rows.filter((r) => (tab === "all" || r.s.status === tab) && (!category || r.item.category === category) && (!q || `${r.item.name} ${r.item.code}`.toLowerCase().includes(q)));
  const sum = (f: (r: Row) => number) => round2(filtered.reduce((a, r) => a + f(r), 0));
  const counts = { low: rows.filter((r) => r.s.status === "Low Stock").length, out: rows.filter((r) => r.s.status === "Out of Stock").length };

  const byCategory = useMemo(() => {
    const map = new Map<string, { name: string; items: number; opening: number; inward: number; outward: number; closing: number; qty: number }>();
    for (const r of filtered) {
      const c = map.get(r.item.category) ?? { name: r.item.category || "Uncategorised", items: 0, opening: 0, inward: 0, outward: 0, closing: 0, qty: 0 };
      c.items++;
      c.opening = round2(c.opening + r.s.openingValue);
      c.inward = round2(c.inward + r.s.inwardValue);
      c.outward = round2(c.outward + r.s.outwardValue);
      c.closing = round2(c.closing + r.s.value);
      c.qty += r.s.current;
      map.set(c.name, c);
    }
    return [...map.values()].sort((a, b) => b.closing - a.closing);
  }, [filtered]);

  const columns: Column<Row>[] = [
    { key: "name", header: "Item", sortValue: (r) => r.item.name, render: (r) => <Link href={`/reports/item-ledger?item=${r.id}`} className="block max-w-[16rem] truncate font-medium hover:text-primary hover:underline" title={r.item.name}>{r.item.name}</Link> },
    { key: "category", header: "Category", sortValue: (r) => r.item.category, render: (r) => <span className="text-fg-muted">{r.item.category}</span> },
    { key: "unit", header: "Unit", render: (r) => <span className="text-fg-muted">{r.item.unit}</span> },
    { key: "opening", header: "Op. Qty", align: "right", sortValue: (r) => r.s.opening, render: (r) => formatNumber(r.s.opening) },
    { key: "openingValue", header: "Op. Value", align: "right", sortValue: (r) => r.s.openingValue, render: (r) => <Amt value={r.s.openingValue} blankZero />, footer: <Amt value={sum((r) => r.s.openingValue)} /> },
    { key: "in", header: "Inward Qty", align: "right", sortValue: (r) => r.inQty, render: (r) => (r.inQty ? formatNumber(r.inQty) : "—") },
    { key: "inValue", header: "Inward Value", align: "right", sortValue: (r) => r.s.inwardValue, render: (r) => <Amt value={r.s.inwardValue} blankZero />, footer: <Amt value={sum((r) => r.s.inwardValue)} /> },
    { key: "out", header: "Outward Qty", align: "right", sortValue: (r) => r.outQty, render: (r) => (r.outQty ? formatNumber(r.outQty) : "—") },
    { key: "outValue", header: "Outward (Cost)", align: "right", sortValue: (r) => r.s.outwardValue, render: (r) => <Amt value={r.s.outwardValue} blankZero />, footer: <Amt value={sum((r) => r.s.outwardValue)} /> },
    { key: "current", header: "Cl. Qty", align: "right", sortValue: (r) => r.s.current, render: (r) => <span className="font-bold">{formatNumber(r.s.current)}</span> },
    { key: "rate", header: "Rate (Cost)", align: "right", sortValue: (r) => r.s.unitCost, render: (r) => <Amt value={r.s.unitCost} /> },
    { key: "value", header: "Cl. Value", align: "right", sortValue: (r) => r.s.value, render: (r) => <Amt value={r.s.value} className="font-bold" />, footer: <Amt value={sum((r) => r.s.value)} /> },
    { key: "status", header: "Status", sortValue: (r) => r.s.status, render: (r) => <StatusBadge status={r.s.status} /> },
    { key: "actions", header: "", align: "right", className: "no-print", headerClassName: "no-print", render: (r) => <Button variant="ghost" size="sm" onClick={() => setHistory(r.item)} title="Quick movement history"><History /></Button> },
  ];

  const excel = () =>
    exportToExcel(`stock-summary-${period.from}-${period.to}`, filtered, [
      { header: "Item", value: (r) => r.item.name }, { header: "Code", value: (r) => r.item.code }, { header: "Category", value: (r) => r.item.category }, { header: "Unit", value: (r) => r.item.unit },
      { header: "Opening Qty", value: (r) => r.s.opening }, { header: "Opening Value", value: (r) => r.s.openingValue }, { header: "Inward Qty", value: (r) => r.inQty }, { header: "Inward Value", value: (r) => r.s.inwardValue },
      { header: "Outward Qty", value: (r) => r.outQty }, { header: "Outward Cost", value: (r) => r.s.outwardValue }, { header: "Closing Qty", value: (r) => r.s.current },
      { header: "Rate (Cost)", value: (r) => r.s.unitCost }, { header: "Closing Value", value: (r) => r.s.value }, { header: "Min Stock", value: (r) => r.item.minStock }, { header: "Status", value: (r) => r.s.status },
    ]);

  return (
    <>
      <ReportPage
        title="Stock Summary"
        description={`Quantities and values at cost (${books.method === "FIFO" ? "FIFO" : "weighted average"}) from opening stock, bills and adjustments`}
        period={period}
        onExcel={excel}
        filters={
          <>
            <PeriodPicker value={period} onChange={setPeriod} />
            <FilterDropdown label="Category" value={category} onChange={setCategory} options={categories.map((c) => c.name)} />
            <SearchInput value={search} onChange={setSearch} placeholder="Search item name or code…" />
          </>
        }
        toolbarRight={
          <>
            <Button variant="secondary" size="sm" className="no-print" onClick={() => setAdjust({ open: true })}><SlidersHorizontal /> Stock Adjustment</Button>
            <ViewToggle value={view} onChange={setView} options={[{ value: "item", label: "Item-wise" }, { value: "category", label: "Category-wise" }]} />
          </>
        }
        aside={
          <SummaryStrip
            className="no-print mb-3"
            items={[
              { label: "Opening Value", value: formatCurrency(sum((r) => r.s.openingValue)) },
              { label: "Inwards (cost)", value: formatCurrency(sum((r) => r.s.inwardValue)) },
              { label: "Outwards (cost)", value: formatCurrency(sum((r) => r.s.outwardValue)), hint: "cost of goods sold & returns" },
              { label: "Closing Value", value: formatCurrency(sum((r) => r.s.value)), href: "/reports/balance-sheet", hint: "= Stock-in-Hand ledger" },
              { label: "Low / Out of Stock", value: `${counts.low} / ${counts.out}`, tone: counts.out ? "warning" : "default" },
            ]}
          />
        }
      >
        {view === "item" ? (
          <>
            <div className="no-print border-b border-border bg-surface-muted px-2 py-1">
              <Tabs value={tab} onChange={setTab} items={[{ value: "all", label: "All", count: rows.length }, { value: "In Stock", label: "Available" }, { value: "Low Stock", label: "Low Stock", count: counts.low }, { value: "Out of Stock", label: "Out of Stock", count: counts.out }]} />
            </div>
            <DataTable columns={columns} data={filtered} rowKey={(r) => r.id} initialSort={{ key: "name", dir: "asc" }} showFooter paginate={false} />
          </>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-grid">
              <thead>
                <tr><th>Category</th><th className="w-20 text-right">Items</th><th className="w-36 text-right">Opening Value</th><th className="w-36 text-right">Inwards</th><th className="w-36 text-right">Outwards (Cost)</th><th className="w-28 text-right">Cl. Qty</th><th className="w-36 text-right">Closing Value</th></tr>
              </thead>
              <tbody>
                {byCategory.map((c) => (
                  <tr key={c.name} className="cursor-pointer" onClick={() => { setCategory(c.name); setView("item"); }}>
                    <td className="font-medium text-primary">{c.name}</td>
                    <td className="amt">{c.items}</td>
                    <td className="amt"><Amt value={c.opening} /></td>
                    <td className="amt"><Amt value={c.inward} /></td>
                    <td className="amt"><Amt value={c.outward} /></td>
                    <td className="amt">{formatNumber(c.qty)}</td>
                    <td className="amt font-medium"><Amt value={c.closing} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="amt">{byCategory.reduce((s, c) => s + c.items, 0)}</td>
                  <td className="amt"><Amt value={round2(byCategory.reduce((s, c) => s + c.opening, 0))} /></td>
                  <td className="amt"><Amt value={round2(byCategory.reduce((s, c) => s + c.inward, 0))} /></td>
                  <td className="amt"><Amt value={round2(byCategory.reduce((s, c) => s + c.outward, 0))} /></td>
                  <td className="amt">{formatNumber(byCategory.reduce((s, c) => s + c.qty, 0))}</td>
                  <td className="amt"><Amt value={round2(byCategory.reduce((s, c) => s + c.closing, 0))} /></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ReportPage>
      <StockMovementModal item={history} onClose={() => setHistory(null)} onAdjust={(i) => { setHistory(null); setAdjust({ open: true, item: i }); }} />
      <StockAdjustmentModal open={adjust.open} item={adjust.item} onClose={() => setAdjust({ open: false })} />
    </>
  );
}
