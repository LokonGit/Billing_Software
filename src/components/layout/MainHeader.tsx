"use client";
import { useState } from "react";
import { Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { financialYear, todayISO } from "@/utils/date";
import { cn } from "@/utils/cn";
import { GlobalSearch } from "./GlobalSearch";
import { MenuBar, MobileNavigation, useMenuCommands } from "./NavigationMenu";
import { NotificationsMenu } from "./NotificationsMenu";
import { UserMenu } from "./UserMenu";

/** Toolbar entries – plain captions like the classic desktop toolbar, some highlighted. */
const TOOLS: { label: string; href: string; style?: string; title?: string }[] = [
  { label: "Quit", href: "action:logout", title: "Sign out" },
  { label: "Company", href: "/settings", title: "Company information" },
  { label: "Chng Year", href: "/settings/accounting", title: "Financial year & books beginning" },
  { label: "BackUp", href: "action:backup", title: "Download a backup of all data" },
  { label: "Account Ledger", href: "/reports/ledger", style: "font-bold" },
  { label: "Day Book", href: "/reports/day-book", style: "font-bold" },
  { label: "Cash / Bank", href: "/banking", style: "font-bold" },
  { label: "Change Password", href: "/settings/users", style: "font-bold italic" },
  { label: "Invoice Designer", href: "/settings/invoice", style: "text-[#c00078] dark:text-[#ff7ac2]" },
  { label: "Top Debtors", href: "/reports/debtors", style: "font-bold text-[#d40000] dark:text-[#ff8080]" },
  { label: "Online Help", href: "action:help", style: "font-bold italic text-[#1c3fd8] dark:text-[#8fb0ff]" },
];

/** Window chrome: title bar (company, FY, user), menu bar and toolbar. */
export function MainHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const stickyHeader = useSettingsStore((s) => s.appearance.stickyHeader);
  const hideToolbar = useSettingsStore((s) => Boolean(s.appearance.hideToolbar));
  const company = useSettingsStore((s) => s.general.companyName);
  const gstin = useSettingsStore((s) => s.general.gstin);
  const fyStart = useSettingsStore((s) => s.general.financialYearStart);
  const fy = financialYear(todayISO(), fyStart);
  const { resolved, toggle } = useTheme();
  const { open, ui } = useMenuCommands();

  return (
    <header className={cn("no-print z-30", stickyHeader && "sticky top-0")}>
      {/* Title bar */}
      <div className="bar-title flex h-[24px] items-center gap-2 border-b border-border-strong/60 px-2 text-[11px] text-fg">
        <button onClick={() => setMobileOpen(true)} className="flex h-5 w-5 items-center justify-center lg:hidden" aria-label="Open menu">
          <Menu className="h-4 w-4" />
        </button>
        <img src="/logo.svg" alt="" className="h-4 w-4 shrink-0" />
        <p className="min-w-0 flex-1 truncate uppercase">
          <span className="font-bold">{company || "Company not set"}</span>
          <span className="text-fg-muted"> {fy.from.slice(0, 4)}-{fy.to.slice(0, 4)}</span>
          {gstin && <span className="hidden text-fg-muted sm:inline"> [{gstin}]</span>}
          <span className="hidden text-fg-muted md:inline"> – BillBook Accounting &amp; Billing</span>
        </p>
        <div className="flex items-center gap-1">
          <button onClick={toggle} className="flex h-[20px] w-[22px] items-center justify-center rounded-sm hover:bg-primary-soft" aria-label={`Switch to ${resolved === "dark" ? "light" : "dark"} mode`} title="Light / Dark (Alt+T)">
            {resolved === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <NotificationsMenu />
          <UserMenu />
        </div>
      </div>

      <MenuBar />

      {/* Toolbar */}
      {!hideToolbar && (
        <div className="bar-tool flex h-[25px] items-center gap-0 border-b border-border-strong/60 px-1 text-[11px]">
          <div className="hidden min-w-0 flex-1 items-center overflow-hidden lg:flex">
            {TOOLS.map((t, i) => (
              <span key={t.label} className="flex shrink-0 items-center">
                {i === 4 || i === 8 ? <span className="mx-1 h-[16px] w-px bg-border-strong/70" /> : null}
                <button onClick={() => open(t.href)} title={t.title ?? t.label} className={cn("whitespace-nowrap rounded-sm px-1.5 py-px text-fg hover:bg-primary-soft hover:outline hover:outline-1 hover:outline-border-strong", t.style)}>
                  {t.label}
                </button>
              </span>
            ))}
          </div>
          <div className="ml-auto flex w-full justify-end lg:w-auto">
            <GlobalSearch />
          </div>
        </div>
      )}
      {ui}
      <MobileNavigation open={mobileOpen} onClose={() => setMobileOpen(false)} />
    </header>
  );
}
