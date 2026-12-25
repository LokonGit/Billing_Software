import type { GroupId, Posting } from "@/types";
import { ACCOUNT_GROUPS, GROUP_MAP, SYS } from "@/constants/accounts";
import { addDays } from "@/utils/date";
import { round2 } from "@/utils/format";
import { accountBalance, rootGroup, type AccountInfo, type Books } from "./ledger";

/**
 * Financial statements derived from the centralised journal. Nothing here is stored or
 * forced: the Balance Sheet balances because every journal entry balances.
 */

const isPL = (g: GroupId) => GROUP_MAP.get(g)?.statement === "PL";

function sumWhere(postings: Posting[], pred: (p: Posting) => boolean): number {
  let s = 0;
  for (const p of postings) if (pred(p)) s += p.debit - p.credit;
  return round2(s);
}

// ---------------------------------------------------------------------------
// Trial Balance
// ---------------------------------------------------------------------------

export interface TrialBalanceRow {
  account: string;
  name: string;
  group: GroupId;
  groupName: string;
  href: string;
  opening: number;
  debit: number;
  credit: number;
  closing: number;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  totals: { openingDr: number; openingCr: number; debit: number; credit: number; closingDr: number; closingCr: number };
  /** Profit/loss of earlier periods brought forward (P&L ledgers start the period at zero). */
  plBroughtForward: number;
}

export function trialBalance(books: Books, from: string | undefined, to: string, showZero = false): TrialBalance {
  const rows: TrialBalanceRow[] = [];
  let plBroughtForward = 0;
  for (const [id, info] of books.accounts) {
    const b = accountBalance(books, id, from, to);
    let opening = b.opening;
    if (isPL(info.group)) {
      plBroughtForward = round2(plBroughtForward + opening);
      opening = 0;
    }
    const closing = round2(opening + b.debit - b.credit);
    if (!showZero && !opening && !b.debit && !b.credit) continue;
    rows.push({ account: id, name: info.name, group: info.group, groupName: GROUP_MAP.get(info.group)?.name ?? info.group, href: info.href, opening, debit: b.debit, credit: b.credit, closing });
  }
  if (plBroughtForward) {
    rows.push({ account: "pl-bf", name: "Profit & Loss A/c (brought forward)", group: "capital", groupName: "Capital Account", href: "/reports/profit-loss", opening: plBroughtForward, debit: 0, credit: 0, closing: plBroughtForward });
  }
  const order = new Map(ACCOUNT_GROUPS.map((g, i) => [g.id, i]));
  rows.sort((a, b) => (order.get(a.group)! - order.get(b.group)!) || a.name.localeCompare(b.name));
  const t = { openingDr: 0, openingCr: 0, debit: 0, credit: 0, closingDr: 0, closingCr: 0 };
  for (const r of rows) {
    if (r.opening > 0) t.openingDr += r.opening;
    else t.openingCr -= r.opening;
    t.debit += r.debit;
    t.credit += r.credit;
    if (r.closing > 0) t.closingDr += r.closing;
    else t.closingCr -= r.closing;
  }
  for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] = round2(t[k]);
  return { rows, totals: t, plBroughtForward };
}

// ---------------------------------------------------------------------------
// Profit & Loss (Trading and Profit & Loss Account)
// ---------------------------------------------------------------------------

export interface StatementLine {
  key: string;
  label: string;
  amount: number;
  href?: string;
  /** Indented breakdown lines (shown inside the column, not added again). */
  detail?: StatementLine[];
  note?: string;
  emphasis?: boolean;
}

export interface ProfitLoss {
  from: string;
  to: string;
  sales: number;
  salesReturns: number;
  netSales: number;
  openingStock: number;
  purchases: number;
  purchaseReturns: number;
  netPurchases: number;
  closingStock: number;
  cogs: number;
  directExpenses: StatementLine[];
  directIncomes: StatementLine[];
  indirectExpenses: StatementLine[];
  indirectIncomes: StatementLine[];
  grossProfit: number;
  totalIndirectExpenses: number;
  totalIndirectIncomes: number;
  netProfit: number;
  trading: { debit: StatementLine[]; credit: StatementLine[]; total: number };
  pl: { debit: StatementLine[]; credit: StatementLine[]; total: number };
}

function ledgerLines(books: Books, groups: GroupId[], from: string, to: string, sign: 1 | -1, exclude: string[] = []): StatementLine[] {
  const out: StatementLine[] = [];
  for (const [id, info] of books.accounts) {
    if (!groups.includes(info.group) || exclude.includes(id)) continue;
    const b = accountBalance(books, id, from, to);
    const amt = round2(sign * (b.debit - b.credit));
    if (amt) out.push({ key: id, label: info.name, amount: amt, href: info.href });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

const total = (lines: StatementLine[]) => round2(lines.reduce((s, l) => s + l.amount, 0));

export function profitAndLoss(books: Books, from: string, to: string): ProfitLoss {
  const stockPost = books.byAccount.get(SYS.stock) ?? [];
  const openingStock = sumWhere(stockPost, (p) => p.date <= to && (p.date < from || p.kind === "Opening"));
  const closingStock = sumWhere(stockPost, (p) => p.date <= to);
  const cogs = accountBalance(books, SYS.cogs, from, to);
  const cogsAmount = round2(cogs.debit - cogs.credit);

  const salesLedger = accountBalance(books, SYS.sales, from, to);
  const returnsLedger = accountBalance(books, SYS.salesReturns, from, to);
  const otherSales = ledgerLines(books, ["sales"], from, to, -1, [SYS.sales, SYS.salesReturns]);
  const sales = round2(salesLedger.credit - salesLedger.debit + total(otherSales));
  const salesReturns = round2(returnsLedger.debit - returnsLedger.credit);
  const netSales = round2(sales - salesReturns);

  // Purchases implied by the stock & COGS ledgers: COGS = Opening + Net Purchases − Closing.
  const netPurchases = round2(cogsAmount + closingStock - openingStock);
  let purchases = 0;
  let purchaseReturns = 0;
  for (const e of books.journal) {
    if (e.date < from || e.date > to) continue;
    if (e.kind === "Purchase") purchases += e.postings.filter((p) => p.account === SYS.stock || p.account === SYS.cogs).reduce((s, p) => s + p.debit - p.credit, 0);
    if (e.kind === "Debit Note") purchaseReturns -= e.postings.filter((p) => p.account === SYS.stock || p.account === SYS.cogs).reduce((s, p) => s + p.debit - p.credit, 0);
  }
  purchases = round2(purchases);
  purchaseReturns = round2(purchaseReturns);

  const directExpenses = ledgerLines(books, ["direct-expenses", "purchase"], from, to, 1, [SYS.cogs]);
  const directIncomes = ledgerLines(books, ["direct-income"], from, to, -1);
  const indirectExpenses = ledgerLines(books, ["indirect-expenses"], from, to, 1);
  const indirectIncomes = ledgerLines(books, ["indirect-income"], from, to, -1);

  const grossProfit = round2(netSales + total(directIncomes) - cogsAmount - total(directExpenses));
  const totalIndirectExpenses = total(indirectExpenses);
  const totalIndirectIncomes = total(indirectIncomes);
  const netProfit = round2(grossProfit + totalIndirectIncomes - totalIndirectExpenses);

  const purchaseOther = round2(netPurchases - (purchases - purchaseReturns));
  const tradingDebit: StatementLine[] = [
    { key: "opening-stock", label: "Opening Stock", amount: openingStock, href: "/reports/stock" },
    {
      key: "purchases", label: "Purchases (net)", amount: netPurchases, href: "/reports/purchase",
      detail: [
        { key: "p", label: "Purchases", amount: purchases },
        { key: "pr", label: "Less: Purchase Returns", amount: -purchaseReturns },
        ...(Math.abs(purchaseOther) > 0.005 ? [{ key: "adj", label: "Stock adjustments & cost variances", amount: purchaseOther, href: `/reports/ledger?account=${SYS.cogs}` }] : []),
      ],
    },
    ...directExpenses,
  ];
  const tradingCredit: StatementLine[] = [
    { key: "sales", label: "Sales Accounts", amount: netSales, href: "/reports/sales", detail: [{ key: "s", label: "Sales", amount: sales }, { key: "sr", label: "Less: Sales Returns", amount: -salesReturns }] },
    ...directIncomes,
    { key: "closing-stock", label: "Closing Stock", amount: closingStock, href: "/reports/stock" },
  ];
  if (grossProfit >= 0) tradingDebit.push({ key: "gp", label: "Gross Profit c/o", amount: grossProfit, emphasis: true });
  else tradingCredit.push({ key: "gl", label: "Gross Loss c/o", amount: -grossProfit, emphasis: true });
  const tradingTotal = Math.max(total(tradingDebit), total(tradingCredit));

  const plDebit: StatementLine[] = [...(grossProfit < 0 ? [{ key: "gl-bf", label: "Gross Loss b/f", amount: -grossProfit }] : []), ...indirectExpenses];
  const plCredit: StatementLine[] = [...(grossProfit >= 0 ? [{ key: "gp-bf", label: "Gross Profit b/f", amount: grossProfit }] : []), ...indirectIncomes];
  if (netProfit >= 0) plDebit.push({ key: "np", label: "Net Profit", amount: netProfit, emphasis: true });
  else plCredit.push({ key: "nl", label: "Net Loss", amount: -netProfit, emphasis: true });
  const plTotal = Math.max(total(plDebit), total(plCredit));

  return {
    from, to, sales, salesReturns, netSales, openingStock, purchases, purchaseReturns, netPurchases, closingStock, cogs: cogsAmount,
    directExpenses, directIncomes, indirectExpenses, indirectIncomes, grossProfit, totalIndirectExpenses, totalIndirectIncomes, netProfit,
    trading: { debit: tradingDebit, credit: tradingCredit, total: tradingTotal },
    pl: { debit: plDebit, credit: plCredit, total: plTotal },
  };
}

// ---------------------------------------------------------------------------
// Balance Sheet
// ---------------------------------------------------------------------------

export interface BalanceSheetSection {
  key: string;
  label: string;
  amount: number;
  lines: StatementLine[];
}

export interface BalanceSheet {
  asOf: string;
  fyStart: string;
  liabilities: BalanceSheetSection[];
  assets: BalanceSheetSection[];
  totalLiabilities: number;
  totalAssets: number;
  difference: number;
  netProfit: number;
  plOpening: number;
  /** Bill-wise check figures. */
  salesOutstanding: number;
  purchaseOutstanding: number;
}

function balancesAt(books: Books, asOf: string) {
  const map = new Map<string, number>();
  for (const [id] of books.accounts) {
    const b = accountBalance(books, id, undefined, asOf).closing;
    if (b) map.set(id, b);
  }
  return map;
}

export function balanceSheet(books: Books, asOf: string, fyStart: string): BalanceSheet {
  const bal = balancesAt(books, asOf);
  const info = (id: string) => books.accounts.get(id) as AccountInfo;
  const line = (id: string, amount: number, label?: string): StatementLine => ({ key: id, label: label ?? info(id).name, amount: round2(amount), href: info(id).href });

  // Profit & Loss: earlier periods brought forward + current period.
  let plOpening = 0;
  let netProfit = 0;
  const plAccounts = [...books.accounts.values()].filter((a) => isPL(a.group)).map((a) => a.id);
  for (const id of plAccounts) {
    const b = accountBalance(books, id, fyStart, asOf);
    plOpening -= b.opening;
    netProfit -= b.debit - b.credit;
  }
  plOpening = round2(plOpening);
  netProfit = round2(netProfit);

  const L: Record<string, StatementLine[]> = { capital: [], loans: [], creditors: [], advancesFrom: [], duties: [], provisions: [], otherPayables: [] };
  const A: Record<string, StatementLine[]> = { fixed: [], investments: [], stock: [], debtors: [], advancesTo: [], cash: [], bank: [], loansAdv: [], otherReceivables: [], dutiesAsset: [] };
  let dutiesNet = 0;
  const dutyLines: StatementLine[] = [];

  for (const [id, amount] of bal) {
    const a = info(id);
    if (!a || isPL(a.group)) continue;
    if (a.kind === "party") {
      // Classified by actual balance: Dr = receivable, Cr = payable.
      if (amount > 0) (a.partyType === "Creditor" ? A.advancesTo : A.debtors).push(line(id, amount));
      else (a.partyType === "Debtor" ? L.advancesFrom : L.creditors).push(line(id, -amount));
      continue;
    }
    if (a.kind === "bank" || a.kind === "cash") {
      if (amount >= 0) (a.kind === "cash" ? A.cash : A.bank).push(line(id, amount));
      else L.loans.push(line(id, -amount, `${a.name} (overdrawn)`));
      continue;
    }
    switch (a.group) {
      case "capital": L.capital.push(line(id, -amount, id === SYS.drawings ? "Less: Drawings" : a.name)); break;
      case "loans": L.loans.push(line(id, -amount)); break;
      case "duties-taxes": dutiesNet += amount; dutyLines.push(line(id, -amount)); break;
      case "provisions": L.provisions.push(line(id, -amount)); break;
      case "current-liabilities": case "sundry-creditors": L.otherPayables.push(line(id, -amount)); break;
      case "fixed-assets": A.fixed.push(line(id, amount)); break;
      case "investments": A.investments.push(line(id, amount)); break;
      case "stock": A.stock.push(line(id, amount, "Closing Stock (at cost)")); break;
      case "loans-advances": A.loansAdv.push(line(id, amount)); break;
      case "sundry-debtors": case "current-assets": A.otherReceivables.push(line(id, amount)); break;
      default: (GROUP_MAP.get(rootGroup(a.group))?.side === "Dr" ? A.otherReceivables : L.otherPayables).push(line(id, rootGroup(a.group) === "current-assets" ? amount : -amount));
    }
  }
  dutiesNet = round2(dutiesNet);
  if (dutiesNet < 0) L.duties.push({ key: "gst-payable", label: "GST Payable (net)", amount: -dutiesNet, href: "/reports/trial-balance", detail: dutyLines });
  else if (dutiesNet > 0) A.dutiesAsset.push({ key: "gst-credit", label: "GST Input Credit (net)", amount: dutiesNet, href: "/reports/trial-balance", detail: dutyLines.map((d) => ({ ...d, amount: -d.amount })) });

  L.capital.push({ key: "pl-opening", label: "Profit & Loss A/c – Opening Balance", amount: plOpening, href: "/reports/profit-loss" });
  L.capital.push({ key: "pl-current", label: `${netProfit >= 0 ? "Add: Net Profit" : "Less: Net Loss"} for the period`, amount: netProfit, href: "/reports/profit-loss", emphasis: true });

  const sorted = (l: StatementLine[]) => l.filter((x) => Math.abs(x.amount) > 0.004 || x.key.startsWith("pl-")).sort((a, b) => b.amount - a.amount);
  const sec = (key: string, label: string, lines: StatementLine[]): BalanceSheetSection => ({ key, label, lines: sorted(lines), amount: total(lines) });

  const salesOutstanding = round2([...books.outstanding.docs.values()].filter((d) => d.side === "receivable" && d.date <= asOf).reduce((s, d) => s + d.outstanding, 0));
  const purchaseOutstanding = round2([...books.outstanding.docs.values()].filter((d) => d.side === "payable" && d.date <= asOf).reduce((s, d) => s + d.outstanding, 0));

  const capitalOrder = (l: StatementLine[]) => {
    const owner = l.filter((x) => !x.key.startsWith("pl-") && x.key !== SYS.drawings);
    const drawings = l.filter((x) => x.key === SYS.drawings);
    const pl = l.filter((x) => x.key.startsWith("pl-"));
    return [...owner, ...drawings, ...pl];
  };

  const liabilities = [
    { key: "capital", label: "Capital Account", lines: capitalOrder(L.capital.filter((x) => Math.abs(x.amount) > 0.004 || x.key.startsWith("pl-"))), amount: total(L.capital) },
    sec("loans", "Loans (Liability)", L.loans),
    sec("creditors", "Sundry Creditors", L.creditors),
    sec("advances-from", "Advances from Debtors", L.advancesFrom),
    sec("duties", "Duties & Taxes", L.duties),
    sec("provisions", "Provisions", L.provisions),
    sec("other-payables", "Other Payables", L.otherPayables),
  ].filter((s) => s.lines.length);
  const assets = [
    sec("fixed", "Fixed Assets", A.fixed),
    sec("investments", "Investments", A.investments),
    sec("stock", "Stock-in-Hand", A.stock),
    sec("debtors", "Sundry Debtors", A.debtors),
    sec("advances-to", "Advances to Creditors", A.advancesTo),
    sec("cash", "Cash-in-Hand", A.cash),
    sec("bank", "Bank Accounts", A.bank),
    sec("loans-adv", "Loans & Advances", A.loansAdv),
    sec("duties-asset", "Duties & Taxes (Recoverable)", A.dutiesAsset),
    sec("other-receivables", "Other Receivables", A.otherReceivables),
  ].filter((s) => s.lines.length);

  const totalLiabilities = round2(liabilities.reduce((s, x) => s + x.amount, 0));
  const totalAssets = round2(assets.reduce((s, x) => s + x.amount, 0));
  return { asOf, fyStart, liabilities, assets, totalLiabilities, totalAssets, difference: round2(totalAssets - totalLiabilities), netProfit, plOpening, salesOutstanding, purchaseOutstanding };
}

/** Balance Sheet as at the day before the financial year (opening position). */
export function openingBalanceSheet(books: Books, fyStart: string, prevFyStart: string): BalanceSheet {
  return balanceSheet(books, addDays(fyStart, -1), prevFyStart);
}
