import type { Bill, BillType, Party, PartyType, Voucher } from "@/types";
import { BILL_TYPES } from "@/constants/bills";
import { daysBetween, todayISO } from "@/utils/date";
import { round2 } from "@/utils/format";
import { isPosted } from "./billing";

export type OutstandingStatus = "Overdue" | "Due Today" | "Not Due" | "Settled";
export type DocSide = "receivable" | "payable";
export type DocKind = "Sales" | "Purchase" | "Credit Note" | "Debit Note" | "Opening";

export interface Settlement {
  date: string;
  kind: "With Bill" | "Receipt" | "Payment" | "Credit Note" | "Debit Note";
  sourceId: string;
  voucherNo: string;
  amount: number;
  mode?: string;
  href?: string;
}

/** A bill (or opening balance) with its settlement history and remaining outstanding. */
export interface OutstandingDoc {
  docId: string;
  partyId: string;
  partyName: string;
  side: DocSide;
  kind: DocKind;
  billType?: BillType;
  number: string;
  date: string;
  dueDate: string;
  amount: number;
  settled: number;
  outstanding: number;
  overdueDays: number;
  status: OutstandingStatus;
  settlements: Settlement[];
  href?: string;
}

/** Money received/paid without adjustment against a bill (advance / on-account). */
export interface OnAccountEntry {
  partyId: string;
  sourceId: string;
  voucherNo: string;
  date: string;
  kind: "Receipt" | "Payment" | "Journal";
  /** Positive = Dr to party (we paid / advance given), negative = Cr (we received / advance taken). */
  amount: number;
  href?: string;
}

export interface PartyPosition {
  partyId: string;
  /** Pending sales bills, debit notes and debit opening balance. */
  receivable: number;
  /** Pending purchase bills, credit notes and credit opening balance. */
  payable: number;
  /** Unadjusted money received from the party. */
  advanceReceived: number;
  /** Unadjusted money paid to the party. */
  advancePaid: number;
  /** Net balance (Dr = party owes us). Equals the closing balance of the party ledger. */
  net: number;
  overdue: number;
}

export interface OutstandingBook {
  docs: Map<string, OutstandingDoc>;
  byParty: Map<string, OutstandingDoc[]>;
  onAccount: OnAccountEntry[];
  positions: Map<string, PartyPosition>;
}

export const openingDocId = (partyId: string) => `opening:${partyId}`;

const DOC_KIND: Record<BillType, DocKind> = { sales: "Sales", purchase: "Purchase", "sales-return": "Credit Note", "purchase-return": "Debit Note" };
/** Receivable docs: party owes us. Payable docs: we owe the party. */
const DOC_SIDE: Record<BillType, DocSide> = { sales: "receivable", purchase: "payable", "sales-return": "payable", "purchase-return": "receivable" };

/**
 * Bill-wise outstanding derived purely from source documents:
 * bills (and money settled with them), receipt/payment allocations, credit/debit notes
 * adjusted against invoices and party opening balances. Nothing is stored or edited by hand.
 */
export function buildOutstanding(bills: Bill[], vouchers: Voucher[], parties: Party[], opts: { today?: string; booksBeginDate?: string; asOf?: string } = {}): OutstandingBook {
  const today = opts.asOf ?? opts.today ?? todayISO();
  const asOf = opts.asOf;
  const begin = opts.booksBeginDate ?? "1900-01-01";
  const docs = new Map<string, OutstandingDoc>();
  const onAccount: OnAccountEntry[] = [];
  const partyName = new Map(parties.map((p) => [p.id, p.name]));

  for (const p of parties) {
    const ob = round2(Number(p.openingBalance) || 0);
    if (!ob) continue;
    docs.set(openingDocId(p.id), {
      docId: openingDocId(p.id), partyId: p.id, partyName: p.name, side: ob > 0 ? "receivable" : "payable", kind: "Opening",
      number: "Opening Balance", date: begin, dueDate: begin, amount: Math.abs(ob), settled: 0, outstanding: 0, overdueDays: 0, status: "Not Due", settlements: [],
      href: `/masters/parties/${p.id}`,
    });
  }

  const posted = bills.filter((b) => isPosted(b) && (!asOf || b.date <= asOf));
  for (const b of posted) {
    const href = `/bills/${b.type}/${b.id}`;
    const doc: OutstandingDoc = {
      docId: b.id, partyId: b.partyId, partyName: b.partyName || partyName.get(b.partyId) || "—", side: DOC_SIDE[b.type], kind: DOC_KIND[b.type], billType: b.type,
      number: b.number, date: b.date, dueDate: b.type === "sales" || b.type === "purchase" ? b.dueDate || b.date : b.date,
      amount: round2(b.totals.grandTotal), settled: 0, outstanding: 0, overdueDays: 0, status: "Not Due", settlements: [], href,
    };
    for (const p of b.payments) {
      if (!(p.amount > 0) || (asOf && p.date > asOf)) continue;
      doc.settlements.push({ date: p.date, kind: "With Bill", sourceId: b.id, voucherNo: b.number, amount: round2(p.amount), mode: p.mode, href });
    }
    docs.set(b.id, doc);
  }

  const settledOf = (d: OutstandingDoc) => round2(d.settlements.reduce((s, x) => s + x.amount, 0));

  // Receipt / payment vouchers: explicit allocations, remainder on account.
  for (const v of vouchers) {
    if (v.status !== "Posted" || (asOf && v.date > asOf)) continue;
    const href = `/vouchers/${v.type}/${v.id}`;
    if (v.type === "journal") {
      for (const l of v.lines) {
        if (!partyName.has(l.accountId)) continue;
        const amt = round2((Number(l.debit) || 0) - (Number(l.credit) || 0));
        if (amt) onAccount.push({ partyId: l.accountId, sourceId: v.id, voucherNo: v.number, date: v.date, kind: "Journal", amount: amt, href });
      }
      continue;
    }
    if ((v.type !== "receipt" && v.type !== "payment") || v.counterparty !== "party" || !v.partyId) continue;
    const side: DocSide = v.type === "receipt" ? "receivable" : "payable";
    let allocated = 0;
    for (const a of v.allocations) {
      const doc = docs.get(a.docId);
      const amt = round2(Number(a.amount) || 0);
      if (!doc || amt <= 0 || doc.partyId !== v.partyId || doc.side !== side) continue;
      const room = round2(doc.amount - settledOf(doc));
      const take = Math.min(amt, Math.max(room, 0));
      if (take <= 0) continue;
      doc.settlements.push({ date: v.date, kind: v.type === "receipt" ? "Receipt" : "Payment", sourceId: v.id, voucherNo: v.number, amount: round2(take), mode: v.mode, href });
      allocated += take;
    }
    const rest = round2(Number(v.amount) - allocated);
    if (rest > 0.0049) onAccount.push({ partyId: v.partyId, sourceId: v.id, voucherNo: v.number, date: v.date, kind: v.type === "receipt" ? "Receipt" : "Payment", amount: v.type === "receipt" ? -rest : rest, href });
  }

  // Credit / debit notes adjusted against the original invoice.
  for (const b of posted) {
    if (!b.againstBillId || (b.type !== "sales-return" && b.type !== "purchase-return")) continue;
    const note = docs.get(b.id);
    const target = docs.get(b.againstBillId);
    if (!note || !target || target.partyId !== note.partyId || target.side === note.side) continue;
    const available = round2(note.amount - settledOf(note));
    const room = round2(target.amount - settledOf(target));
    const take = round2(Math.min(available, room));
    if (take <= 0) continue;
    const kind = b.type === "sales-return" ? "Credit Note" : "Debit Note";
    target.settlements.push({ date: b.date, kind, sourceId: b.id, voucherNo: b.number, amount: take, href: note.href });
    note.settlements.push({ date: b.date, kind, sourceId: b.id, voucherNo: `Adjusted against ${target.number}`, amount: take, href: target.href });
  }

  const byParty = new Map<string, OutstandingDoc[]>();
  const positions = new Map<string, PartyPosition>();
  const pos = (id: string) => {
    let p = positions.get(id);
    if (!p) {
      p = { partyId: id, receivable: 0, payable: 0, advanceReceived: 0, advancePaid: 0, net: 0, overdue: 0 };
      positions.set(id, p);
    }
    return p;
  };

  for (const d of docs.values()) {
    d.settlements.sort((a, b) => a.date.localeCompare(b.date));
    d.settled = settledOf(d);
    d.outstanding = round2(d.amount - d.settled);
    d.overdueDays = Math.max(0, daysBetween(d.dueDate, today));
    d.status = d.outstanding <= 0.0049 ? "Settled" : d.overdueDays > 0 ? "Overdue" : d.dueDate === today ? "Due Today" : "Not Due";
    const list = byParty.get(d.partyId);
    if (list) list.push(d);
    else byParty.set(d.partyId, [d]);
    const p = pos(d.partyId);
    if (d.outstanding > 0.0049) {
      if (d.side === "receivable") p.receivable = round2(p.receivable + d.outstanding);
      else p.payable = round2(p.payable + d.outstanding);
      if (d.status === "Overdue") p.overdue = round2(p.overdue + d.outstanding);
    }
  }
  for (const list of byParty.values()) list.sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));
  for (const o of onAccount) {
    const p = pos(o.partyId);
    if (o.amount < 0) p.advanceReceived = round2(p.advanceReceived - o.amount);
    else p.advancePaid = round2(p.advancePaid + o.amount);
  }
  for (const p of positions.values()) p.net = round2(p.receivable - p.payable - p.advanceReceived + p.advancePaid);

  return { docs, byParty, onAccount, positions };
}

/** Pending documents of a party on one side, oldest first (for allocation screens). */
export function pendingDocs(book: OutstandingBook, partyId: string, side: DocSide): OutstandingDoc[] {
  return (book.byParty.get(partyId) ?? []).filter((d) => d.side === side && d.outstanding > 0.0049);
}

/** Settlement status of a bill for lists and badges. */
export function billSettlement(bill: Bill, book: OutstandingBook): { status: "Draft" | "Cancelled" | "Paid" | "Partial" | "Unpaid"; settled: number; outstanding: number; overdue: boolean } {
  if (bill.status === "Draft" || bill.status === "Cancelled") return { status: bill.status, settled: 0, outstanding: 0, overdue: false };
  const d = book.docs.get(bill.id);
  if (!d) return { status: "Unpaid", settled: 0, outstanding: bill.totals.grandTotal, overdue: false };
  const status = d.outstanding <= 0.0049 ? "Paid" : d.settled > 0.0049 ? "Partial" : "Unpaid";
  return { status, settled: d.settled, outstanding: d.outstanding, overdue: d.status === "Overdue" };
}

export function agingBucket(days: number): "Current" | "1-30" | "31-60" | "61-90" | "90+" {
  if (days <= 0) return "Current";
  if (days <= 30) return "1-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

export const AGING_BUCKETS = ["Current", "1-30", "31-60", "61-90", "90+"] as const;

/** Party category helpers (Debtor = sales party, Creditor = purchase party). */
export function isDebtor(type: PartyType | string): boolean {
  return type === "Debtor" || type === "Both";
}
export function isCreditor(type: PartyType | string): boolean {
  return type === "Creditor" || type === "Both";
}
export const PARTY_TYPE_LABEL: Record<string, string> = { Debtor: "Debtor (Sales)", Creditor: "Creditor (Purchase)", Both: "Debtor & Creditor" };

/** Legacy flat rows used by older screens: one row per pending bill. */
export interface OutstandingRow {
  billId: string;
  billType: BillType;
  partyId: string;
  partyName: string;
  partyType: PartyType | "—";
  direction: "receivable" | "payable";
  number: string;
  date: string;
  dueDate: string;
  amount: number;
  paid: number;
  outstanding: number;
  overdueDays: number;
  status: OutstandingStatus;
}

export function outstandingRows(book: OutstandingBook, parties: Party[]): OutstandingRow[] {
  const types = new Map(parties.map((p) => [p.id, p.type]));
  const rows: OutstandingRow[] = [];
  for (const d of book.docs.values()) {
    if (d.outstanding <= 0.0049) continue;
    rows.push({
      billId: d.docId, billType: d.billType ?? (d.side === "receivable" ? "sales" : "purchase"), partyId: d.partyId, partyName: d.partyName,
      partyType: types.get(d.partyId) ?? "—", direction: d.side, number: d.number, date: d.date, dueDate: d.dueDate, amount: d.amount,
      paid: d.settled, outstanding: d.outstanding, overdueDays: d.overdueDays, status: d.status,
    });
  }
  return rows;
}

export { BILL_TYPES };
