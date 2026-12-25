"use client";
import { Plus, Trash2, Wallet } from "lucide-react";
import type { Payment } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { PAYMENT_MODES } from "@/constants/options";
import { SYS } from "@/constants/accounts";
import { MoneyAccountSelect } from "@/components/vouchers/AccountSelect";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { todayISO } from "@/utils/date";
import { formatCurrency } from "@/utils/format";
import { uid } from "@/utils/id";

/** Payment rows for a bill – supports multiple partial payments. */
export function PaymentSection({ payments, onChange, balance, grandTotal, error, readOnly, direction }: {
  payments: Payment[];
  onChange: (p: Payment[]) => void;
  balance: number;
  grandTotal: number;
  error?: string;
  readOnly?: boolean;
  direction: "receivable" | "payable";
}) {
  const accounting = useSettingsStore((s) => s.accounting);
  const modes = accounting.enabledModes?.length ? accounting.enabledModes : PAYMENT_MODES;
  const accountFor = (mode: string) => (mode === "Cash" ? SYS.cash : accounting.modeAccounts?.[mode] ?? "");
  const update = (i: number, patch: Partial<Payment>) => onChange(payments.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  const add = (amount = 0) => {
    const mode = accounting.defaultMode || "Cash";
    onChange([...payments, { id: uid("pay"), mode, accountId: accountFor(mode), date: todayISO(), amount, reference: "", notes: "" }]);
  };

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-muted px-2 py-1">
        <div>
          <h3 className="text-[12px] font-bold text-th">{direction === "receivable" ? "Received with Bill" : "Paid with Bill"}</h3>
          <p className="text-[11px] text-fg-muted">Money {direction === "receivable" ? "received" : "paid"} at the time of billing (cash sale / on-the-spot payment). Later settlements are made through {direction === "receivable" ? "Receipt" : "Payment"} vouchers.</p>
        </div>
        {!readOnly && (
          <div className="flex gap-2">
            {balance > 0.009 && <Button variant="outline" size="sm" onClick={() => (payments.length && !payments[payments.length - 1].amount ? update(payments.length - 1, { amount: balance }) : add(balance))}>Mark fully paid</Button>}
            <Button variant="secondary" size="sm" onClick={() => add()}><Plus /> Add Payment</Button>
          </div>
        )}
      </div>
      {payments.length === 0 ? (
        <div className="flex items-center gap-3 px-4 py-4 text-[12px] text-fg-muted">
          <Wallet className="h-5 w-5 text-fg-subtle" />
          Credit {direction === "receivable" ? "sale" : "purchase"}: the full amount of {formatCurrency(grandTotal)} will be {direction === "receivable" ? "receivable from the debtor" : "payable to the creditor"}.
        </div>
      ) : (
        <div className="divide-y divide-border">
          {payments.map((p, i) => (
            <div key={p.id} className="grid grid-cols-2 gap-3 px-2 py-1.5 md:grid-cols-[8rem_13rem_9rem_8rem_1fr_1fr_auto]">
              <div>
                <label className="label">Mode</label>
                <Select value={p.mode} disabled={readOnly} onChange={(e) => update(i, { mode: e.target.value, accountId: accountFor(e.target.value) || p.accountId })} options={modes.includes(p.mode) ? modes : [p.mode, ...modes]} />
              </div>
              <div>
                <label className="label">Cash / Bank A/c</label>
                <MoneyAccountSelect value={p.accountId ?? accountFor(p.mode)} disabled={readOnly} onChange={(id) => update(i, { accountId: id })} />
              </div>
              <div>
                <label className="label">Date</label>
                <Input type="date" value={p.date} disabled={readOnly} onChange={(e) => update(i, { date: e.target.value })} />
              </div>
              <div>
                <label className="label">Amount</label>
                <Input type="number" min={0} step="any" disabled={readOnly} value={p.amount === 0 ? "" : p.amount} placeholder="0.00" onChange={(e) => update(i, { amount: Number(e.target.value) || 0 })} className="text-right tabular-nums" invalid={Boolean(error)} />
              </div>
              <div>
                <label className="label">Chq / UTR No.</label>
                <Input value={p.reference} disabled={readOnly} placeholder="UTR / Cheque no." onChange={(e) => update(i, { reference: e.target.value })} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="label">Notes</label>
                <Input value={p.notes} disabled={readOnly} placeholder="Optional" onChange={(e) => update(i, { notes: e.target.value })} />
              </div>
              {!readOnly && (
                <div className="flex items-end">
                  <Button variant="ghost" size="icon" onClick={() => onChange(payments.filter((_, idx) => idx !== i))} aria-label="Remove payment" className="hover:text-red-600"><Trash2 /></Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {error && <p className="px-4 pb-3 text-xs text-red-600">{error}</p>}
    </div>
  );
}
