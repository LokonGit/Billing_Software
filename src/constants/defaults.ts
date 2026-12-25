import type { AppUser, Category, PermissionMatrix, TaxRate, Unit } from "@/types";

/**
 * Configuration a fresh installation starts with. These are standard settings (units of measure,
 * GST slabs, roles), not business data: there are no parties, items, bills or vouchers.
 */
export const DEFAULT_UNITS: Unit[] = [
  { id: "u1", name: "Pieces", symbol: "Pcs", decimals: 0 },
  { id: "u2", name: "Numbers", symbol: "Nos", decimals: 0 },
  { id: "u3", name: "Box", symbol: "Box", decimals: 0 },
  { id: "u4", name: "Kilogram", symbol: "Kg", decimals: 3 },
  { id: "u5", name: "Metre", symbol: "Mtr", decimals: 2 },
  { id: "u6", name: "Litre", symbol: "Ltr", decimals: 2 },
];

/** One neutral item group so the first item can be created straight away (Category is required). */
export const DEFAULT_CATEGORIES: Category[] = [{ id: "cat-general", name: "General", description: "Default item group" }];

export const DEFAULT_TAX_RATES: TaxRate[] = [
  { id: "t0", name: "GST 0%", rate: 0, description: "Exempt / nil-rated" },
  { id: "t1", name: "GST 5%", rate: 5, description: "" },
  { id: "t2", name: "GST 12%", rate: 12, description: "" },
  { id: "t3", name: "GST 18%", rate: 18, description: "" },
  { id: "t4", name: "GST 28%", rate: 28, description: "" },
];

export const PERMISSION_MODULES = ["Dashboard", "Sales Bills", "Purchase Bills", "Receipts & Payments", "Banking", "Item Master", "Party Master", "Chart of Accounts", "Financial Reports", "Reports", "Settings"];

const ALL = ["view", "create", "edit", "delete", "export"] as const;

export const DEFAULT_PERMISSIONS: PermissionMatrix = {
  Admin: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, [...ALL]])),
  Manager: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, m === "Settings" ? ["view"] : ["view", "create", "edit", "export"]])),
  Accountant: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, ["Sales Bills", "Purchase Bills", "Receipts & Payments", "Banking", "Chart of Accounts", "Financial Reports", "Reports"].includes(m) ? ["view", "create", "edit", "export"] : m === "Settings" ? [] : ["view"]])),
  Staff: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, m === "Sales Bills" ? ["view", "create"] : ["Item Master", "Party Master", "Dashboard"].includes(m) ? ["view"] : []])),
};

/** The only account on a fresh installation. Sign in with user "admin" and password "admin", then change it in Settings → Users. */
export const DEFAULT_ADMIN: AppUser = { id: "usr1", name: "Admin", email: "admin", role: "Admin", status: "Active", lastLogin: "", password: "admin" };
export const DEFAULT_PASSWORD = "admin";
