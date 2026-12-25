"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DrCr } from "@/components/common/Amount";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { EmptyState } from "@/components/common/EmptyState";
import { LedgerStatement, exportLedger, useLedger } from "@/components/reports/LedgerStatement";
import { PeriodPicker, ReportPage, usePeriod } from "@/components/reports/ReportKit";
import { SYS } from "@/constants/accounts";
import { useBooks } from "@/hooks/useBusinessData";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { formatCurrency } from "@/utils/format";
import { BankFormModal } from "./BankFormModal";

/** Ledger of one bank account or of cash-in-hand, with deposits, withdrawals and running balance. */
export function AccountLedgerPage({ id }: { id: string }) {
  const router = useRouter();
  const books = useBooks();
  const bank = useAccountStore((s) => s.banks.find((b) => b.id === id));
  const [period, setPeriod] = usePeriod();
  const [editing, setEditing] = useState(false);
  const info = books.accounts.get(id);
  const data = useLedger(books, id, period.from, period.to);
  if (!info || (info.kind !== "bank" && info.kind !== "cash") || !data) {
    return <div className="card"><EmptyState title="Account not found" action={<Link href="/banking" className="text-primary">Back to Bank & Cash</Link>} /></div>;
  }
  const isCash = id === SYS.cash;
  return (
    <ReportPage
      title={isCash ? "Cash Book" : `Bank Book – ${info.name}`}
      breadcrumbs={[{ label: "Banking", href: "/banking" }, { label: info.name }]}
      description={bank ? [bank.bankName, bank.branch, bank.accountNumber && `A/c ${bank.accountNumber}`, bank.ifsc && `IFSC ${bank.ifsc}`, bank.type].filter(Boolean).join(" · ") : "Cash receipts and payments"}
      period={period}
      subtitle={bank ? `${bank.bankName} · A/c ${bank.accountNumber} · IFSC ${bank.ifsc}` : undefined}
      onExcel={() => exportLedger(info.name, data, period.from)}
      filters={<PeriodPicker value={period} onChange={setPeriod} />}
      toolbarRight={
        <>
          <Button size="sm" variant="secondary" onClick={() => router.push(isCash ? "/vouchers/contra/new?from=cash" : `/vouchers/contra/new?from=${id}`)}><ArrowLeftRight /> Transfer</Button>
          {bank && <Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Pencil /> Alter account</Button>}
        </>
      }
      aside={
        <SummaryStrip
          className="mb-3"
          items={[
            { label: "Opening", value: <DrCr value={data.opening} /> },
            { label: isCash ? "Cash received (Dr)" : "Deposits (Dr)", value: formatCurrency(data.debit), tone: "positive" },
            { label: isCash ? "Cash paid (Cr)" : "Withdrawals (Cr)", value: formatCurrency(data.credit), tone: "negative" },
            { label: "Closing", value: <DrCr value={data.closing} /> },
            { label: "Transactions", value: data.lines.length },
          ]}
        />
      }
    >
      <LedgerStatement data={data} from={period.from} to={period.to} debitLabel={isCash ? "Receipts (Dr)" : "Deposits (Dr)"} creditLabel={isCash ? "Payments (Cr)" : "Withdrawals (Cr)"} />
      <BankFormModal open={editing} bank={bank} onClose={() => setEditing(false)} />
    </ReportPage>
  );
}
