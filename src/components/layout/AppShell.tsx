"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import { PageSkeleton } from "@/components/common/LoadingSkeleton";
import { CommandPalette } from "@/components/shortcuts/CommandPalette";
import { ShortcutHelp } from "@/components/shortcuts/ShortcutHelp";
import { NAVIGATION, REPORTS } from "@/constants/navigation";
import { useShortcut } from "@/context/ShortcutContext";
import { useTheme } from "@/context/ThemeContext";
import { useHydrated } from "@/hooks/useHydrated";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { configureFormatting } from "@/utils/format";
import { cn } from "@/utils/cn";
import { MainHeader } from "./MainHeader";
import { KeyboardNavigator } from "./KeyboardNavigator";
import { StatusBar } from "./StatusBar";

const PAGES = [...NAVIGATION.flatMap((n) => n.children ?? []), ...REPORTS.flatMap((g) => g.items)];
const EXTRA: [RegExp, string][] = [
  [/^\/bills\/sales\/new/, "Sales Bill – New"], [/^\/bills\/purchase\/new/, "Purchase Bill – New"], [/^\/bills\/sales-return\/new/, "Credit Note – New"],
  [/^\/bills\/purchase-return\/new/, "Debit Note – New"], [/^\/bills\/sales\//, "Sales Bill"], [/^\/bills\/purchase\//, "Purchase Bill"],
  [/^\/bills\/sales-return\//, "Credit Note"], [/^\/bills\/purchase-return\//, "Debit Note"], [/^\/vouchers\/receipt/, "Receipt Entry"],
  [/^\/vouchers\/payment/, "Payment Entry"], [/^\/vouchers\/contra/, "Contra Voucher"], [/^\/vouchers\/journal/, "Journal Voucher"],
  [/^\/vouchers/, "Vouchers"], [/^\/banking\//, "Bank / Cash Account"], [/^\/masters\/parties\//, "Party Profile"], [/^\/masters$/, "Masters"],
  [/^\/settings\/invoice/, "Invoice / Bill Designer"], [/^\/settings/, "Settings"],
];

/** Window caption for the current route (like an MDI child window title). */
export function windowTitle(pathname: string): string {
  const exact = PAGES.find((p) => p.href === pathname);
  if (exact) return exact.label;
  for (const [re, label] of EXTRA) if (re.test(pathname)) return label;
  const prefix = PAGES.filter((p) => pathname.startsWith(`${p.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  return prefix?.label ?? "BillBook";
}

/** Application frame: auth guard, title/menu/tool bars, desktop with a child window, status bar. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Safety net: a page change with no dialog open must never leave the page unscrollable.
  useEffect(() => {
    if (!document.querySelector('[role="dialog"][aria-modal="true"]')) document.body.style.overflow = "";
  }, [pathname]);
  const router = useRouter();
  const hydrated = useHydrated();
  const authenticated = useSettingsStore((s) => s.auth.isAuthenticated);
  const currency = useSettingsStore((s) => s.general.currency);
  const dateFormat = useSettingsStore((s) => s.general.dateFormat);
  const { toggle } = useTheme();
  // The login page and the e-invoice copy opened from a bill's QR code need no sign-in and no app frame.
  const isLogin = pathname.startsWith("/login") || pathname.startsWith("/e-invoice");
  const isDesktop = pathname === "/dashboard" || pathname === "/";
  const [maximized, setMaximized] = useState(true);
  useShortcut("nav.theme", toggle, !isLogin);

  configureFormatting({ currency, dateFormat });

  useEffect(() => {
    if (hydrated && !authenticated && !isLogin) router.replace("/login");
  }, [hydrated, authenticated, isLogin, router]);

  if (isLogin) return <>{children}<KeyboardNavigator /></>;
  const ready = hydrated && authenticated;

  return (
    <div className="flex min-h-screen flex-col">
      {ready && <MainHeader />}
      <main className="desk-bg flex-1 p-1.5 sm:p-2" key={`${currency}-${dateFormat}`}>
        {!ready ? (
          <PageSkeleton />
        ) : isDesktop ? (
          children
        ) : (
          <section className={cn("win mx-auto flex min-h-full flex-col", maximized ? "max-w-none" : "max-w-[1280px]")} aria-label={windowTitle(pathname)}>
            <div className="win-title bar-title no-print">
              <img src="/logo.svg" alt="" className="h-3.5 w-3.5" />
              <span className="min-w-0 flex-1 truncate text-fg">{windowTitle(pathname)}</span>
              <button onClick={() => setMaximized((m) => !m)} className="btn-desk flex h-[17px] w-[21px] items-center justify-center rounded-sm" title={maximized ? "Restore down" : "Maximise"} aria-label={maximized ? "Restore window size" : "Maximise window"}>
                {maximized ? <Minimize2 className="h-2.5 w-2.5" strokeWidth={3} /> : <Maximize2 className="h-2.5 w-2.5" strokeWidth={3} />}
              </button>
              <button onClick={() => router.push("/dashboard")} className="flex h-[17px] w-[21px] items-center justify-center rounded-sm border border-[#a33] bg-gradient-to-b from-[#e88] to-[#c33] text-white hover:brightness-110" title="Close window (back to dashboard)" aria-label="Close window">
                <X className="h-3 w-3" strokeWidth={3} />
              </button>
            </div>
            <div className="min-w-0 flex-1 p-2 sm:p-3">{children}</div>
          </section>
        )}
      </main>
      {ready && <StatusBar />}
      {ready && <CommandPalette />}
      {ready && <ShortcutHelp />}
      <KeyboardNavigator />
    </div>
  );
}
