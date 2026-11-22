import { PaymentModeKey } from "@/types/erp.types";

export interface CustomerLedgerEntry {
  id: string;
  customerId: string;
  dateIso: string;
  type: "debit" | "credit";
  amount: number;
  paymentMode?: PaymentModeKey;
  reference?: string;
  note?: string;
}

export interface CustomerLedgerAccount {
  id: string;
  name: string;
  urduName?: string;
  phone: string;
  city?: string;
  warehouseId: string;
  openingBalance: number;
  entries: CustomerLedgerEntry[];
}

export interface CustomerLedgerSummary {
  totalCustomers: number;
  totalReceivable: number;
  totalDebits: number;
  totalCredits: number;
}

const CUSTOMER_LEDGER_STORAGE_KEY = "sbt_erp_customer_ledger_v1";

export function loadPersistedCustomerLedger(): CustomerLedgerAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOMER_LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistCustomerLedger(
  accounts: CustomerLedgerAccount[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CUSTOMER_LEDGER_STORAGE_KEY,
      JSON.stringify(accounts)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function getCustomerBalance(account: CustomerLedgerAccount): number {
  const opening = Number(account.openingBalance || 0);
  const netEntries = (account.entries || []).reduce((sum, entry) => {
    const amt = Number(entry.amount || 0);
    return entry.type === "debit" ? sum + amt : sum - amt;
  }, 0);
  return Number((opening + netEntries).toFixed(2));
}

export function calculateCustomerLedgerSummary(
  accounts: CustomerLedgerAccount[],
  selectedWarehouseId = "ALL"
): CustomerLedgerSummary {
  const scoped =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? accounts.filter((a) => a.warehouseId === selectedWarehouseId)
      : accounts;

  let totalReceivable = 0;
  let totalDebits = 0;
  let totalCredits = 0;

  for (const acc of scoped) {
    const bal = getCustomerBalance(acc);
    if (bal > 0) {
      totalReceivable += bal;
    }
    for (const entry of acc.entries || []) {
      const amt = Number(entry.amount || 0);
      if (entry.type === "debit") totalDebits += amt;
      else totalCredits += amt;
    }
  }

  return {
    totalCustomers: scoped.length,
    totalReceivable: Number(totalReceivable.toFixed(2)),
    totalDebits: Number(totalDebits.toFixed(2)),
    totalCredits: Number(totalCredits.toFixed(2)),
  };
}

export function filterCustomerAccounts(
  accounts: CustomerLedgerAccount[],
  params: {
    search: string;
    selectedWarehouseId?: string;
    onlyPendingBalance?: boolean;
  }
): CustomerLedgerAccount[] {
  const q = params.search.trim().toLowerCase();

  return accounts.filter((acc) => {
    if (
      params.selectedWarehouseId &&
      params.selectedWarehouseId !== "ALL" &&
      acc.warehouseId !== params.selectedWarehouseId
    ) {
      return false;
    }

    if (params.onlyPendingBalance && getCustomerBalance(acc) <= 0) {
      return false;
    }

    if (!q) return true;

    return (
      (acc.name || "").toLowerCase().includes(q) ||
      (acc.urduName || "").toLowerCase().includes(q) ||
      (acc.phone || "").toLowerCase().includes(q) ||
      (acc.city || "").toLowerCase().includes(q)
    );
  });
}

export function createCustomerAccount(params: {
  name: string;
  urduName?: string;
  phone: string;
  city?: string;
  warehouseId: string;
  openingBalance: number;
}): { ok: boolean; error?: string; account?: CustomerLedgerAccount } {
  const cleanName = params.name.trim();
  if (!cleanName) {
    return { ok: false, error: "Customer name is required." };
  }

  const opening = Number(params.openingBalance || 0);
  if (Number.isNaN(opening)) {
    return { ok: false, error: "Opening balance must be a valid number." };
  }

  return {
    ok: true,
    account: {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      urduName: params.urduName?.trim() || "",
      phone: params.phone.trim(),
      city: params.city?.trim() || "",
      warehouseId: params.warehouseId || "wh-w01",
      openingBalance: opening,
      entries: [],
    },
  };
}

export function addLedgerEntryToCustomer(
  accounts: CustomerLedgerAccount[],
  params: {
    customerId: string;
    type: "debit" | "credit";
    amount: number;
    paymentMode?: PaymentModeKey;
    reference?: string;
    note?: string;
  }
): { ok: boolean; error?: string; nextAccounts?: CustomerLedgerAccount[] } {
  const amt = Number(params.amount);
  if (!params.customerId) {
    return { ok: false, error: "Select a customer account first." };
  }
  if (!amt || Number.isNaN(amt) || amt <= 0) {
    return { ok: false, error: "Amount must be greater than 0." };
  }

  const entry: CustomerLedgerEntry = {
    id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerId: params.customerId,
    dateIso: new Date().toISOString(),
    type: params.type,
    amount: Number(amt.toFixed(2)),
    paymentMode: params.paymentMode,
    reference: params.reference?.trim() || "",
    note: params.note?.trim() || "",
  };

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== params.customerId) return acc;
    return {
      ...acc,
      entries: [entry, ...(acc.entries || [])],
    };
  });

  return { ok: true, nextAccounts };
}

export function deleteCustomerAccountById(
  accounts: CustomerLedgerAccount[],
  customerId: string
): CustomerLedgerAccount[] {
  return accounts.filter((acc) => acc.id !== customerId);
}