"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  activateRow, fieldsIn, firstStop, focusEl, focusNextField, focusRow, isEditableTable, isField, primaryAction, readOnlyRowOf, scopeOf, sectionOf, spatialNext, tableRows,
} from "@/lib/keyboardNav";

function topDialog(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>("[role='dialog']");
  return all.length ? all[all.length - 1] : null;
}

function land(el: HTMLElement | null) {
  if (!el) return false;
  if (el instanceof HTMLTableRowElement) focusRow(el);
  else focusEl(el);
  return true;
}

/**
 * Desktop-style keyboard use on every screen:
 * - Enter with nothing selected: home screen → the menu bar (Transaction); other screens → first field or row.
 * - Enter in a field → next field; after the last one → the main button (Save) or the form's submit.
 *   Shift+Enter → previous field (in a text area: a new line).
 * - Up / Down → previous / next field, table row, link or button in the current section.
 * - Enter on a highlighted table row opens it.
 * Components that handle a key themselves (pickers, menus, dialogs) call preventDefault and are left alone.
 */
export function KeyboardNavigator() {
  const pathname = usePathname();

  useEffect(() => {
    const isHome = pathname === "/dashboard" || pathname === "/";
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const t = document.activeElement as HTMLElement | null;
      const onBody = !t || t === document.body || t === document.documentElement;
      const dialog = topDialog();
      const down = e.key === "ArrowDown";

      // Nothing selected yet.
      if (onBody || (dialog && !dialog.contains(t))) {
        if (e.key === "ArrowUp") return;
        let target: HTMLElement | null = null;
        if (dialog) target = firstStop(dialog);
        else if (isHome && e.key === "Enter") target = document.querySelector<HTMLElement>("nav[aria-label='Main menu'] button");
        // Arrow keys start on the first list row (a list screen); Enter starts on the first field (a form).
        else target = firstStop((document.querySelector("main") as HTMLElement) ?? document.body, e.key !== "Enter");
        if (land(target)) e.preventDefault();
        return;
      }
      if (!t) return;

      // The menu bar and open menus/lists manage their own keys.
      if (t.closest("nav[aria-label='Main menu'], [role='menu'], [role='listbox'], [role='menubar']")) return;
      const expanded = t.getAttribute("aria-expanded") === "true";

      // Highlighted table row.
      if (t instanceof HTMLTableRowElement && t.hasAttribute("data-kbd-row")) {
        if (e.key === "Enter") { e.preventDefault(); activateRow(t); return; }
        const rows = tableRows(t.closest("table")!);
        const next = rows[rows.indexOf(t) + (down ? 1 : -1)];
        e.preventDefault();
        if (next) focusRow(next);
        else land(spatialNext(t, down ? 1 : -1));
        return;
      }

      // Fields.
      if (isField(t)) {
        if (expanded) return;
        const tag = t.tagName;
        if (e.key === "Enter") {
          if (t.tagName === "BUTTON") return; // picker buttons open their list on Enter
          if (tag === "TEXTAREA" && e.shiftKey) return; // new line
          if (e.shiftKey) { if (focusNextField(t, -1)) e.preventDefault(); return; }
          // Empty item cell of a grid: the item list is finished – continue after the table.
          const lead = t.closest("[data-row-lead]");
          if (lead && !(t as HTMLInputElement).value?.trim()) {
            const table = lead.closest("table")!;
            const after = fieldsIn(scopeOf(t)).find((f) => !table.contains(f) && table.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
            e.preventDefault();
            if (after) focusEl(after);
            else primaryAction(scopeOf(t))?.focus();
            return;
          }
          if (focusNextField(t, 1)) { e.preventDefault(); return; }
          // Last field: a form submits itself; otherwise go to the window's main button.
          const form = (t as HTMLInputElement).form;
          if (form && form.querySelector("button[type='submit'], input[type='submit']")) return;
          const primary = primaryAction(scopeOf(t));
          if (primary) { e.preventDefault(); primary.focus(); }
          return;
        }
        // Up / Down move between fields everywhere except in text areas (lines) – a dropdown changes value
        // by typing its first letters, or Space / Alt+Down to open it.
        if (tag === "TEXTAREA") {
          // Text areas keep their arrows for moving between lines; past the first / last line they move on.
          const ta = t as HTMLTextAreaElement;
          const atEdge = down ? !ta.value.slice(ta.selectionEnd).includes("\n") : !ta.value.slice(0, ta.selectionStart).includes("\n");
          if (!atEdge) return;
        }
        const cell = t.closest("td");
        const table = t.closest("table");
        if (cell && table && isEditableTable(table)) {
          // Grid: same column in the row above / below.
          const row = cell.parentElement as HTMLTableRowElement;
          const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>(":scope > tbody > tr"));
          const target = rows[rows.indexOf(row) + (down ? 1 : -1)];
          const field = target ? fieldsIn(target.cells[cell.cellIndex] ?? target)[0] ?? fieldsIn(target)[0] : undefined;
          e.preventDefault();
          if (field) focusEl(field);
          else focusNextField(t, down ? 1 : -1);
          return;
        }
        // A next field in the same box, else whatever is above/below (e.g. from a search box down into the list).
        const all = fieldsIn(scopeOf(t));
        const nf = all[all.indexOf(t) + (down ? 1 : -1)];
        const target = nf && sectionOf(nf) === sectionOf(t) ? nf : spatialNext(t, down ? 1 : -1) ?? nf;
        e.preventDefault();
        if (target) land(target);
        return;
      }

      if (e.key === "Enter") return; // links and buttons: the browser opens / presses them

      // Links and buttons inside a read-only table row: move by rows.
      const row = readOnlyRowOf(t);
      if (row) {
        const rows = tableRows(row.closest("table")!);
        const next = rows[rows.indexOf(row) + (down ? 1 : -1)];
        e.preventDefault();
        if (next) focusRow(next);
        else land(spatialNext(t, down ? 1 : -1));
        return;
      }
      const next = spatialNext(t, down ? 1 : -1);
      if (next) {
        e.preventDefault();
        land(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname]);

  return null;
}
