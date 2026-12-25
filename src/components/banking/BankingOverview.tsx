"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, BookOpen, MoreHorizontal, Pencil, Plus, Star, Trash2, Wallet } from "lucide-react";
import type { BankAccount } from "@/types";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { CustomModal } from "@/components/ui/Modal";
import { Amt, DrCr } from "@/components/common/Amount";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { PeriodPicker, usePeriod } from "@/components/reports/ReportKit";
import { Kbd } from "@/components/shortcuts/Kbd";
import { SYS } from "@/constants/accounts";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance, accountLedger } from "@/lib/ledger";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { formatCurrency, formatDate } from "@/utils/format";
import { BankFormModal } from "./BankFormModal";

const mask = (n: string) => (n ? `•••• ${n.slice(-4)}` : "—");

/** Bank & Cash: balances of every money account, derived entirely from vouchers. */
export function BankingOverview() {
  const router = useRouter();
  const toast = useToast();
  const books = useBooks();
  const banks = useAccountStore((s) => s.banks);
  const ledgers = useAccountStore((s) => s.ledgers);
  const setDefaultBank = useAccountStore((s) => s.setDefaultBank);
  const deleteBank = useAccountStore((s) => s.deleteBank);
  const setCashOpening = useAccountStore((s) => s.setCashOpening);
  const [period, setPeriod] = usePeriod();
  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<BankAccount | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const cashLedger = ledgers.find((l) => l.id === SYS.cash);
  const [cashOb, setCashOb] = useState("");
  useShortcut("list.new", () => { setEditing(null); setFormOpen(true); });

  const rows = useMemo(() => {
    const ids = [SYS.cash, ...banks.map((b) => b.id)];
    return ids.map((id) => {
      const bal = accountBalance(books, id, period.from, period.to);
      const bank = banks.find((b) => b.id === id);
      return { id, name: books.accounts.get(id)?.name ?? id, bank, ...bal, current: accountBalance(books, id).closing, postings: books.byAccount.get(id)?.length ?? 0 };
    });
  }, [books, banks, period]);

  const cash = rows.find((r) => r.id === SYS.cash)!;
  const bankRows = rows.filter((r) => r.id !== SYS.cash);
  const bankTotal = bankRows.reduce((s, r) => s + r.closing, 0);
  const recent = useMemo(() => {
    const out = rows.flatMap((r) => accountLedger(books, r.id, period.from, period.to).lines.map((l) => ({ ...l, account: r.name, accountId: r.id })));
    return out.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 20);
  }, [rows, books, period]);

  return (
    <>
      <PageHeader
        title="Bank & Cash"
        description="Cash-in-hand and bank balances calculated from every receipt, payment, contra and bill settlement."
        breadcrumbs={[{ label: "Banking" }, { label: "Bank & Cash" }]}
        actions={
          <>
            <Button variant="secondary" onClick={() => router.push("/vouchers/contra/new?from=cash")}><ArrowDownToLine /> Deposit Cash</Button>
            <Button variant="secondary" onClick={() => router.push("/vouchers/contra/new?to=cash")}><ArrowUpFromLine /> Withdraw Cash</Button>
            <Button variant="secondary" onClick={() => router.push("/vouchers/contra/new?bank=1")}><ArrowLeftRight /> Bank Transfer</Button>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Add Bank Account <Kbd id="list.new" /></Button>
          </>
        }
      />
      <div className="space-y-3">
        <SummaryStrip
          items={[
            { label: "Cash-in-Hand", value: <DrCr value={cash.closing} />, hint: `as on ${formatDate(period.to)}`, href: "/reports/cash-book" },
            { label: "Bank Balances", value: <DrCr value={bankTotal} />, hint: `${bankRows.length} account${bankRows.length === 1 ? "" : "s"}`, href: "/reports/bank-book" },
            { label: "Total Liquid Funds", value: <DrCr value={cash.closing + bankTotal} /> },
            { label: "Inflow in period", value: formatCurrency(rows.reduce((s, r) => s + r.debit, 0)), tone: "positive" },
            { label: "Outflow in period", value: formatCurrency(rows.reduce((s, r) => s + r.credit, 0)), tone: "negative" },
          ]}
        />

        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-2 py-1">
            <h3 className="font-bold">Accounts</h3>
            <PeriodPicker value={period} onChange={setPeriod} />
          </div>
          <div className="overflow-x-auto">
            <table className="table-grid">
              <thead>
                <tr><th>Account</th><th>Bank / Branch</th><th>A/c No.</th><th>IFSC</th><th>Type</th><th className="text-right">Opening</th><th className="text-right">Deposits (Dr)</th><th className="text-right">Withdrawals (Cr)</th><th className="text-right">Closing</th><th className="text-right">Current</th><th></th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/banking/${r.id}`} className="font-medium hover:text-primary">{r.name}</Link>
                      {r.bank?.isDefault && <span className="ml-1.5 rounded-sm bg-primary-soft px-1 text-[10.5px] font-medium text-primary">Default</span>}
                      {r.bank?.status === "Inactive" && <span className="ml-1.5"><StatusBadge status="Inactive" /></span>}
                    </td>
                    <td className="text-fg-muted">{r.bank ? [r.bank.bankName, r.bank.branch].filter(Boolean).join(", ") : "Cash-in-Hand"}</td>
                    <td className="font-mono text-xs">{r.bank ? mask(r.bank.accountNumber) : "—"}</td>
                    <td className="font-mono text-xs">{r.bank?.ifsc || "—"}</td>
                    <td className="text-fg-muted">{r.bank?.type ?? "Cash"}</td>
                    <td className="amt"><DrCr value={r.opening} /></td>
                    <td className="amt"><Amt value={r.debit} blankZero /></td>
                    <td className="amt"><Amt value={r.credit} blankZero /></td>
                    <td className="amt font-bold"><DrCr value={r.closing} /></td>
                    <td className="amt"><DrCr value={r.current} /></td>
                    <td className="text-right">
                      <Dropdown
                        trigger={() => <Button variant="ghost" size="icon-sm" aria-label="Account actions"><MoreHorizontal /></Button>}
                        items={r.bank ? [
                          { label: "View ledger", icon: <BookOpen />, onClick: () => router.push(`/banking/${r.id}`) },
                          { label: "Alter", icon: <Pencil />, onClick: () => { setEditing(r.bank!); setFormOpen(true); } },
                          { label: "Set as default", icon: <Star />, disabled: r.bank.isDefault, onClick: () => setDefaultBank(r.id) },
                          { divider: true, label: "" },
                          { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => setDeleting(r.bank!) },
                        ] : [
                          { label: "Cash book", icon: <BookOpen />, onClick: () => router.push(`/banking/${SYS.cash}`) },
                          { label: "Set opening cash", icon: <Wallet />, onClick: () => { setCashOb(String(cashLedger?.openingBalance ?? 0)); setCashOpen(true); } },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5}>Total</td>
                  <td className="amt"><DrCr value={rows.reduce((s, r) => s + r.opening, 0)} /></td>
                  <td className="amt"><Amt value={rows.reduce((s, r) => s + r.debit, 0)} /></td>
                  <td className="amt"><Amt value={rows.reduce((s, r) => s + r.credit, 0)} /></td>
                  <td className="amt"><DrCr value={rows.reduce((s, r) => s + r.closing, 0)} /></td>
                  <td className="amt"><DrCr value={rows.reduce((s, r) => s + r.current, 0)} /></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between border-b border-border bg-surface-muted px-2 py-1">
            <h3 className="font-bold">Recent Bank & Cash Transactions</h3>
            <span className="text-[11px] text-fg-muted">{formatDate(period.from)} – {formatDate(period.to)}</span>
          </div>
          <table className="table-grid">
            <thead><tr><th>Date</th><th>Account</th><th>Particulars</th><th>Vch Type</th><th>Vch No.</th><th className="text-right">Deposit</th><th className="text-right">Withdrawal</th></tr></thead>
            <tbody>
              {recent.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-fg-muted">No bank or cash transactions in this period.</td></tr>}
              {recent.map((l) => (
                <tr key={`${l.accountId}-${l.id}`}>
                  <td className="whitespace-nowrap">{formatDate(l.date)}</td>
                  <td className="text-fg-muted">{l.account}</td>
                  <td>{l.particulars}</td>
                  <td className="text-fg-muted">{l.kind}</td>
                  <td>{l.href ? <Link href={l.href} className="text-primary hover:underline">{l.voucherNo}</Link> : l.voucherNo}</td>
                  <td className="amt dr">{l.debit ? <Amt value={l.debit} /> : ""}</td>
                  <td className="amt cr">{l.credit ? <Amt value={l.credit} /> : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <BankFormModal open={formOpen} bank={editing} onClose={() => setFormOpen(false)} />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          if ((books.byAccount.get(deleting.id)?.length ?? 0) > 0) {
            toast.error("Cannot delete", `${deleting.name} has transactions. Mark it Inactive instead.`);
            return;
          }
          deleteBank(deleting.id);
          toast.success("Bank account deleted", deleting.name);
        }}
        title={`Delete ${deleting?.name}?`}
        message="Only bank accounts without any transactions or opening balance can be deleted. Accounts in use should be marked Inactive."
      />
      <CustomModal open={cashOpen} onClose={() => setCashOpen(false)} size="sm" title="Opening Cash-in-Hand" description={`As on the books-beginning date ${formatDate(books.booksBeginDate)}`}
        footer={<><Button variant="secondary" onClick={() => setCashOpen(false)}>Cancel</Button><Button onClick={() => { const v = Number(cashOb); if (!(v >= 0)) { toast.error("Enter a valid amount"); return; } setCashOpening(v); toast.success("Opening cash updated"); setCashOpen(false); }}>Save</Button></>}>
        <input type="number" min={0} step="0.01" className="field-base text-right tabular-nums" value={cashOb} onChange={(e) => setCashOb(e.target.value)} autoFocus />
        <p className="mt-2 text-[11px] text-fg-muted">The difference is posted against the Capital Account, so the books stay balanced.</p>
      </CustomModal>
    </>
  );
}
