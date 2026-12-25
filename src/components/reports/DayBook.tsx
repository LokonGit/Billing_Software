"use client";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import type { PostingKind } from "@/types";
import { Amt } from "@/components/common/Amount";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { useBooks } from "@/hooks/useBusinessData";
import { todayISO } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatDate, round2 } from "@/utils/format";
import { PeriodPicker, ReportPage, usePeriod, ViewToggle } from "./ReportKit";

/**
 * Day Book: every journal entry of the period in date order – the complete record of what was
 * posted. Condensed shows one line per voucher; detailed shows each debit and credit.
 */
export function DayBook() {
  const books = useBooks();
  const [period, setPeriod] = usePeriod({ from: `${todayISO().slice(0, 7)}-01`, to: todayISO() });
  const [view, setView] = useState<"summary" | "detailed">("summary");
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const name = (id: string) => books.accounts.get(id)?.name ?? id;

  const entries = useMemo(
    () =>
      books.journal.filter((e) => {
        if (e.date < period.from || e.date > period.to) return false;
        if (kind && e.kind !== kind) return false;
        if (!q) return true;
        const hay = `${e.voucherNo} ${e.narration} ${e.postings.map((p) => name(p.account)).join(" ")}`.toLowerCase();
        return hay.includes(q.toLowerCase());
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [books, period, kind, q],
  );
  const kinds = useMemo(() => [...new Set(books.journal.map((e) => e.kind))] as PostingKind[], [books]);
  const total = round2(entries.reduce((s, e) => s + e.postings.reduce((a, p) => a + p.debit, 0), 0));

  /** Main account of an entry for the condensed view: the party, else the largest debit/credit. */
  const headline = (e: (typeof entries)[number]) => {
    const party = e.partyId ? e.postings.find((p) => p.account === e.partyId) : undefined;
    const p = party ?? [...e.postings].sort((a, b) => b.debit + b.credit - (a.debit + a.credit))[0];
    const amount = round2(e.postings.reduce((s, x) => s + x.debit, 0));
    return { account: p ? name(p.account) : "—", debit: p && p.debit ? amount : 0, credit: p && !p.debit ? amount : 0 };
  };

  const excel = () =>
    exportToExcel(
      `day-book-${period.from}-${period.to}`,
      entries.flatMap((e) => e.postings.map((p) => ({ e, p }))),
      [
        { header: "Date", value: (r) => r.e.date }, { header: "Voucher Type", value: (r) => r.e.kind }, { header: "Voucher No", value: (r) => r.e.voucherNo },
        { header: "Account", value: (r) => name(r.p.account) }, { header: "Debit", value: (r) => r.p.debit }, { header: "Credit", value: (r) => r.p.credit }, { header: "Narration", value: (r) => r.e.narration },
      ],
    );

  return (
    <ReportPage
      title="Day Book"
      description="Every voucher posted to the books, in date order"
      period={period}
      onExcel={excel}
      filters={
        <>
          <PeriodPicker value={period} onChange={setPeriod} />
          <FilterDropdown label="Voucher type" value={kind} onChange={setKind} options={kinds} />
          <SearchInput value={q} onChange={setQ} placeholder="Search voucher, account, narration…" />
        </>
      }
      toolbarRight={<ViewToggle value={view} onChange={setView} options={[{ value: "summary", label: "Condensed" }, { value: "detailed", label: "Detailed" }]} />}
    >
      <div className="overflow-x-auto">
        <table className="table-grid">
          <thead>
            <tr>
              <th className="w-24">Date</th>
              <th>Particulars</th>
              <th className="w-28">Vch Type</th>
              <th className="w-32">Vch No.</th>
              <th className="w-32 text-right">Debit</th>
              <th className="w-32 text-right">Credit</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-fg-muted">No vouchers in this period.</td></tr>}
            {entries.map((e) => {
              const key = `${e.sourceId}|${e.seq}|${e.kind}`;
              const vno = e.href ? <Link href={e.href} className="font-medium text-primary hover:underline">{e.voucherNo}</Link> : <span className="font-medium">{e.voucherNo}</span>;
              if (view === "summary") {
                const h = headline(e);
                return (
                  <tr key={key}>
                    <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                    <td>{h.account}{e.narration && e.narration !== h.account && <span className="block text-[11px] text-fg-subtle">{e.narration}</span>}</td>
                    <td className="text-fg-muted">{e.kind}</td>
                    <td>{vno}</td>
                    <td className="amt">{h.debit ? <Amt value={h.debit} /> : ""}</td>
                    <td className="amt">{h.credit ? <Amt value={h.credit} /> : ""}</td>
                  </tr>
                );
              }
              const lines = e.postings.filter((p) => p.debit || p.credit);
              return (
                <Fragment key={key}>
                  {lines.map((p, i) => (
                    <tr key={p.id} className={i === 0 ? "border-t-2 border-border" : undefined}>
                      <td className="whitespace-nowrap">{i === 0 ? formatDate(e.date) : ""}</td>
                      <td className={p.credit ? "pl-8" : undefined}>{p.debit ? "" : "To "}{name(p.account)}{p.debit ? " Dr" : ""}</td>
                      <td className="text-fg-muted">{i === 0 ? e.kind : ""}</td>
                      <td>{i === 0 ? vno : ""}</td>
                      <td className="amt">{p.debit ? <Amt value={p.debit} /> : ""}</td>
                      <td className="amt">{p.credit ? <Amt value={p.credit} /> : ""}</td>
                    </tr>
                  ))}
                  {e.narration && (
                    <tr><td></td><td colSpan={5} className="pb-2 pt-0 text-[11px] italic text-fg-subtle">({e.narration})</td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>{entries.length} vouchers · total value</td>
              <td className="amt"><Amt value={total} /></td>
              <td className="amt">{view === "detailed" ? <Amt value={total} /> : ""}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </ReportPage>
  );
}
