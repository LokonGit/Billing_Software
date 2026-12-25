import type { BankAccount, Bill, BillLine, BillType, Item, LedgerAccount, Party, Voucher, VoucherAllocation } from "@/types";
import { SYS, SYSTEM_LEDGERS } from "@/constants/accounts";
import { calcTotals } from "@/lib/billing";
import type { BooksInput } from "@/lib/ledger";

/* Test builders. Synthetic ids only – nothing here ships with the application. */
export const BEGIN = "2026-04-01";

export const item = (id: string, purchasePrice: number, salesPrice: number, openingStock = 0, gstRate = 0): Item => ({
  id, name: id, code: id, barcode: "", description: "", category: "Test", purchasePrice, salesPrice, mrp: 0, discount: 0, hsn: "", gstRate, taxType: "Exclusive",
  unit: "Pcs", openingStock, openingRate: purchasePrice, minStock: 0, warehouse: "", status: "Active", createdAt: "2026-04-01T00:00:00.000Z",
});
export const party = (id: string, name: string, type: Party["type"], openingBalance = 0, state = "Maharashtra"): Party => ({
  id, name, type, contactPerson: "", mobile: "", altMobile: "", email: "", gstin: "", pan: "", address1: "", address2: "", streetNo: "", area: "", city: "", district: "",
  state, country: "India", pin: "", openingBalance, creditLimit: 0, creditDays: 30, paymentTerms: "", notes: "", remarks: "", status: "Active", createdAt: "",
});
export const bank: BankAccount = { id: "bnk1", name: "HDFC Current", bankName: "HDFC", accountHolder: "", accountNumber: "", ifsc: "", branch: "", type: "Current", openingBalance: 100000, status: "Active", isDefault: true, createdAt: "" };
export const bank2: BankAccount = { ...bank, id: "bnk2", name: "ICICI Current", openingBalance: 0, isDefault: false };

let seq = 0;
export function bill(type: BillType, partyId: string, date: string, lines: [itemId: string, qty: number, rate: number, gst?: number][], extra: Partial<Bill> = {}): Bill {
  const bl: BillLine[] = lines.map(([itemId, qty, rate, gst], i) => ({ id: `l${i}`, itemId, itemName: itemId, itemCode: itemId, description: "", hsn: "", qty, unit: "Pcs", rate, discountPct: 0, discountAmt: 0, gstRate: gst ?? 0 }));
  const totals = calcTotals(bl, 0, extra.payments ?? [], { interState: false, priceIncludesTax: false, roundOff: "none" });
  seq++;
  return {
    id: `b${seq}`, type, number: `${type.toUpperCase()}-${seq}`, date, dueDate: date, partyId, partyName: partyId, partyGstin: "", partyPhone: "", billingAddress: "", shippingAddress: "",
    state: "Maharashtra", pin: "", placeOfSupply: "Maharashtra", supplierInvoiceNo: "", referenceNo: "", extra: {}, lines: bl, additionalCharges: 0, chargesLabel: "", notes: "",
    payments: [], totals, status: "Unpaid", createdAt: `${date}T10:${String(seq).padStart(2, "0")}:00Z`, updatedAt: "", ...extra,
  };
}
export function voucher(type: Voucher["type"], date: string, partyId: string, amount: number, allocations: VoucherAllocation[] = [], extra: Partial<Voucher> = {}): Voucher {
  seq++;
  return {
    id: `v${seq}`, type, number: `${type}-${seq}`, date, status: "Posted", counterparty: "party", partyId, partyName: partyId, amount, mode: "NEFT/RTGS", accountId: "bnk1", toAccountId: "",
    reference: "", instrumentNo: "", instrumentDate: "", allocations, lines: [], narration: "", createdAt: `${date}T11:${String(seq).padStart(2, "0")}:00Z`, updatedAt: "", ...extra,
  };
}

export const ABC = party("abc", "ABC Traders", "Creditor");
export const XYZ = party("xyz", "XYZ Enterprises", "Debtor");
export const A = item("A", 1000, 1400);

export function input(bills: Bill[], vouchers: Voucher[], o: Partial<BooksInput> = {}): BooksInput {
  return {
    bills, vouchers, items: [A], parties: [ABC, XYZ], ledgers: SYSTEM_LEDGERS as LedgerAccount[], banks: [bank, bank2], adjustments: [], companyState: "Maharashtra",
    accounting: { booksBeginDate: BEGIN, inventoryMethod: "WAC", modeAccounts: { Cash: "cash" } }, ...o,
  };
}


/** Small deterministic PRNG so the generated workload is the same on every run. */
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), pick: <T,>(xs: T[]) => xs[Math.floor(next() * xs.length)] };
}

/**
 * A year of randomly generated transactions between synthetic parties and items: purchases, sales,
 * returns, cash sales, bill-wise receipts/payments (partial, multi-bill, advances), contras and
 * journals. Used to check that the statements agree with each other for any mix of entries.
 */
export function randomWorkload(seed = 7, count = 240): BooksInput & { booksBeginDate: string } {
  const r = rng(seed);
  const items = [item("I1", 100, 140, 50, 18), item("I2", 250, 330, 20, 12), item("I3", 40, 55, 0, 5), item("I4", 900, 1250, 5, 28)];
  const debtors = ["D1", "D2", "D3", "D4"].map((id, i) => party(id, id, "Debtor", i === 0 ? 5000 : 0));
  const creditors = ["C1", "C2", "C3"].map((id, i) => party(id, id, "Creditor", i === 0 ? -8000 : 0, i === 2 ? "Gujarat" : "Maharashtra"));
  const bills: Bill[] = [];
  const vouchers: Voucher[] = [];
  const day = (n: number) => new Date(Date.UTC(2026, 3, 1 + n)).toISOString().slice(0, 10);
  for (let k = 0; k < count; k++) {
    const date = day(Math.floor((k / count) * 360));
    const roll = r.next();
    const it = r.pick(items);
    if (roll < 0.25) {
      bills.push(bill("purchase", r.pick(creditors).id, date, [[it.id, r.int(5, 40), it.purchasePrice, it.gstRate]]));
    } else if (roll < 0.55) {
      const cash = r.next() < 0.2;
      const s = bill("sales", r.pick(debtors).id, date, [[it.id, r.int(1, 15), it.salesPrice, it.gstRate], ...(r.next() < 0.4 ? [[r.pick(items).id, r.int(1, 5), 60, 0] as [string, number, number, number]] : [])]);
      if (cash) s.payments = [{ id: `cp${k}`, mode: "Cash", date, amount: s.totals.grandTotal, reference: "", notes: "" }];
      bills.push(s);
    } else if (roll < 0.6) {
      const src = bills.filter((b) => b.type === "sales" || b.type === "purchase");
      const b = src.length ? r.pick(src) : undefined;
      if (b) {
        const l = b.lines[0];
        bills.push(bill(b.type === "sales" ? "sales-return" : "purchase-return", b.partyId, date, [[l.itemId, 1, l.rate, l.gstRate]], { againstBillId: b.id }));
      }
    } else if (roll < 0.9) {
      const receipt = r.next() < 0.55;
      const pid = receipt ? r.pick(debtors).id : r.pick(creditors).id;
      const open = bills.filter((b) => b.partyId === pid && b.type === (receipt ? "sales" : "purchase"));
      const allocs: VoucherAllocation[] = open.slice(-r.int(0, 3)).map((b) => ({ docId: b.id, amount: Math.round(b.totals.grandTotal * r.pick([0.25, 0.5, 1])) }));
      const amount = allocs.reduce((s, a) => s + a.amount, 0) + (r.next() < 0.3 ? r.int(100, 3000) : 0);
      if (amount > 0) vouchers.push(voucher(receipt ? "receipt" : "payment", date, pid, amount, allocs, { mode: r.pick(["Cash", "NEFT/RTGS", "UPI"]), accountId: r.pick([SYS.cash, "bnk1", "bnk2"]) }));
    } else if (roll < 0.95) {
      vouchers.push(voucher("contra", date, "", r.int(1, 20) * 1000, [], { counterparty: "ledger", accountId: r.pick(["bnk1", SYS.cash]), toAccountId: "bnk2" }));
    } else {
      const amt = r.int(5, 50) * 100;
      vouchers.push(voucher("journal", date, "", 0, [], { counterparty: "ledger", lines: [{ id: "1", accountId: SYS.drawings, debit: amt, credit: 0 }, { id: "2", accountId: "bnk1", debit: 0, credit: amt }] }));
    }
  }
  return { ...input(bills, vouchers, { items, parties: [...debtors, ...creditors] }), booksBeginDate: BEGIN };
}
