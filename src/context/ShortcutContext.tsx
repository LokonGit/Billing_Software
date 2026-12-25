"use client";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { allowedWhileTyping, comboFromEvent, SHORTCUT_MAP } from "@/constants/shortcuts";
import { effectiveBindings, useShortcutStore } from "@/lib/store/useShortcutStore";

type Handler = (e: KeyboardEvent) => void;

interface Registration { token: number; fn: { current: Handler }; enabled: { current: boolean } }

interface ShortcutContextValue {
  register: (id: string, reg: Registration) => () => void;
  /** Ids of context shortcuts currently handled by the screen (for the status bar). */
  active: string[];
  keysFor: (id: string) => string;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
}

const ShortcutContext = createContext<ShortcutContextValue | null>(null);

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(type);
  }
  return false;
}

/**
 * One keyboard listener for the whole application. Screens register handlers with
 * `useShortcut(id, fn)`; the most recently mounted handler for an id wins. Global shortcuts
 * without a handler navigate to their screen. Typing in a field is never interrupted: plain
 * keys only fire when no field has focus, and Esc is left to open dialogs.
 */
export function ShortcutProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const overrides = useShortcutStore((s) => s.overrides);
  const registry = useRef(new Map<string, Registration[]>());
  const [version, setVersion] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const bindings = useMemo(() => effectiveBindings(overrides), [overrides]);
  const byKeys = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const b of bindings) if (b.keys) map.set(b.keys, [...(map.get(b.keys) ?? []), b.id]);
    return map;
  }, [bindings]);
  const keysById = useMemo(() => new Map(bindings.map((b) => [b.id, b.keys])), [bindings]);

  const register = useCallback((id: string, reg: Registration) => {
    const list = registry.current.get(id) ?? [];
    registry.current.set(id, [...list, reg]);
    setVersion((v) => v + 1);
    return () => {
      const cur = registry.current.get(id) ?? [];
      registry.current.set(id, cur.filter((r) => r.token !== reg.token));
      setVersion((v) => v + 1);
    };
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/login")) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const combo = comboFromEvent(e);
      if (!combo) return;
      const ids = byKeys.get(combo);
      if (!ids?.length) return;
      if (isTypingTarget(e.target) && !allowedWhileTyping(combo)) return;
      const dialogOpen = Boolean(document.querySelector('[role="dialog"]'));
      if (combo === "Esc" && dialogOpen) return;

      // 1. A screen-registered handler (latest wins).
      for (const id of ids) {
        const regs = (registry.current.get(id) ?? []).filter((r) => r.enabled.current);
        const reg = regs[regs.length - 1];
        if (reg) {
          e.preventDefault();
          e.stopPropagation();
          reg.fn.current(e);
          return;
        }
      }
      // 2. Global navigation.
      for (const id of ids) {
        const def = SHORTCUT_MAP.get(id);
        if (!def || def.scope !== "global") continue;
        if (id === "nav.palette") { e.preventDefault(); setHelpOpen(false); setPaletteOpen((o) => !o); return; }
        if (id === "nav.help") { e.preventDefault(); setPaletteOpen(false); setHelpOpen((o) => !o); return; }
        if (def.href && !dialogOpen) {
          e.preventDefault();
          router.push(def.href);
          return;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [byKeys, router, pathname]);

  const active = useMemo(() => {
    void version;
    return [...registry.current.entries()].filter(([id, regs]) => regs.some((r) => r.enabled.current) && SHORTCUT_MAP.get(id)?.scope === "context").map(([id]) => id);
  }, [version]);

  const value = useMemo<ShortcutContextValue>(
    () => ({ register, active, keysFor: (id) => keysById.get(id) ?? "", paletteOpen, setPaletteOpen, helpOpen, setHelpOpen }),
    [register, active, keysById, paletteOpen, helpOpen],
  );

  return <ShortcutContext.Provider value={value}>{children}</ShortcutContext.Provider>;
}

export function useShortcutContext(): ShortcutContextValue {
  const ctx = useContext(ShortcutContext);
  if (!ctx) throw new Error("useShortcutContext must be used within ShortcutProvider");
  return ctx;
}

let tokenSeq = 0;

/** Binds a handler to a shortcut id for as long as the component is mounted (and `enabled`). */
export function useShortcut(id: string, handler: Handler, enabled = true) {
  const ctx = useContext(ShortcutContext);
  const fn = useRef(handler);
  const on = useRef(enabled);
  fn.current = handler;
  on.current = enabled;
  const register = ctx?.register;
  useEffect(() => {
    if (!register) return;
    return register(id, { token: ++tokenSeq, fn, enabled: on });
  }, [id, register]);
}

/** Current key binding for a shortcut id ("" when disabled). */
export function useShortcutKeys(id: string): string {
  const ctx = useContext(ShortcutContext);
  const overrides = useShortcutStore((s) => s.overrides);
  if (ctx) return ctx.keysFor(id);
  return id in overrides ? overrides[id] : SHORTCUT_MAP.get(id)?.keys ?? "";
}
