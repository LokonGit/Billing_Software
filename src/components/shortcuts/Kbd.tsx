"use client";
import { Fragment } from "react";
import { useShortcutKeys } from "@/context/ShortcutContext";
import { cn } from "@/utils/cn";

/** Renders a key combination as keycaps, e.g. "Ctrl+Shift+P". */
export function KeyCombo({ keys, className }: { keys: string; className?: string }) {
  if (!keys) return null;
  const parts = keys.split("+");
  return (
    <span className={cn("inline-flex items-center gap-0.5 align-middle", className)}>
      {parts.map((p, i) => (
        <Fragment key={i}>
          <kbd className="kbd">{p === "Ctrl" && typeof navigator !== "undefined" && /Mac/.test(navigator.platform) ? "⌘" : p}</kbd>
        </Fragment>
      ))}
    </span>
  );
}

/** Live hint for a shortcut id – follows the user's custom binding. */
export function Kbd({ id, className }: { id: string; className?: string }) {
  const keys = useShortcutKeys(id);
  return <KeyCombo keys={keys} className={className} />;
}
