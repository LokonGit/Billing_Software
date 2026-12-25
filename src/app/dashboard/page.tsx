"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import { CashBankPanel } from "@/components/dashboard/CashBankPanel";
import { DashboardPanel, FavouriteList } from "@/components/dashboard/DeskDashboard";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { OutstandingPanel } from "@/components/dashboard/OutstandingPanel";
import { DashboardAlerts, RecentActivity } from "@/components/dashboard/RecentActivity";
import { useSettingsStore } from "@/lib/store/useSettingsStore";

type Tab = "activity" | "receivables" | "payables" | "cash";

const MODULES = [
  { label: "Sales Bill", href: "/bills/sales/new" },
  { label: "Purchase Bill", href: "/bills/purchase/new" },
  { label: "Receipt Entry", href: "/vouchers/receipt/new" },
  { label: "Payment Entry", href: "/vouchers/payment/new" },
  { label: "Credit Note (Sales Return)", href: "/bills/sales-return/new" },
  { label: "Contra / Journal", href: "/vouchers" },
  { label: "Party Master", href: "/masters/parties" },
  { label: "Item Master", href: "/masters/items" },
  { label: "Bank & Cash Accounts", href: "/banking" },
];

const REPORTS = [
  { label: "Account Ledger", href: "/reports/ledger" },
  { label: "Day Book", href: "/reports/day-book" },
  { label: "Sales Register", href: "/reports/sales" },
  { label: "Debtors Outstanding", href: "/reports/debtors" },
  { label: "Creditors Outstanding", href: "/reports/creditors" },
  { label: "Stock Summary", href: "/reports/stock" },
  { label: "Trial Balance", href: "/reports/trial-balance" },
  { label: "Profit & Loss A/c", href: "/reports/profit-loss" },
  { label: "Balance Sheet", href: "/reports/balance-sheet" },
];

/**
 * Desktop: the green Dashboard panel (transactions up to today, monthly chart, last backup)
 * with Favourite Modules / Reports on the right and the position panels underneath.
 * Amounts can be masked (Settings → Report Preferences) until the user reveals them.
 */
export default function DashboardPage() {
  const maskPref = useSettingsStore((s) => s.reports.maskDashboardFigures);
  const fyStart = useSettingsStore((s) => s.general.financialYearStart);
  const [tab, setTab] = useState<Tab>("activity");
  const [revealed, setRevealed] = useState(false);
  const masked = maskPref && !revealed;

  return (
    <div className="space-y-2">
      {maskPref && (
        <div className="flex justify-end">
          <button type="button" className="btn-desk inline-flex h-[22px] items-center gap-1 px-2 text-[11px] font-bold" onClick={() => setRevealed((r) => !r)}>
            {masked ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} {masked ? "Show amounts" : "Hide amounts"}
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
        <DashboardPanel masked={masked} fyStart={fyStart} />
        <div className="space-y-2">
          <FavouriteList title="Favourite Modules" links={MODULES} />
          <FavouriteList title="Favourite Reports" links={REPORTS} />
        </div>
      </div>
      <DashboardStats masked={masked} />
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="card">
          <div className="border-b border-border bg-surface-muted px-1 pt-1">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: "activity", label: "Recent Activity" },
                { value: "receivables", label: "Receivables" },
                { value: "payables", label: "Payables" },
                { value: "cash", label: "Cash & Bank" },
              ]}
            />
          </div>
          <div className="p-2">
            {tab === "activity" && <RecentActivity masked={masked} />}
            {tab === "receivables" && <OutstandingPanel side="receivable" masked={masked} />}
            {tab === "payables" && <OutstandingPanel side="payable" masked={masked} />}
            {tab === "cash" && <CashBankPanel masked={masked} />}
          </div>
        </div>
        <DashboardAlerts masked={masked} />
      </div>
    </div>
  );
}
