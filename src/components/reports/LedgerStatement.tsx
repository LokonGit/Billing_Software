"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { PostingKind } from "@/types";
import { Amt, DrCr } from "@/components/common/Amount";
import { SearchInput } from "@/components/common/SearchInput";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { accountLedger, type Books, type LedgerLine } from "@/lib/ledger";
import { exportToExcel } from "@/utils/export";
import { formatDate } from "@/utils/format";
import { cn } from "@/utils/cn";

export interface LedgerStatementData {
  opening: number;
  lines: LedgerLine[];
  closing: number;
  debit: number;
  credit: number;
}

export function useLedger(books: Books, accountId: string, from: string, to: string): LedgerStatementData | null {
  return useMemo(() => (accountId && books.accounts.has(accountId) ? accountLedger(books, accountId, from, to) : null), [books, accountId, from, to]);
}

export function exportLedger(name: string, data: LedgerStatementData, from: string) {
  const rows = [
    { date: from, particulars: "Opening Balance", kind: "", voucherNo: "", debit: data.opening > 0 ? data.opening : 0, credit: data.opening < 0 ? -data.opening : 0, balance: data.opening, narration: "" },
    ...data.lines.map((l) => ({ date: l.date, particulars: l.particulars, kind: l.kind, voucherNo: l.voucherNo, debit: l.debit, credit: l.credit, balance: l.balance, narration: l.narration })),
  ];
  exportToExcel(`ledger-${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`, rows, [
    { header: "Date", value: (r) => r.date }, { header: "Particulars", value: (r) => r.particulars }, { header: "Voucher Type", value: (r) => r.kind },
    { header: "Voucher No", value: (r) => r.voucherNo }, { header: "Debit", value: (r) => r.debit }, { header: "Credit", value: (r) => r.credit },
    { header: "Balance (Dr+/Cr-)", value: (r) => r.balance }, { header: "Narration", value: (r) => r.narration },
  ]);
}

/**
 * Conventional ledger account: Date · Particulars · Vch Type · Vch No · Debit · Credit · Balance,
 * framed by opening and closing balances. Every voucher drills down to its source document.
 */
export function LedgerStatement({
  data, from, to, debitLabel = "Debit", creditLabel = "Credit", showNarration = true, filterable = true, emptyText = "No transactions in this period.",
}: {
  data: LedgerStatementData;
  from: string;
  to: string;
  debitLabel?: string;
  creditLabel?: string;
  showNarration?: boolean;
  filterable?: boolean;
  emptyText?: string;
}) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const kinds = [...new Set(data.lines.map((l) => l.kind))] as PostingKind[];
  const lines = data.lines.filter((l) => (!kind || l.kind === kind) && (!q || `${l.particulars} ${l.voucherNo} ${l.narration}`.toLowerCase().includes(q.toLowerCase())));
  const filtered = lines.length !== data.lines.length;

  return (
    <div>
      {filterable && data.lines.length > 0 && (
        <div className="no-print flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
          <SearchInput value={q} onChange={setQ} placeholder="Search particulars, voucher, narration…" />
          {kinds.length > 1 && <FilterDropdown label="Voucher type" value={kind} onChange={setKind} options={kinds} />}
          {filtered && <span className="text-xs text-amber-700 dark:text-amber-400">Filtered view – running balance shown from the full ledger</span>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="table-grid">
          <thead>
            <tr>
              <th className="w-24">Date</th>
              <th>Particulars</th>
              <th className="w-28">Vch Type</th>
              <th className="w-32">Vch No.</th>
              <th className="w-32 text-right">{debitLabel}</th>
              <th className="w-32 text-right">{creditLabel}</th>
              <th className="w-36 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-surface-muted/60 font-medium">
              <td>{formatDate(from)}</td>
              <td colSpan={3}>Opening Balance</td>
              <td className="amt">{data.opening > 0 ? <Amt value={data.opening} /> : ""}</td>
              <td className="amt">{data.opening < 0 ? <Amt value={-data.opening} /> : ""}</td>
              <td className="amt"><DrCr value={data.opening} /></td>
            </tr>
            {lines.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-fg-muted">{emptyText}</td></tr>
            )}
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{formatDate(l.date)}</td>
                <td>
                  <span className="block">{l.debit ? "To " : "By "}{l.particulars}</span>
                  {showNarration && l.narration && <span className="block text-[11px] text-fg-subtle">{l.narration}</span>}
                </td>
                <td className="text-fg-muted">{l.kind}</td>
                <td>{l.href ? <Link href={l.href} className="font-medium text-primary hover:underline">{l.voucherNo}</Link> : <span className="font-medium">{l.voucherNo}</span>}</td>
                <td className="amt">{l.debit ? <Amt value={l.debit} /> : ""}</td>
                <td className="amt">{l.credit ? <Amt value={l.credit} /> : ""}</td>
                <td className="amt"><DrCr value={l.balance} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>Total for the period{filtered ? " (all entries)" : ""}</td>
              <td className="amt"><Amt value={data.debit} /></td>
              <td className="amt"><Amt value={data.credit} /></td>
              <td></td>
            </tr>
            <tr>
              <td>{formatDate(to)}</td>
              <td colSpan={3}>Closing Balance</td>
              <td className="amt">{data.closing < 0 ? <Amt value={-data.closing} /> : ""}</td>
              <td className="amt">{data.closing > 0 ? <Amt value={data.closing} /> : ""}</td>
              <td className={cn("amt")}><DrCr value={data.closing} /></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="no-print border-t border-border px-3 py-1.5 text-[11px] text-fg-subtle">
        Closing balance is shown on the opposite side so that both columns total equally (conventional ledger balancing).
      </p>
    </div>
  );
}
