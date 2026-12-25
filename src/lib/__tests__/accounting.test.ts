import { describe, expect, it } from "vitest";
import type { BankAccount, Bill, BillLine, BillType, Item, LedgerAccount, Party, Voucher, VoucherAllocation } from "@/types";
import { SYS, SYSTEM_LEDGERS } from "@/constants/accounts";
import { calcTotals } from "@/lib/billing";
import { stockSummaries } from "@/lib/inventory";
import { accountBalance, accountLedger, buildBooks, type BooksInput } from "@/lib/ledger";
import { A, ABC, BEGIN, bill, input, item, party, randomWorkload, voucher, XYZ } from "./helpers";
import { balanceSheet, profitAndLoss, trialBalance } from "@/lib/statements";

function expectBalanced(i: BooksInput) {
  const books = buildBooks(i);
  expect(books.unbalanced).toHaveLength(0);
  const tb = trialBalance(books, undefined, "2099-12-31");
  expect(tb.totals.debit).toBeCloseTo(tb.totals.credit, 2);
  expect(tb.totals.closingDr).toBeCloseTo(tb.totals.closingCr, 2);
  const bs = balanceSheet(books, "2099-12-31", BEGIN);
  expect(bs.difference).toBeCloseTo(0, 2);
  // Party ledger (journal) and bill-wise outstanding are the same numbers.
  for (const p of i.parties) expect(accountBalance(books, p.id).closing).toBeCloseTo(books.outstanding.positions.get(p.id)?.net ?? 0, 2);
  // Stock ledger equals the valuation of all items.
  const value = [...stockSummaries(i.items, books.valuation).values()].reduce((s, x) => s + x.value, 0);
  expect(accountBalance(books, SYS.stock).closing).toBeCloseTo(value, 2);
  return books;
}

describe("end-to-end accounting workflow (purchase → payment → sale → receipt)", () => {
  const purchase = bill("purchase", "abc", "2026-05-01", [["A", 100, 1000]]);
  const payment = voucher("payment", "2026-05-05", "abc", 40000, [{ docId: purchase.id, amount: 40000 }]);
  const sale = bill("sales", "xyz", "2026-05-10", [["A", 50, 1400]]);
  const receipt = voucher("receipt", "2026-05-15", "xyz", 30000, [{ docId: sale.id, amount: 30000 }]);

  it("step 1: credit purchase increases stock and creditor", () => {
    const b = expectBalanced(input([purchase], []));
    expect(accountBalance(b, SYS.stock).closing).toBe(100000);
    expect(accountBalance(b, "abc").closing).toBe(-100000);
    expect(b.outstanding.docs.get(purchase.id)!.outstanding).toBe(100000);
  });

  it("step 2: payment reduces bank and purchase outstanding", () => {
    const b = expectBalanced(input([purchase], [payment]));
    expect(accountBalance(b, "bnk1").closing).toBe(60000);
    expect(b.outstanding.docs.get(purchase.id)!.outstanding).toBe(60000);
    expect(accountBalance(b, "abc").closing).toBe(-60000);
  });

  it("step 3: sale releases stock at cost and books revenue", () => {
    const b = expectBalanced(input([purchase, sale], [payment]));
    expect(accountBalance(b, SYS.stock).closing).toBe(50000);
    expect(accountBalance(b, SYS.cogs).closing).toBe(50000);
    expect(accountBalance(b, SYS.sales).closing).toBe(-70000);
    expect(accountBalance(b, "xyz").closing).toBe(70000);
  });

  it("step 4: receipt increases bank and reduces sales outstanding; all statements agree", () => {
    const b = expectBalanced(input([purchase, sale], [payment, receipt]));
    expect(accountBalance(b, "bnk1").closing).toBe(90000);
    expect(b.outstanding.docs.get(sale.id)!.outstanding).toBe(40000);
    const pl = profitAndLoss(b, BEGIN, "2027-03-31");
    expect(pl.netSales).toBe(70000);
    expect(pl.cogs).toBe(50000);
    expect(pl.grossProfit).toBe(20000);
    expect(pl.netProfit).toBe(20000);
    expect(pl.openingStock + pl.netPurchases - pl.closingStock).toBe(pl.cogs);
    const bs = balanceSheet(b, "2027-03-31", BEGIN);
    expect(bs.totalAssets).toBe(180000); // stock 50k + debtor 40k + bank 90k
    expect(bs.totalLiabilities).toBe(180000); // capital 100k + profit 20k + creditor 60k
    const ledger = accountLedger(b, "xyz");
    expect(ledger.lines.map((l) => [l.debit, l.credit])).toEqual([[70000, 0], [0, 30000]]);
  });
});

describe("settlements and edge cases", () => {
  it("multiple partial payments against one bill", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 10, 1000]]);
    const v1 = voucher("payment", "2026-05-02", "abc", 3000, [{ docId: p.id, amount: 3000 }]);
    const v2 = voucher("payment", "2026-05-03", "abc", 2500, [{ docId: p.id, amount: 2500 }]);
    const b = expectBalanced(input([p], [v1, v2]));
    const doc = b.outstanding.docs.get(p.id)!;
    expect(doc.settled).toBe(5500);
    expect(doc.outstanding).toBe(4500);
    expect(doc.settlements).toHaveLength(2);
  });

  it("one receipt allocated across several bills, remainder kept as advance", () => {
    const s1 = bill("sales", "xyz", "2026-05-01", [["A", 1, 40000]]);
    const s2 = bill("sales", "xyz", "2026-05-02", [["A", 1, 30000]]);
    const s3 = bill("sales", "xyz", "2026-05-03", [["A", 1, 20000]]);
    const p = bill("purchase", "abc", "2026-04-20", [["A", 10, 1000]]);
    const r0 = voucher("receipt", "2026-05-04", "xyz", 10000, [{ docId: s1.id, amount: 10000 }]);
    const r = voucher("receipt", "2026-05-20", "xyz", 40000, [{ docId: s1.id, amount: 30000 }, { docId: s2.id, amount: 5000 }]);
    const b = expectBalanced(input([p, s1, s2, s3], [r0, r]));
    expect(b.outstanding.docs.get(s1.id)!.outstanding).toBe(0);
    expect(b.outstanding.docs.get(s2.id)!.outstanding).toBe(25000);
    expect(b.outstanding.docs.get(s3.id)!.outstanding).toBe(20000);
    const pos = b.outstanding.positions.get("xyz")!;
    expect(pos.advanceReceived).toBe(5000);
    expect(pos.net).toBe(40000); // 25k + 20k − 5k advance
  });

  it("advance payment to a creditor and overpayment beyond a bill", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 5, 1000]]);
    const adv = voucher("payment", "2026-04-15", "abc", 8000);
    const over = voucher("payment", "2026-05-05", "abc", 7000, [{ docId: p.id, amount: 9999 }]);
    const b = expectBalanced(input([p], [adv, over]));
    expect(b.outstanding.docs.get(p.id)!.outstanding).toBe(0);
    expect(b.outstanding.positions.get("abc")!.advancePaid).toBe(10000); // 8000 + (7000 − 5000)
    expect(accountBalance(b, "abc").closing).toBe(10000);
    const bs = balanceSheet(b, "2099-12-31", BEGIN);
    expect(bs.assets.find((s) => s.key === "advances-to")?.amount).toBe(10000);
  });

  it("cancelled vouchers and bills drop out of every figure", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 5, 1000]], { status: "Cancelled" });
    const v = voucher("payment", "2026-05-02", "abc", 1000, [], { status: "Cancelled" });
    const b = expectBalanced(input([p], [v]));
    expect(accountBalance(b, SYS.stock).closing).toBe(0);
    expect(accountBalance(b, "bnk1").closing).toBe(100000);
    expect(b.outstanding.docs.has(p.id)).toBe(false);
  });

  it("editing a bill re-derives postings (no stale ledger data)", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 5, 1000]]);
    const edited = bill("purchase", "abc", "2026-05-01", [["A", 7, 1000]], { id: p.id, number: p.number });
    const b1 = expectBalanced(input([p], []));
    const b2 = expectBalanced(input([edited], []));
    expect(accountBalance(b1, "abc").closing).toBe(-5000);
    expect(accountBalance(b2, "abc").closing).toBe(-7000);
    expect(accountBalance(b2, SYS.stock).closing).toBe(7000);
  });

  it("cash sale (money received with the bill) and multiple transactions on one date", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 10, 1000]]);
    const s = bill("sales", "xyz", "2026-05-01", [["A", 2, 1500]], { payments: [{ id: "x", mode: "Cash", date: "2026-05-01", amount: 3000, reference: "", notes: "" }] });
    const c = voucher("contra", "2026-05-01", "", 2000, [], { counterparty: "ledger", accountId: SYS.cash, toAccountId: "bnk2" });
    const b = expectBalanced(input([p, s], [c]));
    expect(accountBalance(b, SYS.cash).closing).toBe(1000);
    expect(accountBalance(b, "bnk2").closing).toBe(2000);
    expect(b.outstanding.docs.get(s.id)!.outstanding).toBe(0);
    expect(accountBalance(b, SYS.cogs).closing).toBe(2000);
  });

  it("GST is split into output/input ledgers and the books still balance", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 10, 1000, 18]]);
    const s = bill("sales", "xyz", "2026-05-02", [["A", 4, 1500, 18]]);
    const b = expectBalanced(input([p, s], []));
    expect(accountBalance(b, SYS.inputCgst).closing).toBe(900);
    expect(accountBalance(b, SYS.outputSgst).closing).toBe(-540);
    expect(accountBalance(b, SYS.stock).closing).toBe(6000); // stock at taxable cost, never incl. GST
  });

  it("credit note adjusted against the invoice restores stock at original cost", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 10, 1000]]);
    const s = bill("sales", "xyz", "2026-05-02", [["A", 4, 1500]]);
    const sr = bill("sales-return", "xyz", "2026-05-03", [["A", 1, 1500]], { againstBillId: s.id });
    const b = expectBalanced(input([p, s, sr], []));
    expect(b.outstanding.docs.get(s.id)!.outstanding).toBe(4500);
    expect(b.outstanding.docs.get(sr.id)!.outstanding).toBe(0);
    expect(accountBalance(b, SYS.stock).closing).toBe(7000);
    expect(accountBalance(b, SYS.cogs).closing).toBe(3000);
  });

  it("debit note reduces the creditor and stock", () => {
    const p = bill("purchase", "abc", "2026-05-01", [["A", 10, 1000]]);
    const pr = bill("purchase-return", "abc", "2026-05-03", [["A", 2, 1000]], { againstBillId: p.id });
    const b = expectBalanced(input([p, pr], []));
    expect(b.outstanding.docs.get(p.id)!.outstanding).toBe(8000);
    expect(accountBalance(b, SYS.stock).closing).toBe(8000);
  });

  it("FIFO and weighted average value the same movements differently, both at cost", () => {
    const p1 = bill("purchase", "abc", "2026-05-01", [["A", 10, 100]]);
    const p2 = bill("purchase", "abc", "2026-05-02", [["A", 10, 200]]);
    const s = bill("sales", "xyz", "2026-05-03", [["A", 10, 500]]);
    const wac = expectBalanced(input([p1, p2, s], []));
    const fifo = expectBalanced(input([p1, p2, s], [], { accounting: { booksBeginDate: BEGIN, inventoryMethod: "FIFO", modeAccounts: {} } }));
    expect(accountBalance(wac, SYS.cogs).closing).toBe(1500);
    expect(accountBalance(fifo, SYS.cogs).closing).toBe(1000);
    expect(accountBalance(fifo, SYS.stock).closing).toBe(2000);
  });

  it("selling before the stock arrives is trued-up when the purchase is booked", () => {
    const s = bill("sales", "xyz", "2026-05-01", [["A", 5, 1500]]);
    const p = bill("purchase", "abc", "2026-05-02", [["A", 10, 1200]]);
    const b = expectBalanced(input([s, p], []));
    expect(accountBalance(b, SYS.stock).closing).toBe(6000);
    expect(accountBalance(b, SYS.cogs).closing).toBe(6000);
  });

  it("opening balances are introduced against capital", () => {
    const parties = [party("abc", "ABC", "Creditor", -25000), party("xyz", "XYZ", "Debtor", 12000)];
    const b = expectBalanced(input([], [], { parties, items: [item("A", 1000, 1400, 5)] }));
    expect(accountBalance(b, SYS.capital).closing).toBe(-(100000 + 12000 - 25000 + 5000));
    expect(b.outstanding.docs.get("opening:xyz")!.outstanding).toBe(12000);
  });

  it("journal and ledger-mode payment vouchers post to the right ledgers", () => {
    const ledgers = [...SYSTEM_LEDGERS, { id: "rent", name: "Rent", group: "indirect-expenses", openingBalance: 0, description: "", status: "Active", createdAt: "" } as LedgerAccount];
    const pay = voucher("payment", "2026-05-01", "", 12000, [], { counterparty: "ledger", lines: [{ id: "1", accountId: "rent", debit: 12000, credit: 0 }] });
    const jv = voucher("journal", "2026-05-02", "", 0, [], { counterparty: "ledger", lines: [{ id: "1", accountId: SYS.drawings, debit: 500, credit: 0 }, { id: "2", accountId: SYS.cash, debit: 0, credit: 500 }] });
    const b = expectBalanced(input([], [pay, jv], { ledgers }));
    expect(accountBalance(b, "rent").closing).toBe(12000);
    expect(profitAndLoss(b, BEGIN, "2027-03-31").netProfit).toBe(-12000);
    expect(accountBalance(b, SYS.cash).closing).toBe(-500);
  });
});

describe("randomly generated books", () => {
  it.each([1, 7, 42])("seed %i: balanced journal, tallied trial balance, balanced balance sheet, statements agree", (seed) => {
    const w = randomWorkload(seed);
    const b = expectBalanced(w);
    const pl = profitAndLoss(b, w.booksBeginDate, "2027-03-31");
    const bs = balanceSheet(b, "2027-03-31", w.booksBeginDate);
    expect(bs.netProfit).toBeCloseTo(pl.netProfit, 2);
    expect(pl.openingStock + pl.netPurchases - pl.closingStock).toBeCloseTo(pl.cogs, 2);
    expect(w.vouchers.some((v) => v.allocations.length > 1)).toBe(true);
  });
});
