"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Amt, DrCr } from "@/components/common/Amount";
import { SearchInput } from "@/components/common/SearchInput";
import { Switch } from "@/components/ui/Toggle";
import { ACCOUNT_GROUPS, GROUP_MAP } from "@/constants/accounts";
import { useBooks } from "@/hooks/useBusinessData";
import { trialBalance, type TrialBalanceRow } from "@/lib/statements";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { exportToExcel } from "@/utils/export";
import { round2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";

interface GroupBlock { id: string; name: string; rows: TrialBalanceRow[]; opening: number; debit: number; credit: number; closing: number }

/**
 * Trial Balance: every ledger's opening balance, period debits and credits and closing balance,
 * grouped by account group. Totals of closing debits and credits must agree.
 */
export function TrialBalanceReport() {
  const books = useBooks();
  const showZeroPref = useSettingsStore((s) => s.reports.showZeroBalances);
  const [period, setPeriod] = usePeriod();
  const [view, setView] = useState<"summary" | "detailed">("detailed");
  const [showZero, setShowZero] = useState(showZeroPref);
  const [q, setQ] = useState("");
  const tb = useMemo(() => trialBalance(books, period.from, period.to, showZero), [books, period, showZero]);
  const tallied = Math.abs(tb.totals.closingDr - tb.totals.closingCr) < 0.01;

  const groups = useMemo(() => {
    const order = ACCOUNT_GROUPS.map((g) => g.id as string);
    const map = new Map<string, GroupBlock>();
    for (const r of tb.rows) {
      if (q && !`${r.name} ${r.groupName}`.toLowerCase().includes(q.toLowerCase())) continue;
      const g = map.get(r.group) ?? { id: r.group, name: r.groupName, rows: [], opening: 0, debit: 0, credit: 0, closing: 0 };
      g.rows.push(r);
      g.opening = round2(g.opening + r.opening);
      g.debit = round2(g.debit + r.debit);
      g.credit = round2(g.credit + r.credit);
      g.closing = round2(g.closing + r.closing);
      map.set(r.group, g);
    }
    return [...map.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }, [tb, q]);

  const excel = () =>
    exportToExcel(`trial-balance-${period.from}-${period.to}`, tb.rows, [
      { header: "Group", value: (r) => r.groupName }, { header: "Ledger", value: (r) => r.name },
      { header: "Opening Dr", value: (r) => (r.opening > 0 ? r.opening : 0) }, { header: "Opening Cr", value: (r) => (r.opening < 0 ? -r.opening : 0) },
      { header: "Debit", value: (r) => r.debit }, { header: "Credit", value: (r) => r.credit },
      { header: "Closing Dr", value: (r) => (r.closing > 0 ? r.closing : 0) }, { header: "Closing Cr", value: (r) => (r.closing < 0 ? -r.closing : 0) },
    ]);

  const parentName = (id: string) => {
    const p = GROUP_MAP.get(id as never)?.parent;
    return p ? GROUP_MAP.get(p)?.name : undefined;
  };

  return (
    <ReportPage
      title="Trial Balance"
      description="Ledger balances from the journal · P&L ledgers start each period at zero (earlier profit is brought forward to capital)"
      period={period}
      onExcel={excel}
      filters={
        <>
          <PeriodPicker value={period} onChange={setPeriod} />
          <SearchInput value={q} onChange={setQ} placeholder="Search ledger or group…" />
        </>
      }
      toolbarRight={
        <>
          <Switch checked={showZero} onChange={setShowZero} label="Zero balances" size="sm" />
          <ViewToggle value={view} onChange={setView} options={[{ value: "summary", label: "Group-wise" }, { value: "detailed", label: "Ledger-wise" }]} />
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="table-grid">
          <thead>
            <tr>
              <th rowSpan={2}>Particulars</th>
              <th rowSpan={2} className="w-36 text-right">Opening Balance</th>
              <th colSpan={2} className="text-center">Transactions</th>
              <th colSpan={2} className="text-center">Closing Balance</th>
            </tr>
            <tr>
              <th className="w-32 text-right">Debit</th>
              <th className="w-32 text-right">Credit</th>
              <th className="w-32 text-right">Debit</th>
              <th className="w-32 text-right">Credit</th>
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-fg-muted">No ledger balances.</td></tr>}
            {groups.map((g) => (
              <Fragment key={g.id}>
                <tr className={cn(view === "detailed" && "bg-surface-muted/60")}>
                  <td className="font-bold">
                    {g.name}
                    {parentName(g.id) && <span className="ml-1.5 text-[11px] font-normal text-fg-subtle">({parentName(g.id)})</span>}
                  </td>
                  <td className="amt font-bold"><DrCr value={g.opening} /></td>
                  <td className="amt font-bold"><Amt value={g.debit} blankZero /></td>
                  <td className="amt font-bold"><Amt value={g.credit} blankZero /></td>
                  <td className="amt font-bold">{g.closing > 0 ? <Amt value={g.closing} /> : ""}</td>
                  <td className="amt font-bold">{g.closing < 0 ? <Amt value={-g.closing} /> : ""}</td>
                </tr>
                {view === "detailed" && g.rows.map((r) => (
                  <tr key={r.account}>
                    <td className="pl-6">{r.href && r.href !== "#" ? <Link href={r.href} className="hover:text-primary hover:underline">{r.name}</Link> : r.name}</td>
                    <td className="amt text-fg-muted"><DrCr value={r.opening} /></td>
                    <td className="amt"><Amt value={r.debit} blankZero /></td>
                    <td className="amt"><Amt value={r.credit} blankZero /></td>
                    <td className="amt">{r.closing > 0 ? <Amt value={r.closing} /> : ""}</td>
                    <td className="amt">{r.closing < 0 ? <Amt value={-r.closing} /> : ""}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Grand Total</td>
              <td className="amt"><DrCr value={round2(tb.totals.openingDr - tb.totals.openingCr)} /></td>
              <td className="amt"><Amt value={tb.totals.debit} /></td>
              <td className="amt"><Amt value={tb.totals.credit} /></td>
              <td className="amt"><Amt value={tb.totals.closingDr} /></td>
              <td className="amt"><Amt value={tb.totals.closingCr} /></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className={cn("flex items-center gap-1.5 border-t border-border px-3 py-2 text-xs", tallied ? "text-green" : "text-red-700 dark:text-red-400")}>
        {tallied ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
        {tallied ? "Trial balance tallies: total debit balances equal total credit balances." : `Difference of ${round2(tb.totals.closingDr - tb.totals.closingCr)} – check unbalanced entries.`}
        {q && <span className="ml-2 text-amber-700 dark:text-amber-400">(Filtered – grand total is for all ledgers)</span>}
      </div>
    </ReportPage>
  );
}
