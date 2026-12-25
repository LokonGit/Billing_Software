/** Dynamic field system – shared by every customizable module. */
export type FieldType =
  | "text"
  | "number"
  | "decimal"
  | "date"
  | "dropdown"
  | "multiselect"
  | "checkbox"
  | "radio"
  | "textarea"
  | "boolean";

export type FieldValue = string | number | boolean | string[] | null | undefined;

/** A flat record whose values are addressed by field key. */
export type DynamicRecord = Record<string, FieldValue>;

export type FieldModule = "item" | "party" | "salesBill" | "purchaseBill" | "salesItems" | "purchaseItems";

/** Where a dropdown can pull its options from at runtime instead of a static list. */
export type OptionsSource = "categories" | "units" | "taxRates" | "states" | "warehouses" | "paymentTerms";

export interface FieldConfig {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  visible: boolean;
  order: number;
  defaultValue?: FieldValue;
  placeholder?: string;
  options?: string[];
  optionsSource?: OptionsSource;
  section?: string;
  helpText?: string;
  /** Built-in field shipped with BillBook. */
  system?: boolean;
  /** Core field that cannot be hidden or removed. */
  locked?: boolean;
  /** Master modules: show as a column in the listing table. */
  showInTable?: boolean;
  /** Line-item modules: value is calculated, never typed in. */
  computed?: boolean;
  /** Full-width in forms. */
  wide?: boolean;
}

export type FieldConfigMap = Record<FieldModule, FieldConfig[]>;

export interface FieldModuleMeta {
  id: FieldModule;
  label: string;
  description: string;
  sections: string[];
  /** Whether the module is a table of rows (bill item columns). */
  tabular?: boolean;
}

/** Omit that preserves declared properties on types with an index signature. */
export type Without<T, K extends PropertyKey> = { [P in keyof T as P extends K ? never : P]: T[P] };
