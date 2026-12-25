import { describe, expect, it } from "vitest";
import { comboFromEvent, normalizeCombo, SHORTCUTS, validateCombo, allowedWhileTyping } from "@/constants/shortcuts";
import { effectiveBindings, findConflicts } from "@/lib/store/useShortcutStore";
import { buildOutstanding } from "@/lib/outstanding";
import { buildBooks, accountLedger, type BooksInput } from "@/lib/ledger";
import { balanceSheet, profitAndLoss, trialBalance } from "@/lib/statements";
import { randomWorkload } from "./helpers";
import { SYS } from "@/constants/accounts";

describe("keyboard shortcuts", () => {
  it("default bindings are unique and valid", () => {
    expect(findConflicts({}).size).toBe(0);
    for (const s of SHORTCUTS) expect(validateCombo(s.keys), `${s.id} ${s.keys}`).toBeNull();
  });

  it("builds combos from physical keys, independent of Shift-produced characters", () => {
    expect(comboFromEvent({ code: "KeyP", key: "P", ctrlKey: true, metaKey: false, altKey: false, shiftKey: true })).toBe("Ctrl+Shift+P");
    expect(comboFromEvent({ code: "Digit1", key: "!", ctrlKey: true, metaKey: false, altKey: false, shiftKey: true })).toBe("Ctrl+Shift+1");
    expect(comboFromEvent({ code: "KeyB", key: "b", ctrlKey: false, metaKey: true, altKey: false, shiftKey: false })).toBe("Ctrl+B");
    expect(comboFromEvent({ code: "ShiftLeft", key: "Shift", ctrlKey: false, metaKey: false, altKey: false, shiftKey: true })).toBeNull();
    expect(normalizeCombo("shift+ctrl+p")).toBe("Ctrl+Shift+P");
  });

  it("rejects browser-reserved and typing-unsafe combinations", () => {
    expect(validateCombo("Ctrl+N")).toMatch(/reserved/);
    expect(validateCombo("Ctrl+C")).toMatch(/reserved/);
    expect(validateCombo("K")).toMatch(/typing/);
    expect(validateCombo("Shift+K")).toMatch(/typing/);
    expect(validateCombo("F9")).toBeNull();
    expect(allowedWhileTyping("K")).toBe(false);
    expect(allowedWhileTyping("Ctrl+S")).toBe(true);
    expect(allowedWhileTyping("F4")).toBe(true);
  });

  it("detects conflicts created by custom bindings and supports disabling", () => {
    const overrides = { "nav.dashboard": "Ctrl+B" };
    const c = findConflicts(overrides);
    expect(c.get("nav.dashboard")).toEqual(["vch.sales"]);
    expect(c.get("vch.sales")).toEqual(["nav.dashboard"]);
    const disabled = effectiveBindings({ "vch.sales": "" }).find((b) => b.id === "vch.sales")!;
    expect(disabled.keys).toBe("");
    expect(disabled.default).toBe("Ctrl+B");
  });
});

describe("reports on generated books", () => {
  const m = randomWorkload(11);
  const input: BooksInput = { ...m, accounting: { ...m.accounting, inventoryMethod: "FIFO" } };
  const books = buildBooks(input);

  it("balance sheet profit equals the P&L for the same period, under FIFO too", () => {
    const from = "2026-04-01";
    const bs = balanceSheet(books, "2026-12-14", from);
    const pl = profitAndLoss(books, from, "2026-12-14");
    expect(Math.abs(bs.difference)).toBeLessThan(0.01);
    expect(bs.netProfit).toBeCloseTo(pl.netProfit, 2);
    // Stock in the balance sheet = closing stock of the P&L = stock ledger.
    const stock = bs.assets.find((s) => s.key === "stock")!.amount;
    expect(stock).toBeCloseTo(pl.closingStock, 2);
  });

  it("trial balance for any sub-period tallies", () => {
    const tb = trialBalance(books, "2026-07-01", "2026-09-30");
    expect(tb.totals.closingDr).toBeCloseTo(tb.totals.closingCr, 2);
    expect(tb.totals.debit).toBeCloseTo(tb.totals.credit, 2);
  });

  it("outstanding as on an earlier date ignores later documents and settlements", () => {
    const asOf = "2026-09-30";
    const past = buildOutstanding(m.bills, m.vouchers, m.parties, { booksBeginDate: m.booksBeginDate, asOf });
    for (const d of past.docs.values()) expect(d.date <= asOf).toBe(true);
    for (const d of past.docs.values()) for (const s of d.settlements) expect(s.date <= asOf).toBe(true);
    // Each party's net bill-wise position as on that date equals its ledger balance as on that date.
    for (const p of m.parties) {
      const ledger = accountLedger(books, p.id, undefined, asOf).closing;
      expect(past.positions.get(p.id)?.net ?? 0, p.name).toBeCloseTo(ledger, 2);
    }
  });

  it("cash book running balance ends at the cash ledger closing", () => {
    const cash = accountLedger(books, SYS.cash, m.booksBeginDate, "2026-12-14");
    const last = cash.lines.length ? cash.lines[cash.lines.length - 1].balance : cash.opening;
    expect(last).toBeCloseTo(cash.closing, 2);
  });
});
