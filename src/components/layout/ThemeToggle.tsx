"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

export function ThemeToggle() {
  const { resolved, toggle } = useTheme();
  return (
    <button onClick={toggle} className="flex h-8 w-8 items-center justify-center rounded text-fg-muted transition-colors hover:bg-surface-sunken hover:text-fg" aria-label={`Switch to ${resolved === "dark" ? "light" : "dark"} theme`} title="Toggle theme">
      {resolved === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
