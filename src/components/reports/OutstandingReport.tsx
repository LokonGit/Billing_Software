"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { HandCoins } from "lucide-react";
import { Amt, DrCr } from "@/components/common/Amount";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { Switch } from "@/components/ui/Toggle";
import { useBooks } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { AGING_BUCKETS, agingBucket, buildOutstanding, type DocSide, type OutstandingDoc } from "@/lib/outstanding";
import { useBillStore } from "@/lib/store/useBillStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { todayISO } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import { PeriodPicker, ReportPage, ViewToggle } from "./ReportKit";

type Bucket = (typeof AGING_BUCKETS)[number];
const BUCKET_LABEL: Record<Bucket, string> = { Current: "Not due", "1-30": "1–30 days", "31-60": "31–60 days", "61-90": "61–90 days", "90+": "Over 90 days" };

interface PartyRow {
  partyId: string;
  name: string;
  type: string;
  city: string;
  docs: OutstandingDoc[];
  pending: number;
  onAccount: number;
  net: number;
  overdue: number;
  buckets: Record<Bucket, number>;
  oldest: number;
}

function overdueTone(days: number) {
  if (days > 90) return "font-bold text-red-700 dark:text-red-400";
  if (days > 30) return "text-orange-700 dark:text-orange-400";
  if (days > 0) return "text-amber-700 dark:text-amber-400";
  return "text-fg-subtle";
}

/**
 * Outstanding receivables (Debtors) or payables (Creditors) as on any date, derived bill-wise
 * from invoices, notes and receipt/payment allocations. Party-wise summary with ageing, or
 * bill-wise detail. `side` omitted = both sides together (Bill-wise Outstanding).
 */
export function OutstandingReport({ side }: { side?: DocSide }) {
  const books = useBooks();
  const bills = useBillStore((s) => s.bills);
  const vouchers = useVoucherStore((s) => s.vouchers);
  const parties = useMasterStore((s) => s.parties);
  const begin = useSettingsStore((s) => s.accounting.booksBeginDate);
  const today = todayISO();
  const [period, setPeriod] = useState({ from: begin, to: today });
  const [view, setView] = useState<"party" | "bill">(side ? "party" : "bill");
  const [dir, setDir] = useState<DocSide | "">(side ?? "");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [bucket, setBucket] = useState("");
  const [search, setSearch] = useState("");
  const q = useDebounce(search.toLowerCase());
  const asOn = period.to;
  const activeSide = side ?? dir;

  // As on today the live books are used; for any other date the bill-wise book is rebuilt as on that date.
  const book = useMemo(
    () => (asOn === today ? books.outstanding : buildOutstanding(bills, vouchers, parties, { booksBeginDate: begin, asOf: asOn })),
    [asOn, today, books, bills, vouchers, parties, begin],
  );

  const rows = useMemo<PartyRow[]>(() => {
    const out: PartyRow[] = [];
    for (const p of parties) {
      const pos = book.positions.get(p.id);
      const docs = (book.byParty.get(p.id) ?? []).filter((d) => d.outstanding > 0.0049 && (!activeSide || d.side === activeSide));
      const shown = docs.filter((d) => (!overdueOnly || d.overdueDays > 0) && (!bucket || agingBucket(d.overdueDays) === bucket));
      if (!pos) continue;
      // Unadjusted money sits against the side it would settle: receipts against receivables, payments against payables.
      const onAccount = activeSide === "receivable" ? -pos.advanceReceived : activeSide === "payable" ? pos.advancePaid : round2(pos.advancePaid - pos.advanceReceived);
      if (!shown.length && !(onAccount && !overdueOnly && !bucket)) continue;
      if (q && !`${p.name} ${p.city ?? ""} ${docs.map((d) => d.number).join(" ")}`.toLowerCase().includes(q)) continue;
      const buckets = Object.fromEntries(AGING_BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;
      let pending = 0;
      let overdue = 0;
      let oldest = 0;
      for (const d of shown) {
        const sign = d.side === "payable" && activeSide !== "payable" ? -1 : 1;
        const amt = sign * d.outstanding;
        pending = round2(pending + amt);
        buckets[agingBucket(d.overdueDays)] = round2(buckets[agingBucket(d.overdueDays)] + amt);
        if (d.overdueDays > 0) overdue = round2(overdue + amt);
        oldest = Math.max(oldest, d.overdueDays);
      }
      out.push({ partyId: p.id, name: p.name, type: p.type, city: p.city ?? "", docs: shown, pending, onAccount, net: activeSide ? round2(pending + (activeSide === "payable" ? -onAccount : onAccount)) : pos.net, overdue, buckets, oldest });
    }
    return out.sort((a, b) => Math.abs(b.pending) - Math.abs(a.pending));
  }, [parties, book, activeSide, overdueOnly, bucket, q]);

  const total = (f: (r: PartyRow) => number) => round2(rows.reduce((s, r) => s + f(r), 0));
  const totals = { pending: total((r) => r.pending), onAccount: total((r) => r.onAccount), net: total((r) => r.net), overdue: total((r) => r.overdue) };
  const bucketTotals = AGING_BUCKETS.map((b) => ({ b, amount: total((r) => r.buckets[b]) }));
  const docCount = rows.reduce((s, r) => s + r.docs.length, 0);

  const title = side === "receivable" ? "Debtors Outstanding" : side === "payable" ? "Creditors Outstanding" : "Bill-wise Outstanding";
  const actionHref = (r: PartyRow) => {
    const pay = activeSide === "payable" || (!activeSide && r.pending < 0);
    return `/vouchers/${pay ? "payment" : "receipt"}/new?party=${r.partyId}`;
  };

  const excel = () => {
    if (view === "party") {
      exportToExcel(`${title.toLowerCase().replace(/\s+/g, "-")}-${asOn}`, rows, [
        { header: "Party", value: (r) => r.name }, { header: "Type", value: (r) => r.type }, { header: "City", value: (r) => r.city }, { header: "Pending Bills", value: (r) => r.docs.length },
        { header: "Bills Outstanding", value: (r) => r.pending }, { header: "On Account", value: (r) => r.onAccount }, { header: "Net", value: (r) => r.net },
        ...AGING_BUCKETS.map((b) => ({ header: BUCKET_LABEL[b], value: (r: PartyRow) => r.buckets[b] })), { header: "Oldest Overdue (days)", value: (r) => r.oldest },
      ]);
    } else {
      exportToExcel(`${title.toLowerCase().replace(/\s+/g, "-")}-billwise-${asOn}`, rows.flatMap((r) => r.docs), [
        { header: "Party", value: (d) => d.partyName }, { header: "Nature", value: (d) => (d.side === "receivable" ? "Receivable" : "Payable") }, { header: "Document", value: (d) => d.kind },
        { header: "Number", value: (d) => d.number }, { header: "Date", value: (d) => d.date }, { header: "Due Date", value: (d) => d.dueDate }, { header: "Amount", value: (d) => d.amount },
        { header: "Settled", value: (d) => d.settled }, { header: "Pending", value: (d) => d.outstanding }, { header: "Overdue Days", value: (d) => d.overdueDays }, { header: "Ageing", value: (d) => agingBucket(d.overdueDays) },
      ]);
    }
  };

  return (
    <ReportPage
      title={title}
      description={side ? `${side === "receivable" ? "Amounts receivable from debtors" : "Amounts payable to creditors"} computed bill-wise from invoices, notes and ${side === "receivable" ? "receipts" : "payments"}` : "Pending bills of every party – receivable and payable"}
      period={period}
      asOn
      onExcel={excel}
      filters={
        <>
          <PeriodPicker value={period} onChange={setPeriod} asOn />
          {!side && <FilterDropdown label="Nature" value={dir} onChange={(v) => setDir(v as DocSide | "")} options={[{ value: "receivable", label: "Receivable" }, { value: "payable", label: "Payable" }]} />}
          <FilterDropdown label="Ageing" value={bucket} onChange={setBucket} options={AGING_BUCKETS.map((b) => ({ value: b, label: BUCKET_LABEL[b] }))} />
          <Switch checked={overdueOnly} onChange={setOverdueOnly} label="Overdue only" size="sm" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search party or bill no…" />
        </>
      }
      toolbarRight={<ViewToggle value={view} onChange={setView} options={[{ value: "party", label: "Party-wise" }, { value: "bill", label: "Bill-wise" }]} />}
      aside={
        <SummaryStrip
          className="no-print mb-3"
          items={[
            { label: activeSide === "payable" ? "Payable (bills)" : activeSide === "receivable" ? "Receivable (bills)" : "Net bills pending", value: formatCurrency(Math.abs(totals.pending)), hint: `${docCount} bills · ${rows.length} parties` },
            { label: "Overdue", value: formatCurrency(Math.abs(totals.overdue)), tone: totals.overdue ? "negative" : "default", hint: "past due date" },
            ...bucketTotals.slice(1).map(({ b, amount }) => ({ label: BUCKET_LABEL[b], value: formatCurrency(Math.abs(amount)), tone: (b === "90+" && amount ? "negative" : "default") as "negative" | "default" })),
            { label: "Unadjusted advances", value: formatCurrency(Math.abs(totals.onAccount)), hint: "on account" },
          ]}
        />
      }
    >
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-1 py-10 text-fg-muted"><HandCoins className="h-6 w-6" /> Nothing outstanding as on {formatDate(asOn)}.</div>
      ) : view === "party" ? (
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead>
              <tr>
                <th>Party</th>
                <th className="w-16 text-right">Bills</th>
                <th className="w-32 text-right">Bills Pending</th>
                <th className="w-28 text-right">On Account</th>
                <th className="w-32 text-right">Net Balance</th>
                {AGING_BUCKETS.map((b) => <th key={b} className="w-24 text-right">{b === "Current" ? "Not due" : b}</th>)}
                <th className="no-print w-20"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.partyId}>
                  <td>
                    <Link href={`/masters/parties/${r.partyId}?tab=outstanding`} className="font-medium hover:text-primary hover:underline">{r.name}</Link>
                    <span className="block text-[11px] text-fg-subtle">{r.city}{r.oldest > 0 && <span className={cn("ml-1", overdueTone(r.oldest))}>· oldest {r.oldest}d overdue</span>}</span>
                  </td>
                  <td className="amt">{r.docs.length}</td>
                  <td className="amt font-medium"><Amt value={r.pending} /></td>
                  <td className="amt"><Amt value={r.onAccount} blankZero /></td>
                  <td className="amt">{activeSide ? <Amt value={r.net} /> : <DrCr value={r.net} />}</td>
                  {AGING_BUCKETS.map((b) => <td key={b} className={cn("amt", b !== "Current" && r.buckets[b] && overdueTone(b === "90+" ? 91 : b === "61-90" ? 61 : b === "31-60" ? 31 : 1))}><Amt value={r.buckets[b]} blankZero /></td>)}
                  <td className="no-print text-right"><Link href={actionHref(r)} className="text-xs font-medium text-primary hover:underline">{actionHref(r).includes("payment") ? "Pay" : "Receive"}</Link></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total ({rows.length} parties)</td>
                <td className="amt">{docCount}</td>
                <td className="amt"><Amt value={totals.pending} /></td>
                <td className="amt"><Amt value={totals.onAccount} /></td>
                <td className="amt">{activeSide ? <Amt value={totals.net} /> : <DrCr value={totals.net} />}</td>
                {bucketTotals.map(({ b, amount }) => <td key={b} className="amt"><Amt value={amount} /></td>)}
                <td className="no-print"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead>
              <tr>
                <th className="w-24">Date</th>
                <th>Ref. No.</th>
                {!activeSide && <th className="w-24">Nature</th>}
                <th className="w-24">Due On</th>
                <th className="w-32 text-right">Bill Amount</th>
                <th className="w-32 text-right">Settled</th>
                <th className="w-32 text-right">Pending</th>
                <th className="w-24 text-right">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.partyId}>
                  <tr className="bg-surface-muted/60">
                    <td colSpan={activeSide ? 7 : 8} className="font-bold">
                      <Link href={`/masters/parties/${r.partyId}?tab=outstanding`} className="hover:text-primary hover:underline">{r.name}</Link>
                      <span className="ml-2 text-[11px] font-normal text-fg-subtle">{r.city}</span>
                    </td>
                  </tr>
                  {r.docs.map((d) => (
                    <tr key={d.docId}>
                      <td className="whitespace-nowrap pl-4">{formatDate(d.date)}</td>
                      <td>{d.href ? <Link href={d.href} className="font-medium text-primary hover:underline">{d.number}</Link> : d.number}<span className="ml-1.5 text-[11px] text-fg-subtle">{d.kind}</span></td>
                      {!activeSide && <td className="text-fg-muted">{d.side === "receivable" ? "Dr" : "Cr"}</td>}
                      <td className="whitespace-nowrap">{formatDate(d.dueDate)}</td>
                      <td className="amt"><Amt value={d.amount} /></td>
                      <td className="amt"><Amt value={d.settled} blankZero /></td>
                      <td className="amt font-medium"><Amt value={d.outstanding} /></td>
                      <td className={cn("amt", overdueTone(d.overdueDays))}>{d.overdueDays > 0 ? `${d.overdueDays} d` : "—"}</td>
                    </tr>
                  ))}
                  {r.onAccount !== 0 && !overdueOnly && !bucket && (
                    <tr className="text-fg-muted">
                      <td className="pl-4"></td>
                      <td colSpan={activeSide ? 4 : 5} className="italic">On account (unadjusted {r.onAccount < 0 ? "receipts" : "payments"})</td>
                      <td className="amt" colSpan={1}><Amt value={r.onAccount} /></td>
                      <td></td>
                    </tr>
                  )}
                  <tr className="border-b-2 border-border">
                    <td colSpan={activeSide ? 5 : 6} className="text-right text-[12px] font-medium text-fg-muted">Party total</td>
                    <td className="amt font-bold"><Amt value={r.pending} /></td>
                    <td></td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={activeSide ? 5 : 6}>Grand total ({docCount} bills)</td>
                <td className="amt"><Amt value={totals.pending} /></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </ReportPage>
  );
}
