"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Building, Printer, Calculator, FileText, Keyboard, QrCode, Landmark, Palette, Percent, Receipt, SlidersHorizontal, UsersRound } from "lucide-react";
import { cn } from "@/utils/cn";

export const SETTINGS_SECTIONS = [
  { href: "/settings", label: "Company", description: "Company, currency, formats, erase data", icon: Building },
  { href: "/settings/appearance", label: "Appearance", description: "Theme, colour, density", icon: Palette },
  { href: "/settings/fields", label: "Field Customization", description: "Forms & table columns", icon: SlidersHorizontal },
  { href: "/settings/accounting", label: "Accounting", description: "Financial year, valuation, preferences", icon: Calculator },
  { href: "/settings/vouchers", label: "Vouchers & Payment Modes", description: "Numbering, modes, default accounts", icon: Receipt },
  { href: "/settings/bank-cash", label: "Bank & Cash", description: "Bank accounts, opening cash", icon: Landmark },
  { href: "/settings/billing", label: "Bill Settings", description: "Numbering, terms, bank details", icon: FileText },
  { href: "/settings/invoice", label: "Invoice Designer", description: "Templates, layout, logo, PDF", icon: Printer },
  { href: "/settings/einvoice", label: "E-Invoice", description: "IRN service, QR code on bills", icon: QrCode },
  { href: "/settings/tax", label: "Tax Settings", description: "GST, rates, HSN", icon: Percent },
  { href: "/settings/reports", label: "Report Preferences", description: "Period, printing, dashboard", icon: BarChart3 },
  { href: "/settings/shortcuts", label: "Keyboard Shortcuts", description: "View and reassign keys", icon: Keyboard },
  { href: "/settings/users", label: "Users & Permissions", description: "Roles and access", icon: UsersRound },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="card flex gap-px overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Settings">
      <div className="panel-head hidden lg:flex">Settings</div>
      {SETTINGS_SECTIONS.map(({ href, label, description, icon: Icon }) => {
        const active = href === "/settings" ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={cn("flex shrink-0 items-start gap-2 px-2 py-1", active ? "bg-select text-fg" : "hover:bg-primary-soft")}>
            <Icon className={cn("mt-px h-3.5 w-3.5", active ? "text-fg" : "text-th")} />
            <span>
              <span className="block text-[12px] font-bold">{label}</span>
              <span className="hidden text-[10.5px] text-fg-muted lg:block">{description}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
