import type { DynamicRecord, FieldConfig, ItemInput, PartyInput } from "@/types";
import { coerceValues, defaultValues } from "./dynamicFields";

const ITEM_NUMERIC = ["purchasePrice", "salesPrice", "mrp", "discount", "gstRate", "openingStock", "openingRate", "minStock"];
const PARTY_NUMERIC = ["openingBalance", "creditLimit", "creditDays"];

function numeric(values: DynamicRecord, keys: string[]): DynamicRecord {
  const out = { ...values };
  for (const k of keys) out[k] = Number(out[k]) || 0;
  return out;
}

/** Converts submitted form values into a storable Item (system + custom fields). */
export function normalizeItem(values: DynamicRecord): ItemInput {
  const v = numeric(values, ITEM_NUMERIC);
  return {
    name: "", code: "", barcode: "", description: "", category: "", mrp: 0, discount: 0, hsn: "", taxType: "Exclusive",
    unit: "Pcs", warehouse: "", status: "Active", purchasePrice: 0, salesPrice: 0, gstRate: 0, openingStock: 0, minStock: 0,
    ...v,
    openingRate: values.openingRate === undefined || values.openingRate === "" ? Number(v.purchasePrice) || 0 : Number(v.openingRate) || 0,
  } as ItemInput;
}

export function normalizeParty(values: DynamicRecord): PartyInput {
  const v = numeric(values, PARTY_NUMERIC);
  if (typeof v.gstin === "string") v.gstin = v.gstin.toUpperCase();
  if (typeof v.pan === "string") v.pan = v.pan.toUpperCase();
  return {
    name: "", type: "Debtor", contactPerson: "", mobile: "", altMobile: "", email: "", gstin: "", pan: "", address1: "", address2: "",
    streetNo: "", area: "", city: "", district: "", state: "", country: "India", pin: "", openingBalance: 0, creditLimit: 0, creditDays: 30,
    paymentTerms: "Net 30", notes: "", remarks: "", status: "Active",
    ...v,
  } as PartyInput;
}

/** Maps a CSV row (headers may be labels or keys) onto configured fields. */
export function recordFromCsv(row: Record<string, string>, fields: FieldConfig[]): DynamicRecord {
  const values = defaultValues(fields);
  const lookup = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) lookup.set(k.trim().toLowerCase(), v);
  for (const f of fields) {
    const raw = lookup.get(f.key.toLowerCase()) ?? lookup.get(f.label.toLowerCase());
    if (raw === undefined || raw === "") continue;
    if (f.type === "multiselect" || (f.type === "checkbox" && f.options?.length)) values[f.key] = raw.split(/[;|]/).map((s) => s.trim()).filter(Boolean);
    else if (f.type === "boolean" || f.type === "checkbox") values[f.key] = /^(1|true|yes|y)$/i.test(raw);
    else values[f.key] = raw;
  }
  return coerceValues(fields, values);
}

/** Stringifies a record for form editing (dropdowns hold strings). */
export function toFormValues(record: DynamicRecord, fields: FieldConfig[]): DynamicRecord {
  const out: DynamicRecord = { ...record };
  for (const f of fields) {
    if (f.type === "dropdown" || f.type === "radio") out[f.key] = record[f.key] === undefined || record[f.key] === null ? "" : String(record[f.key]);
  }
  return out;
}
