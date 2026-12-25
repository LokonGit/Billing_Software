"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Amt } from "@/components/common/Amount";
import { DataTable, type Column } from "@/components/common/DataTable";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { Switch } from "@/components/ui/Toggle";
import { useBooks } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { isPosted } from "@/lib/billing";
import { resolveMoneyAccount } from "@/lib/ledger";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useBillStore } from "@/lib/store/useBillStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { inRange } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";

interface Row {
  id: string;
  date: string;
  number: string;
  href: string;
  source: "Voucher" | "With Bill";
  party: string;
  partyHref?: string;
  mode: string;
  account: string;
  accountId: string;
  instrument: string;
  amount: number;
  adjusted: number;
  onAccount: number;
  narration: string;
}

/**
 * Receipt Register / Payment Register: every receipt or payment voucher, plus money received or
 * paid together with bills, with mode, cash/bank account, instrument and bill-wise adjustment.
 */
export function VoucherRegister({ type }: { type: "receipt" | "payment" }) {
  const vouchers = useVoucherStore((s) => s.vouchers);
  const bills = useBillStore((s) => s.bills);
  const banks = useAccountStore((s) => s.banks);
  const modeAccounts = useSettingsStore((s) => s.accounting.modeAccounts);
  const books = useBooks();
  const [period, setPeriod] = usePeriod();
  const [view, setView] = useState<"voucher" | "party" | "mode" | "account">("voucher");
  const [withBills, setWithBills] = useState(true);
  const [mode, setMode] = useState("");
  const [account, setAccount] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounce(search.toLowerCase());
  const isReceipt = type === "receipt";
  const title = isReceipt ? "Receipt Register" : "Payment Register";
  const accName = (id: string) => books.accounts.get(id)?.name ?? id;

  const all = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const v of vouchers) {
      if (v.type !== type || v.status !== "Posted" || !inRange(v.date, period.from, period.to)) continue;
      const accId = resolveMoneyAccount(v.accountId, v.mode, books.accounts, modeAccounts ?? {}, banks);
      const adjusted = v.counterparty === "party" ? Math.min(round2(v.allocations.reduce((s, a) => s + (Number(a.amount) || 0), 0)), v.amount) : 0;
      const party = v.counterparty === "party" ? v.partyName || accName(v.partyId) : v.lines.map((l) => accName(l.accountId)).join(", ");
      out.push({
        id: v.id, date: v.date, number: v.number, href: `/vouchers/${type}/${v.id}`, source: "Voucher", party,
        partyHref: v.counterparty === "party" ? `/masters/parties/${v.partyId}` : undefined, mode: v.mode, account: accName(accId), accountId: accId,
        instrument: [v.instrumentNo, v.reference].filter(Boolean).join(" · "), amount: round2(v.amount), adjusted: v.counterparty === "party" ? round2(adjusted) : 0,
        onAccount: v.counterparty === "party" ? round2(v.amount - adjusted) : 0, narration: v.narration,
      });
    }
    if (withBills) {
      const types = isReceipt ? ["sales", "purchase-return"] : ["purchase", "sales-return"];
      for (const b of bills) {
        if (!isPosted(b) || !types.includes(b.type)) continue;
        b.payments.forEach((p, i) => {
          if (!(p.amount > 0) || !inRange(p.date || b.date, period.from, period.to)) return;
          const accId = resolveMoneyAccount(p.accountId, p.mode, books.accounts, modeAccounts ?? {}, banks);
          out.push({
            id: `${b.id}:${i}`, date: p.date || b.date, number: b.number, href: `/bills/${b.type}/${b.id}`, source: "With Bill", party: b.partyName, partyHref: `/masters/parties/${b.partyId}`,
            mode: p.mode, account: accName(accId), accountId: accId, instrument: p.reference, amount: round2(p.amount), adjusted: round2(p.amount), onAccount: 0, narration: p.notes,
          });
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vouchers, bills, type, period, withBills, books, banks, modeAccounts]);

  const rows = all.filter((r) => (!mode || r.mode === mode) && (!account || r.accountId === account) && (!q || `${r.number} ${r.party} ${r.instrument} ${r.narration}`.toLowerCase().includes(q)));
  const sum = (f: (r: Row) => number) => round2(rows.reduce((s, r) => s + f(r), 0));
  const modes = [...new Set(all.map((r) => r.mode))].sort();
  const accounts = [...new Map(all.map((r) => [r.accountId, r.account])).entries()].map(([value, label]) => ({ value, label }));

  const groups = useMemo(() => {
    if (view === "voucher") return [];
    const map = new Map<string, { key: string; label: string; count: number; amount: number; adjusted: number; onAccount: number }>();
    for (const r of rows) {
      const key = view === "party" ? r.party : view === "mode" ? r.mode : r.account;
      const g = map.get(key) ?? { key, label: key, count: 0, amount: 0, adjusted: 0, onAccount: 0 };
      g.count++;
      g.amount = round2(g.amount + r.amount);
      g.adjusted = round2(g.adjusted + r.adjusted);
      g.onAccount = round2(g.onAccount + r.onAccount);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount);
  }, [rows, view]);

  const columns: Column<Row>[] = [
    { key: "date", header: "Date", sortValue: (r) => r.date + r.number, render: (r) => formatDate(r.date) },
    { key: "number", header: "Vch No.", sortValue: (r) => r.number, render: (r) => <Link href={r.href} className="font-medium text-primary hover:underline">{r.number}</Link> },
    { key: "source", header: "Source", render: (r) => <span className="text-fg-muted">{r.source === "Voucher" ? (isReceipt ? "Receipt" : "Payment") : "With bill"}</span> },
    { key: "party", header: "Particulars", sortValue: (r) => r.party, render: (r) => (r.partyHref ? <Link href={r.partyHref} className="block max-w-[14rem] truncate hover:text-primary hover:underline" title={r.party}>{r.party}</Link> : <span className="block max-w-[14rem] truncate">{r.party}</span>) },
    { key: "mode", header: "Mode", sortValue: (r) => r.mode, render: (r) => r.mode },
    { key: "account", header: isReceipt ? "Deposited To" : "Paid From", sortValue: (r) => r.account, render: (r) => <span className="text-fg-muted">{r.account}</span> },
    { key: "instrument", header: "Cheque / UTR / Ref", render: (r) => <span className="font-mono text-[11px] text-fg-muted">{r.instrument || "—"}</span> },
    { key: "adjusted", header: "Against Bills", align: "right", render: (r) => <Amt value={r.adjusted} blankZero />, footer: <Amt value={sum((r) => r.adjusted)} /> },
    { key: "onAccount", header: "On Account", align: "right", render: (r) => <Amt value={r.onAccount} blankZero />, footer: <Amt value={sum((r) => r.onAccount)} /> },
    { key: "amount", header: "Amount", align: "right", sortValue: (r) => r.amount, render: (r) => <Amt value={r.amount} className="font-medium" />, footer: <Amt value={sum((r) => r.amount)} /> },
  ];

  const excel = () =>
    exportToExcel(`${type}-register-${period.from}-${period.to}`, rows, [
      { header: "Date", value: (r) => r.date }, { header: "Voucher No", value: (r) => r.number }, { header: "Source", value: (r) => r.source }, { header: "Particulars", value: (r) => r.party },
      { header: "Mode", value: (r) => r.mode }, { header: "Cash/Bank", value: (r) => r.account }, { header: "Instrument/Ref", value: (r) => r.instrument },
      { header: "Against Bills", value: (r) => r.adjusted }, { header: "On Account", value: (r) => r.onAccount }, { header: "Amount", value: (r) => r.amount }, { header: "Narration", value: (r) => r.narration },
    ]);

  const groupLabel = view === "party" ? "Party / Ledger" : view === "mode" ? "Mode" : "Cash / Bank Account";

  return (
    <ReportPage
      title={title}
      description={isReceipt ? "Money received – receipt vouchers and amounts received with invoices" : "Money paid – payment vouchers and amounts paid with purchase bills"}
      period={period}
      onExcel={excel}
      filters={
        <>
          <PeriodPicker value={period} onChange={setPeriod} />
          <FilterDropdown label="Mode" value={mode} onChange={setMode} options={modes} />
          <FilterDropdown label={isReceipt ? "Deposited to" : "Paid from"} value={account} onChange={setAccount} options={accounts} />
          <Switch checked={withBills} onChange={setWithBills} label="Include with-bill amounts" size="sm" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search voucher, party, UTR…" />
        </>
      }
      toolbarRight={<ViewToggle value={view} onChange={setView} options={[{ value: "voucher", label: "Voucher-wise" }, { value: "party", label: "Party-wise" }, { value: "mode", label: "Mode-wise" }, { value: "account", label: "Account-wise" }]} />}
      aside={
        <SummaryStrip
          className="no-print mb-3"
          items={[
            { label: isReceipt ? "Total Received" : "Total Paid", value: formatCurrency(sum((r) => r.amount)), hint: `${rows.length} entries` },
            { label: "Against Bills", value: formatCurrency(sum((r) => r.adjusted)) },
            { label: isReceipt ? "Advances Received" : "Advances Paid", value: formatCurrency(sum((r) => r.onAccount)), hint: "on account" },
            { label: "In Cash", value: formatCurrency(sum((r) => (r.mode === "Cash" ? r.amount : 0))) },
            { label: "Through Bank", value: formatCurrency(sum((r) => (r.mode !== "Cash" ? r.amount : 0))) },
          ]}
        />
      }
    >
      {view === "voucher" ? (
        <DataTable columns={columns} data={rows} rowKey={(r) => r.id} initialSort={{ key: "date", dir: "asc" }} showFooter paginate={false} empty={<p className="py-6 text-center text-fg-muted">No {type}s in this period.</p>} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead><tr><th>{groupLabel}</th><th className="w-24 text-right">Entries</th><th className="w-36 text-right">Against Bills</th><th className="w-32 text-right">On Account</th><th className="w-36 text-right">Amount</th></tr></thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.key}>
                  <td className="font-medium">{g.label}</td>
                  <td className="amt">{g.count}</td>
                  <td className="amt"><Amt value={g.adjusted} blankZero /></td>
                  <td className="amt"><Amt value={g.onAccount} blankZero /></td>
                  <td className="amt font-medium"><Amt value={g.amount} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td className="amt">{rows.length}</td>
                <td className="amt"><Amt value={sum((r) => r.adjusted)} /></td>
                <td className="amt"><Amt value={sum((r) => r.onAccount)} /></td>
                <td className="amt"><Amt value={sum((r) => r.amount)} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </ReportPage>
  );
}
