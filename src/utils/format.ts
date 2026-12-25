import { CURRENCIES } from "@/constants/options";
import { MONTHS_SHORT, parseISO } from "./date";

let currencyCode = "INR";
let dateFormat = "DD/MM/YYYY";

/** Called by the settings store whenever general settings change. */
export function configureFormatting(opts: { currency?: string; dateFormat?: string }) {
  if (opts.currency) currencyCode = opts.currency;
  if (opts.dateFormat) dateFormat = opts.dateFormat;
}

function locale() {
  return CURRENCIES.find((c) => c.code === currencyCode)?.locale ?? "en-IN";
}

export function formatCurrency(value: number, opts: { decimals?: number; compact?: boolean } = {}): string {
  const v = Number.isFinite(value) && Math.abs(value) >= 0.005 ? value : 0;
  if (opts.compact) return `${currencySymbol()}${formatCompact(v)}`;
  return new Intl.NumberFormat(locale(), {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: opts.decimals ?? 2,
    maximumFractionDigits: opts.decimals ?? 2,
  }).format(v);
}

export function currencySymbol(): string {
  const part = new Intl.NumberFormat(locale(), { style: "currency", currency: currencyCode })
    .formatToParts(0)
    .find((p) => p.type === "currency");
  return part?.value ?? "₹";
}

/** 12.4L / 1.2Cr for INR, 12.4K / 1.2M otherwise. */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (currencyCode === "INR") {
    if (abs >= 1e7) return `${sign}${(abs / 1e7).toFixed(2)}Cr`;
    if (abs >= 1e5) return `${sign}${(abs / 1e5).toFixed(2)}L`;
    if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
    return `${sign}${abs.toFixed(0)}`;
  }
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(
    Number.isFinite(value) ? value : 0,
  );
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  switch (dateFormat) {
    case "MM/DD/YYYY": return `${mm}/${dd}/${yyyy}`;
    case "YYYY-MM-DD": return `${yyyy}-${mm}-${dd}`;
    case "DD MMM YYYY": return `${dd} ${MONTHS_SHORT[d.getMonth()]} ${yyyy}`;
    default: return `${dd}/${mm}/${yyyy}`;
  }
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${formatDate(iso.slice(0, 10))}, ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value >= 0 ? "" : "-"}${Math.abs(value).toFixed(decimals)}%`;
}

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

/** Rounds to 2 decimals avoiding float drift. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Indian-system amount in words for invoices. */
export function amountInWords(amount: number): string {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n: number) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`);
  const three = (n: number) => `${n >= 100 ? ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " : "") : ""}${n % 100 ? two(n % 100) : ""}`;
  const whole = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - whole) * 100);
  if (whole === 0 && paise === 0) return "Zero Only";
  const parts: string[] = [];
  const crore = Math.floor(whole / 1e7);
  const lakh = Math.floor((whole % 1e7) / 1e5);
  const thousand = Math.floor((whole % 1e5) / 1e3);
  const rest = whole % 1e3;
  if (crore) parts.push(`${two(crore) || three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (rest) parts.push(three(rest));
  let words = parts.join(" ");
  if (paise) words += `${words ? " and " : ""}${two(paise)} Paise`;
  return `${words} Only`;
}
