"use client";
import Link from "next/link";
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, FilePlus2, NotebookPen, Package, ShoppingCart, Users } from "lucide-react";
import { Kbd } from "@/components/shortcuts/Kbd";

const ACTIONS = [
  { label: "Sales Invoice", href: "/bills/sales/new", icon: FilePlus2, shortcut: "vch.sales" },
  { label: "Purchase Bill", href: "/bills/purchase/new", icon: ShoppingCart, shortcut: "vch.purchase" },
  { label: "Receipt", href: "/vouchers/receipt/new", icon: ArrowDownToLine, shortcut: "vch.receipt" },
  { label: "Payment", href: "/vouchers/payment/new", icon: ArrowUpFromLine, shortcut: "vch.payment" },
  { label: "Contra (Bank/Cash)", href: "/vouchers/contra/new", icon: ArrowLeftRight, shortcut: "vch.contra" },
  { label: "Journal", href: "/vouchers/journal/new", icon: NotebookPen, shortcut: "vch.journal" },
  { label: "Party", href: "/masters/parties?new=1", icon: Users, shortcut: "mst.parties" },
  { label: "Item", href: "/masters/items?new=1", icon: Package, shortcut: "mst.items" },
];

/** Voucher entry gateway with the keyboard shortcut for each voucher type. */
export function QuickActions() {
  return (
    <div className="card">
      <div className="border-b border-border bg-surface-muted px-2 py-1"><h3 className="section-title">Voucher entry</h3></div>
      <ul className="divide-y divide-border">
        {ACTIONS.map(({ label, href, icon: Icon, shortcut }) => (
          <li key={label}>
            <Link href={href} className="group flex items-center gap-2.5 px-3 py-[7px] text-[12px] hover:bg-surface-muted">
              <Icon className="h-4 w-4 text-fg-subtle group-hover:text-primary" />
              <span className="flex-1 group-hover:text-primary">{label}</span>
              <Kbd id={shortcut} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
