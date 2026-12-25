import type { DynamicRecord } from "./fields";

export type BillType = "sales" | "purchase" | "sales-return" | "purchase-return";
export type BillStatus = "Draft" | "Unpaid" | "Partial" | "Paid" | "Cancelled";

export interface BillLine extends DynamicRecord {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  description: string;
  hsn: string;
  qty: number;
  unit: string;
  rate: number;
  discountPct: number;
  discountAmt: number;
  gstRate: number;
}

export interface LineCalc {
  gross: number;
  discountAmt: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
  total: number;
}

export interface Payment {
  id: string;
  mode: string;
  /** Cash/bank account that received or paid the money. Falls back to the mode's default account. */
  accountId?: string;
  date: string;
  amount: number;
  reference: string;
  notes: string;
}

export interface BillTotals {
  subtotal: number;
  discount: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  additionalCharges: number;
  roundOff: number;
  grandTotal: number;
  paid: number;
  balance: number;
}

/** Header values that map to typed Bill properties. Everything else lives in `extra`. */
export interface BillHeader {
  number: string;
  date: string;
  dueDate: string;
  partyId: string;
  partyName: string;
  partyGstin: string;
  partyPhone: string;
  billingAddress: string;
  shippingAddress: string;
  state: string;
  pin: string;
  placeOfSupply: string;
  supplierInvoiceNo: string;
  referenceNo: string;
}

export interface BillConsignee {
  name: string;
  address: string;
  gstin: string;
  state: string;
}

export interface EInvoiceInfo {
  irn: string;
  ackNo: string;
  /** ISO date-time or date of acknowledgement. */
  ackDate: string;
  ewayBillNo?: string;
  ewayBillDate?: string;
  /** Signed QR string returned by the IRP; when present the printed QR carries it instead of the copy link. */
  signedQr?: string;
  status?: "Pending" | "Generated" | "Cancelled";
}

export interface Bill extends BillHeader {
  id: string;
  type: BillType;
  extra: DynamicRecord;
  lines: BillLine[];
  additionalCharges: number;
  chargesLabel: string;
  notes: string;
  /** Payments made/received together with the bill (e.g. cash sales). Later settlements are Receipt/Payment vouchers. */
  payments: Payment[];
  /** Returns only: the original invoice this credit/debit note is adjusted against. */
  againstBillId?: string;
  /** Tax payable on reverse charge basis (printed in Bill Details). */
  reverseCharge?: boolean;
  /** Transport details: lorry receipt number and date. */
  lrNo?: string;
  lrDate?: string;
  /**
   * Consignee (ship-to party). `consigneeSame` (default) prints the billed party as consignee; otherwise
   * `consignee` holds details typed on this bill only – never added to the party master.
   */
  consigneeSame?: boolean;
  consignee?: BillConsignee;
  /** E-invoice (IRN) and e-Way Bill details – filled by the BillBook e-Invoice service or typed in. */
  einvoice?: EInvoiceInfo;
  /** Stored at save time for display; outstanding & status shown in the UI are always derived from the books. */
  totals: BillTotals;
  status: BillStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BillTypeMeta {
  type: BillType;
  label: string;
  plural: string;
  short: string;
  partyLabel: string;
  /** Which party types may be selected. */
  partyRole: "Debtor" | "Creditor";
  /** Price fetched from the Item Master. */
  priceField: "salesPrice" | "purchasePrice";
  headerModule: "salesBill" | "purchaseBill";
  itemsModule: "salesItems" | "purchaseItems";
  /** +1 adds stock, -1 removes stock. */
  stockEffect: 1 | -1;
  /** Outstanding direction. */
  direction: "receivable" | "payable";
}
