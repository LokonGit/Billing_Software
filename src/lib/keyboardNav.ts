/**
 * Keyboard navigation helpers shared by every screen (see KeyboardNavigator).
 *
 * - Enter in a field moves to the next field of the same window/dialog, like a desktop accounting
 *   program. After the last field it goes to the window's main button (Save), or submits the form.
 * - Up / Down move between fields, table rows, links and buttons of the section in focus.
 */

const NON_TEXT_INPUTS = new Set(["hidden", "button", "submit", "reset", "checkbox", "radio", "file", "range", "color", "image"]);

export function isVisible(el: Element): boolean {
  const r = (el as HTMLElement).getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false;
  const s = getComputedStyle(el as HTMLElement);
  return s.visibility !== "hidden" && s.display !== "none";
}

/** An input-like control that Enter stops on (inputs, selects, text areas, picker buttons). */
export function isField(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if ((el as HTMLInputElement).disabled || el.tabIndex < 0 || el.closest("[inert], [aria-hidden='true']")) return false;
  const tag = el.tagName;
  if (tag === "INPUT") {
    const i = el as HTMLInputElement;
    return !NON_TEXT_INPUTS.has(i.type) && !i.readOnly;
  }
  if (tag === "SELECT") return true;
  if (tag === "TEXTAREA") return !(el as HTMLTextAreaElement).readOnly;
  return el.matches("button.field-base, [data-enter-field]");
}

export function isTextEntry(el: Element | null): boolean {
  return Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable));
}

/** Window the element belongs to: the top dialog, else the page content. */
export function scopeOf(el: Element): HTMLElement {
  return (el.closest("[role='dialog']") as HTMLElement) ?? (el.closest("form") as HTMLElement) ?? (document.querySelector("main") as HTMLElement) ?? document.body;
}

export function fieldsIn(scope: ParentNode): HTMLElement[] {
  const active = document.activeElement;
  return Array.from(scope.querySelectorAll<HTMLElement>("input, select, textarea, button.field-base, [data-enter-field]")).filter((e) => isField(e) && isVisible(e) && (e === active || !e.closest("[data-enter-skip]")));
}

export function focusEl(el: HTMLElement) {
  el.focus({ preventScroll: false });
  el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  if (el instanceof HTMLInputElement && ["text", "number", "search", "email", "tel", "url", ""].includes(el.type)) {
    try {
      el.select();
    } catch {
      /* some input types cannot be selected */
    }
  }
}

/** The window's main action (Save / OK) – first button of the bottom button bar, or the form's submit button. */
export function primaryAction(scope: ParentNode): HTMLElement | null {
  const inScope = (sel: string) => Array.from(scope.querySelectorAll<HTMLElement>(sel)).find((b) => !(b as HTMLButtonElement).disabled && isVisible(b)) ?? null;
  return inScope("[data-primary-action]") ?? inScope("[data-button-bar] button") ?? inScope("button[type='submit']");
}

/**
 * Moves focus to the next (dir 1) or previous (dir -1) field after `from`.
 * Returns false when `from` is the last field (the caller decides what happens then).
 */
export function focusNextField(from: HTMLElement, dir: 1 | -1 = 1): boolean {
  const scope = scopeOf(from);
  const fields = fieldsIn(scope);
  let i = fields.indexOf(from);
  if (i < 0) {
    // `from` is not a field (e.g. a picker button that just closed): find its position in document order.
    i = fields.findIndex((f) => from.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) - (dir === 1 ? 1 : 0);
    if (i < -1) i = fields.length - 1;
  }
  const next = fields[i + dir];
  if (!next) return false;
  focusEl(next);
  return true;
}

/** After a picker chose a value: continue with the field after `anchor` (or the main button). */
export function advanceFrom(anchor: HTMLElement | null) {
  if (!anchor) return;
  window.setTimeout(() => {
    if (!document.contains(anchor)) return;
    if (!focusNextField(anchor, 1)) primaryAction(scopeOf(anchor))?.focus();
  }, 60);
}

// ── Up / Down between rows, links and buttons ─────────────────────────────────────────

const NAV_SELECTOR = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1']), tr[data-kbd-row]";

/** Body rows of data tables that can be focused and opened with Enter. */
export function tableRows(table: Element): HTMLTableRowElement[] {
  return Array.from(table.querySelectorAll<HTMLTableRowElement>(":scope > tbody > tr")).filter((r) => r.cells.length > 1 && !r.classList.contains("filler") && isVisible(r) && r.querySelector("td") && !r.querySelector("td[colspan]:only-child"));
}

export function focusRow(row: HTMLTableRowElement) {
  row.setAttribute("data-kbd-row", "");
  if (row.tabIndex < 0) row.tabIndex = -1;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: "nearest" });
}

/** Opens what a focused table row stands for: its first link, else the row's own click action. */
export function activateRow(row: HTMLTableRowElement) {
  const link = row.querySelector<HTMLAnchorElement>("a[href]");
  if (link) return link.click();
  // Else its first open/view button (never delete/remove/cancel or a menu).
  const btn = Array.from(row.querySelectorAll<HTMLButtonElement>("button:not([disabled])")).find(
    (b) => !b.getAttribute("aria-haspopup") && !/delete|remove|cancel|trash/i.test(`${b.getAttribute("aria-label") ?? ""} ${b.title} ${b.textContent ?? ""}`),
  );
  if (btn) return btn.click();
  row.click();
}

/** Tables with input fields (bill items, opening balances…) are edited cell by cell, not row by row. */
export function isEditableTable(table: Element | null): boolean {
  return Boolean(table?.querySelector("tbody input, tbody select, tbody textarea"));
}

/** Section the element sits in, used to keep Up/Down inside the current box. */
export function sectionOf(el: Element): HTMLElement {
  return (el.closest("[role='dialog'], [role='menu'], .card, section, aside, .win, main") as HTMLElement) ?? document.body;
}

/** The read-only table row an element sits in (rows are the stops there, not the links inside them). */
export function readOnlyRowOf(el: Element): HTMLTableRowElement | null {
  const row = el.closest("tr");
  const table = el.closest("table");
  if (!row || !table || row.parentElement?.tagName !== "TBODY" || isEditableTable(table)) return null;
  return tableRows(table).includes(row as HTMLTableRowElement) ? (row as HTMLTableRowElement) : null;
}

function navigables(scope: ParentNode, exclude?: Element | null): HTMLElement[] {
  const out = new Set<HTMLElement>();
  for (const e of Array.from(scope.querySelectorAll<HTMLElement>(NAV_SELECTOR))) {
    if (e === exclude || !isVisible(e) || e.closest("[aria-hidden='true'], .no-kbd-nav, nav[aria-label='Main menu']")) continue;
    out.add(readOnlyRowOf(e) ?? e);
  }
  for (const t of Array.from(scope.querySelectorAll("table"))) if (!isEditableTable(t)) tableRows(t).forEach((r) => out.add(r));
  out.delete(exclude as HTMLElement);
  return Array.from(out);
}

/** Nearest focusable element above (-1) or below (1) `from`, looking in its section first, then the whole window. */
export function spatialNext(from: HTMLElement, dir: 1 | -1): HTMLElement | null {
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const pick = (list: HTMLElement[]) => {
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const el of list) {
      if (el.contains(from) || from.contains(el)) continue;
      const b = el.getBoundingClientRect();
      const dy = dir === 1 ? b.top - (a.bottom - 2) : (a.top + 2) - b.bottom;
      if (dy < 0) continue;
      const dx = Math.max(0, Math.max(b.left, a.left) - Math.min(b.right, a.right)); // 0 when columns overlap
      const score = dy + dx * 3 + Math.abs(b.left + b.width / 2 - ax) * 0.05;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    return best;
  };
  const section = sectionOf(from);
  return pick(navigables(section, from)) ?? pick(navigables(scopeOf(from), from));
}

/** First thing to land on when nothing has focus: a field, else the first table row, else a link/button of the content. */
export function firstStop(scope: HTMLElement, preferRows = false): HTMLElement | null {
  const field = fieldsIn(scope)[0];
  const table = Array.from(scope.querySelectorAll("table")).find((t) => !isEditableTable(t) && tableRows(t).length);
  const row = table ? tableRows(table)[0] : undefined;
  if (row && preferRows) return row;
  if (field && row) return field.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING ? field : row;
  return field ?? row ?? navigables(scope).find((e) => !e.closest("nav[aria-label='Breadcrumb'], .no-kbd-nav")) ?? null;
}
