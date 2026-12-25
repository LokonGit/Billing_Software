import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Client } from "@/types";
import { generateMockClients } from "../mock/clients";
import { uid } from "@/utils/id";
import { logActivity } from "./useActivityStore";

/** Tenants managed by the BillBook administrator. */
interface ClientState {
  clients: Client[];
  addClient: (client: Omit<Client, "id" | "usage" | "lastActive">) => Client;
  updateClient: (id: string, patch: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  toggleStatus: (id: string) => void;
  reset: () => void;
}

const STORAGE: Record<Client["plan"], number> = { Starter: 1024, Growth: 5120, Professional: 20480, Enterprise: 102400 };

export const useClientStore = create<ClientState>()(
  persist(
    (set, get) => ({
      clients: generateMockClients(),
      addClient: (data) => {
        const client: Client = {
          ...data,
          id: uid("cli"),
          lastActive: new Date().toISOString(),
          usage: { bills: 0, items: 0, parties: 0, users: 1, storageMb: 2, storageLimitMb: STORAGE[data.plan], monthlyInvoices: [0, 0, 0, 0, 0, 0] },
        };
        set((s) => ({ clients: [client, ...s.clients] }));
        logActivity("client", `New client registered: ${client.company} (${client.plan})`);
        return client;
      },
      updateClient: (id, patch) =>
        set((s) => ({
          clients: s.clients.map((c) =>
            c.id === id ? { ...c, ...patch, usage: patch.plan ? { ...c.usage, storageLimitMb: STORAGE[patch.plan] } : c.usage } : c,
          ),
        })),
      deleteClient: (id) => {
        const c = get().clients.find((x) => x.id === id);
        set((s) => ({ clients: s.clients.filter((x) => x.id !== id) }));
        if (c) logActivity("client", `Client '${c.company}' removed`);
      },
      toggleStatus: (id) => {
        const c = get().clients.find((x) => x.id === id);
        if (!c) return;
        const status = c.status === "Active" ? "Inactive" : "Active";
        set((s) => ({ clients: s.clients.map((x) => (x.id === id ? { ...x, status } : x)) }));
        logActivity("client", `Client '${c.company}' marked ${status.toLowerCase()}`);
      },
      reset: () => set({ clients: generateMockClients() }),
    }),
    { name: "billbook-clients", version: 1 },
  ),
);
