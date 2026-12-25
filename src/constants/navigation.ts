import {
  LayoutDashboard, Receipt, Database, BarChart3, Settings, FileText, ShoppingCart, Undo2, Redo2, Files, Package, Users, Ruler, Tags, Percent,
  Boxes, TrendingUp, TrendingDown, Scale, BookOpen, Landmark, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, NotebookPen, ListTree, Wallet,
  Banknote, CalendarDays, Sigma, BookText, FileSpreadsheet, HandCoins, Palette, Keyboard, Command, HardDriveDownload, HardDriveUpload, KeyRound,
  Building, SunMoon, LogOut, CircleHelp, SlidersHorizontal, QrCode, type LucideIcon,
} from "lucide-react";

export interface NavChild {
  label: string;
  /** Route, or "action:<name>" for menu commands handled by the menu bar (backup, theme, …). */
  href: string;
  icon: LucideIcon;
  description?: string;
  /** Keyboard shortcut id (see constants/shortcuts.ts) shown as a hint. */
  shortcut?: string;
  /** Draw a separator line above this entry in the menu. */
  separator?: boolean;
}

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  children?: NavChild[];
  shortcut?: string;
}

export const isAction = (href: string) => href.startsWith("action:");

/**
 * Menu bar of the application window: Transaction · Master · Report · Accessories · Utility.
 * Organised the way an accountant works; every entry shows its keyboard shortcut.
 */
export const NAVIGATION: NavItem[] = [
  {
    label: "Transaction",
    href: "/bills",
    icon: Receipt,
    children: [
      { label: "Sales Invoice", href: "/bills/sales", icon: FileText, description: "Credit & cash sales to debtors", shortcut: "vch.sales" },
      { label: "Purchase Bill", href: "/bills/purchase", icon: ShoppingCart, description: "Purchases from creditors", shortcut: "vch.purchase" },
      { label: "Credit Note (Sales Return)", href: "/bills/sales-return", icon: Undo2, description: "Sales returns", shortcut: "vch.creditNote" },
      { label: "Debit Note (Purchase Return)", href: "/bills/purchase-return", icon: Redo2, description: "Purchase returns", shortcut: "vch.debitNote" },
      { label: "Receipt Entry : Bank / Cash", href: "/vouchers/receipt", icon: ArrowDownToLine, description: "Money received, bill-wise", shortcut: "vch.receipt", separator: true },
      { label: "Payment Entry : Bank / Cash", href: "/vouchers/payment", icon: ArrowUpFromLine, description: "Money paid, bill-wise", shortcut: "vch.payment" },
      { label: "Contra Voucher", href: "/vouchers/contra", icon: ArrowLeftRight, description: "Cash ↔ bank transfers", shortcut: "vch.contra" },
      { label: "Journal Voucher", href: "/vouchers/journal", icon: NotebookPen, description: "Adjustments & non-cash entries", shortcut: "vch.journal" },
      { label: "Bank & Cash Accounts", href: "/banking", icon: Landmark, description: "Balances, deposits, withdrawals & transfers", shortcut: "nav.banking", separator: true },
      { label: "All Bills Register", href: "/bills", icon: Files, description: "Every bill in one register" },
    ],
  },
  {
    label: "Master",
    href: "/masters",
    icon: Database,
    children: [
      { label: "Party Master", href: "/masters/parties", icon: Users, description: "Debtors & creditors", shortcut: "mst.parties" },
      { label: "Item Master", href: "/masters/items", icon: Package, description: "Products, pricing & stock", shortcut: "mst.items" },
      { label: "Ledger Master (Chart of Accounts)", href: "/masters/ledgers", icon: ListTree, description: "Ledgers & groups", shortcut: "mst.ledgers" },
      { label: "Unit Master", href: "/masters/units", icon: Ruler, description: "Units of measurement", separator: true },
      { label: "Category Master", href: "/masters/categories", icon: Tags, description: "Item grouping" },
      { label: "Tax / HSN Master", href: "/masters/taxes", icon: Percent, description: "GST rates & HSN codes" },
      { label: "Bank Account Master", href: "/settings/bank-cash", icon: Landmark, description: "Bank accounts & opening cash", separator: true },
    ],
  },
  {
    label: "Report",
    href: "/reports",
    icon: BarChart3,
    children: [
      { label: "Balance Sheet", href: "/reports/balance-sheet", icon: Scale, description: "Assets, liabilities & capital", shortcut: "rpt.balanceSheet" },
      { label: "Profit & Loss A/c", href: "/reports/profit-loss", icon: TrendingUp, description: "Trading and P&L account", shortcut: "rpt.profitLoss" },
      { label: "Trial Balance", href: "/reports/trial-balance", icon: Sigma, description: "Ledger balances, Dr = Cr", shortcut: "rpt.trialBalance" },
      { label: "Day Book", href: "/reports/day-book", icon: CalendarDays, description: "All vouchers by date", shortcut: "rpt.dayBook", separator: true },
      { label: "Account Ledger", href: "/reports/ledger", icon: BookOpen, description: "Party or ledger statement", shortcut: "rpt.partyLedger" },
      { label: "Cash Book", href: "/reports/cash-book", icon: Banknote, description: "Cash-in-hand ledger", shortcut: "rpt.cashBook" },
      { label: "Bank Book", href: "/reports/bank-book", icon: BookText, description: "Bank account ledgers", shortcut: "rpt.bankBook" },
      { label: "Sales Register", href: "/reports/sales", icon: TrendingUp, description: "Invoices, tax & top debtors", separator: true },
      { label: "Purchase Register", href: "/reports/purchase", icon: TrendingDown, description: "Bills, input tax & top creditors" },
      { label: "Receipt Register", href: "/reports/receipts", icon: ArrowDownToLine, description: "All receipt vouchers" },
      { label: "Payment Register", href: "/reports/payments", icon: ArrowUpFromLine, description: "All payment vouchers" },
      { label: "Debtors Outstanding", href: "/reports/debtors", icon: HandCoins, description: "Sundry debtors, bill-wise", shortcut: "rpt.debtors", separator: true },
      { label: "Creditors Outstanding", href: "/reports/creditors", icon: Wallet, description: "Sundry creditors, bill-wise", shortcut: "rpt.creditors" },
      { label: "Bill-wise Outstanding", href: "/reports/outstanding", icon: Files, description: "Receivables & payables together" },
      { label: "Stock Summary", href: "/reports/stock", icon: Boxes, description: "Quantity & value at cost", shortcut: "rpt.stock", separator: true },
      { label: "Item Ledger", href: "/reports/item-ledger", icon: Package, description: "Movement & valuation of an item" },
      { label: "All Reports…", href: "/reports", icon: FileSpreadsheet, description: "Registers, books & statements", separator: true },
    ],
  },
  {
    label: "Accessories",
    href: "/settings/invoice",
    icon: SlidersHorizontal,
    children: [
      { label: "Invoice / Bill Designer", href: "/settings/invoice", icon: Palette, description: "Templates, layout, logo, colours – with live PDF preview" },
      { label: "Bank Details & Terms on Bill", href: "/settings/invoice#bank-terms", icon: Landmark, description: "Bank account, UPI and terms & conditions printed on invoices" },
      { label: "E-Invoice & QR Code", href: "/settings/einvoice", icon: QrCode, description: "IRN service (coming soon) and the QR code that opens the e-invoice copy" },
      { label: "Field Customization", href: "/settings/fields", icon: SlidersHorizontal, description: "Forms & table columns" },
      { label: "Keyboard Shortcuts", href: "/settings/shortcuts", icon: Keyboard, description: "View and reassign keys" },
      { label: "Command Palette", href: "action:palette", icon: Command, shortcut: "nav.palette", separator: true },
      { label: "Shortcut Help", href: "action:help", icon: CircleHelp, shortcut: "nav.help" },
    ],
  },
  {
    label: "Utility",
    href: "/settings",
    icon: Settings,
    children: [
      { label: "Company Information", href: "/settings", icon: Building, description: "Company, currency, formats" },
      { label: "Financial Year & Accounting", href: "/settings/accounting", icon: CalendarDays, description: "Books beginning, valuation" },
      { label: "Users & Passwords", href: "/settings/users", icon: KeyRound, description: "Users, roles, change password" },
      { label: "All Settings…", href: "/settings", icon: Settings, shortcut: "nav.settings" },
      { label: "Backup Data", href: "action:backup", icon: HardDriveDownload, description: "Download every record as a file", separator: true },
      { label: "Restore Data", href: "action:restore", icon: HardDriveUpload, description: "Load a backup file" },
      { label: "Switch Light / Dark", href: "action:theme", icon: SunMoon, shortcut: "nav.theme", separator: true },
      { label: "Quit (Sign out)", href: "action:logout", icon: LogOut },
    ],
  },
];

/** Every report, grouped for the Reports hub and the command palette. */
export const REPORTS: { group: string; items: NavChild[] }[] = [
  {
    group: "Financial Statements",
    items: [
      { label: "Balance Sheet", href: "/reports/balance-sheet", icon: Scale, description: "Position as on a date, with drill-down", shortcut: "rpt.balanceSheet" },
      { label: "Profit & Loss A/c", href: "/reports/profit-loss", icon: TrendingUp, description: "Trading account, gross & net profit", shortcut: "rpt.profitLoss" },
      { label: "Trial Balance", href: "/reports/trial-balance", icon: Sigma, description: "Group-wise ledger balances", shortcut: "rpt.trialBalance" },
    ],
  },
  {
    group: "Books of Account",
    items: [
      { label: "Day Book", href: "/reports/day-book", icon: CalendarDays, description: "Journal of every voucher", shortcut: "rpt.dayBook" },
      { label: "Cash Book", href: "/reports/cash-book", icon: Banknote, description: "Receipts & payments in cash", shortcut: "rpt.cashBook" },
      { label: "Bank Book", href: "/reports/bank-book", icon: BookText, description: "Per bank account", shortcut: "rpt.bankBook" },
      { label: "Ledger Account", href: "/reports/ledger", icon: BookOpen, description: "Any party or ledger statement", shortcut: "rpt.partyLedger" },
    ],
  },
  {
    group: "Registers",
    items: [
      { label: "Sales Register", href: "/reports/sales", icon: TrendingUp, description: "Invoices, tax & top debtors" },
      { label: "Purchase Register", href: "/reports/purchase", icon: TrendingDown, description: "Bills, input tax & top creditors" },
      { label: "Receipt Register", href: "/reports/receipts", icon: ArrowDownToLine, description: "All receipt vouchers" },
      { label: "Payment Register", href: "/reports/payments", icon: ArrowUpFromLine, description: "All payment vouchers" },
    ],
  },
  {
    group: "Outstanding",
    items: [
      { label: "Debtors Outstanding", href: "/reports/debtors", icon: HandCoins, description: "Receivables with ageing", shortcut: "rpt.debtors" },
      { label: "Creditors Outstanding", href: "/reports/creditors", icon: Wallet, description: "Payables with ageing", shortcut: "rpt.creditors" },
      { label: "Bill-wise Outstanding", href: "/reports/outstanding", icon: Files, description: "Receivables & payables together" },
    ],
  },
  {
    group: "Inventory",
    items: [
      { label: "Stock Summary", href: "/reports/stock", icon: Boxes, description: "Closing quantity & value at cost", shortcut: "rpt.stock" },
      { label: "Item Ledger", href: "/reports/item-ledger", icon: Package, description: "Movement & valuation of an item" },
    ],
  },
];
