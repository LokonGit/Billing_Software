import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BankAccount, LedgerAccount } from "@/types";
import { DEFAULT_USER_LEDGERS, SYS, SYSTEM_LEDGERS } from "@/constants/accounts";
import { uid } from "@/utils/id";
import { logActivity } from "./useActivityStore";

/**
 * Chart of accounts (general ledgers) and bank accounts. Balances are never stored here –
 * only opening balances; current balances are always derived from the journal.
 */
interface AccountState {
  ledgers: LedgerAccount[];
  banks: BankAccount[];
  upsertLedger: (ledger: Omit<LedgerAccount, "id" | "createdAt"> & { id?: string }) => LedgerAccount;
  deleteLedger: (id: string) => void;
  upsertBank: (bank: Omit<BankAccount, "id" | "createdAt"> & { id?: string }) => BankAccount;
  deleteBank: (id: string) => void;
  setDefaultBank: (id: string) => void;
  setCashOpening: (amount: number) => void;
  reset: () => void;
}

/** Bank details already captured in Bill Settings become the first bank account on upgrade. */
/**
 * Earlier builds created an empty "HDFC Bank – Current A/c" (id bnk-hdfc) automatically. It is
 * dropped when nothing was ever entered for it and no bill or voucher uses it.
 */
function withoutAutoBank(banks: BankAccount[]): BankAccount[] {
  const auto = banks.find((b) => b.id === "bnk-hdfc");
  if (!auto || auto.accountNumber || auto.openingBalance) return banks;
  try {
    const used = ["billbook-bills", "billbook-vouchers"].some((k) => (window.localStorage.getItem(k) ?? "").includes("bnk-hdfc"));
    if (used) return banks;
  } catch {
    return banks;
  }
  return banks.filter((b) => b.id !== "bnk-hdfc");
}

/** Standard chart of accounts; no bank accounts until the user adds one (Cash always exists). */
const initial = () => ({
  ledgers: [...SYSTEM_LEDGERS, ...DEFAULT_USER_LEDGERS],
  banks: [] as BankAccount[],
});

export const useAccountStore = create<AccountState>()(
  persist(
    (set, get) => ({
      ...initial(),
      upsertLedger: (data) => {
        const name = data.name.trim();
        if (!name) throw new Error("Ledger name is required");
        if (get().ledgers.some((l) => l.name.toLowerCase() === name.toLowerCase() && l.id !== data.id)) throw new Error(`A ledger named '${name}' already exists`);
        const existing = data.id ? get().ledgers.find((l) => l.id === data.id) : undefined;
        if (existing?.system && existing.group !== data.group) throw new Error("System ledgers cannot be moved to another group");
        const ledger: LedgerAccount = existing
          ? { ...existing, ...data, name, id: existing.id, system: existing.system }
          : { ...data, name, id: uid("led"), createdAt: new Date().toISOString() };
        if (ledger.id === SYS.capital) ledger.openingBalance = 0;
        set((s) => ({ ledgers: existing ? s.ledgers.map((l) => (l.id === ledger.id ? ledger : l)) : [...s.ledgers, ledger] }));
        logActivity("settings", `Ledger '${ledger.name}' ${existing ? "updated" : "created"}`);
        return ledger;
      },
      deleteLedger: (id) => {
        const l = get().ledgers.find((x) => x.id === id);
        if (!l) return;
        if (l.system) throw new Error("System ledgers cannot be deleted");
        set((s) => ({ ledgers: s.ledgers.filter((x) => x.id !== id) }));
        logActivity("settings", `Ledger '${l.name}' deleted`);
      },
      upsertBank: (data) => {
        const existing = data.id ? get().banks.find((b) => b.id === data.id) : undefined;
        const bank: BankAccount = existing ? { ...existing, ...data, id: existing.id } : { ...data, id: uid("bnk"), createdAt: new Date().toISOString() };
        if (!bank.name.trim()) bank.name = `${bank.bankName} – ${bank.type} A/c`;
        set((s) => {
          let banks = existing ? s.banks.map((b) => (b.id === bank.id ? bank : b)) : [...s.banks, bank];
          if (bank.isDefault || !banks.some((b) => b.isDefault)) banks = banks.map((b) => ({ ...b, isDefault: b.id === bank.id }));
          return { banks };
        });
        logActivity("settings", `Bank account '${bank.name}' ${existing ? "updated" : "added"}`);
        return bank;
      },
      deleteBank: (id) => {
        const b = get().banks.find((x) => x.id === id);
        set((s) => ({ banks: s.banks.filter((x) => x.id !== id) }));
        if (b) logActivity("settings", `Bank account '${b.name}' deleted`);
      },
      setDefaultBank: (id) => set((s) => ({ banks: s.banks.map((b) => ({ ...b, isDefault: b.id === id })) })),
      setCashOpening: (amount) => set((s) => ({ ledgers: s.ledgers.map((l) => (l.id === SYS.cash ? { ...l, openingBalance: amount } : l)) })),
      reset: () => set(initial()),
    }),
    {
      name: "billbook-accounts",
      version: 1,
      // Make sure system ledgers added in later versions exist without touching user ledgers.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AccountState>;
        const ledgers = p.ledgers ?? current.ledgers;
        const ids = new Set(ledgers.map((l) => l.id));
        return { ...current, ...p, ledgers: [...ledgers, ...SYSTEM_LEDGERS.filter((l) => !ids.has(l.id))], banks: withoutAutoBank(p.banks ?? current.banks) };
      },
    },
  ),
);
