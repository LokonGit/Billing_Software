import type { BillType } from "./bills";

export type ThemeMode = "light" | "dark" | "system";
export type PrimaryColor = "navy" | "indigo" | "blue" | "emerald" | "violet" | "rose" | "amber" | "slate";
export type TableDensity = "compact" | "comfortable" | "spacious";
export type RoundOffMode = "nearest" | "up" | "down" | "none";

export interface GeneralSettings {
  companyName: string;
  logo: string;
  address: string;
  city: string;
  state: string;
  pin: string;
  phone: string;
  email: string;
  website: string;
  gstin: string;
  currency: string;
  dateFormat: string;
  financialYearStart: "April" | "January";
}

export interface AppearanceSettings {
  primaryColor: PrimaryColor;
  density: TableDensity;
  stickyHeader: boolean;
  navStyle: "icons-labels" | "labels" | "icons";
  compactHeader: boolean;
  /** @deprecated The sidebar was replaced by the menu bar. */
  sidebarCollapsed?: boolean;
  /** Hide the toolbar row under the menu bar. */
  hideToolbar?: boolean;
}

export interface BillSettings {
  prefixes: Record<BillType, string>;
  padding: number;
  includeFinancialYear: boolean;
  defaultDueDays: number;
  defaultPaymentTerms: string;
  priceIncludesTax: boolean;
  roundOff: RoundOffMode;
  defaultNotes: string;
  terms: string;
  /** Bank details printed on invoices (see the Invoice Designer). */
  bankName: string;
  accountNo: string;
  ifsc: string;
  /** Account holder name printed with the bank details (optional). */
  accountHolder?: string;
  /** UPI ID printed with the bank details (optional). */
  upiId?: string;
}

/** E-invoicing (IRN) – generation will be provided through the BillBook e-Invoice service. */
export interface EInvoiceSettings {
  enabled: boolean;
  environment: "sandbox" | "production";
  /** Generate the IRN automatically when a sales bill is saved (once the service is connected). */
  autoGenerate: boolean;
  /** Address the QR code links to (where this app is hosted), e.g. https://billbook.yourcompany.in. Blank = this browser's address. */
  qrBaseUrl: string;
}

export interface TaxSettings {
  gstEnabled: boolean;
  defaultTaxType: "Exclusive" | "Inclusive";
  defaultGstRate: number;
  compositionScheme: boolean;
  hsnMandatory: boolean;
  hsnDigits: 4 | 6 | 8;
}

export type Role = "Admin" | "Manager" | "Accountant" | "Staff";
export type PermissionAction = "view" | "create" | "edit" | "delete" | "export";
export type PermissionMatrix = Record<Role, Record<string, PermissionAction[]>>;

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Invited" | "Disabled";
  lastLogin: string;
  /** Sign-in password (prototype only – kept in the browser until a backend exists). */
  password?: string;
}

/* ───────────────────────── Invoice / bill print format ───────────────────────── */

export type InvoiceFont = "verdana" | "arial" | "georgia" | "times" | "courier" | "trebuchet";
export type InvoiceAlign = "left" | "center" | "right";
export type InvoiceHeaderLayout = "logo-left" | "logo-right" | "centered" | "banner";
export type InvoiceTableStyle = "grid" | "lines" | "striped" | "minimal";
export type InvoiceColumn = "sno" | "hsn" | "qty" | "unit" | "rate" | "discount" | "taxable" | "gstRate" | "gstAmount" | "amount";

/** Everything that controls how a bill is laid out on paper and in the downloaded PDF. */
export interface InvoiceFormat {
  /** Ready-made template this format was started from ("custom" once saved under a name). */
  templateId: string;
  name: string;
  /* Page */
  paperSize: "A4" | "A5" | "Letter";
  orientation: "portrait" | "landscape";
  marginMm: number;
  pageBorder: boolean;
  /** Stretch the items table so the bill always fills the whole page (like pre-printed stationery). */
  fillPage: boolean;
  /* E-invoice & QR code */
  /** IRN, Ack No., Ack Date and e-Way Bill block (printed when the bill has an IRN). */
  showEInvoice: boolean;
  /** QR code that opens the e-invoice copy when scanned. */
  showQrCode: boolean;
  qrPosition: "header" | "totals";
  /** QR side in px (96 px = 1 inch). */
  qrSize: number;
  qrCaption: string;
  /* Typography */
  font: InvoiceFont;
  fontSize: number;
  /* Colours */
  accentColor: string;
  textColor: string;
  tableHeaderBg: string;
  tableHeaderText: string;
  borderColor: string;
  /* Header */
  headerLayout: InvoiceHeaderLayout;
  showLogo: boolean;
  logoSize: number;
  companyNameSize: number;
  tagline: string;
  showAddress: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showWebsite: boolean;
  showGstin: boolean;
  titleAlign: InvoiceAlign;
  titles: Record<BillType, string>;
  copyLabel: string;
  /* Party & bill details */
  partyBoxed: boolean;
  showShipTo: boolean;
  showPlaceOfSupply: boolean;
  showDueDate: boolean;
  showPartyGstin: boolean;
  showPartyPhone: boolean;
  /* Items table */
  tableStyle: InvoiceTableStyle;
  columns: Record<InvoiceColumn, boolean>;
  showItemDescription: boolean;
  showCustomColumns: boolean;
  minRows: number;
  /* Totals */
  totalsAlign: "right" | "full";
  showTaxSummary: boolean;
  showAmountInWords: boolean;
  showPaidBalance: boolean;
  /* Footer */
  showBankDetails: boolean;
  showNotes: boolean;
  showTerms: boolean;
  showSignature: boolean;
  signatureLabel: string;
  signatureImage: string;
  showReceiverSignature: boolean;
  footerText: string;
  footerAlign: InvoiceAlign;
  showDraftWatermark: boolean;
}
