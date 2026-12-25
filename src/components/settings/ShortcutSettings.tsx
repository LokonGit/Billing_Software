"use client";
import { Fragment, useMemo, useState, type KeyboardEvent } from "react";
import { AlertTriangle, Keyboard, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { SearchInput } from "@/components/common/SearchInput";
import { KeyCombo } from "@/components/shortcuts/Kbd";
import { comboFromEvent, SHORTCUT_MAP, validateCombo, type ShortcutGroup } from "@/constants/shortcuts";
import { useToast } from "@/context/ToastContext";
import { effectiveBindings, findConflicts, useShortcutStore } from "@/lib/store/useShortcutStore";
import { cn } from "@/utils/cn";

const GROUP_ORDER: ShortcutGroup[] = ["Navigation", "Vouchers", "Masters", "Reports", "Voucher Entry", "General"];

interface Pending { id: string; combo: string; error: string | null; clash: string[] }

/**
 * Keyboard shortcut editor: view every binding, reassign by pressing the new keys, reset one or
 * all, disable, and see conflicts. Changes apply immediately across the application.
 */
export function ShortcutSettings() {
  const overrides = useShortcutStore((s) => s.overrides);
  const setBinding = useShortcutStore((s) => s.setBinding);
  const resetOne = useShortcutStore((s) => s.resetOne);
  const resetAll = useShortcutStore((s) => s.resetAll);
  const toast = useToast();
  const [q, setQ] = useState("");
  const [capturing, setCapturing] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const bindings = useMemo(() => effectiveBindings(overrides), [overrides]);
  const conflicts = useMemo(() => findConflicts(overrides), [overrides]);
  const label = (id: string) => SHORTCUT_MAP.get(id)?.label ?? id;
  const shown = bindings.filter((b) => !q || `${b.label} ${b.keys} ${b.group} ${b.description ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const customised = Object.keys(overrides).length;

  const onCapture = (id: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    // Swallow the key so global shortcuts do not fire while recording.
    e.preventDefault();
    e.stopPropagation();
    const combo = comboFromEvent(e.nativeEvent);
    if (!combo) return;
    if (combo === "Esc") { setCapturing(null); setPending(null); return; }
    const error = validateCombo(combo);
    const clash = bindings.filter((b) => b.id !== id && b.keys === combo).map((b) => b.id);
    setPending({ id, combo, error, clash });
  };

  const apply = (p: Pending, takeOver = false) => {
    if (takeOver) for (const other of p.clash) setBinding(other, "");
    setBinding(p.id, p.combo);
    setCapturing(null);
    setPending(null);
    toast.success("Shortcut updated", `${label(p.id)} → ${p.combo}${takeOver && p.clash.length ? ` (removed from ${p.clash.map(label).join(", ")})` : ""}`);
  };

  return (
    <div className="space-y-3">
      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted px-2 py-1">
          <Keyboard className="h-4 w-4 text-fg-subtle" />
          <div className="mr-auto">
            <h3 className="text-[13px] font-bold">Keyboard Shortcuts</h3>
            <p className="text-[11px] text-fg-muted">Click a shortcut and press the new keys. Esc cancels. Shortcuts never fire while you type unless they use Ctrl, Alt or a function key.</p>
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="Search actions or keys…" />
          <Button variant="secondary" size="sm" onClick={() => setConfirmAll(true)} disabled={!customised}><RotateCcw /> Reset all{customised ? ` (${customised})` : ""}</Button>
        </div>
        {conflicts.size > 0 && (
          <div className="flex items-start gap-2 border-b border-border bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {conflicts.size} shortcuts share keys:{" "}
              {[...new Set([...conflicts.entries()].map(([id, others]) => [id, ...others].sort().join("|")))].map((g) => g.split("|").map(label).join(" / ")).join("; ")}.
              On a screen that handles one of them, that one wins; otherwise the first global action runs.
            </span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="table-grid">
            <thead>
              <tr>
                <th>Action</th>
                <th className="w-28">Works</th>
                <th className="w-56">Shortcut</th>
                <th className="w-32">Default</th>
                <th className="w-44 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {GROUP_ORDER.map((g) => {
                const rows = shown.filter((b) => b.group === g);
                if (!rows.length) return null;
                return (
                  <Fragment key={g}>
                    <tr className="bg-surface-muted/60"><td colSpan={5} className="section-title">{g}</td></tr>
                    {rows.map((b) => {
                      const changed = b.id in overrides;
                      const clash = conflicts.get(b.id);
                      const isCap = capturing === b.id;
                      const p = pending?.id === b.id ? pending : null;
                      return (
                        <tr key={b.id} className={cn(isCap && "bg-primary-soft/40")}>
                          <td>
                            <span className="font-medium">{b.label}</span>
                            {b.description && <span className="block text-[11px] text-fg-subtle">{b.description}</span>}
                            {clash && <span className="block text-[11px] text-amber-700 dark:text-amber-400">Same keys as {clash.map(label).join(", ")}</span>}
                          </td>
                          <td className="text-fg-muted">{b.scope === "global" ? "Anywhere" : "On screen"}</td>
                          <td>
                            {isCap ? (
                              <div>
                                <button
                                  autoFocus
                                  onKeyDown={onCapture(b.id)}
                                  onBlur={() => { if (!pending) setCapturing(null); }}
                                  className="flex h-7 w-full items-center rounded border border-primary bg-surface px-2 text-left text-[11px] text-fg-muted outline-none ring-2 ring-primary/30"
                                >
                                  {p ? <KeyCombo keys={p.combo} /> : "Press keys…"}
                                </button>
                                {p?.error && <p className="mt-1 text-[11px] text-red-700 dark:text-red-400">{p.error}</p>}
                                {p && !p.error && p.clash.length > 0 && (
                                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">Already used by {p.clash.map(label).join(", ")}.</p>
                                )}
                              </div>
                            ) : (
                              <button onClick={() => { setPending(null); setCapturing(b.id); }} className="rounded px-1 py-0.5 hover:bg-surface-muted" title="Change shortcut">
                                {b.keys ? <KeyCombo keys={b.keys} /> : <span className="text-xs italic text-fg-subtle">Disabled</span>}
                              </button>
                            )}
                          </td>
                          <td className="text-fg-muted"><KeyCombo keys={b.default} className={cn(!changed && "opacity-50")} /></td>
                          <td className="text-right">
                            {isCap ? (
                              <span className="inline-flex gap-1">
                                {p && !p.error && (p.clash.length ? <Button size="sm" onClick={() => apply(p, true)}>Reassign</Button> : <Button size="sm" onClick={() => apply(p)}>Save</Button>)}
                                <Button size="sm" variant="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => { setCapturing(null); setPending(null); }}>Cancel</Button>
                              </span>
                            ) : (
                              <span className="inline-flex gap-1">
                                {b.keys && <Button size="sm" variant="ghost" onClick={() => { setBinding(b.id, ""); toast.info(`${b.label} shortcut disabled`); }}>Disable</Button>}
                                {changed && <Button size="sm" variant="ghost" onClick={() => resetOne(b.id)} title="Restore default"><RotateCcw /> Reset</Button>}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <ConfirmationDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        onConfirm={() => { resetAll(); setConfirmAll(false); toast.success("All shortcuts restored to defaults"); }}
        title="Reset all shortcuts?"
        message={`${customised} customised shortcut(s) will return to their default keys.`}
        confirmLabel="Reset all"
      />
    </div>
  );
}
