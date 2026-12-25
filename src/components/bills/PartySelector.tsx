"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { advanceFrom } from "@/lib/keyboardNav";
import { Phone, Plus, Search, UserRound } from "lucide-react";
import type { Party } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CustomModal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { BalanceCell } from "@/components/masters/PartyList";
import { PartyFormModal } from "@/components/masters/PartyFormModal";
import { usePartyBalances } from "@/hooks/useBusinessData";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { cn } from "@/utils/cn";
import { useShortcut } from "@/context/ShortcutContext";

/**
 * Party picker for bills: an input plus a lookup button that opens a searchable
 * list of Party Master records filtered by role (customer / supplier).
 */
export function PartySelector({ value, role, onSelect, invalid, disabled, shortcut = true }: { value: string; role?: "Debtor" | "Creditor"; onSelect: (p: Party) => void; invalid?: boolean; disabled?: boolean; shortcut?: boolean }) {
  const [open, setOpen] = useState(false);
  const fieldRef = useRef<HTMLButtonElement>(null);
  const viaKeyboard = useRef(false);
  useShortcut("form.party", () => { viaKeyboard.current = true; setOpen(true); }, shortcut && !disabled);
  const noun = role ?? "Party";
  const [addOpen, setAddOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const parties = useMasterStore((s) => s.parties);
  const balances = usePartyBalances();

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return parties
      .filter((p) => p.status === "Active" && (!role || p.type === role || p.type === "Both"))
      .filter((p) => !term || `${p.name} ${p.mobile} ${p.gstin} ${p.city}`.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [parties, role, q]);

  // Start on the party already chosen, so Enter keeps it.
  useEffect(() => {
    if (open) setCursor(Math.max(0, list.findIndex((p) => p.name === value)));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (p: Party) => {
    onSelect(p);
    setOpen(false);
    setQ("");
    // Picked with the keyboard: continue with the next field of the bill.
    if (viaKeyboard.current) advanceFrom(fieldRef.current);
    viaKeyboard.current = false;
  };

  return (
    <>
      <div className="flex">
        <button
          ref={fieldRef}
          type="button"
          disabled={disabled}
          onClick={(e) => { viaKeyboard.current = e.detail === 0; setOpen(true); }}
          className={cn("field-base flex items-center gap-2 rounded-r-none text-left", invalid && "field-error")}
        >
          <UserRound className="h-4 w-4 shrink-0 text-fg-subtle" />
          <span className={cn("flex-1 truncate", !value && "text-fg-subtle")}>{value || `Select ${noun.toLowerCase()}…`}</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="flex h-8 w-9 shrink-0 items-center justify-center rounded-r border border-l-0 border-border-strong bg-surface-sunken text-fg-muted transition-colors hover:text-primary disabled:opacity-50"
          aria-label={`Search ${noun.toLowerCase()}s`} title="Select party (F4)"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      <CustomModal
        open={open}
        onClose={() => setOpen(false)}
        size="xl"
        title={`Select ${noun}`}
        description="Search by party name, phone number or GSTIN. Details are filled into the bill automatically."
        bodyClassName="p-0"
        footer={
          <>
            <span className="mr-auto text-xs text-fg-subtle">↑ ↓ to navigate · Enter to select</span>
            <Button variant="secondary" onClick={() => setAddOpen(true)}><Plus /> New {noun}</Button>
          </>
        }
      >
        <div className="sticky top-0 z-10 border-b border-border bg-surface p-4">
          <Input
            autoFocus
            leftIcon={<Search />}
            value={q}
            onChange={(e) => { setQ(e.target.value); setCursor(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, list.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
              if (e.key === "Enter" && list[cursor]) { e.preventDefault(); viaKeyboard.current = true; choose(list[cursor]); }
            }}
            placeholder="Type name, phone or GSTIN…"
          />
        </div>
        <div className="divide-y divide-border">
          {list.length === 0 && <p className="py-12 text-center text-sm text-fg-muted">No matching {noun.toLowerCase()}s. Create one with “New {noun}”.</p>}
          {list.map((p, i) => (
            <button
              key={p.id}
              onMouseEnter={() => setCursor(i)}
              onClick={() => choose(p)}
              className={cn("grid w-full grid-cols-1 gap-1 px-5 py-3 text-left transition-colors sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4", i === cursor && "bg-primary-soft/60")}
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[12px] font-bold text-fg">{p.name}</span>
                  <StatusBadge status={p.type} />
                </span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-fg-muted">
                  <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{p.mobile}</span>
                  <span className="font-mono">{p.gstin || "Unregistered"}</span>
                  <span>{p.city}, {p.state}</span>
                </span>
              </span>
              <span className="text-xs sm:text-right">
                <span className="block text-fg-subtle">Balance</span>
                <BalanceCell value={balances.get(p.id) ?? 0} />
              </span>
            </button>
          ))}
        </div>
      </CustomModal>
      <PartyFormModal open={addOpen} onClose={() => setAddOpen(false)} defaultType={role} onSaved={(p) => choose(p)} />
    </>
  );
}
