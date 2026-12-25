"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Bill } from "@/types";
import { Amt } from "@/components/common/Amount";
import { ChartTooltip } from "@/components/common/ChartCard";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { Switch } from "@/components/ui/Toggle";
import { useBooks } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { useChartTheme } from "@/hooks/useChartTheme";
import { billSettlement } from "@/lib/outstanding";
import { postedBills } from "@/lib/reports";
import { useBillStore } from "@/lib/store/useBillStore";
import { monthKey, monthLabel } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCompact, formatCurrency, formatDate, formatNumber, round2 } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";

type View = "voucher" | "party" | "month" | "item";

/** A register row: a bill with sign (returns are negative) and its settlement from the books. */
interface Row {
  bill: Bill;
  sign: 1 | -1;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  other: number;
  total: number;
  settled: number;
  balance: number;
  status: string;
}

interface Group { key: string; label: string; href?: string; count: number; qty?: number; taxable: number; tax: number; total: number; balance: number }

/**
 * Sales Register / Purchase Register: every posted invoice (and optionally credit/debit notes)
 * with GST break-up and bill-wise settlement, plus party-, month- and item-wise summaries.
 */
export function SalesPurchaseReport({ kind }: { kind: "sales" | "purchase" }) {
  const bills = useBillStore((s) => s.bills);
  const books = useBooks();
  const t = useChartTheme();
  const [period, setPeriod] = usePeriod();
  const [view, setView] = useState<View>("voucher");
  const [party, setParty] = useState("");
  const [status, setStatus] = useState("");
  const [withReturns, setWithReturns] = useState(true);
  const [search, setSearch] = useState("");
  const q = useDebounce(search.toLowerCase());
  const isSales = kind === "sales";
  const returnType = isSales ? "sales-return" : "purchase-return";
  const title = isSales ? "Sales Register" : "Purchase Register";
  const noteLabel = isSales ? "Credit Note" : "Debit Note";

  const rows = useMemo<Row[]>(() => {
    const types = withReturns ? [kind, returnType] : [kind];
    return postedBills(bills, types as Bill["type"][], period.from, period.to)
      .filter((b) => !party || b.partyId === party)
      .map((b) => {
        const sign = b.type === kind ? 1 : -1;
        const s = billSettlement(b, books.outstanding);
        const t2 = b.totals;
        const other = round2(t2.grandTotal - t2.taxable - t2.cgst - t2.sgst - t2.igst);
        return { bill: b, sign, taxable: sign * t2.taxable, cgst: sign * t2.cgst, sgst: sign * t2.sgst, igst: sign * t2.igst, other: sign * other, total: sign * t2.grandTotal, settled: sign * s.settled, balance: sign * s.outstanding, status: s.status } as Row;
      })
      .filter((r) => (!status || r.status === status) && (!q || `${r.bill.number} ${r.bill.partyName} ${r.bill.partyGstin ?? ""} ${r.bill.referenceNo ?? ""}`.toLowerCase().includes(q)));
  }, [bills, kind, returnType, withReturns, period, party, status, q, books]);

  const sum = (f: (r: Row) => number) => round2(rows.reduce((s, r) => s + f(r), 0));
  const gross = sum((r) => (r.sign > 0 ? r.total : 0));
  const returns = -sum((r) => (r.sign < 0 ? r.total : 0));
  const tax = sum((r) => r.cgst + r.sgst + r.igst);
  const balance = sum((r) => r.balance);

  const groups = useMemo<Group[]>(() => {
    if (view === "voucher") return [];
    const map = new Map<string, Group>();
    const add = (key: string, label: string, href: string | undefined, taxable: number, taxAmt: number, total: number, bal: number, qty?: number) => {
      const g = map.get(key) ?? { key, label, href, count: 0, qty: qty === undefined ? undefined : 0, taxable: 0, tax: 0, total: 0, balance: 0 };
      g.count++;
      g.taxable = round2(g.taxable + taxable);
      g.tax = round2(g.tax + taxAmt);
      g.total = round2(g.total + total);
      g.balance = round2(g.balance + bal);
      if (qty !== undefined) g.qty = (g.qty ?? 0) + qty;
      map.set(key, g);
    };
    for (const r of rows) {
      const taxAmt = r.cgst + r.sgst + r.igst;
      if (view === "party") add(r.bill.partyId, r.bill.partyName, `/masters/parties/${r.bill.partyId}`, r.taxable, taxAmt, r.total, r.balance);
      else if (view === "month") add(monthKey(r.bill.date), monthLabel(monthKey(r.bill.date)), undefined, r.taxable, taxAmt, r.total, r.balance);
      else {
        for (const l of r.bill.lines) {
          const lineTaxable = r.sign * ((Number(l.qty) || 0) * (Number(l.rate) || 0) - (Number(l.discountAmt) || 0));
          add(l.itemId || l.itemName, l.itemName, l.itemId ? `/reports/item-ledger?item=${l.itemId}` : undefined, lineTaxable, 0, lineTaxable, 0, r.sign * (Number(l.qty) || 0));
        }
      }
    }
    const list = [...map.values()];
    return view === "month" ? list.sort((a, b) => a.key.localeCompare(b.key)) : list.sort((a, b) => b.total - a.total);
  }, [rows, view]);

  const partyOptions = useMemo(
    () => Array.from(new Map(postedBills(bills, [kind]).map((b) => [b.partyId, b.partyName])).entries()).sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label })),
    [bills, kind],
  );

  const columns: Column<Row>[] = [
    { key: "date", header: "Date", sortValue: (r) => r.bill.date + r.bill.number, render: (r) => <span className="whitespace-nowrap">{formatDate(r.bill.date)}</span> },
    { key: "number", header: "Vch No.", sortValue: (r) => r.bill.number, render: (r) => <Link href={`/bills/${r.bill.type}/${r.bill.id}`} className="font-medium text-primary hover:underline">{r.bill.number}</Link> },
    ...(withReturns ? [{ key: "type", header: "Vch Type", render: (r: Row) => <span className="text-fg-muted">{r.sign > 0 ? (isSales ? "Sales" : "Purchase") : noteLabel}</span> }] : []),
    { key: "party", header: "Particulars", sortValue: (r) => r.bill.partyName, render: (r) => <span className="block max-w-[14rem] truncate" title={r.bill.partyName}>{r.bill.partyName}</span> },
    { key: "gstin", header: "GSTIN", render: (r) => <span className="font-mono text-[11px] text-fg-muted">{r.bill.partyGstin || "—"}</span> },
    { key: "taxable", header: "Taxable", align: "right", sortValue: (r) => r.taxable, render: (r) => <Amt value={r.taxable} />, footer: <Amt value={sum((r) => r.taxable)} /> },
    { key: "cgst", header: "CGST", align: "right", render: (r) => <Amt value={r.cgst} blankZero />, footer: <Amt value={sum((r) => r.cgst)} /> },
    { key: "sgst", header: "SGST", align: "right", render: (r) => <Amt value={r.sgst} blankZero />, footer: <Amt value={sum((r) => r.sgst)} /> },
    { key: "igst", header: "IGST", align: "right", render: (r) => <Amt value={r.igst} blankZero />, footer: <Amt value={sum((r) => r.igst)} /> },
    { key: "other", header: "Other", align: "right", render: (r) => <Amt value={r.other} blankZero />, footer: <Amt value={sum((r) => r.other)} /> },
    { key: "total", header: "Total", align: "right", sortValue: (r) => r.total, render: (r) => <Amt value={r.total} className="font-medium" />, footer: <Amt value={sum((r) => r.total)} /> },
    { key: "settled", header: isSales ? "Received" : "Paid", align: "right", sortValue: (r) => r.settled, render: (r) => <Amt value={r.settled} blankZero />, footer: <Amt value={sum((r) => r.settled)} /> },
    { key: "balance", header: "Pending", align: "right", sortValue: (r) => r.balance, render: (r) => <Amt value={r.balance} blankZero className="font-medium" />, footer: <Amt value={balance} /> },
    { key: "status", header: "Status", sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
  ];

  const excel = () => {
    if (view === "voucher") {
      exportToExcel(`${kind}-register-${period.from}-${period.to}`, rows, [
        { header: "Date", value: (r) => r.bill.date }, { header: "Voucher No", value: (r) => r.bill.number }, { header: "Voucher Type", value: (r) => (r.sign > 0 ? (isSales ? "Sales" : "Purchase") : noteLabel) },
        { header: "Party", value: (r) => r.bill.partyName }, { header: "GSTIN", value: (r) => r.bill.partyGstin }, { header: "Place of Supply", value: (r) => r.bill.placeOfSupply },
        { header: "Taxable", value: (r) => r.taxable }, { header: "CGST", value: (r) => r.cgst }, { header: "SGST", value: (r) => r.sgst }, { header: "IGST", value: (r) => r.igst },
        { header: "Other", value: (r) => r.other }, { header: "Total", value: (r) => r.total }, { header: isSales ? "Received" : "Paid", value: (r) => r.settled }, { header: "Pending", value: (r) => r.balance }, { header: "Status", value: (r) => r.status },
      ]);
    } else {
      exportToExcel(`${kind}-register-${view}-wise`, groups, [
        { header: view === "party" ? "Party" : view === "month" ? "Month" : "Item", value: (g) => g.label }, { header: view === "item" ? "Lines" : "Vouchers", value: (g) => g.count },
        ...(view === "item" ? [{ header: "Quantity", value: (g: Group) => g.qty ?? 0 }] : []),
        { header: "Taxable", value: (g) => g.taxable }, { header: "GST", value: (g) => g.tax }, { header: "Total", value: (g) => g.total }, { header: "Pending", value: (g) => g.balance },
      ]);
    }
  };

  const groupLabel = view === "party" ? (isSales ? "Debtor" : "Creditor") : view === "month" ? "Month" : "Item";

  return (
    <ReportPage
      title={title}
      description={isSales ? "Invoices with output GST and amounts received; credit notes shown as negative" : "Purchase bills with input GST and amounts paid; debit notes shown as negative"}
      period={period}
      subtitle={party ? partyOptions.find((p) => p.value === party)?.label : undefined}
      onExcel={excel}
      filters={
        <>
          <PeriodPicker value={period} onChange={setPeriod} />
          <FilterDropdown label={isSales ? "Debtor" : "Creditor"} value={party} onChange={setParty} options={partyOptions} allLabel="All parties" />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={["Paid", "Partial", "Unpaid"]} />
          <Switch checked={withReturns} onChange={setWithReturns} label={`Include ${noteLabel}s`} size="sm" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search number, party, GSTIN…" />
        </>
      }
      toolbarRight={<ViewToggle value={view} onChange={setView} options={[{ value: "voucher", label: "Voucher-wise" }, { value: "party", label: "Party-wise" }, { value: "month", label: "Month-wise" }, { value: "item", label: "Item-wise" }]} />}
      aside={
        <SummaryStrip
          className="no-print mb-3"
          items={[
            { label: isSales ? "Gross Sales" : "Gross Purchases", value: formatCurrency(gross), hint: `${rows.filter((r) => r.sign > 0).length} invoices` },
            { label: `${noteLabel}s`, value: formatCurrency(returns), hint: withReturns ? `${rows.filter((r) => r.sign < 0).length} notes` : "excluded", tone: returns ? "negative" : "default" },
            { label: "Net Taxable Value", value: formatCurrency(sum((r) => r.taxable)) },
            { label: isSales ? "Output GST" : "Input GST", value: formatCurrency(tax) },
            { label: "Pending (bill-wise)", value: formatCurrency(balance), href: isSales ? "/reports/debtors" : "/reports/creditors", tone: balance > 0 ? "warning" : "default" },
          ]}
        />
      }
    >
      {view === "voucher" ? (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.bill.id} initialSort={{ key: "date", dir: "asc" }} showFooter paginate={false} empty={<p className="py-6 text-center text-fg-muted">No vouchers in this period.</p>} />
      ) : (
        <>
          {view === "month" && groups.length > 1 && (
            <div className="no-print h-52 border-b border-border px-3 py-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groups} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                  <CartesianGrid vertical={false} stroke={t.grid} />
                  <XAxis dataKey="label" tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fill: t.axis, fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={formatCompact} width={56} />
                  <Tooltip cursor={{ fill: t.grid }} content={<ChartTooltip format={(v) => formatCurrency(v)} />} />
                  <Bar dataKey="total" name={isSales ? "Net sales" : "Net purchases"} fill={t.primary} radius={[2, 2, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="table-grid">
              <thead>
                <tr>
                  <th>{groupLabel}</th>
                  <th className="w-24 text-right">{view === "item" ? "Lines" : "Vouchers"}</th>
                  {view === "item" && <th className="w-28 text-right">Quantity</th>}
                  <th className="w-36 text-right">Taxable</th>
                  {view !== "item" && <th className="w-32 text-right">GST</th>}
                  <th className="w-36 text-right">{view === "item" ? "Value (excl. GST)" : "Total"}</th>
                  {view !== "item" && <th className="w-32 text-right">Pending</th>}
                  <th className="w-20 text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {groups.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-fg-muted">No vouchers in this period.</td></tr>}
                {groups.map((g) => {
                  const base = groups.reduce((s, x) => s + x.total, 0) || 1;
                  return (
                    <tr key={g.key}>
                      <td className="font-medium">{g.href ? <Link href={g.href} className="hover:text-primary hover:underline">{g.label}</Link> : g.label}</td>
                      <td className="amt">{g.count}</td>
                      {view === "item" && <td className="amt">{formatNumber(g.qty ?? 0)}</td>}
                      <td className="amt"><Amt value={g.taxable} /></td>
                      {view !== "item" && <td className="amt"><Amt value={g.tax} /></td>}
                      <td className="amt font-medium"><Amt value={g.total} /></td>
                      {view !== "item" && <td className="amt"><Amt value={g.balance} blankZero /></td>}
                      <td className="amt text-fg-muted">{((g.total / base) * 100).toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="amt">{groups.reduce((s, g) => s + g.count, 0)}</td>
                  {view === "item" && <td className="amt">{formatNumber(groups.reduce((s, g) => s + (g.qty ?? 0), 0))}</td>}
                  <td className="amt"><Amt value={round2(groups.reduce((s, g) => s + g.taxable, 0))} /></td>
                  {view !== "item" && <td className="amt"><Amt value={round2(groups.reduce((s, g) => s + g.tax, 0))} /></td>}
                  <td className="amt"><Amt value={round2(groups.reduce((s, g) => s + g.total, 0))} /></td>
                  {view !== "item" && <td className="amt"><Amt value={round2(groups.reduce((s, g) => s + g.balance, 0))} /></td>}
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </ReportPage>
  );
}
