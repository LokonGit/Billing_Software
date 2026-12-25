import type { Bill, BillLine, InventoryMethod, Item, StockAdjustment } from "@/types";
import { BILL_TYPES } from "@/constants/bills";
import { round2 } from "@/utils/format";
import { calcLine, isPosted } from "./billing";

export type StockStatus = "In Stock" | "Low Stock" | "Out of Stock";
export type MovementKind = "Opening" | "Purchase" | "Sale" | "Sales Return" | "Purchase Return" | "Adjustment";

export interface StockSummary {
  itemId: string;
  opening: number;
  purchased: number;
  sold: number;
  salesReturns: number;
  purchaseReturns: number;
  adjustments: number;
  current: number;
  /** Closing value at cost (FIFO / weighted average), never at selling price. */
  value: number;
  /** Closing value ÷ closing quantity. */
  unitCost: number;
  openingValue: number;
  inwardValue: number;
  outwardValue: number;
  status: StockStatus;
}

/** A stock movement valued at cost. `value` is the signed change in stock value. */
export interface StockMovement {
  id: string;
  itemId: string;
  date: string;
  seq: string;
  kind: MovementKind;
  sourceId: string;
  lineId?: string;
  href?: string;
  reference: string;
  party: string;
  inQty: number;
  outQty: number;
  /** Rate on the document (purchase cost for inwards, selling price for sales). */
  docRate: number;
  /** Cost per unit applied by the valuation method. */
  unitCost: number;
  /** Signed change in stock value (+ inward, − outward). */
  value: number;
  /** Cost of goods moved out (outwards only). */
  cost: number;
  /** Cost correction when an inward covers stock that had gone negative (charged to COGS). */
  variance: number;
  balance: number;
  balanceValue: number;
}

export interface InventoryValuation {
  method: InventoryMethod;
  movements: Map<string, StockMovement[]>;
  /** Valued movement for a bill line, keyed `${billId}:${lineId}`. */
  byLine: Map<string, StockMovement>;
  byAdjustment: Map<string, StockMovement>;
  openingValue: number;
  openingByItem: Map<string, number>;
}

export function stockStatus(current: number, min: number): StockStatus {
  if (current <= 0) return "Out of Stock";
  if (current <= min) return "Low Stock";
  return "In Stock";
}

export function openingRate(item: Item): number {
  const r = Number(item.openingRate);
  return Number.isFinite(r) && item.openingRate !== undefined && item.openingRate !== null ? r : Number(item.purchasePrice) || 0;
}

/**
 * Taxable value of every line of a bill. Matches the bill's stored taxable total exactly,
 * so the stock value booked on a purchase equals the value posted to the ledger.
 */
export function lineTaxables(bill: Bill, companyState?: string): Map<string, number> {
  const interState = Boolean(companyState) && Boolean(bill.placeOfSupply) && bill.placeOfSupply !== companyState;
  const lines = bill.lines.filter((l) => l.itemId || l.itemName);
  const attempt = (inclusive: boolean) => lines.map((l) => calcLine(l, { interState, priceIncludesTax: inclusive }).taxable);
  let values = attempt(false);
  const target = Number(bill.totals?.taxable);
  const sum = (a: number[]) => round2(a.reduce((s, v) => s + v, 0));
  if (Number.isFinite(target) && Math.abs(sum(values) - target) > 0.05) {
    const incl = attempt(true);
    if (Math.abs(sum(incl) - target) < Math.abs(sum(values) - target)) values = incl;
  }
  // Absorb any rounding difference in the largest line so totals reconcile to the paisa.
  if (Number.isFinite(target) && values.length) {
    const diff = round2(target - sum(values));
    if (Math.abs(diff) > 0 && Math.abs(diff) <= Math.max(1, target * 0.01)) {
      let idx = 0;
      values.forEach((v, i) => { if (v > values[idx]) idx = i; });
      values[idx] = round2(values[idx] + diff);
    }
  }
  return new Map(lines.map((l, i) => [l.id, values[i]]));
}

interface RawEvent {
  id: string;
  itemId: string;
  date: string;
  seq: string;
  kind: MovementKind;
  sourceId: string;
  lineId?: string;
  href?: string;
  reference: string;
  party: string;
  qty: number;
  /** Inwards with a known cost (opening, purchase). */
  unitCost?: number;
  docRate: number;
  /** Sales return: original sale line, to bring goods back at the cost they went out at. */
  originKey?: string;
}

const KIND: Record<Bill["type"], MovementKind> = { sales: "Sale", purchase: "Purchase", "sales-return": "Sales Return", "purchase-return": "Purchase Return" };

/**
 * Values every stock movement chronologically using FIFO or weighted average cost.
 * Inwards are taken at purchase cost (taxable value ÷ qty); outwards are released at cost.
 * Goods sold while stock is negative are costed at the last known cost; the difference is
 * trued-up as a cost variance when the next inward arrives.
 */
export function valueInventory(items: Item[], bills: Bill[], adjustments: StockAdjustment[], opts: { method: InventoryMethod; booksBeginDate: string; companyState?: string }): InventoryValuation {
  const events = new Map<string, RawEvent[]>();
  const push = (e: RawEvent) => {
    const list = events.get(e.itemId);
    if (list) list.push(e);
    else events.set(e.itemId, [e]);
  };
  const itemMap = new Map(items.map((i) => [i.id, i]));
  const openingByItem = new Map<string, number>();
  let openingValue = 0;

  for (const item of items) {
    const qty = Number(item.openingStock) || 0;
    const rate = openingRate(item);
    if (qty) {
      push({ id: `open-${item.id}`, itemId: item.id, date: opts.booksBeginDate, seq: "0", kind: "Opening", sourceId: "opening", reference: "Opening stock", party: "—", qty, unitCost: rate, docRate: rate });
    }
    const v = round2(Math.max(qty, 0) * rate);
    openingByItem.set(item.id, v);
    openingValue += v;
  }

  for (const bill of bills) {
    if (!isPosted(bill)) continue;
    const meta = BILL_TYPES[bill.type];
    const taxables = bill.type === "purchase" ? lineTaxables(bill, opts.companyState) : undefined;
    const href = `/bills/${bill.type}/${bill.id}`;
    for (const line of bill.lines) {
      if (!line.itemId || !itemMap.has(line.itemId)) continue;
      const q = Number(line.qty) || 0;
      if (!q) continue;
      const base: RawEvent = {
        id: `${bill.id}:${line.id}`, itemId: line.itemId, date: bill.date, seq: bill.createdAt || bill.date, kind: KIND[bill.type], sourceId: bill.id, lineId: line.id, href,
        reference: bill.number, party: bill.partyName, qty: q * meta.stockEffect, docRate: Number(line.rate) || 0,
      };
      if (bill.type === "purchase") base.unitCost = (taxables?.get(line.id) ?? q * (Number(line.rate) || 0)) / q;
      if (bill.type === "sales-return" && bill.againstBillId) {
        const orig = bills.find((b) => b.id === bill.againstBillId);
        const origLine = orig?.lines.find((l: BillLine) => l.itemId === line.itemId);
        if (origLine) base.originKey = `${orig!.id}:${origLine.id}`;
      }
      push(base);
    }
  }

  for (const adj of adjustments) {
    if (!itemMap.has(adj.itemId) || !adj.quantity) continue;
    push({ id: `adj-${adj.id}`, itemId: adj.itemId, date: adj.date, seq: adj.id, kind: "Adjustment", sourceId: adj.id, reference: adj.reason, party: "—", qty: adj.quantity, docRate: 0 });
  }

  const movements = new Map<string, StockMovement[]>();
  const byLine = new Map<string, StockMovement>();
  const byAdjustment = new Map<string, StockMovement>();

  for (const [itemId, list] of events) {
    const item = itemMap.get(itemId)!;
    list.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "Opening" ? -1 : b.kind === "Opening" ? 1 : 0) || a.seq.localeCompare(b.seq) || a.id.localeCompare(b.id));
    const layers: { qty: number; cost: number }[] = [];
    let deficitQty = 0;
    let deficitValue = 0; // ≤ 0
    let lastCost = openingRate(item);
    let qtyBal = 0;
    let valueBal = 0;
    const out: StockMovement[] = [];

    const layerQty = () => layers.reduce((s, l) => s + l.qty, 0);
    const layerValue = () => layers.reduce((s, l) => s + l.qty * l.cost, 0);
    const currentUnitCost = () => {
      const q = layerQty();
      return q > 0 ? layerValue() / q : lastCost;
    };

    const inward = (q: number, unitCost: number) => {
      let variance = 0;
      let remaining = q;
      if (deficitQty > 0) {
        const cover = Math.min(q, deficitQty);
        const share = deficitValue * (cover / deficitQty);
        variance = cover * unitCost + share; // actual cost − cost already charged
        deficitQty -= cover;
        deficitValue -= share;
        remaining -= cover;
      }
      if (remaining > 0) {
        if (opts.method === "FIFO") layers.push({ qty: remaining, cost: unitCost });
        else {
          const q0 = layerQty();
          const v0 = layerValue();
          layers.length = 0;
          layers.push({ qty: q0 + remaining, cost: (v0 + remaining * unitCost) / (q0 + remaining) });
        }
      }
      return { value: round2(q * unitCost - variance), variance: round2(variance) };
    };

    const outward = (q: number) => {
      let need = q;
      let cost = 0;
      while (need > 1e-9 && layers.length) {
        const l = layers[0];
        const take = Math.min(l.qty, need);
        cost += take * l.cost;
        l.qty -= take;
        need -= take;
        if (l.qty <= 1e-9) layers.shift();
      }
      if (need > 1e-9) {
        cost += need * lastCost;
        deficitQty += need;
        deficitValue -= need * lastCost;
      }
      return round2(cost);
    };

    for (const e of list) {
      let value = 0;
      let cost = 0;
      let variance = 0;
      let unitCost = 0;
      if (e.qty > 0) {
        let rate = e.unitCost;
        if (rate === undefined) {
          const origin = e.originKey ? byLine.get(e.originKey) : undefined;
          rate = origin && origin.outQty ? origin.cost / origin.outQty : currentUnitCost();
        }
        if (e.kind === "Purchase" || e.kind === "Opening") lastCost = rate;
        const r = inward(e.qty, rate);
        value = r.value;
        variance = r.variance;
        unitCost = rate;
      } else {
        cost = outward(-e.qty);
        value = -cost;
        unitCost = cost / -e.qty;
      }
      qtyBal += e.qty;
      valueBal = round2(valueBal + value);
      const m: StockMovement = {
        id: e.id, itemId, date: e.date, seq: e.seq, kind: e.kind, sourceId: e.sourceId, lineId: e.lineId, href: e.href, reference: e.reference, party: e.party,
        inQty: e.qty > 0 ? e.qty : 0, outQty: e.qty < 0 ? -e.qty : 0, docRate: e.docRate, unitCost: round2(unitCost), value, cost, variance,
        balance: qtyBal, balanceValue: valueBal,
      };
      out.push(m);
      if (e.lineId) byLine.set(e.id, m);
      if (e.kind === "Adjustment") byAdjustment.set(e.sourceId, m);
    }
    movements.set(itemId, out);
  }

  return { method: opts.method, movements, byLine, byAdjustment, openingValue: round2(openingValue), openingByItem };
}

/** Stock position of every item as on a date (default: latest), valued at cost. */
export function stockSummaries(items: Item[], valuation: InventoryValuation, asOf?: string, from?: string): Map<string, StockSummary> {
  const map = new Map<string, StockSummary>();
  for (const item of items) {
    const s: StockSummary = {
      itemId: item.id, opening: 0, purchased: 0, sold: 0, salesReturns: 0, purchaseReturns: 0, adjustments: 0, current: 0, value: 0, unitCost: 0,
      openingValue: 0, inwardValue: 0, outwardValue: 0, status: "In Stock",
    };
    for (const m of valuation.movements.get(item.id) ?? []) {
      if (asOf && m.date > asOf) break;
      const before = from ? m.date < from : m.kind === "Opening";
      if (before) {
        s.opening += m.inQty - m.outQty;
        s.openingValue = round2(s.openingValue + m.value);
      } else {
        if (m.kind === "Purchase") s.purchased += m.inQty;
        else if (m.kind === "Sale") s.sold += m.outQty;
        else if (m.kind === "Sales Return") s.salesReturns += m.inQty;
        else if (m.kind === "Purchase Return") s.purchaseReturns += m.outQty;
        else if (m.kind === "Adjustment") s.adjustments += m.inQty - m.outQty;
        else s.opening += m.inQty;
        if (m.value >= 0) s.inwardValue = round2(s.inwardValue + m.value);
        else s.outwardValue = round2(s.outwardValue - m.value);
      }
      s.current = m.balance;
      s.value = m.balanceValue;
    }
    s.unitCost = s.current > 0 ? round2(s.value / s.current) : openingRate(item);
    s.status = stockStatus(s.current, Number(item.minStock) || 0);
    map.set(item.id, s);
  }
  return map;
}

/** Back-compatible helper: live stock for every item (weighted average, books from the earliest date). */
export function computeStock(items: Item[], bills: Bill[], adjustments: StockAdjustment[], method: InventoryMethod = "WAC", booksBeginDate = "1900-01-01"): Map<string, StockSummary> {
  return stockSummaries(items, valueInventory(items, bills, adjustments, { method, booksBeginDate }));
}

/** Movements of one item with running quantity and value (item ledger). */
export function stockMovements(item: Item, valuation: InventoryValuation): StockMovement[] {
  return valuation.movements.get(item.id) ?? [];
}
