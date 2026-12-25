import type { AccountGroup, GroupId, LedgerAccount, VoucherType } from "@/types";

/** Chart of account groups (Indian accounting convention, Schedule III / Tally-style grouping). */
export const ACCOUNT_GROUPS: AccountGroup[] = [
  { id: "capital", name: "Capital Account", nature: "Equity", statement: "BS", side: "Cr", description: "Owner's capital, additions and drawings" },
  { id: "loans", name: "Loans (Liability)", nature: "Liability", statement: "BS", side: "Cr", description: "Secured / unsecured borrowings, bank OD" },
  { id: "current-liabilities", name: "Current Liabilities", nature: "Liability", statement: "BS", side: "Cr", description: "Payables due within a year" },
  { id: "sundry-creditors", name: "Sundry Creditors", nature: "Liability", statement: "BS", parent: "current-liabilities", side: "Cr", description: "Amounts owed to purchase parties" },
  { id: "duties-taxes", name: "Duties & Taxes", nature: "Liability", statement: "BS", parent: "current-liabilities", side: "Cr", description: "GST output / input ledgers" },
  { id: "provisions", name: "Provisions", nature: "Liability", statement: "BS", parent: "current-liabilities", side: "Cr", description: "Outstanding expenses and provisions" },
  { id: "fixed-assets", name: "Fixed Assets", nature: "Asset", statement: "BS", side: "Dr", description: "Furniture, equipment, vehicles" },
  { id: "investments", name: "Investments", nature: "Asset", statement: "BS", side: "Dr", description: "Long-term investments" },
  { id: "current-assets", name: "Current Assets", nature: "Asset", statement: "BS", side: "Dr", description: "Assets realisable within a year" },
  { id: "stock", name: "Stock-in-Hand", nature: "Asset", statement: "BS", parent: "current-assets", side: "Dr", description: "Inventory valued at cost" },
  { id: "sundry-debtors", name: "Sundry Debtors", nature: "Asset", statement: "BS", parent: "current-assets", side: "Dr", description: "Amounts receivable from sales parties" },
  { id: "cash", name: "Cash-in-Hand", nature: "Asset", statement: "BS", parent: "current-assets", side: "Dr", description: "Cash balance" },
  { id: "bank", name: "Bank Accounts", nature: "Asset", statement: "BS", parent: "current-assets", side: "Dr", description: "Balances with banks" },
  { id: "loans-advances", name: "Loans & Advances (Asset)", nature: "Asset", statement: "BS", parent: "current-assets", side: "Dr", description: "Deposits, advances paid" },
  { id: "sales", name: "Sales Accounts", nature: "Income", statement: "PL", section: "trading", side: "Cr", description: "Revenue from sale of goods" },
  { id: "direct-income", name: "Direct Incomes", nature: "Income", statement: "PL", section: "trading", side: "Cr", description: "Incomes directly related to trading" },
  { id: "indirect-income", name: "Indirect Incomes", nature: "Income", statement: "PL", section: "pl", side: "Cr", description: "Interest, discounts and other income" },
  { id: "purchase", name: "Purchase Accounts", nature: "Expense", statement: "PL", section: "trading", side: "Dr", description: "Purchases charged directly to P&L" },
  { id: "direct-expenses", name: "Direct Expenses", nature: "Expense", statement: "PL", section: "trading", side: "Dr", description: "Cost of goods sold, freight inward, wages" },
  { id: "indirect-expenses", name: "Indirect Expenses", nature: "Expense", statement: "PL", section: "pl", side: "Dr", description: "Administrative & selling expenses" },
];

export const GROUP_MAP = new Map<GroupId, AccountGroup>(ACCOUNT_GROUPS.map((g) => [g.id, g]));

/** Groups a user may create ledgers under (debtors, creditors, cash and bank come from their own masters). */
export const USER_LEDGER_GROUPS: GroupId[] = [
  "capital", "loans", "current-liabilities", "provisions", "duties-taxes", "fixed-assets", "investments", "current-assets",
  "loans-advances", "direct-income", "indirect-income", "purchase", "direct-expenses", "indirect-expenses",
];

/** Ledger ids used by automatic postings. */
export const SYS = {
  capital: "capital",
  drawings: "drawings",
  cash: "cash",
  stock: "stock",
  sales: "sales",
  salesReturns: "sales-returns",
  cogs: "cogs",
  freightInward: "freight-inward",
  freightRecovered: "freight-recovered",
  roundOff: "round-off",
  outputCgst: "output-cgst",
  outputSgst: "output-sgst",
  outputIgst: "output-igst",
  inputCgst: "input-cgst",
  inputSgst: "input-sgst",
  inputIgst: "input-igst",
} as const;

const created = "2026-01-01T00:00:00.000Z";
const sys = (id: string, name: string, group: GroupId, description: string): LedgerAccount => ({ id, name, group, openingBalance: 0, system: true, description, status: "Active", createdAt: created });
const usr = (id: string, name: string, group: GroupId, description = "", openingBalance = 0): LedgerAccount => ({ id, name, group, openingBalance, description, status: "Active", createdAt: created });

export const SYSTEM_LEDGERS: LedgerAccount[] = [
  sys(SYS.capital, "Capital Account", "capital", "Owner's capital. Opening balances of all ledgers are introduced through this account."),
  sys(SYS.drawings, "Drawings", "capital", "Withdrawals by the proprietor"),
  sys(SYS.cash, "Cash-in-Hand", "cash", "Main cash account"),
  sys(SYS.stock, "Stock-in-Hand", "stock", "Inventory at cost (FIFO / weighted average)"),
  sys(SYS.sales, "Sales Account", "sales", "Taxable value of goods sold"),
  sys(SYS.salesReturns, "Sales Returns", "sales", "Goods returned by debtors (credit notes)"),
  sys(SYS.cogs, "Cost of Goods Sold", "direct-expenses", "Purchase cost of goods sold, stock adjustments and cost variances"),
  sys(SYS.freightInward, "Freight Inward", "direct-expenses", "Freight & packing charged on purchases"),
  sys(SYS.freightRecovered, "Freight & Packing Recovered", "direct-income", "Freight & packing charged to debtors on sales"),
  sys(SYS.roundOff, "Round Off", "indirect-expenses", "Rounding differences on bills"),
  sys(SYS.outputCgst, "Output CGST", "duties-taxes", "CGST collected on sales"),
  sys(SYS.outputSgst, "Output SGST", "duties-taxes", "SGST collected on sales"),
  sys(SYS.outputIgst, "Output IGST", "duties-taxes", "IGST collected on inter-state sales"),
  sys(SYS.inputCgst, "Input CGST", "duties-taxes", "CGST paid on purchases (input tax credit)"),
  sys(SYS.inputSgst, "Input SGST", "duties-taxes", "SGST paid on purchases (input tax credit)"),
  sys(SYS.inputIgst, "Input IGST", "duties-taxes", "IGST paid on inter-state purchases"),
];

/** Common ledgers created with every new company (no balances). */
export const DEFAULT_USER_LEDGERS: LedgerAccount[] = [
  usr("led-salary", "Salaries & Wages", "indirect-expenses"),
  usr("led-rent", "Rent – Office & Godown", "indirect-expenses"),
  usr("led-power", "Electricity Charges", "indirect-expenses"),
  usr("led-phone", "Telephone & Internet", "indirect-expenses"),
  usr("led-office", "Office Expenses", "indirect-expenses"),
  usr("led-conveyance", "Conveyance & Travelling", "indirect-expenses"),
  usr("led-bankchg", "Bank Charges", "indirect-expenses"),
  usr("led-interest-paid", "Interest on Loan", "indirect-expenses"),
  usr("led-discount-allowed", "Discount Allowed", "indirect-expenses"),
  usr("led-discount-recd", "Discount Received", "indirect-income"),
  usr("led-interest-recd", "Interest Received", "indirect-income"),
  usr("led-cartage", "Cartage & Loading", "direct-expenses"),
];

export const DEFAULT_VOUCHER_PREFIXES: Record<VoucherType, string> = { receipt: "RV-", payment: "PV-", contra: "CV-", journal: "JV-" };

export const VOUCHER_TYPES: Record<VoucherType, { type: VoucherType; label: string; plural: string; short: string; description: string }> = {
  receipt: { type: "receipt", label: "Receipt Voucher", plural: "Receipt Vouchers", short: "Receipt", description: "Money received from debtors or other ledgers" },
  payment: { type: "payment", label: "Payment Voucher", plural: "Payment Vouchers", short: "Payment", description: "Money paid to creditors or for expenses" },
  contra: { type: "contra", label: "Contra Voucher", plural: "Contra Vouchers", short: "Contra", description: "Cash deposits, withdrawals and bank transfers" },
  journal: { type: "journal", label: "Journal Voucher", plural: "Journal Vouchers", short: "Journal", description: "Adjustments, capital, depreciation and non-cash entries" },
};

export function isVoucherType(v: string): v is VoucherType {
  return v in VOUCHER_TYPES;
}

/** Payment modes that move cash rather than bank money. */
export const CASH_MODES = ["Cash"];
/** Modes that carry a cheque/UTR instrument number. */
export const INSTRUMENT_MODES: Record<string, string> = { Cheque: "Cheque No.", "NEFT/RTGS": "UTR No.", "Bank Transfer": "UTR / Ref No.", UPI: "UPI Ref / UTR", Card: "Card Txn Ref", DD: "DD No." };
