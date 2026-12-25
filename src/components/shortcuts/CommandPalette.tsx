"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, BookOpen, Landmark, ListTree, Plus, Search, Users, type LucideIcon } from "lucide-react";
import { isAction, NAVIGATION, REPORTS } from "@/constants/navigation";
import { SHORTCUTS } from "@/constants/shortcuts";
import { useShortcutContext } from "@/context/ShortcutContext";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { cn } from "@/utils/cn";
import { Kbd } from "./Kbd";

interface Command { id: string; group: string; label: string; hint?: string; href: string; icon: LucideIcon; shortcut?: string; keywords?: string }

/** Ctrl+K: jump to any screen, voucher, report, party, ledger or bank account. */
export function CommandPalette() {
  const { paletteOpen: open, setPaletteOpen } = useShortcutContext();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const parties = useMasterStore((s) => s.parties);
  const ledgers = useAccountStore((s) => s.ledgers);
  const banks = useAccountStore((s) => s.banks);

  const commands = useMemo<Command[]>(() => {
    const out: Command[] = [];
    const seen = new Set<string>();
    const add = (c: Command) => { if (!seen.has(c.href + c.group)) { seen.add(c.href + c.group); out.push(c); } };
    for (const s of SHORTCUTS) if (s.href && s.href.endsWith("/new")) add({ id: s.id, group: "Create", label: `New ${s.label}`, href: s.href, icon: Plus, shortcut: s.id });
    for (const n of NAVIGATION) {
      if (!n.children) add({ id: n.href, group: "Go to", label: n.label, href: n.href, icon: n.icon, shortcut: n.shortcut });
      for (const c of (n.children ?? []).filter((x) => !isAction(x.href))) add({ id: c.href, group: "Go to", label: c.label, hint: c.description, href: c.href, icon: c.icon, shortcut: c.shortcut });
    }
    for (const g of REPORTS) for (const r of g.items) add({ id: r.href, group: "Reports", label: r.label, hint: g.group, href: r.href, icon: r.icon, shortcut: r.shortcut });
    for (const b of banks) add({ id: b.id, group: "Bank & Cash", label: b.name, hint: `${b.bankName} · ${b.accountNumber.slice(-4).padStart(8, "•")}`, href: `/banking/${b.id}`, icon: Landmark });
    for (const p of parties) {
      add({ id: p.id, group: "Parties", label: p.name, hint: `${p.type} · ${p.city}`, href: `/masters/parties/${p.id}`, icon: Users, keywords: `${p.mobile} ${p.gstin}` });
      add({ id: `${p.id}-l`, group: "Party Ledgers", label: `Ledger: ${p.name}`, href: `/reports/ledger?party=${p.id}`, icon: BookOpen });
    }
    for (const l of ledgers) add({ id: l.id, group: "Ledgers", label: l.name, href: `/reports/ledger?account=${l.id}`, icon: ListTree });
    return out;
  }, [parties, ledgers, banks]);

  const filtered = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return commands.filter((c) => c.group === "Create" || c.group === "Go to" || c.group === "Reports").slice(0, 40);
    return commands.filter((c) => terms.every((t) => `${c.label} ${c.hint ?? ""} ${c.group} ${c.keywords ?? ""}`.toLowerCase().includes(t))).slice(0, 60);
  }, [commands, q]);

  useEffect(() => { setCursor(0); }, [q]);
  useEffect(() => {
    if (open) { setQ(""); setTimeout(() => inputRef.current?.focus(), 0); }
  }, [open]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  if (!open || typeof document === "undefined") return null;
  const close = () => setPaletteOpen(false);
  const go = (c: Command) => { close(); router.push(c.href); };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="absolute inset-0 bg-slate-950/40" onClick={close} />
      <div className="relative w-full max-w-xl overflow-hidden rounded-sm border border-border bg-surface shadow-pop">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="h-4 w-4 text-fg-subtle" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, filtered.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
              else if (e.key === "Enter" && filtered[cursor]) { e.preventDefault(); go(filtered[cursor]); }
              else if (e.key === "Escape") { e.preventDefault(); close(); }
            }}
            placeholder="Type a command, report, party or ledger…"
            className="h-11 flex-1 bg-transparent text-[13px] outline-none placeholder:text-fg-subtle"
            aria-label="Command"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[55vh] overflow-y-auto py-1 scrollbar-thin">
          {filtered.length === 0 && <p className="px-4 py-8 text-center text-fg-muted">No matching commands</p>}
          {filtered.map((c, i) => {
            const Icon = c.icon;
            const showGroup = i === 0 || filtered[i - 1].group !== c.group;
            return (
              <div key={c.group + c.id}>
                {showGroup && <p className="section-title px-3 pb-1 pt-2">{c.group}</p>}
                <button
                  data-idx={i}
                  onMouseMove={() => setCursor(i)}
                  onClick={() => go(c)}
                  className={cn("flex h-8 w-full items-center gap-2.5 px-3 text-left", i === cursor && "bg-primary-soft")}
                >
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", i === cursor ? "text-primary" : "text-fg-subtle")} />
                  <span className="truncate font-medium">{c.label}</span>
                  {c.hint && <span className="truncate text-xs text-fg-subtle">{c.hint}</span>}
                  <span className="ml-auto flex items-center gap-2">
                    {c.shortcut && <Kbd id={c.shortcut} />}
                    {i === cursor && <ArrowRight className="h-3.5 w-3.5 text-primary" />}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-border bg-surface-muted px-3 py-1.5 text-[11px] text-fg-subtle">
          <span><kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> navigate</span>
          <span><kbd className="kbd">Enter</kbd> open</span>
          <span className="ml-auto">Shortcuts: <Kbd id="nav.help" /></span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
