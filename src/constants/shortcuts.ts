/**
 * Keyboard shortcut catalogue. Every binding is customisable in Settings → Keyboard Shortcuts;
 * these are the factory defaults.
 *
 * Key strings use the form "Ctrl+Shift+P", "Alt+N", "F9", "Esc". "Ctrl" also matches ⌘ on macOS.
 * Browser-reserved combinations (Ctrl+N/T/W, Ctrl+Tab …) are never used because browsers do not
 * allow web pages to override them; editing keys (Ctrl+A/C/V/X/Z/Y) are kept for text fields.
 */

export type ShortcutGroup = "Navigation" | "Vouchers" | "Masters" | "Reports" | "Voucher Entry" | "General";

/**
 * global  – fires anywhere (navigates to `href` unless a screen registers a handler).
 * context – fires only when the current screen registered a handler (forms, lists, reports).
 */
export type ShortcutScope = "global" | "context";

export interface ShortcutDef {
  id: string;
  label: string;
  group: ShortcutGroup;
  keys: string;
  scope: ShortcutScope;
  href?: string;
  description?: string;
}

export const SHORTCUTS: ShortcutDef[] = [
  // Navigation / gateway
  { id: "nav.dashboard", label: "Dashboard", group: "Navigation", keys: "Ctrl+D", scope: "global", href: "/dashboard" },
  { id: "nav.palette", label: "Command palette", group: "Navigation", keys: "Ctrl+K", scope: "global", description: "Go to any screen, party, ledger or report" },
  { id: "nav.search", label: "Search", group: "Navigation", keys: "Ctrl+F", scope: "global", description: "Search bills, parties and items" },
  { id: "nav.help", label: "Keyboard shortcuts help", group: "Navigation", keys: "Ctrl+/", scope: "global" },
  { id: "nav.sidebar", label: "Open the menu bar", group: "Navigation", keys: "Alt+Q", scope: "global", description: "Then use arrow keys and Enter" },
  { id: "nav.theme", label: "Toggle dark mode", group: "Navigation", keys: "Alt+T", scope: "global" },
  { id: "nav.banking", label: "Bank & Cash", group: "Navigation", keys: "Alt+B", scope: "global", href: "/banking" },
  { id: "nav.settings", label: "Settings", group: "Navigation", keys: "Ctrl+Alt+S", scope: "global", href: "/settings" },

  // Vouchers
  { id: "vch.sales", label: "Sales Invoice", group: "Vouchers", keys: "Ctrl+B", scope: "global", href: "/bills/sales/new" },
  { id: "vch.purchase", label: "Purchase Bill", group: "Vouchers", keys: "Ctrl+P", scope: "global", href: "/bills/purchase/new" },
  { id: "vch.receipt", label: "Receipt Voucher", group: "Vouchers", keys: "Ctrl+R", scope: "global", href: "/vouchers/receipt/new" },
  { id: "vch.payment", label: "Payment Voucher", group: "Vouchers", keys: "Ctrl+M", scope: "global", href: "/vouchers/payment/new" },
  { id: "vch.contra", label: "Contra Voucher (Bank/Cash transfer)", group: "Vouchers", keys: "Alt+C", scope: "global", href: "/vouchers/contra/new" },
  { id: "vch.journal", label: "Journal Voucher", group: "Vouchers", keys: "Alt+J", scope: "global", href: "/vouchers/journal/new" },
  { id: "vch.creditNote", label: "Credit Note (Sales Return)", group: "Vouchers", keys: "Ctrl+Shift+B", scope: "global", href: "/bills/sales-return/new" },
  { id: "vch.debitNote", label: "Debit Note (Purchase Return)", group: "Vouchers", keys: "Ctrl+Shift+D", scope: "global", href: "/bills/purchase-return/new" },

  // Masters
  { id: "mst.items", label: "Item Master", group: "Masters", keys: "Ctrl+I", scope: "global", href: "/masters/items" },
  { id: "mst.parties", label: "Party Master", group: "Masters", keys: "Ctrl+Shift+P", scope: "global", href: "/masters/parties" },
  { id: "mst.ledgers", label: "Chart of Accounts (Ledgers)", group: "Masters", keys: "Alt+L", scope: "global", href: "/masters/ledgers" },

  // Reports
  { id: "rpt.partyLedger", label: "Party Ledger", group: "Reports", keys: "Ctrl+L", scope: "global", href: "/reports/ledger" },
  { id: "rpt.balanceSheet", label: "Balance Sheet", group: "Reports", keys: "Ctrl+Shift+1", scope: "global", href: "/reports/balance-sheet" },
  { id: "rpt.profitLoss", label: "Profit & Loss A/c", group: "Reports", keys: "Ctrl+Shift+2", scope: "global", href: "/reports/profit-loss" },
  { id: "rpt.trialBalance", label: "Trial Balance", group: "Reports", keys: "Ctrl+Shift+3", scope: "global", href: "/reports/trial-balance" },
  { id: "rpt.cashBook", label: "Cash Book", group: "Reports", keys: "Ctrl+Shift+4", scope: "global", href: "/reports/cash-book" },
  { id: "rpt.bankBook", label: "Bank Book", group: "Reports", keys: "Ctrl+Shift+5", scope: "global", href: "/reports/bank-book" },
  { id: "rpt.debtors", label: "Debtors Outstanding", group: "Reports", keys: "Ctrl+Shift+6", scope: "global", href: "/reports/debtors" },
  { id: "rpt.creditors", label: "Creditors Outstanding", group: "Reports", keys: "Ctrl+Shift+7", scope: "global", href: "/reports/creditors" },
  { id: "rpt.stock", label: "Stock Summary", group: "Reports", keys: "Ctrl+Shift+8", scope: "global", href: "/reports/stock" },
  { id: "rpt.dayBook", label: "Day Book", group: "Reports", keys: "Alt+D", scope: "global", href: "/reports/day-book" },

  // Voucher entry (context)
  { id: "form.save", label: "Save", group: "Voucher Entry", keys: "Ctrl+S", scope: "context" },
  { id: "form.saveVoucher", label: "Save voucher (alternate)", group: "Voucher Entry", keys: "F9", scope: "context" },
  { id: "form.savePrint", label: "Save & print", group: "Voucher Entry", keys: "Ctrl+Shift+S", scope: "context" },
  { id: "form.saveDraft", label: "Save as draft", group: "Voucher Entry", keys: "Alt+S", scope: "context" },
  { id: "form.date", label: "Go to date", group: "Voucher Entry", keys: "F2", scope: "context" },
  { id: "form.party", label: "Select party", group: "Voucher Entry", keys: "F4", scope: "context" },
  { id: "form.mode", label: "Payment mode", group: "Voucher Entry", keys: "F6", scope: "context" },
  { id: "form.account", label: "Cash / bank account", group: "Voucher Entry", keys: "Alt+K", scope: "context" },
  { id: "form.autoAllocate", label: "Auto-allocate against bills", group: "Voucher Entry", keys: "F8", scope: "context" },
  { id: "form.addRow", label: "Add line", group: "Voucher Entry", keys: "Alt+A", scope: "context" },
  { id: "form.preview", label: "Preview / print view", group: "Voucher Entry", keys: "Alt+V", scope: "context" },
  { id: "form.close", label: "Close / back", group: "Voucher Entry", keys: "Esc", scope: "context" },

  // General (context)
  { id: "list.new", label: "New entry (on list screens)", group: "General", keys: "Alt+N", scope: "context" },
  { id: "report.print", label: "Print report / statement", group: "General", keys: "Alt+P", scope: "context" },
  { id: "report.export", label: "Export to Excel (CSV)", group: "General", keys: "Alt+E", scope: "context" },
  { id: "report.pdf", label: "Save as PDF", group: "General", keys: "Alt+F", scope: "context" },
  { id: "report.period", label: "Change period", group: "General", keys: "Alt+F2", scope: "context" },
];

export const SHORTCUT_MAP = new Map(SHORTCUTS.map((s) => [s.id, s]));

/** Combinations the browser keeps for itself or that break text editing. */
export const RESERVED_KEYS = new Set([
  "Ctrl+N", "Ctrl+T", "Ctrl+W", "Ctrl+Shift+N", "Ctrl+Shift+T", "Ctrl+Shift+W", "Ctrl+Tab", "Ctrl+Shift+Tab",
  "Ctrl+A", "Ctrl+C", "Ctrl+V", "Ctrl+X", "Ctrl+Z", "Ctrl+Y", "Ctrl+Shift+Z", "Alt+F4", "F5", "Ctrl+F5", "F11", "F12", "Ctrl+Shift+I", "Ctrl+Shift+J",
  "Tab", "Shift+Tab", "Enter", "Space", "Backspace", "Delete",
]);

const CODE_NAMES: Record<string, string> = {
  Escape: "Esc", Slash: "/", Backslash: "\\", Comma: ",", Period: ".", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]",
  Minus: "-", Equal: "=", Backquote: "`", Enter: "Enter", Space: "Space", Tab: "Tab", Backspace: "Backspace", Delete: "Delete",
  ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown", Insert: "Insert",
};

/** Physical key name from a KeyboardEvent (layout independent, unaffected by Shift). */
export function keyName(e: Pick<KeyboardEvent, "code" | "key">): string | null {
  const code = e.code;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  if (/^F([1-9]|1[0-2])$/.test(code)) return code;
  if (CODE_NAMES[code]) return CODE_NAMES[code];
  if (!code && e.key === "Escape") return "Esc";
  return null;
}

const MODIFIER_CODES = new Set(["ControlLeft", "ControlRight", "ShiftLeft", "ShiftRight", "AltLeft", "AltRight", "MetaLeft", "MetaRight", "CapsLock", "Fn"]);

/** Canonical "Ctrl+Alt+Shift+Key" string for an event (null for bare modifier presses). */
export function comboFromEvent(e: Pick<KeyboardEvent, "code" | "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">): string | null {
  if (MODIFIER_CODES.has(e.code)) return null;
  const key = keyName(e);
  if (!key) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(key);
  return parts.join("+");
}

/** Normalises user-typed / stored strings to canonical modifier order. */
export function normalizeCombo(keys: string): string {
  const parts = keys.split("+").map((p) => p.trim()).filter(Boolean);
  const mods = new Set(parts.slice(0, -1).map((m) => (m.toLowerCase() === "cmd" || m.toLowerCase() === "meta" || m.toLowerCase() === "control" ? "Ctrl" : m[0].toUpperCase() + m.slice(1).toLowerCase())));
  const last = parts[parts.length - 1] ?? "";
  const key = last.length === 1 ? last.toUpperCase() : last === "Escape" ? "Esc" : last;
  return [...(["Ctrl", "Alt", "Shift"] as const).filter((m) => mods.has(m)), key].join("+");
}

/** Whether a combination may fire while the user is typing in a field. */
export function allowedWhileTyping(combo: string): boolean {
  if (combo === "Esc") return true;
  if (/(^|\+)F([1-9]|1[0-2])$/.test(combo)) return true;
  return combo.startsWith("Ctrl+") || combo.startsWith("Alt+");
}

export function validateCombo(combo: string): string | null {
  if (!combo) return "Press a key combination";
  if (RESERVED_KEYS.has(combo)) return `${combo} is reserved by the browser or text editing`;
  const parts = combo.split("+");
  const key = parts[parts.length - 1];
  if (parts.length === 1 && !/^F([1-9]|1[0-2])$/.test(key) && key !== "Esc") return "Use Ctrl, Alt or a function key so typing is not affected";
  if (parts.length === 2 && parts[0] === "Shift" && !/^F/.test(key)) return "Shift + key would interfere with typing";
  return null;
}
