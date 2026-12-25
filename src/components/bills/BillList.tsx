"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Ban, Copy, CreditCard, Eye, FilePlus2, FileText, MoreHorizontal, Pencil, Printer, Trash2 } from "lucide-react";
import type { Bill, BillType } from "@/types";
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
import { BILL_TYPES, BILL_TYPE_LIST } from "@/constants/bills";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { isPosted } from "@/lib/billing";
import { useBillStore } from "@/lib/store/useBillStore";
import { useBooks } from "@/hooks/useBusinessData";
import { billSettlement } from "@/lib/outstanding";
import { AccountingError, cancelBillChecked } from "@/lib/store/transactions";
import { useShortcut } from "@/context/ShortcutContext";
import { Kbd } from "@/components/shortcuts/Kbd";
import { SummaryStrip } from "@/components/common/SummaryStrip";
import { inRange, todayISO } from "@/utils/date";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatDate } from "@/utils/format";
import { InvoicePreviewModal } from "./InvoicePrint";
import { RecordPaymentModal } from "./RecordPaymentModal";
import { ImportExportMenu } from "@/components/common/ImportExportMenu";

type StatusTab = "all" | "Unpaid" | "Partial" | "Paid" | "Draft" | "Cancelled";

/** Listing for one bill type, or every voucher when `type` is omitted. */
export function BillList({ type }: { type?: BillType }) {
  const router = useRouter();
  const toast = useToast();
  const bills = useBillStore((s) => s.bills);
  const saveBill = useBillStore((s) => s.saveBill);
  const peekNumber = useBillStore((s) => s.peekNumber);
  const books = useBooks();
  const deleteBill = useBillStore((s) => s.deleteBill);
  const [tab, setTab] = useState<StatusTab>("all");
  const [typeFilter, setTypeFilter] = useState("");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [search, setSearch] = useState("");
  const [paying, setPaying] = useState<Bill | null>(null);
  const [printing, setPrinting] = useState<Bill | null>(null);
  const [cancelling, setCancelling] = useState<Bill | null>(null);
  const [deleting, setDeleting] = useState<Bill | null>(null);
  const q = useDebounce(search.toLowerCase());
  const settle = useMemo(() => {
    const map = new Map<string, ReturnType<typeof billSettlement>>();
    for (const b of bills) map.set(b.id, billSettlement(b, books.outstanding));
    return map;
  }, [bills, books]);
  const st = (b: Bill) => settle.get(b.id) ?? billSettlement(b, books.outstanding);
  useShortcut("list.new", () => router.push(`/bills/${type ?? "sales"}/new`));

  const scoped = useMemo(() => bills.filter((b) => (type ? b.type === type : !typeFilter || b.type === typeFilter)), [bills, type, typeFilter]);
  const filtered = useMemo(
    () =>
      scoped.filter(
        (b) =>
          (tab === "all" || st(b).status === tab) &&
          inRange(b.date, range.from, range.to) &&
          (!q || `${b.number} ${b.partyName} ${b.supplierInvoiceNo} ${b.partyGstin}`.toLowerCase().includes(q)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scoped, tab, range, q, settle],
  );

  const stats = useMemo(() => {
    const posted = filtered.filter(isPosted);
    return {
      count: posted.length,
      amount: posted.reduce((s, b) => s + b.totals.grandTotal, 0),
      paid: posted.reduce((s, b) => s + st(b).settled, 0),
      balance: posted.reduce((s, b) => s + st(b).outstanding, 0),
      overdue: posted.filter((b) => st(b).overdue).reduce((s, b) => s + st(b).outstanding, 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, settle]);

  const duplicate = (b: Bill) => {
    const copy = saveBill({
      ...b, id: undefined, number: peekNumber(b.type), date: todayISO(), payments: [], status: "Draft",
      totals: { ...b.totals, paid: 0, balance: b.totals.grandTotal },
    });
    toast.success("Duplicated as draft", copy.number);
    router.push(`/bills/${copy.type}/${copy.id}`);
  };

  const counts = (s: StatusTab) => (s === "all" ? scoped.length : scoped.filter((b) => st(b).status === s).length);

  const columns: Column<Bill>[] = [
    {
      key: "number", header: "Bill No.", sortValue: (b) => b.number,
      render: (b) => (
        <Link href={`/bills/${b.type}/${b.id}`} className="font-medium text-fg hover:text-primary">
          {b.number}
          {b.supplierInvoiceNo && <span className="block text-[11px] font-normal text-fg-subtle">Supp: {b.supplierInvoiceNo}</span>}
        </Link>
      ),
    },
    ...(!type ? [{ key: "type", header: "Type", sortValue: (b: Bill) => b.type, render: (b: Bill) => <span className="text-fg-muted">{BILL_TYPES[b.type].label}</span> }] : []),
    { key: "date", header: "Date", sortValue: (b) => b.date + b.createdAt, render: (b) => <span className="text-fg-muted">{formatDate(b.date)}</span> },
    { key: "party", header: type ? BILL_TYPES[type].partyLabel : "Party", sortValue: (b) => b.partyName, render: (b) => <span className="block max-w-[16rem] truncate">{b.partyName}</span> },
    { key: "amount", header: "Amount", align: "right", sortValue: (b) => b.totals.grandTotal, render: (b) => <span className="font-medium">{formatCurrency(b.totals.grandTotal)}</span> },
    { key: "paid", header: "Settled", align: "right", sortValue: (b) => st(b).settled, render: (b) => <span className="text-fg-muted">{formatCurrency(st(b).settled)}</span> },
    {
      key: "balance", header: "Outstanding", align: "right", sortValue: (b) => st(b).outstanding,
      render: (b) => <span className={st(b).outstanding > 0.009 ? "font-medium text-red-700 dark:text-red-400" : "text-fg-subtle"}>{formatCurrency(st(b).outstanding)}</span>,
    },
    {
      key: "dueDate", header: "Due Date", sortValue: (b) => b.dueDate,
      render: (b) => {
        const overdue = st(b).overdue;
        return <span className={overdue ? "font-medium text-red-600 dark:text-red-400" : "text-fg-muted"}>{formatDate(b.dueDate)}{overdue && <span className="block text-[11px]">Overdue</span>}</span>;
      },
    },
    { key: "status", header: "Status", sortValue: (b) => st(b).status, render: (b) => <StatusBadge status={st(b).status} /> },
    {
      key: "actions", header: "", align: "right",
      render: (b) => (
        <Dropdown
          trigger={() => <Button variant="ghost" size="icon-sm" aria-label="Bill actions"><MoreHorizontal /></Button>}
          items={[
            { label: b.status === "Cancelled" ? "View" : "View / Edit", icon: b.status === "Cancelled" ? <Eye /> : <Pencil />, onClick: () => router.push(`/bills/${b.type}/${b.id}`) },
            { label: "Print Preview", icon: <Printer />, onClick: () => setPrinting(b) },
            { label: BILL_TYPES[b.type].direction === "receivable" ? "Record Receipt" : "Record Payment", icon: <CreditCard />, disabled: !isPosted(b) || st(b).outstanding <= 0.009, onClick: () => setPaying(b) },
            { label: "Duplicate", icon: <Copy />, onClick: () => duplicate(b) },
            { divider: true, label: "" },
            ...(b.status === "Draft"
              ? [{ label: "Delete Draft", icon: <Trash2 />, danger: true, onClick: () => setDeleting(b) }]
              : [{ label: "Cancel Bill", icon: <Ban />, danger: true, disabled: b.status === "Cancelled", onClick: () => setCancelling(b) }]),
          ]}
        />
      ),
    },
  ];

  const newType = type ?? "sales";
  return (
    <div className="space-y-3">
      <SummaryStrip
        items={[
          { label: "Bills (posted)", value: stats.count, hint: "matching filters" },
          { label: "Total Amount", value: formatCurrency(stats.amount) },
          { label: "Settled", value: formatCurrency(stats.paid), tone: "positive" },
          { label: "Outstanding", value: formatCurrency(stats.balance), tone: stats.balance > 0 ? "negative" : "default", hint: `${formatCurrency(stats.overdue)} overdue` },
        ]}
      />
      <div className="card">
        <div className="flex flex-col gap-2 border-b border-border bg-surface-muted px-2 py-1">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <Tabs
              value={tab}
              onChange={setTab}
              items={(["all", "Unpaid", "Partial", "Paid", "Draft", "Cancelled"] as StatusTab[]).map((s) => ({ value: s, label: s === "all" ? "All" : s, count: counts(s) }))}
            />
            <div className="flex flex-wrap gap-2">
              <ImportExportMenu
                onExport={() =>
                  exportToExcel(`billbook-${type ?? "all"}-bills`, filtered, [
                    { header: "Bill No", value: (b) => b.number }, { header: "Type", value: (b) => BILL_TYPES[b.type].label }, { header: "Date", value: (b) => b.date },
                    { header: "Party", value: (b) => b.partyName }, { header: "GSTIN", value: (b) => b.partyGstin }, { header: "Taxable", value: (b) => b.totals.taxable },
                    { header: "CGST", value: (b) => b.totals.cgst }, { header: "SGST", value: (b) => b.totals.sgst }, { header: "IGST", value: (b) => b.totals.igst },
                    { header: "Grand Total", value: (b) => b.totals.grandTotal }, { header: "Settled", value: (b) => st(b).settled }, { header: "Outstanding", value: (b) => st(b).outstanding },
                    { header: "Due Date", value: (b) => b.dueDate }, { header: "Status", value: (b) => st(b).status },
                  ])
                }
              />
              {type ? (
                <Button onClick={() => router.push(`/bills/${newType}/new`)}><FilePlus2 /> New {BILL_TYPES[newType].short} <Kbd id="list.new" /></Button>
              ) : (
                <Dropdown
                  trigger={() => <Button><FilePlus2 /> New Bill</Button>}
                  items={BILL_TYPE_LIST.map((m) => ({ label: m.label, onClick: () => router.push(`/bills/${m.type}/new`) }))}
                />
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search bill no., party, GSTIN…" />
            {!type && <FilterDropdown label="Type" value={typeFilter} onChange={setTypeFilter} options={BILL_TYPE_LIST.map((m) => ({ value: m.type, label: m.label }))} />}
            <DateRangePicker value={range} onChange={setRange} />
          </div>
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          rowKey={(b) => b.id}
          initialSort={{ key: "date", dir: "desc" }}
          rowClassName={(b) => (b.status === "Cancelled" ? "opacity-60" : undefined)}
          empty={
            <EmptyState
              icon={<FileText />}
              title="No bills found"
              description="No bills match the current filters."
              action={<Button onClick={() => router.push(`/bills/${newType}/new`)}><FilePlus2 /> Create {BILL_TYPES[newType].label}</Button>}
            />
          }
        />
      </div>
      <RecordPaymentModal bill={paying} onClose={() => setPaying(null)} />
      <InvoicePreviewModal bill={printing} open={Boolean(printing)} onClose={() => setPrinting(null)} />
      <ConfirmationDialog
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => {
          if (!cancelling) return;
          try {
            const r = cancelBillChecked(cancelling.id);
            toast.success("Bill cancelled", r.released > 0 ? `${cancelling.number}: ${formatCurrency(r.released)} from ${r.vouchers.join(", ")} released to on-account.` : cancelling.number);
          } catch (e) {
            toast.error("Could not cancel", e instanceof AccountingError ? e.message : String(e));
          }
        }}
        title="Cancel bill?"
        message={<><b>{cancelling?.number}</b> will be marked Cancelled. Its entries are reversed from stock, the party ledger and GST; receipts/payments adjusted against it become on-account advances.</>}
        confirmLabel="Cancel Bill"
      />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { deleteBill(deleting.id); toast.success("Draft deleted", deleting.number); } }}
        title="Delete draft?"
        message="Drafts are not posted, so deleting has no effect on stock or outstanding."
      />
    </div>
  );
}
