import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";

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

export type SupplierBalanceFilterMode = "ALL" | "PAYABLE" | "ADVANCE";
export type SupplierStatementPageSize = 25 | 50 | 100 | "ALL";
export type SupplierStatementTypeFilter = "ALL" | "debit" | "credit";
export type SupplierStatementSortOrder = "DESC" | "ASC";

export interface SupplierLedgerStatementRow extends SupplierLedgerEntry {
  runningBalance: number;
}

export interface SupplierPaginatedResult<T> {
  rows: T[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  startIndex: number;
  endIndex: number;
}

export interface SupplierStatementFilterParams {
  typeFilter: SupplierStatementTypeFilter;
  search: string;
  fromDate: string;
  toDate: string;
  sortOrder: SupplierStatementSortOrder;
}

export interface SupplierFormInput {
  name: string;
  urduName?: string;
  phone: string;
  city?: string;
  warehouseId: string;
  openingBalance: number | string;
}

export interface SupplierEntryInput {
  supplierId: string;
  type: "debit" | "credit";
  amount: number | string;
  paymentMode?: PaymentModeKey;
  reference?: string;
  note?: string;
  dateIso?: string;
}

export interface SupplierEntryUpdateInput {
  entryId: string;
  type: "debit" | "credit";
  amount: number | string;
  paymentMode?: PaymentModeKey;
  reference?: string;
  note?: string;
  dateIso: string;
}

export interface SupplierPaymentModeOption {
  key: PaymentModeKey;
  label: string;
}

export const SUPPLIER_PAGE_SIZE = 50;
const SUPPLIER_LEDGER_STORAGE_KEY = "sbt_erp_supplier_ledger_v1";

const DEFAULT_PAYMENT_MODES: SupplierPaymentModeOption[] = [
  { key: "cash", label: "Cash" },
  { key: "bankTransfer", label: "Bank" },
  { key: "cheque", label: "Cheque" },
  { key: "mobileWallet", label: "Wallet" },
  { key: "creditAccount", label: "Khata" },
];

const VALID_PAYMENT_MODES: PaymentModeKey[] = DEFAULT_PAYMENT_MODES.map(
  (m) => m.key
);

function createUniqueId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function safeFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
  }
  return fallback;
}

export function roundLedgerAmount(value: unknown): number {
  const num = safeFiniteNumber(value, 0);
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function formatLedgerMoney(
  amount: number,
  currencySymbol: string
): string {
  const safe = roundLedgerAmount(amount);
  const symbol = currencySymbol?.trim() || "Rs.";
  const formatted = Math.abs(safe).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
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
  const trimmed = String(dateInput || "").trim();
  if (!trimmed) return new Date().toISOString();
  const parsed = new Date(`${trimmed}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export function resolveDefaultWarehouseId(
  warehouses: Array<{ id: string; isActive?: boolean }> | undefined,
  selectedWarehouseId = "ALL"
): string {
  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    return selectedWarehouseId;
  }
  const active = (Array.isArray(warehouses) ? warehouses : []).filter(
    (w) => w && w.isActive !== false
  );
  return active[0]?.id || "wh-w01";
}

export function resolveSupplierPaymentModes(
  settings?: ErpSettingsState
): SupplierPaymentModeOption[] {
  const configured = settings?.paymentMethods;
  if (!Array.isArray(configured) || configured.length === 0) {
    return DEFAULT_PAYMENT_MODES;
  }

  const enabledModes = configured
    .filter(
      (m) =>
        m &&
        m.enabled !== false &&
        VALID_PAYMENT_MODES.includes(m.key as PaymentModeKey)
    )
    .map((m) => {
      const key = m.key as PaymentModeKey;
      const fallbackLabel =
        DEFAULT_PAYMENT_MODES.find((d) => d.key === key)?.label || key;
      return {
        key,
        label: String(m.label || "").trim() || fallbackLabel,
      };
    });

  return enabledModes.length > 0 ? enabledModes : DEFAULT_PAYMENT_MODES;
}

export function resolveDefaultPaymentMode(
  settings?: ErpSettingsState
): PaymentModeKey {
  const options = resolveSupplierPaymentModes(settings);
  return options[0]?.key || "cash";
}

function normalizePaymentMode(
  mode: unknown,
  settings?: ErpSettingsState
): PaymentModeKey {
  const fallback = resolveDefaultPaymentMode(settings);
  if (
    typeof mode === "string" &&
    VALID_PAYMENT_MODES.includes(mode as PaymentModeKey)
  ) {
    return mode as PaymentModeKey;
  }
  return fallback;
}

function sortEntriesLatestFirst(
  entries: SupplierLedgerEntry[]
): SupplierLedgerEntry[] {
  return [...entries].sort((a, b) => {
    const ta = new Date(a.dateIso || 0).getTime();
    const tb = new Date(b.dateIso || 0).getTime();
    const diff =
      (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    if (diff !== 0) return diff;
    return String(b.id).localeCompare(String(a.id));
  });
}

export function normalizeSupplierEntry(
  raw: Partial<SupplierLedgerEntry>,
  fallbackSupplierId: string,
  settings?: ErpSettingsState
): SupplierLedgerEntry {
  const type: "debit" | "credit" = raw.type === "credit" ? "credit" : "debit";
  const amount = Math.abs(roundLedgerAmount(raw.amount));
  const parsedDate = raw.dateIso ? new Date(raw.dateIso) : new Date();
  const dateIso = Number.isNaN(parsedDate.getTime())
    ? new Date().toISOString()
    : parsedDate.toISOString();

  return {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : createUniqueId("sled"),
    supplierId:
      typeof raw.supplierId === "string" && raw.supplierId.trim()
        ? raw.supplierId.trim()
        : fallbackSupplierId,
    dateIso,
    type,
    amount,
    paymentMode: normalizePaymentMode(raw.paymentMode, settings),
    reference: typeof raw.reference === "string" ? raw.reference.trim() : "",
    note: typeof raw.note === "string" ? raw.note.trim() : "",
  };
}

export function normalizeSupplierAccount(
  raw: Partial<SupplierLedgerAccount>,
  fallbackWarehouseId = "wh-w01",
  settings?: ErpSettingsState
): SupplierLedgerAccount {
  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : createUniqueId("supp");
  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];

  return {
    id,
    name: typeof raw.name === "string" ? raw.name.trim() : "Unnamed Supplier",
    urduName: typeof raw.urduName === "string" ? raw.urduName.trim() : "",
    phone: typeof raw.phone === "string" ? raw.phone.trim() : "",
    city: typeof raw.city === "string" ? raw.city.trim() : "",
    warehouseId:
      typeof raw.warehouseId === "string" && raw.warehouseId.trim()
        ? raw.warehouseId.trim()
        : fallbackWarehouseId,
    openingBalance: roundLedgerAmount(raw.openingBalance),
    entries: sortEntriesLatestFirst(
      rawEntries.map((item) =>
        normalizeSupplierEntry(item || {}, id, settings)
      )
    ),
  };
}

export function normalizeSupplierAccounts(
  list: unknown,
  fallbackWarehouseId = "wh-w01",
  settings?: ErpSettingsState
): SupplierLedgerAccount[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === "object")
    .map((item) =>
      normalizeSupplierAccount(
        item as Partial<SupplierLedgerAccount>,
        fallbackWarehouseId,
        settings
      )
    );
}

export function loadPersistedSupplierLedger(
  settings?: ErpSettingsState
): SupplierLedgerAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SUPPLIER_LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizeSupplierAccounts(parsed, "wh-w01", settings);
  } catch {
    return [];
  }
}

export function persistSupplierLedger(
  accounts: SupplierLedgerAccount[],
  settings?: ErpSettingsState
): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = normalizeSupplierAccounts(accounts, "wh-w01", settings);
    window.localStorage.setItem(
      SUPPLIER_LEDGER_STORAGE_KEY,
      JSON.stringify(normalized)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function getSupplierBalance(account: SupplierLedgerAccount): number {
  const opening = roundLedgerAmount(account.openingBalance);
  const netEntries = (account.entries || []).reduce((sum, entry) => {
    const amt = roundLedgerAmount(entry.amount);
    return entry.type === "credit" ? sum + amt : sum - amt;
  }, 0);
  return roundLedgerAmount(opening + netEntries);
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
      const amt = roundLedgerAmount(entry.amount);
      if (entry.type === "debit") totalDebits += amt;
      else totalCredits += amt;
    }
  }

  return {
    totalSuppliers: scoped.length,
    totalPayable: roundLedgerAmount(totalPayable),
    totalDebits: roundLedgerAmount(totalDebits),
    totalCredits: roundLedgerAmount(totalCredits),
  };
}

export function calculateSupplierAccountTotals(
  account: SupplierLedgerAccount | null
): { totalDebit: number; totalCredit: number } {
  if (!account) {
    return { totalDebit: 0, totalCredit: 0 };
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const entry of account.entries || []) {
    const amt = roundLedgerAmount(entry.amount);
    if (entry.type === "debit") totalDebit += amt;
    else totalCredit += amt;
  }
  return {
    totalDebit: roundLedgerAmount(totalDebit),
    totalCredit: roundLedgerAmount(totalCredit),
  };
}

export function filterSupplierAccounts(
  accounts: SupplierLedgerAccount[],
  params: {
    search: string;
    selectedWarehouseId?: string;
    balanceFilter?: SupplierBalanceFilterMode;
  }
): SupplierLedgerAccount[] {
  const q = params.search.trim().toLowerCase();
  const mode = params.balanceFilter || "ALL";

  return accounts.filter((acc) => {
    if (
      params.selectedWarehouseId &&
      params.selectedWarehouseId !== "ALL" &&
      acc.warehouseId !== params.selectedWarehouseId
    ) {
      return false;
    }

    const bal = getSupplierBalance(acc);
    if (mode === "PAYABLE" && bal <= 0) return false;
    if (mode === "ADVANCE" && bal >= 0) return false;

    if (!q) return true;

    return (
      (acc.name || "").toLowerCase().includes(q) ||
      (acc.urduName || "").toLowerCase().includes(q) ||
      (acc.phone || "").toLowerCase().includes(q) ||
      (acc.city || "").toLowerCase().includes(q)
    );
  });
}

export function paginateSupplierList<T>(
  items: T[],
  page: number,
  pageSize: number | "ALL"
): SupplierPaginatedResult<T> {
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

export function buildSupplierStatementRows(
  account: SupplierLedgerAccount | null,
  filters: SupplierStatementFilterParams
): SupplierLedgerStatementRow[] {
  if (!account) return [];

  const opening = roundLedgerAmount(account.openingBalance);
  const chronological = [...(account.entries || [])].sort((a, b) => {
    const ta = new Date(a.dateIso || 0).getTime();
    const tb = new Date(b.dateIso || 0).getTime();
    const diff =
      (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
    if (diff !== 0) return diff;
    return String(a.id).localeCompare(String(b.id));
  });

  let running = opening;
  const withBalance: SupplierLedgerStatementRow[] = chronological.map(
    (entry) => {
      const safeAmt = roundLedgerAmount(entry.amount);
      running =
        entry.type === "credit"
          ? roundLedgerAmount(running + safeAmt)
          : roundLedgerAmount(running - safeAmt);
      return {
        ...entry,
        amount: safeAmt,
        runningBalance: running,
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

export function sumSupplierStatementRows(
  rows: SupplierLedgerStatementRow[]
): { debit: number; credit: number } {
  let debit = 0;
  let credit = 0;
  for (const row of rows) {
    const amt = roundLedgerAmount(row.amount);
    if (row.type === "debit") debit += amt;
    else credit += amt;
  }
  return {
    debit: roundLedgerAmount(debit),
    credit: roundLedgerAmount(credit),
  };
}

export function hasDuplicateSupplierEntry(
  account: SupplierLedgerAccount | null,
  candidate: {
    type: "debit" | "credit";
    amount: number;
    dateIso: string;
    reference?: string;
  }
): boolean {
  if (!account) return false;
  const candDay = toDateInputValue(candidate.dateIso);
  const candAmt = roundLedgerAmount(candidate.amount);
  const candRef = String(candidate.reference || "")
    .trim()
    .toLowerCase();

  return (account.entries || []).some((entry) => {
    const sameDay = toDateInputValue(entry.dateIso) === candDay;
    const sameType = entry.type === candidate.type;
    const sameAmt = roundLedgerAmount(entry.amount) === candAmt;
    const entryRef = String(entry.reference || "")
      .trim()
      .toLowerCase();
    const sameRef = !candRef || !entryRef || candRef === entryRef;
    return sameDay && sameType && sameAmt && sameRef;
  });
}

export function buildSupplierStatementCsv(
  account: SupplierLedgerAccount,
  rows: SupplierLedgerStatementRow[],
  currencySymbol: string
): string {
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    [
      "Supplier",
      account.name,
      "City",
      account.city || "",
      "Currency",
      currencySymbol,
    ]
      .map(esc)
      .join(","),
    [
      "Date",
      "Type",
      "Payment Mode",
      "Reference",
      "Note",
      "Credit (+)",
      "Debit (-)",
      "Running Balance",
    ]
      .map(esc)
      .join(","),
    ...rows.map((r) =>
      [
        toDateInputValue(r.dateIso),
        r.type.toUpperCase(),
        r.paymentMode || "cash",
        r.reference || "",
        r.note || "",
        r.type === "credit" ? roundLedgerAmount(r.amount) : 0,
        r.type === "debit" ? roundLedgerAmount(r.amount) : 0,
        roundLedgerAmount(r.runningBalance),
      ]
        .map(esc)
        .join(",")
    ),
  ];

  return lines.join("\r\n");
}

export function previewSupplierVoucherOutcome(params: {
  currentBalance: number;
  entryType: "debit" | "credit";
  amountInput: string;
}): {
  parsedAmount: number;
  hasValidAmount: boolean;
  projectedBalance: number;
  isOverPayment: boolean;
} {
  const currentBalance = roundLedgerAmount(params.currentBalance);
  const rawNum = safeFiniteNumber(params.amountInput, NaN);
  const hasValidAmount = Number.isFinite(rawNum) && rawNum > 0;
  const parsedAmount = hasValidAmount ? roundLedgerAmount(rawNum) : 0;

  const projectedBalance = hasValidAmount
    ? roundLedgerAmount(
        currentBalance +
          (params.entryType === "credit" ? parsedAmount : -parsedAmount)
      )
    : currentBalance;

  const isOverPayment =
    params.entryType === "debit" &&
    hasValidAmount &&
    parsedAmount > currentBalance;

  return {
    parsedAmount,
    hasValidAmount,
    projectedBalance,
    isOverPayment,
  };
}

export function createSupplierAccount(
  params: SupplierFormInput
): { ok: boolean; error?: string; account?: SupplierLedgerAccount } {
  const cleanName = String(params.name || "").trim();
  if (!cleanName) {
    return { ok: false, error: "Supplier name is required." };
  }

  const rawOpening =
    params.openingBalance === "" || params.openingBalance === undefined
      ? 0
      : safeFiniteNumber(params.openingBalance, NaN);

  if (!Number.isFinite(rawOpening)) {
    return { ok: false, error: "Opening balance must be a valid number." };
  }

  const id = createUniqueId("supp");
  return {
    ok: true,
    account: {
      id,
      name: cleanName,
      urduName: String(params.urduName || "").trim(),
      phone: String(params.phone || "").trim(),
      city: String(params.city || "").trim(),
      warehouseId: String(params.warehouseId || "").trim() || "wh-w01",
      openingBalance: roundLedgerAmount(rawOpening),
      entries: [],
    },
  };
}

export function updateSupplierAccountById(
  accounts: SupplierLedgerAccount[],
  params: SupplierFormInput & { supplierId: string }
): { ok: boolean; error?: string; nextAccounts?: SupplierLedgerAccount[] } {
  const cleanName = String(params.name || "").trim();
  if (!cleanName) {
    return { ok: false, error: "Supplier name is required." };
  }

  const rawOpening =
    params.openingBalance === "" || params.openingBalance === undefined
      ? 0
      : safeFiniteNumber(params.openingBalance, NaN);

  if (!Number.isFinite(rawOpening)) {
    return { ok: false, error: "Opening balance must be a valid number." };
  }

  const exists = accounts.some((acc) => acc.id === params.supplierId);
  if (!exists) {
    return { ok: false, error: "Selected supplier account was not found." };
  }

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== params.supplierId) return acc;
    return {
      ...acc,
      name: cleanName,
      urduName: String(params.urduName || "").trim(),
      phone: String(params.phone || "").trim(),
      city: String(params.city || "").trim(),
      warehouseId:
        String(params.warehouseId || "").trim() || acc.warehouseId || "wh-w01",
      openingBalance: roundLedgerAmount(rawOpening),
    };
  });

  return { ok: true, nextAccounts };
}

export function addLedgerEntryToSupplier(
  accounts: SupplierLedgerAccount[],
  params: SupplierEntryInput,
  settings?: ErpSettingsState
): { ok: boolean; error?: string; nextAccounts?: SupplierLedgerAccount[] } {
  if (!params.supplierId) {
    return { ok: false, error: "Select a supplier account first." };
  }

  const exists = accounts.some((acc) => acc.id === params.supplierId);
  if (!exists) {
    return { ok: false, error: "Selected supplier account was not found." };
  }

  const rawAmt = safeFiniteNumber(params.amount, NaN);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    return { ok: false, error: "Amount must be greater than 0." };
  }

  const entry = normalizeSupplierEntry(
    {
      id: createUniqueId("sled"),
      supplierId: params.supplierId,
      dateIso: params.dateIso || new Date().toISOString(),
      type: params.type,
      amount: roundLedgerAmount(rawAmt),
      paymentMode: params.paymentMode,
      reference: params.reference,
      note: params.note,
    },
    params.supplierId,
    settings
  );

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== params.supplierId) return acc;
    return {
      ...acc,
      entries: sortEntriesLatestFirst([entry, ...(acc.entries || [])]),
    };
  });

  return { ok: true, nextAccounts };
}

export function updateLedgerEntryInSupplier(
  accounts: SupplierLedgerAccount[],
  supplierId: string,
  params: SupplierEntryUpdateInput,
  settings?: ErpSettingsState
): { ok: boolean; error?: string; nextAccounts?: SupplierLedgerAccount[] } {
  const rawAmt = safeFiniteNumber(params.amount, NaN);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    return { ok: false, error: "Amount must be greater than 0." };
  }

  const nextAccounts = accounts.map((acc) => {
    if (acc.id !== supplierId) return acc;
    const updatedEntries = (acc.entries || []).map((entry) => {
      if (entry.id !== params.entryId) return entry;
      return normalizeSupplierEntry(
        {
          ...entry,
          type: params.type,
          amount: roundLedgerAmount(rawAmt),
          paymentMode: params.paymentMode,
          reference: params.reference,
          note: params.note,
          dateIso: toEntryIsoDate(toDateInputValue(params.dateIso)),
        },
        supplierId,
        settings
      );
    });
    return {
      ...acc,
      entries: sortEntriesLatestFirst(updatedEntries),
    };
  });

  return { ok: true, nextAccounts };
}

export function deleteLedgerEntryFromSupplier(
  accounts: SupplierLedgerAccount[],
  supplierId: string,
  entryId: string
): SupplierLedgerAccount[] {
  return accounts.map((acc) => {
    if (acc.id !== supplierId) return acc;
    return {
      ...acc,
      entries: (acc.entries || []).filter((entry) => entry.id !== entryId),
    };
  });
}

export function deleteSupplierAccountById(
  accounts: SupplierLedgerAccount[],
  supplierId: string
): SupplierLedgerAccount[] {
  return accounts.filter((acc) => acc.id !== supplierId);
}