"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, ChevronDown, Download, Eye, FileCheck2, FilePlus2, Palette, Printer, Save, Search, Settings2, X } from "lucide-react";
import { ButtonBar, FinalAmount } from "@/components/common/ButtonBar";
import type { Bill, BillLine, EInvoiceInfo, BillType, DynamicRecord, FieldValue, Party, Payment } from "@/types";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { Textarea } from "@/components/ui/Input";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BILL_TYPES, SYSTEM_HEADER_KEYS } from "@/constants/bills";
import { useToast } from "@/context/ToastContext";
import { useBooks, useStock } from "@/hooks/useBusinessData";
import { useShortcut } from "@/context/ShortcutContext";
import { Kbd } from "@/components/shortcuts/Kbd";
import { Amt } from "@/components/common/Amount";
import { AccountingError, cancelBillChecked, saveBillChecked } from "@/lib/store/transactions";
import { isPosted } from "@/lib/billing";
import { formatCurrency, formatDate } from "@/utils/format";
import { RecordPaymentModal } from "./RecordPaymentModal";
import { calcTotals, deriveStatus, emptyLine, resolveConsignee, type CalcOptions } from "@/lib/billing";
import { defaultValues, validateField, visibleFields } from "@/lib/dynamicFields";
import { useBillStore } from "@/lib/store/useBillStore";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { addDays, todayISO } from "@/utils/date";
import { round2 } from "@/utils/format";
import { uid } from "@/utils/id";
import { BillHeaderSection } from "./BillHeaderSection";
import { BillPartyPanels, EMPTY_CONSIGNEE, PANEL_HEADER_KEYS, type ConsigneeState, type TransportState } from "./BillPartyPanels";
import { BillItemsTable } from "./BillItemsTable";
import { BillSummary } from "./BillSummary";
import { InvoicePreviewModal } from "./InvoicePrint";
import { cleanEInvoice, EInvoicePanel, EMPTY_EINVOICE } from "./EInvoicePanel";
import { PaymentSection } from "./PaymentSection";

function fullAddress(p: Party) {
  return [p.address1, p.address2, p.streetNo, p.area, p.city && `${p.city}${p.pin ? ` - ${p.pin}` : ""}`, p.district !== p.city ? p.district : "", p.state].filter(Boolean).join(", ");
}

/**
 * Shared editor for Sales, Purchase, Sales Return and Purchase Return bills.
 * Everything type-specific comes from BILL_TYPES metadata and the field configuration.
 */
export function BillEditor({ type, billId }: { type: BillType; billId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const meta = BILL_TYPES[type];
  const headerFields = useFieldStore((s) => s.config[meta.headerModule]);
  const itemColumns = useFieldStore((s) => s.config[meta.itemsModule]);
  const company = useSettingsStore((s) => s.general);
  const billSettings = useSettingsStore((s) => s.bill);
  const existing = useBillStore((s) => (billId ? s.bills.find((b) => b.id === billId) : undefined));
  const peekNumber = useBillStore((s) => s.peekNumber);
  const allBills = useBillStore((s) => s.bills);
  const stock = useStock();
  const books = useBooks();

  const customLineDefaults = useMemo(() => defaultValues(itemColumns.filter((c) => !c.system)), [itemColumns]);

  const initialHeader = useCallback((): DynamicRecord => {
    if (existing) {
      const h: DynamicRecord = { ...existing.extra };
      for (const k of SYSTEM_HEADER_KEYS) h[k] = existing[k];
      return h;
    }
    const today = todayISO();
    return {
      ...defaultValues(headerFields.filter((f) => !f.system)),
      number: peekNumber(type), date: today, dueDate: addDays(today, billSettings.defaultDueDays),
      partyId: "", partyName: "", partyGstin: "", partyPhone: "", billingAddress: "", shippingAddress: "", state: "", pin: "",
      placeOfSupply: company.state, supplierInvoiceNo: "", referenceNo: "",
    };
  }, [existing, headerFields, peekNumber, type, billSettings.defaultDueDays, company.state]);

  const [header, setHeader] = useState<DynamicRecord>(initialHeader);
  const [lines, setLines] = useState<BillLine[]>(() => (existing ? [...existing.lines, emptyLine(uid("ln"), customLineDefaults)] : [emptyLine(uid("ln"), customLineDefaults)]));
  const [payments, setPayments] = useState<Payment[]>(() => existing?.payments ?? []);
  const [charges, setCharges] = useState<string>(existing ? String(existing.additionalCharges || "") : "");
  const [chargesLabel, setChargesLabel] = useState(existing?.chargesLabel ?? "Freight & Packing");
  const [notes, setNotes] = useState(existing?.notes ?? (meta.partyRole === "Debtor" ? billSettings.defaultNotes : ""));
  const [headerErrors, setHeaderErrors] = useState<Record<string, string>>({});
  const [lineErrors, setLineErrors] = useState<Record<string, Record<string, string>>>({});
  const [paymentError, setPaymentError] = useState("");
  const [preview, setPreview] = useState<{ bill: Bill; after?: () => void } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [againstBillId, setAgainstBillId] = useState(existing?.againstBillId ?? "");
  const [einv, setEinv] = useState<EInvoiceInfo>(() => ({ ...EMPTY_EINVOICE, ...(existing?.einvoice ?? {}) }));
  const outward = meta.partyRole === "Debtor";
  const initialTransport = (): TransportState => ({ reverseCharge: Boolean(existing?.reverseCharge), lrNo: existing?.lrNo ?? "", lrDate: existing?.lrDate ?? "" });
  const initialConsignee = (): ConsigneeState => {
    if (!existing) return { same: true, consignee: { ...EMPTY_CONSIGNEE } };
    const c = resolveConsignee(existing);
    return { same: c.same, consignee: c.same ? { ...EMPTY_CONSIGNEE } : { name: c.name, address: c.address, gstin: c.gstin, state: c.state } };
  };
  const [transport, setTransport] = useState<TransportState>(initialTransport);
  const [consignee, setConsignee] = useState<ConsigneeState>(initialConsignee);
  const [settling, setSettling] = useState<Bill | null>(null);
  const isReturn = type === "sales-return" || type === "purchase-return";
  const originalType = type === "sales-return" ? "sales" : "purchase";
  const originals = useMemo(
    () => (isReturn && header.partyId ? allBills.filter((b) => b.type === originalType && b.partyId === header.partyId && isPosted(b)).sort((a, b) => b.date.localeCompare(a.date)) : []),
    [isReturn, header.partyId, allBills, originalType],
  );
  const settlementDoc = existing && isPosted(existing) ? books.outstanding.docs.get(existing.id) : undefined;

  // Re-sync when navigating between bills.
  useEffect(() => {
    setHeader(initialHeader());
    setLines(existing ? [...existing.lines, emptyLine(uid("ln"), customLineDefaults)] : [emptyLine(uid("ln"), customLineDefaults)]);
    setPayments(existing?.payments ?? []);
    setEinv({ ...EMPTY_EINVOICE, ...(existing?.einvoice ?? {}) });
    setTransport(initialTransport());
    setConsignee(initialConsignee());
  }, [billId]); // eslint-disable-line react-hooks/exhaustive-deps

  const readOnly = existing?.status === "Cancelled";
  const interState = Boolean(header.placeOfSupply) && header.placeOfSupply !== company.state;
  const calc: CalcOptions = useMemo(() => ({ interState, priceIncludesTax: billSettings.priceIncludesTax, roundOff: billSettings.roundOff }), [interState, billSettings.priceIncludesTax, billSettings.roundOff]);
  const filledLines = useMemo(() => lines.filter((l) => l.itemId || String(l.itemName ?? "").trim()), [lines]);
  const totals = useMemo(() => calcTotals(filledLines, Number(charges) || 0, payments, calc), [filledLines, charges, payments, calc]);

  const setField = (key: string, value: FieldValue) => {
    setHeader((h) => ({ ...h, [key]: value }));
    if (headerErrors[key]) setHeaderErrors((e) => ({ ...e, [key]: "" }));
  };

  const onPartySelect = (p: Party) => {
    const addr = fullAddress(p);
    setHeader((h) => ({
      ...h,
      partyId: p.id, partyName: p.name, partyGstin: p.gstin, partyPhone: p.mobile, billingAddress: addr,
      shippingAddress: !h.shippingAddress || h.shippingAddress === h.billingAddress ? addr : h.shippingAddress,
      state: p.state, pin: p.pin, placeOfSupply: p.state,
      dueDate: addDays(String(h.date || todayISO()), p.creditDays || billSettings.defaultDueDays),
    }));
    setHeaderErrors((e) => ({ ...e, partyName: "" }));
  };

  const buildBill = (draft: boolean): Omit<Bill, "id" | "createdAt" | "updatedAt"> & { id?: string } => {
    const extra: DynamicRecord = {};
    const typed: Record<string, FieldValue> = {};
    for (const [k, v] of Object.entries(header)) {
      if ((SYSTEM_HEADER_KEYS as readonly string[]).includes(k)) typed[k] = typeof v === "string" ? v.trim() : v;
      else extra[k] = v;
    }
    const cleanLines = filledLines.map((l) => ({ ...l, qty: Number(l.qty) || 0, rate: Number(l.rate) || 0, discountPct: Number(l.discountPct) || 0, discountAmt: Number(l.discountAmt) || 0, gstRate: Number(l.gstRate) || 0 }));
    const cleanPayments = payments.filter((p) => p.amount > 0).map((p) => ({ ...p, amount: round2(p.amount) }));
    const t = calcTotals(cleanLines, Number(charges) || 0, cleanPayments, calc);
    return {
      ...(typed as unknown as Bill),
      id: existing?.id,
      type,
      againstBillId: isReturn && againstBillId && originals.some((b) => b.id === againstBillId) ? againstBillId : undefined,
      extra,
      lines: cleanLines,
      additionalCharges: Number(charges) || 0,
      chargesLabel,
      notes,
      einvoice: meta.partyRole === "Debtor" ? cleanEInvoice(einv) : undefined,
      ...(outward
        ? {
            reverseCharge: transport.reverseCharge,
            lrNo: transport.lrNo.trim() || undefined,
            lrDate: transport.lrDate || undefined,
            consigneeSame: consignee.same,
            consignee: consignee.same ? undefined : {
              name: consignee.consignee.name.trim(), address: consignee.consignee.address.trim(),
              gstin: consignee.consignee.gstin.trim().toUpperCase(), state: consignee.consignee.state,
            },
            // Ship-to address kept in step with the consignee for reports and older screens.
            shippingAddress: consignee.same ? String(typed.billingAddress ?? "") : consignee.consignee.address.trim(),
          }
        : {}),
      payments: cleanPayments,
      totals: t,
      status: deriveStatus(t, draft),
    };
  };

  const validate = (draft: boolean): boolean => {
    const hErr: Record<string, string> = {};
    const lErr: Record<string, Record<string, string>> = {};
    if (!String(header.partyName ?? "").trim()) hErr.partyName = `${meta.partyLabel} is required`;
    if (!draft) {
      for (const f of visibleFields(headerFields)) {
        if (f.key === "partyName") continue;
        const msg = validateField(f, header[f.key]);
        if (msg) hErr[f.key] = msg;
      }
      if (outward && !consignee.same && !consignee.consignee.name.trim()) hErr.consigneeName = "Enter the consignee name, or tick “Consignee Same as Billed Party”";
      if (outward && !consignee.same && consignee.consignee.gstin.trim() && !/^[0-9]{2}[A-Z0-9]{13}$/i.test(consignee.consignee.gstin.trim())) hErr.consigneeName = hErr.consigneeName || "Consignee GSTIN must be 15 characters";
      if (header.dueDate && header.date && String(header.dueDate) < String(header.date)) hErr.dueDate = "Due date cannot be before the bill date";
      if (filledLines.length === 0) {
        toast.error("Add at least one item", "The bill has no line items.");
      }
      const cols = visibleFields(itemColumns).filter((c) => !c.computed);
      for (const l of filledLines) {
        const e: Record<string, string> = {};
        if (!l.itemId) e.itemName = "Select an item from the list";
        if (!(Number(l.qty) > 0)) e.qty = "Qty > 0";
        if (Number(l.rate) < 0) e.rate = "Invalid";
        for (const c of cols) {
          if (["itemName", "qty", "rate"].includes(c.key)) continue;
          const msg = validateField(c, l[c.key]);
          if (msg) e[c.key] = c.required ? "Required" : msg;
        }
        if (Object.keys(e).length) lErr[l.id] = e;
      }
    }
    const paid = payments.reduce((s, p) => s + (p.amount || 0), 0);
    const pErr = paid - totals.grandTotal > 0.009 ? "Payments exceed the grand total" : "";
    setHeaderErrors(hErr);
    setLineErrors(lErr);
    setPaymentError(pErr);
    const ok = !Object.values(hErr).some(Boolean) && !Object.keys(lErr).length && !pErr && (draft || filledLines.length > 0);
    if (!ok && (Object.keys(hErr).length || Object.keys(lErr).length)) toast.error("Please fix the highlighted fields");
    return ok;
  };

  const save = (mode: "draft" | "final" | "print") => {
    const draft = mode === "draft";
    if (!validate(draft)) return;
    if (!draft && meta.stockEffect < 0) {
      const short = filledLines.filter((l) => (stock.get(l.itemId)?.current ?? 0) - (existing?.lines.find((x) => x.itemId === l.itemId)?.qty ?? 0) < Number(l.qty) && (existing?.status === "Draft" || !existing));
      if (short.length) toast.info("Stock will go negative", short.map((l) => l.itemName).slice(0, 2).join(", "));
    }
    let saved: Bill;
    try {
      saved = saveBillChecked(buildBill(draft));
    } catch (e) {
      toast.error("Bill not saved", e instanceof AccountingError ? e.message : String(e));
      return;
    }
    toast.success(draft ? "Draft saved" : `${meta.label} saved`, `${saved.number} · ${saved.partyName}`);
    const toList = () => router.push(`/bills/${type}`);
    if (mode === "print") setPreview({ bill: saved, after: toList });
    else toList();
  };

  useShortcut("form.save", () => save("final"), !readOnly);
  useShortcut("form.saveVoucher", () => save("final"), !readOnly);
  useShortcut("form.savePrint", () => save("print"), !readOnly);
  useShortcut("form.saveDraft", () => save("draft"), !readOnly && (!existing || existing.status === "Draft"));
  useShortcut("form.date", () => document.getElementById("bill-date")?.focus());
  useShortcut("form.preview", () => openPreview());
  useShortcut("form.close", () => router.push(`/bills/${type}`));

  const openPreview = () => {
    const b = buildBill(existing?.status === "Draft" || !existing);
    setPreview({ bill: { ...b, id: existing?.id ?? "preview", createdAt: "", updatedAt: "" } as Bill });
  };

  return (
    <>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {existing ? `${meta.label} ${existing.number}` : `New ${meta.label}`}
            {existing && <StatusBadge status={existing.status} />}
          </span>
        }
        description={readOnly ? "This bill is cancelled and read-only." : `${interState ? "IGST (inter-state)" : "CGST + SGST (intra-state)"} will be applied · F4 party · F2 date`}
        breadcrumbs={[{ label: "Transactions", href: "/bills" }, { label: meta.plural, href: `/bills/${type}` }, { label: existing ? existing.number : "New" }]}
        actions={<span className="text-[11px] font-bold text-fg-muted">{interState ? "IGST" : "CGST + SGST"}</span>}
      />

      <div className="space-y-2">
        {outward ? (
          <>
            <BillPartyPanels
              meta={meta} fields={headerFields} values={header} errors={headerErrors} onChange={setField} onPartySelect={onPartySelect} readOnly={readOnly}
              companyState={company.state} transport={transport} onTransport={setTransport}
              consignee={consignee} onConsignee={(c) => { setConsignee(c); if (headerErrors.consigneeName) setHeaderErrors((e) => ({ ...e, consigneeName: "" })); }}
            />
            <BillHeaderSection meta={meta} fields={headerFields} values={header} errors={headerErrors} onChange={setField} onPartySelect={onPartySelect} readOnly={readOnly} hiddenKeys={PANEL_HEADER_KEYS} title="Other Details" />
          </>
        ) : (
          <BillHeaderSection meta={meta} fields={headerFields} values={header} errors={headerErrors} onChange={setField} onPartySelect={onPartySelect} readOnly={readOnly} />
        )}

        {isReturn && (
          <div className="card flex flex-wrap items-end gap-3 px-4 py-3">
            <div className="min-w-[16rem] flex-1">
              <label className="label" htmlFor="against-bill">Against original {originalType === "sales" ? "sales invoice" : "purchase bill"} (optional)</label>
              <select id="against-bill" className="field-base" value={againstBillId} disabled={readOnly || !header.partyId} onChange={(e) => setAgainstBillId(e.target.value)}>
                <option value="">{header.partyId ? "Not linked – adjust on account" : "Select the party first"}</option>
                {originals.map((b) => {
                  const d = books.outstanding.docs.get(b.id);
                  return <option key={b.id} value={b.id}>{b.number} · {formatDate(b.date)} · {formatCurrency(b.totals.grandTotal)}{d ? ` · Outstanding ${formatCurrency(d.outstanding)}` : ""}</option>;
                })}
              </select>
            </div>
            <p className="max-w-xl text-[11px] text-fg-muted">
              Linking reduces the outstanding of that {originalType === "sales" ? "invoice" : "bill"} and returns stock at its original cost. Unlinked {meta.short.toLowerCase()}s stay as an on-account {type === "sales-return" ? "credit" : "debit"} in the party ledger.
            </p>
          </div>
        )}

        <div className="card">
          <div className="panel-head justify-between">
            <div className="flex min-w-0 items-baseline gap-2">
              <h3 className="text-[12px] font-bold text-th">Item Details</h3>
              <p className="hidden truncate text-[11px] font-normal opacity-80 md:block">{meta.priceField === "salesPrice" ? "Sales price" : "Purchase price"}, unit, HSN and GST are fetched from Item Master and stay editable.</p>
            </div>
            <Link href={`/settings/fields?module=${meta.itemsModule}`} className="hidden items-center gap-1 text-[11px] font-bold text-head-fg hover:underline sm:inline-flex">
              <Settings2 className="h-3 w-3" /> Columns
            </Link>
          </div>
          <BillItemsTable lines={lines} onChange={setLines} columns={itemColumns} priceField={meta.priceField} calc={calc} errors={lineErrors} readOnly={readOnly} />
        </div>

        <div className="grid grid-cols-1 gap-2 xl:grid-cols-[1fr_22rem]">
          <div className="space-y-3">
            {settlementDoc && (
              <div className="card">
                <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
                  <h3 className="text-[12px] font-bold text-th">Bill-wise Settlement</h3>
                  <span className="text-[11px] text-fg-muted">Receipts, payments and notes adjusted against this bill</span>
                  {settlementDoc.outstanding > 0.004 && !readOnly && (
                    <Button size="sm" variant="secondary" className="ml-auto" onClick={() => existing && setSettling(existing)}>
                      {settlementDoc.side === "receivable" ? "Record Receipt" : "Record Payment"}
                    </Button>
                  )}
                </div>
                <table className="table-grid">
                  <thead><tr><th>Date</th><th>Voucher</th><th>Type</th><th>Mode</th><th className="text-right">Amount</th></tr></thead>
                  <tbody>
                    {settlementDoc.settlements.length === 0 && <tr><td colSpan={5} className="py-3 text-center text-fg-muted">Nothing adjusted yet.</td></tr>}
                    {settlementDoc.settlements.map((st, i) => (
                      <tr key={i}>
                        <td>{formatDate(st.date)}</td>
                        <td>{st.href ? <Link href={st.href} className="font-medium hover:text-primary">{st.voucherNo}</Link> : st.voucherNo}</td>
                        <td className="text-fg-muted">{st.kind}</td>
                        <td className="text-fg-muted">{st.mode ?? "—"}</td>
                        <td className="amt"><Amt value={st.amount} /></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={4}>Bill amount {formatCurrency(settlementDoc.amount)} · Settled</td><td className="amt"><Amt value={settlementDoc.settled} /></td></tr>
                    <tr><td colSpan={4}>Outstanding</td><td className="amt"><Amt value={settlementDoc.outstanding} /></td></tr>
                  </tfoot>
                </table>
              </div>
            )}
            <PaymentSection payments={payments} onChange={(p) => { setPayments(p); setPaymentError(""); }} balance={totals.balance} grandTotal={totals.grandTotal} error={paymentError} readOnly={readOnly} direction={meta.direction} />
            {meta.partyRole === "Debtor" && (
              <EInvoicePanel value={einv} onChange={setEinv} readOnly={readOnly} buildBill={() => ({ ...buildBill(false), id: existing?.id ?? "new", createdAt: "", updatedAt: "" }) as Bill} />
            )}
            <div className="card p-4">
              <label className="label" htmlFor="bill-notes">Notes / Terms printed on the bill</label>
              <Textarea id="bill-notes" value={notes} disabled={readOnly} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Delivery terms, remarks…" />
            </div>
          </div>
          <div className="xl:self-start">
            <BillSummary totals={totals} interState={interState} charges={charges} chargesLabel={chargesLabel} onChargesChange={setCharges} onChargesLabelChange={setChargesLabel} readOnly={readOnly} />
          </div>
        </div>
      </div>

      <ButtonBar
        right={<FinalAmount value={formatCurrency(totals.grandTotal)} />}
      >
        {!readOnly && (
          <>
            <Button onClick={() => save("final")}><FileCheck2 /> Save <Kbd id="form.save" /></Button>
            <Button variant="secondary" onClick={() => save("print")}><Printer /> Save &amp; Print <Kbd id="form.savePrint" /></Button>
            {(!existing || existing.status === "Draft") && <Button variant="secondary" onClick={() => save("draft")}><Save /> Draft <Kbd id="form.saveDraft" /></Button>}
          </>
        )}
        <Button variant="secondary" onClick={openPreview}><Eye /> Preview</Button>
        <Button variant="secondary" onClick={openPreview} title="Open the preview and download the PDF"><Download /> PDF</Button>
        <Button variant="secondary" onClick={() => router.push(`/bills/${type}/new`)} disabled={!existing}><FilePlus2 /> Add</Button>
        <Button variant="secondary" onClick={() => router.push(`/bills/${type}`)}><Search /> Find</Button>
        <Dropdown
          trigger={() => <Button variant="secondary">More <ChevronDown /></Button>}
          items={[
            { label: "Customize Bill Fields", icon: <Settings2 />, onClick: () => router.push(`/settings/fields?module=${meta.itemsModule}`) },
            { label: "Invoice Format Designer", icon: <Palette />, onClick: () => router.push("/settings/invoice") },
            ...(existing && existing.status !== "Cancelled" ? [{ divider: true, label: "" }, { label: "Cancel Bill", icon: <Ban />, danger: true, onClick: () => setConfirmCancel(true) }] : []),
          ]}
        />
        <Button variant="secondary" onClick={() => router.push(`/bills/${type}`)}><X /> {readOnly ? "Back" : "Exit"} <Kbd id="form.close" /></Button>
      </ButtonBar>

      <RecordPaymentModal bill={settling} onClose={() => setSettling(null)} />
      <InvoicePreviewModal bill={preview?.bill ?? null} open={Boolean(preview)} onClose={() => { const after = preview?.after; setPreview(null); after?.(); }} />
      <ConfirmationDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => {
          if (!existing) return;
          try {
            const r = cancelBillChecked(existing.id);
            toast.success("Bill cancelled", r.released > 0 ? `${formatCurrency(r.released)} adjusted through ${r.vouchers.join(", ")} is now held on account.` : `${existing.number} no longer affects stock, ledgers or outstanding.`);
            router.push(`/bills/${type}`);
          } catch (e) {
            toast.error("Could not cancel", String(e));
          }
        }}
        title="Cancel this bill?"
        message="The bill stays on record as Cancelled and its journal entries are reversed (stock, party ledger, GST). Any receipt or payment adjusted against it is released to on-account (advance)."
        confirmLabel="Cancel Bill"
      />
    </>
  );
}
