"use client";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { AlertTriangle, Bell, Clock, PackageX, ShieldCheck } from "lucide-react";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useOutstanding, useStock } from "@/hooks/useBusinessData";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { lastBackupAt } from "@/lib/backup";
import { formatCurrency } from "@/utils/format";
import { cn } from "@/utils/cn";

interface Note { id: string; title: string; body: string; href: string; tone: "danger" | "warning" | "info"; icon: typeof Bell }

/** Notifications derived from live data: low stock, overdue receivables, system notices. */
export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);
  const items = useMasterStore((s) => s.items);
  const stock = useStock();
  const outstanding = useOutstanding();
  const readAt = useSettingsStore((s) => s.notificationsReadAt);
  const markRead = useSettingsStore((s) => s.markNotificationsRead);

  const notes = useMemo<Note[]>(() => {
    const list: Note[] = [];
    const out = items.filter((i) => i.status === "Active" && stock.get(i.id)?.status === "Out of Stock");
    const low = items.filter((i) => i.status === "Active" && stock.get(i.id)?.status === "Low Stock");
    if (out.length) list.push({ id: "out", title: `${out.length} item${out.length > 1 ? "s" : ""} out of stock`, body: out.slice(0, 2).map((i) => i.name).join(", "), href: "/reports/stock", tone: "danger", icon: PackageX });
    if (low.length) list.push({ id: "low", title: `${low.length} item${low.length > 1 ? "s" : ""} below minimum stock`, body: low.slice(0, 2).map((i) => i.name).join(", "), href: "/reports/stock", tone: "warning", icon: AlertTriangle });
    const overdue = outstanding.filter((r) => r.direction === "receivable" && r.status === "Overdue");
    if (overdue.length) list.push({ id: "od", title: `${overdue.length} overdue receivables`, body: `${formatCurrency(overdue.reduce((s, r) => s + r.outstanding, 0))} pending collection`, href: "/reports/outstanding", tone: "danger", icon: Clock });
    const payables = outstanding.filter((r) => r.direction === "payable" && r.overdueDays === 0);
    if (payables.length) list.push({ id: "pay", title: `${payables.length} supplier bills due soon`, body: `${formatCurrency(payables.reduce((s, r) => s + r.outstanding, 0))} to be paid`, href: "/reports/outstanding", tone: "info", icon: Clock });
    const last = lastBackupAt();
    if (!last || Date.now() - new Date(last).getTime() > 7 * 86_400_000)
      list.push({ id: "sys", title: last ? "Backup is more than a week old" : "No backup taken yet", body: "Utility → Backup Data saves every record to a file.", href: "/dashboard", tone: "warning", icon: ShieldCheck });
    return list;
  }, [items, stock, outstanding]);

  const unread = readAt ? 0 : notes.length;
  const tones = { danger: "text-[rgb(var(--cr))]", warning: "text-amber-600", info: "text-th" };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative flex h-[20px] w-[22px] items-center justify-center rounded-sm text-fg hover:bg-primary-soft" aria-label="Notifications" title="Alerts">
        <Bell className="h-3.5 w-3.5" />
        {unread > 0 && <span className="absolute -right-1 -top-0.5 flex h-3 min-w-3 items-center justify-center bg-red-600 px-0.5 text-[9px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-1 w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-hidden border border-border-strong bg-surface shadow-pop">
          <div className="panel-head justify-between">
            <p>Alerts</p>
            <button onClick={markRead} className="text-[11px] font-normal underline">Mark all as read</button>
          </div>
          <div className="max-h-96 divide-y divide-border overflow-y-auto">
            {notes.length === 0 && <p className="px-3 py-4 text-center text-[12px] text-fg-muted">No alerts.</p>}
            {notes.map((n) => {
              const Icon = n.icon;
              return (
                <Link key={n.id} href={n.href} onClick={close} className="flex gap-2 px-2 py-1.5 hover:bg-primary-soft">
                  <span className={cn("shrink-0 pt-px", tones[n.tone])}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[12px] font-bold text-fg">{n.title}</span>
                    <span className="block truncate text-[11px] text-fg-muted">{n.body}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
