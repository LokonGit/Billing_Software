import type { Bill, Voucher, VoucherAllocation, VoucherType } from "@/types";
import { SYS, VOUCHER_TYPES } from "@/constants/accounts";
import { BILL_TYPES } from "@/constants/bills";
import { formatCurrency, round2 } from "@/utils/format";
import { currentBooks, currentBooksInput } from "../books";
import { accountLedger, buildBooks, type Books } from "../ledger";
import { pendingDocs, type DocSide } from "../outstanding";
import { useAccountStore } from "./useAccountStore";
import { useBillStore } from "./useBillStore";
import { useMasterStore } from "./useMasterStore";
import { useSettingsStore } from "./useSettingsStore";
import { useVoucherStore } from "./useVoucherStore";

/**
 * Accounting transactions that touch more than one record. Each runs atomically: every
 * check happens before anything is written, and if a write fails the affected stores are
 * restored to their previous state (rollback), so the books are never left half-updated.
 */

export class AccountingError extends Error {
  constructor(message: string, public details: string[] = []) {
    super(message);
    this.name = "AccountingError";
  }
}

export function runTransaction<T>(fn: () => T): T {
  const snapshot = {
    bills: useBillStore.getState().bills,
    billCounters: useBillStore.getState().counters,
    vouchers: useVoucherStore.getState().vouchers,
    voucherCounters: useVoucherStore.getState().counters,
    items: useMasterStore.getState().items,
    parties: useMasterStore.getState().parties,
    adjustments: useMasterStore.getState().adjustments,
    ledgers: useAccountStore.getState().ledgers,
    banks: useAccountStore.getState().banks,
  };
  try {
    return fn();
  } catch (e) {
    useBillStore.setState({ bills: snapshot.bills, counters: snapshot.billCounters });
    useVoucherStore.setState({ vouchers: snapshot.vouchers, counters: snapshot.voucherCounters });
    useMasterStore.setState({ items: snapshot.items, parties: snapshot.parties, adjustments: snapshot.adjustments });
    useAccountStore.setState({ ledgers: snapshot.ledgers, banks: snapshot.banks });
    throw e;
  }
}

export type VoucherDraft = Omit<Voucher, "id" | "createdAt" | "updatedAt" | "number"> & { id?: string; number?: string };

const isMoney = (books: Books, id: string) => {
  const a = books.accounts.get(id);
  return a?.kind === "cash" || a?.kind === "bank";
};

/** Amount of a document still open for this voucher (its own current allocation is added back when editing). */
export function availableForVoucher(books: Books, docId: string, voucherId?: string): number {
  const doc = books.outstanding.docs.get(docId);
  if (!doc) return 0;
  const own = voucherId ? doc.settlements.filter((s) => s.sourceId === voucherId).reduce((s, x) => s + x.amount, 0) : 0;
  return round2(doc.outstanding + own);
}

export function voucherSide(type: VoucherType): DocSide {
  return type === "receipt" ? "receivable" : "payable";
}

/** Business-rule validation for a voucher. Returns a list of problems (empty = valid). */
export function validateVoucher(v: VoucherDraft, books: Books = currentBooks()): string[] {
  const errors: string[] = [];
  const amount = round2(Number(v.amount) || 0);
  if (!v.date) errors.push("Voucher date is required.");
  if (v.date && v.date < books.booksBeginDate) errors.push(`Date is before the books beginning date (${books.booksBeginDate}).`);
  if (v.type === "contra") {
    if (!(amount > 0)) errors.push("Enter an amount greater than zero.");
    if (!isMoney(books, v.accountId)) errors.push("Select the cash/bank account the money comes from.");
    if (!isMoney(books, v.toAccountId)) errors.push("Select the cash/bank account the money goes to.");
    if (v.accountId && v.accountId === v.toAccountId) errors.push("Source and destination accounts must be different.");
    return errors;
  }
  if (v.type === "journal") {
    const lines = v.lines.filter((l) => l.accountId && ((Number(l.debit) || 0) || (Number(l.credit) || 0)));
    if (lines.length < 2) errors.push("A journal needs at least one debit and one credit line.");
    for (const l of lines) {
      if (!books.accounts.has(l.accountId)) errors.push("A journal line refers to an unknown ledger.");
      if ((Number(l.debit) || 0) && (Number(l.credit) || 0)) errors.push("Each journal line must be either a debit or a credit.");
      if ((Number(l.debit) || 0) < 0 || (Number(l.credit) || 0) < 0) errors.push("Journal amounts cannot be negative.");
    }
    const dr = round2(lines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
    const cr = round2(lines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
    if (!dr) errors.push("Journal total must be greater than zero.");
    if (Math.abs(dr - cr) > 0.001) errors.push(`Debit (${formatCurrency(dr)}) and credit (${formatCurrency(cr)}) totals must be equal.`);
    return errors;
  }
  // Receipt / payment
  if (!(amount > 0)) errors.push("Enter an amount greater than zero.");
  if (!isMoney(books, v.accountId)) errors.push(`Select the cash or bank account the money is ${v.type === "receipt" ? "received into" : "paid from"}.`);
  if (v.counterparty === "party") {
    if (!v.partyId || !books.accounts.has(v.partyId)) errors.push("Select a party.");
    let allocated = 0;
    const seen = new Set<string>();
    for (const a of v.allocations) {
      const amt = round2(Number(a.amount) || 0);
      if (!amt) continue;
      if (amt < 0) errors.push("Adjusted amounts cannot be negative.");
      if (seen.has(a.docId)) errors.push("The same bill is adjusted twice.");
      seen.add(a.docId);
      const doc = books.outstanding.docs.get(a.docId);
      if (!doc || doc.partyId !== v.partyId) { errors.push("An adjusted bill does not belong to this party."); continue; }
      if (doc.side !== voucherSide(v.type)) { errors.push(`${doc.number} cannot be settled by a ${VOUCHER_TYPES[v.type].short.toLowerCase()}.`); continue; }
      const room = availableForVoucher(books, a.docId, v.id);
      if (amt - room > 0.004) errors.push(`${doc.number}: adjusted ${formatCurrency(amt)} exceeds its outstanding of ${formatCurrency(room)}.`);
      allocated += amt;
    }
    if (round2(allocated) - amount > 0.004) errors.push(`Bills adjusted (${formatCurrency(allocated)}) exceed the ${v.type === "receipt" ? "amount received" : "amount paid"} (${formatCurrency(amount)}).`);
  } else {
    const lines = v.lines.filter((l) => l.accountId);
    if (!lines.length) errors.push("Add at least one ledger account.");
    for (const l of lines) {
      const a = books.accounts.get(l.accountId);
      if (!a) errors.push("Unknown ledger selected.");
      else if (a.kind === "party") errors.push(`${a.name} is a party – use the Party option to adjust bills.`);
      else if (a.kind === "cash" || a.kind === "bank") errors.push(`${a.name} is a cash/bank account – use a Contra voucher for transfers.`);
      if (!((Number(l.debit) || 0) + (Number(l.credit) || 0) > 0)) errors.push("Each ledger line needs an amount.");
    }
    const sum = round2(lines.reduce((s, l) => s + (Number(l.debit) || 0) + (Number(l.credit) || 0), 0));
    if (Math.abs(sum - amount) > 0.004) errors.push(`Ledger lines (${formatCurrency(sum)}) must add up to the voucher amount (${formatCurrency(amount)}).`);
  }
  return errors;
}

function cleanVoucher(v: VoucherDraft): VoucherDraft {
  const amount = round2(Number(v.amount) || 0);
  const out: VoucherDraft = {
    ...v,
    amount,
    allocations: v.counterparty === "party" && (v.type === "receipt" || v.type === "payment") ? v.allocations.map((a) => ({ docId: a.docId, amount: round2(Number(a.amount) || 0) })).filter((a) => a.amount > 0) : [],
    lines: v.type === "contra" || (v.counterparty === "party" && v.type !== "journal") ? [] : v.lines.filter((l) => l.accountId).map((l) => ({ ...l, debit: round2(Number(l.debit) || 0), credit: round2(Number(l.credit) || 0) })),
  };
  if (v.type === "journal") {
    out.amount = round2(out.lines.reduce((s, l) => s + l.debit, 0));
    out.counterparty = "ledger";
  }
  if (v.type === "receipt" || v.type === "payment") {
    if (out.counterparty !== "party") { out.partyId = ""; out.partyName = ""; }
    if (out.counterparty === "ledger") out.lines = out.lines.map((l) => (v.type === "receipt" ? { ...l, credit: l.debit + l.credit, debit: 0 } : { ...l, debit: l.debit + l.credit, credit: 0 }));
  }
  return out;
}

/** Warning if the cash/bank account would go negative on or after the voucher date. */
export function negativeBalanceWarning(books: Books, accountId: string, fromDate: string): string | null {
  const info = books.accounts.get(accountId);
  if (!info || (info.kind !== "cash" && info.kind !== "bank")) return null;
  const { lines, opening } = accountLedger(books, accountId);
  let min = opening;
  let minDate = "";
  for (const l of lines) if (l.date >= fromDate && l.balance < min) { min = l.balance; minDate = l.date; }
  if (min < -0.004 && (info.kind === "cash" || useAccountStore.getState().banks.find((b) => b.id === accountId)?.type !== "Overdraft")) {
    return `${info.name} goes negative (${formatCurrency(min)}) on ${minDate}.`;
  }
  return null;
}

/** Creates or alters a Receipt / Payment / Contra / Journal voucher after validation. */
export function saveVoucher(draft: VoucherDraft): { voucher: Voucher; warning: string | null } {
  const v = cleanVoucher(draft);
  const errors = validateVoucher(v);
  if (errors.length) throw new AccountingError(errors[0], errors);
  return runTransaction(() => {
    const voucher = useVoucherStore.getState().putVoucher(v);
    const books = currentBooks();
    if (books.unbalanced.some((e) => e.sourceId === voucher.id)) throw new AccountingError("The voucher does not balance – nothing was saved.");
    const warnOn = useSettingsStore.getState().accounting.warnNegativeCash;
    const money = voucher.type === "contra" ? voucher.accountId : voucher.accountId;
    const warning = warnOn && (voucher.type === "payment" || voucher.type === "contra") ? negativeBalanceWarning(books, money, voucher.date) : null;
    return { voucher, warning };
  });
}

export function cancelVoucher(id: string) {
  runTransaction(() => useVoucherStore.getState().setStatus(id, "Cancelled"));
}

export function restoreVoucher(id: string) {
  const v = useVoucherStore.getState().vouchers.find((x) => x.id === id);
  if (!v) return;
  const errors = validateVoucher({ ...v, status: "Posted" });
  if (errors.length) throw new AccountingError(errors[0], errors);
  runTransaction(() => useVoucherStore.getState().setStatus(id, "Posted"));
}

export function deleteVoucher(id: string) {
  runTransaction(() => useVoucherStore.getState().removeVoucher(id));
}

/** Allocations from posted vouchers currently held against a bill. */
export function voucherAllocationsFor(billId: string): { voucher: Voucher; allocation: VoucherAllocation }[] {
  const out: { voucher: Voucher; allocation: VoucherAllocation }[] = [];
  for (const v of useVoucherStore.getState().vouchers) {
    if (v.status !== "Posted") continue;
    for (const a of v.allocations) if (a.docId === billId && a.amount > 0) out.push({ voucher: v, allocation: a });
  }
  return out;
}

/** Validates edits of a posted bill against money already adjusted against it. */
export function validateBillChange(next: Pick<Bill, "id" | "type" | "partyId" | "totals" | "payments" | "status">): string[] {
  const errors: string[] = [];
  if (!next.id || next.status === "Draft") return errors;
  const existing = useBillStore.getState().bills.find((b) => b.id === next.id);
  if (!existing) return errors;
  const allocs = voucherAllocationsFor(next.id);
  const adjusted = round2(allocs.reduce((s, a) => s + a.allocation.amount, 0));
  const inline = round2(next.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  if (allocs.length && existing.partyId !== next.partyId) {
    errors.push(`${allocs.map((a) => a.voucher.number).join(", ")} ${allocs.length > 1 ? "are" : "is"} adjusted against this bill. Remove the adjustment before changing the party.`);
  }
  if (adjusted + inline - next.totals.grandTotal > 0.004) {
    errors.push(`${formatCurrency(adjusted)} is already adjusted against this bill through ${allocs.map((a) => a.voucher.number).join(", ")}. The bill total cannot be less than ${formatCurrency(adjusted + inline)}.`);
  }
  return errors;
}

/** Saves a bill (new or edited) atomically after accounting checks. */
export function saveBillChecked(data: Omit<Bill, "id" | "createdAt" | "updatedAt"> & { id?: string }): Bill {
  const errors = data.id ? validateBillChange({ ...data, id: data.id }) : [];
  if (errors.length) throw new AccountingError(errors[0], errors);
  return runTransaction(() => {
    const bill = useBillStore.getState().saveBill(data);
    const books = currentBooks();
    if (books.unbalanced.some((e) => e.sourceId === bill.id)) throw new AccountingError("The bill does not balance – nothing was saved.");
    return bill;
  });
}

/**
 * Cancels a bill. Receipts/payments adjusted against it are released to on-account (advance)
 * in the same transaction, so party balances stay correct and nothing is lost.
 */
export function cancelBillChecked(id: string): { released: number; vouchers: string[] } {
  return runTransaction(() => {
    const allocs = voucherAllocationsFor(id);
    const byVoucher = new Map<string, Voucher>();
    for (const a of allocs) byVoucher.set(a.voucher.id, a.voucher);
    useVoucherStore.getState().replaceAllocations([...byVoucher.values()].map((v) => ({ id: v.id, allocations: v.allocations.filter((a) => a.docId !== id) })));
    useBillStore.getState().cancelBill(id);
    return { released: round2(allocs.reduce((s, a) => s + a.allocation.amount, 0)), vouchers: [...byVoucher.values()].map((v) => v.number) };
  });
}

/** Records a receipt (sales) or payment (purchase) voucher fully adjusted against one bill. */
export function settleBill(billId: string, input: { amount: number; date: string; mode: string; accountId: string; reference?: string; instrumentNo?: string; narration?: string }): { voucher: Voucher; warning: string | null } {
  const bill = useBillStore.getState().bills.find((b) => b.id === billId);
  if (!bill) throw new AccountingError("Bill not found");
  const books = currentBooks();
  const doc = books.outstanding.docs.get(billId);
  if (!doc) throw new AccountingError("Only posted bills can be settled.");
  const type: VoucherType = doc.side === "receivable" ? "receipt" : "payment";
  const amount = round2(input.amount);
  return saveVoucher({
    type, date: input.date, status: "Posted", counterparty: "party", partyId: bill.partyId, partyName: bill.partyName, amount, mode: input.mode,
    accountId: input.accountId, toAccountId: "", reference: input.reference ?? "", instrumentNo: input.instrumentNo ?? "", instrumentDate: "",
    allocations: [{ docId: billId, amount: Math.min(amount, doc.outstanding) }], lines: [],
    narration: input.narration || `${type === "receipt" ? "Received" : "Paid"} against ${BILL_TYPES[bill.type].label} ${bill.number}`,
  });
}

/** Oldest-first allocation of an amount across a party's pending bills. */
export function autoAllocate(books: Books, partyId: string, type: VoucherType, amount: number, voucherId?: string): VoucherAllocation[] {
  let left = round2(amount);
  const out: VoucherAllocation[] = [];
  const docs = pendingDocsWithOwn(books, partyId, voucherSide(type), voucherId);
  for (const d of docs) {
    if (left <= 0) break;
    const room = availableForVoucher(books, d.docId, voucherId);
    const take = round2(Math.min(room, left));
    if (take > 0) out.push({ docId: d.docId, amount: take });
    left = round2(left - take);
  }
  return out;
}

/** Pending documents for a voucher, including those it already settles fully (when editing). */
export function pendingDocsWithOwn(books: Books, partyId: string, side: DocSide, voucherId?: string) {
  const pending = pendingDocs(books.outstanding, partyId, side);
  if (!voucherId) return pending;
  const extra = (books.outstanding.byParty.get(partyId) ?? []).filter((d) => d.side === side && d.outstanding <= 0.0049 && d.settlements.some((s) => s.sourceId === voucherId));
  return [...pending, ...extra].sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number));
}

/** Books as they would be with a hypothetical extra/changed voucher (used for previews). */
export function previewBooks(v: VoucherDraft): Books {
  const input = currentBooksInput();
  const now = new Date().toISOString();
  const draft = { ...cleanVoucher(v), id: v.id ?? "__preview__", number: v.number ?? "Preview", createdAt: now, updatedAt: now } as Voucher;
  const vouchers = v.id ? input.vouchers.map((x) => (x.id === v.id ? draft : x)) : [...input.vouchers, draft];
  return buildBooks({ ...input, vouchers });
}

export { SYS };
