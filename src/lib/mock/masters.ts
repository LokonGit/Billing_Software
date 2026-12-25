import type { Category, HsnCode, Item, Party, TaxRate, Unit } from "@/types";

export const MOCK_UNITS: Unit[] = [
  { id: "u1", name: "Pieces", symbol: "Pcs", decimals: 0 },
  { id: "u2", name: "Box", symbol: "Box", decimals: 0 },
  { id: "u3", name: "Packet", symbol: "Pkt", decimals: 0 },
  { id: "u4", name: "Ream", symbol: "Ream", decimals: 0 },
  { id: "u5", name: "Kilogram", symbol: "Kg", decimals: 3 },
  { id: "u6", name: "Metre", symbol: "Mtr", decimals: 2 },
  { id: "u7", name: "Set", symbol: "Set", decimals: 0 },
  { id: "u8", name: "Litre", symbol: "Ltr", decimals: 2 },
];

export const MOCK_CATEGORIES: Category[] = [
  { id: "c1", name: "Printer Consumables", description: "Ink, toner and ribbons" },
  { id: "c2", name: "Computer Peripherals", description: "Keyboards, mice, storage and accessories" },
  { id: "c3", name: "Paper Products", description: "Copier paper, notebooks and registers" },
  { id: "c4", name: "Stationery", description: "Pens, files and desk supplies" },
  { id: "c5", name: "Electricals", description: "Switches, wires and lighting" },
  { id: "c6", name: "Networking", description: "Routers, cables and switches" },
  { id: "c7", name: "Housekeeping", description: "Cleaning and pantry supplies" },
];

export const MOCK_TAX_RATES: TaxRate[] = [
  { id: "t0", name: "GST 0%", rate: 0, description: "Exempt / nil-rated goods" },
  { id: "t1", name: "GST 5%", rate: 5, description: "Essential goods" },
  { id: "t2", name: "GST 12%", rate: 12, description: "Standard rate – lower" },
  { id: "t3", name: "GST 18%", rate: 18, description: "Standard rate" },
  { id: "t4", name: "GST 28%", rate: 28, description: "Luxury & demerit goods" },
];

export const MOCK_HSN: HsnCode[] = [
  { id: "h1", code: "8443", description: "Printers, copiers and parts (cartridges)", rate: 18 },
  { id: "h2", code: "8471", description: "Computers and peripheral units", rate: 18 },
  { id: "h3", code: "4802", description: "Uncoated paper for writing/printing", rate: 12 },
  { id: "h4", code: "4820", description: "Registers, notebooks, diaries", rate: 12 },
  { id: "h5", code: "9608", description: "Ball point pens, markers", rate: 18 },
  { id: "h6", code: "8536", description: "Switches, sockets, plugs", rate: 18 },
  { id: "h7", code: "8544", description: "Insulated wire and cable", rate: 18 },
  { id: "h8", code: "8517", description: "Network apparatus – routers, switches", rate: 18 },
  { id: "h9", code: "3402", description: "Washing and cleaning preparations", rate: 18 },
];

type ItemSeed = [name: string, code: string, category: string, unit: string, hsn: string, gst: number, purchase: number, sales: number, opening: number, min: number, brand: string];

const ITEM_SEEDS: ItemSeed[] = [
  ["HP 680 Black Ink Cartridge", "INK-HP680-BK", "Printer Consumables", "Pcs", "8443", 18, 640, 799, 120, 25, "HP"],
  ["HP 680 Tri-Colour Ink Cartridge", "INK-HP680-CL", "Printer Consumables", "Pcs", "8443", 18, 690, 865, 90, 20, "HP"],
  ["Canon PG-47 Black Cartridge", "INK-CAN-PG47", "Printer Consumables", "Pcs", "8443", 18, 610, 760, 80, 20, "Canon"],
  ["Epson 003 Ink Bottle Black 65ml", "INK-EPS-003BK", "Printer Consumables", "Pcs", "8443", 18, 285, 365, 150, 40, "Epson"],
  ["HP 88A Toner Cartridge", "TON-HP88A", "Printer Consumables", "Pcs", "8443", 18, 3950, 4690, 30, 8, "HP"],
  ["Logitech M235 Wireless Mouse", "PER-LOG-M235", "Computer Peripherals", "Pcs", "8471", 18, 720, 995, 75, 15, "Logitech"],
  ["Logitech K120 USB Keyboard", "PER-LOG-K120", "Computer Peripherals", "Pcs", "8471", 18, 465, 645, 60, 15, "Logitech"],
  ["Dell KM117 Wireless Combo", "PER-DEL-KM117", "Computer Peripherals", "Set", "8471", 18, 1480, 1890, 25, 6, "Dell"],
  ["SanDisk 64GB Pen Drive", "PER-SD-64GB", "Computer Peripherals", "Pcs", "8471", 18, 395, 549, 140, 30, "Other"],
  ["Seagate 1TB External HDD", "PER-SEA-1TB", "Computer Peripherals", "Pcs", "8471", 18, 3850, 4599, 18, 5, "Other"],
  ["JK Copier A4 75 GSM", "PAP-JK-A475", "Paper Products", "Ream", "4802", 12, 238, 289, 400, 80, "Other"],
  ["JK Copier A3 75 GSM", "PAP-JK-A375", "Paper Products", "Ream", "4802", 12, 520, 625, 60, 15, "Other"],
  ["Classmate Long Notebook 172 Pages", "PAP-CLM-172", "Paper Products", "Pcs", "4820", 12, 42, 58, 600, 120, "Classmate"],
  ["Account Register 300 Pages", "PAP-REG-300", "Paper Products", "Pcs", "4820", 12, 118, 160, 120, 30, "Classmate"],
  ["Reynolds 045 Ball Pen (Pack of 10)", "STA-REY-045", "Stationery", "Pkt", "9608", 18, 72, 100, 300, 60, "Other"],
  ["Camlin Permanent Marker Black", "STA-CAM-PMB", "Stationery", "Box", "9608", 18, 185, 240, 90, 20, "Camlin"],
  ["Box File Lever Arch", "STA-BOXFILE", "Stationery", "Pcs", "4820", 12, 68, 95, 220, 50, "Other"],
  ["Kangaro Stapler HD-10", "STA-KAN-HD10", "Stationery", "Pcs", "8472", 18, 58, 85, 140, 30, "Other"],
  ["Havells 16A Modular Switch", "ELE-HAV-16A", "Electricals", "Pcs", "8536", 18, 92, 128, 260, 50, "Havells"],
  ["Anchor Roma 6A Socket", "ELE-ANC-6A", "Electricals", "Pcs", "8536", 18, 64, 89, 300, 60, "Anchor"],
  ["Havells 1.5 sq mm FR Wire 90m", "ELE-HAV-1.5", "Electricals", "Box", "8544", 18, 1390, 1725, 35, 10, "Havells"],
  ["Philips 9W LED Bulb", "ELE-PHI-9W", "Electricals", "Pcs", "8539", 12, 72, 105, 400, 80, "Other"],
  ["TP-Link Archer C6 Router", "NET-TPL-C6", "Networking", "Pcs", "8517", 18, 2240, 2799, 20, 5, "Other"],
  ["D-Link 8 Port Gigabit Switch", "NET-DLK-8P", "Networking", "Pcs", "8517", 18, 1490, 1899, 22, 6, "Other"],
  ["Cat6 LAN Cable 305m", "NET-CAT6-305", "Networking", "Box", "8544", 18, 5200, 6350, 12, 4, "Other"],
  ["RJ45 Connectors (Pack of 100)", "NET-RJ45-100", "Networking", "Pkt", "8536", 18, 310, 420, 45, 10, "Other"],
  ["Lizol Floor Cleaner 5L", "HSK-LIZ-5L", "Housekeeping", "Pcs", "3402", 18, 610, 745, 60, 15, "Other"],
  ["Tissue Paper Roll (Pack of 6)", "HSK-TIS-6", "Housekeeping", "Pkt", "4818", 12, 165, 220, 140, 30, "Other"],
  ["Garbage Bags Large (30 Pcs)", "HSK-GRB-L30", "Housekeeping", "Pkt", "3923", 18, 98, 135, 4, 25, "Other"],
  ["Epson L3250 Ink Tank Printer", "PRN-EPS-L3250", "Computer Peripherals", "Pcs", "8443", 18, 12450, 14499, 6, 3, "Epson"],
];

export const MOCK_ITEMS: Item[] = ITEM_SEEDS.map(([name, code, category, unit, hsn, gst, purchase, sales, opening, min, brand], i) => ({
  id: `itm${String(i + 1).padStart(3, "0")}`,
  name, code, category, unit, hsn,
  barcode: `890${String(4512000 + i * 137).padStart(7, "0")}${(i * 7) % 10}`.slice(0, 13),
  description: "",
  purchasePrice: purchase,
  salesPrice: sales,
  mrp: Math.round(sales * 1.12),
  discount: 0,
  gstRate: gst,
  taxType: "Exclusive",
  openingStock: opening,
  openingRate: purchase,
  minStock: min,
  warehouse: i % 5 === 0 ? "Bhosari Godown" : "Main Warehouse - Pune",
  status: i === 28 ? "Inactive" : "Active",
  brand,
  createdAt: "2026-01-02T09:30:00.000Z",
}));

type PartySeed = [name: string, type: Party["type"], contact: string, mobile: string, city: string, district: string, state: string, stateCode: string, pin: string, area: string, opening: number, segment: string];

const PARTY_SEEDS: PartySeed[] = [
  ["Kulkarni Office Solutions", "Debtor", "Prakash Kulkarni", "9822041175", "Pune", "Pune", "Maharashtra", "27", "411004", "Deccan Gymkhana", 18500, "Wholesale"],
  ["Shree Ganesh Stationers", "Debtor", "Mahesh Joshi", "9881234567", "Pune", "Pune", "Maharashtra", "27", "411030", "Sadashiv Peth", 0, "Retail"],
  ["Infosys BPM Ltd. – Hinjewadi", "Debtor", "Anita Rao", "9765012345", "Pune", "Pune", "Maharashtra", "27", "411057", "Hinjewadi Phase 1", 0, "Corporate"],
  ["Mehta Computers", "Debtor", "Jignesh Mehta", "9825098250", "Ahmedabad", "Ahmedabad", "Gujarat", "24", "380009", "Navrangpura", 12400, "Wholesale"],
  ["Sai Krupa Enterprises", "Both", "Santosh Patil", "9420156789", "Nashik", "Nashik", "Maharashtra", "27", "422002", "College Road", 0, "Wholesale"],
  ["Bharat Forge Ltd. – Admin", "Debtor", "R. Deshpande", "9604411223", "Pune", "Pune", "Maharashtra", "27", "411036", "Mundhwa", 0, "Corporate"],
  ["Tech Point Systems", "Debtor", "Vikram Singh", "9910234567", "New Delhi", "South Delhi", "Delhi", "07", "110019", "Nehru Place", 0, "Wholesale"],
  ["Om Sai Traders", "Debtor", "Dinesh Pawar", "9850123456", "Satara", "Satara", "Maharashtra", "27", "415001", "Powai Naka", 6200, "Retail"],
  ["Zenith Hospital", "Debtor", "Dr. Kavita Shah", "9822556677", "Mumbai", "Mumbai Suburban", "Maharashtra", "27", "400053", "Andheri West", 0, "Corporate"],
  ["Rao & Sons Distributors", "Debtor", "K. Srinivasa Rao", "9848012345", "Hyderabad", "Hyderabad", "Telangana", "36", "500003", "Secunderabad", 0, "Wholesale"],
  ["Pune Municipal Corporation – IT Cell", "Debtor", "S. Gaikwad", "9765443322", "Pune", "Pune", "Maharashtra", "27", "411005", "Shivajinagar", 0, "Government"],
  ["Greenleaf Schools Trust", "Debtor", "Meera Iyer", "9890765432", "Kolhapur", "Kolhapur", "Maharashtra", "27", "416003", "Tarabai Park", 0, "Corporate"],
  ["Redington India Ltd.", "Creditor", "Arvind Kumar", "9840012233", "Chennai", "Chennai", "Tamil Nadu", "33", "600032", "Guindy", -45000, "Wholesale"],
  ["Ingram Micro India", "Creditor", "Neha Kapoor", "9819034455", "Mumbai", "Mumbai", "Maharashtra", "27", "400072", "Saki Naka", 0, "Wholesale"],
  ["JK Paper Distributors – Western", "Creditor", "Ramesh Agarwal", "9823067788", "Pune", "Pune", "Maharashtra", "27", "411018", "Pimpri", -22000, "Wholesale"],
  ["Havells Authorised Dealer – Bhosari", "Creditor", "Sunil Jadhav", "9370012345", "Pune", "Pune", "Maharashtra", "27", "411026", "Bhosari MIDC", 0, "Wholesale"],
  ["Navneet Stationery Wholesale", "Creditor", "Hitesh Shah", "9821098765", "Mumbai", "Mumbai", "Maharashtra", "27", "400002", "Kalbadevi", 0, "Wholesale"],
  ["Globe Networking Supplies", "Creditor", "Farhan Qureshi", "9886012345", "Bengaluru", "Bengaluru Urban", "Karnataka", "29", "560002", "SP Road", 0, "Wholesale"],
  ["CleanCare Hygiene Products", "Creditor", "Pooja Nair", "9746012345", "Kochi", "Ernakulam", "Kerala", "32", "682016", "MG Road", 0, "Wholesale"],
  ["Shah Electricals", "Both", "Bhavesh Shah", "9879054321", "Surat", "Surat", "Gujarat", "24", "395003", "Ring Road", 0, "Wholesale"],
  ["Annapurna Caterers", "Debtor", "Sudha Kulkarni", "9011223344", "Pune", "Pune", "Maharashtra", "27", "411038", "Kothrud", 0, "Retail"],
  ["Lakshmi Agencies", "Debtor", "Venkatesh M.", "9945012345", "Mysuru", "Mysuru", "Karnataka", "29", "570001", "Devaraja Mohalla", 0, "Wholesale"],
];

function pan(i: number) {
  const L = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  return `${L[i % 24]}${L[(i * 3) % 24]}${L[(i * 5) % 24]}${"PCF"[i % 3]}${L[(i * 7) % 24]}${String(1234 + i * 311).slice(-4)}${L[(i * 11) % 24]}`;
}

export const MOCK_PARTIES: Party[] = PARTY_SEEDS.map(([name, type, contact, mobile, city, district, state, code, pin, area, opening, segment], i) => {
  const p = pan(i);
  const slug = name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12);
  return {
    id: `pty${String(i + 1).padStart(3, "0")}`,
    name, type, contactPerson: contact, mobile, altMobile: "",
    email: `accounts@${slug}.in`,
    gstin: `${code}${p}${(i % 9) + 1}Z${(i * 7) % 10}`,
    pan: p,
    address1: `${100 + i * 17}, ${["Shubham Complex", "Laxmi Plaza", "Trade Centre", "Business Bay", "Sai Arcade"][i % 5]}`,
    address2: `${["Ground Floor", "1st Floor", "2nd Floor", "Shop No. 4", "Office 12"][i % 5]}`,
    streetNo: `Lane ${(i % 9) + 1}`,
    area, city, district, state, country: "India", pin,
    openingBalance: opening,
    creditLimit: type === "Creditor" ? 0 : [100000, 250000, 500000, 50000][i % 4],
    creditDays: [15, 30, 30, 45, 60][i % 5],
    paymentTerms: ["Net 15", "Net 30", "Net 30", "Net 45", "Net 60"][i % 5],
    notes: "", remarks: "", segment,
    status: i === 20 ? "Inactive" : "Active",
    createdAt: `2026-0${(i % 9) + 1}-0${(i % 8) + 1}T10:00:00.000Z`,
  };
});
