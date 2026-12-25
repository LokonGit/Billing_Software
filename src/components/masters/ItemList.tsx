"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Eye, Package, Pencil, Plus, Trash2 } from "lucide-react";
import type { Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import type { Column } from "@/components/common/DataTable";
import { DynamicTable } from "@/components/common/DynamicTable";
import { EmptyState } from "@/components/common/EmptyState";
import { FilterDropdown } from "@/components/common/FilterDropdown";
import { ImportExportMenu } from "@/components/common/ImportExportMenu";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useToast } from "@/context/ToastContext";
import { useStock } from "@/hooks/useBusinessData";
import { useDebounce } from "@/hooks/useDebounce";
import { displayValue, visibleFields } from "@/lib/dynamicFields";
import { normalizeItem, recordFromCsv } from "@/lib/masterRecords";
import { useBillStore } from "@/lib/store/useBillStore";
import { useFieldStore } from "@/lib/store/useFieldStore";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { exportToExcel } from "@/utils/export";
import { formatCurrency, formatNumber } from "@/utils/format";
import { ItemFormModal } from "./ItemFormModal";
import { ItemViewModal } from "./ItemViewModal";

/** Item Master listing. Columns are driven by field config (`showInTable`). */
export function ItemList() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const items = useMasterStore((s) => s.items);
  const categories = useMasterStore((s) => s.categories);
  const deleteItem = useMasterStore((s) => s.deleteItem);
  const importItems = useMasterStore((s) => s.importItems);
  const bills = useBillStore((s) => s.bills);
  const fields = useFieldStore((s) => s.config.item);
  const stock = useStock();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [viewing, setViewing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const q = useDebounce(search.toLowerCase());

  useEffect(() => {
    const view = params.get("view");
    if (view) setViewing(items.find((i) => i.id === view) ?? null);
    if (params.get("new") === "1") { setEditing(null); setFormOpen(true); }
  }, [params, items]);

  const filtered = useMemo(
    () =>
      items.filter((i) => {
        if (category && i.category !== category) return false;
        if (stockFilter && stock.get(i.id)?.status !== stockFilter) return false;
        if (!q) return true;
        return `${i.name} ${i.code} ${i.barcode} ${i.hsn}`.toLowerCase().includes(q);
      }),
    [items, category, stockFilter, q, stock],
  );

  const renderers = useMemo(
    () => ({
      name: (i: Item) => (
        <button onClick={() => setViewing(i)} className="flex items-center gap-2.5 text-left">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-surface-sunken text-fg-subtle"><Package className="h-4 w-4" /></span>
          <span className="max-w-[16rem] truncate font-medium text-fg hover:text-primary">{i.name}</span>
        </button>
      ),
      code: (i: Item) => <span className="font-mono text-[11px] text-fg-muted">{i.code}</span>,
      barcode: (i: Item) => <span className="font-mono text-xs text-fg-subtle">{i.barcode || "—"}</span>,
      purchasePrice: (i: Item) => formatCurrency(i.purchasePrice),
      salesPrice: (i: Item) => <span className="font-medium">{formatCurrency(i.salesPrice)}</span>,
      mrp: (i: Item) => formatCurrency(i.mrp),
      gstRate: (i: Item) => `${i.gstRate}%`,
      openingStock: (i: Item) => formatNumber(i.openingStock),
      minStock: (i: Item) => formatNumber(i.minStock),
      status: (i: Item) => <StatusBadge status={i.status} />,
    }),
    [],
  );

  const stockColumn: Column<Item> = {
    key: "currentStock", header: "Current Stock", align: "right", sortValue: (i) => stock.get(i.id)?.current ?? 0,
    render: (i) => {
      const s = stock.get(i.id);
      const tone = s?.status === "Out of Stock" ? "text-red-600 dark:text-red-400" : s?.status === "Low Stock" ? "text-amber-600 dark:text-amber-400" : "text-fg";
      return <span className={`font-bold ${tone}`}>{formatNumber(s?.current ?? 0)} <span className="text-xs font-normal text-fg-subtle">{i.unit}</span></span>;
    },
  };

  const extraColumns: Column<Item>[] = [
    { key: "stockStatus", header: "Stock", sortValue: (i) => stock.get(i.id)?.status ?? "", render: (i) => <StatusBadge status={stock.get(i.id)?.status ?? "In Stock"} /> },
    { key: "status", header: "Status", sortValue: (i) => i.status, render: (i) => <StatusBadge status={i.status} /> },
    {
      key: "actions", header: "Actions", align: "right",
      render: (i) => (
        <div className="flex justify-end gap-0.5">
          <Button variant="ghost" size="icon-sm" onClick={() => setViewing(i)} aria-label="View"><Eye /></Button>
          <Button variant="ghost" size="icon-sm" onClick={() => { setEditing(i); setFormOpen(true); }} aria-label="Edit"><Pencil /></Button>
          <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => setDeleting(i)} aria-label="Delete"><Trash2 /></Button>
        </div>
      ),
    },
  ];

  const insertAfter = useMemo(() => {
    const keys = visibleFields(fields).filter((f) => f.showInTable).map((f) => f.key);
    const anchor = keys.includes("openingStock") ? "openingStock" : keys.includes("minStock") ? "minStock" : keys[keys.length - 1];
    return anchor ? { [anchor]: [stockColumn] } : {};
  }, [fields, stock]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportItems = () => {
    const cols = visibleFields(fields).map((f) => ({ header: f.label, value: (i: Item) => displayValue(f, i[f.key]) }));
    exportToExcel("billbook-items", filtered, [...cols, { header: "Current Stock", value: (i: Item) => stock.get(i.id)?.current ?? 0 }]);
  };

  const used = deleting ? bills.some((b) => b.lines.some((l) => l.itemId === deleting.id)) : false;

  return (
    <div className="card">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, code, barcode…" />
          <FilterDropdown label="Category" value={category} onChange={setCategory} options={categories.map((c) => c.name)} />
          <FilterDropdown label="Stock" value={stockFilter} onChange={setStockFilter} options={["In Stock", "Low Stock", "Out of Stock"]} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportExportMenu
            onExport={exportItems}
            templateHint="CSV with headers matching field labels or keys (e.g. Item Name, Item Code / SKU, Sales Price)."
            onImport={(rows) => {
              const valid = rows.map((r) => recordFromCsv(r, fields)).filter((r) => r.name && r.code).map(normalizeItem);
              return valid.length ? importItems(valid) : 0;
            }}
          />
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Add Item</Button>
        </div>
      </div>
      <DynamicTable<Item>
        fields={fields}
        data={filtered}
        renderers={renderers}
        insertAfter={insertAfter}
        extraColumns={extraColumns.filter((c) => c.key !== "status" || !visibleFields(fields).some((f) => f.key === "status" && f.showInTable))}
        initialSort={{ key: "name", dir: "asc" }}
        empty={
          <EmptyState
            icon={<Package />}
            title={items.length ? "No items match your filters" : "No items yet"}
            description={items.length ? "Try a different search term or clear filters." : "Add your first product to start billing."}
            action={!items.length && <Button onClick={() => setFormOpen(true)}><Plus /> Add Item</Button>}
          />
        }
      />
      <ItemFormModal open={formOpen} onClose={() => { setFormOpen(false); if (params.get("new")) router.replace("/masters/items"); }} item={editing} />
      <ItemViewModal item={viewing} onClose={() => { setViewing(null); if (params.get("view")) router.replace("/masters/items"); }} onEdit={(i) => { setViewing(null); setEditing(i); setFormOpen(true); }} />
      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => { if (deleting) { deleteItem(deleting.id); toast.success("Item deleted", deleting.name); } }}
        title="Delete item?"
        message={
          <>
            <b>{deleting?.name}</b> will be removed from the Item Master.
            {used && <span className="mt-2 block text-amber-600">This item appears on existing bills – those bills keep their copy of the line details.</span>}
          </>
        }
      />
    </div>
  );
}
