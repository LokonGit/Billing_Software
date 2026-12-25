"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Ban, FilePlus2, MoreHorizontal, Pencil, Printer, RotateCcw, Trash2 } from "lucide-react";
import type { Voucher, VoucherType } from "@/types";
import { Button } from "@/components/ui/Button";
import { Dropdown } from "@/components/ui/Dropdown";
import { Tabs } from "@/components/ui/Tabs";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { DataTable, type Column } from "@/components/common/DataTable";
import { DateRangePicker, type DateRange } from "@/components/common/DateRangePicker";
import { EmptyState } from "@/components/common/EmptyState";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { Amt } from "@/components/common/Amount";
import { Kbd } from "@/components/shortcuts/Kbd";
import { VOUCHER_TYPES } from "@/constants/accounts";
import { useShortcut } from "@/context/ShortcutContext";
import { useToast } from "@/context/ToastContext";
import { useBooks } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { AccountingError, cancelVoucher, deleteVoucher, restoreVoucher } from "@/lib/store/transactions";
import { useVoucherStore } from "@/lib/store/useVoucherStore";
import { inRange } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate, round2 } from "@/utils/format";
import { VoucherPreviewModal } from "./VoucherPrint";

type StatusTab = "all" | "Posted" | "Cancelled";

/** Register / list of one voucher type with filters, totals and actions. */
export function VoucherList({ type }: { type: VoucherType }) {
  const router = useRouter();
  const toast = useToast();
  const books = useBooks();
  const all = useVoucherStore((s) => s.vouchers);
  const meta = VOUCHER_TYPES[type];
  const [tab, setTab] = useState<StatusTab>("Posted");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [mode, setMode] = useState("");
  const [account, setAccount] = useState("");
  const [search, setSearch] = useState("");
  const [printing, setPrinting] = useState<Voucher | null>(null);
  const [cancelling, setCancelling] = useState<Voucher | null>(null);
  const [deleting, setDeleting] = useState<Voucher | null>(null);
  const q = useDebounce(search.toLowerCase());
  const name = (id: string) => books.accounts.get(id)?.name ?? "";
  useShortcut("list.new", () => router.push(`/vouchers/${type}/new`));

  const scoped = useMemo(() => all.filter((v) => v.type === type), [all, type]);
  const filtered = useMemo(
    () =>
      scoped.filter(
        (v) =>
          (tab === "all" || v.status === tab) &&
          inRange(v.date, range.from, range.to) &&
          (!mode || v.mode === mode) &&
          (!account || v.accountId === account || v.toAccountId === account) &&
          (!q || `${v.number} ${v.partyName} ${v.reference} ${v.instrumentNo} ${v.narration} ${v.lines.map((l) => name(l.accountId)).join(" ")}`.toLowerCase().includes(q)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, tab, range, mode, account, q, books],
  );

  const adjusted = (v: Voucher) => round2(v.allocations.reduce((s, a) => s + a.amount, 0));
  const particulars = (v: Voucher) =>
    v.type === "contra" ? `${name(v.accountId)} → ${name(v.toAccountId)}` : v.counterparty === "party" ? v.partyName : v.lines.map((l) => name(l.accountId)).join(", ");

  const posted = filtered.filter((v) => v.status === "Posted");
  const total = round2(posted.reduce((s, v) => s + v.amount, 0));
  const totalAdj = round2(posted.reduce((s, v) => s + adjusted(v), 0));
  const advances = round2(posted.filter((v) => v.counterparty === "party").reduce((s, v) => s + v.amount - adjusted(v), 0));
  const modes = [...new Set(scoped.map((v) => v.mode).filter(Boolean))];
  const accounts = [...new Set(scoped.flatMap((v) => [v.accountId, v.toAccountId]).filter(Boolean))].map((id) => ({ value: id, label: name(id) }));
  const isRP = type === "receipt" || type === "payment";

  const doCancel = (v: Voucher) => { cancelVoucher(v.id); toast.success("Voucher cancelled", `${v.number} – its entries are reversed out of the books.`); };
  const doRestore = (v: Voucher) => {
    try { restoreVoucher(v.id); toast.success("Voucher restored", v.number); }
    catch (e) { toast.error("Cannot restore", e instanceof AccountingError ? e.message : String(e)); }
  };

  const columns: Column<Voucher>[] = [
    { key: "date", header: "Date", sortValue: (v) => v.date + v.createdAt, render: (v) => formatDate(v.date) },
    { key: "number", header: "Vch No.", sortValue: (v) => v.number, render: (v) => <Link href={`/vouchers/${type}/${v.id}`} className="font-medium hover:text-primary">{v.number}</Link> },
    {
      key: "particulars", header: "Particulars", sortValue: particulars,
      render: (v) => (
        <span className="block max-w-[18rem]">
          <span className="block truncate">{particulars(v) || "—"}</span>
          {v.narration && <span className="block truncate text-[11px] text-fg-subtle">{v.narration}</span>}
        </span>
      ),
    },
    ...(type !== "journal" ? [
      { key: "mode", header: "Mode", sortValue: (v: Voucher) => v.mode, render: (v: Voucher) => <span className="text-fg-muted">{v.mode}</span> },
      ...(type !== "contra" ? [{ key: "account", header: type === "receipt" ? "Deposited In" : "Paid From", sortValue: (v: Voucher) => name(v.accountId), render: (v: Voucher) => <span className="text-fg-muted">{name(v.accountId)}</span> }] : []),
      { key: "instrument", header: "Chq / UTR", render: (v: Voucher) => <span className="font-mono text-[11px] text-fg-muted">{v.instrumentNo || "—"}</span> },
    ] : []),
    { key: "amount", header: "Amount", align: "right", sortValue: (v) => v.amount, render: (v) => <Amt value={v.amount} className="font-medium" /> },
    ...(isRP ? [
      { key: "adjusted", header: "Bill-wise", align: "right" as const, sortValue: adjusted, render: (v: Voucher) => <Amt value={adjusted(v)} blankZero /> },
      { key: "onacc", header: "On Account", align: "right" as const, sortValue: (v: Voucher) => (v.counterparty === "party" ? v.amount - adjusted(v) : 0), render: (v: Voucher) => <Amt value={v.counterparty === "party" ? round2(v.amount - adjusted(v)) : 0} blankZero className="text-amber-700 dark:text-amber-400" /> },
    ] : []),
    { key: "status", header: "Status", sortValue: (v) => v.status, render: (v) => <StatusBadge status={v.status} tone={v.status === "Posted" ? "success" : "neutral"} /> },
    {
      key: "actions", header: "", align: "right",
      render: (v) => (
        <Dropdown
          trigger={() => <Button variant="ghost" size="icon-sm" aria-label="Voucher actions"><MoreHorizontal /></Button>}
          items={[
            { label: "Alter", icon: <Pencil />, disabled: v.status === "Cancelled", onClick: () => router.push(`/vouchers/${type}/${v.id}`) },
            { label: "Print", icon: <Printer />, onClick: () => setPrinting(v) },
            { divider: true, label: "" },
            v.status === "Posted"
              ? { label: "Cancel voucher", icon: <Ban />, danger: true, onClick: () => setCancelling(v) }
              : { label: "Restore voucher", icon: <RotateCcw />, onClick: () => doRestore(v) },
            { label: "Delete", icon: <Trash2 />, danger: true, onClick: () => setDeleting(v) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <SummaryStrip
        items={[
          { label: "Vouchers", value: posted.length, hint: `${scoped.filter((v) => v.status === "Cancelled").length} cancelled` },
          { label: type === "receipt" ? "Total Received" : type === "payment" ? "Total Paid" : "Total Amount", value: formatCurrency(total) },
          ...(isRP ? [
            { label: "Adjusted against bills", value: formatCurrency(totalAdj) },
            { label: type === "receipt" ? "Advances received" : "Advances paid", value: formatCurrency(advances), tone: advances > 0 ? ("warning" as const) : ("default" as const) },
          ] : []),
        ]}
      />
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
          <Tabs size="sm" value={tab} onChange={setTab} items={[{ value: "Posted", label: "Posted", count: scoped.filter((v) => v.status === "Posted").length }, { value: "Cancelled", label: "Cancelled", count: scoped.filter((v) => v.status === "Cancelled").length }, { value: "all", label: "All", count: scoped.length }]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Search no., party, UTR, narration…" />
          <DateRangePicker value={range} onChange={setRange} />
          {type !== "journal" && modes.length > 1 && <FilterDropdown label="Mode" value={mode} onChange={setMode} options={modes} />}
          {type !== "journal" && accounts.length > 1 && <FilterDropdown label="Cash/Bank" value={account} onChange={setAccount} options={accounts} />}
          <div className="ml-auto flex gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                exportToExcel(`billbook-${type}-register`, filtered, [
                  { header: "Date", value: (v) => v.date }, { header: "Voucher No", value: (v) => v.number }, { header: "Particulars", value: particulars },
                  { header: "Mode", value: (v) => v.mode }, { header: "Account", value: (v) => name(v.accountId) }, { header: "To Account", value: (v) => name(v.toAccountId) },
                  { header: "Instrument No", value: (v) => v.instrumentNo }, { header: "Reference", value: (v) => v.reference }, { header: "Amount", value: (v) => v.amount },
                  { header: "Adjusted", value: adjusted }, { header: "On Account", value: (v) => (v.counterparty === "party" ? round2(v.amount - adjusted(v)) : 0) },
                  { header: "Narration", value: (v) => v.narration }, { header: "Status", value: (v) => v.status },
                ])
              }
            >
              Export
            </Button>
            <Button onClick={() => router.push(`/vouchers/${type}/new`)}><FilePlus2 /> New {meta.short} <Kbd id="list.new" /></Button>
          </div>
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          rowKey={(v) => v.id}
          pageSize={25}
          initialSort={{ key: "date", dir: "desc" }}
          rowClassName={(v) => (v.status === "Cancelled" ? "opacity-60 line-through decoration-fg-subtle/50" : undefined)}
          empty={<EmptyState title={`No ${meta.plural.toLowerCase()}`} description="Nothing matches the current filters." action={<Button onClick={() => router.push(`/vouchers/${type}/new`)}><FilePlus2 /> New {meta.short}</Button>} />}
        />
      </div>
      <VoucherPreviewModal voucher={printing} onClose={() => setPrinting(null)} />
      <ConfirmationDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancelling && doCancel(cancelling)}
        title={`Cancel ${cancelling?.number}?`}
        message="The voucher stays in the register as Cancelled and its accounting entries are removed: bill-wise adjustments are released and cash/bank balances are restored. It can be restored later."
        confirmLabel="Cancel Voucher"
      />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { deleteVoucher(deleting.id); toast.success("Voucher deleted", deleting.number); } }}
        title={`Delete ${deleting?.number}?`}
        message="The voucher is removed permanently and all its effects on bills, party ledgers and cash/bank are reversed. Prefer Cancel to keep an audit trail."
      />
    </div>
  );
}
