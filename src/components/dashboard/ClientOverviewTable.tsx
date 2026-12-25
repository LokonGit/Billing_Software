"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Eye, MoreHorizontal, Pencil, Power, Trash2, UserPlus } from "lucide-react";
import type { Client } from "@/types";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { Tabs } from "@/components/ui/Tabs";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { EmptyState } from "@/components/common/EmptyState";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { PLANS } from "@/constants/options";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { useClientStore } from "@/lib/store/useClientStore";
import { relativeTime } from "@/utils/date";
import { formatDate, initials } from "@/utils/format";
import { ClientFormModal } from "./ClientFormModal";

type StatusFilter = "all" | "Active" | "Inactive";

/** Client (tenant) listing with status tabs, plan filter, search and row actions. Used on the dashboard and the Clients page. */
export function ClientOverviewTable({ pageSize = 10, title = "Client Overview", startWithForm = false }: { pageSize?: number; title?: string; startWithForm?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const clients = useClientStore((s) => s.clients);
  const toggleStatus = useClientStore((s) => s.toggleStatus);
  const deleteClient = useClientStore((s) => s.deleteClient);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [plan, setPlan] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Client | null>(null);
  const [formOpen, setFormOpen] = useState(startWithForm);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const q = useDebounce(search.toLowerCase());

  const filtered = useMemo(
    () =>
      clients.filter(
        (c) =>
          (status === "all" || c.status === status) &&
          (!plan || c.plan === plan) &&
          (!q || `${c.name} ${c.company} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(q)),
      ),
    [clients, status, plan, q],
  );

  const columns: Column<Client>[] = [
    {
      key: "name", header: "Client", sortValue: (c) => c.name,
      render: (c) => (
        <Link href={`/clients/${c.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{initials(c.name)}</span>
          <span className="font-medium text-fg hover:text-primary">{c.name}</span>
        </Link>
      ),
    },
    { key: "company", header: "Company", sortValue: (c) => c.company, render: (c) => <span className="text-fg">{c.company}</span> },
    { key: "email", header: "Email", render: (c) => <span className="text-fg-muted">{c.email}</span> },
    { key: "phone", header: "Phone", render: (c) => <span className="tabular-nums text-fg-muted">{c.phone}</span> },
    { key: "registeredAt", header: "Registered", sortValue: (c) => c.registeredAt, render: (c) => <span className="text-fg-muted">{formatDate(c.registeredAt)}</span> },
    { key: "plan", header: "Plan", sortValue: (c) => PLANS.indexOf(c.plan), render: (c) => <StatusBadge status={c.plan} /> },
    { key: "status", header: "Status", sortValue: (c) => c.status, render: (c) => <StatusBadge status={c.status} /> },
    { key: "lastActive", header: "Last Active", sortValue: (c) => c.lastActive, render: (c) => <span className="text-fg-muted">{relativeTime(c.lastActive)}</span> },
    {
      key: "actions", header: "", align: "right",
      render: (c) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Dropdown
            trigger={() => <Button variant="ghost" size="icon-sm" aria-label="Actions"><MoreHorizontal /></Button>}
            items={[
              { label: "View details", icon: <Eye />, onClick: () => router.push(`/clients/${c.id}`) },
              { label: "Edit client", icon: <Pencil />, onClick: () => { setEditing(c); setFormOpen(true); } },
              { label: c.status === "Active" ? "Deactivate" : "Activate", icon: <Power />, onClick: () => { toggleStatus(c.id); toast.success(`${c.company} ${c.status === "Active" ? "deactivated" : "activated"}`); } },
              { divider: true, label: "" },
              { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => setDeleting(c) },
            ]}
          />
        </div>
      ),
    },
  ];

  const counts = { all: clients.length, Active: clients.filter((c) => c.status === "Active").length, Inactive: clients.filter((c) => c.status === "Inactive").length };

  return (
    <div className="card">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-[15px] font-semibold">{title}</h3>
          <Tabs
            size="sm"
            value={status}
            onChange={setStatus}
            items={[
              { value: "all", label: "All Clients", count: counts.all },
              { value: "Active", label: "Active", count: counts.Active },
              { value: "Inactive", label: "Inactive", count: counts.Inactive },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search clients…" className="sm:w-60" />
          <FilterDropdown label="Plan" value={plan} onChange={setPlan} options={PLANS} />
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <UserPlus /> Add Client
          </Button>
        </div>
      </div>
      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(c) => c.id}
        pageSize={pageSize}
        initialSort={{ key: "registeredAt", dir: "desc" }}
        onRowClick={(c) => router.push(`/clients/${c.id}`)}
        empty={<EmptyState title="No clients match" description="Change the status tab, plan filter or search term." />}
      />
      <ClientFormModal open={formOpen} onClose={() => setFormOpen(false)} client={editing} />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { deleteClient(deleting.id); toast.success("Client deleted", deleting.company); } }}
        title="Delete client?"
        message={<>This permanently removes <b>{deleting?.company}</b> and its workspace data.</>}
      />
    </div>
  );
}
