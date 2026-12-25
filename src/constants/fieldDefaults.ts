import type { FieldConfig, FieldConfigMap, FieldModule, FieldModuleMeta } from "@/types";

type FieldSeed = Omit<FieldConfig, "id" | "order" | "required" | "visible"> & Partial<Pick<FieldConfig, "required" | "visible">>;

/** Builds a module's field list, assigning ids and display order. */
function build(module: FieldModule, seeds: FieldSeed[]): FieldConfig[] {
  return seeds.map((s, i) => ({
    system: true,
    required: false,
    visible: true,
    ...s,
    id: `${module}.${s.key}`,
    order: i + 1,
  }));
}

export const FIELD_MODULES: FieldModuleMeta[] = [
  { id: "item", label: "Item Master", description: "Fields on the item form and item listing", sections: ["Basic Information", "Pricing Information", "Tax Information", "Inventory Information", "Additional Information"] },
  { id: "party", label: "Party Master", description: "Fields on the party form and party listing", sections: ["Basic Details", "Address Details", "Financial Details", "Additional Information"] },
  { id: "salesBill", label: "Sales Bill", description: "Invoice-level fields on sales bills & credit notes", sections: ["Invoice Details", "Party Details", "Additional Details"] },
  { id: "purchaseBill", label: "Purchase Bill", description: "Bill-level fields on purchase bills & debit notes", sections: ["Bill Details", "Supplier Details", "Additional Details"] },
  { id: "salesItems", label: "Sales Bill Item Table", description: "Columns of the sales item grid", sections: ["Columns"], tabular: true },
  { id: "purchaseItems", label: "Purchase Bill Item Table", description: "Columns of the purchase item grid", sections: ["Columns"], tabular: true },
];

const ITEM_FIELDS = build("item", [
  { key: "name", label: "Item Name", type: "text", required: true, locked: true, section: "Basic Information", placeholder: "e.g. HP 680 Black Ink Cartridge", showInTable: true },
  { key: "code", label: "Item Code / SKU", type: "text", required: true, locked: true, section: "Basic Information", placeholder: "e.g. INK-HP680-BK", showInTable: true },
  { key: "barcode", label: "Barcode", type: "text", section: "Basic Information", placeholder: "EAN / UPC", showInTable: true },
  { key: "category", label: "Category", type: "dropdown", required: true, optionsSource: "categories", section: "Basic Information", showInTable: true },
  { key: "status", label: "Status", type: "dropdown", options: ["Active", "Inactive"], defaultValue: "Active", section: "Basic Information" },
  { key: "description", label: "Description", type: "textarea", section: "Basic Information", wide: true, placeholder: "Short description shown on invoices" },
  { key: "purchasePrice", label: "Purchase Price", type: "decimal", required: true, section: "Pricing Information", showInTable: true, defaultValue: 0 },
  { key: "salesPrice", label: "Sales Price", type: "decimal", required: true, section: "Pricing Information", showInTable: true, defaultValue: 0 },
  { key: "mrp", label: "MRP", type: "decimal", section: "Pricing Information", defaultValue: 0 },
  { key: "discount", label: "Discount %", type: "decimal", section: "Pricing Information", defaultValue: 0 },
  { key: "hsn", label: "HSN Code", type: "text", section: "Tax Information", placeholder: "e.g. 8443", showInTable: true },
  { key: "gstRate", label: "GST Rate %", type: "dropdown", optionsSource: "taxRates", required: true, defaultValue: "18", section: "Tax Information", showInTable: true },
  { key: "taxType", label: "Tax Type", type: "radio", options: ["Exclusive", "Inclusive"], defaultValue: "Exclusive", section: "Tax Information" },
  { key: "unit", label: "Unit", type: "dropdown", optionsSource: "units", required: true, defaultValue: "Pcs", section: "Inventory Information", showInTable: true },
  { key: "openingStock", label: "Opening Stock", type: "number", section: "Inventory Information", showInTable: true, defaultValue: 0 },
  { key: "openingRate", label: "Opening Stock Rate (Cost)", type: "decimal", section: "Inventory Information", helpText: "Purchase cost per unit of the opening stock. Leave 0 to use the purchase price." },
  { key: "minStock", label: "Minimum Stock", type: "number", section: "Inventory Information", showInTable: true, defaultValue: 0 },
  { key: "warehouse", label: "Warehouse", type: "dropdown", optionsSource: "warehouses", section: "Inventory Information" },
]).concat([
]);

const PARTY_FIELDS = build("party", [
  { key: "name", label: "Party Name", type: "text", required: true, locked: true, section: "Basic Details", placeholder: "Registered business name", showInTable: true },
  { key: "type", label: "Party Category", type: "radio", options: ["Debtor", "Creditor", "Both"], required: true, locked: true, defaultValue: "Debtor", section: "Basic Details", showInTable: true, helpText: "Debtor = sales party · Creditor = purchase party" },
  { key: "contactPerson", label: "Contact Person", type: "text", section: "Basic Details", showInTable: true },
  { key: "mobile", label: "Mobile Number", type: "text", required: true, section: "Basic Details", placeholder: "10-digit mobile", showInTable: true },
  { key: "altMobile", label: "Alternate Number", type: "text", section: "Basic Details" },
  { key: "email", label: "Email", type: "text", section: "Basic Details", placeholder: "accounts@company.in", showInTable: true },
  { key: "gstin", label: "GSTIN", type: "text", section: "Basic Details", placeholder: "27ABCDE1234F1Z5", showInTable: true },
  { key: "pan", label: "PAN Number", type: "text", section: "Basic Details", placeholder: "ABCDE1234F" },
  { key: "status", label: "Status", type: "dropdown", options: ["Active", "Inactive"], defaultValue: "Active", section: "Basic Details" },
  { key: "address1", label: "Address Line 1", type: "text", section: "Address Details", wide: true },
  { key: "address2", label: "Address Line 2", type: "text", section: "Address Details", wide: true },
  { key: "streetNo", label: "Street Number", type: "text", section: "Address Details" },
  { key: "area", label: "Area / Locality", type: "text", section: "Address Details" },
  { key: "city", label: "City", type: "text", required: true, section: "Address Details", showInTable: true },
  { key: "district", label: "District", type: "text", section: "Address Details" },
  { key: "state", label: "State", type: "dropdown", optionsSource: "states", required: true, section: "Address Details", showInTable: true },
  { key: "country", label: "Country", type: "text", defaultValue: "India", section: "Address Details" },
  { key: "pin", label: "PIN Code", type: "text", section: "Address Details", placeholder: "6 digits" },
  { key: "openingBalance", label: "Opening Balance", type: "decimal", defaultValue: 0, section: "Financial Details", helpText: "Positive = Dr (receivable from party) · Negative = Cr (payable to party)", showInTable: true },
  { key: "creditLimit", label: "Credit Limit", type: "decimal", defaultValue: 0, section: "Financial Details" },
  { key: "creditDays", label: "Credit Days", type: "number", defaultValue: 30, section: "Financial Details" },
  { key: "paymentTerms", label: "Payment Terms", type: "dropdown", optionsSource: "paymentTerms", defaultValue: "Net 30", section: "Financial Details" },
  { key: "notes", label: "Notes", type: "textarea", section: "Additional Information", wide: true },
  { key: "remarks", label: "Remarks", type: "text", section: "Additional Information", wide: true },
]).concat([
  { id: "party.segment", key: "segment", label: "Party Segment", type: "dropdown", options: ["Retail", "Wholesale", "Corporate", "Government"], section: "Additional Information", order: 25, required: false, visible: true, showInTable: false },
]);

const SALES_BILL_FIELDS = build("salesBill", [
  { key: "number", label: "Invoice Number", type: "text", required: true, locked: true, section: "Invoice Details" },
  { key: "date", label: "Invoice Date", type: "date", required: true, locked: true, section: "Invoice Details" },
  { key: "dueDate", label: "Due Date", type: "date", section: "Invoice Details" },
  { key: "referenceNo", label: "Reference / PO No.", type: "text", section: "Invoice Details", placeholder: "Customer PO or original invoice" },
  { key: "partyName", label: "Party Name", type: "text", required: true, locked: true, section: "Party Details" },
  { key: "partyGstin", label: "Party GSTIN", type: "text", section: "Party Details" },
  { key: "partyPhone", label: "Contact Number", type: "text", section: "Party Details" },
  { key: "state", label: "State", type: "dropdown", optionsSource: "states", section: "Party Details" },
  { key: "pin", label: "PIN Code", type: "text", section: "Party Details" },
  { key: "placeOfSupply", label: "Place of Supply", type: "dropdown", optionsSource: "states", required: true, section: "Party Details" },
  { key: "billingAddress", label: "Billing Address", type: "textarea", section: "Party Details", wide: true },
  { key: "shippingAddress", label: "Shipping Address", type: "textarea", section: "Party Details", wide: true },
]).concat([
  { id: "salesBill.vehicleNo", key: "vehicleNo", label: "Vehicle / Transport No.", type: "text", section: "Additional Details", order: 13, required: false, visible: true, placeholder: "MH 12 AB 1234" },
]);

const PURCHASE_BILL_FIELDS = build("purchaseBill", [
  { key: "number", label: "Purchase No.", type: "text", required: true, locked: true, section: "Bill Details" },
  { key: "supplierInvoiceNo", label: "Supplier Invoice No.", type: "text", required: true, section: "Bill Details" },
  { key: "date", label: "Purchase Date", type: "date", required: true, locked: true, section: "Bill Details" },
  { key: "dueDate", label: "Due Date", type: "date", section: "Bill Details" },
  { key: "referenceNo", label: "Reference No.", type: "text", section: "Bill Details", visible: false },
  { key: "partyName", label: "Supplier Name", type: "text", required: true, locked: true, section: "Supplier Details" },
  { key: "partyGstin", label: "Supplier GSTIN", type: "text", section: "Supplier Details" },
  { key: "partyPhone", label: "Contact Number", type: "text", section: "Supplier Details" },
  { key: "state", label: "State", type: "dropdown", optionsSource: "states", section: "Supplier Details" },
  { key: "pin", label: "PIN Code", type: "text", section: "Supplier Details" },
  { key: "placeOfSupply", label: "Place of Supply", type: "dropdown", optionsSource: "states", required: true, section: "Supplier Details" },
  { key: "billingAddress", label: "Supplier Address", type: "textarea", section: "Supplier Details", wide: true },
  { key: "shippingAddress", label: "Delivery Address", type: "textarea", section: "Supplier Details", wide: true },
]).concat([
  { id: "purchaseBill.receivedBy", key: "receivedBy", label: "Goods Received By", type: "text", section: "Additional Details", order: 14, required: false, visible: true },
]);

function lineFields(module: "salesItems" | "purchaseItems"): FieldConfig[] {
  const base = build(module, [
    { key: "itemName", label: "Item Name", type: "text", required: true, locked: true },
    { key: "itemCode", label: "Item Code", type: "text" },
    { key: "hsn", label: "HSN", type: "text" },
    { key: "description", label: "Description", type: "text", visible: false },
    { key: "qty", label: "Qty", type: "decimal", required: true, locked: true, defaultValue: 1 },
    { key: "unit", label: "Unit", type: "text" },
    { key: "rate", label: "Rate", type: "decimal", required: true, locked: true },
    { key: "discountPct", label: "Disc %", type: "decimal", defaultValue: 0 },
    { key: "discountAmt", label: "Disc Amt", type: "decimal", defaultValue: 0 },
    { key: "taxable", label: "Taxable", type: "decimal", computed: true },
    { key: "gstRate", label: "GST %", type: "decimal" },
    { key: "cgst", label: "CGST", type: "decimal", computed: true },
    { key: "sgst", label: "SGST", type: "decimal", computed: true },
    { key: "igst", label: "IGST", type: "decimal", computed: true },
    { key: "total", label: "Amount", type: "decimal", computed: true, locked: true },
  ]).map((f) => ({ ...f, section: "Columns" }));
  const custom: FieldConfig =
    module === "salesItems"
      ? { id: "salesItems.batchNo", key: "batchNo", label: "Batch No.", type: "text", order: 4.5, required: false, visible: true, section: "Columns", placeholder: "Batch" }
      : { id: "purchaseItems.expiryDate", key: "expiryDate", label: "Warranty Till", type: "date", order: 4.5, required: false, visible: false, section: "Columns" };
  return [...base, custom].sort((a, b) => a.order - b.order).map((f, i) => ({ ...f, order: i + 1 }));
}

export const DEFAULT_FIELD_CONFIG: FieldConfigMap = {
  item: ITEM_FIELDS,
  party: PARTY_FIELDS,
  salesBill: SALES_BILL_FIELDS,
  purchaseBill: PURCHASE_BILL_FIELDS,
  salesItems: lineFields("salesItems"),
  purchaseItems: lineFields("purchaseItems"),
};

export const FIELD_TYPE_LABELS: Record<FieldConfig["type"], string> = {
  text: "Text", number: "Number", decimal: "Decimal", date: "Date", dropdown: "Dropdown", multiselect: "Multi-select",
  checkbox: "Checkbox", radio: "Radio Button", textarea: "Textarea", boolean: "Boolean (Yes/No)",
};

export const OPTION_FIELD_TYPES: FieldConfig["type"][] = ["dropdown", "multiselect", "radio", "checkbox"];
