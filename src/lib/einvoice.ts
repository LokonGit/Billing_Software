import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import QRCode from "qrcode";
import { calcLine } from "@/lib/billing";
import type { Bill, BillTotals, EInvoiceInfo, EInvoiceSettings, GeneralSettings } from "@/types";

/**
 * E-invoicing helpers.
 *
 * - IRN generation will be provided through the BillBook e-Invoice service. `generateEInvoice`
 *   is the single place to connect it; until then it reports that the service is not connected.
 * - The QR code printed on a bill opens an "e-Invoice copy" page (/e-invoice). The bill's
 *   details travel inside the link itself (after #, never sent to a server), so the copy can be
 *   shown on any phone that can reach the address where BillBook is hosted.
 * - When the service returns the government-signed QR (`signedQr`), the printed QR carries that
 *   instead, as the e-invoice rules require.
 */

export const EINVOICE_SERVICE_NAME = "BillBook e-Invoice Service";

/** Bill types that can carry an e-invoice (outward supplies). */
export const EINVOICE_TYPES: Bill["type"][] = ["sales", "sales-return"];

export function hasIrn(bill: Pick<Bill, "einvoice">): boolean {
  return Boolean(bill.einvoice?.irn?.trim());
}

// ── Service adapter (to be connected) ───────────────────────────────────────────────

export interface EInvoiceRequest {
  bill: Bill;
  seller: GeneralSettings;
  settings: EInvoiceSettings;
}

export class EInvoiceServiceUnavailable extends Error {
  constructor() {
    super(`${EINVOICE_SERVICE_NAME} is not connected yet. You can type the IRN and Ack details manually until it is available.`);
    this.name = "EInvoiceServiceUnavailable";
  }
}

/** True once the BillBook e-Invoice service is wired in. */
export const EINVOICE_SERVICE_AVAILABLE = false;

/**
 * Generates the IRN for a bill through the BillBook e-Invoice service.
 * Connect the service here: send the request, and return the IRN, Ack No., Ack Date and signed QR.
 */
export async function generateEInvoice(_req: EInvoiceRequest): Promise<EInvoiceInfo> {
  throw new EInvoiceServiceUnavailable();
}

/** Cancels an IRN through the service (within 24 hours of generation, as per IRP rules). */
export async function cancelEInvoice(_req: EInvoiceRequest, _reason: string): Promise<void> {
  throw new EInvoiceServiceUnavailable();
}

// ── E-invoice copy carried by the QR code ──────────────────────────────────────────

/** Compact copy of a bill (short keys keep the QR small). */
export interface EInvoiceCopy {
  v: 1;
  /** Document type label, e.g. "Tax Invoice". */
  t: string;
  no: string;
  dt: string;
  /** Seller: name, GSTIN, address, state. */
  s: [string, string, string, string];
  /** Buyer: name, GSTIN, address, state. */
  b: [string, string, string, string];
  pos: string;
  /** Items: name, HSN, qty, unit, rate, taxable, GST %, amount. */
  it: [string, string, number, string, number, number, number, number][];
  /** Items not included (only the first 8 are carried). */
  more: number;
  /** Totals: taxable, CGST, SGST, IGST, other charges, round off, grand total. */
  tot: [number, number, number, number, number, number, number];
  irn?: string;
  ack?: string;
  ackDt?: string;
  ewb?: string;
}

const MAX_ITEMS = 8;
const clip = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n);
const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function buildEInvoiceCopy(bill: Bill, seller: GeneralSettings, docTitle: string, priceIncludesTax = false): EInvoiceCopy {
  const lines = bill.lines.filter((l) => l.itemId || l.itemName);
  const interState = Boolean(seller.state) && bill.placeOfSupply !== seller.state;
  const t: BillTotals = bill.totals;
  return {
    v: 1,
    t: clip(docTitle, 30),
    no: bill.number,
    dt: bill.date,
    s: [clip(seller.companyName, 50), clip(seller.gstin, 15), clip([seller.address, seller.city, seller.pin].filter(Boolean).join(", "), 60), clip(seller.state, 30)],
    b: [clip(bill.partyName, 50), clip(bill.partyGstin, 15), clip(bill.billingAddress, 60), clip(bill.state, 30)],
    pos: clip(bill.placeOfSupply, 30),
    it: lines.slice(0, MAX_ITEMS).map((l) => {
      const c = calcLine(l, { interState, priceIncludesTax });
      return [clip(l.itemName, 30), clip(l.hsn, 8), Number(l.qty) || 0, clip(l.unit, 6), r2(Number(l.rate) || 0), r2(c.taxable), Number(l.gstRate) || 0, r2(c.total)];
    }),
    more: Math.max(0, lines.length - MAX_ITEMS),
    tot: [r2(t.taxable), r2(t.cgst), r2(t.sgst), r2(t.igst), r2(t.additionalCharges), r2(t.roundOff), r2(t.grandTotal)],
    ...(bill.einvoice?.irn ? { irn: bill.einvoice.irn, ack: bill.einvoice.ackNo, ackDt: bill.einvoice.ackDate } : {}),
    ...(bill.einvoice?.ewayBillNo ? { ewb: bill.einvoice.ewayBillNo } : {}),
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(data: string): Uint8Array {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((data.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** JSON → deflate → base64url ("z" prefix), which keeps the QR code small and easy to scan. */
export function encodeEInvoiceCopy(copy: EInvoiceCopy): string {
  return `z${toBase64Url(deflateSync(strToU8(JSON.stringify(copy)), { level: 9 }))}`;
}

export function decodeEInvoiceCopy(data: string): EInvoiceCopy | null {
  try {
    const json = data.startsWith("z") ? strFromU8(inflateSync(fromBase64Url(data.slice(1)))) : new TextDecoder().decode(fromBase64Url(data));
    const c = JSON.parse(json) as EInvoiceCopy;
    return c && c.v === 1 && Array.isArray(c.it) ? c : null;
  } catch {
    return null;
  }
}

/** Address the QR links to: the configured base URL, else where this app is open now. */
export function qrBaseUrl(settings: Pick<EInvoiceSettings, "qrBaseUrl">): string {
  const configured = settings.qrBaseUrl.trim().replace(/\/+$/, "");
  if (configured) return /^https?:\/\//i.test(configured) ? configured : `https://${configured}`;
  return typeof window !== "undefined" ? window.location.origin : "";
}

/** Text the printed QR code carries for a bill. */
export function einvoiceQrText(bill: Bill, seller: GeneralSettings, settings: Pick<EInvoiceSettings, "qrBaseUrl">, docTitle: string, priceIncludesTax = false): string {
  if (bill.einvoice?.signedQr?.trim()) return bill.einvoice.signedQr.trim();
  return `${qrBaseUrl(settings)}/e-invoice#d=${encodeEInvoiceCopy(buildEInvoiceCopy(bill, seller, docTitle, priceIncludesTax))}`;
}

export interface QrImage {
  /** PNG data URL. */
  src: string;
  /** Modules (squares) per side – used to keep the printed QR large enough to scan. */
  modules: number;
}

const qrCache = new Map<string, QrImage>();

/** QR code as a PNG (crisp square modules, white quiet zone) so it scans after printing. */
export function qrImage(text: string, sizePx = 320): QrImage | null {
  const key = `${sizePx}|${text}`;
  const hit = qrCache.get(key);
  if (hit) return hit;
  if (typeof document === "undefined" || !text) return null;
  const qr = QRCode.create(text, { errorCorrectionLevel: text.length > 900 ? "L" : "M" });
  const n = qr.modules.size;
  const quiet = 4; // standard 4-module white border – needed by many scanners
  const cell = Math.max(2, Math.ceil(sizePx / (n + quiet * 2)));
  const dim = cell * (n + quiet * 2);
  const canvas = document.createElement("canvas");
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, dim, dim);
  ctx.fillStyle = "#000000";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
  const img = { src: canvas.toDataURL("image/png"), modules: n + quiet * 2 };
  if (qrCache.size > 50) qrCache.clear();
  qrCache.set(key, img);
  return img;
}

/** Smallest printed side (CSS px) that keeps each QR module ≥ 0.4 mm – reliably scannable by phones. */
export function minQrPx(modules: number): number {
  return Math.ceil(modules * 0.4 * (96 / 25.4));
}
