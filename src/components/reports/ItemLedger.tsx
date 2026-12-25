"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Package } from "lucide-react";
import { Amt } from "@/components/common/Amount";
import { EmptyState } from "@/components/common/EmptyState";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { useBooks } from "@/hooks/useBusinessData";
import { stockMovements } from "@/lib/inventory";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate, formatNumber, round2 } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod } from "./ReportKit";

/**
 * Item Ledger (stock register): every inward and outward movement of an item with the cost
 * applied by the valuation method and the running quantity and value.
 */
export function ItemLedger() {
  const items = useMasterStore((s) => s.items);
  const books = useBooks();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [period, setPeriod] = usePeriod();
  const itemId = params.get("item") ?? "";
  const item = items.find((i) => i.id === itemId);

  const data = useMemo(() => {
    if (!item) return null;
    const all = stockMovements(item, books.valuation);
    const isBefore = (m: (typeof all)[number]) => m.date < period.from || (m.kind === "Opening" && m.date <= period.from);
    const before = all.filter(isBefore);
    const lines = all.filter((m) => !isBefore(m) && m.date <= period.to);
    const last = before[before.length - 1];
    return {
      openingQty: last?.balance ?? 0,
      openingValue: last?.balanceValue ?? 0,
      lines,
      inQty: lines.reduce((s, m) => s + m.inQty, 0),
      outQty: lines.reduce((s, m) => s + m.outQty, 0),
      inValue: round2(lines.reduce((s, m) => s + (m.value > 0 ? m.value : 0), 0)),
      outValue: round2(lines.reduce((s, m) => s + (m.value < 0 ? -m.value : 0), 0)),
      closingQty: lines.length ? lines[lines.length - 1].balance : last?.balance ?? 0,
      closingValue: lines.length ? lines[lines.length - 1].balanceValue : last?.balanceValue ?? 0,
    };
  }, [item, books, period]);

  const choose = (id: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("item", id);
    router.replace(`${pathname}?${q.toString()}`);
  };

  const excel = () =>
    item && data &&
    exportToExcel(`item-ledger-${item.code || item.id}`, data.lines, [
      { header: "Date", value: (m) => m.date }, { header: "Type", value: (m) => m.kind }, { header: "Reference", value: (m) => m.reference }, { header: "Party", value: (m) => m.party },
      { header: "In Qty", value: (m) => m.inQty }, { header: "Out Qty", value: (m) => m.outQty }, { header: "Doc Rate", value: (m) => m.docRate }, { header: "Unit Cost", value: (m) => m.unitCost },
      { header: "Value", value: (m) => m.value }, { header: "Balance Qty", value: (m) => m.balance }, { header: "Balance Value", value: (m) => m.balanceValue },
    ]);

  return (
    <ReportPage
      title="Item Ledger"
      description={`Stock register of an item · cost by ${books.method === "FIFO" ? "FIFO" : "weighted average"}`}
      period={period}
      subtitle={item ? `${item.name} (${item.code}) · Unit ${item.unit}` : undefined}
      onExcel={excel}
      filters={
        <>
          <select className="field-base h-8 w-72" value={itemId} onChange={(e) => choose(e.target.value)} aria-label="Item">
            <option value="">Select item…</option>
            {[...items].sort((a, b) => a.name.localeCompare(b.name)).map((i) => <option key={i.id} value={i.id}>{i.name} · {i.code}</option>)}
          </select>
          <PeriodPicker value={period} onChange={setPeriod} />
        </>
      }
      aside={
        data && item ? (
          <SummaryStrip
            className="no-print mb-3"
            items={[
              { label: "Opening", value: `${formatNumber(data.openingQty)} ${item.unit}`, hint: formatCurrency(data.openingValue) },
              { label: "Inwards", value: `${formatNumber(data.inQty)} ${item.unit}`, hint: formatCurrency(data.inValue) },
              { label: "Outwards", value: `${formatNumber(data.outQty)} ${item.unit}`, hint: `${formatCurrency(data.outValue)} at cost` },
              { label: "Closing", value: `${formatNumber(data.closingQty)} ${item.unit}`, hint: formatCurrency(data.closingValue), tone: data.closingQty <= 0 ? "warning" : "default" },
              { label: "Avg. Cost", value: formatCurrency(data.closingQty > 0 ? data.closingValue / data.closingQty : 0), hint: `Sale price ${formatCurrency(Number(item.salesPrice) || 0)}` },
            ]}
          />
        ) : undefined
      }
    >
      {!data ? (
        <EmptyState icon={<Package />} title="Select an item" description="Choose an item to see its inward and outward movements with values at cost." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead>
              <tr>
                <th className="w-24">Date</th>
                <th>Particulars</th>
                <th className="w-28">Vch Type</th>
                <th className="w-28">Vch No.</th>
                <th className="w-20 text-right">In Qty</th>
                <th className="w-20 text-right">Out Qty</th>
                <th className="w-24 text-right">Unit Cost</th>
                <th className="w-28 text-right">Value</th>
                <th className="w-24 text-right">Bal. Qty</th>
                <th className="w-32 text-right">Bal. Value</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-surface-muted/60 font-medium">
                <td>{formatDate(period.from)}</td>
                <td colSpan={7}>Opening Balance</td>
                <td className="amt">{formatNumber(data.openingQty)}</td>
                <td className="amt"><Amt value={data.openingValue} /></td>
              </tr>
              {data.lines.length === 0 && <tr><td colSpan={10} className="py-6 text-center text-fg-muted">No movements in this period.</td></tr>}
              {data.lines.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{formatDate(m.date)}</td>
                  <td>{m.party || "—"}{m.kind === "Sale" && m.docRate ? <span className="block text-[11px] text-fg-subtle">Sold @ {formatNumber(m.docRate, 2)}</span> : null}</td>
                  <td className="text-fg-muted">{m.kind}</td>
                  <td>{m.href ? <Link href={m.href} className="font-medium text-primary hover:underline">{m.reference}</Link> : m.reference}</td>
                  <td className="amt">{m.inQty ? formatNumber(m.inQty) : ""}</td>
                  <td className="amt">{m.outQty ? formatNumber(m.outQty) : ""}</td>
                  <td className="amt"><Amt value={m.unitCost} /></td>
                  <td className="amt"><Amt value={m.value} /></td>
                  <td className="amt font-medium">{formatNumber(m.balance)}</td>
                  <td className="amt"><Amt value={m.balanceValue} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}>Totals / Closing Balance</td>
                <td className="amt">{formatNumber(data.inQty)}</td>
                <td className="amt">{formatNumber(data.outQty)}</td>
                <td></td>
                <td className="amt"><Amt value={round2(data.inValue - data.outValue)} /></td>
                <td className="amt">{formatNumber(data.closingQty)}</td>
                <td className="amt"><Amt value={data.closingValue} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </ReportPage>
  );
}
