"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { SETTINGS_SECTIONS, SettingsNav } from "@/components/settings/SettingsNav";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const section = SETTINGS_SECTIONS.find((s) => (s.href === "/settings" ? pathname === s.href : pathname.startsWith(s.href)));
  return (
    <>
      <PageHeader
        title={section ? (section.href === "/settings" ? "Company Information" : section.label) : "Settings"}
        description={section?.description ?? "Configure BillBook to match how your business works."}
        breadcrumbs={[{ label: "Utility", href: "/dashboard" }, { label: "Settings", href: "/settings" }, ...(section ? [{ label: section.label }] : [])]}
      />
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[15rem_1fr]">
        <aside className="lg:sticky lg:top-32 lg:self-start">
          <SettingsNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
