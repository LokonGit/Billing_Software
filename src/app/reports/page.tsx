"use client";
import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";
import { Kbd } from "@/components/shortcuts/Kbd";
import { REPORTS } from "@/constants/navigation";

/** Reports gateway: every statement grouped as in the books of account. */
export default function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" description="Every report is computed live from the double-entry ledger – nothing is stored or typed in." breadcrumbs={[{ label: "Home", href: "/dashboard" }, { label: "Reports" }]} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {REPORTS.map((g) => (
          <section key={g.group} className="card">
            <h2 className="section-title border-b border-border bg-surface-muted px-2 py-1">{g.group}</h2>
            <ul className="divide-y divide-border">
              {g.items.map(({ label, href, icon: Icon, description, shortcut }) => (
                <li key={href}>
                  <Link href={href} className="group flex items-center gap-2.5 px-3 py-2 hover:bg-surface-muted">
                    <Icon className="h-4 w-4 shrink-0 text-fg-subtle group-hover:text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium group-hover:text-primary">{label}</span>
                      <span className="block truncate text-[11px] text-fg-muted">{description}</span>
                    </span>
                    {shortcut && <Kbd id={shortcut} />}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
