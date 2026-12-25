"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { isAction, NAVIGATION, type NavChild, type NavItem } from "@/constants/navigation";
import { useShortcut, useShortcutContext } from "@/context/ShortcutContext";
import { useTheme } from "@/context/ThemeContext";
import { useToast } from "@/context/ToastContext";
import { KeyCombo } from "@/components/shortcuts/Kbd";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { useClickOutside } from "@/hooks/useClickOutside";
import { downloadBackup, parseBackup, restoreBackup, type BackupFile } from "@/lib/backup";
import { useSettingsStore } from "@/lib/store/useSettingsStore";
import { formatDateTime } from "@/utils/format";
import { cn } from "@/utils/cn";

function isActive(pathname: string, item: NavItem) {
  return (item.children ?? []).some((c) => !isAction(c.href) && (pathname === c.href || (c.href !== "/reports" && c.href !== "/bills" && c.href !== "/settings" && pathname.startsWith(`${c.href}/`))));
}

/**
 * Runs the menu commands that are not pages (backup, restore, theme, palette, sign out).
 * Returned `open(href)` navigates for routes and executes "action:*" entries.
 */
export function useMenuCommands() {
  const router = useRouter();
  const toast = useToast();
  const { toggle } = useTheme();
  const { setPaletteOpen, setHelpOpen } = useShortcutContext();
  const logout = useSettingsStore((s) => s.logout);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);

  const open = useCallback(
    (href: string) => {
      if (!isAction(href)) {
        router.push(href);
        // Same-page links with a #section (e.g. Bank Details & Terms) still need to reach the page.
        if (href.includes("#")) setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 150);
        return;
      }
      switch (href.slice(7)) {
        case "backup": {
          const b = downloadBackup();
          toast.success("Backup downloaded", `${Object.keys(b.data).length} data sets saved. Keep the file somewhere safe.`);
          break;
        }
        case "restore":
          fileRef.current?.click();
          break;
        case "theme":
          toggle();
          break;
        case "palette":
          setPaletteOpen(true);
          break;
        case "help":
          setHelpOpen(true);
          break;
        case "logout":
          logout();
          router.push("/login");
          break;
      }
    },
    [router, toast, toggle, setPaletteOpen, setHelpOpen, logout],
  );

  const ui = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            setPending(parseBackup(await f.text()));
          } catch (err) {
            toast.error("Restore failed", (err as Error).message);
          }
        }}
      />
      <ConfirmationDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={() => pending && restoreBackup(pending)}
        title="Restore this backup?"
        message={pending ? `Backup of ${pending.company || "company"} taken ${formatDateTime(pending.createdAt)}. All current data in this browser will be replaced.` : ""}
        confirmLabel="Restore"
      />
    </>
  );
  return { open, ui };
}

/** Classic menu bar: Transaction · Master · Report · Accessories · Utility, with keyboard navigation (Alt+Q). */
export function MenuBar() {
  const pathname = usePathname();
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpenIdx(null), []);
  const topButton = (i: number) => ref.current?.querySelectorAll<HTMLButtonElement>(":scope > div > button")[i];
  /** Closes the open menu and leaves the menu-bar title highlighted (keyboard users continue from there). */
  const closeToBar = useCallback((i: number) => { setOpenIdx(null); window.setTimeout(() => topButton(i)?.focus(), 0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useClickOutside([ref], close, openIdx !== null);
  const { open, ui } = useMenuCommands();
  const { keysFor } = useShortcutContext();

  useShortcut("nav.sidebar", () => { setOpenIdx(0); setCursor(0); topButton(0)?.focus(); });
  useEffect(close, [pathname, close]);

  const choose = (c: NavChild) => { close(); open(c.href); };

  useEffect(() => {
    if (openIdx === null) return;
    const items = NAVIGATION[openIdx].children ?? [];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeToBar(openIdx); }
      else if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => (c + 1) % items.length); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => (c - 1 + items.length) % items.length); }
      else if (e.key === "ArrowRight") { e.preventDefault(); const i = (openIdx + 1) % NAVIGATION.length; setOpenIdx(i); setCursor(0); topButton(i)?.focus(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); const i = (openIdx - 1 + NAVIGATION.length) % NAVIGATION.length; setOpenIdx(i); setCursor(0); topButton(i)?.focus(); }
      else if (e.key === "Enter") { e.preventDefault(); const c = items[cursor]; if (c) { (document.activeElement as HTMLElement | null)?.blur(); choose(c); } }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <nav ref={ref} className="bar-menu relative hidden h-[25px] items-stretch border-b border-border-strong/60 px-1 lg:flex" aria-label="Main menu">
      {NAVIGATION.map((item, idx) => {
        const active = isActive(pathname, item);
        const isOpen = openIdx === idx;
        return (
          <div key={item.label} className="relative" onMouseEnter={() => openIdx !== null && (setOpenIdx(idx), setCursor(-1))}>
            <button
              onClick={() => { setOpenIdx(isOpen ? null : idx); setCursor(-1); }}
              onKeyDown={(e) => {
                // Menu-bar titles: ← → move between titles, Enter / ↓ open the menu with its first entry selected.
                if (openIdx !== null) return;
                const n = NAVIGATION.length;
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); topButton((idx + (e.key === "ArrowRight" ? 1 : n - 1)) % n)?.focus(); }
                else if (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ") { e.preventDefault(); setOpenIdx(idx); setCursor(0); }
                else if (e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); }
              }}
              className={cn(
                "flex h-full items-center px-2.5 text-[12px] font-bold text-fg",
                isOpen ? "bg-[rgb(var(--head))] text-head-fg" : "hover:bg-primary-soft",
                active && !isOpen && "underline decoration-2 underline-offset-4",
              )}
              aria-haspopup="menu"
              aria-expanded={isOpen}
            >
              {item.label}
            </button>
            {isOpen && (
              <div role="menu" className="absolute left-0 top-full z-50 min-w-[19rem] border border-border-strong bg-surface py-0.5 shadow-pop">
                {(item.children ?? []).map((c, i) => (
                  <div key={c.href + c.label}>
                    {c.separator && <div className="mx-1 my-0.5 h-px bg-border" />}
                    <button
                      role="menuitem"
                      onMouseEnter={() => setCursor(i)}
                      onClick={() => choose(c)}
                      className={cn(
                        "flex h-[23px] w-full items-center gap-2 px-2 text-left text-[12px]",
                        cursor === i ? "bg-[rgb(var(--head))] text-head-fg" : "text-fg",
                      )}
                      title={c.description}
                    >
                      <c.icon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      <span className="flex-1 truncate">{c.label}</span>
                      {c.shortcut && keysFor(c.shortcut) && <span className="pl-4 text-[11px] opacity-80">{keysFor(c.shortcut)}</span>}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      <div className="ml-auto flex items-center pr-1">
        <span className="hidden items-center gap-1 text-[10.5px] text-fg-muted xl:flex">
          <KeyCombo keys={keysFor("nav.sidebar")} /> menu
        </span>
        <span className="ml-3 border border-border-strong/60 bg-[#fffff0] px-2 font-serif text-[13px] font-bold italic leading-[19px] text-[#00205b] dark:bg-[#2a2918] dark:text-[#f3e6a0]">Accounting Edition</span>
      </div>
      {ui}
    </nav>
  );
}

/** Slide-in menu for tablets and phones (same structure as the menu bar). */
export function MobileNavigation({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<string | null>(null);
  const { open: run, ui } = useMenuCommands();
  useEffect(onClose, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return ui;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {ui}
      <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={onClose} />
      <aside className="win absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-up flex-col">
        <div className="win-title bar-title">
          <img src="/logo.svg" alt="" className="h-4 w-4" />
          <span className="font-bold">BillBook – Menu</span>
        </div>
        <nav className="flex-1 overflow-y-auto bg-surface">
          <Link href="/dashboard" className="block border-b border-border px-3 py-1.5 font-bold text-th">Dashboard</Link>
          {NAVIGATION.map((item) => {
            const isOpen = expanded === item.label || (expanded === null && isActive(pathname, item));
            return (
              <div key={item.label} className="border-b border-border">
                <button onClick={() => setExpanded(isOpen ? "" : item.label)} className="bar-menu flex w-full items-center gap-2 px-3 py-1.5 text-[12px] font-bold">
                  <span className="flex-1 text-left">{item.label}</span>
                  {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </button>
                {isOpen &&
                  item.children?.map((c) => (
                    <button key={c.label} onClick={() => { onClose(); run(c.href); }} className={cn("flex w-full items-center gap-2 px-4 py-1 text-left text-[12px]", pathname === c.href ? "bg-select" : "hover:bg-primary-soft")}>
                      <c.icon className="h-3.5 w-3.5 text-th" /> {c.label}
                    </button>
                  ))}
              </div>
            );
          })}
        </nav>
      </aside>
    </div>
  );
}
