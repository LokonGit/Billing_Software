"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Download, Palette, Printer } from "lucide-react";
import type { BankAccount, Bill, BillSettings, BillType, GeneralSettings, InvoiceColumn, InvoiceFormat } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { BILL_TYPES } from "@/constants/bills";
import { INVOICE_FONTS } from "@/constants/invoiceTemplates";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { calcLine, resolveConsignee } from "@/lib/billing";
import { stateCode } from "@/constants/options";
import { visibleFields } from "@/lib/dynamicFields";
import { einvoiceQrText, hasIrn, minQrPx, qrImage, type QrImage } from "@/lib/einvoice";
import { downloadInvoicePdf, pageSizeMm, printInvoice } from "@/lib/invoicePdf";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { amountInWords, formatDate, formatNumber } from "@/utils/format";
import { round2 } from "@/utils/format";

/** Bank details printed on sales invoices. */
export interface InvoiceBank {
  bankName: string;
  accountNo: string;
  ifsc: string;
  accountHolder?: string;
  upiId?: string;
}

/**
 * Bank details for the invoice: the ones typed in the Invoice Designer / Bill Settings, or – when
 * none are typed – the default (else first active) bank account from Bank & Cash.
 */
export function invoiceBank(bill: Pick<BillSettings, "bankName" | "accountNo" | "ifsc" | "accountHolder" | "upiId">, banks: BankAccount[]): InvoiceBank {
  if (bill.bankName?.trim() || bill.accountNo?.trim() || bill.upiId?.trim()) {
    return { bankName: bill.bankName, accountNo: bill.accountNo, ifsc: bill.ifsc, accountHolder: bill.accountHolder ?? "", upiId: bill.upiId ?? "" };
  }
  const active = banks.filter((b) => b.status !== "Inactive");
  const b = active.find((x) => x.isDefault) ?? active[0];
  if (!b) return { bankName: "", accountNo: "", ifsc: "", accountHolder: "", upiId: "" };
  return { bankName: [b.bankName, b.branch].filter(Boolean).join(", "), accountNo: b.accountNumber, ifsc: b.ifsc, accountHolder: b.accountHolder, upiId: "" };
}

export interface InvoiceDocumentProps {
  bill: Bill;
  format: InvoiceFormat;
  general: GeneralSettings;
  bank: InvoiceBank;
  notesTerms: { terms: string };
  priceIncludesTax: boolean;
  /** Amount settled so far (received/paid incl. later vouchers); defaults to the money recorded with the bill. */
  settled?: number;
  /** Custom columns/fields from Field Customization. */
  customCols?: { id: string; key: string; label: string }[];
  customHeader?: { id: string; key: string; label: string }[];
  /** Address the e-invoice QR code links to (Settings → E-Invoice); blank = this browser's address. */
  qrBase?: string;
  /** "screen" draws the page border in the DOM; "pdf"/"print" let the page renderer draw it on every page. */
  mode?: "screen" | "pdf" | "print";
}

const PT = 1.3333;

/**
 * The printed bill. One component renders the live preview, the browser print and the PDF,
 * so whatever the user designs in the Invoice Designer is exactly what is printed or downloaded.
 * Always light – independent of the application theme.
 */
/** QR code that opens the e-invoice copy; never printed smaller than phones can scan. */
function InvoiceQr({ text, size, caption, fs }: { text: string; size: number; caption: string; fs: number }) {
  const [img, setImg] = useState<QrImage | null>(null);
  useEffect(() => {
    try {
      setImg(qrImage(text));
    } catch {
      setImg(null);
    }
  }, [text]);
  const side = Math.max(size, img ? minQrPx(img.modules) : size);
  return (
    <div style={{ textAlign: "center", flex: "none" }} data-testid="invoice-qr">
      {img ? <img src={img.src} alt="e-Invoice QR code" style={{ width: side, height: side, display: "block", margin: "0 auto", imageRendering: "pixelated" }} /> : <div style={{ width: side, height: side }} />}
      {caption && <div style={{ fontSize: fs * 0.78, marginTop: 1, maxWidth: Math.max(side, 120), marginLeft: "auto", marginRight: "auto", lineHeight: 1.15 }}>{caption}</div>}
    </div>
  );
}

export function InvoiceDocument({ bill, format: f, general, bank, notesTerms, priceIncludesTax, settled, customCols = [], customHeader = [], qrBase = "", mode = "screen" }: InvoiceDocumentProps) {
  const meta = BILL_TYPES[bill.type];
  const interState = Boolean(general.state) && bill.placeOfSupply !== general.state;
  const lines = bill.lines.filter((l) => l.itemId || l.itemName);
  const fs = f.fontSize * PT;
  const [pw, ph] = pageSizeMm(f);
  const contentWidth = `${pw - 2 * f.marginMm}mm`;
  // Fill the page: the bill is at least one page tall and the items table absorbs the spare space.
  // (1.5 mm short of the page so rounding never spills onto a blank second page.)
  const pageHeight = `${ph - 2 * f.marginMm - 1.5}mm`;
  const outward = meta.partyRole === "Debtor";
  const showIrn = f.showEInvoice && outward && hasIrn(bill);
  const showQr = f.showQrCode && outward;
  const border = `1px solid ${f.borderColor}`;
  const grid = f.tableStyle === "grid";
  const paid = settled ?? bill.totals.paid;
  const balance = round2(bill.totals.grandTotal - paid);
  const accent = f.accentColor;

  const cols = (Object.keys(f.columns) as InvoiceColumn[]).filter((c) => f.columns[c]);
  const show = (c: InvoiceColumn) => cols.includes(c);
  const calc = lines.map((l) => calcLine(l, { interState, priceIncludesTax }));
  const sum = calc.reduce((a, c) => ({ taxable: a.taxable + c.taxable, tax: a.tax + c.tax, total: a.total + c.total, disc: a.disc + c.discountAmt }), { taxable: 0, tax: 0, total: 0, disc: 0 });
  const qtySum = lines.reduce((s, l) => s + (Number(l.qty) || 0), 0);

  const taxSummary = useMemo(() => {
    const m = new Map<string, { hsn: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number }>();
    lines.forEach((l, i) => {
      const c = calc[i];
      const key = `${l.hsn || "—"}|${l.gstRate}`;
      const r = m.get(key) ?? { hsn: l.hsn || "—", rate: Number(l.gstRate) || 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
      r.taxable += c.taxable; r.cgst += c.cgst; r.sgst += c.sgst; r.igst += c.igst;
      m.set(key, r);
    });
    return [...m.values()];
  }, [lines, calc]);

  const th: CSSProperties = {
    background: f.tableHeaderBg, color: f.tableHeaderText, fontWeight: 700, padding: "3px 4px", textAlign: "left", whiteSpace: "normal", lineHeight: 1.15, verticalAlign: "bottom",
    borderLeft: grid ? border : undefined, borderRight: grid ? border : undefined,
    borderBottom: f.tableStyle === "minimal" ? `1px solid ${f.borderColor}` : border, borderTop: grid || f.tableStyle === "lines" ? border : undefined,
  };
  const td = (i: number): CSSProperties => ({
    padding: "3px 4px", verticalAlign: "top", overflowWrap: "anywhere",
    borderLeft: grid ? border : undefined, borderRight: grid ? border : undefined,
    borderBottom: f.tableStyle === "lines" || f.tableStyle === "minimal" ? `1px solid ${f.borderColor}55` : undefined,
    background: f.tableStyle === "striped" && i % 2 === 1 ? `${accent}12` : undefined,
  });
  const num: CSSProperties = { textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
  const box: CSSProperties = f.partyBoxed ? { borderTop: border, borderRight: border, borderBottom: border, borderLeft: border, padding: "5px 7px" } : { padding: "4px 0" };
  const caption: CSSProperties = { fontSize: fs * 0.82, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, color: accent, marginBottom: 2 };

  const logo = f.showLogo && general.logo ? <img src={general.logo} alt="" style={{ height: f.logoSize, width: "auto", maxWidth: f.logoSize * 2.2, objectFit: "contain" }} /> : null;
  const banner = f.headerLayout === "banner";
  const companyLines = (
    <>
      <div style={{ fontSize: f.companyNameSize * PT, fontWeight: 700, lineHeight: 1.15, color: banner ? "#fff" : accent }}>{general.companyName || "Your Company Name"}</div>
      {f.tagline && <div style={{ fontStyle: "italic", opacity: 0.85 }}>{f.tagline}</div>}
      {f.showAddress && <div style={{ whiteSpace: "pre-line" }}>{[general.address, [general.city, general.pin].filter(Boolean).join(" – "), general.state].filter(Boolean).join(", ")}</div>}
      {(f.showPhone || f.showEmail || f.showWebsite) && (
        <div>{[f.showPhone && general.phone && `Ph: ${general.phone}`, f.showEmail && general.email && `Email: ${general.email}`, f.showWebsite && general.website].filter(Boolean).join("  |  ")}</div>
      )}
      {f.showGstin && general.gstin && <div style={{ fontWeight: 700 }}>GSTIN: {general.gstin}</div>}
    </>
  );
  const title = f.titles[bill.type as BillType] || meta.label;
  const qrText = useMemo(() => (showQr ? einvoiceQrText(bill, general, { qrBaseUrl: qrBase }, title, priceIncludesTax) : ""), [showQr, bill, general, qrBase, title, priceIncludesTax]);
  const headerQr = f.qrPosition === "header" && showQr && Boolean(qrText);
  const qr = showQr && qrText ? <InvoiceQr text={qrText} size={f.qrSize} caption={f.qrCaption} fs={fs} /> : null;
  const titleRow = (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: f.titleAlign === "center" ? "center" : f.titleAlign === "right" ? "flex-end" : "flex-start", position: "relative", padding: "2px 0", borderBottom: f.partyBoxed ? border : undefined }}>
      <span style={{ fontSize: fs * 1.45, fontWeight: 700, letterSpacing: 1, color: accent }}>{title}</span>
      {f.copyLabel && <span style={{ position: "absolute", right: f.titleAlign === "right" ? undefined : 4, left: f.titleAlign === "right" ? 4 : undefined, fontSize: fs * 0.85, fontStyle: "italic" }}>{f.copyLabel}</span>}
    </div>
  );

  let header: ReactNode;
  if (banner) {
    header = (
      <div style={{ background: accent, color: "#fff", padding: "10px 12px", display: "flex", gap: 12, alignItems: "center" }} data-pdf-break>
        {logo && <div style={{ background: "#fff", padding: 3 }}>{logo}</div>}
        <div style={{ flex: 1, minWidth: 0 }}>{companyLines}</div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: fs * 1.6, fontWeight: 700, letterSpacing: 1 }}>{title}</div>
          {f.copyLabel && <div style={{ fontSize: fs * 0.85, opacity: 0.85 }}>{f.copyLabel}</div>}
        </div>
      </div>
    );
  } else {
    const centered = f.headerLayout === "centered";
    header = (
      <div data-pdf-break>
        {titleRow}
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexDirection: f.headerLayout === "logo-right" ? "row-reverse" : "row", justifyContent: centered ? "center" : "space-between", textAlign: centered ? "center" : f.headerLayout === "logo-right" ? "left" : "left", padding: "6px 6px", borderBottom: f.partyBoxed ? border : `2px solid ${accent}` }}>
          {logo}
          <div style={{ flex: centered ? undefined : 1, minWidth: 0 }}>{companyLines}</div>
        </div>
      </div>
    );
  }

  const metaRows: [string, ReactNode][] = [
    [bill.type === "purchase" || bill.type === "purchase-return" ? "Bill No." : "Invoice No.", <b key="n">{bill.number}</b>],
    ["Date", formatDate(bill.date)],
    ...(f.showDueDate && bill.dueDate && bill.dueDate !== bill.date ? [["Due Date", formatDate(bill.dueDate)] as [string, ReactNode]] : []),
    ...(bill.supplierInvoiceNo ? [["Supplier Inv. No.", bill.supplierInvoiceNo] as [string, ReactNode]] : []),
    ...(bill.referenceNo ? [["Reference", bill.referenceNo] as [string, ReactNode]] : []),
    ...(f.showPlaceOfSupply && bill.placeOfSupply ? [["Place of Supply", bill.placeOfSupply] as [string, ReactNode]] : []),
    ...customHeader.filter((c) => bill.extra[c.key] !== undefined && bill.extra[c.key] !== "").map((c) => [c.label, String(bill.extra[c.key])] as [string, ReactNode]),
  ];
  const shipTo = f.showShipTo && bill.shippingAddress && bill.shippingAddress !== bill.billingAddress;

  // Sales documents: Bill Details | Transport Details, then Receiver | Consignee (same fields on both sides).
  const isReturnDoc = bill.type === "sales-return";
  const extraHeader = customHeader.filter((c) => bill.extra[c.key] !== undefined && bill.extra[c.key] !== "");
  const transportKeys = ["vehicleNo", "transport", "transporter", "transportMode"];
  const billRows: [string, ReactNode][] = [
    ["Reverse Charge", bill.reverseCharge ? "Yes" : "No"],
    [isReturnDoc ? "Credit Note No." : "Invoice Number", <b key="n">{bill.number}</b>],
    [isReturnDoc ? "Credit Note Date" : "Invoice Date", formatDate(bill.date)],
    ["State", general.state],
    ["State Code", stateCode(general.state)],
    ...(f.showDueDate && bill.dueDate && bill.dueDate !== bill.date ? [["Due Date", formatDate(bill.dueDate)] as [string, ReactNode]] : []),
    ...(bill.referenceNo ? [["Reference", bill.referenceNo] as [string, ReactNode]] : []),
    ...extraHeader.filter((c) => !transportKeys.includes(c.key)).map((c) => [c.label, String(bill.extra[c.key])] as [string, ReactNode]),
  ];
  const transportRows: [string, ReactNode][] = [
    ["LR Number", bill.lrNo ?? ""],
    ["LR Date", bill.lrDate ? formatDate(bill.lrDate) : ""],
    ["Place of Supply", bill.placeOfSupply],
    ...extraHeader.filter((c) => transportKeys.includes(c.key)).map((c) => [c.label, String(bill.extra[c.key])] as [string, ReactNode]),
  ];
  const receiver = { name: bill.partyName, address: bill.billingAddress, gstin: bill.partyGstin, state: bill.state };
  const consignee = resolveConsignee(bill);
  const partyRows = (pt: { name: string; address: string; gstin: string; state: string }): [string, ReactNode][] => [
    ["Name", <b key="n" style={{ fontSize: fs * 1.05 }}>{pt.name}</b>],
    ["Address", <span key="a" style={{ whiteSpace: "pre-line" }}>{pt.address}</span>],
    ["GSTIN Number", <b key="g">{pt.gstin}</b>],
    ["State", pt.state],
    ["State Code", stateCode(pt.state)],
  ];
  const kv = (rows: [string, ReactNode][], fixedLabel = false) => (
    <table style={{ borderCollapse: "collapse", width: "100%" }}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td style={{ padding: "1px 6px 1px 0", whiteSpace: "nowrap", opacity: 0.8, verticalAlign: "top", width: fixedLabel ? "6.8em" : "7.6em" }}>{k}</td>
            <td style={{ padding: "1px 0", verticalAlign: "top", overflowWrap: "break-word", wordBreak: "normal" }}>: {v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const sectionBox = (last: boolean): CSSProperties => ({ ...box, borderTop: "none", borderRight: f.partyBoxed && !last ? "none" : box.borderRight });

  const colHeads: { key: InvoiceColumn | "item" | string; label: string; right?: boolean }[] = [
    ...(show("sno") ? [{ key: "sno", label: "Sr." }] : []),
    { key: "item", label: "Description of Goods" },
    ...customCols.map((c) => ({ key: `c:${c.key}`, label: c.label })),
    ...(show("hsn") ? [{ key: "hsn", label: "HSN/SAC" }] : []),
    ...(show("qty") ? [{ key: "qty", label: "Qty", right: true }] : []),
    ...(show("unit") ? [{ key: "unit", label: "Unit" }] : []),
    ...(show("rate") ? [{ key: "rate", label: "Rate", right: true }] : []),
    ...(show("discount") ? [{ key: "discount", label: "Disc.", right: true }] : []),
    ...(show("taxable") ? [{ key: "taxable", label: "Taxable", right: true }] : []),
    ...(show("gstRate") ? [{ key: "gstRate", label: "GST %", right: true }] : []),
    ...(show("gstAmount") ? [{ key: "gstAmount", label: "GST Amt", right: true }] : []),
    ...(show("amount") ? [{ key: "amount", label: "Amount", right: true }] : []),
  ];
  const fillers = Math.max(0, f.minRows - lines.length);

  const totals: [string, number, boolean?][] = [
    ["Taxable Amount", bill.totals.taxable],
    ...(interState ? [["IGST", bill.totals.igst] as [string, number]] : [["CGST", bill.totals.cgst] as [string, number], ["SGST", bill.totals.sgst] as [string, number]]),
    ...(bill.totals.additionalCharges ? [[bill.chargesLabel || "Other Charges", bill.totals.additionalCharges] as [string, number]] : []),
    ...(bill.totals.roundOff ? [["Round Off", bill.totals.roundOff] as [string, number]] : []),
  ];
  const watermark = bill.status === "Draft" && f.showDraftWatermark ? "DRAFT" : bill.status === "Cancelled" ? "CANCELLED" : "";

  return (
    <div
      className="invoice-doc"
      style={{
        position: "relative", width: mode === "print" ? "100%" : contentWidth, margin: "0 auto", background: "#fff", color: f.textColor,
        ...(f.fillPage ? { minHeight: pageHeight, display: "flex", flexDirection: "column" } : {}),
        fontFamily: INVOICE_FONTS[f.font]?.css, fontSize: fs, lineHeight: 1.35, boxSizing: "border-box",
        border: mode === "screen" && f.pageBorder ? `1.5px solid ${f.borderColor}` : undefined, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact",
      }}
    >
      {watermark && (
        <div aria-hidden style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", zIndex: 0 }}>
          <span style={{ transform: "rotate(-28deg)", fontSize: fs * 7, fontWeight: 700, color: "rgba(200,0,0,0.12)", letterSpacing: 8 }}>{watermark}</span>
        </div>
      )}
      <div style={{ position: "relative", zIndex: 1, ...(f.fillPage ? { flex: "1 0 auto", display: "flex", flexDirection: "column" } : {}) }}>
        {header}

        {outward ? (
          <>
            {/* Bill Details | Transport Details */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: f.partyBoxed ? 0 : 12, borderBottom: f.partyBoxed ? undefined : `1px solid ${f.borderColor}` }} data-pdf-break data-testid="invoice-bill-transport">
              <div style={sectionBox(false)}>
                <div style={caption}>Bill Details</div>
                {kv(billRows)}
              </div>
              <div style={{ ...sectionBox(true), display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start", justifyContent: "flex-end" }}>
                <div style={{ flex: "1 1 14em", minWidth: 0 }}>
                  <div style={caption}>Transport Details</div>
                  {kv(transportRows)}
                </div>
                {headerQr && qr}
              </div>
            </div>
            {/* Details of Receiver | Details of Consignee */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: f.partyBoxed ? 0 : 12, borderBottom: f.partyBoxed ? undefined : `1px solid ${f.borderColor}` }} data-pdf-break data-testid="invoice-parties">
              <div style={sectionBox(false)} data-testid="invoice-receiver">
                <div style={caption}>Details of Receiver (Billed To)</div>
                {kv(partyRows(receiver), true)}
              </div>
              <div style={sectionBox(true)} data-testid="invoice-consignee">
                <div style={caption}>Details of Consignee</div>
                {kv(partyRows(consignee), true)}
              </div>
            </div>
          </>
        ) : (
        <div style={{ display: "grid", gridTemplateColumns: `${shipTo ? "1fr 1fr 1fr" : "1.3fr 1fr"}${headerQr ? " auto" : ""}`, borderBottom: f.partyBoxed ? undefined : `1px solid ${f.borderColor}` }} data-pdf-break>
          <div style={{ ...box, borderTop: "none", borderRight: f.partyBoxed ? "none" : undefined }}>
            <div style={caption}>{meta.partyRole === "Debtor" ? "Bill To" : "Supplier"}</div>
            <div style={{ fontWeight: 700, fontSize: fs * 1.1 }}>{bill.partyName}</div>
            {bill.billingAddress && <div style={{ whiteSpace: "pre-line" }}>{bill.billingAddress}</div>}
            {[bill.state, bill.pin].filter(Boolean).length > 0 && <div>{[bill.state, bill.pin].filter(Boolean).join(" – ")}</div>}
            {f.showPartyPhone && bill.partyPhone && <div>Ph: {bill.partyPhone}</div>}
            {f.showPartyGstin && bill.partyGstin && <div style={{ fontWeight: 700 }}>GSTIN: {bill.partyGstin}</div>}
          </div>
          {shipTo && (
            <div style={{ ...box, borderTop: "none", borderRight: f.partyBoxed ? "none" : undefined }}>
              <div style={caption}>Ship To</div>
              <div style={{ whiteSpace: "pre-line" }}>{bill.shippingAddress}</div>
            </div>
          )}
          <div style={{ ...box, borderTop: "none", borderRight: headerQr && f.partyBoxed ? "none" : undefined }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <tbody>
                {metaRows.map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ padding: "1px 6px 1px 0", whiteSpace: "nowrap", opacity: 0.8 }}>{k}</td>
                    <td style={{ padding: "1px 0" }}>: {v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {headerQr && <div style={{ ...box, borderTop: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>{qr}</div>}
        </div>
        )}

        {/* Items */}
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: f.partyBoxed ? 0 : 8, ...(f.fillPage ? { flex: "1 0 auto" } : {}) }}>
          <thead>
            <tr data-pdf-break>
              {colHeads.map((c) => <th key={c.key} style={{ ...th, textAlign: c.right ? "right" : "left" }}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const c = calc[i];
              const cell = (k: string): ReactNode => {
                if (k === "sno") return i + 1;
                if (k === "item") return (<><span style={{ fontWeight: 700 }}>{l.itemName}</span>{f.showItemDescription && l.description && <div style={{ fontSize: fs * 0.88, opacity: 0.8 }}>{l.description}</div>}</>);
                if (k.startsWith("c:")) { const v = l[k.slice(2)]; return Array.isArray(v) ? v.join(", ") : String(v ?? ""); }
                if (k === "hsn") return l.hsn;
                if (k === "qty") return formatNumber(Number(l.qty), Number.isInteger(Number(l.qty)) ? 0 : 2);
                if (k === "unit") return l.unit;
                if (k === "rate") return formatNumber(Number(l.rate), 2);
                if (k === "discount") return c.discountAmt ? formatNumber(c.discountAmt, 2) : "";
                if (k === "taxable") return formatNumber(c.taxable, 2);
                if (k === "gstRate") return `${l.gstRate}%`;
                if (k === "gstAmount") return formatNumber(c.tax, 2);
                if (k === "amount") return formatNumber(c.total, 2);
                return "";
              };
              return (
                <tr key={l.id} data-pdf-break>
                  {colHeads.map((h) => <td key={h.key} style={{ ...td(i), ...(h.right ? num : {}) }}>{cell(h.key)}</td>)}
                </tr>
              );
            })}
            {Array.from({ length: fillers }).map((_, i) => (
              <tr key={`f${i}`} data-pdf-break>
                {colHeads.map((h) => <td key={h.key} style={{ ...td(lines.length + i), height: fs * 1.6 }}>&nbsp;</td>)}
              </tr>
            ))}
            {f.fillPage && (
              <tr style={{ height: "100%" }} data-testid="invoice-fill">
                {colHeads.map((h) => <td key={h.key} style={{ ...td(0), background: undefined, padding: 0 }} />)}
              </tr>
            )}
            <tr data-pdf-break>
              {colHeads.map((h, i) => {
                const v = h.key === "qty" ? formatNumber(qtySum, Number.isInteger(qtySum) ? 0 : 2) : h.key === "taxable" ? formatNumber(sum.taxable, 2) : h.key === "gstAmount" ? formatNumber(sum.tax, 2) : h.key === "amount" ? formatNumber(sum.total, 2) : h.key === "discount" && sum.disc ? formatNumber(sum.disc, 2) : i === 0 ? "Total" : "";
                return <td key={h.key} style={{ ...td(0), background: f.tableHeaderBg, color: f.tableHeaderText, fontWeight: 700, borderTop: border, borderBottom: border, whiteSpace: "nowrap", overflowWrap: "normal", ...(h.right ? num : {}) }}>{v}</td>;
              })}
            </tr>
          </tbody>
        </table>

        {/* Words, tax summary, bank, terms | totals */}
        <div style={{ display: f.totalsAlign === "full" ? "block" : "grid", gridTemplateColumns: "1fr 17.5em", borderLeft: f.partyBoxed ? border : undefined, borderRight: f.partyBoxed ? border : undefined, borderBottom: f.partyBoxed ? border : undefined }} data-pdf-break>
          <div style={{ padding: "5px 7px", borderRight: f.partyBoxed && f.totalsAlign !== "full" ? border : undefined }}>
            {f.showAmountInWords && (
              <div style={{ marginBottom: 5 }}>
                <div style={caption}>Amount in words</div>
                <div style={{ fontWeight: 700 }}>{amountInWords(bill.totals.grandTotal)}</div>
              </div>
            )}
            {f.showTaxSummary && taxSummary.length > 0 && (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: fs * 0.88, marginBottom: 5 }}>
                <thead>
                  <tr>
                    {["HSN/SAC", "Taxable", ...(interState ? ["IGST"] : ["CGST", "SGST"]), "Total Tax"].map((h, i) => <th key={h} style={{ ...th, border, padding: "2px 4px", textAlign: i ? "right" : "left" }}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {taxSummary.map((r) => (
                    <tr key={`${r.hsn}${r.rate}`}>
                      <td style={{ border, padding: "1px 4px" }}>{r.hsn} @ {r.rate}%</td>
                      <td style={{ border, padding: "1px 4px", ...num }}>{formatNumber(r.taxable, 2)}</td>
                      {interState ? <td style={{ border, padding: "1px 4px", ...num }}>{formatNumber(r.igst, 2)}</td> : (<><td style={{ border, padding: "1px 4px", ...num }}>{formatNumber(r.cgst, 2)}</td><td style={{ border, padding: "1px 4px", ...num }}>{formatNumber(r.sgst, 2)}</td></>)}
                      <td style={{ border, padding: "1px 4px", ...num }}>{formatNumber(r.cgst + r.sgst + r.igst, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {f.showBankDetails && meta.partyRole === "Debtor" && (bank.bankName || bank.accountNo || bank.upiId) && (
              <div style={{ marginBottom: 5 }} data-testid="invoice-bank">
                <div style={caption}>Bank Details</div>
                <table style={{ borderCollapse: "collapse" }}>
                  <tbody>
                    {([
                      ["Bank", bank.bankName],
                      ["A/c Holder", bank.accountHolder],
                      ["A/c No.", bank.accountNo],
                      ["IFSC", bank.ifsc],
                      ["UPI", bank.upiId],
                    ] as [string, string | undefined][]).filter(([, v]) => v && v.trim()).map(([k, v]) => (
                      <tr key={k}><td style={{ padding: "0 8px 0 0", opacity: 0.8, whiteSpace: "nowrap" }}>{k}</td><td style={{ padding: 0, fontWeight: 700 }}>: {v}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {showIrn && bill.einvoice && (
              <div style={{ marginBottom: 5 }} data-testid="invoice-irn">
                <div style={caption}>E-Invoice Details</div>
                <table style={{ borderCollapse: "collapse", width: "100%" }}>
                  <tbody>
                    {([
                      ["IRN", <span key="i" style={{ fontFamily: "monospace", fontSize: fs * 0.9, wordBreak: "break-all" }}>{bill.einvoice.irn}</span>],
                      ["Ack No.", bill.einvoice.ackNo],
                      ["Ack Date", bill.einvoice.ackDate ? formatDate(bill.einvoice.ackDate.slice(0, 10)) + (bill.einvoice.ackDate.length > 10 ? ` ${bill.einvoice.ackDate.slice(11, 16)}` : "") : ""],
                      ["e-Way Bill No.", bill.einvoice.ewayBillNo],
                      ["e-Way Bill Date", bill.einvoice.ewayBillDate ? formatDate(bill.einvoice.ewayBillDate.slice(0, 10)) : ""],
                    ] as [string, ReactNode][]).filter(([, v]) => v).map(([k, v]) => (
                      <tr key={k}><td style={{ padding: "0 8px 0 0", opacity: 0.8, whiteSpace: "nowrap", verticalAlign: "top" }}>{k}</td><td style={{ padding: 0, fontWeight: 700 }}>: {v}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {f.showNotes && bill.notes && (
              <div style={{ marginBottom: 5 }}>
                <div style={caption}>Remarks</div>
                <div style={{ whiteSpace: "pre-line" }}>{bill.notes}</div>
              </div>
            )}
            {f.showTerms && notesTerms.terms.trim() && (
              <div data-testid="invoice-terms">
                <div style={caption}>Terms &amp; Conditions</div>
                <div style={{ whiteSpace: "pre-line", fontSize: fs * 0.88 }}>{notesTerms.terms}</div>
              </div>
            )}
          </div>
          <div style={{ padding: "5px 7px", borderTop: f.totalsAlign === "full" ? `1px solid ${f.borderColor}` : undefined, maxWidth: f.totalsAlign === "full" ? undefined : "none" }}>
            {totals.map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{k}</span><span style={num}>{formatNumber(v, 2)}</span></div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 3, padding: "3px 5px", background: accent, color: "#fff", fontWeight: 700, fontSize: fs * 1.15, whiteSpace: "nowrap" }}>
              <span>Grand Total</span><span style={num}>{general.currency === "INR" ? "₹ " : ""}{formatNumber(bill.totals.grandTotal, 2)}</span>
            </div>
            {f.showPaidBalance && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 3 }}><span>{meta.partyRole === "Debtor" ? "Received" : "Paid"}</span><span style={num}>{formatNumber(paid, 2)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>Balance Due</span><span style={num}>{formatNumber(balance, 2)}</span></div>
              </>
            )}
            {f.qrPosition === "totals" && qr && <div style={{ marginTop: 6, display: "flex", justifyContent: "center" }}>{qr}</div>}
          </div>
        </div>

        {/* Signatures */}
        {(f.showSignature || f.showReceiverSignature) && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, padding: "8px 7px 4px", borderLeft: f.partyBoxed ? border : undefined, borderRight: f.partyBoxed ? border : undefined, borderBottom: f.partyBoxed ? border : undefined }} data-pdf-break>
            <div style={{ minWidth: "11em", textAlign: "center" }}>
              {f.showReceiverSignature && <div style={{ marginTop: fs * 3.2, borderTop: `1px solid ${f.borderColor}`, paddingTop: 2 }}>Receiver&apos;s Signature</div>}
            </div>
            {f.showSignature && (
              <div style={{ minWidth: "13em", textAlign: "center" }}>
                <div style={{ fontWeight: 700 }}>For {general.companyName || "Your Company Name"}</div>
                <div style={{ height: fs * 3.2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {f.signatureImage && <img src={f.signatureImage} alt="" style={{ maxHeight: fs * 3, maxWidth: "12em", objectFit: "contain" }} />}
                </div>
                <div style={{ borderTop: `1px solid ${f.borderColor}`, paddingTop: 2 }}>{f.signatureLabel}</div>
              </div>
            )}
          </div>
        )}
        {f.footerText && <div style={{ textAlign: f.footerAlign, fontSize: fs * 0.82, opacity: 0.75, marginTop: 5 }} data-pdf-break>{f.footerText}</div>}
      </div>
    </div>
  );
}

/** Collects everything an invoice needs from the stores. */
export function useInvoiceProps(bill: Bill | null, formatOverride?: InvoiceFormat): Omit<InvoiceDocumentProps, "bill" | "mode"> & { ready: boolean } {
  const general = useSettingsStore((s) => s.general);
  const billSettings = useSettingsStore((s) => s.bill);
  const saved = useSettingsStore((s) => s.invoice);
  const config = useFieldStore((s) => s.config);
  const banks = useAccountStore((s) => s.banks);
  const qrBase = useSettingsStore((s) => s.einvoice?.qrBaseUrl ?? "");
  const books = useBooks();
  const meta = bill ? BILL_TYPES[bill.type] : BILL_TYPES.sales;
  const format = formatOverride ?? saved;
  const customCols = format.showCustomColumns ? visibleFields(config[meta.itemsModule]).filter((c) => !c.system) : [];
  const customHeader = visibleFields(config[meta.headerModule]).filter((c) => !c.system);
  const doc = bill ? books.outstanding.docs.get(bill.id) : undefined;
  return {
    ready: Boolean(bill),
    format,
    general,
    bank: invoiceBank(billSettings, banks),
    notesTerms: { terms: billSettings.terms },
    priceIncludesTax: billSettings.priceIncludesTax,
    settled: doc ? doc.settled : undefined,
    customCols,
    customHeader,
    qrBase,
  };
}

/** Backwards-compatible wrapper: renders a bill with the active invoice format. */
export function InvoicePrint({ bill }: { bill: Bill }) {
  const props = useInvoiceProps(bill);
  return <InvoiceDocument bill={bill} {...props} />;
}

/** Off-screen copies used by Print and Download PDF – the same component as the preview. */
type InvoiceOverrides = Partial<Pick<InvoiceDocumentProps, "bank" | "notesTerms" | "settled">>;

export function InvoiceOutput({ bill, format, pdfRef, overrides }: { bill: Bill; format?: InvoiceFormat; pdfRef: React.RefObject<HTMLDivElement | null>; overrides?: InvoiceOverrides }) {
  const props = { ...useInvoiceProps(bill, format), ...overrides };
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="print-portal"><InvoiceDocument bill={bill} {...props} mode="print" /></div>
      <div aria-hidden style={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }}>
        <div ref={pdfRef}><InvoiceDocument bill={bill} {...props} mode="pdf" /></div>
      </div>
    </>,
    document.body,
  );
}

/** Print / PDF buttons for any bill, using the active (or given) format. */
export function useInvoiceActions(bill: Bill | null, format?: InvoiceFormat, overrides?: InvoiceOverrides) {
  const saved = useSettingsStore((s) => s.invoice);
  const toast = useToast();
  const pdfRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const f = format ?? saved;
  const fileName = bill ? `${bill.number.replace(/[^\w-]+/g, "_")}_${bill.partyName.replace(/[^\w]+/g, "_").slice(0, 40)}.pdf` : "invoice.pdf";
  const print = () => printInvoice(f);
  const pdf = async () => {
    if (!pdfRef.current) return;
    setBusy(true);
    try {
      await downloadInvoicePdf(pdfRef.current, f, fileName);
      toast.success("PDF downloaded", fileName);
    } catch (e) {
      toast.error("Could not create the PDF", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const output = bill ? <InvoiceOutput bill={bill} format={format} pdfRef={pdfRef} overrides={overrides} /> : null;
  return { print, pdf, busy, output };
}

/** Print preview dialog with Print and Download PDF – both use the invoice format designed in Settings. */
export function InvoicePreviewModal({ bill, open, onClose }: { bill: Bill | null; open: boolean; onClose: () => void }) {
  const props = useInvoiceProps(bill);
  const { print, pdf, busy, output } = useInvoiceActions(bill);
  return (
    <CustomModal
      open={open && Boolean(bill)}
      onClose={onClose}
      size="2xl"
      title={`Print Preview${bill ? ` – ${bill.number}` : ""}`}
      description={bill ? `${bill.partyName} · Format: ${props.format.name} (${props.format.paperSize} ${props.format.orientation})` : undefined}
      bodyClassName="bg-[#8a96a8] p-3 sm:p-6 dark:bg-[#0c1018]"
      footer={
        <>
          <Link href="/settings/invoice" className="mr-auto"><Button variant="ghost"><Palette /> Customise format…</Button></Link>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button variant="secondary" onClick={pdf} loading={busy}><Download /> Download PDF</Button>
          <Button onClick={print}><Printer /> Print</Button>
        </>
      }
    >
      {bill && (
        <div className="mx-auto w-fit bg-white shadow-pop" style={{ padding: `${props.format.marginMm}mm` }}>
          <InvoiceDocument bill={bill} {...props} />
        </div>
      )}
      {open && output}
    </CustomModal>
  );
}
