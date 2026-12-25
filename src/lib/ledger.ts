import type {
  AccountingSettings, BankAccount, Bill, GroupId, InventoryMethod, Item, JournalEntry, LedgerAccount, Party, Posting, PostingKind, StockAdjustment, Voucher,
} from "@/types";
import { GROUP_MAP, SYS, SYSTEM_LEDGERS } from "@/constants/accounts";
import { round2 } from "@/utils/format";
import { isPosted } from "./billing";
import { valueInventory, type InventoryValuation } from "./inventory";
import { buildOutstanding, type OutstandingBook } from "./outstanding";

/**
 * Centralised double-entry ledger.
 *
 * Every financial figure in BillBook is derived from the journal produced here. Source
 * documents (bills, receipts, payments, contras, journals, stock adjustments and opening
 * balances) are converted into balanced journal entries; editing or cancelling a document
 * regenerates its entries, so the books can never drift out of balance.
 *
 *  Credit sale ........ Dr Debtor / Cr Sales, Cr Output GST, Cr Freight recovered (± Round off)
 *                       Dr Cost of Goods Sold / Cr Stock-in-Hand (at FIFO / weighted average cost)
 *  Credit purchase .... Dr Stock-in-Hand, Dr Input GST, Dr Freight inward / Cr Creditor
 *  Credit note ........ Dr Sales Returns, Dr Output GST / Cr Debtor;  Dr Stock / Cr COGS
 *  Debit note ......... Dr Creditor / Cr Stock (at cost), Cr Input GST, ± COGS (price difference)
 *  Receipt ............ Dr Cash/Bank / Cr Debtor (or other ledger)
 *  Payment ............ Dr Creditor (or expense ledger) / Cr Cash/Bank
 *  Contra ............. Dr destination Cash/Bank / Cr source Cash/Bank
 *  Opening balances ... Dr/Cr each ledger / Cr/Dr Capital Account
 */

export type AccountKind = "ledger" | "party" | "bank" | "cash";

export interface AccountInfo {
  id: string;
  name: string;
  group: GroupId;
  kind: AccountKind;
  href: string;
  system?: boolean;
  partyType?: string;
  status?: string;
}

export interface BooksInput {
  bills: Bill[];
  vouchers: Voucher[];
  items: Item[];
  parties: Party[];
  ledgers: LedgerAccount[];
  banks: BankAccount[];
  adjustments: StockAdjustment[];
  companyState: string;
  accounting: Pick<AccountingSettings, "booksBeginDate" | "inventoryMethod" | "modeAccounts">;
}

export interface Books {
  journal: JournalEntry[];
  postings: Posting[];
  byAccount: Map<string, Posting[]>;
  accounts: Map<string, AccountInfo>;
  valuation: InventoryValuation;
  outstanding: OutstandingBook;
  booksBeginDate: string;
  method: InventoryMethod;
  /** Any journal that failed to balance (should always be empty). */
  unbalanced: JournalEntry[];
}

export function accountDirectory(ledgers: LedgerAccount[], banks: BankAccount[], parties: Party[]): Map<string, AccountInfo> {
  const map = new Map<string, AccountInfo>();
  const known = new Set(ledgers.map((l) => l.id));
  for (const l of [...SYSTEM_LEDGERS.filter((s) => !known.has(s.id)), ...ledgers]) {
    map.set(l.id, { id: l.id, name: l.name, group: l.group, kind: l.id === SYS.cash ? "cash" : "ledger", href: `/reports/ledger?account=${l.id}`, system: l.system, status: l.status });
  }
  for (const b of banks) map.set(b.id, { id: b.id, name: b.name, group: "bank", kind: "bank", href: `/banking/${b.id}`, status: b.status });
  for (const p of parties) {
    map.set(p.id, { id: p.id, name: p.name, group: p.type === "Creditor" ? "sundry-creditors" : "sundry-debtors", kind: "party", href: `/masters/parties/${p.id}`, partyType: p.type, status: p.status });
  }
  return map;
}

/** Resolves the cash/bank account for a payment row or voucher. */
export function resolveMoneyAccount(accountId: string | undefined, mode: string, accounts: Map<string, AccountInfo>, modeAccounts: Record<string, string>, banks: BankAccount[]): string {
  if (accountId && accounts.has(accountId)) return accountId;
  const mapped = modeAccounts[mode];
  if (mapped && accounts.has(mapped)) return mapped;
  if (mode === "Cash") return SYS.cash;
  const bank = banks.find((b) => b.isDefault && b.status === "Active") ?? banks.find((b) => b.status === "Active") ?? banks[0];
  return bank?.id ?? SYS.cash;
}

type Line = [account: string, debit: number, credit: number, narration?: string];

class JournalBuilder {
  entries: JournalEntry[] = [];
  unbalanced: JournalEntry[] = [];
  private n = 0;

  add(meta: { sourceId: string; kind: PostingKind; date: string; seq: string; voucherNo: string; narration: string; href?: string; partyId?: string }, lines: Line[]) {
    const postings: Posting[] = [];
    for (const [account, dr, cr, narration] of lines) {
      const debit = round2(dr);
      const credit = round2(cr);
      const net = round2(debit - credit);
      if (!net) continue;
      postings.push({
        id: `p${++this.n}`, date: meta.date, seq: meta.seq, kind: meta.kind, sourceId: meta.sourceId, href: meta.href, voucherNo: meta.voucherNo,
        account, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0, narration: narration ?? meta.narration, partyId: meta.partyId,
      });
    }
    if (!postings.length) return;
    const entry: JournalEntry = { ...meta, postings };
    const diff = round2(postings.reduce((s, p) => s + p.debit - p.credit, 0));
    if (Math.abs(diff) > 0.001) this.unbalanced.push(entry);
    this.entries.push(entry);
  }
}

const GST_OUT = { cgst: SYS.outputCgst, sgst: SYS.outputSgst, igst: SYS.outputIgst };
const GST_IN = { cgst: SYS.inputCgst, sgst: SYS.inputSgst, igst: SYS.inputIgst };

export function buildBooks(input: BooksInput): Books {
  const { bills, vouchers, items, parties, ledgers, banks, adjustments, companyState, accounting } = input;
  const accounts = accountDirectory(ledgers, banks, parties);
  const begin = accounting.booksBeginDate;
  const valuation = valueInventory(items, bills, adjustments, { method: accounting.inventoryMethod, booksBeginDate: begin, companyState });
  const outstanding = buildOutstanding(bills, vouchers, parties, { booksBeginDate: begin });
  const jb = new JournalBuilder();
  const money = (accountId: string | undefined, mode: string) => resolveMoneyAccount(accountId, mode, accounts, accounting.modeAccounts ?? {}, banks);

  // ---- Opening balances (all against Capital Account) ----
  const opening: Line[] = [];
  let capital = 0;
  const addOpening = (account: string, amount: number, label: string) => {
    const a = round2(amount);
    if (!a) return;
    opening.push([account, a > 0 ? a : 0, a < 0 ? -a : 0, label]);
    capital = round2(capital + a);
  };
  for (const l of ledgers) if (l.id !== SYS.capital && l.id !== SYS.stock) addOpening(l.id, Number(l.openingBalance) || 0, `Opening balance – ${l.name}`);
  for (const b of banks) addOpening(b.id, Number(b.openingBalance) || 0, `Opening balance – ${b.name}`);
  for (const p of parties) addOpening(p.id, Number(p.openingBalance) || 0, `Opening balance – ${p.name}`);
  addOpening(SYS.stock, valuation.openingValue, "Opening stock (at cost)");
  if (opening.length) {
    opening.push([SYS.capital, capital < 0 ? -capital : 0, capital > 0 ? capital : 0, "Capital introduced through opening balances"]);
    jb.add({ sourceId: "opening", kind: "Opening", date: begin, seq: "0", voucherNo: "Opening", narration: "Opening balances" }, opening);
  }

  // ---- Bills ----
  for (const b of bills) {
    if (!isPosted(b)) continue;
    const t = b.totals;
    const href = `/bills/${b.type}/${b.id}`;
    const seq = b.createdAt || b.date;
    const grand = round2(t.grandTotal);
    const charges = round2(t.additionalCharges || 0);
    const taxable = round2(t.taxable);
    const tax = { cgst: round2(t.cgst), sgst: round2(t.sgst), igst: round2(t.igst) };
    const roundOff = round2(grand - taxable - tax.cgst - tax.sgst - tax.igst - charges);
    const lines: Line[] = [];
    let costOut = 0; // cost of goods released (sales, debit notes)
    let costIn = 0; // stock value added (purchases, credit notes)
    let variance = 0;
    for (const l of b.lines) {
      const m = valuation.byLine.get(`${b.id}:${l.id}`);
      if (!m) continue;
      if (m.value < 0) costOut = round2(costOut - m.value);
      else costIn = round2(costIn + m.value);
      variance = round2(variance + m.variance);
    }
    const party = b.partyId;
    const narr = `${b.partyName}${b.referenceNo ? ` · Ref ${b.referenceNo}` : ""}`;
    let kind: PostingKind;
    switch (b.type) {
      case "sales":
        kind = "Sales";
        lines.push([party, grand, 0], [SYS.sales, 0, taxable], [GST_OUT.cgst, 0, tax.cgst], [GST_OUT.sgst, 0, tax.sgst], [GST_OUT.igst, 0, tax.igst], [SYS.freightRecovered, 0, charges]);
        lines.push([SYS.roundOff, roundOff < 0 ? -roundOff : 0, roundOff > 0 ? roundOff : 0]);
        lines.push([SYS.cogs, costOut, 0, "Cost of goods sold"], [SYS.stock, 0, costOut, "Stock released at cost"]);
        break;
      case "purchase":
        kind = "Purchase";
        // Stock is debited with the valued inward (taxable value less any negative-stock true-up, which goes to COGS).
        lines.push([SYS.stock, costIn, 0, "Goods purchased (at cost)"], [SYS.cogs, variance, 0, "Cost variance on stock sold before receipt"]);
        lines.push([GST_IN.cgst, tax.cgst, 0], [GST_IN.sgst, tax.sgst, 0], [GST_IN.igst, tax.igst, 0], [SYS.freightInward, charges, 0]);
        lines.push([SYS.roundOff, roundOff > 0 ? roundOff : 0, roundOff < 0 ? -roundOff : 0]);
        lines.push([party, 0, grand]);
        // Taxable value not covered by item lines (e.g. lines without a master item) is charged to COGS.
        lines.push([SYS.cogs, round2(taxable - costIn - variance), 0, "Purchase value not held in stock"]);
        break;
      case "sales-return":
        kind = "Credit Note";
        lines.push([SYS.salesReturns, taxable, 0], [GST_OUT.cgst, tax.cgst, 0], [GST_OUT.sgst, tax.sgst, 0], [GST_OUT.igst, tax.igst, 0], [SYS.freightRecovered, charges, 0]);
        lines.push([SYS.roundOff, roundOff > 0 ? roundOff : 0, roundOff < 0 ? -roundOff : 0]);
        lines.push([party, 0, grand]);
        lines.push([SYS.stock, costIn, 0, "Goods returned to stock (at cost)"], [SYS.cogs, 0, costIn, "Cost of goods returned"]);
        break;
      default:
        kind = "Debit Note";
        lines.push([party, grand, 0]);
        lines.push([SYS.stock, 0, costOut, "Goods returned to supplier (at cost)"]);
        // Difference between the debit-note value and the stock cost released is a cost adjustment.
        lines.push([SYS.cogs, 0, round2(taxable - costOut), "Purchase return price difference"]);
        lines.push([GST_IN.cgst, 0, tax.cgst], [GST_IN.sgst, 0, tax.sgst], [GST_IN.igst, 0, tax.igst], [SYS.freightInward, 0, charges]);
        lines.push([SYS.roundOff, roundOff < 0 ? -roundOff : 0, roundOff > 0 ? roundOff : 0]);
    }
    jb.add({ sourceId: b.id, kind, date: b.date, seq, voucherNo: b.number, narration: narr, href, partyId: party }, lines);

    // Money received / paid together with the bill.
    const inflow = b.type === "sales" || b.type === "purchase-return";
    b.payments.forEach((p, i) => {
      const amt = round2(p.amount);
      if (!(amt > 0)) return;
      const acc = money(p.accountId, p.mode);
      const label = `${inflow ? "Received" : "Paid"} with ${b.number} · ${p.mode}${p.reference ? ` (${p.reference})` : ""}`;
      jb.add(
        { sourceId: b.id, kind: inflow ? "Receipt" : "Payment", date: p.date || b.date, seq: `${seq}~${i}`, voucherNo: b.number, narration: label, href, partyId: party },
        inflow ? [[acc, amt, 0], [party, 0, amt]] : [[party, amt, 0], [acc, 0, amt]],
      );
    });
  }

  // ---- Vouchers ----
  for (const v of vouchers) {
    if (v.status !== "Posted") continue;
    const href = `/vouchers/${v.type}/${v.id}`;
    const meta = { sourceId: v.id, date: v.date, seq: v.createdAt || v.date, voucherNo: v.number, href, partyId: v.counterparty === "party" ? v.partyId || undefined : undefined };
    const narration = v.narration || (v.partyName ? v.partyName : "");
    if (v.type === "contra") {
      const amt = round2(v.amount);
      jb.add({ ...meta, kind: "Contra", narration: narration || "Fund transfer" }, [[v.toAccountId, amt, 0], [v.accountId, 0, amt]]);
      continue;
    }
    if (v.type === "journal") {
      jb.add({ ...meta, kind: "Journal", narration }, v.lines.map((l) => [l.accountId, Number(l.debit) || 0, Number(l.credit) || 0, l.narration || undefined] as Line));
      continue;
    }
    const acc = money(v.accountId, v.mode);
    const isReceipt = v.type === "receipt";
    const lines: Line[] = [];
    if (v.counterparty === "party") {
      const amt = round2(v.amount);
      lines.push(isReceipt ? [acc, amt, 0] : [acc, 0, amt]);
      lines.push(isReceipt ? [v.partyId, 0, amt] : [v.partyId, amt, 0]);
    } else {
      let total = 0;
      for (const l of v.lines) {
        const amt = round2((Number(l.debit) || 0) + (Number(l.credit) || 0));
        total = round2(total + amt);
        lines.push(isReceipt ? [l.accountId, 0, amt, l.narration || undefined] : [l.accountId, amt, 0, l.narration || undefined]);
      }
      lines.push(isReceipt ? [acc, total, 0] : [acc, 0, total]);
    }
    jb.add({ ...meta, kind: isReceipt ? "Receipt" : "Payment", narration }, lines);
  }

  // ---- Stock adjustments (physical verification) ----
  for (const adj of adjustments) {
    const m = valuation.byAdjustment.get(adj.id);
    if (!m || !m.value) continue;
    const item = items.find((i) => i.id === adj.itemId);
    const label = `${item?.name ?? "Item"} ${adj.quantity > 0 ? "+" : ""}${adj.quantity} · ${adj.reason}`;
    jb.add(
      { sourceId: adj.id, kind: "Stock Journal", date: adj.date, seq: adj.id, voucherNo: `SJ/${adj.id.slice(-4).toUpperCase()}`, narration: label, href: `/reports/item-ledger?item=${adj.itemId}` },
      m.value > 0 ? [[SYS.stock, m.value, 0], [SYS.cogs, 0, m.value]] : [[SYS.cogs, -m.value, 0], [SYS.stock, 0, -m.value]],
    );
  }

  const journal = jb.entries.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "Opening" ? -1 : b.kind === "Opening" ? 1 : 0) || a.seq.localeCompare(b.seq));
  const postings = journal.flatMap((e) => e.postings);
  const byAccount = new Map<string, Posting[]>();
  for (const p of postings) {
    if (!accounts.has(p.account)) accounts.set(p.account, { id: p.account, name: p.account, group: "current-liabilities", kind: "ledger", href: "#" });
    const list = byAccount.get(p.account);
    if (list) list.push(p);
    else byAccount.set(p.account, [p]);
  }
  return { journal, postings, byAccount, accounts, valuation, outstanding, booksBeginDate: begin, method: accounting.inventoryMethod, unbalanced: jb.unbalanced };
}

// ---------------------------------------------------------------------------
// Query helpers
// ---------------------------------------------------------------------------

export interface AccountBalance {
  opening: number;
  debit: number;
  credit: number;
  closing: number;
}

/** Balance of an account (positive = Dr). Opening = everything before `from`; movement within [from, to]. */
export function accountBalance(books: Books, account: string, from?: string, to?: string): AccountBalance {
  const r: AccountBalance = { opening: 0, debit: 0, credit: 0, closing: 0 };
  for (const p of books.byAccount.get(account) ?? []) {
    if (to && p.date > to) break;
    if (from && p.date < from) r.opening += p.debit - p.credit;
    else {
      r.debit += p.debit;
      r.credit += p.credit;
    }
  }
  r.opening = round2(r.opening);
  r.debit = round2(r.debit);
  r.credit = round2(r.credit);
  r.closing = round2(r.opening + r.debit - r.credit);
  return r;
}

export function groupOf(id: GroupId) {
  return GROUP_MAP.get(id)!;
}

/** Top-level group of a (sub)group. */
export function rootGroup(id: GroupId): GroupId {
  let g = GROUP_MAP.get(id);
  while (g?.parent) g = GROUP_MAP.get(g.parent);
  return g?.id ?? id;
}

export interface LedgerLine {
  id: string;
  date: string;
  kind: PostingKind;
  voucherNo: string;
  sourceId: string;
  href?: string;
  particulars: string;
  narration: string;
  debit: number;
  credit: number;
  balance: number;
}

/** Name of the account(s) on the other side of a journal, for "Particulars". */
export function contraName(books: Books, entry: JournalEntry, account: string, side: "debit" | "credit"): string {
  const other = entry.postings.filter((p) => p.account !== account && (side === "debit" ? p.credit > 0 : p.debit > 0));
  const names = [...new Set(other.map((p) => books.accounts.get(p.account)?.name ?? p.account))];
  if (!names.length) return "—";
  return names.length > 2 ? `${names[0]} & others` : names.join(", ");
}

/** Running ledger of an account within a period. */
export function accountLedger(books: Books, account: string, from?: string, to?: string): { opening: number; lines: LedgerLine[]; closing: number; debit: number; credit: number } {
  const bal = accountBalance(books, account, from, to);
  const entries = new Map(books.journal.map((e) => [`${e.sourceId}|${e.seq}|${e.kind}`, e]));
  const lines: LedgerLine[] = [];
  let running = bal.opening;
  // Merge postings of the same journal entry for this account.
  const grouped = new Map<string, { p: Posting; debit: number; credit: number }>();
  for (const p of books.byAccount.get(account) ?? []) {
    if ((from && p.date < from) || (to && p.date > to)) continue;
    const key = `${p.sourceId}|${p.seq}|${p.kind}`;
    const g = grouped.get(key);
    if (g) {
      g.debit += p.debit;
      g.credit += p.credit;
    } else grouped.set(key, { p, debit: p.debit, credit: p.credit });
  }
  for (const [key, { p, debit, credit }] of grouped) {
    const net = round2(debit - credit);
    if (!net) continue;
    const entry = entries.get(key);
    running = round2(running + net);
    lines.push({
      id: key, date: p.date, kind: p.kind, voucherNo: p.voucherNo, sourceId: p.sourceId, href: p.href,
      particulars: entry ? contraName(books, entry, account, net > 0 ? "debit" : "credit") : "—",
      narration: entry?.narration ?? p.narration, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0, balance: running,
    });
  }
  return { opening: bal.opening, lines, closing: bal.closing, debit: bal.debit, credit: bal.credit };
}

/** All cash and bank accounts with balances. */
export function moneyAccounts(books: Books, to?: string): { id: string; name: string; kind: AccountKind; balance: number }[] {
  return [...books.accounts.values()]
    .filter((a) => a.kind === "cash" || a.kind === "bank")
    .map((a) => ({ id: a.id, name: a.name, kind: a.kind, balance: accountBalance(books, a.id, undefined, to).closing }));
}

export function formatDrCr(value: number): { amount: number; side: "Dr" | "Cr" | "" } {
  const v = round2(value);
  return { amount: Math.abs(v), side: v > 0 ? "Dr" : v < 0 ? "Cr" : "" };
}
