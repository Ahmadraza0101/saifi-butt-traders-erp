import {
  getEffectiveDefaultWarehouseId,
  isDateLockedByFiscalCutoff,
} from "@/modules/settings/Settings.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";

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

export type StatementPageSize = 25 | 50 | 100 | "ALL";
export type StatementTypeFilter = "ALL" | "debit" | "credit";
export type StatementSortOrder = "DESC" | "ASC";

export interface CustomerLedgerStatementRow extends CustomerLedgerEntry {
  runningBalance: number;
}

export interface PaginatedResult<T> {
  rows: T[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  startIndex: number;
  endIndex: number;
}

export interface StatementFilterParams {
  typeFilter: StatementTypeFilter;
  search: string;
  fromDate: string;
  toDate: string;
  sortOrder: StatementSortOrder;
}

export interface PaymentModeOption {
  key: PaymentModeKey;
  label: string;
}

export const CUSTOMER_PAGE_SIZE = 50;
const CUSTOMER_LEDGER_STORAGE_KEY = "sbt_erp_customer_ledger_v1";

const ALL_PAYMENT_MODES: PaymentModeOption[] = [
  { key: "cash", label: "Cash" },
  { key: "bankTransfer", label: "Bank" },
  { key: "cheque", label: "Cheque" },
  { key: "mobileWallet", label: "Wallet" },
  { key: "creditAccount", label: "Khata" },
];

export function safeFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function roundLedgerAmount(value: unknown): number {
  return Math.round(safeFiniteNumber(value, 0) * 100) / 100;
}

export function formatLedgerMoney(
  amount: number,
  currencySymbol: string
): string {
  const safe = roundLedgerAmount(amount);
  const symbol = (currencySymbol || "Rs.").trim() || "Rs.";
  const formatted = Math.abs(safe).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${symbol} ${formatted}` : `${symbol} ${formatted}`;
}

export function formatLedgerShortDate(dateIso: string): string {
  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getTodayDateInputValue(): string {
  const now = new Date();
  const tzOffsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export function toDateInputValue(dateIso: string | undefined): string {
  if (!dateIso) return getTodayDateInputValue();
  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return getTodayDateInputValue();
  const tzOffsetMs = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - tzOffsetMs).toISOString().slice(0, 10);
}

export function toEntryIsoDate(dateInput: string): string {
  if (!dateInput) return new Date().toISOString();
  const parsed = new Date(`${dateInput}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export function resolveDefaultWarehouseId(
  warehouses: Array<{ id: string; isActive?: boolean }> | undefined,
  selectedWarehouseId = "ALL",
  settings?: ErpSettingsState
): string {
  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    return selectedWarehouseId;
  }
  if (settings) {
    const fromSettings = getEffectiveDefaultWarehouseId(settings);
    if (fromSettings) return fromSettings;
  }
  const active = (Array.isArray(warehouses) ? warehouses : []).filter(
    (w) => w && w.isActive !== false
  );
  return active[0]?.id || "wh-lhr-1";
}

export function getEnabledPaymentModes(
  settings?: ErpSettingsState
): PaymentModeOption[] {
  const modes = settings?.paymentMethods;
  if (!modes) return ALL_PAYMENT_MODES;
  const enabled = ALL_PAYMENT_MODES.filter((m) => Boolean(modes[m.key]));
  return enabled.length > 0 ? enabled : [ALL_PAYMENT_MODES[0]];
}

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
  const opening = safeFiniteNumber(account.openingBalance, 0);
  const netEntries = (account.entries || []).reduce((sum, entry) => {
    const amt = safeFiniteNumber(entry.amount, 0);
    return entry.type === "debit" ? sum + amt : sum - amt;
  }, 0);
  return roundLedgerAmount(opening + netEntries);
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
      const amt = safeFiniteNumber(entry.amount, 0);
      if (entry.type === "debit") totalDebits += amt;
      else totalCredits += amt;
    }
  }

  return {
    totalCustomers: scoped.length,
    totalReceivable: roundLedgerAmount(totalReceivable),
    totalDebits: roundLedgerAmount(totalDebits),
    totalCredits: roundLedgerAmount(totalCredits),
  };
}

export function calculateAccountEntryTotals(
  account: CustomerLedgerAccount | null
): { totalDebit: number; totalCredit: number } {
  if (!account) {
    return { totalDebit: 0, totalCredit: 0 };
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const entry of account.entries || []) {
    const amt = safeFiniteNumber(entry.amount, 0);
    if (entry.type === "debit") totalDebit += amt;
    else totalCredit += amt;
  }
  return {
    totalDebit: roundLedgerAmount(totalDebit),
    totalCredit: roundLedgerAmount(totalCredit),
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

export function paginateList<T>(
  items: T[],
  page: number,
  pageSize: number | "ALL"
): PaginatedResult<T> {
  const totalCount = items.length;
  if (totalCount === 0) {
    return {
      rows: [],
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      startIndex: 0,
      endIndex: 0,
    };
  }

  if (pageSize === "ALL") {
    return {
      rows: items,
      totalCount,
      totalPages: 1,
      currentPage: 1,
      startIndex: 1,
      endIndex: totalCount,
    };
  }

  const size = Math.max(1, Number(pageSize));
  const totalPages = Math.max(1, Math.ceil(totalCount / size));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startOffset = (currentPage - 1) * size;
  const rows = items.slice(startOffset, startOffset + size);

  return {
    rows,
    totalCount,
    totalPages,
    currentPage,
    startIndex: startOffset + 1,
    endIndex: startOffset + rows.length,
  };
}

export function buildCustomerStatementRows(
  account: CustomerLedgerAccount | null,
  filters: StatementFilterParams
): CustomerLedgerStatementRow[] {
  if (!account) return [];

  const opening = safeFiniteNumber(account.openingBalance, 0);
  const chronological = [...(account.entries || [])].sort((a, b) => {
    const ta = new Date(a.dateIso || 0).getTime();
    const tb = new Date(b.dateIso || 0).getTime();
    return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
  });

  let running = opening;
  const withBalance: CustomerLedgerStatementRow[] = chronological.map(
    (entry) => {
      const safeAmt = safeFiniteNumber(entry.amount, 0);
      running = entry.type === "debit" ? running + safeAmt : running - safeAmt;
      return {
        ...entry,
        runningBalance: roundLedgerAmount(running),
      };
    }
  );

  const q = filters.search.trim().toLowerCase();
  const filtered = withBalance.filter((entry) => {
    if (filters.typeFilter !== "ALL" && entry.type !== filters.typeFilter) {
      return false;
    }
    const entryDay = toDateInputValue(entry.dateIso);
    if (filters.fromDate && entryDay < filters.fromDate) {
      return false;
    }
    if (filters.toDate && entryDay > filters.toDate) {
      return false;
    }
    if (!q) return true;
    const noteMatch = String(entry.note || "").toLowerCase().includes(q);
    const refMatch = String(entry.reference || "")
      .toLowerCase()
      .includes(q);
    const modeMatch = String(entry.paymentMode || "")
      .toLowerCase()
      .includes(q);
    return noteMatch || refMatch || modeMatch;
  });

  return filters.sortOrder === "DESC" ? [...filtered].reverse() : filtered;
}

export function sumStatementRows(
  rows: CustomerLedgerStatementRow[]
): { debit: number; credit: number } {
  let debit = 0;
  let credit = 0;
  for (const row of rows) {
    const amt = safeFiniteNumber(row.amount, 0);
    if (row.type === "debit") debit += amt;
    else credit += amt;
  }
  return {
    debit: roundLedgerAmount(debit),
    credit: roundLedgerAmount(credit),
  };
}

export function previewVoucherOutcome(params: {
  currentBalance: number;
  entryType: "debit" | "credit";
  amountInput: string;
}): {
  parsedAmount: number;
  hasValidAmount: boolean;
  projectedBalance: number;
  isOverCredit: boolean;
} {
  const currentBalance = roundLedgerAmount(params.currentBalance);
  const parsedAmount = Number(params.amountInput);
  const hasValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const projectedBalance = hasValidAmount
    ? roundLedgerAmount(
        currentBalance +
          (params.entryType === "debit" ? parsedAmount : -parsedAmount)
      )
    : currentBalance;
  const isOverCredit =
    params.entryType === "credit" &&
    hasValidAmount &&
    parsedAmount > currentBalance;

  return {
    parsedAmount,
    hasValidAmount,
    projectedBalance,
    isOverCredit,
  };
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
  if (!Number.isFinite(opening)) {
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
      warehouseId: params.warehouseId || "wh-lhr-1",
      openingBalance: roundLedgerAmount(opening),
      entries: [],
    },
  };
}

export function updateCustomerAccountById(
  accounts: CustomerLedgerAccount[],
  params: {
    customerId: string;
    name: string;
    urduName?: string;
    phone: string;
    city?: string;
    warehouseId: string;
    openingBalance: number;
  }
): { ok: boolean; error?: string; nextAccounts?: CustomerLedgerAccount[] } {
  const cleanName = params.name.trim();
  if (!cleanName) {
    return { ok: false, error: "Customer name is required." };
  }

  const opening = Number(params.openingBalance || 0);
  if (!Number.isFinite(opening)) {
    return { ok: false, error: "Opening balance must be a valid number." };
  }

  const exists = accounts.some((a) => a.id === params.customerId);
  if (!exists) {
    return { ok: false, error: "Customer account not found." };
  }

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== params.customerId) return acc;
    return {
      ...acc,
      name: cleanName,
      urduName: params.urduName?.trim() || "",
      phone: params.phone.trim(),
      city: params.city?.trim() || "",
      warehouseId: params.warehouseId || acc.warehouseId || "wh-lhr-1",
      openingBalance: roundLedgerAmount(opening),
    };
  });

  return { ok: true, nextAccounts };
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
    dateIso?: string;
    settings?: ErpSettingsState;
  }
): { ok: boolean; error?: string; nextAccounts?: CustomerLedgerAccount[] } {
  const amt = Number(params.amount);
  if (!params.customerId) {
    return { ok: false, error: "Select a customer account first." };
  }
  if (!amt || !Number.isFinite(amt) || amt <= 0) {
    return { ok: false, error: "Amount must be greater than 0." };
  }

  const targetAccount = accounts.find((a) => a.id === params.customerId);
  if (!targetAccount) {
    return { ok: false, error: "Selected customer account was not found." };
  }

  const entryIso = params.dateIso || new Date().toISOString();
  if (
    params.settings &&
    isDateLockedByFiscalCutoff(params.settings, entryIso)
  ) {
    return {
      ok: false,
      error: `Entries before ${
        (params.settings as { lockEntriesBeforeDate?: string })
          .lockEntriesBeforeDate
      } are locked by fiscal cutoff.`,
    };
  }

  const entry: CustomerLedgerEntry = {
    id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    customerId: params.customerId,
    dateIso: entryIso,
    type: params.type,
    amount: roundLedgerAmount(amt),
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

export function deleteLedgerEntryFromCustomer(
  accounts: CustomerLedgerAccount[],
  customerId: string,
  entryId: string
): CustomerLedgerAccount[] {
  return accounts.map((acc) => {
    if (acc.id !== customerId) return acc;
    return {
      ...acc,
      entries: (acc.entries || []).filter((entry) => entry.id !== entryId),
    };
  });
}

export function deleteCustomerAccountById(
  accounts: CustomerLedgerAccount[],
  customerId: string
): CustomerLedgerAccount[] {
  return accounts.filter((acc) => acc.id !== customerId);
}