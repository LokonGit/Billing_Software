import type { Bill, BillLine, BillStatus, BillTotals, LineCalc, Payment, RoundOffMode } from "@/types";
import { round2 } from "@/utils/format";

export interface CalcOptions {
  interState: boolean;
  priceIncludesTax: boolean;
  roundOff: RoundOffMode;
}

/** Calculates a single invoice line. Pure – used by the editor, reports and tests. */
export function calcLine(line: Pick<BillLine, "qty" | "rate" | "discountAmt" | "gstRate">, opts: Pick<CalcOptions, "interState" | "priceIncludesTax">): LineCalc {
  const qty = Number(line.qty) || 0;
  const rate = Number(line.rate) || 0;
  const gross = round2(qty * rate);
  const discountAmt = Math.min(round2(Number(line.discountAmt) || 0), gross);
  const net = gross - discountAmt;
  const gstRate = Number(line.gstRate) || 0;
  const taxable = round2(opts.priceIncludesTax ? net / (1 + gstRate / 100) : net);
  const tax = round2((taxable * gstRate) / 100);
  const igst = opts.interState ? tax : 0;
  const cgst = opts.interState ? 0 : round2(tax / 2);
  const sgst = opts.interState ? 0 : round2(tax - cgst);
  return { gross, discountAmt, taxable, cgst, sgst, igst, tax, total: round2(taxable + tax) };
}

export function applyRoundOff(value: number, mode: RoundOffMode): number {
  switch (mode) {
    case "nearest": return Math.round(value);
    case "up": return Math.ceil(value - 1e-9);
    case "down": return Math.floor(value + 1e-9);
    default: return round2(value);
  }
}

export function calcTotals(lines: BillLine[], additionalCharges: number, payments: Payment[], opts: CalcOptions): BillTotals {
  const acc = { subtotal: 0, discount: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
  for (const line of lines) {
    if (!line.itemName && !line.itemId) continue;
    const c = calcLine(line, opts);
    acc.subtotal += c.gross;
    acc.discount += c.discountAmt;
    acc.taxable += c.taxable;
    acc.cgst += c.cgst;
    acc.sgst += c.sgst;
    acc.igst += c.igst;
  }
  const charges = Number(additionalCharges) || 0;
  const beforeRound = acc.taxable + acc.cgst + acc.sgst + acc.igst + charges;
  const grandTotal = applyRoundOff(beforeRound, opts.roundOff);
  const paid = round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  return {
    subtotal: round2(acc.subtotal),
    discount: round2(acc.discount),
    taxable: round2(acc.taxable),
    cgst: round2(acc.cgst),
    sgst: round2(acc.sgst),
    igst: round2(acc.igst),
    additionalCharges: round2(charges),
    roundOff: round2(grandTotal - beforeRound),
    grandTotal: round2(grandTotal),
    paid,
    balance: round2(grandTotal - paid),
  };
}

/** Keeps discount % and amount consistent when one of the linked fields changes. */
export function applyLineChange(line: BillLine, key: string, value: BillLine[string]): BillLine {
  const next: BillLine = { ...line, [key]: value };
  const gross = (Number(next.qty) || 0) * (Number(next.rate) || 0);
  if (key === "discountAmt") {
    next.discountPct = gross ? round2(((Number(value) || 0) / gross) * 100) : 0;
  } else if (key === "discountPct" || key === "qty" || key === "rate") {
    next.discountAmt = round2((gross * (Number(next.discountPct) || 0)) / 100);
  }
  return next;
}

export function deriveStatus(totals: BillTotals, draft: boolean): BillStatus {
  if (draft) return "Draft";
  if (totals.grandTotal > 0 && totals.balance <= 0.009) return "Paid";
  if (totals.paid > 0) return "Partial";
  return "Unpaid";
}

/** Bills that affect stock, outstanding and reports. */
export function isPosted(bill: Bill): boolean {
  return bill.status !== "Draft" && bill.status !== "Cancelled";
}

export function emptyLine(id: string, defaults: Record<string, unknown> = {}): BillLine {
  return {
    id, itemId: "", itemName: "", itemCode: "", description: "", hsn: "", qty: 1, unit: "", rate: 0,
    discountPct: 0, discountAmt: 0, gstRate: 0, ...(defaults as Partial<BillLine>),
  };
}

/**
 * Consignee printed on a bill. Bills saved before the consignee option keep their ship-to address:
 * a different shipping address means a separate consignee with the billed party's name.
 */
export function resolveConsignee(bill: Pick<Bill, "consigneeSame" | "consignee" | "partyName" | "partyGstin" | "billingAddress" | "shippingAddress" | "state">): { same: boolean; name: string; address: string; gstin: string; state: string } {
  const billed = { name: bill.partyName, address: bill.billingAddress, gstin: bill.partyGstin, state: bill.state };
  if (bill.consigneeSame === false && bill.consignee) return { same: false, ...bill.consignee };
  if (bill.consigneeSame === undefined && bill.shippingAddress && bill.shippingAddress.trim() !== bill.billingAddress.trim()) {
    return { same: false, ...billed, address: bill.shippingAddress };
  }
  return { same: true, ...billed };
}
