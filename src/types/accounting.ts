/**
 * Accounting domain: chart of accounts, bank accounts, vouchers and the
 * double-entry postings every financial report is derived from.
 */

export type AccountNature = "Asset" | "Liability" | "Equity" | "Income" | "Expense";

export type GroupId =
  | "capital"
  | "loans"
  | "current-liabilities"
  | "sundry-creditors"
  | "duties-taxes"
  | "provisions"
  | "fixed-assets"
  | "investments"
  | "current-assets"
  | "stock"
  | "sundry-debtors"
  | "cash"
  | "bank"
  | "loans-advances"
  | "sales"
  | "direct-income"
  | "indirect-income"
  | "purchase"
  | "direct-expenses"
  | "indirect-expenses";

export interface AccountGroup {
  id: GroupId;
  name: string;
  nature: AccountNature;
  /** Balance Sheet or Profit & Loss. */
  statement: "BS" | "PL";
  /** Parent group for sub-groups (e.g. Sundry Debtors under Current Assets). */
  parent?: GroupId;
  /** Trading (gross profit) section or P&L section – P&L groups only. */
  section?: "trading" | "pl";
  /** Normal balance side. */
  side: "Dr" | "Cr";
  description: string;
}

/** A general ledger account (party and bank ledgers are derived from their masters). */
export interface LedgerAccount {
  id: string;
  name: string;
  group: GroupId;
  /** Opening balance as on the books-beginning date: positive = Dr, negative = Cr. */
  openingBalance: number;
  /** System ledgers are used by automatic postings and cannot be deleted or regrouped. */
  system?: boolean;
  description: string;
  status: "Active" | "Inactive";
  createdAt: string;
}

export type BankAccountType = "Current" | "Savings" | "Overdraft" | "Cash Credit" | "Fixed Deposit";

export interface BankAccount {
  id: string;
  /** Display name, e.g. "HDFC Bank – Current A/c". */
  name: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  branch: string;
  type: BankAccountType;
  /** Opening balance on the books-beginning date: positive = balance in bank, negative = overdrawn. */
  openingBalance: number;
  status: "Active" | "Inactive";
  isDefault?: boolean;
  createdAt: string;
}

export type VoucherType = "receipt" | "payment" | "contra" | "journal";
export type VoucherStatus = "Posted" | "Cancelled";

/** Part of a receipt/payment adjusted against a specific bill (or a party's opening balance). */
export interface VoucherAllocation {
  /** Bill id, or `opening:<partyId>` for the party's opening balance. */
  docId: string;
  amount: number;
}

/** A ledger line – used by journals and by receipts/payments against non-party ledgers. */
export interface VoucherLine {
  id: string;
  accountId: string;
  debit: number;
  credit: number;
  narration?: string;
}

export interface Voucher {
  id: string;
  type: VoucherType;
  number: string;
  date: string;
  status: VoucherStatus;
  /** Receipt/Payment: whether money is received from / paid to a party or general ledgers. */
  counterparty: "party" | "ledger";
  partyId: string;
  partyName: string;
  amount: number;
  /** Payment mode (Cash, UPI, NEFT/RTGS, Cheque…). */
  mode: string;
  /** Cash or bank account the money goes into / out of. Contra: the source account. */
  accountId: string;
  /** Contra: the destination account. */
  toAccountId: string;
  reference: string;
  /** Cheque / UTR / DD number. */
  instrumentNo: string;
  instrumentDate: string;
  allocations: VoucherAllocation[];
  lines: VoucherLine[];
  narration: string;
  createdAt: string;
  updatedAt: string;
}

export type PostingKind =
  | "Opening"
  | "Sales"
  | "Purchase"
  | "Credit Note"
  | "Debit Note"
  | "Receipt"
  | "Payment"
  | "Contra"
  | "Journal"
  | "Stock Journal";

/** One side of a double-entry posting. Every source document produces a balanced set. */
export interface Posting {
  id: string;
  date: string;
  /** Sort key within the same date (creation time of the source document). */
  seq: string;
  kind: PostingKind;
  /** Source document: bill id, voucher id, adjustment id or `opening`. */
  sourceId: string;
  /** Route of the source document, for drill-down. */
  href?: string;
  voucherNo: string;
  account: string;
  debit: number;
  credit: number;
  narration: string;
  /** Party involved in the source document (for party ledgers / filters). */
  partyId?: string;
}

/** A balanced journal produced from one source document. */
export interface JournalEntry {
  sourceId: string;
  kind: PostingKind;
  date: string;
  seq: string;
  voucherNo: string;
  narration: string;
  href?: string;
  partyId?: string;
  postings: Posting[];
}

export type InventoryMethod = "FIFO" | "WAC";

export interface AccountingSettings {
  /** All opening balances are dated on this day. */
  booksBeginDate: string;
  inventoryMethod: InventoryMethod;
  /** Default cash/bank account for each payment mode. */
  modeAccounts: Record<string, string>;
  enabledModes: string[];
  defaultMode: string;
  warnNegativeCash: boolean;
  voucherPrefixes: Record<VoucherType, string>;
  /** Automatically adjust receipts/payments against the oldest bills first. */
  autoAllocate: boolean;
}

export interface ReportPreferences {
  defaultPeriod: "fy" | "month" | "quarter" | "last30";
  showZeroBalances: boolean;
  balanceStyle: "drcr" | "sign";
  maskDashboardFigures: boolean;
  showPageNumbers: boolean;
  showSignatures: boolean;
}
