"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { advanceFrom } from "@/lib/keyboardNav";
import { ChevronDown, Package } from "lucide-react";
import type { Item } from "@/types";
import { Popover } from "@/components/ui/Popover";
import { useStock } from "@/hooks/useBusinessData";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useMasterStore } from "@/lib/store/useMasterStore";
import { formatCurrency, formatNumber } from "@/utils/format";
import { cn } from "@/utils/cn";

/**
 * Inline searchable item combobox for the bill grid. Searches Item Master by
 * name, code or barcode; selecting an item hands the full record to the caller.
 */
export function ItemSelector({ value, onSelect, onTextChange, priceField, invalid, disabled }: { value: string; onSelect: (item: Item) => void; onTextChange: (text: string) => void; priceField: "salesPrice" | "purchasePrice"; invalid?: boolean; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  /** True once the user typed or moved through the list – only then does Enter pick an item. */
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const items = useMasterStore((s) => s.items);
  const stock = useStock();
  const close = useCallback(() => { setOpen(false); setQuery(null); }, []);
  useClickOutside([anchor, panel], close, open);

  const term = (query ?? "").trim().toLowerCase();
  const results = useMemo(
    () => items.filter((i) => i.status === "Active" && (!term || `${i.name} ${i.code} ${i.barcode}`.toLowerCase().includes(term))).slice(0, 50),
    [items, term],
  );

  const choose = (item: Item, viaKeyboard = false) => {
    onSelect(item);
    close();
    setPicking(false);
    if (viaKeyboard) {
      // Continue with Qty of the same row (fallback: the next field).
      const el = input.current;
      window.setTimeout(() => {
        const qty = el?.closest("tr")?.querySelector<HTMLInputElement>("[data-after-pick] input:not([disabled])");
        if (qty) { qty.focus(); qty.select(); } else advanceFrom(el);
      }, 60);
    }
  };

  return (
    <div ref={anchor} className="relative min-w-[14rem]">
      <input
        ref={input}
        role="combobox"
        aria-expanded={open}
        value={query ?? value}
        disabled={disabled}
        onFocus={() => { setOpen(true); setCursor(0); setPicking(false); }}
        onChange={(e) => { setQuery(e.target.value); onTextChange(e.target.value); setOpen(true); setCursor(0); setPicking(true); }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !(open && picking && results[cursor])) {
            // Nothing typed: keep the current item (or leave an empty row) and let Enter move on.
            close();
            return;
          }
          if (!open && e.key === "ArrowDown") { e.preventDefault(); setOpen(true); return; }
          if (e.key === "ArrowDown") { e.preventDefault(); setPicking(true); setCursor((c) => Math.min(c + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setPicking(true); setCursor((c) => Math.max(c - 1, 0)); }
          if (e.key === "Enter" && open && results[cursor]) { e.preventDefault(); choose(results[cursor], true); }
          if (e.key === "Tab" || e.key === "Escape") close();
        }}
        placeholder="Search item / code / barcode"
        className={cn("field-base h-8 rounded-sm pl-2 pr-8 text-[12px]", invalid && "field-error")}
        aria-label="Item"
        autoComplete="off"
      />
      <button type="button" tabIndex={-1} disabled={disabled} onClick={() => setOpen((o) => !o)} className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:text-primary" aria-label="Show items">
        <ChevronDown className="h-4 w-4" />
      </button>
      <Popover anchorRef={anchor} open={open} minWidth={460} panelRef={panel}>
        <div className="flex items-center justify-between border-b border-border bg-surface-muted px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
          <span>Item</span>
          <span className="flex gap-6"><span>Stock</span><span className="w-20 text-right">Price</span></span>
        </div>
        <div className="max-h-72 overflow-y-auto scrollbar-thin">
          {results.length === 0 && <p className="px-3 py-6 text-center text-[11px] text-fg-muted">No items match “{query}”. Add it in Item Master.</p>}
          {results.map((item, i) => {
            const s = stock.get(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setCursor(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
                className={cn("flex w-full items-center gap-3 px-3 py-2 text-left", i === cursor && "bg-primary-soft/70")}
              >
                <Package className="h-4 w-4 shrink-0 text-fg-subtle" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-fg">{item.name}</span>
                  <span className="block truncate font-mono text-[11px] text-fg-subtle">{item.code}{item.barcode ? ` · ${item.barcode}` : ""} · GST {item.gstRate}%</span>
                </span>
                <span className={cn("w-14 text-right text-xs tabular-nums", s?.status === "Out of Stock" ? "text-red-600" : s?.status === "Low Stock" ? "text-amber-600" : "text-fg-muted")}>
                  {formatNumber(s?.current ?? 0)} {item.unit}
                </span>
                <span className="w-20 text-right text-[12px] font-medium tabular-nums">{formatCurrency(Number(item[priceField]))}</span>
              </button>
            );
          })}
        </div>
      </Popover>
    </div>
  );
}
