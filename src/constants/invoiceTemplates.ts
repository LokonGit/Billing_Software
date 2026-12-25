import type { InvoiceColumn, InvoiceFont, InvoiceFormat } from "@/types";

export const INVOICE_FONTS: Record<InvoiceFont, { label: string; css: string }> = {
  verdana: { label: "Verdana", css: 'Verdana, "DejaVu Sans", Geneva, sans-serif' },
  arial: { label: "Arial / Helvetica", css: 'Arial, "Liberation Sans", Helvetica, sans-serif' },
  trebuchet: { label: "Trebuchet", css: '"Trebuchet MS", "DejaVu Sans", sans-serif' },
  georgia: { label: "Georgia (serif)", css: 'Georgia, "DejaVu Serif", serif' },
  times: { label: "Times New Roman", css: '"Times New Roman", "Liberation Serif", Times, serif' },
  courier: { label: "Courier (mono)", css: '"Courier New", "Liberation Mono", Courier, monospace' },
};

export const INVOICE_COLUMNS: { key: InvoiceColumn; label: string }[] = [
  { key: "sno", label: "Sr. No." },
  { key: "hsn", label: "HSN/SAC" },
  { key: "qty", label: "Quantity" },
  { key: "unit", label: "Unit" },
  { key: "rate", label: "Rate" },
  { key: "discount", label: "Discount" },
  { key: "taxable", label: "Taxable value" },
  { key: "gstRate", label: "GST %" },
  { key: "gstAmount", label: "GST amount" },
  { key: "amount", label: "Amount" },
];

const ALL_COLUMNS: Record<InvoiceColumn, boolean> = {
  sno: true, hsn: true, qty: true, unit: true, rate: true, discount: true, taxable: true, gstRate: true, gstAmount: true, amount: true,
};

/** The GST tax-invoice layout every fresh installation starts with. */
export const DEFAULT_INVOICE_FORMAT: InvoiceFormat = {
  templateId: "gst-boxed",
  name: "GST Boxed",
  paperSize: "A4",
  orientation: "portrait",
  marginMm: 10,
  pageBorder: true,
  fillPage: true,
  showEInvoice: true,
  showQrCode: true,
  qrPosition: "header",
  qrSize: 96,
  qrCaption: "Scan to view e-Invoice",
  font: "verdana",
  fontSize: 9,
  accentColor: "#000080",
  textColor: "#111111",
  tableHeaderBg: "#e8eef8",
  tableHeaderText: "#000080",
  borderColor: "#555555",
  headerLayout: "centered",
  showLogo: true,
  logoSize: 56,
  companyNameSize: 18,
  tagline: "",
  showAddress: true,
  showPhone: true,
  showEmail: true,
  showWebsite: false,
  showGstin: true,
  titleAlign: "center",
  titles: { sales: "TAX INVOICE", purchase: "PURCHASE BILL", "sales-return": "CREDIT NOTE", "purchase-return": "DEBIT NOTE" },
  copyLabel: "Original for Recipient",
  partyBoxed: true,
  showShipTo: true,
  showPlaceOfSupply: true,
  showDueDate: true,
  showPartyGstin: true,
  showPartyPhone: true,
  tableStyle: "grid",
  columns: ALL_COLUMNS,
  showItemDescription: true,
  showCustomColumns: true,
  minRows: 8,
  totalsAlign: "right",
  showTaxSummary: true,
  showAmountInWords: true,
  showPaidBalance: true,
  showBankDetails: true,
  showNotes: true,
  showTerms: true,
  showSignature: true,
  signatureLabel: "Authorised Signatory",
  signatureImage: "",
  showReceiverSignature: true,
  footerText: "This is a computer generated invoice.",
  footerAlign: "center",
  showDraftWatermark: true,
};

export interface InvoiceTemplate {
  id: string;
  name: string;
  description: string;
  format: InvoiceFormat;
}

const t = (id: string, name: string, description: string, patch: Partial<InvoiceFormat>): InvoiceTemplate => ({
  id, name, description, format: { ...DEFAULT_INVOICE_FORMAT, ...patch, templateId: id, name },
});

/** Ready-made layouts. Choosing one replaces the whole format; every option can then be adjusted. */
export const INVOICE_TEMPLATES: InvoiceTemplate[] = [
  t("gst-boxed", "GST Boxed", "Fully bordered tax invoice with HSN-wise tax summary and both signatures.", {}),
  t("classic", "Classic", "Logo on the left, ruled lines, plain black text.", {
    pageBorder: false, font: "arial", fontSize: 9.5, accentColor: "#111111", tableHeaderBg: "#ffffff", tableHeaderText: "#111111", borderColor: "#333333",
    headerLayout: "logo-left", titleAlign: "right", partyBoxed: false, tableStyle: "lines", minRows: 0, showTaxSummary: false, showReceiverSignature: false,
  }),
  t("modern", "Modern Banner", "Coloured banner header, striped rows and a highlighted total.", {
    pageBorder: false, font: "trebuchet", fontSize: 9.5, accentColor: "#1e488c", tableHeaderBg: "#1e488c", tableHeaderText: "#ffffff", borderColor: "#c8d2e0",
    headerLayout: "banner", titleAlign: "right", partyBoxed: false, tableStyle: "striped", minRows: 0, showTaxSummary: false, showReceiverSignature: false,
    columns: { ...ALL_COLUMNS, gstAmount: false },
  }),
  t("desk", "Desk Blue", "Navy and cream, matching the BillBook screens.", {
    font: "verdana", fontSize: 9, accentColor: "#000080", tableHeaderBg: "#fff8dc", tableHeaderText: "#000080", borderColor: "#7f9db9",
    headerLayout: "logo-left", titleAlign: "center", partyBoxed: true, tableStyle: "grid", minRows: 6, showTaxSummary: true,
  }),
  t("compact", "Compact (A5)", "Small A5 page for counter sales – fewer columns, small type.", {
    paperSize: "A5", marginMm: 6, pageBorder: false, font: "arial", fontSize: 8, logoSize: 36, companyNameSize: 14, accentColor: "#111111", tableHeaderBg: "#eeeeee",
    tableHeaderText: "#111111", borderColor: "#888888", headerLayout: "centered", tableStyle: "lines", minRows: 0, showTaxSummary: false, showShipTo: false,
    columns: { ...ALL_COLUMNS, hsn: false, unit: false, discount: false, taxable: false, gstAmount: false }, showItemDescription: false, showReceiverSignature: false, showBankDetails: false,
  }),
  t("minimal", "Minimal Serif", "Clean layout without boxes, serif type, generous spacing.", {
    pageBorder: false, font: "georgia", fontSize: 10, accentColor: "#333333", tableHeaderBg: "#ffffff", tableHeaderText: "#555555", borderColor: "#dddddd",
    headerLayout: "logo-right", titleAlign: "left", partyBoxed: false, tableStyle: "minimal", minRows: 0, showTaxSummary: false, showReceiverSignature: false, footerAlign: "left",
  }),
];

/** Fills in options added in later versions so older saved formats keep working. */
export function normalizeInvoiceFormat(f: Partial<InvoiceFormat> | undefined): InvoiceFormat {
  const base = { ...DEFAULT_INVOICE_FORMAT, ...(f ?? {}) };
  return { ...base, titles: { ...DEFAULT_INVOICE_FORMAT.titles, ...(f?.titles ?? {}) }, columns: { ...ALL_COLUMNS, ...(f?.columns ?? {}) } };
}
