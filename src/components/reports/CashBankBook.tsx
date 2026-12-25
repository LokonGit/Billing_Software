"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Landmark } from "lucide-react";
import { DrCr } from "@/components/common/Amount";
import { EmptyState } from "@/components/common/EmptyState";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { SYS } from "@/constants/accounts";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance } from "@/lib/ledger";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { formatCurrency } from "@/utils/format";
import { exportLedger, LedgerStatement, useLedger } from "./LedgerStatement";
import { PeriodPicker, ReportPage, usePeriod } from "./ReportKit";

/**
 * Cash Book and Bank Book: the ledger of a cash or bank account with receipts on the debit
 * side and payments on the credit side. Bank Book lets you pick any bank and shows all banks'
 * movement for the period.
 */
export function CashBankBook({ kind }: { kind: "cash" | "bank" }) {
  const books = useBooks();
  const banks = useAccountStore((s) => s.banks);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [period, setPeriod] = usePeriod();
  const defaultBank = banks.find((b) => b.isDefault && b.status === "Active") ?? banks[0];
  const accountId = kind === "cash" ? SYS.cash : params.get("bank") ?? defaultBank?.id ?? "";
  const info = books.accounts.get(accountId);
  const data = useLedger(books, accountId, period.from, period.to);
  const title = kind === "cash" ? "Cash Book" : "Bank Book";

  const bankRows = useMemo(
    () => (kind === "bank" ? banks.map((b) => ({ b, bal: accountBalance(books, b.id, period.from, period.to) })) : []),
    [kind, banks, books, period],
  );

  const setBank = (id: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("bank", id);
    router.replace(`${pathname}?${q.toString()}`);
  };

  const receipts = data?.lines.filter((l) => l.debit).length ?? 0;
  const payments = data?.lines.filter((l) => l.credit).length ?? 0;

  return (
    <ReportPage
      title={title}
      description={kind === "cash" ? "All cash receipts and payments, including cash sales, deposits and withdrawals" : "Receipts, payments and transfers of a bank account"}
      period={period}
      subtitle={info?.name}
      onExcel={() => data && info && exportLedger(`${title}-${info.name}`, data, period.from)}
      filters={
        <>
          {kind === "bank" && (
            <select className="field-base h-8 w-64" value={accountId} onChange={(e) => setBank(e.target.value)} aria-label="Bank account">
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}{b.status !== "Active" ? " (inactive)" : ""}</option>)}
            </select>
          )}
          <PeriodPicker value={period} onChange={setPeriod} />
        </>
      }
      aside={
        data ? (
          <>
            <SummaryStrip
              className="no-print mb-3"
              items={[
                { label: "Opening Balance", value: <DrCr value={data.opening} /> },
                { label: "Receipts (Dr)", value: formatCurrency(data.debit), hint: `${receipts} entries`, tone: "positive" },
                { label: "Payments (Cr)", value: formatCurrency(data.credit), hint: `${payments} entries`, tone: "negative" },
                { label: "Closing Balance", value: <DrCr value={data.closing} />, tone: data.closing < 0 ? "negative" : "default", hint: data.closing < 0 ? (kind === "cash" ? "Negative cash – check entries" : "Overdrawn") : undefined },
              ]}
            />
            {kind === "bank" && bankRows.length > 1 && (
              <div className="card no-print mb-3 overflow-x-auto">
                <table className="table-grid">
                  <thead>
                    <tr><th>Bank account</th><th className="w-36 text-right">Opening</th><th className="w-32 text-right">Deposits</th><th className="w-32 text-right">Withdrawals</th><th className="w-36 text-right">Closing</th></tr>
                  </thead>
                  <tbody>
                    {bankRows.map(({ b, bal }) => (
                      <tr key={b.id} className={b.id === accountId ? "bg-primary-soft/50" : "cursor-pointer"} onClick={() => setBank(b.id)}>
                        <td className="font-medium">{b.name}<span className="ml-1.5 text-[11px] text-fg-subtle">{b.accountNumber ? `A/c …${b.accountNumber.slice(-4)}` : ""}</span></td>
                        <td className="amt"><DrCr value={bal.opening} /></td>
                        <td className="amt">{formatCurrency(bal.debit)}</td>
                        <td className="amt">{formatCurrency(bal.credit)}</td>
                        <td className="amt font-medium"><DrCr value={bal.closing} /></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>All banks</td>
                      <td className="amt"><DrCr value={bankRows.reduce((s, r) => s + r.bal.opening, 0)} /></td>
                      <td className="amt">{formatCurrency(bankRows.reduce((s, r) => s + r.bal.debit, 0))}</td>
                      <td className="amt">{formatCurrency(bankRows.reduce((s, r) => s + r.bal.credit, 0))}</td>
                      <td className="amt"><DrCr value={bankRows.reduce((s, r) => s + r.bal.closing, 0)} /></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </>
        ) : undefined
      }
    >
      {!data ? (
        <EmptyState icon={<Landmark />} title="No bank account" description="Add a bank account under Banking to maintain a bank book." />
      ) : (
        <LedgerStatement data={data} from={period.from} to={period.to} debitLabel="Receipts (Dr)" creditLabel="Payments (Cr)" />
      )}
    </ReportPage>
  );
}
