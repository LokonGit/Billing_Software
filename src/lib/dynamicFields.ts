import { z } from "zod";
import type { DynamicRecord, FieldConfig, FieldValue, OptionsSource } from "@/types";

/** Visible fields in display order. */
export function visibleFields(fields: FieldConfig[]): FieldConfig[] {
  return [...fields].filter((f) => f.visible).sort((a, b) => a.order - b.order);
}

export function sortFields(fields: FieldConfig[]): FieldConfig[] {
  return [...fields].sort((a, b) => a.order - b.order);
}

export function emptyValueFor(field: FieldConfig): FieldValue {
  switch (field.type) {
    case "multiselect": return [];
    case "checkbox": return field.options?.length ? [] : false;
    case "boolean": return false;
    case "number":
    case "decimal": return "";
    default: return "";
  }
}

/** Initial values for a new record, honouring configured defaults. */
export function defaultValues(fields: FieldConfig[]): DynamicRecord {
  const out: DynamicRecord = {};
  for (const f of fields) {
    out[f.key] = f.defaultValue !== undefined && f.defaultValue !== "" ? f.defaultValue : emptyValueFor(f);
  }
  return out;
}

/** Extra validation applied by well-known keys, regardless of module. */
const KEY_RULES: Record<string, { test: (v: string) => boolean; message: string }> = {
  email: { test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), message: "Enter a valid email address" },
  gstin: { test: (v) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.toUpperCase()), message: "GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5" },
  partyGstin: { test: (v) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.toUpperCase()), message: "Invalid GSTIN format" },
  pan: { test: (v) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v.toUpperCase()), message: "PAN must be like ABCDE1234F" },
  mobile: { test: (v) => /^[6-9][0-9]{9}$/.test(v.replace(/[\s-]/g, "").replace(/^\+?91/, "")), message: "Enter a valid 10-digit mobile number" },
  altMobile: { test: (v) => /^[0-9+\s-]{8,15}$/.test(v), message: "Enter a valid phone number" },
  pin: { test: (v) => /^[1-9][0-9]{5}$/.test(v), message: "PIN code must be 6 digits" },
};

function isEmpty(v: FieldValue): boolean {
  return v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
}

/** Validates a single value against its field config. Returns an error message or null. */
export function validateField(field: FieldConfig, value: FieldValue): string | null {
  if (isEmpty(value) || (field.type === "boolean" && value === false && field.required)) {
    if (!field.required) return null;
    if (field.type === "checkbox" && !field.options?.length) return value ? null : `${field.label} must be checked`;
    if (field.type === "boolean") return null;
    return `${field.label} is required`;
  }
  if (field.type === "checkbox" && !field.options?.length && field.required && !value) return `${field.label} must be checked`;
  if (field.type === "number" || field.type === "decimal") {
    const n = Number(value);
    if (!Number.isFinite(n)) return `${field.label} must be a number`;
    if (field.type === "number" && !Number.isInteger(n)) return `${field.label} must be a whole number`;
    if (n < 0 && field.key !== "openingBalance") return `${field.label} cannot be negative`;
  }
  if (field.type === "date" && typeof value === "string" && Number.isNaN(Date.parse(value))) return "Enter a valid date";
  const rule = KEY_RULES[field.key];
  if (rule && typeof value === "string" && !rule.test(value.trim())) return rule.message;
  return null;
}

/** Builds a Zod schema for a configured form – consumed by React Hook Form. */
export function buildSchema(fields: FieldConfig[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    if (!field.visible) continue;
    shape[field.key] = z.any().superRefine((value, ctx) => {
      const msg = validateField(field, value as FieldValue);
      if (msg) ctx.addIssue({ code: z.ZodIssueCode.custom, message: msg });
    });
  }
  return z.object(shape).passthrough();
}

/** Converts raw form values to their typed representation. */
export function coerceValues(fields: FieldConfig[], values: DynamicRecord): DynamicRecord {
  const out: DynamicRecord = { ...values };
  for (const f of fields) {
    const v = values[f.key];
    if (f.type === "number" || f.type === "decimal") out[f.key] = v === "" || v === null || v === undefined ? 0 : Number(v);
    else if (f.type === "boolean") out[f.key] = Boolean(v);
    else if (typeof v === "string") out[f.key] = v.trim();
  }
  return out;
}

export interface OptionsContext {
  categories: string[];
  units: string[];
  taxRates: string[];
  states: string[];
  warehouses: string[];
  paymentTerms: string[];
}

export function resolveOptions(field: FieldConfig, ctx: OptionsContext): string[] {
  if (field.optionsSource) return ctx[field.optionsSource as OptionsSource] ?? [];
  return field.options ?? [];
}

/** Human-readable value for tables and read-only views. */
export function displayValue(field: FieldConfig, value: FieldValue): string {
  if (isEmpty(value)) return "—";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}
