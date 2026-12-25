"use client";
import { useTheme } from "@/context/ThemeContext";
import { SERIES } from "@/constants/options";

/** Colours for Recharts that follow the active light/dark theme. */
export function useChartTheme() {
  const { resolved, primaryHex } = useTheme();
  const dark = resolved === "dark";
  return {
    dark,
    primary: primaryHex,
    series: dark ? SERIES.dark : SERIES.light,
    grid: dark ? "#262b36" : "#eef0f3",
    axis: dark ? "#707a8a" : "#858e9e",
    muted: dark ? "#3a4150" : "#cbd2dc",
    surface: dark ? "#14171e" : "#ffffff",
  };
}
