"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import type { GroupId, LedgerAccount } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { Amt, DrCr } from "@/components/common/Amount";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { FieldWrapper, FormInput, FormSelect } from "@/components/common/FormField";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { Kbd } from "@/components/shortcuts/Kbd";
import { ACCOUNT_GROUPS, GROUP_MAP, USER_LEDGER_GROUPS } from "@/constants/accounts";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { accountBalance, type AccountInfo } from "@/lib/ledger";
import { useAccountStore } from "@/lib/store/useAccountStore";
import { formatDate } from "@/utils/format";
import { cn } from "@/utils/cn";

const NATURE_ORDER = ["Equity", "Liability", "Asset", "Income", "Expense"];

/** Chart of Accounts: groups → ledgers with opening and current balances (Dr/Cr). */
export function LedgerMaster() {
  const books = useBooks();
  const toast = useToast();
  const ledgers = useAccountStore((s) => s.ledgers);
  const deleteLedger = useAccountStore((s) => s.deleteLedger);
  const [q, setQ] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ "sundry-debtors": true, "sundry-creditors": true });
  const [editing, setEditing] = useState<LedgerAccount | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<LedgerAccount | null>(null);
  useShortcut("list.new", () => { setEditing(null); setFormOpen(true); });

  const openingOf = (a: AccountInfo, ob: Map<string, number>) => {
    if (a.kind === "ledger" || a.kind === "cash") return ob.get(a.id) ?? 0;
    const first = (books.byAccount.get(a.id) ?? []).filter((p) => p.kind === "Opening").reduce((s, p) => s + p.debit - p.credit, 0);
    return first;
  };

  const groups = useMemo(() => {
    const all = [...books.accounts.values()];
    const ob = new Map(ledgers.map((l) => [l.id, l.openingBalance]));
    const term = q.trim().toLowerCase();
    return [...ACCOUNT_GROUPS]
      .sort((a, b) => NATURE_ORDER.indexOf(a.nature) - NATURE_ORDER.indexOf(b.nature))
      .map((g) => {
        const items = all
          .filter((a) => a.group === g.id && (!term || a.name.toLowerCase().includes(term)))
          .map((a) => ({ a, opening: openingOf(a, ob), current: accountBalance(books, a.id).closing, entries: books.byAccount.get(a.id)?.length ?? 0 }))
          .sort((x, y) => x.a.name.localeCompare(y.a.name));
        return { g, items, total: items.reduce((s, x) => s + x.current, 0) };
      })
      .filter((x) => x.items.length || !term);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [books, ledgers, q]);

  return (
    <>
      <PageHeader
        title="Chart of Accounts"
        description="Every ledger grouped under its account group. Party and bank ledgers come from their masters; balances are derived from the journal."
        breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Chart of Accounts" }]}
        actions={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Create Ledger <Kbd id="list.new" /></Button>}
      />
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
          <SearchInput value={q} onChange={setQ} placeholder="Search ledgers…" />
          <Button size="sm" variant="ghost" onClick={() => setCollapsed({})}>Expand all</Button>
          <Button size="sm" variant="ghost" onClick={() => setCollapsed(Object.fromEntries(ACCOUNT_GROUPS.map((g) => [g.id, true])))}>Collapse all</Button>
          <span className="ml-auto text-[11px] text-fg-muted">Books begin {formatDate(books.booksBeginDate)}</span>
        </div>
        <table className="table-grid">
          <thead><tr><th>Ledger / Group</th><th>Nature</th><th className="text-right">Opening Balance</th><th className="text-right">Current Balance</th><th className="w-28"></th></tr></thead>
          <tbody>
            {groups.map(({ g, items, total }) => {
              const isCollapsed = collapsed[g.id] && !q;
              return (
                <GroupRows key={g.id}>
                  <tr className="bg-surface-muted">
                    <td colSpan={2} className="font-bold">
                      <button className="flex items-center gap-1.5" onClick={() => setCollapsed((c) => ({ ...c, [g.id]: !c[g.id] }))}>
                        {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        {g.parent ? <span className="text-fg-subtle">{GROUP_MAP.get(g.parent)?.name} ›</span> : null} {g.name}
                        <span className="ml-1 text-xs font-normal text-fg-subtle">({items.length})</span>
                      </button>
                    </td>
                    <td className="text-xs text-fg-subtle">{g.statement === "BS" ? "Balance Sheet" : g.section === "trading" ? "Trading A/c" : "Profit & Loss A/c"}</td>
                    <td className="amt font-bold"><DrCr value={total} /></td>
                    <td></td>
                  </tr>
                  {!isCollapsed && items.map(({ a, opening, current, entries }) => {
                    const ledger = ledgers.find((l) => l.id === a.id);
                    return (
                      <tr key={a.id}>
                        <td className="pl-8">
                          <Link href={a.kind === "party" ? `/masters/parties/${a.id}` : a.kind === "bank" ? `/banking/${a.id}` : `/reports/ledger?account=${a.id}`} className="hover:text-primary">{a.name}</Link>
                          {a.system && <span className="ml-1.5 text-[10.5px] text-fg-subtle">system</span>}
                          {a.status === "Inactive" && <span className="ml-1.5 text-[10.5px] text-amber-700">inactive</span>}
                        </td>
                        <td className="text-[11px] text-fg-muted">{a.kind === "party" ? `Party (${a.partyType})` : a.kind === "bank" ? "Bank" : g.nature}</td>
                        <td className="amt"><DrCr value={opening} /></td>
                        <td className={cn("amt", entries === 0 && "text-fg-subtle")}><DrCr value={current} /></td>
                        <td className="text-right">
                          <Link href={a.kind === "bank" ? `/banking/${a.id}` : a.kind === "party" ? `/reports/ledger?party=${a.id}` : `/reports/ledger?account=${a.id}`} className="inline-flex h-7 w-7 items-center justify-center rounded text-fg-muted hover:bg-surface-sunken hover:text-fg" title="Ledger"><BookOpen className="h-3.5 w-3.5" /></Link>
                          {ledger && (
                            <>
                              <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(ledger); setFormOpen(true); }} aria-label="Alter"><Pencil /></Button>
                              {!ledger.system && <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => setDeleting(ledger)} aria-label="Delete"><Trash2 /></Button>}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </GroupRows>
              );
            })}
          </tbody>
        </table>
        <p className="border-t border-border px-3 py-1.5 text-xs text-fg-subtle">
          Total of all balances: <Amt value={groups.reduce((s, x) => s + x.total, 0)} /> (always 0.00 – every debit has an equal credit).
        </p>
      </div>
      <LedgerFormModal open={formOpen} ledger={editing} onClose={() => setFormOpen(false)} />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const used = (books.byAccount.get(deleting.id) ?? []).some((p) => p.kind !== "Opening");
          if (used) { toast.error("Cannot delete", `${deleting.name} has vouchers posted. Mark it Inactive instead.`); return; }
          try { deleteLedger(deleting.id); toast.success("Ledger deleted", deleting.name); } catch (e) { toast.error("Cannot delete", String(e)); }
        }}
        title={`Delete ledger ${deleting?.name}?`}
        message="Only ledgers without vouchers can be deleted. Its opening balance (if any) is removed from the Capital Account."
      />
    </>
  );
}

function GroupRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function LedgerFormModal({ open, ledger, onClose, defaultGroup }: { open: boolean; ledger?: LedgerAccount | null; onClose: () => void; defaultGroup?: GroupId }) {
  const upsertLedger = useAccountStore((s) => s.upsertLedger);
  const books = useBooks();
  const toast = useToast();
  const [form, setForm] = useState({ name: "", group: "indirect-expenses" as GroupId, opening: "", side: "Dr" as "Dr" | "Cr", description: "", status: "Active" as "Active" | "Inactive" });
  const [error, setError] = useState("");
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setError("");
      setForm(ledger
        ? { name: ledger.name, group: ledger.group, opening: ledger.openingBalance ? String(Math.abs(ledger.openingBalance)) : "", side: ledger.openingBalance < 0 ? "Cr" : "Dr", description: ledger.description, status: ledger.status }
        : { name: "", group: defaultGroup ?? "indirect-expenses", opening: "", side: GROUP_MAP.get(defaultGroup ?? "indirect-expenses")?.side ?? "Dr", description: "", status: "Active" });
    }
  }
  const groups = ledger?.system ? [ledger.group] : [...new Set([...USER_LEDGER_GROUPS, ...(ledger ? [ledger.group] : [])])];
  const isPL = GROUP_MAP.get(form.group)?.statement === "PL";
  const save = () => {
    const amount = Number(form.opening) || 0;
    if (amount < 0) return setError("Enter a positive amount and choose Dr or Cr");
    try {
      const l = upsertLedger({ id: ledger?.id, name: form.name, group: form.group, openingBalance: isPL ? 0 : form.side === "Cr" ? -amount : amount, description: form.description, status: form.status, system: ledger?.system });
      toast.success(ledger ? "Ledger altered" : "Ledger created", l.name);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <CustomModal open={open} onClose={onClose} size="md" title={ledger ? "Alter Ledger" : "Create Ledger"} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save</Button></>}>
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <FormInput label="Ledger Name" required autoFocus value={form.name} error={error} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(""); }} wrapperClassName="col-span-2" />
        <FormSelect label="Under Group" value={form.group} disabled={ledger?.system} onChange={(e) => setForm({ ...form, group: e.target.value as GroupId, side: GROUP_MAP.get(e.target.value as GroupId)?.side ?? "Dr" })} options={groups.map((g) => ({ value: g, label: `${GROUP_MAP.get(g)?.name} (${GROUP_MAP.get(g)?.nature})` }))} wrapperClassName="col-span-2" />
        <FieldWrapper label={`Opening Balance (as on ${formatDate(books.booksBeginDate)})`} hint={isPL ? "Income & expense ledgers start every period at zero." : undefined} className="col-span-2">
          <div className="flex">
            <input type="number" min={0} step="0.01" disabled={isPL || ledger?.id === "capital"} className="field-base rounded-r-none text-right tabular-nums" value={form.opening} onChange={(e) => setForm({ ...form, opening: e.target.value })} placeholder="0.00" />
            <select disabled={isPL || ledger?.id === "capital"} className="field-base w-20 rounded-l-none border-l-0" value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value as "Dr" | "Cr" })} aria-label="Dr or Cr"><option>Dr</option><option>Cr</option></select>
          </div>
        </FieldWrapper>
        <FormInput label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <FormSelect label="Status" options={["Active", "Inactive"]} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "Active" | "Inactive" })} />
        <button type="submit" className="hidden" />
      </form>
    </CustomModal>
  );
}
