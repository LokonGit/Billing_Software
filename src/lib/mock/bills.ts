import type { BankAccount, Bill, BillLine, BillType, Item, LedgerAccount, Party, Payment, StockAdjustment, Voucher, VoucherAllocation, VoucherLine, VoucherType } from "@/types";
import { BILL_TYPES } from "@/constants/bills";
import { DEFAULT_USER_LEDGERS, SYS, SYSTEM_LEDGERS } from "@/constants/accounts";
import { addDays, parseISO, todayISO, toISODate } from "@/utils/date";
import { round2 } from "@/utils/format";
import { calcTotals, deriveStatus } from "../billing";
import { MOCK_ITEMS, MOCK_PARTIES } from "./masters";
import { seeded } from "./random";

const PREFIX: Record<BillType, string> = { sales: "INV-", purchase: "PUR-", "sales-return": "SR-", "purchase-return": "PR-" };
const VPREFIX: Record<VoucherType, string> = { receipt: "RV-", payment: "PV-", contra: "CV-", journal: "JV-" };
const COMPANY_STATE = "Maharashtra";

export const MOCK_BANK_ACCOUNTS = (): BankAccount[] => [
  {
    id: "bnk-hdfc", name: "HDFC Bank – Current A/c", bankName: "HDFC Bank", accountHolder: "Apex Distribution Pvt. Ltd.", accountNumber: "50200012345678",
    ifsc: "HDFC0000123", branch: "Swargate, Pune", type: "Current", openingBalance: 1250000, status: "Active", isDefault: true, createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "bnk-icici", name: "ICICI Bank – Current A/c", bankName: "ICICI Bank", accountHolder: "Apex Distribution Pvt. Ltd.", accountNumber: "002705014567",
    ifsc: "ICIC0000027", branch: "FC Road, Pune", type: "Current", openingBalance: 600000, status: "Active", createdAt: "2026-01-01T00:00:00.000Z",
  },
];

/** Chart of accounts for the demo company: system + common ledgers + fixed assets, loan and deposit with opening balances. */
export const MOCK_LEDGERS = (): LedgerAccount[] => {
  const extra = (id: string, name: string, group: LedgerAccount["group"], openingBalance: number, description = ""): LedgerAccount => ({ id, name, group, openingBalance, description, status: "Active", createdAt: "2026-01-01T00:00:00.000Z" });
  return [
    ...SYSTEM_LEDGERS.map((l) => (l.id === SYS.cash ? { ...l, openingBalance: 60000 } : l)),
    ...DEFAULT_USER_LEDGERS,
    extra("led-depreciation", "Depreciation", "indirect-expenses", 0, "Depreciation on fixed assets"),
    extra("led-furniture", "Furniture & Fixtures", "fixed-assets", 240000),
    extra("led-computers", "Computers & Equipment", "fixed-assets", 165000),
    extra("led-vehicle", "Delivery Vehicle", "fixed-assets", 480000),
    extra("led-loan-hdfc", "HDFC Business Loan", "loans", -500000, "Term loan @ 10.5% p.a."),
    extra("led-rent-deposit", "Rent Deposit – Godown", "loans-advances", 150000),
    extra("led-outstanding-exp", "Outstanding Expenses", "provisions", 0),
  ];
};

const SUPPLIER_BY_CATEGORY: Record<string, string[]> = {
  "Printer Consumables": ["pty013", "pty014"],
  "Computer Peripherals": ["pty014", "pty013"],
  "Paper Products": ["pty015"],
  Stationery: ["pty017", "pty005"],
  Electricals: ["pty016", "pty020"],
  Networking: ["pty018"],
  Housekeeping: ["pty019", "pty005"],
};

function address(p: Party) {
  return [p.address1, p.address2, p.area, `${p.city} - ${p.pin}`, p.state].filter(Boolean).join(", ");
}

export interface MockBooks {
  bills: Bill[];
  counters: Record<BillType, number>;
  vouchers: Voucher[];
  voucherCounters: Record<VoucherType, number>;
  adjustments: StockAdjustment[];
  banks: BankAccount[];
  ledgers: LedgerAccount[];
  booksBeginDate: string;
}

const cache = new Map<string, MockBooks>();

/** First day of the month, 11 months before the anchor – the demo books start here. */
export function mockBooksBeginDate(anchor = todayISO()): string {
  const end = parseISO(anchor);
  return toISODate(new Date(end.getFullYear(), end.getMonth() - 11, 1));
}

/**
 * Generates a year of internally consistent demo books: purchases replenish stock before it
 * runs out, debtors settle invoices through receipt vouchers (bill-wise, partly and in advance),
 * creditors are paid through payment vouchers, expenses, contras and journals are recorded.
 * Deterministic for a given anchor date.
 */
export function generateMockBooks(anchor = todayISO(), parties: Party[] = MOCK_PARTIES, items: Item[] = MOCK_ITEMS): MockBooks {
  const key = anchor;
  const hit = cache.get(key);
  if (hit) return hit;
  const rng = seeded(20260417);
  const begin = mockBooksBeginDate(anchor);
  const bills: Bill[] = [];
  const vouchers: Voucher[] = [];
  const counters: Record<BillType, number> = { sales: 0, purchase: 0, "sales-return": 0, "purchase-return": 0 };
  const vcounters: Record<VoucherType, number> = { receipt: 0, payment: 0, contra: 0, journal: 0 };
  const partyMap = new Map(parties.map((p) => [p.id, p]));
  const customers = parties.filter((p) => p.type !== "Creditor" && p.status === "Active");
  const active = items.filter((i) => i.status === "Active");
  const stock = new Map(items.map((i) => [i.id, Number(i.openingStock) || 0]));
  const timeOnDate = new Map<string, number>();
  const stamp = (date: string) => {
    const n = (timeOnDate.get(date) ?? 0) + 1;
    timeOnDate.set(date, n);
    const mins = 9 * 60 + n * 6;
    return `${date}T${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}:00.000Z`;
  };
  let cashIn = 0;
  let cashOut = 0;

  const makeBill = (type: BillType, date: string, party: Party, lines: BillLine[], opts: { cashSale?: boolean; againstBillId?: string; charges?: number } = {}): Bill => {
    counters[type]++;
    const interState = party.state !== COMPANY_STATE;
    const charges = opts.charges ?? 0;
    const draft = calcTotals(lines, charges, [], { interState, priceIncludesTax: false, roundOff: "nearest" });
    const payments: Payment[] = [];
    if (opts.cashSale) {
      const mode = rng.chance(0.55) ? "Cash" : "UPI";
      payments.push({ id: `pay-${type}-${counters[type]}`, mode, accountId: mode === "Cash" ? SYS.cash : "bnk-icici", date, amount: draft.grandTotal, reference: mode === "UPI" ? `UPI${rng.int(100000000, 999999999)}` : "", notes: "Paid at counter" });
      if (mode === "Cash") cashIn += draft.grandTotal;
    }
    const totals = calcTotals(lines, charges, payments, { interState, priceIncludesTax: false, roundOff: "nearest" });
    const created = stamp(date);
    const bill: Bill = {
      id: `bil${String(bills.length + 1).padStart(4, "0")}`, type,
      number: `${PREFIX[type]}${String(counters[type]).padStart(4, "0")}`,
      date, dueDate: type === "sales" || type === "purchase" ? addDays(date, party.creditDays || 30) : date,
      partyId: party.id, partyName: party.name, partyGstin: party.gstin, partyPhone: party.mobile,
      billingAddress: address(party), shippingAddress: address(party), state: party.state, pin: party.pin, placeOfSupply: party.state,
      supplierInvoiceNo: type.startsWith("purchase") ? `${party.name.slice(0, 3).toUpperCase()}/${rng.int(1000, 9999)}` : "",
      referenceNo: "", againstBillId: opts.againstBillId,
      extra: type === "sales" ? { salesperson: rng.pick(["Rohit Kulkarni", "Sneha Patil", "Aman Verma"]), vehicleNo: "" } : {},
      lines, additionalCharges: charges, chargesLabel: "Freight & Packing", notes: "",
      payments, totals, status: deriveStatus(totals, false), createdAt: created, updatedAt: created,
    };
    bills.push(bill);
    return bill;
  };

  const line = (bi: number, i: number, item: Item, qty: number, rate: number, discountPct = 0): BillLine => ({
    id: `ln${bi}-${i}`, itemId: item.id, itemName: item.name, itemCode: item.code, description: "", hsn: item.hsn, qty, unit: item.unit, rate,
    discountPct, discountAmt: Math.round(qty * rate * discountPct) / 100, gstRate: item.gstRate,
  });

  // ---- Plan sales and purchase dates month by month, then process chronologically ----
  type Plan = { date: string; kind: "purchase-round" | "sale" | "sales-return" | "purchase-return" };
  const plans: Plan[] = [];
  const end = parseISO(anchor);
  for (let m = 11; m >= 0; m--) {
    const ms = new Date(end.getFullYear(), end.getMonth() - m, 1);
    const days = new Date(ms.getFullYear(), ms.getMonth() + 1, 0).getDate();
    const last = m === 0 ? end.getDate() : days;
    const d = (day: number) => toISODate(new Date(ms.getFullYear(), ms.getMonth(), Math.min(day, last)));
    plans.push({ date: d(1), kind: "purchase-round" });
    if (last >= 10) plans.push({ date: d(10), kind: "purchase-round" });
    if (last >= 20) plans.push({ date: d(20), kind: "purchase-round" });
    const growth = 1 + (11 - m) * 0.05;
    const n = Math.max(1, Math.round((24 + rng.int(0, 6)) * growth * (last / days)));
    for (let i = 0; i < n; i++) plans.push({ date: d(rng.int(1, last)), kind: "sale" });
    if (rng.chance(0.5) && last > 10) plans.push({ date: d(rng.int(8, last)), kind: "sales-return" });
    if (rng.chance(0.35) && last > 12) plans.push({ date: d(rng.int(10, last)), kind: "purchase-return" });
  }
  plans.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "purchase-round" ? -1 : b.kind === "purchase-round" ? 1 : 0));

  for (const plan of plans) {
    if (plan.date > anchor) continue;
    if (plan.kind === "purchase-round") {
      const bySupplier = new Map<string, { item: Item; qty: number }[]>();
      for (const item of active) {
        const reorder = Math.max(2, Number(item.minStock) * 2);
        const cur = stock.get(item.id) ?? 0;
        if (cur > reorder) continue;
        const target = Math.round(Math.max(Number(item.openingStock) || 0, Number(item.minStock) * 4) * 1.6);
        const qty = Math.max(1, Math.round(target - cur));
        const suppliers = SUPPLIER_BY_CATEGORY[item.category] ?? ["pty014"];
        const sid = suppliers[rng.int(0, suppliers.length - 1)];
        const list = bySupplier.get(sid) ?? [];
        list.push({ item, qty });
        bySupplier.set(sid, list);
      }
      for (const [sid, list] of bySupplier) {
        const supplier = partyMap.get(sid)!;
        const date = addDays(plan.date, rng.int(0, 3)) > anchor ? plan.date : addDays(plan.date, rng.int(0, 3));
        const bi = bills.length;
        const lines = list.slice(0, 6).map((x, i) => line(bi, i, x.item, x.qty, x.item.purchasePrice));
        for (const x of list.slice(0, 6)) stock.set(x.item.id, (stock.get(x.item.id) ?? 0) + x.qty);
        makeBill("purchase", date, supplier, lines, { charges: rng.chance(0.3) ? rng.pick([500, 750, 1200]) : 0 });
      }
      continue;
    }
    if (plan.kind === "sale") {
      const cashSale = rng.chance(0.15);
      const customer = rng.pick(customers);
      const bi = bills.length;
      const lines: BillLine[] = [];
      const used = new Set<string>();
      const count = rng.int(1, 4);
      for (let k = 0; k < 12 && lines.length < count; k++) {
        const item = rng.pick(active);
        const avail = stock.get(item.id) ?? 0;
        if (used.has(item.id) || avail <= 0) continue;
        used.add(item.id);
        const bulky = item.purchasePrice < 500;
        const want = bulky ? rng.int(10, 45) : rng.int(2, 7);
        const qty = Math.min(want, Math.max(1, Math.floor(avail * 0.6)));
        stock.set(item.id, avail - qty);
        lines.push(line(bi, lines.length, item, qty, item.salesPrice, rng.chance(0.25) ? rng.pick([2, 5]) : 0));
      }
      if (!lines.length) continue;
      makeBill("sales", plan.date, customer, lines, { cashSale, charges: !cashSale && rng.chance(0.2) ? rng.pick([150, 250, 400]) : 0 });
      continue;
    }
    if (plan.kind === "sales-return") {
      const candidates = bills.filter((b) => b.type === "sales" && b.date <= plan.date && b.date >= addDays(plan.date, -40) && !b.payments.length);
      if (!candidates.length) continue;
      const orig = rng.pick(candidates);
      const ol = orig.lines[0];
      const qty = Math.max(1, Math.min(Number(ol.qty), rng.int(1, 3)));
      const item = items.find((i) => i.id === ol.itemId)!;
      stock.set(item.id, (stock.get(item.id) ?? 0) + qty);
      const b = makeBill("sales-return", plan.date, partyMap.get(orig.partyId)!, [line(bills.length, 0, item, qty, Number(ol.rate))], { againstBillId: orig.id });
      b.referenceNo = orig.number;
      b.notes = "Goods returned – damaged in transit";
      continue;
    }
    const candidates = bills.filter((b) => b.type === "purchase" && b.date <= plan.date && b.date >= addDays(plan.date, -30));
    if (!candidates.length) continue;
    const orig = rng.pick(candidates);
    const ol = orig.lines[0];
    const item = items.find((i) => i.id === ol.itemId)!;
    const avail = stock.get(item.id) ?? 0;
    const qty = Math.min(avail, Math.max(1, Math.round(Number(ol.qty) * 0.1)));
    if (qty <= 0) continue;
    stock.set(item.id, avail - qty);
    const b = makeBill("purchase-return", plan.date, partyMap.get(orig.partyId)!, [line(bills.length, 0, item, qty, Number(ol.rate))], { againstBillId: orig.id });
    b.referenceNo = orig.number;
    b.notes = "Short-shelf-life / defective goods returned";
  }

  // ---- Vouchers ----
  const pushVoucher = (type: VoucherType, date: string, v: Partial<Voucher>): Voucher => {
    vcounters[type]++;
    const created = stamp(date);
    const voucher: Voucher = {
      id: `vch${String(vouchers.length + 1).padStart(4, "0")}`, type, number: `${VPREFIX[type]}${String(vcounters[type]).padStart(4, "0")}`, date, status: "Posted",
      counterparty: "party", partyId: "", partyName: "", amount: 0, mode: "NEFT/RTGS", accountId: "bnk-hdfc", toAccountId: "", reference: "", instrumentNo: "", instrumentDate: "",
      allocations: [], lines: [], narration: "", createdAt: created, updatedAt: created, ...v,
    };
    vouchers.push(voucher);
    return voucher;
  };

  // Approximate bank positions net of the fixed monthly outgoings booked below (rent, salaries, EMI, GST from HDFC).
  const bankBal = { hdfc: 650000 - 1750000, icici: 225000 - 110000 };
  // Bill-wise settlement: debtors pay through receipts, creditors are paid through payments.
  const settle = (party: Party, side: "receivable" | "payable") => {
    const isRec = side === "receivable";
    const docs = bills
      .filter((b) => b.partyId === party.id && ((isRec && b.type === "sales") || (!isRec && b.type === "purchase")) && !b.payments.length)
      .map((b) => ({ id: b.id, date: b.date, due: b.dueDate, outstanding: b.totals.grandTotal }));
    const notes = bills.filter((b) => b.partyId === party.id && b.againstBillId && ((isRec && b.type === "sales-return") || (!isRec && b.type === "purchase-return")));
    for (const n of notes) {
      const d = docs.find((x) => x.id === n.againstBillId);
      if (d) d.outstanding = round2(d.outstanding - n.totals.grandTotal);
    }
    const ob = Number(party.openingBalance) || 0;
    if ((isRec && ob > 0) || (!isRec && ob < 0)) docs.unshift({ id: `opening:${party.id}`, date: begin, due: begin, outstanding: Math.abs(ob) });
    if (!docs.length) return;
    let cursor = addDays(docs[0].date, rng.int(15, 28));
    const cycle = isRec ? [22, 38] : [26, 40];
    while (cursor <= anchor) {
      const due = docs.filter((d) => d.outstanding > 0.5 && d.date <= cursor && addDays(d.due, isRec ? rng.int(-5, 12) : rng.int(-8, 3)) <= cursor);
      if (due.length) {
        const allocations: VoucherAllocation[] = [];
        let amount = 0;
        due.forEach((d, i) => {
          const partial = i === due.length - 1 && rng.chance(0.25);
          const amt = partial ? Math.round(d.outstanding * rng.pick([0.4, 0.5, 0.6])) : d.outstanding;
          allocations.push({ docId: d.id, amount: amt });
          d.outstanding = round2(d.outstanding - amt);
          amount += amt;
        });
        let advance = 0;
        if (isRec && rng.chance(0.08)) advance = rng.pick([5000, 10000, 15000]);
        const mode = isRec ? rng.pick(["NEFT/RTGS", "NEFT/RTGS", "Cheque", "UPI", "Cash"]) : rng.pick(["NEFT/RTGS", "NEFT/RTGS", "Cheque"]);
        // Keep both banks funded: money comes into the lower balance and goes out of the higher one.
        const rich = bankBal.hdfc >= bankBal.icici ? "bnk-hdfc" : "bnk-icici";
        const poor = rich === "bnk-hdfc" ? "bnk-icici" : "bnk-hdfc";
        const accountId = mode === "Cash" ? SYS.cash : mode === "UPI" ? "bnk-icici" : isRec ? poor : rich;
        if (accountId !== SYS.cash) bankBal[accountId === "bnk-hdfc" ? "hdfc" : "icici"] += isRec ? amount + advance : -(amount + advance);
        const total = round2(amount + advance);
        if (mode === "Cash") (isRec ? (cashIn += total) : (cashOut += total));
        pushVoucher(isRec ? "receipt" : "payment", cursor, {
          partyId: party.id, partyName: party.name, amount: total, mode, accountId, allocations,
          instrumentNo: mode === "Cheque" ? String(rng.int(100000, 999999)) : mode === "NEFT/RTGS" ? `${isRec ? "HDFCR" : "HDFCN"}${rng.int(10000000, 99999999)}` : mode === "UPI" ? `UPI${rng.int(100000000, 999999999)}` : "",
          instrumentDate: mode === "Cheque" ? cursor : "",
          narration: `${isRec ? "Received from" : "Paid to"} ${party.name} against ${allocations.length} bill${allocations.length > 1 ? "s" : ""}${advance ? ` and ${advance} on account` : ""}`,
        });
      }
      cursor = addDays(cursor, rng.int(cycle[0], cycle[1]));
    }
  };
  for (const p of parties) {
    if (p.type !== "Creditor" && p.id !== "pty002") settle(p, "receivable");
    if (p.type !== "Debtor") settle(p, "payable");
  }

  // Monthly expenses, loan EMI, GST, petty cash and cash deposits.
  const gstByMonth = new Map<string, { cgst: number; sgst: number; igst: number }>();
  for (const b of bills) {
    const k = b.date.slice(0, 7);
    const g = gstByMonth.get(k) ?? { cgst: 0, sgst: 0, igst: 0 };
    const sign = b.type === "sales" || b.type === "purchase-return" ? 1 : -1;
    g.cgst += sign * b.totals.cgst;
    g.sgst += sign * b.totals.sgst;
    g.igst += sign * b.totals.igst;
    gstByMonth.set(k, g);
  }
  for (let m = 11; m >= 0; m--) {
    const ms = new Date(end.getFullYear(), end.getMonth() - m, 1);
    const days = new Date(ms.getFullYear(), ms.getMonth() + 1, 0).getDate();
    const d = (day: number) => toISODate(new Date(ms.getFullYear(), ms.getMonth(), Math.min(day, days)));
    const ledgerPay = (date: string, lines: [string, number, string?][], mode: string, accountId: string, narration: string) => {
      if (date > anchor) return;
      const vl: VoucherLine[] = lines.map(([accountId, amt, n], i) => ({ id: `vl${vouchers.length}-${i}`, accountId, debit: amt, credit: 0, narration: n ?? "" }));
      const amount = round2(lines.reduce((s, l) => s + l[1], 0));
      if (accountId === SYS.cash) cashOut += amount;
      pushVoucher("payment", date, { counterparty: "ledger", amount, mode, accountId, lines: vl, narration, instrumentNo: mode === "NEFT/RTGS" ? `HDFCN${rng.int(10000000, 99999999)}` : "" });
    };
    const monthName = ms.toLocaleString("en-IN", { month: "long", year: "numeric" });
    if (m < 11 && rng.chance(0.9)) {
      // petty cash withdrawal
      if (d(2) <= anchor) pushVoucher("contra", d(2), { counterparty: "ledger", amount: 15000, mode: "Cash", accountId: "bnk-hdfc", toAccountId: SYS.cash, narration: "Cash withdrawn for office use", instrumentNo: String(rng.int(100000, 999999)) });
      cashIn += d(2) <= anchor ? 15000 : 0;
    }
    ledgerPay(d(5), [["led-rent", 32000]], "NEFT/RTGS", "bnk-hdfc", `Office & godown rent for ${monthName}`);
    ledgerPay(d(7), [["led-loan-hdfc", 13250, "Principal"], ["led-interest-paid", rng.int(3500, 4300), "Interest"]], "NEFT/RTGS", "bnk-hdfc", `Loan EMI – ${monthName}`);
    ledgerPay(d(10), [["led-power", rng.int(5200, 8600)]], "UPI", "bnk-icici", `MSEDCL electricity bill – ${monthName}`);
    ledgerPay(d(12), [["led-phone", 2360]], "UPI", "bnk-icici", "Airtel broadband & mobile");
    ledgerPay(d(rng.int(13, 22)), [["led-office", rng.int(1800, 4200)], ["led-conveyance", rng.int(1200, 3200)]], "Cash", SYS.cash, "Office & conveyance expenses");
    ledgerPay(d(rng.int(8, 25)), [["led-cartage", rng.int(800, 2400)]], "Cash", SYS.cash, "Cartage & loading charges");
    ledgerPay(d(28), [["led-bankchg", rng.int(180, 590)]], "NEFT/RTGS", "bnk-hdfc", "Bank charges");
    ledgerPay(d(days), [["led-salary", 62000]], "NEFT/RTGS", "bnk-hdfc", `Salaries for ${monthName}`);
    const prevKey = toISODate(new Date(ms.getFullYear(), ms.getMonth() - 1, 1)).slice(0, 7);
    const g = gstByMonth.get(prevKey);
    if (g) {
      const gl: [string, number, string?][] = [];
      if (g.cgst > 1) gl.push([SYS.outputCgst, round2(g.cgst), "CGST"]);
      if (g.sgst > 1) gl.push([SYS.outputSgst, round2(g.sgst), "SGST"]);
      if (g.igst > 1) gl.push([SYS.outputIgst, round2(g.igst), "IGST"]);
      if (gl.length) ledgerPay(d(20), gl, "NEFT/RTGS", "bnk-hdfc", `GST paid for ${new Date(ms.getFullYear(), ms.getMonth() - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" })} (GSTR-3B)`);
    }
    if (m === 6 && d(18) <= anchor) {
      pushVoucher("payment", d(18), { counterparty: "ledger", amount: 25000, mode: "NEFT/RTGS", accountId: "bnk-hdfc", lines: [{ id: "vl-dr", accountId: SYS.drawings, debit: 25000, credit: 0 }], narration: "Drawings by proprietor" });
    }
    if (m === 4 && d(9) <= anchor) {
      pushVoucher("payment", d(9), { counterparty: "ledger", amount: 58500, mode: "NEFT/RTGS", accountId: "bnk-hdfc", lines: [{ id: "vl-fa", accountId: "led-computers", debit: 58500, credit: 0, narration: "2 laptops for accounts team" }], narration: "Purchase of laptops (capital expenditure)" });
    }
    // Year-end depreciation journal on 31 March.
    if (ms.getMonth() === 2 && d(31) <= anchor) {
      pushVoucher("journal", d(31), {
        counterparty: "ledger", amount: 0, mode: "", accountId: "",
        lines: [
          { id: "j1", accountId: "led-depreciation", debit: 108000, credit: 0 },
          { id: "j2", accountId: "led-furniture", debit: 0, credit: 24000, narration: "@10%" },
          { id: "j3", accountId: "led-vehicle", debit: 0, credit: 72000, narration: "@15%" },
          { id: "j4", accountId: "led-computers", debit: 0, credit: 12000, narration: "@ WDV" },
        ],
        narration: "Depreciation for the year on fixed assets",
      });
    }
  }

  // One sales bill kept as draft so the draft workflow is visible.
  const draftCustomer = customers[1];
  const draftItem = active.find((i) => (stock.get(i.id) ?? 0) > 5) ?? active[0];
  const draft = makeBill("sales", anchor, draftCustomer, [line(bills.length, 0, draftItem, 2, draftItem.salesPrice)]);
  draft.status = "Draft";

  bills.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  rebalanceTreasury(bills, vouchers, pushVoucher);
  vouchers.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  // Number vouchers chronologically within each type.
  const seqs: Record<VoucherType, number> = { receipt: 0, payment: 0, contra: 0, journal: 0 };
  for (const v of vouchers) v.number = `${VPREFIX[v.type]}${String(++seqs[v.type]).padStart(4, "0")}`;
  Object.assign(vcounters, seqs);
  const result: MockBooks = {
    bills, counters, vouchers, voucherCounters: vcounters, adjustments: generateMockAdjustments(anchor), banks: MOCK_BANK_ACCOUNTS(), ledgers: MOCK_LEDGERS(), booksBeginDate: begin,
  };
  cache.set(key, result);
  return result;
}

/**
 * Walks every cash/bank movement in date order (as a treasurer would) so the demo books never
 * show an overdrawn account: bank receipts go to the account with the lower balance, bank
 * payments leave from the higher one, cash is withdrawn before it runs out and surplus cash
 * is deposited at day end. Transfers are ordinary Contra vouchers.
 */
function rebalanceTreasury(bills: Bill[], vouchers: Voucher[], pushVoucher: (type: VoucherType, date: string, v: Partial<Voucher>) => Voucher) {
  type Ev = { date: string; at: string; apply: () => void };
  const bal: Record<string, number> = { [SYS.cash]: 60000 };
  for (const bank of MOCK_BANK_ACCOUNTS()) bal[bank.id] = bank.openingBalance;
  const BANKS = ["bnk-hdfc", "bnk-icici"];
  const CASH_FLOOR = 8000;
  const CASH_CAP = 90000;
  const BANK_FLOOR = 40000;
  const minus = (iso: string) => new Date(Date.parse(iso) - 1000).toISOString();
  const richer = () => (bal["bnk-hdfc"] >= bal["bnk-icici"] ? "bnk-hdfc" : "bnk-icici");
  const poorer = () => (richer() === "bnk-hdfc" ? "bnk-icici" : "bnk-hdfc");
  const added: { type: VoucherType; date: string; v: Partial<Voucher> }[] = [];
  const contra = (date: string, at: string, from: string, to: string, amount: number, narration: string) => {
    bal[from] -= amount;
    bal[to] += amount;
    added.push({ type: "contra", date, v: { counterparty: "ledger", amount, mode: from === SYS.cash || to === SYS.cash ? "Cash" : "NEFT/RTGS", accountId: from, toAccountId: to, narration, createdAt: at, updatedAt: at } });
  };
  /** Ensures `account` can pay `amount` at time `at`. */
  const fund = (date: string, at: string, account: string, amount: number) => {
    if (account === SYS.cash) {
      if (bal[SYS.cash] - amount >= CASH_FLOOR) return;
      const need = Math.ceil((amount - bal[SYS.cash] + 30000) / 5000) * 5000;
      contra(date, minus(at), richer(), SYS.cash, need, "Cash withdrawn from bank for payments");
      return;
    }
    if (bal[account] - amount >= BANK_FLOOR) return;
    const other = BANKS.find((b) => b !== account)!;
    const need = Math.ceil((amount - bal[account] + 150000) / 10000) * 10000;
    const spare = Math.floor((bal[other] - BANK_FLOOR) / 10000) * 10000;
    if (spare > 0) contra(date, minus(at), other, account, Math.min(need, spare), `Fund transfer to ${account === "bnk-hdfc" ? "HDFC" : "ICICI"} Bank`);
  };

  const events: Ev[] = [];
  for (const b of bills) {
    if (b.status === "Draft" || b.status === "Cancelled") continue;
    const inflow = b.type === "sales" || b.type === "purchase-return";
    for (const p of b.payments) {
      events.push({ date: p.date, at: b.createdAt, apply: () => {
        if (!p.accountId) p.accountId = p.mode === "Cash" ? SYS.cash : inflow ? poorer() : richer();
        const acc = p.accountId;
        if (!inflow) fund(p.date, b.createdAt, acc, p.amount);
        bal[acc] += inflow ? p.amount : -p.amount;
      } });
    }
  }
  for (const v of vouchers) {
    const flexible = v.counterparty === "party" && (v.mode === "NEFT/RTGS" || v.mode === "Cheque");
    if (v.type === "receipt") {
      events.push({ date: v.date, at: v.createdAt, apply: () => { if (flexible || !v.accountId) v.accountId = v.mode === "Cash" ? SYS.cash : poorer(); bal[v.accountId] += v.amount; } });
    } else if (v.type === "payment") {
      events.push({ date: v.date, at: v.createdAt, apply: () => { if (flexible || !v.accountId) v.accountId = v.mode === "Cash" ? SYS.cash : richer(); fund(v.date, v.createdAt, v.accountId, v.amount); bal[v.accountId] -= v.amount; } });
    } else if (v.type === "contra") {
      events.push({ date: v.date, at: v.createdAt, apply: () => { fund(v.date, v.createdAt, v.accountId, v.amount); bal[v.accountId] -= v.amount; bal[v.toAccountId] += v.amount; } });
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  for (let i = 0; i < events.length; i++) {
    events[i].apply();
    const day = events[i].date;
    if (events[i + 1]?.date !== day && bal[SYS.cash] > CASH_CAP) {
      const amount = Math.floor((bal[SYS.cash] - 40000) / 1000) * 1000;
      contra(day, `${day}T19:30:00.000Z`, SYS.cash, poorer(), amount, "Surplus cash deposited into bank");
    }
  }
  for (const a of added) pushVoucher(a.type, a.date, a.v);
}

/** Back-compatible: bills and counters of the demo books. */
export function generateMockBills(anchor = todayISO()): { bills: Bill[]; counters: Record<BillType, number> } {
  const b = generateMockBooks(anchor);
  return { bills: b.bills, counters: b.counters };
}

export function generateMockAdjustments(anchor = todayISO()): StockAdjustment[] {
  return [
    { id: "adj1", itemId: "itm011", date: addDays(anchor, -95), quantity: -6, reason: "Damaged in transit (water)" },
    { id: "adj2", itemId: "itm022", date: addDays(anchor, -60), quantity: -12, reason: "Breakage – physical count" },
    { id: "adj3", itemId: "itm013", date: addDays(anchor, -30), quantity: 20, reason: "Physical verification surplus" },
    { id: "adj4", itemId: "itm001", date: addDays(anchor, -12), quantity: -2, reason: "Sample issued to customer" },
  ];
}

export { BILL_TYPES };
