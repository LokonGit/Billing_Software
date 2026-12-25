"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, FileText, Mail, MapPin, Pencil, Phone, ShoppingCart } from "lucide-react";
import type { Bill, Voucher } from "@/types";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { Amt, DrCr } from "@/components/common/Amount";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { LedgerStatement, exportLedger, useLedger } from "@/components/reports/LedgerStatement";
import { PeriodPicker, ReportPage, usePeriod } from "@/components/reports/ReportKit";
import { BILL_TYPES } from "@/constants/bills";
import { useBooks } from "@/hooks/useBusinessData";
import { isPosted } from "@/lib/billing";
import { agingBucket, billSettlement, PARTY_TYPE_LABEL, type OutstandingDoc } from "@/lib/outstanding";
import { useBillStore } from "@/lib/store/useBillStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { inRange, monthKey, monthLabel } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import { PartyFormModal } from "./PartyFormModal";

type Tab = "overview" | "ledger" | "outstanding" | "billwise" | "sales" | "purchases" | "receipts" | "payments" | "summary";

const TAB_TITLES: Record<Tab, string> = {
  overview: "Financial Position", ledger: "Ledger Account", outstanding: "Outstanding Bills", billwise: "Bill-wise Settlement History", sales: "Sales Register",
  purchases: "Purchase Register", receipts: "Receipt History", payments: "Payment History", summary: "Monthly Dr / Cr Summary",
};

/** Party profile: details, live financial position and every party-wise report. */
export function PartyProfile({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const books = useBooks();
  const party = useMasterStore((s) => s.parties.find((p) => p.id === id));
  const bills = useBillStore((s) => s.bills);
  const vouchers = useVoucherStore((s) => s.vouchers);
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "overview");
  const [period, setPeriod] = usePeriod();
  const [editing, setEditing] = useState(false);
  const ledger = useLedger(books, id, period.from, period.to);

  const partyBills = useMemo(() => bills.filter((b) => b.partyId === id).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number)), [bills, id]);
  const partyVouchers = useMemo(() => vouchers.filter((v) => v.partyId === id || v.lines.some((l) => l.accountId === id)).sort((a, b) => b.date.localeCompare(a.date)), [vouchers, id]);
  const docs = useMemo(() => books.outstanding.byParty.get(id) ?? [], [books, id]);
  const position = books.outstanding.positions.get(id);

  const figures = useMemo(() => {
    const f = { sales: 0, purchases: 0, creditNotes: 0, debitNotes: 0, received: 0, paid: 0, journal: 0 };
    for (const p of books.byAccount.get(id) ?? []) {
      if (!inRange(p.date, period.from, period.to)) continue;
      if (p.kind === "Sales") f.sales += p.debit - p.credit;
      else if (p.kind === "Purchase") f.purchases += p.credit - p.debit;
      else if (p.kind === "Credit Note") f.creditNotes += p.credit - p.debit;
      else if (p.kind === "Debit Note") f.debitNotes += p.debit - p.credit;
      else if (p.kind === "Receipt") f.received += p.credit - p.debit;
      else if (p.kind === "Payment") f.paid += p.debit - p.credit;
      else if (p.kind === "Journal") f.journal += p.debit - p.credit;
    }
    return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, round2(v)])) as typeof f;
  }, [books, id, period]);

  const monthly = useMemo(() => {
    if (!ledger) return [];
    const map = new Map<string, { debit: number; credit: number; closing: number }>();
    for (const l of ledger.lines) {
      const k = monthKey(l.date);
      const m = map.get(k) ?? { debit: 0, credit: 0, closing: 0 };
      m.debit += l.debit;
      m.credit += l.credit;
      m.closing = l.balance;
      map.set(k, m);
    }
    return [...map.entries()].map(([k, v]) => ({ key: k, ...v }));
  }, [ledger]);

  if (!party) return <div className="card"><EmptyState title="Party not found" action={<Link href="/masters/parties" className="text-primary">Back to Party Master</Link>} /></div>;

  const pendingDocs = docs.filter((d) => d.outstanding > 0.004);
  const salesBills = partyBills.filter((b) => (b.type === "sales" || b.type === "sales-return") && inRange(b.date, period.from, period.to));
  const purchaseBills = partyBills.filter((b) => (b.type === "purchase" || b.type === "purchase-return") && inRange(b.date, period.from, period.to));
  const receipts = partyVouchers.filter((v) => v.type === "receipt" && inRange(v.date, period.from, period.to));
  const payments = partyVouchers.filter((v) => v.type === "payment" && inRange(v.date, period.from, period.to));
  const isDr = party.type !== "Creditor";
  const isCr = party.type !== "Debtor";

  const onExcel = () => {
    if (tab === "ledger" && ledger) return exportLedger(party.name, ledger, period.from);
    if (tab === "outstanding") return exportToExcel(`${party.name}-outstanding`, pendingDocs, docColumns);
    if (tab === "sales" || tab === "purchases") return exportToExcel(`${party.name}-${tab}`, tab === "sales" ? salesBills : purchaseBills, billColumns(books.outstanding));
    if (tab === "receipts" || tab === "payments") return exportToExcel(`${party.name}-${tab}`, tab === "receipts" ? receipts : payments, voucherColumns);
    if (tab === "summary") return exportToExcel(`${party.name}-monthly`, monthly, [{ header: "Month", value: (m) => monthLabel(m.key) }, { header: "Debit", value: (m) => m.debit }, { header: "Credit", value: (m) => m.credit }, { header: "Closing (Dr+)", value: (m) => m.closing }]);
    return exportToExcel(`${party.name}-billwise`, docs, docColumns);
  };

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "overview", label: "Overview" },
    { value: "ledger", label: "Ledger" },
    { value: "outstanding", label: "Outstanding", count: pendingDocs.length },
    { value: "billwise", label: "Bill-wise History" },
    ...(isDr ? [{ value: "sales" as Tab, label: "Sales" }, { value: "receipts" as Tab, label: "Receipts" }] : []),
    ...(isCr ? [{ value: "purchases" as Tab, label: "Purchases" }, { value: "payments" as Tab, label: "Payments" }] : []),
    { value: "summary", label: "Dr/Cr Summary" },
  ];

  return (
    <ReportPage
      title={`${party.name} – ${TAB_TITLES[tab]}`}
      breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Party Master", href: "/masters/parties" }, { label: party.name }]}
      period={period}
      subtitle={[party.gstin && `GSTIN ${party.gstin}`, [party.city, party.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
      onExcel={onExcel}
      filters={<Tabs size="sm" value={tab} onChange={(t) => { setTab(t); router.replace(`/masters/parties/${id}?tab=${t}`, { scroll: false }); }} items={tabs} />}
      toolbarRight={<PeriodPicker value={period} onChange={setPeriod} />}
      aside={
        <div className="card no-print mb-3 grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="border-b border-border p-3 lg:border-b-0 lg:border-r">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[13px] font-bold">{party.name}</h2>
                  <StatusBadge status={party.type} />
                  {party.status === "Inactive" && <StatusBadge status="Inactive" />}
                </div>
                <p className="text-[11px] text-fg-muted">{PARTY_TYPE_LABEL[party.type]} · {party.type === "Creditor" ? "Sundry Creditors" : "Sundry Debtors"}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Pencil /> Alter</Button>
            </div>
            <dl className="mt-2 space-y-1 text-[12px]">
              <p className="flex items-center gap-1.5 text-fg-muted"><Phone className="h-3.5 w-3.5" /> {party.contactPerson ? `${party.contactPerson} · ` : ""}{party.mobile}{party.altMobile ? ` / ${party.altMobile}` : ""}</p>
              {party.email && <p className="flex items-center gap-1.5 text-fg-muted"><Mail className="h-3.5 w-3.5" /> {party.email}</p>}
              <p className="flex items-start gap-1.5 text-fg-muted"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {[party.address1, party.address2, party.area, party.city, party.state, party.pin].filter(Boolean).join(", ")}</p>
              <p className="text-fg-muted">GSTIN <span className="font-mono text-fg">{party.gstin || "Unregistered"}</span>{party.pan ? <> · PAN <span className="font-mono text-fg">{party.pan}</span></> : null}</p>
              <p className="text-fg-muted">Credit: {party.creditDays} days{party.creditLimit ? ` · limit ${formatCurrency(party.creditLimit)}` : ""}</p>
            </dl>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {isDr && <Button size="sm" variant="secondary" onClick={() => router.push(`/vouchers/receipt/new?party=${id}`)}><ArrowDownToLine /> Receipt</Button>}
              {isCr && <Button size="sm" variant="secondary" onClick={() => router.push(`/vouchers/payment/new?party=${id}`)}><ArrowUpFromLine /> Payment</Button>}
              {isDr && <Button size="sm" variant="ghost" onClick={() => router.push(`/bills/sales/new`)}><FileText /> Sale</Button>}
              {isCr && <Button size="sm" variant="ghost" onClick={() => router.push(`/bills/purchase/new`)}><ShoppingCart /> Purchase</Button>}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4">
            {[
              ["Opening balance", <DrCr key="o" value={party.openingBalance} />],
              ["Current balance", <DrCr key="c" value={position?.net ?? 0} colored />],
              ["Sales outstanding", <Amt key="so" value={position?.receivable ?? 0} />],
              ["Purchase outstanding", <Amt key="po" value={position?.payable ?? 0} />],
              ["Total sales", <Amt key="s" value={figures.sales} />],
              ["Total purchases", <Amt key="p" value={figures.purchases} />],
              ["Total received", <Amt key="r" value={figures.received} />],
              ["Total paid", <Amt key="pd" value={figures.paid} />],
              ["Credit notes (returns in)", <Amt key="cn" value={figures.creditNotes} />],
              ["Debit notes (returns out)", <Amt key="dn" value={figures.debitNotes} />],
              ["Advance received", <Amt key="ar" value={position?.advanceReceived ?? 0} />],
              ["Advance paid", <Amt key="ap" value={position?.advancePaid ?? 0} />],
            ].map(([k, v], i) => (
              <div key={i} className={cn("border-b border-border px-3 py-2", i % 4 !== 3 && "sm:border-r")}>
                <p className="text-[11px] font-bold uppercase tracking-wide text-fg-subtle">{k}</p>
                <p className="mt-0.5 text-[13px] font-bold">{v}</p>
              </div>
            ))}
            <p className="col-span-2 px-3 py-1.5 text-[11px] text-fg-subtle sm:col-span-4">Period figures for {formatDate(period.from)} – {formatDate(period.to)}; balances and outstanding are as on today.</p>
          </div>
        </div>
      }
    >
      {tab === "overview" && (
        <div className="grid gap-0 lg:grid-cols-2">
          <div className="border-b border-border lg:border-b-0 lg:border-r">
            <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Financial position</p>
            <table className="table-grid">
              <tbody>
                <tr><td>Pending sales bills & debit balances (receivable)</td><td className="amt"><Amt value={position?.receivable ?? 0} /></td></tr>
                <tr><td>Less: advance received / unadjusted receipts</td><td className="amt"><Amt value={-(position?.advanceReceived ?? 0)} /></td></tr>
                <tr><td>Pending purchase bills & credit balances (payable)</td><td className="amt"><Amt value={-(position?.payable ?? 0)} /></td></tr>
                <tr><td>Add: advance paid / unadjusted payments</td><td className="amt"><Amt value={position?.advancePaid ?? 0} /></td></tr>
                <tr><td>Overdue (receivable + payable)</td><td className="amt"><Amt value={position?.overdue ?? 0} /></td></tr>
              </tbody>
              <tfoot><tr><td>Net balance as per ledger</td><td className="amt"><DrCr value={position?.net ?? 0} /></td></tr></tfoot>
            </table>
            <p className="px-3 py-2 text-[11px] text-fg-muted">{(position?.net ?? 0) > 0 ? `${party.name} owes you ${formatCurrency(position?.net ?? 0)}.` : (position?.net ?? 0) < 0 ? `You owe ${party.name} ${formatCurrency(-(position?.net ?? 0))}.` : "The account is settled."}</p>
          </div>
          <div>
            <p className="section-title border-b border-border bg-surface-muted px-2 py-1">Ageing of pending bills</p>
            <AgeingTable docs={pendingDocs} />
            <p className="section-title border-y border-border px-3 py-2">Recent transactions</p>
            <table className="table-grid">
              <tbody>
                {(ledger?.lines ?? []).slice(-8).reverse().map((l) => (
                  <tr key={l.id}><td className="whitespace-nowrap">{formatDate(l.date)}</td><td>{l.kind}</td><td>{l.href ? <Link className="text-primary hover:underline" href={l.href}>{l.voucherNo}</Link> : l.voucherNo}</td><td className="amt">{l.debit ? <><Amt value={l.debit} /> Dr</> : <><Amt value={l.credit} /> Cr</>}</td></tr>
                ))}
                {!ledger?.lines.length && <tr><td className="py-4 text-center text-fg-muted">No transactions in this period.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "ledger" && ledger && <LedgerStatement data={ledger} from={period.from} to={period.to} />}

      {tab === "outstanding" && <DocTable docs={pendingDocs} empty="No pending bills – the party has no outstanding." />}
      {tab === "billwise" && <BillwiseHistory docs={docs.filter((d) => inRange(d.date, period.from, period.to) || d.outstanding > 0.004)} />}
      {(tab === "sales" || tab === "purchases") && <BillRegister bills={tab === "sales" ? salesBills : purchaseBills} />}
      {(tab === "receipts" || tab === "payments") && <VoucherHistory vouchers={tab === "receipts" ? receipts : payments} />}
      {tab === "summary" && (
        <table className="table-grid">
          <thead><tr><th>Month</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Closing Balance</th></tr></thead>
          <tbody>
            {ledger && <tr className="bg-surface-muted/60"><td>Opening balance</td><td></td><td></td><td className="amt"><DrCr value={ledger.opening} /></td></tr>}
            {monthly.map((m) => <tr key={m.key}><td>{monthLabel(m.key)}</td><td className="amt"><Amt value={m.debit} blankZero /></td><td className="amt"><Amt value={m.credit} blankZero /></td><td className="amt"><DrCr value={m.closing} /></td></tr>)}
          </tbody>
          {ledger && <tfoot><tr><td>Total</td><td className="amt"><Amt value={ledger.debit} /></td><td className="amt"><Amt value={ledger.credit} /></td><td className="amt"><DrCr value={ledger.closing} /></td></tr></tfoot>}
        </table>
      )}
      <PartyFormModal open={editing} party={party} onClose={() => setEditing(false)} />
    </ReportPage>
  );
}

const docColumns = [
  { header: "Bill No", value: (d: OutstandingDoc) => d.number }, { header: "Type", value: (d: OutstandingDoc) => d.kind }, { header: "Date", value: (d: OutstandingDoc) => d.date },
  { header: "Due Date", value: (d: OutstandingDoc) => d.dueDate }, { header: "Bill Amount", value: (d: OutstandingDoc) => d.amount }, { header: "Settled", value: (d: OutstandingDoc) => d.settled },
  { header: "Outstanding", value: (d: OutstandingDoc) => d.outstanding }, { header: "Overdue Days", value: (d: OutstandingDoc) => d.overdueDays }, { header: "Side", value: (d: OutstandingDoc) => (d.side === "receivable" ? "Receivable" : "Payable") },
];
const billColumns = (book: Parameters<typeof billSettlement>[1]) => [
  { header: "Date", value: (b: Bill) => b.date }, { header: "Bill No", value: (b: Bill) => b.number }, { header: "Type", value: (b: Bill) => BILL_TYPES[b.type].label },
  { header: "Taxable", value: (b: Bill) => b.totals.taxable }, { header: "Tax", value: (b: Bill) => b.totals.cgst + b.totals.sgst + b.totals.igst }, { header: "Total", value: (b: Bill) => b.totals.grandTotal },
  { header: "Settled", value: (b: Bill) => billSettlement(b, book).settled }, { header: "Outstanding", value: (b: Bill) => billSettlement(b, book).outstanding }, { header: "Status", value: (b: Bill) => billSettlement(b, book).status },
];
const voucherColumns = [
  { header: "Date", value: (v: Voucher) => v.date }, { header: "Voucher No", value: (v: Voucher) => v.number }, { header: "Mode", value: (v: Voucher) => v.mode },
  { header: "Instrument", value: (v: Voucher) => v.instrumentNo }, { header: "Amount", value: (v: Voucher) => v.amount }, { header: "Adjusted", value: (v: Voucher) => v.allocations.reduce((s, a) => s + a.amount, 0) }, { header: "Status", value: (v: Voucher) => v.status },
];

function AgeingTable({ docs }: { docs: OutstandingDoc[] }) {
  const buckets = ["Current", "1-30", "31-60", "61-90", "90+"] as const;
  const sum = (side: "receivable" | "payable", b: string) => docs.filter((d) => d.side === side && agingBucket(d.overdueDays) === b).reduce((s, d) => s + d.outstanding, 0);
  return (
    <table className="table-grid">
      <thead><tr><th></th>{buckets.map((b) => <th key={b} className="text-right">{b === "Current" ? "Not due" : `${b} days`}</th>)}</tr></thead>
      <tbody>
        <tr><td>Receivable</td>{buckets.map((b) => <td key={b} className="amt"><Amt value={sum("receivable", b)} blankZero /></td>)}</tr>
        <tr><td>Payable</td>{buckets.map((b) => <td key={b} className="amt"><Amt value={sum("payable", b)} blankZero /></td>)}</tr>
      </tbody>
    </table>
  );
}

export function DocTable({ docs, empty, showParty = false }: { docs: OutstandingDoc[]; empty: string; showParty?: boolean }) {
  const total = (k: "amount" | "settled" | "outstanding") => docs.reduce((s, d) => s + d[k], 0);
  return (
    <div className="overflow-x-auto">
      <table className="table-grid">
        <thead><tr><th>Bill No.</th>{showParty && <th>Party</th>}<th>Type</th><th>Bill Date</th><th>Due Date</th><th className="text-right">Original</th><th className="text-right">Paid / Adjusted</th><th className="text-right">Remaining</th><th className="text-right">Overdue</th><th>Ageing</th></tr></thead>
        <tbody>
          {docs.length === 0 && <tr><td colSpan={showParty ? 10 : 9} className="py-6 text-center text-fg-muted">{empty}</td></tr>}
          {docs.map((d) => (
            <tr key={d.docId}>
              <td className="font-medium">{d.href ? <Link href={d.href} className="text-primary hover:underline">{d.number}</Link> : d.number}</td>
              {showParty && <td><Link href={`/masters/parties/${d.partyId}`} className="hover:text-primary">{d.partyName}</Link></td>}
              <td className="text-fg-muted">{d.kind}{d.side === "payable" && d.kind !== "Purchase" ? " (Cr)" : ""}</td>
              <td>{formatDate(d.date)}</td>
              <td>{formatDate(d.dueDate)}</td>
              <td className="amt"><Amt value={d.amount} /></td>
              <td className="amt"><Amt value={d.settled} blankZero /></td>
              <td className="amt font-bold"><Amt value={d.outstanding} /></td>
              <td className={cn("amt", d.overdueDays > 0 && "text-red-700 dark:text-red-400")}>{d.overdueDays > 0 ? `${d.overdueDays} d` : "—"}</td>
              <td className="text-fg-muted">{agingBucket(d.overdueDays) === "Current" ? "Not due" : `${agingBucket(d.overdueDays)} days`}</td>
            </tr>
          ))}
        </tbody>
        {docs.length > 0 && <tfoot><tr><td colSpan={showParty ? 5 : 4}>Total ({docs.length})</td><td className="amt"><Amt value={total("amount")} /></td><td className="amt"><Amt value={total("settled")} /></td><td className="amt"><Amt value={total("outstanding")} /></td><td colSpan={2}></td></tr></tfoot>}
      </table>
    </div>
  );
}

function BillwiseHistory({ docs }: { docs: OutstandingDoc[] }) {
  if (!docs.length) return <p className="py-6 text-center text-fg-muted">No bills in this period.</p>;
  return (
    <table className="table-grid">
      <thead><tr><th>Bill / Settlement</th><th>Date</th><th>Type</th><th>Mode</th><th className="text-right">Amount</th><th className="text-right">Balance</th></tr></thead>
      <tbody>
        {[...docs].sort((a, b) => a.date.localeCompare(b.date)).map((d) => {
          let bal = d.amount;
          return [
            <tr key={d.docId} className="bg-surface-muted/60 font-medium">
              <td>{d.href ? <Link href={d.href} className="text-primary hover:underline">{d.number}</Link> : d.number}</td><td>{formatDate(d.date)}</td><td>{d.kind}</td><td></td>
              <td className="amt"><Amt value={d.amount} /></td><td className="amt"><Amt value={d.amount} /></td>
            </tr>,
            ...d.settlements.map((s, i) => {
              bal = round2(bal - s.amount);
              return (
                <tr key={`${d.docId}-${i}`}>
                  <td className="pl-8">{s.href ? <Link href={s.href} className="hover:text-primary">{s.voucherNo}</Link> : s.voucherNo}</td><td>{formatDate(s.date)}</td><td className="text-fg-muted">{s.kind}</td><td className="text-fg-muted">{s.mode ?? ""}</td>
                  <td className="amt"><Amt value={-s.amount} /></td><td className="amt"><Amt value={bal} /></td>
                </tr>
              );
            }),
          ];
        })}
      </tbody>
    </table>
  );
}

function BillRegister({ bills }: { bills: Bill[] }) {
  const books = useBooks();
  const posted = bills.filter(isPosted);
  const sign = (b: Bill) => (b.type.endsWith("return") ? -1 : 1);
  return (
    <table className="table-grid">
      <thead><tr><th>Date</th><th>Bill No.</th><th>Type</th><th className="text-right">Taxable</th><th className="text-right">GST</th><th className="text-right">Total</th><th className="text-right">Settled</th><th className="text-right">Outstanding</th><th>Status</th></tr></thead>
      <tbody>
        {bills.length === 0 && <tr><td colSpan={9} className="py-6 text-center text-fg-muted">No bills in this period.</td></tr>}
        {bills.map((b) => {
          const st = billSettlement(b, books.outstanding);
          return (
            <tr key={b.id} className={cn(!isPosted(b) && "opacity-60")}>
              <td>{formatDate(b.date)}</td>
              <td><Link href={`/bills/${b.type}/${b.id}`} className="font-medium text-primary hover:underline">{b.number}</Link></td>
              <td className="text-fg-muted">{BILL_TYPES[b.type].short}</td>
              <td className="amt"><Amt value={sign(b) * b.totals.taxable} /></td>
              <td className="amt"><Amt value={sign(b) * (b.totals.cgst + b.totals.sgst + b.totals.igst)} /></td>
              <td className="amt font-medium"><Amt value={sign(b) * b.totals.grandTotal} /></td>
              <td className="amt"><Amt value={st.settled} blankZero /></td>
              <td className="amt"><Amt value={st.outstanding} blankZero /></td>
              <td><StatusBadge status={st.status} /></td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3}>Net (posted)</td>
          <td className="amt"><Amt value={posted.reduce((s, b) => s + sign(b) * b.totals.taxable, 0)} /></td>
          <td className="amt"><Amt value={posted.reduce((s, b) => s + sign(b) * (b.totals.cgst + b.totals.sgst + b.totals.igst), 0)} /></td>
          <td className="amt"><Amt value={posted.reduce((s, b) => s + sign(b) * b.totals.grandTotal, 0)} /></td>
          <td colSpan={3}></td>
        </tr>
      </tfoot>
    </table>
  );
}

function VoucherHistory({ vouchers }: { vouchers: Voucher[] }) {
  const books = useBooks();
  const posted = vouchers.filter((v) => v.status === "Posted");
  return (
    <table className="table-grid">
      <thead><tr><th>Date</th><th>Vch No.</th><th>Mode</th><th>Cash / Bank</th><th>Chq / UTR</th><th>Adjusted Against</th><th className="text-right">Amount</th><th className="text-right">On Account</th></tr></thead>
      <tbody>
        {vouchers.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-fg-muted">No vouchers in this period.</td></tr>}
        {vouchers.map((v) => {
          const adj = v.allocations.reduce((s, a) => s + a.amount, 0);
          return (
            <tr key={v.id} className={cn(v.status === "Cancelled" && "opacity-50 line-through")}>
              <td>{formatDate(v.date)}</td>
              <td><Link href={`/vouchers/${v.type}/${v.id}`} className="font-medium text-primary hover:underline">{v.number}</Link></td>
              <td className="text-fg-muted">{v.mode}</td>
              <td className="text-fg-muted">{books.accounts.get(v.accountId)?.name}</td>
              <td className="font-mono text-xs">{v.instrumentNo || "—"}</td>
              <td className="text-xs">{v.allocations.map((a) => `${books.outstanding.docs.get(a.docId)?.number ?? "?"} (${formatCurrency(a.amount)})`).join(", ") || "—"}</td>
              <td className="amt font-medium"><Amt value={v.amount} /></td>
              <td className="amt"><Amt value={v.counterparty === "party" ? round2(v.amount - adj) : 0} blankZero /></td>
            </tr>
          );
        })}
      </tbody>
      <tfoot><tr><td colSpan={6}>Total (posted)</td><td className="amt"><Amt value={posted.reduce((s, v) => s + v.amount, 0)} /></td><td className="amt"><Amt value={posted.reduce((s, v) => s + v.amount - v.allocations.reduce((x, a) => x + a.amount, 0), 0)} /></td></tr></tfoot>
    </table>
  );
}
