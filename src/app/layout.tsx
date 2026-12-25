import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/styles/globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeProvider, themeInitScript } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { dataEpochScript } from "@/lib/store/legacy";

export const metadata: Metadata = {
  title: { default: "BillBook – Accounting & Billing", template: "%s · BillBook" },
  description: "Customizable accounting, billing and inventory management.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Runs before any store loads: one-time removal of old demo data, then the theme. */}
        <script dangerouslySetInnerHTML={{ __html: dataEpochScript }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>
            <ShortcutProvider>
              <AppShell>{children}</AppShell>
            </ShortcutProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
