import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AccountingSettings, AppearanceSettings, AppUser, BillSettings, EInvoiceSettings, GeneralSettings, InvoiceFormat, PermissionMatrix, ReportPreferences, TaxSettings } from "@/types";
import { DEFAULT_VOUCHER_PREFIXES } from "@/constants/accounts";
import { PAYMENT_MODES } from "@/constants/options";
import { DEFAULT_ADMIN, DEFAULT_PERMISSIONS, PERMISSION_MODULES } from "@/constants/defaults";
import { DEFAULT_INVOICE_FORMAT, normalizeInvoiceFormat } from "@/constants/invoiceTemplates";
import { financialYear, todayISO } from "@/utils/date";
import { configureFormatting } from "@/utils/format";
import { logActivity } from "./useActivityStore";

/** Blank company profile – filled in by the user under Settings → Company. */
export const DEFAULT_GENERAL: GeneralSettings = {
  companyName: "",
  logo: "",
  address: "",
  city: "",
  state: "Maharashtra",
  pin: "",
  phone: "",
  email: "",
  website: "",
  gstin: "",
  currency: "INR",
  dateFormat: "DD/MM/YYYY",
  financialYearStart: "April",
};

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  primaryColor: "navy",
  density: "compact",
  stickyHeader: true,
  navStyle: "icons-labels",
  compactHeader: false,
};

/** Terms printed on new installations; editable in the Invoice Designer and Bill Settings. */
export const DEFAULT_TERMS = "Goods once sold will not be taken back.";

export const DEFAULT_EINVOICE: EInvoiceSettings = { enabled: false, environment: "sandbox", autoGenerate: false, qrBaseUrl: "" };

export const DEFAULT_BILL_SETTINGS: BillSettings = {
  prefixes: { sales: "INV-", purchase: "PUR-", "sales-return": "SR-", "purchase-return": "PR-" },
  padding: 4,
  includeFinancialYear: false,
  defaultDueDays: 30,
  defaultPaymentTerms: "Net 30",
  priceIncludesTax: false,
  roundOff: "nearest",
  defaultNotes: "",
  terms: DEFAULT_TERMS,
  bankName: "",
  accountNo: "",
  ifsc: "",
  accountHolder: "",
  upiId: "",
};

export const DEFAULT_TAX: TaxSettings = {
  gstEnabled: true,
  defaultTaxType: "Exclusive",
  defaultGstRate: 18,
  compositionScheme: false,
  hsnMandatory: false,
  hsnDigits: 4,
};

/** Cash goes to the cash ledger; other modes use the default bank account until mapped in Settings → Vouchers. */
export const DEFAULT_MODE_ACCOUNTS: Record<string, string> = { Cash: "cash" };

/** Books begin on the first day of the current financial year. */
export const currentFyStart = () => financialYear(todayISO(), "April").from;

export const defaultAccounting = (booksBeginDate = currentFyStart()): AccountingSettings => ({
  booksBeginDate,
  inventoryMethod: "WAC",
  modeAccounts: DEFAULT_MODE_ACCOUNTS,
  enabledModes: PAYMENT_MODES,
  defaultMode: "Cash",
  warnNegativeCash: true,
  voucherPrefixes: DEFAULT_VOUCHER_PREFIXES,
  autoAllocate: true,
});

export const DEFAULT_REPORT_PREFS: ReportPreferences = {
  defaultPeriod: "fy",
  showZeroBalances: false,
  balanceStyle: "drcr",
  maskDashboardFigures: false,
  showPageNumbers: true,
  showSignatures: true,
};

interface SettingsState {
  general: GeneralSettings;
  appearance: AppearanceSettings;
  bill: BillSettings;
  tax: TaxSettings;
  accounting: AccountingSettings;
  reports: ReportPreferences;
  /** Active print/PDF format for bills, and formats the user saved under a name. */
  invoice: InvoiceFormat;
  savedInvoiceFormats: InvoiceFormat[];
  einvoice: EInvoiceSettings;
  users: AppUser[];
  permissions: PermissionMatrix;
  auth: { isAuthenticated: boolean; userId: string };
  notificationsReadAt: string;
  activeTenantId: string | null;

  updateGeneral: (patch: Partial<GeneralSettings>) => void;
  updateAppearance: (patch: Partial<AppearanceSettings>) => void;
  updateBill: (patch: Partial<BillSettings>) => void;
  updateEInvoice: (patch: Partial<EInvoiceSettings>) => void;
  updateTax: (patch: Partial<TaxSettings>) => void;
  updateAccounting: (patch: Partial<AccountingSettings>) => void;
  updateReports: (patch: Partial<ReportPreferences>) => void;
  setInvoiceFormat: (format: InvoiceFormat) => void;
  saveInvoiceFormatAs: (format: InvoiceFormat) => void;
  deleteSavedInvoiceFormat: (name: string) => void;
  upsertUser: (user: AppUser) => void;
  removeUser: (id: string) => void;
  setPermissions: (matrix: PermissionMatrix) => void;
  login: (userId?: string) => void;
  logout: () => void;
  markNotificationsRead: () => void;
  setActiveTenant: (id: string | null) => void;
  reset: () => void;
}

const initial = () => ({
  general: DEFAULT_GENERAL,
  appearance: DEFAULT_APPEARANCE,
  bill: DEFAULT_BILL_SETTINGS,
  tax: DEFAULT_TAX,
  accounting: defaultAccounting(),
  reports: DEFAULT_REPORT_PREFS,
  invoice: DEFAULT_INVOICE_FORMAT,
  savedInvoiceFormats: [] as InvoiceFormat[],
  einvoice: DEFAULT_EINVOICE,
  users: [DEFAULT_ADMIN],
  permissions: DEFAULT_PERMISSIONS,
  notificationsReadAt: "",
  activeTenantId: null as string | null,
});

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...initial(),
      auth: { isAuthenticated: false, userId: "usr1" },
      updateGeneral: (patch) => {
        set((s) => ({ general: { ...s.general, ...patch } }));
        configureFormatting(patch);
        logActivity("settings", "General settings updated");
      },
      updateAppearance: (patch) => set((s) => ({ appearance: { ...s.appearance, ...patch } })),
      updateEInvoice: (patch) => {
        set((s) => ({ einvoice: { ...s.einvoice, ...patch } }));
        logActivity("settings", "E-invoice settings updated");
      },
      updateBill: (patch) => {
        set((s) => ({ bill: { ...s.bill, ...patch } }));
        logActivity("settings", "Bill settings updated");
      },
      updateTax: (patch) => {
        set((s) => ({ tax: { ...s.tax, ...patch } }));
        logActivity("settings", "Tax settings updated");
      },
      updateAccounting: (patch) => {
        set((s) => ({ accounting: { ...s.accounting, ...patch } }));
        logActivity("settings", "Accounting preferences updated");
      },
      updateReports: (patch) => set((s) => ({ reports: { ...s.reports, ...patch } })),
      setInvoiceFormat: (invoice) => {
        set({ invoice: normalizeInvoiceFormat(invoice) });
        logActivity("settings", `Invoice format '${invoice.name}' applied`);
      },
      saveInvoiceFormatAs: (format) =>
        set((s) => {
          const f = normalizeInvoiceFormat({ ...format, templateId: "custom" });
          const rest = s.savedInvoiceFormats.filter((x) => x.name.toLowerCase() !== f.name.toLowerCase());
          return { savedInvoiceFormats: [...rest, f], invoice: f };
        }),
      deleteSavedInvoiceFormat: (name) => set((s) => ({ savedInvoiceFormats: s.savedInvoiceFormats.filter((x) => x.name !== name) })),
      upsertUser: (user) =>
        set((s) => ({ users: s.users.some((u) => u.id === user.id) ? s.users.map((u) => (u.id === user.id ? user : u)) : [...s.users, user] })),
      removeUser: (id) => set((s) => ({ users: s.users.filter((u) => u.id !== id) })),
      setPermissions: (permissions) => {
        set({ permissions });
        logActivity("settings", "Role permissions updated");
      },
      login: (userId = "usr1") =>
        set((s) => ({ auth: { isAuthenticated: true, userId }, users: s.users.map((u) => (u.id === userId ? { ...u, lastLogin: new Date().toISOString() } : u)) })),
      logout: () => set((s) => ({ auth: { ...s.auth, isAuthenticated: false } })),
      markNotificationsRead: () => set({ notificationsReadAt: new Date().toISOString() }),
      setActiveTenant: (activeTenantId) => set({ activeTenantId }),
      reset: () => set(initial()),
    }),
    {
      name: "billbook-settings",
      version: 5,
      // v1 → v2: adds accounting & report preferences; existing company, bill and tax settings are preserved.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<SettingsState>;
        if (version < 2) {
          state.accounting = defaultAccounting(earliestStoredBillDate() ?? currentFyStart());
          state.reports = DEFAULT_REPORT_PREFS;
          if (state.appearance && state.appearance.primaryColor === "indigo") state.appearance = { ...state.appearance, primaryColor: "navy" };
          if (state.permissions) {
            for (const role of Object.keys(state.permissions) as (keyof PermissionMatrix)[]) {
              const m = { ...state.permissions[role] };
              delete m.Clients;
              for (const mod of PERMISSION_MODULES) if (!m[mod]) m[mod] = DEFAULT_PERMISSIONS[role][mod] ?? [];
              state.permissions[role] = m;
            }
          }
        }
        // v2 → v3: the invoice designer replaces the three fixed bill templates.
        if (version < 3) {
          state.invoice = normalizeInvoiceFormat(state.invoice);
          state.savedInvoiceFormats = state.savedInvoiceFormats ?? [];
        }
        // v3 → v4: blank terms get the standard "Goods once sold…" line; bank holder / UPI fields added.
        if (version < 4 && state.bill) {
          state.bill = { ...DEFAULT_BILL_SETTINGS, ...state.bill };
          if (!state.bill.terms?.trim()) state.bill.terms = DEFAULT_TERMS;
        }
        // v4 → v5: page fill, e-invoice block and QR code options; e-invoice settings.
        if (version < 5) {
          state.invoice = normalizeInvoiceFormat(state.invoice);
          state.savedInvoiceFormats = (state.savedInvoiceFormats ?? []).map((f) => normalizeInvoiceFormat(f));
          state.einvoice = { ...DEFAULT_EINVOICE, ...(state.einvoice ?? {}) };
        }
        return state as SettingsState;
      },
      onRehydrateStorage: () => (state) => {
        if (state) configureFormatting(state.general);
      },
    },
  ),
);

/** Earliest bill date already stored in this browser (used to date opening balances when upgrading). */
function earliestStoredBillDate(): string | undefined {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem("billbook-bills") : null;
    if (!raw) return undefined;
    const bills = (JSON.parse(raw)?.state?.bills ?? []) as { date?: string }[];
    const dates = bills.map((b) => b.date).filter(Boolean).sort() as string[];
    return dates[0] ? `${dates[0].slice(0, 7)}-01` : undefined;
  } catch {
    return undefined;
  }
}
