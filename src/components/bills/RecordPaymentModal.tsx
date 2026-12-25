"use client";
import { useEffect, useState } from "react";
import type { Bill } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { FieldWrapper, FormInput, FormSelect } from "@/components/common/FormField";
import { MoneyAccountSelect } from "@/components/vouchers/AccountSelect";
import { INSTRUMENT_MODES, SYS } from "@/constants/accounts";
import { PAYMENT_MODES } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { AccountingError, settleBill } from "@/lib/store/transactions";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { todayISO } from "@/utils/date";
import { formatCurrency } from "@/utils/format";

/**
 * Settles a bill: posts a Receipt (sales / debit note) or Payment (purchase / credit note) voucher
 * adjusted against this bill, so cash/bank, the party ledger and outstanding all update together.
 */
export function RecordPaymentModal({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const toast = useToast();
  const books = useBooks();
  const accounting = useSettingsStore((s) => s.accounting);
  const modes = accounting.enabledModes?.length ? accounting.enabledModes : PAYMENT_MODES;
  const accountFor = (mode: string) => (mode === "Cash" ? SYS.cash : accounting.modeAccounts?.[mode] ?? "");
  const doc = bill ? books.outstanding.docs.get(bill.id) : undefined;
  const outstanding = doc?.outstanding ?? 0;
  const [form, setForm] = useState({ amount: "", mode: "", accountId: "", date: todayISO(), instrumentNo: "", reference: "", narration: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    if (bill) {
      const mode = accounting.defaultMode || "Cash";
      setForm({ amount: outstanding ? String(outstanding) : "", mode, accountId: accountFor(mode), date: todayISO(), instrumentNo: "", reference: "", narration: "" });
    }
    setError("");
  }, [bill]); // eslint-disable-line react-hooks/exhaustive-deps

  const inflow = doc ? doc.side === "receivable" : true;
  const submit = () => {
    if (!bill) return;
    const amount = Number(form.amount);
    if (!(amount > 0)) return setError("Enter an amount greater than zero");
    if (amount - outstanding > 0.004) return setError(`Cannot exceed the outstanding of ${formatCurrency(outstanding)}. Use a ${inflow ? "Receipt" : "Payment"} voucher to record an advance.`);
    try {
      const { voucher, warning } = settleBill(bill.id, { amount, date: form.date, mode: form.mode, accountId: form.accountId, instrumentNo: form.instrumentNo, reference: form.reference, narration: form.narration });
      toast.success(inflow ? "Receipt recorded" : "Payment recorded", `${voucher.number} · ${formatCurrency(amount)} against ${bill.number}`);
      if (warning) toast.warning("Balance warning", warning);
      onClose();
    } catch (e) {
      setError(e instanceof AccountingError ? e.message : String(e));
    }
  };

  return (
    <CustomModal
      open={Boolean(bill)}
      onClose={onClose}
      size="md"
      title={inflow ? "Record Receipt against Bill" : "Record Payment against Bill"}
      description={bill ? `${bill.number} · ${bill.partyName} · Outstanding ${formatCurrency(outstanding)}` : undefined}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save {inflow ? "Receipt" : "Payment"}</Button></>}
    >
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <FormInput label="Amount" required type="number" step="0.01" min={0} value={form.amount} error={error} onChange={(e) => { setForm({ ...form, amount: e.target.value }); setError(""); }} />
        <FormInput label="Date" type="date" required value={form.date} min={books.booksBeginDate} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <FormSelect label="Mode" options={modes} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value, accountId: accountFor(e.target.value) || form.accountId })} />
        <FieldWrapper label={inflow ? "Deposited Into" : "Paid From"} required>
          <MoneyAccountSelect value={form.accountId} onChange={(id) => setForm({ ...form, accountId: id })} />
        </FieldWrapper>
        <FormInput label={INSTRUMENT_MODES[form.mode] ?? "Instrument No."} value={form.instrumentNo} disabled={form.mode === "Cash"} onChange={(e) => setForm({ ...form, instrumentNo: e.target.value })} />
        <FormInput label="Reference" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        <FormInput label="Narration" value={form.narration} placeholder={`${inflow ? "Received" : "Paid"} against ${bill?.number ?? ""}`} onChange={(e) => setForm({ ...form, narration: e.target.value })} wrapperClassName="col-span-2" />
        <p className="col-span-2 text-[11px] text-fg-muted">A {inflow ? "Receipt" : "Payment"} voucher will be created and adjusted against this bill. To split one amount across several bills, use the voucher screen.</p>
        <button type="submit" className="hidden" />
      </form>
    </CustomModal>
  );
}
