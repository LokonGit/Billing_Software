import { buildBooks, type Books, type BooksInput } from "./ledger";
import { useAccountStore } from "./store/useAccountStore";
import { useBillStore } from "./store/useBillStore";
import { useMasterStore } from "./store/useMasterStore";
import { useSettingsStore } from "./store/useSettingsStore";
import { useVoucherStore } from "./store/useVoucherStore";

/**
 * Single entry point to the books. The journal is rebuilt only when one of its source
 * collections changes (reference equality), so every screen reads the same derived data.
 */
let lastInput: BooksInput | null = null;
let lastBooks: Books | null = null;

function sameInput(a: BooksInput, b: BooksInput) {
  return (
    a.bills === b.bills && a.vouchers === b.vouchers && a.items === b.items && a.parties === b.parties && a.ledgers === b.ledgers &&
    a.banks === b.banks && a.adjustments === b.adjustments && a.companyState === b.companyState &&
    a.accounting.booksBeginDate === b.accounting.booksBeginDate && a.accounting.inventoryMethod === b.accounting.inventoryMethod &&
    a.accounting.modeAccounts === b.accounting.modeAccounts
  );
}

export function getBooks(input: BooksInput): Books {
  if (lastInput && lastBooks && sameInput(lastInput, input)) return lastBooks;
  lastBooks = buildBooks(input);
  lastInput = input;
  return lastBooks;
}

/** Snapshot of all source documents from the stores (outside React). */
export function currentBooksInput(): BooksInput {
  const m = useMasterStore.getState();
  const a = useAccountStore.getState();
  const s = useSettingsStore.getState();
  return {
    bills: useBillStore.getState().bills,
    vouchers: useVoucherStore.getState().vouchers,
    items: m.items,
    parties: m.parties,
    adjustments: m.adjustments,
    ledgers: a.ledgers,
    banks: a.banks,
    companyState: s.general.state,
    accounting: s.accounting,
  };
}

export function currentBooks(): Books {
  return getBooks(currentBooksInput());
}
