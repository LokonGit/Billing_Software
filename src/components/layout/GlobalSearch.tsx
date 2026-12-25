"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, FileText, LayoutGrid, ListTree, Package, Receipt, Search, Users } from "lucide-react";
import { NAVIGATION } from "@/constants/navigation";
import { BILL_TYPES } from "@/constants/bills";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useDebounce } from "@/hooks/useDebounce";
import { useBillStore } from "@/lib/store/useBillStore";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { VOUCHER_TYPES } from "@/constants/accounts";
import { REPORTS } from "@/constants/navigation";
import { useShortcut } from "@/context/ShortcutContext";
import { Kbd } from "@/components/shortcuts/Kbd";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { formatCurrency } from "@/utils/format";
import { cn } from "@/utils/cn";

interface Result { id: string; group: string; title: string; subtitle: string; href: string; icon: typeof Search }

/** Searches pages, items, parties, bills and clients. Opens with Ctrl/⌘ + K. */
export function GlobalSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const q = useDebounce(query.trim().toLowerCase(), 120);
  const items = useMasterStore((s) => s.items);
  const parties = useMasterStore((s) => s.parties);
  const bills = useBillStore((s) => s.bills);
  const vouchers = useVoucherStore((s) => s.vouchers);
  const ledgers = useAccountStore((s) => s.ledgers);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside([ref], close, open);

  useShortcut("nav.search", () => {
    inputRef.current?.focus();
    inputRef.current?.select();
    setOpen(true);
  });

  const results = useMemo<Result[]>(() => {
    if (!q) return [];
    const out: Result[] = [];
    const pages = [...NAVIGATION.flatMap((n) => [n, ...(n.children ?? [])]), ...REPORTS.flatMap((g) => g.items)].filter((p, i, arr) => !p.href.startsWith("action:") && arr.findIndex((x) => x.href === p.href) === i);
    for (const p of pages) if (p.label.toLowerCase().includes(q)) out.push({ id: `pg-${p.href}-${p.label}`, group: "Pages", title: p.label, subtitle: p.href, href: p.href, icon: LayoutGrid });
    for (const i of items) if (`${i.name} ${i.code} ${i.barcode}`.toLowerCase().includes(q)) out.push({ id: i.id, group: "Items", title: i.name, subtitle: `${i.code} · ${formatCurrency(i.salesPrice)}`, href: `/masters/items?view=${i.id}`, icon: Package });
    for (const p of parties) if (`${p.name} ${p.mobile} ${p.gstin} ${p.city}`.toLowerCase().includes(q)) out.push({ id: p.id, group: "Parties", title: p.name, subtitle: `${p.type} · ${p.city}`, href: `/masters/parties/${p.id}`, icon: Users });
    for (const l of ledgers) if (l.name.toLowerCase().includes(q)) out.push({ id: l.id, group: "Ledgers", title: l.name, subtitle: "Ledger account", href: `/reports/ledger?account=${l.id}`, icon: ListTree });
    for (const b of bills) if (`${b.number} ${b.partyName}`.toLowerCase().includes(q)) out.push({ id: b.id, group: "Bills", title: `${b.number} · ${b.partyName}`, subtitle: `${BILL_TYPES[b.type].label} · ${formatCurrency(b.totals.grandTotal)}`, href: `/bills/${b.type}/${b.id}`, icon: FileText });
    for (const v of vouchers) if (`${v.number} ${v.partyName ?? ""} ${v.reference ?? ""} ${v.instrumentNo ?? ""}`.toLowerCase().includes(q)) out.push({ id: v.id, group: "Vouchers", title: `${v.number}${v.partyName ? ` · ${v.partyName}` : ""}`, subtitle: `${VOUCHER_TYPES[v.type].label} · ${formatCurrency(v.amount)}`, href: `/vouchers/${v.type}/${v.id}`, icon: Receipt });
    const perGroup = new Map<string, number>();
    return out.filter((r) => {
      const n = (perGroup.get(r.group) ?? 0) + 1;
      perGroup.set(r.group, n);
      return n <= 5;
    });
  }, [q, items, parties, bills, vouchers, ledgers]);

  useEffect(() => setCursor(0), [q]);

  const go = (r: Result) => {
    router.push(r.href);
    setQuery("");
    close();
    inputRef.current?.blur();
  };

  return (
    <div ref={ref} className="relative w-full max-w-xs">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" />
      <input
        ref={inputRef}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
          if (e.key === "Enter" && results[cursor]) go(results[cursor]);
        }}
        placeholder="Search parties, items, bills, vouchers, ledgers…"
        className="field-base h-[22px] pl-7 pr-14 text-[11px]"
        aria-label="Global search"
      />
      <Kbd id="nav.search" className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 sm:inline-flex" />
      {open && q && (
        <div className="absolute right-0 top-full z-50 mt-0.5 max-h-[70vh] w-[26rem] max-w-[90vw] overflow-y-auto border border-border-strong bg-surface py-0.5 shadow-pop scrollbar-thin">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-[12px] text-fg-muted">No results for “{query}”</p>
          ) : (
            results.map((r, i) => {
              const Icon = r.icon;
              const showGroup = i === 0 || results[i - 1].group !== r.group;
              return (
                <div key={r.group + r.id}>
                  {showGroup && <p className="panel-head mt-0.5 h-[18px] text-[11px]">{r.group}</p>}
                  <button onMouseEnter={() => setCursor(i)} onClick={() => go(r)} className={cn("flex w-full items-center gap-2 px-2 py-1 text-left", i === cursor ? "bg-select" : "")}>
                    <Icon className="h-3.5 w-3.5 shrink-0 text-th" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold text-fg">{r.title}</span>
                      <span className="block truncate text-[11px] text-fg-muted">{r.subtitle}</span>
                    </span>
                    {i === cursor && <CornerDownLeft className="h-3.5 w-3.5 text-fg-subtle" />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
