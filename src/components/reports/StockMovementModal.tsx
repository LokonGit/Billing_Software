"use client";
import { useMemo, useState } from "react";
import type { Item } from "@/types";
import { Button } from "@/components/ui/Button";
import { CustomModal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { DataTable, type Column } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useBooks, useStock } from "@/hooks/useBusinessData";
import { stockMovements, type StockMovement } from "@/lib/inventory";
import { formatCurrency, formatDate, formatNumber } from "@/utils/format";

type Kind = "all" | "Purchase" | "Sale" | "Adjustment" | "Returns";

/** Chronological stock ledger for one item with running balance. */
export function StockMovementModal({ item, onClose, onAdjust }: { item: Item | null; onClose: () => void; onAdjust: (item: Item) => void }) {
  const books = useBooks();
  const stock = useStock();
  const [kind, setKind] = useState<Kind>("all");
  const rows = useMemo(() => (item ? stockMovements(item, books.valuation) : []), [item, books]);
  const filtered = rows.filter((r) => kind === "all" || r.kind === kind || (kind === "Returns" && r.kind.includes("Return")));
  const s = item ? stock.get(item.id) : undefined;

  const columns: Column<StockMovement>[] = [
    { key: "date", header: "Date", render: (r) => formatDate(r.date) },
    { key: "kind", header: "Type", render: (r) => <StatusBadge status={r.kind} tone={r.kind === "Sale" ? "info" : r.kind === "Purchase" ? "violet" : r.kind === "Adjustment" ? "warning" : r.kind === "Opening" ? "neutral" : "primary"} /> },
    { key: "ref", header: "Reference", render: (r) => <span className="text-fg-muted">{r.reference}</span> },
    { key: "party", header: "Party", render: (r) => <span className="block max-w-[12rem] truncate text-fg-muted">{r.party}</span> },
    { key: "in", header: "In", align: "right", render: (r) => (r.inQty ? <span className="text-green">+{formatNumber(r.inQty)}</span> : "—") },
    { key: "out", header: "Out", align: "right", render: (r) => (r.outQty ? <span className="text-red-600 dark:text-red-400">−{formatNumber(r.outQty)}</span> : "—") },
    { key: "cost", header: "Unit Cost", align: "right", render: (r) => <span className="tabular-nums text-fg-muted">{formatCurrency(r.unitCost)}</span> },
    { key: "value", header: "Value (Cost)", align: "right", render: (r) => <span className={r.value < 0 ? "text-red-600 dark:text-red-400" : ""}>{formatCurrency(r.value)}</span> },
    { key: "bal", header: "Bal. Qty", align: "right", render: (r) => <span className="font-bold">{formatNumber(r.balance)}</span> },
    { key: "balv", header: "Bal. Value", align: "right", render: (r) => <span className="font-bold">{formatCurrency(r.balanceValue)}</span> },
  ];

  return (
    <CustomModal
      open={Boolean(item)}
      onClose={onClose}
      size="xl"
      title={`Stock Movement – ${item?.name ?? ""}`}
      description={item ? `${item.code} · Unit: ${item.unit}` : undefined}
      bodyClassName="p-0"
      footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{item && <Button onClick={() => onAdjust(item)}>Adjust Stock</Button>}</>}
    >
      {s && (
        <div className="grid grid-cols-2 gap-3 border-b border-border p-3 sm:grid-cols-6">
          {[["Opening", formatNumber(s.opening)], ["Inward", formatNumber(s.purchased + s.salesReturns)], ["Outward", formatNumber(s.sold + s.purchaseReturns)], ["Adjusted", formatNumber(s.adjustments)], ["Closing Qty", formatNumber(s.current)], ["Closing Value", formatCurrency(s.value)]].map(([k, v]) => (
            <div key={String(k)} className="border-l-2 border-border pl-3">
              <p className="text-[11px] text-fg-muted">{k}</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      )}
      <div className="px-5 py-3">
        <Tabs size="sm" value={kind} onChange={setKind} items={[{ value: "all", label: "All" }, { value: "Purchase", label: "Purchase Entries" }, { value: "Sale", label: "Sales Entries" }, { value: "Returns", label: "Returns" }, { value: "Adjustment", label: "Adjustments" }]} />
      </div>
      <DataTable columns={columns} data={filtered} rowKey={(r) => r.id} pageSize={10} />
    </CustomModal>
  );
}
