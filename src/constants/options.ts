import type { PrimaryColor } from "@/types";

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra",
  "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

/** GST state codes (first two digits of a GSTIN). */
export const GST_STATE_CODES: Record<string, string> = {
  "Jammu and Kashmir": "01", "Himachal Pradesh": "02", Punjab: "03", Chandigarh: "04", Uttarakhand: "05", Haryana: "06", Delhi: "07",
  Rajasthan: "08", "Uttar Pradesh": "09", Bihar: "10", Sikkim: "11", "Arunachal Pradesh": "12", Nagaland: "13", Manipur: "14",
  Mizoram: "15", Tripura: "16", Meghalaya: "17", Assam: "18", "West Bengal": "19", Jharkhand: "20", Odisha: "21", Chhattisgarh: "22",
  "Madhya Pradesh": "23", Gujarat: "24", "Dadra and Nagar Haveli and Daman and Diu": "26", Maharashtra: "27", Karnataka: "29", Goa: "30",
  Lakshadweep: "31", Kerala: "32", "Tamil Nadu": "33", Puducherry: "34", "Andaman and Nicobar Islands": "35", Telangana: "36",
  "Andhra Pradesh": "37", Ladakh: "38",
};

/** GST state code for a state name ("" when unknown). */
export function stateCode(state: string | undefined): string {
  return (state && GST_STATE_CODES[state.trim()]) || "";
}

export const PAYMENT_MODES = ["Cash", "NEFT/RTGS", "UPI", "Cheque", "Bank Transfer", "Card", "DD"];
export const PAYMENT_TERMS = ["Due on Receipt", "Net 7", "Net 15", "Net 30", "Net 45", "Net 60"];
export const WAREHOUSES = ["Main Warehouse"];
export const CURRENCIES = [
  { code: "INR", label: "Indian Rupee (₹)", locale: "en-IN" },
  { code: "USD", label: "US Dollar ($)", locale: "en-US" },
  { code: "EUR", label: "Euro (€)", locale: "de-DE" },
  { code: "GBP", label: "British Pound (£)", locale: "en-GB" },
  { code: "AED", label: "UAE Dirham (د.إ)", locale: "en-AE" },
];
export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD", "DD MMM YYYY"];

/** Primary colour palettes as RGB channels, plus a hex used by charts. */
export const PRIMARY_COLORS: Record<PrimaryColor, { label: string; base: string; hover: string; soft: string; softDark: string; hex: string; hexDark: string }> = {
  navy: { label: "Desk Navy", base: "28 63 148", hover: "20 48 120", soft: "206 228 248", softDark: "32 56 94", hex: "#1c3f94", hexDark: "#80aaf0" },
  indigo: { label: "Indigo", base: "79 70 229", hover: "67 56 202", soft: "238 242 255", softDark: "35 36 74", hex: "#4f46e5", hexDark: "#818cf8" },
  blue: { label: "Blue", base: "37 99 235", hover: "29 78 216", soft: "239 246 255", softDark: "23 37 70", hex: "#2563eb", hexDark: "#60a5fa" },
  emerald: { label: "Emerald", base: "5 150 105", hover: "4 120 87", soft: "236 253 245", softDark: "18 52 43", hex: "#059669", hexDark: "#34d399" },
  violet: { label: "Violet", base: "124 58 237", hover: "109 40 217", soft: "245 243 255", softDark: "46 32 80", hex: "#7c3aed", hexDark: "#a78bfa" },
  rose: { label: "Rose", base: "225 29 72", hover: "190 18 60", soft: "255 241 242", softDark: "72 25 38", hex: "#e11d48", hexDark: "#fb7185" },
  amber: { label: "Amber", base: "217 119 6", hover: "180 83 9", soft: "255 251 235", softDark: "69 45 16", hex: "#d97706", hexDark: "#fbbf24" },
  slate: { label: "Slate", base: "51 65 85", hover: "30 41 59", soft: "241 245 249", softDark: "40 46 58", hex: "#334155", hexDark: "#94a3b8" },
};

/** Validated categorical series colours (light / dark). */
export const SERIES = {
  light: ["#257de0", "#f47230", "#00b894"],
  dark: ["#338ced", "#e76624", "#00a888"],
};


export const PAGE_SIZES = [10, 25, 50];
