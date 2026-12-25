import type { Bill, BillType } from "@/types";
import { inRange, monthKey } from "@/utils/date";
import { isPosted } from "./billing";

export function postedBills(bills: Bill[], types?: BillType[], from?: string, to?: string): Bill[] {
  return bills.filter((b) => isPosted(b) && (!types || types.includes(b.type)) && inRange(b.date, from, to));
}

export interface MonthlyPoint {
  key: string;
  sales: number;
  purchases: number;
  salesReturns: number;
  purchaseReturns: number;
  revenue: number;
  tax: number;
  count: number;
}

/** Monthly aggregates (grand totals) for the given month keys. */
export function monthlySeries(bills: Bill[], months: string[]): MonthlyPoint[] {
  const map = new Map<string, MonthlyPoint>(months.map((k) => [k, { key: k, sales: 0, purchases: 0, salesReturns: 0, purchaseReturns: 0, revenue: 0, tax: 0, count: 0 }]));
  for (const b of bills) {
    if (!isPosted(b)) continue;
    const p = map.get(monthKey(b.date));
    if (!p) continue;
    p.count++;
    const tax = b.totals.cgst + b.totals.sgst + b.totals.igst;
    if (b.type === "sales") { p.sales += b.totals.grandTotal; p.revenue += b.totals.taxable; p.tax += tax; }
    else if (b.type === "purchase") p.purchases += b.totals.grandTotal;
    else if (b.type === "sales-return") { p.salesReturns += b.totals.grandTotal; p.revenue -= b.totals.taxable; }
    else p.purchaseReturns += b.totals.grandTotal;
  }
  return months.map((k) => map.get(k)!);
}

export interface RankedEntry { id: string; name: string; amount: number; qty?: number; count: number }

export function topParties(bills: Bill[], limit = 5): RankedEntry[] {
  const map = new Map<string, RankedEntry>();
  for (const b of bills) {
    const e = map.get(b.partyId) ?? { id: b.partyId, name: b.partyName, amount: 0, count: 0 };
    e.amount += b.totals.grandTotal;
    e.count++;
    map.set(b.partyId, e);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}

export function topItems(bills: Bill[], limit = 5): RankedEntry[] {
  const map = new Map<string, RankedEntry>();
  for (const b of bills) {
    for (const l of b.lines) {
      const e = map.get(l.itemId) ?? { id: l.itemId, name: l.itemName, amount: 0, qty: 0, count: 0 };
      e.amount += (Number(l.qty) || 0) * (Number(l.rate) || 0) - (Number(l.discountAmt) || 0);
      e.qty = (e.qty ?? 0) + (Number(l.qty) || 0);
      e.count++;
      map.set(l.itemId, e);
    }
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}

// Party ledgers and the Profit & Loss account are produced from the double-entry journal:
// see lib/ledger.ts (accountLedger) and lib/statements.ts (profitAndLoss, balanceSheet, trialBalance).
