"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Download, ImagePlus, Printer, RotateCcw, Save, Trash2 } from "lucide-react";
import type { Bill, BillType, InvoiceFormat } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { CustomModal } from "@/components/ui/Modal";
import { Checkbox, Switch } from "@/components/ui/Toggle";
import { FieldWrapper } from "@/components/common/FormField";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { InvoiceDocument, invoiceBank, useInvoiceActions, useInvoiceProps } from "@/components/bills/InvoicePrint";
import { BILL_TYPES } from "@/constants/bills";
import { INVOICE_COLUMNS, INVOICE_FONTS, INVOICE_TEMPLATES, normalizeInvoiceFormat } from "@/constants/invoiceTemplates";
import { useToast } from "@/context/ToastContext";
import { calcTotals } from "@/lib/billing";
import { pageSizeMm } from "@/lib/invoicePdf";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useBillStore } from "@/lib/store/useBillStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { todayISO } from "@/utils/date";
import { formatDate } from "@/utils/format";
import { cn } from "@/utils/cn";

/**
 * A specimen document used only for the preview when no real bill is chosen. Every value is a
 * placeholder label – nothing is stored.
 */
function specimenBill(state: string): Bill {
  const lines = [1, 2, 3].map((n) => ({
    id: `s${n}`, itemId: `s${n}`, itemName: `Item name ${n}`, itemCode: "", description: n === 1 ? "Item description" : "", hsn: "0000",
    qty: n * 10, unit: "Pcs", rate: 100 * n, discountPct: 0, discountAmt: 0, gstRate: 18,
  }));
  const totals = calcTotals(lines, 0, [], { interState: false, priceIncludesTax: false, roundOff: "nearest" });
  return {
    id: "specimen", type: "sales", number: "INV-0001", date: todayISO(), dueDate: todayISO(), partyId: "", partyName: "Party Name",
    partyGstin: "00XXXXX0000X0Z0", partyPhone: "0000000000", billingAddress: "Address line\nCity", shippingAddress: "", state, pin: "", placeOfSupply: state,
    supplierInvoiceNo: "", referenceNo: "", extra: {}, lines, additionalCharges: 0, chargesLabel: "", notes: "Remarks entered on the bill appear here.",
    payments: [], totals, status: "Unpaid", createdAt: "", updatedAt: "",
    reverseCharge: false, lrNo: "000000", lrDate: todayISO(),
    einvoice: { irn: "0".repeat(64), ackNo: "000000000000000", ackDate: todayISO(), ewayBillNo: "000000000000", ewayBillDate: todayISO() },
  };
}

function Group({ title, children, open: initial = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className="border-b border-border">
      <button onClick={() => setOpen((o) => !o)} className="bar-menu flex w-full items-center gap-1.5 px-2 py-1 text-left text-[12px] font-bold text-th">
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />} {title}
      </button>
      {open && <div className="space-y-2.5 bg-surface p-2.5">{children}</div>}
    </section>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <FieldWrapper label={label}>
      <div className="flex items-center gap-1.5">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-[26px] w-9 cursor-pointer border border-border-strong bg-surface p-0.5" aria-label={label} />
        <Input value={value} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && onChange(e.target.value)} className="font-mono" />
      </div>
    </FieldWrapper>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-px">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn("rounded-sm px-2 py-[3px] text-[11.5px] font-bold", value === o.value ? "btn-default" : "btn-desk")}>{o.label}</button>
      ))}
    </div>
  );
}

function readImage(file: File, maxKb: number, onDone: (url: string) => void, onError: (msg: string) => void) {
  if (!file.type.startsWith("image/")) return onError("Please choose an image file.");
  if (file.size > maxKb * 1024) return onError(`Please choose an image under ${maxKb} KB.`);
  const r = new FileReader();
  r.onload = () => onDone(String(r.result));
  r.readAsDataURL(file);
}

/** Settings → Invoice Designer: templates, every layout option and a live, to-scale preview of the PDF. */
export function InvoiceDesigner() {
  const saved = useSettingsStore((s) => s.invoice);
  const savedFormats = useSettingsStore((s) => s.savedInvoiceFormats);
  const general = useSettingsStore((s) => s.general);
  const setInvoiceFormat = useSettingsStore((s) => s.setInvoiceFormat);
  const saveAs = useSettingsStore((s) => s.saveInvoiceFormatAs);
  const deleteSaved = useSettingsStore((s) => s.deleteSavedInvoiceFormat);
  const updateGeneral = useSettingsStore((s) => s.updateGeneral);
  const billSettings = useSettingsStore((s) => s.bill);
  const updateBill = useSettingsStore((s) => s.updateBill);
  const banks = useAccountStore((s) => s.banks);
  // Bank details & terms are bill settings; edited here alongside the layout and saved with it.
  const pickText = (b: typeof billSettings) => ({ bankName: b.bankName ?? "", accountHolder: b.accountHolder ?? "", accountNo: b.accountNo ?? "", ifsc: b.ifsc ?? "", upiId: b.upiId ?? "", terms: b.terms ?? "" });
  const [text, setText] = useState(() => pickText(billSettings));
  useEffect(() => setText(pickText(billSettings)), [billSettings]); // eslint-disable-line react-hooks/exhaustive-deps
  const setT = (k: keyof ReturnType<typeof pickText>, v: string) => setText((t) => ({ ...t, [k]: v }));
  const bills = useBillStore((s) => s.bills);
  const toast = useToast();
  const [draft, setDraft] = useState<InvoiceFormat>(saved);
  const [previewId, setPreviewId] = useState<string>("");
  const [previewType, setPreviewType] = useState<BillType>("sales");
  const [saveName, setSaveName] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<InvoiceFormat | null>(null);
  const [bankTermsOpen, setBankTermsOpen] = useState(false);
  useEffect(() => {
    const check = () => {
      if (window.location.hash !== "#bank-terms") return;
      setBankTermsOpen(true);
      setTimeout(() => document.getElementById("bank-terms")?.scrollIntoView({ block: "center" }), 300);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  const logoRef = useRef<HTMLInputElement>(null);
  const signRef = useRef<HTMLInputElement>(null);
  useEffect(() => setDraft(saved), [saved]);

  const textDirty = JSON.stringify(text) !== JSON.stringify(pickText(billSettings));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || textDirty;
  const set = <K extends keyof InvoiceFormat>(k: K, v: InvoiceFormat[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const recent = useMemo(() => [...bills].filter((b) => b.status !== "Cancelled").sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)).slice(0, 30), [bills]);
  const specimen = useMemo(() => ({ ...specimenBill(general.state), type: previewType, number: `${previewType === "sales" ? "INV" : previewType === "purchase" ? "PUR" : previewType === "sales-return" ? "CN" : "DN"}-0001` }), [general.state, previewType]);
  const previewBill = recent.find((b) => b.id === previewId) ?? specimen;
  const props = useInvoiceProps(previewBill, draft);
  const typedBank = invoiceBank(text, banks);
  const isSpecimen = previewBill.id === "specimen";
  // On the specimen, show where bank details go even before any are entered.
  const bank = isSpecimen && !typedBank.bankName && !typedBank.accountNo && !typedBank.upiId ? { bankName: "Your Bank Name, Branch", accountHolder: "", accountNo: "000000000000", ifsc: "XXXX0000000", upiId: "" } : typedBank;
  const overrides = { bank, notesTerms: { terms: text.terms }, ...(isSpecimen ? { settled: 0 } : {}) };
  const docProps = { ...props, ...overrides };
  const { print, pdf, busy, output } = useInvoiceActions(previewBill, draft, overrides);

  // Fit the paper to the preview pane.
  const paneRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [paperH, setPaperH] = useState(0);
  const [pw, ph] = pageSizeMm(draft);
  const pxPerMm = 96 / 25.4;
  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const update = () => {
      setScale(Math.min(1.25, (pane.clientWidth - 24) / (pw * pxPerMm)));
      setPaperH(paperRef.current?.offsetHeight ?? 0);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(pane);
    if (paperRef.current) ro.observe(paperRef.current);
    return () => ro.disconnect();
  }, [pw, pxPerMm, draft, previewBill]);

  const applyTemplate = (f: InvoiceFormat) => {
    if (dirty) setPendingTemplate(f);
    else setDraft(normalizeInvoiceFormat(f));
  };
  const apply = () => {
    setInvoiceFormat(draft);
    if (textDirty) updateBill(text);
    toast.success("Invoice format saved", "All bills now print and download with this layout.");
  };

  const column = (key: keyof InvoiceFormat["columns"], on: boolean) => set("columns", { ...draft.columns, [key]: on });

  return (
    <div className="space-y-2">
      {/* Template gallery */}
      <section className="card">
        <div className="panel-head">Ready-made Templates <span className="ml-auto font-normal opacity-80">Click one to start from it – then adjust anything below.</span></div>
        <div className="grid grid-cols-2 gap-2 p-2 sm:grid-cols-3 xl:grid-cols-6">
          {INVOICE_TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => applyTemplate(t.format)} className={cn("group border p-1 text-left", draft.templateId === t.id ? "border-[rgb(var(--primary))] bg-select" : "border-border bg-surface hover:bg-primary-soft")} title={t.description}>
              <TemplateThumb format={t.format} bill={specimen} />
              <span className="mt-1 block truncate text-[12px] font-bold">{t.name}</span>
              <span className="block truncate text-[10.5px] text-fg-muted">{t.description}</span>
            </button>
          ))}
        </div>
        {savedFormats.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border px-2 py-1.5">
            <span className="text-[11.5px] font-bold">My saved formats:</span>
            {savedFormats.map((f) => (
              <span key={f.name} className="inline-flex items-center">
                <Button size="sm" variant={draft.name === f.name ? "primary" : "secondary"} onClick={() => applyTemplate(f)}>{f.name}</Button>
                <button onClick={() => deleteSaved(f.name)} className="ml-0.5 p-0.5 text-[rgb(var(--cr))]" title={`Delete ${f.name}`} aria-label={`Delete ${f.name}`}><Trash2 className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Action bar */}
      <div className="card flex flex-wrap items-center gap-1.5 px-2 py-1.5">
        <span className="text-[12px]">Editing: <b>{draft.name}</b>{dirty && <span className="ml-1 text-linkred">(unsaved changes)</span>}</span>
        <span className="mx-1 h-4 w-px bg-border" />
        <label className="flex items-center gap-1 text-[12px] font-bold">
          Preview with
          <Select value={previewId} onChange={(e) => setPreviewId(e.target.value)} className="h-[22px] w-64 text-[11.5px]" aria-label="Bill to preview">
            <option value="">Specimen (placeholder values)</option>
            {recent.map((b) => <option key={b.id} value={b.id}>{b.number} · {b.partyName} · {formatDate(b.date)}</option>)}
          </Select>
        </label>
        {!previewId && (
          <Select value={previewType} onChange={(e) => setPreviewType(e.target.value as BillType)} className="h-[22px] w-40 text-[11.5px]" aria-label="Document type">
            {(Object.keys(BILL_TYPES) as BillType[]).map((t) => <option key={t} value={t}>{BILL_TYPES[t].label}</option>)}
          </Select>
        )}
        <div className="ml-auto flex flex-wrap gap-1">
          <Button variant="secondary" onClick={print}><Printer /> Test Print</Button>
          <Button variant="secondary" onClick={pdf} loading={busy}><Download /> Download PDF</Button>
          <Button variant="secondary" disabled={!dirty} onClick={() => { setDraft(saved); setText(pickText(billSettings)); }}><RotateCcw /> Discard</Button>
          <Button variant="secondary" onClick={() => setSaveName(draft.templateId === "custom" ? draft.name : "My Format")}><Save /> Save as…</Button>
          <Button disabled={!dirty} onClick={apply}><Save /> Save &amp; Apply</Button>
        </div>
      </div>

      <div className="grid gap-2 lg:grid-cols-[360px_1fr]">
        {/* Controls */}
        <div className="card self-start overflow-hidden lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto scrollbar-thin">
          <div className="panel-head">Format Options</div>
          <Group title="Page" open>
            <div className="grid grid-cols-2 gap-2">
              <FieldWrapper label="Paper"><Select value={draft.paperSize} options={["A4", "A5", "Letter"]} onChange={(e) => set("paperSize", e.target.value as InvoiceFormat["paperSize"])} /></FieldWrapper>
              <FieldWrapper label="Orientation"><Select value={draft.orientation} options={[{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]} onChange={(e) => set("orientation", e.target.value as InvoiceFormat["orientation"])} /></FieldWrapper>
            </div>
            <FieldWrapper label={`Margins: ${draft.marginMm} mm`}><input type="range" min={4} max={25} value={draft.marginMm} onChange={(e) => set("marginMm", Number(e.target.value))} className="w-full" aria-label="Margins" /></FieldWrapper>
            <Switch checked={draft.pageBorder} onChange={(v) => set("pageBorder", v)} label="Border around the page" />
            <Switch checked={draft.fillPage} onChange={(v) => set("fillPage", v)} label="Fill the whole page (items table stretches to the bottom)" />
          </Group>
          <Group title="Fonts & Colours">
            <div className="grid grid-cols-2 gap-2">
              <FieldWrapper label="Font"><Select value={draft.font} options={Object.entries(INVOICE_FONTS).map(([value, f]) => ({ value, label: f.label }))} onChange={(e) => set("font", e.target.value as InvoiceFormat["font"])} /></FieldWrapper>
              <FieldWrapper label={`Text size: ${draft.fontSize} pt`}><input type="range" min={7} max={12} step={0.5} value={draft.fontSize} onChange={(e) => set("fontSize", Number(e.target.value))} className="w-full" aria-label="Text size" /></FieldWrapper>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <ColorField label="Accent (titles, total)" value={draft.accentColor} onChange={(v) => set("accentColor", v)} />
              <ColorField label="Text" value={draft.textColor} onChange={(v) => set("textColor", v)} />
              <ColorField label="Table header fill" value={draft.tableHeaderBg} onChange={(v) => set("tableHeaderBg", v)} />
              <ColorField label="Table header text" value={draft.tableHeaderText} onChange={(v) => set("tableHeaderText", v)} />
              <ColorField label="Lines & borders" value={draft.borderColor} onChange={(v) => set("borderColor", v)} />
            </div>
          </Group>
          <Group title="Header, Logo & Business Details">
            <FieldWrapper label="Header layout">
              <Seg value={draft.headerLayout} onChange={(v) => set("headerLayout", v)} options={[{ value: "centered", label: "Centred" }, { value: "logo-left", label: "Logo left" }, { value: "logo-right", label: "Logo right" }, { value: "banner", label: "Banner" }]} />
            </FieldWrapper>
            <div className="flex items-center gap-2">
              <span className="flex h-12 w-12 items-center justify-center border border-dashed border-border-strong bg-surface">
                {general.logo ? <img src={general.logo} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] text-fg-subtle">No logo</span>}
              </span>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="secondary" onClick={() => logoRef.current?.click()}><ImagePlus /> {general.logo ? "Change logo" : "Upload logo"}</Button>
                {general.logo && <Button size="sm" variant="ghost" onClick={() => updateGeneral({ logo: "" })}><Trash2 /> Remove</Button>}
              </div>
              <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) readImage(file, 500, (url) => { updateGeneral({ logo: url }); toast.success("Logo updated", "Also used in Company settings."); }, (m) => toast.error("Logo not added", m)); }} />
            </div>
            <Switch checked={draft.showLogo} onChange={(v) => set("showLogo", v)} label="Show logo" />
            <div className="grid grid-cols-2 gap-2">
              <FieldWrapper label={`Logo height: ${draft.logoSize}px`}><input type="range" min={24} max={110} value={draft.logoSize} onChange={(e) => set("logoSize", Number(e.target.value))} className="w-full" aria-label="Logo height" /></FieldWrapper>
              <FieldWrapper label={`Company name: ${draft.companyNameSize}pt`}><input type="range" min={11} max={30} value={draft.companyNameSize} onChange={(e) => set("companyNameSize", Number(e.target.value))} className="w-full" aria-label="Company name size" /></FieldWrapper>
            </div>
            <FieldWrapper label="Tagline (under company name)"><Input value={draft.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="e.g. Manufacturers & Suppliers" /></FieldWrapper>
            <div className="grid grid-cols-2 gap-1.5">
              <Checkbox checked={draft.showAddress} onChange={(v) => set("showAddress", v)} label="Address" />
              <Checkbox checked={draft.showPhone} onChange={(v) => set("showPhone", v)} label="Phone" />
              <Checkbox checked={draft.showEmail} onChange={(v) => set("showEmail", v)} label="Email" />
              <Checkbox checked={draft.showWebsite} onChange={(v) => set("showWebsite", v)} label="Website" />
              <Checkbox checked={draft.showGstin} onChange={(v) => set("showGstin", v)} label="GSTIN" />
            </div>
            <p className="text-[11px] text-fg-muted">Company name, address and GSTIN come from Utility → Company Information.</p>
            <FieldWrapper label="Title alignment"><Seg value={draft.titleAlign} onChange={(v) => set("titleAlign", v)} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} /></FieldWrapper>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(BILL_TYPES) as BillType[]).map((t) => (
                <FieldWrapper key={t} label={`Title – ${BILL_TYPES[t].label}`}><Input value={draft.titles[t]} onChange={(e) => set("titles", { ...draft.titles, [t]: e.target.value })} /></FieldWrapper>
              ))}
            </div>
            <FieldWrapper label="Copy label"><Input value={draft.copyLabel} onChange={(e) => set("copyLabel", e.target.value)} placeholder="Original for Recipient" /></FieldWrapper>
          </Group>
          <Group title="Party & Bill Details">
            <Switch checked={draft.partyBoxed} onChange={(v) => set("partyBoxed", v)} label="Boxed sections" description="Draw boxes around party, details and totals." />
            <div className="grid grid-cols-2 gap-1.5">
              <Checkbox checked={draft.showShipTo} onChange={(v) => set("showShipTo", v)} label="Ship-to address" />
              <Checkbox checked={draft.showPlaceOfSupply} onChange={(v) => set("showPlaceOfSupply", v)} label="Place of supply" />
              <Checkbox checked={draft.showDueDate} onChange={(v) => set("showDueDate", v)} label="Due date" />
              <Checkbox checked={draft.showPartyGstin} onChange={(v) => set("showPartyGstin", v)} label="Party GSTIN" />
              <Checkbox checked={draft.showPartyPhone} onChange={(v) => set("showPartyPhone", v)} label="Party phone" />
            </div>
          </Group>
          <Group title="Items Table">
            <FieldWrapper label="Table style"><Seg value={draft.tableStyle} onChange={(v) => set("tableStyle", v)} options={[{ value: "grid", label: "Grid" }, { value: "lines", label: "Lines" }, { value: "striped", label: "Striped" }, { value: "minimal", label: "Minimal" }]} /></FieldWrapper>
            <FieldWrapper label="Columns">
              <div className="grid grid-cols-2 gap-1.5">
                {INVOICE_COLUMNS.map((c) => <Checkbox key={c.key} checked={draft.columns[c.key]} onChange={(v) => column(c.key, v)} label={c.label} />)}
              </div>
            </FieldWrapper>
            <Checkbox checked={draft.showItemDescription} onChange={(v) => set("showItemDescription", v)} label="Item description under the name" />
            <Checkbox checked={draft.showCustomColumns} onChange={(v) => set("showCustomColumns", v)} label="Custom item columns (Field Customization)" />
            <FieldWrapper label={`Minimum rows: ${draft.minRows}`} hint="Blank rows keep the table a fixed height, like pre-printed stationery."><input type="range" min={0} max={20} value={draft.minRows} onChange={(e) => set("minRows", Number(e.target.value))} className="w-full" aria-label="Minimum rows" /></FieldWrapper>
          </Group>
          <Group title="Totals, Tax & Bank">
            <FieldWrapper label="Totals position"><Seg value={draft.totalsAlign} onChange={(v) => set("totalsAlign", v)} options={[{ value: "right", label: "Right column" }, { value: "full", label: "Below, full width" }]} /></FieldWrapper>
            <div className="grid grid-cols-1 gap-1.5">
              <Checkbox checked={draft.showTaxSummary} onChange={(v) => set("showTaxSummary", v)} label="HSN-wise tax summary" />
              <Checkbox checked={draft.showAmountInWords} onChange={(v) => set("showAmountInWords", v)} label="Amount in words" />
              <Checkbox checked={draft.showPaidBalance} onChange={(v) => set("showPaidBalance", v)} label="Received / paid and balance due" />
              <Checkbox checked={draft.showBankDetails} onChange={(v) => set("showBankDetails", v)} label="Bank details (sales documents)" />
            </div>
          </Group>
          <Group key={bankTermsOpen ? "bt-open" : "bt"} title="Bank Details & Terms" open={bankTermsOpen}>
            <div id="bank-terms" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <FieldWrapper label="Bank name & branch" className="sm:col-span-2"><Input value={text.bankName} onChange={(e) => setT("bankName", e.target.value)} placeholder="e.g. State Bank of India, MG Road" /></FieldWrapper>
              <FieldWrapper label="Account holder"><Input value={text.accountHolder} onChange={(e) => setT("accountHolder", e.target.value)} placeholder="Name on the account" /></FieldWrapper>
              <FieldWrapper label="Account no."><Input value={text.accountNo} onChange={(e) => setT("accountNo", e.target.value)} /></FieldWrapper>
              <FieldWrapper label="IFSC"><Input value={text.ifsc} onChange={(e) => setT("ifsc", e.target.value.toUpperCase())} /></FieldWrapper>
              <FieldWrapper label="UPI ID (optional)"><Input value={text.upiId} onChange={(e) => setT("upiId", e.target.value)} placeholder="name@bank" /></FieldWrapper>
            </div>
            {banks.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-fg-muted">Fill from:</span>
                {banks.map((b) => (
                  <Button key={b.id} size="sm" variant="secondary" onClick={() => setText((t) => ({ ...t, bankName: [b.bankName, b.branch].filter(Boolean).join(", "), accountHolder: b.accountHolder, accountNo: b.accountNumber, ifsc: b.ifsc }))}>{b.name}</Button>
                ))}
              </div>
            )}
            <p className="text-[11px] text-fg-muted">Left blank, the default bank account from Bank &amp; Cash is printed. Shown when “Bank details” is ticked above.</p>
            <FieldWrapper label="Terms & conditions" hint="One per line. Printed at the bottom of every bill when “Terms & conditions” is ticked under Footer.">
              <Textarea rows={4} value={text.terms} onChange={(e) => setT("terms", e.target.value)} placeholder="Goods once sold will not be taken back." />
            </FieldWrapper>
            <div className="flex flex-wrap gap-1.5">
              {["Goods once sold will not be taken back.", "Interest @18% p.a. will be charged on payments made after the due date.", "Subject to local jurisdiction.", "E. & O.E."].map((line) => (
                <Button key={line} size="sm" variant="secondary" disabled={text.terms.includes(line)} onClick={() => setT("terms", text.terms.trim() ? `${text.terms.trim()}\n${line}` : line)}>+ {line.length > 28 ? `${line.slice(0, 26)}…` : line}</Button>
              ))}
            </div>
          </Group>
          <Group title="E-Invoice & QR Code">
            <div className="grid grid-cols-1 gap-1.5">
              <Checkbox checked={draft.showEInvoice} onChange={(v) => set("showEInvoice", v)} label="E-invoice details – IRN, Ack No., Ack Date, e-Way Bill" />
              <Checkbox checked={draft.showQrCode} onChange={(v) => set("showQrCode", v)} label="QR code – scanning it opens the e-invoice copy" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <FieldWrapper label="QR position">
                <Select value={draft.qrPosition} disabled={!draft.showQrCode} options={[{ value: "header", label: "Top – beside invoice no." }, { value: "totals", label: "Bottom – below totals" }]} onChange={(e) => set("qrPosition", e.target.value as InvoiceFormat["qrPosition"])} />
              </FieldWrapper>
              <FieldWrapper label={`QR size: ${Math.round(draft.qrSize / 3.78)} mm`}>
                <input type="range" min={70} max={160} step={2} value={draft.qrSize} disabled={!draft.showQrCode} onChange={(e) => set("qrSize", Number(e.target.value))} className="w-full" aria-label="QR size" />
              </FieldWrapper>
            </div>
            <FieldWrapper label="Text under the QR code"><Input value={draft.qrCaption} disabled={!draft.showQrCode} onChange={(e) => set("qrCaption", e.target.value)} placeholder="Scan to view e-Invoice" /></FieldWrapper>
            <p className="text-[11px] text-fg-muted">
              Printed on sales invoices and credit notes. E-invoice details appear once the bill has an IRN (entered on the bill, or generated by the BillBook e-Invoice service when it is connected). The QR is never printed smaller than phones can scan. Its link address is set in Utility → Settings → E-Invoice.
            </p>
          </Group>
          <Group title="Footer & Signatures">
            <div className="grid grid-cols-1 gap-1.5">
              <Checkbox checked={draft.showNotes} onChange={(v) => set("showNotes", v)} label="Bill remarks" />
              <Checkbox checked={draft.showTerms} onChange={(v) => set("showTerms", v)} label="Terms & conditions" />
              <Checkbox checked={draft.showReceiverSignature} onChange={(v) => set("showReceiverSignature", v)} label="Receiver's signature box" />
              <Checkbox checked={draft.showSignature} onChange={(v) => set("showSignature", v)} label="Authorised signatory" />
              <Checkbox checked={draft.showDraftWatermark} onChange={(v) => set("showDraftWatermark", v)} label="“DRAFT” watermark on draft bills" />
            </div>
            <FieldWrapper label="Signatory caption"><Input value={draft.signatureLabel} onChange={(e) => set("signatureLabel", e.target.value)} /></FieldWrapper>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-24 items-center justify-center border border-dashed border-border-strong bg-white">
                {draft.signatureImage ? <img src={draft.signatureImage} alt="Signature" className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] text-fg-subtle">No signature</span>}
              </span>
              <Button size="sm" variant="secondary" onClick={() => signRef.current?.click()}><ImagePlus /> Signature / stamp</Button>
              {draft.signatureImage && <Button size="sm" variant="ghost" onClick={() => set("signatureImage", "")}><Trash2 /></Button>}
              <input ref={signRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) readImage(file, 300, (url) => set("signatureImage", url), (m) => toast.error("Image not added", m)); }} />
            </div>
            <FieldWrapper label="Footer text"><Textarea rows={2} value={draft.footerText} onChange={(e) => set("footerText", e.target.value)} /></FieldWrapper>
            <FieldWrapper label="Footer alignment"><Seg value={draft.footerAlign} onChange={(v) => set("footerAlign", v)} options={[{ value: "left", label: "Left" }, { value: "center", label: "Centre" }, { value: "right", label: "Right" }]} /></FieldWrapper>
          </Group>
        </div>

        {/* Live preview */}
        <div className="card flex min-w-0 flex-col">
          <div className="panel-head">
            Live Preview – {draft.paperSize} {draft.orientation} · {Math.round(scale * 100)}%
            <span className="ml-auto font-normal opacity-80">This is exactly what Print and Download PDF produce.</span>
          </div>
          <div ref={paneRef} className="flex-1 overflow-hidden bg-[#8a96a8] p-3 dark:bg-[#0c1018]">
            <div style={{ height: paperH * scale, minHeight: ph * pxPerMm * scale }} className="relative mx-auto" >
              <div
                ref={paperRef}
                className="absolute left-1/2 top-0 bg-white shadow-pop"
                style={{ width: `${pw}mm`, minHeight: `${ph}mm`, padding: `${draft.marginMm}mm`, transform: `translateX(-50%) scale(${scale})`, transformOrigin: "top center" }}
              >
                <InvoiceDocument bill={previewBill} {...docProps} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {output}

      <CustomModal
        open={saveName !== null}
        onClose={() => setSaveName(null)}
        size="sm"
        title="Save Format As"
        footer={<><Button variant="secondary" onClick={() => setSaveName(null)}>Cancel</Button><Button disabled={!saveName?.trim()} onClick={() => { const name = saveName!.trim(); saveAs({ ...draft, name }); setSaveName(null); toast.success("Format saved", `'${name}' is now the active invoice format.`); }}>Save &amp; Apply</Button></>}
      >
        <FieldWrapper label="Format name" hint="Saved formats appear above the template gallery and can be switched at any time.">
          <Input autoFocus value={saveName ?? ""} onChange={(e) => setSaveName(e.target.value)} maxLength={40} />
        </FieldWrapper>
      </CustomModal>
      <ConfirmationDialog
        open={Boolean(pendingTemplate)}
        onClose={() => setPendingTemplate(null)}
        onConfirm={() => pendingTemplate && setDraft(normalizeInvoiceFormat(pendingTemplate))}
        title="Discard unsaved changes?"
        message="Starting from another template replaces the changes you have not saved."
        confirmLabel="Use template"
        tone="primary"
      />
    </div>
  );
}

/** Small rendering of a template on the specimen bill. */
function TemplateThumb({ format, bill }: { format: InvoiceFormat; bill: Bill }) {
  const props = useInvoiceProps(bill, format);
  const [pw, ph] = pageSizeMm(format);
  const px = 96 / 25.4;
  const scale = 150 / (pw * px);
  return (
    <div className="relative mx-auto overflow-hidden border border-border bg-white" style={{ width: 150, height: Math.min(ph * px * scale, 200) }} aria-hidden>
      <div style={{ width: `${pw}mm`, padding: `${format.marginMm}mm`, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }}>
        <InvoiceDocument bill={bill} {...props} settled={0} />
      </div>
    </div>
  );
}
