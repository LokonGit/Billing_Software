"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Pencil, Plus, Trash2, Users } from "lucide-react";
import type { Party } from "@/types";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import type { Column } from "@/components/common/DataTable";
import { DynamicTable } from "@/components/common/DynamicTable";
import { EmptyState } from "@/components/common/EmptyState";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { ImportExportMenu } from "@/components/common/ImportExportMenu";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { INDIAN_STATES } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { usePartyBalances } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { displayValue, visibleFields } from "@/lib/dynamicFields";
import { normalizeParty, recordFromCsv } from "@/lib/masterRecords";
import { useBillStore } from "@/lib/store/useBillStore";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, initials } from "@/utils/format";
import { PartyFormModal } from "./PartyFormModal";

type TypeTab = "all" | "Debtor" | "Creditor" | "Both";

export function BalanceCell({ value }: { value: number }) {
  if (Math.abs(value) < 0.01) return <span className="text-fg-subtle">{formatCurrency(0)}</span>;
  return (
    <span className={value > 0 ? "font-medium text-green" : "font-medium text-amber-600 dark:text-amber-400"}>
      {formatCurrency(Math.abs(value))} <span className="text-[11px] font-normal text-fg-subtle">{value > 0 ? "Dr" : "Cr"}</span>
    </span>
  );
}

/** Party Master listing with type tabs, filters, current balances and CRUD. */
export function PartyList() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const parties = useMasterStore((s) => s.parties);
  const deleteParty = useMasterStore((s) => s.deleteParty);
  const importParties = useMasterStore((s) => s.importParties);
  const bills = useBillStore((s) => s.bills);
  const fields = useFieldStore((s) => s.config.party);
  const balances = usePartyBalances();

  const [tab, setTab] = useState<TypeTab>("all");
  const [search, setSearch] = useState("");
  const [state, setState] = useState("");
  const [status, setStatus] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Party | null>(null);
  const [deleting, setDeleting] = useState<Party | null>(null);
  const q = useDebounce(search.toLowerCase());

  useEffect(() => {
    const id = params.get("edit");
    if (id) {
      const p = parties.find((x) => x.id === id);
      if (p) { setEditing(p); setFormOpen(true); }
    }
    if (params.get("new") === "1") { setEditing(null); setFormOpen(true); }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(
    () =>
      parties.filter(
        (p) =>
          (tab === "all" || p.type === tab) &&
          (!state || p.state === state) &&
          (!status || p.status === status) &&
          (!q || `${p.name} ${p.contactPerson} ${p.mobile} ${p.gstin} ${p.city} ${p.email}`.toLowerCase().includes(q)),
      ),
    [parties, tab, state, status, q],
  );

  const renderers = useMemo(
    () => ({
      name: (p: Party) => (
        <Link href={`/masters/parties/${p.id}`} className="flex items-center gap-2 text-left">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-primary-soft text-[10px] font-bold text-primary">{initials(p.name)}</span>
          <span className="max-w-[15rem] truncate font-medium text-fg hover:text-primary">{p.name}</span>
        </Link>
      ),
      type: (p: Party) => <StatusBadge status={p.type} />,
      gstin: (p: Party) => <span className="font-mono text-[11px] text-fg-muted">{p.gstin || "—"}</span>,
      openingBalance: (p: Party) => <BalanceCell value={p.openingBalance} />,
      mobile: (p: Party) => <span className="tabular-nums text-fg-muted">{p.mobile}</span>,
      status: (p: Party) => <StatusBadge status={p.status} />,
    }),
    [],
  );

  const balanceCol: Column<Party> = { key: "currentBalance", header: "Current Balance", align: "right", sortValue: (p) => balances.get(p.id) ?? 0, render: (p) => <BalanceCell value={balances.get(p.id) ?? 0} /> };
  const anchor = visibleFields(fields).some((f) => f.key === "openingBalance" && f.showInTable) ? "openingBalance" : undefined;

  const extraColumns: Column<Party>[] = [
    ...(anchor ? [] : [balanceCol]),
    ...(visibleFields(fields).some((f) => f.key === "status" && f.showInTable) ? [] : [{ key: "status", header: "Status", sortValue: (p: Party) => p.status, render: (p: Party) => <StatusBadge status={p.status} /> }]),
    {
      key: "actions", header: "Actions", align: "right",
      render: (p) => (
        <div className="flex justify-end gap-0.5">
          <Button variant="ghost" size="icon-sm" onClick={() => router.push(`/masters/parties/${p.id}?tab=ledger`)} aria-label="Ledger" title="Party ledger"><BookOpen /></Button>
          <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(p); setFormOpen(true); }} aria-label="Edit"><Pencil /></Button>
          <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => setDeleting(p)} aria-label="Delete"><Trash2 /></Button>
        </div>
      ),
    },
  ];

  const counts = { all: parties.length, Debtor: 0, Creditor: 0, Both: 0 };
  for (const p of parties) counts[p.type]++;
  const hasBills = deleting ? bills.some((b) => b.partyId === deleting.id) : false;

  return (
    <div className="card">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "all", label: "All Parties", count: counts.all },
              { value: "Debtor", label: "Debtors (Sundry)", count: counts.Debtor },
              { value: "Creditor", label: "Creditors (Sundry)", count: counts.Creditor },
              { value: "Both", label: "Both", count: counts.Both },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <ImportExportMenu
              onExport={() => {
                const cols = visibleFields(fields).map((f) => ({ header: f.label, value: (p: Party) => displayValue(f, p[f.key]) }));
                exportToExcel("billbook-parties", filtered, [...cols, { header: "Current Balance", value: (p: Party) => balances.get(p.id) ?? 0 }]);
              }}
              templateHint="CSV with headers matching field labels or keys (e.g. Party Name, Party Type, Mobile Number, City, State)."
              onImport={(rows) => {
                const valid = rows.map((r) => recordFromCsv(r, fields)).filter((r) => r.name).map(normalizeParty);
                return valid.length ? importParties(valid) : 0;
              }}
            />
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Add Party</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, GSTIN, city…" />
          <FilterDropdown label="State" value={state} onChange={setState} options={INDIAN_STATES.filter((s) => parties.some((p) => p.state === s))} />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={["Active", "Inactive"]} />
        </div>
      </div>
      <DynamicTable<Party>
        fields={fields}
        data={filtered}
        renderers={renderers}
        insertAfter={anchor ? { [anchor]: [balanceCol] } : {}}
        extraColumns={extraColumns}
        initialSort={{ key: "name", dir: "asc" }}
        empty={<EmptyState icon={<Users />} title="No parties found" description="Adjust filters or add a new customer/supplier." />}
      />
      <PartyFormModal open={formOpen} onClose={() => { setFormOpen(false); if (params.toString()) router.replace("/masters/parties"); }} party={editing} />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { deleteParty(deleting.id); toast.success("Party deleted", deleting.name); } }}
        title="Delete party?"
        message={
          <>
            <b>{deleting?.name}</b> will be removed from the Party Master.
            {hasBills && <span className="mt-2 block text-amber-600">This party has existing bills. Consider marking it Inactive instead.</span>}
          </>
        }
      />
    </div>
  );
}
