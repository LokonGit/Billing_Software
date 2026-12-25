import type { Activity, AppUser, Client, PermissionMatrix } from "@/types";
import { addDays, todayISO } from "@/utils/date";
import { seeded } from "./random";

type ClientSeed = [name: string, company: string, city: string, state: string, plan: Client["plan"]];

const SEEDS: ClientSeed[] = [
  ["Rajesh Agarwal", "Agarwal Hardware Mart", "Jaipur", "Rajasthan", "Growth"],
  ["Priya Menon", "Menon Pharma Distributors", "Kochi", "Kerala", "Professional"],
  ["Suresh Patil", "Patil Agro Inputs", "Kolhapur", "Maharashtra", "Starter"],
  ["Anjali Deshmukh", "Deshmukh Textiles", "Solapur", "Maharashtra", "Growth"],
  ["Mohammed Irfan", "Irfan Auto Spares", "Hyderabad", "Telangana", "Professional"],
  ["Karan Malhotra", "Malhotra Electronics", "Ludhiana", "Punjab", "Enterprise"],
  ["Deepa Krishnan", "Krishna Sweets & Bakers", "Chennai", "Tamil Nadu", "Starter"],
  ["Vikas Gupta", "Gupta Steel Traders", "Kanpur", "Uttar Pradesh", "Professional"],
  ["Neha Bansal", "Bansal Fashion House", "New Delhi", "Delhi", "Growth"],
  ["Arjun Reddy", "Reddy Constructions Supply", "Vijayawada", "Andhra Pradesh", "Enterprise"],
  ["Sunita Joshi", "Joshi Medical Stores", "Nagpur", "Maharashtra", "Starter"],
  ["Amit Shah", "Shah Plastics Pvt. Ltd.", "Ahmedabad", "Gujarat", "Enterprise"],
  ["Ritu Sharma", "Sharma Book Depot", "Dehradun", "Uttarakhand", "Starter"],
  ["Gaurav Jain", "Jain Jewellers", "Indore", "Madhya Pradesh", "Professional"],
  ["Lakshmi Narayan", "LN Rice Mills", "Raipur", "Chhattisgarh", "Growth"],
  ["Farah Khan", "Khan Leather Exports", "Kolkata", "West Bengal", "Professional"],
  ["Rohan Kapoor", "Kapoor Furniture Studio", "Chandigarh", "Punjab", "Growth"],
  ["Meenakshi Iyer", "Iyer Ayurveda Products", "Mysuru", "Karnataka", "Starter"],
  ["Harpreet Singh", "Singh Transport Co.", "Amritsar", "Punjab", "Growth"],
  ["Pooja Verma", "Verma Cosmetics", "Lucknow", "Uttar Pradesh", "Starter"],
  ["Nitin Kulkarni", "Kulkarni Engineering Works", "Pune", "Maharashtra", "Enterprise"],
  ["Sneha Rao", "Rao Organic Foods", "Bengaluru", "Karnataka", "Professional"],
  ["Ashok Yadav", "Yadav Dairy Farm", "Patna", "Bihar", "Starter"],
  ["Kavya Nair", "Nair Spices Trading", "Thrissur", "Kerala", "Growth"],
  ["Manish Tiwari", "Tiwari Paints & Hardware", "Bhopal", "Madhya Pradesh", "Growth"],
  ["Shweta Pillai", "Pillai Coir Industries", "Alappuzha", "Kerala", "Starter"],
  ["Sanjay Mishra", "Mishra Cement Agency", "Varanasi", "Uttar Pradesh", "Professional"],
  ["Divya Choudhary", "Choudhary Marble House", "Udaipur", "Rajasthan", "Enterprise"],
  ["Abhishek Das", "Das Tea Traders", "Guwahati", "Assam", "Growth"],
  ["Ishita Sen", "Sen Handloom Emporium", "Kolkata", "West Bengal", "Starter"],
];

const STORAGE: Record<Client["plan"], number> = { Starter: 1024, Growth: 5120, Professional: 20480, Enterprise: 102400 };

export function generateMockClients(anchor = todayISO()): Client[] {
  const rng = seeded(4242);
  return SEEDS.map(([name, company, city, state, plan], i) => {
    const inactive = [2, 12, 19, 22, 25].includes(i);
    const regOffset = 360 - i * 11 - rng.int(0, 8);
    const scale = { Starter: 1, Growth: 2.4, Professional: 4.5, Enterprise: 9 }[plan];
    const monthly = Array.from({ length: 6 }, (_, k) => Math.round((20 + rng.int(0, 30) + k * 4) * scale * (inactive && k > 3 ? 0.1 : 1)));
    const slug = company.toLowerCase().replace(/[^a-z]/g, "").slice(0, 14);
    return {
      id: `cli${String(i + 1).padStart(3, "0")}`,
      name, company, city, state, plan,
      email: `${name.split(" ")[0].toLowerCase()}@${slug}.com`,
      phone: `9${String(800000000 + i * 7654321).slice(0, 9)}`,
      gstin: `${String(10 + (i % 26)).padStart(2, "0")}AAB${"CFHPT"[i % 5]}${String(1000 + i * 37).slice(-4)}${"ABCDEFGH"[i % 8]}${String(4000 + i).slice(-1)}Z${i % 10}`.slice(0, 15),
      status: inactive ? "Inactive" : "Active",
      registeredAt: addDays(anchor, -Math.max(regOffset, 3)),
      lastActive: `${addDays(anchor, inactive ? -rng.int(35, 120) : -rng.int(0, 6))}T${String(rng.int(8, 21)).padStart(2, "0")}:${String(rng.int(0, 59)).padStart(2, "0")}:00.000Z`,
      usage: {
        bills: monthly.reduce((a, b) => a + b, 0) + rng.int(100, 900),
        items: Math.round(rng.int(40, 220) * scale),
        parties: Math.round(rng.int(20, 120) * scale),
        users: Math.min(Math.round(scale * rng.int(1, 3)), 40),
        storageMb: Math.round(STORAGE[plan] * (0.1 + rng.next() * 0.6)),
        storageLimitMb: STORAGE[plan],
        monthlyInvoices: monthly,
      },
    };
  });
}

export const MOCK_USERS: AppUser[] = [
  { id: "usr1", name: "Aditya Sharma", email: "aditya@apexdistribution.in", role: "Admin", status: "Active", lastLogin: new Date().toISOString() },
  { id: "usr2", name: "Sneha Patil", email: "sneha@apexdistribution.in", role: "Manager", status: "Active", lastLogin: new Date(Date.now() - 3 * 3600_000).toISOString() },
  { id: "usr3", name: "Rahul Bhosale", email: "rahul.b@apexdistribution.in", role: "Accountant", status: "Active", lastLogin: new Date(Date.now() - 26 * 3600_000).toISOString() },
  { id: "usr4", name: "Priyanka Joshi", email: "priyanka@apexdistribution.in", role: "Accountant", status: "Active", lastLogin: new Date(Date.now() - 50 * 3600_000).toISOString() },
  { id: "usr5", name: "Aman Verma", email: "aman@apexdistribution.in", role: "Staff", status: "Active", lastLogin: new Date(Date.now() - 5 * 3600_000).toISOString() },
  { id: "usr6", name: "Kiran More", email: "kiran@apexdistribution.in", role: "Staff", status: "Invited", lastLogin: "" },
];

export const PERMISSION_MODULES = ["Dashboard", "Sales Bills", "Purchase Bills", "Receipts & Payments", "Banking", "Item Master", "Party Master", "Chart of Accounts", "Financial Reports", "Reports", "Settings"];

const ALL = ["view", "create", "edit", "delete", "export"] as const;

export const DEFAULT_PERMISSIONS: PermissionMatrix = {
  Admin: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, [...ALL]])),
  Manager: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, m === "Settings" ? ["view"] : ["view", "create", "edit", "export"]])),
  Accountant: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, ["Sales Bills", "Purchase Bills", "Receipts & Payments", "Banking", "Chart of Accounts", "Financial Reports", "Reports"].includes(m) ? ["view", "create", "edit", "export"] : m === "Settings" ? [] : ["view"]])),
  Staff: Object.fromEntries(PERMISSION_MODULES.map((m) => [m, m === "Sales Bills" ? ["view", "create"] : ["Item Master", "Party Master", "Dashboard"].includes(m) ? ["view"] : []])),
};

export function generateMockActivities(): Activity[] {
  const now = Date.now();
  const at = (mins: number) => new Date(now - mins * 60_000).toISOString();
  return [
    { id: "act1", kind: "bill", message: "Sales bill INV-0098 created for Kulkarni Office Solutions", user: "Sneha Patil", at: at(18) },
    { id: "act2", kind: "payment", message: "Payment of ₹42,500 received from Infosys BPM Ltd. – Hinjewadi", user: "Rahul Bhosale", at: at(64) },
    { id: "act3", kind: "payment", message: "Payment voucher posted to Redington India Ltd. against 2 purchase bills", user: "Rahul Bhosale", at: at(150) },
    { id: "act4", kind: "item", message: "Item 'Epson L3250 Ink Tank Printer' stock dropped below minimum", user: "System", at: at(240) },
    { id: "act5", kind: "settings", message: "Field 'Batch No.' added to Sales Bill Item Table", user: "Aditya Sharma", at: at(420) },
    { id: "act6", kind: "party", message: "Party 'Lakshmi Agencies' updated – credit limit ₹1,00,000", user: "Sneha Patil", at: at(720) },
    { id: "act7", kind: "system", message: "Nightly backup completed successfully (2.4 GB)", user: "System", at: at(900) },
    { id: "act8", kind: "system", message: "Books verified: Trial Balance tallied, Balance Sheet balanced", user: "System", at: at(1500) },
  ];
}
