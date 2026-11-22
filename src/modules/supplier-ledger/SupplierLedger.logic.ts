import { PaymentModeKey } from "@/types/erp.types";

export interface SupplierLedgerEntry {
  id: string;
  supplierId: string;
  dateIso: string;
  type: "debit" | "credit";
  amount: number;
  paymentMode?: PaymentModeKey;
  reference?: string;
  note?: string;
}

export interface SupplierLedgerAccount {
  id: string;
  name: string;
  urduName?: string;
  phone: string;
  city?: string;
  warehouseId: string;
  openingBalance: number;
  entries: SupplierLedgerEntry[];
}

export interface SupplierLedgerSummary {
  totalSuppliers: number;
  totalPayable: number;
  totalDebits: number;
  totalCredits: number;
}

const SUPPLIER_LEDGER_STORAGE_KEY = "sbt_erp_supplier_ledger_v1";

export function loadPersistedSupplierLedger(): SupplierLedgerAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUPPLIER_LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSupplierLedger(
  accounts: SupplierLedgerAccount[]
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SUPPLIER_LEDGER_STORAGE_KEY,
      JSON.stringify(accounts)
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Supplier payable balance:
 * Opening balance + credit (bill/payable added) - debit (payment made / return)
 */
export function getSupplierBalance(account: SupplierLedgerAccount): number {
  const opening = Number(account.openingBalance || 0);
  const netEntries = (account.entries || []).reduce((sum, entry) => {
    const amt = Number(entry.amount || 0);
    return entry.type === "credit" ? sum + amt : sum - amt;
  }, 0);
  return Number((opening + netEntries).toFixed(2));
}

export function calculateSupplierLedgerSummary(
  accounts: SupplierLedgerAccount[],
  selectedWarehouseId = "ALL"
): SupplierLedgerSummary {
  const scoped =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? accounts.filter((a) => a.warehouseId === selectedWarehouseId)
      : accounts;

  let totalPayable = 0;
  let totalDebits = 0;
  let totalCredits = 0;

  for (const acc of scoped) {
    const bal = getSupplierBalance(acc);
    if (bal > 0) {
      totalPayable += bal;
    }
    for (const entry of acc.entries || []) {
      const amt = Number(entry.amount || 0);
      if (entry.type === "debit") totalDebits += amt;
      else totalCredits += amt;
    }
  }

  return {
    totalSuppliers: scoped.length,
    totalPayable: Number(totalPayable.toFixed(2)),
    totalDebits: Number(totalDebits.toFixed(2)),
    totalCredits: Number(totalCredits.toFixed(2)),
  };
}

export function filterSupplierAccounts(
  accounts: SupplierLedgerAccount[],
  params: {
    search: string;
    selectedWarehouseId?: string;
    onlyPendingBalance?: boolean;
  }
): SupplierLedgerAccount[] {
  const q = params.search.trim().toLowerCase();

  return accounts.filter((acc) => {
    if (
      params.selectedWarehouseId &&
      params.selectedWarehouseId !== "ALL" &&
      acc.warehouseId !== params.selectedWarehouseId
    ) {
      return false;
    }

    if (params.onlyPendingBalance && getSupplierBalance(acc) <= 0) {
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

export function createSupplierAccount(params: {
  name: string;
  urduName?: string;
  phone: string;
  city?: string;
  warehouseId: string;
  openingBalance: number;
}): { ok: boolean; error?: string; account?: SupplierLedgerAccount } {
  const cleanName = params.name.trim();
  if (!cleanName) {
    return { ok: false, error: "Supplier name is required." };
  }

  const opening = Number(params.openingBalance || 0);
  if (Number.isNaN(opening)) {
    return { ok: false, error: "Opening balance must be a valid number." };
  }

  return {
    ok: true,
    account: {
      id: `supp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

export function addLedgerEntryToSupplier(
  accounts: SupplierLedgerAccount[],
  params: {
    supplierId: string;
    type: "debit" | "credit";
    amount: number;
    paymentMode?: PaymentModeKey;
    reference?: string;
    note?: string;
  }
): { ok: boolean; error?: string; nextAccounts?: SupplierLedgerAccount[] } {
  const amt = Number(params.amount);
  if (!params.supplierId) {
    return { ok: false, error: "Select a supplier account first." };
  }
  if (!amt || Number.isNaN(amt) || amt <= 0) {
    return { ok: false, error: "Amount must be greater than 0." };
  }

  const entry: SupplierLedgerEntry = {
    id: `sled-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    supplierId: params.supplierId,
    dateIso: new Date().toISOString(),
    type: params.type,
    amount: Number(amt.toFixed(2)),
    paymentMode: params.paymentMode,
    reference: params.reference?.trim() || "",
    note: params.note?.trim() || "",
  };

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== params.supplierId) return acc;
    return {
      ...acc,
      entries: [entry, ...(acc.entries || [])],
    };
  });

  return { ok: true, nextAccounts };
}

export function deleteSupplierAccountById(
  accounts: SupplierLedgerAccount[],
  supplierId: string
): SupplierLedgerAccount[] {
  return accounts.filter((acc) => acc.id !== supplierId);
}