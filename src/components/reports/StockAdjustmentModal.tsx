"use client";
import { useEffect, useState } from "react";
import type { Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { FormInput, FormSelect } from "@/components/common/FormField";
import { useToast } from "@/context/ToastContext";
import { useStock } from "@/hooks/useBusinessData";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { todayISO } from "@/utils/date";
import { formatNumber } from "@/utils/format";

const REASONS = ["Physical verification", "Damaged / Expired", "Sample issued", "Internal consumption", "Opening correction", "Other"];

/** Manual stock increase/decrease with a reason – feeds the stock ledger. */
export function StockAdjustmentModal({ open, item, onClose }: { open: boolean; item?: Item | null; onClose: () => void }) {
  const items = useMasterStore((s) => s.items);
  const addAdjustment = useMasterStore((s) => s.addAdjustment);
  const stock = useStock();
  const toast = useToast();
  const [form, setForm] = useState({ itemId: "", direction: "Reduce", quantity: "", reason: REASONS[0], note: "", date: todayISO() });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) setForm({ itemId: item?.id ?? "", direction: "Reduce", quantity: "", reason: REASONS[0], note: "", date: todayISO() });
    setErrors({});
  }, [open, item]);

  const current = stock.get(form.itemId)?.current ?? 0;
  const submit = () => {
    const e: Record<string, string> = {};
    if (!form.itemId) e.itemId = "Select an item";
    const qty = Number(form.quantity);
    if (!(qty > 0)) e.quantity = "Enter a quantity greater than zero";
    if (!form.date) e.date = "Date is required";
    setErrors(e);
    if (Object.keys(e).length) return;
    const signed = form.direction === "Add" ? qty : -qty;
    addAdjustment({ itemId: form.itemId, date: form.date, quantity: signed, reason: form.note ? `${form.reason} – ${form.note}` : form.reason });
    toast.success("Stock adjusted", `${signed > 0 ? "+" : ""}${signed} · new stock ${formatNumber(current + signed)}`);
    onClose();
  };

  return (
    <CustomModal open={open} onClose={onClose} size="md" title="Stock Adjustment" description="Record breakage, samples, verification differences and other non-bill movements." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save Adjustment</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <FormSelect label="Item" required wrapperClassName="col-span-2" value={form.itemId} error={errors.itemId} placeholder="Select item" options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.code})` }))} onChange={(e) => setForm({ ...form, itemId: e.target.value })} hint={form.itemId ? `Current stock: ${formatNumber(current)}` : undefined} />
        <FormSelect label="Adjustment" options={["Add", "Reduce"]} value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} />
        <FormInput label="Quantity" required type="number" min={0} step="any" value={form.quantity} error={errors.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        <FormSelect label="Reason" options={REASONS} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        <FormInput label="Date" type="date" required value={form.date} error={errors.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <FormInput label="Note" wrapperClassName="col-span-2" value={form.note} placeholder="Optional details" onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </div>
    </CustomModal>
  );
}
