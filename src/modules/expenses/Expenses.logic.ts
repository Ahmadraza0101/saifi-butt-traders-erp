import {
  ExtendedSettingsState,
  getEffectiveDefaultWarehouseId,
  isDateLockedByFiscalCutoff,
} from "@/modules/settings/Settings.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";

export interface ExpenseRecord {
  id: string;
  title: string;
  urduTitle?: string;
  category: string;
  amount: number;
  paymentMode: PaymentModeKey;
  warehouseId: string;
  dateIso: string;
  note?: string;
}

export interface ExpenseTitlePreset {
  title: string;
  urduTitle: string;
  category: string;
}

export interface ExpenseCategoryPreset {
  category: string;
  urduHint: string;
  entryCount: number;
}

export type ExpensePeriodMode = "ALL_TIME" | "MONTHLY" | "YEARLY" | "CUSTOM";
export type ExpenseSortField = "DATE" | "AMOUNT" | "CATEGORY" | "TITLE";
export type SortDirection = "ASC" | "DESC";

export interface ExpensePeriodOption {
  value: string;
  label: string;
}

export interface ExpensesSummary {
  totalEntries: number;
  totalExpenseAmount: number;
  thisMonthExpense: number;
  thisYearExpense: number;
  periodExpense: number;
  periodEntries: number;
  topCategory: string;
}

export interface FilteredExpensesTotals {
  filteredCount: number;
  filteredTotalAmount: number;
  averageExpenseAmount: number;
}

export interface PendingExpenseDelete {
  id: string;
  title: string;
  urduTitle?: string;
  category: string;
  warehouseLabel: string;
  amount: number;
}

export interface ExpenseMutationValidation {
  ok: boolean;
  error?: string;
  warning?: string;
}

export const EXPENSES_STORAGE_KEY = "sbt_erp_expenses_v1";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "General",
  "Rent",
  "Utility",
  "Carriage",
];

const PAYMENT_MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  bankTransfer: "Bank Transfer",
  cheque: "Cheque",
  mobileWallet: "Mobile Wallet",
  creditAccount: "Credit / Khata",
};

function roundExpenseMoney(value: unknown): number {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function sanitizeExpenseRecord(raw: unknown): ExpenseRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const id =
    typeof obj.id === "string" && obj.id.trim()
      ? obj.id.trim()
      : `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const title = typeof obj.title === "string" ? obj.title.trim() : "";
  const urduTitle =
    typeof obj.urduTitle === "string" ? obj.urduTitle.trim() : "";
  const resolvedTitle = title || urduTitle;
  if (!resolvedTitle) return null;

  const amount = roundExpenseMoney(obj.amount);
  if (amount <= 0) return null;

  const rawDate = typeof obj.dateIso === "string" ? obj.dateIso : "";
  const parsedDate = rawDate ? new Date(rawDate) : new Date();
  const safeDateIso = !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toISOString()
    : new Date().toISOString();

  const paymentMode = (
    typeof obj.paymentMode === "string" && obj.paymentMode.trim()
      ? obj.paymentMode.trim()
      : "cash"
  ) as PaymentModeKey;

  const warehouseId =
    typeof obj.warehouseId === "string" && obj.warehouseId.trim()
      ? obj.warehouseId.trim()
      : "wh-lhr-1";

  const category =
    typeof obj.category === "string" && obj.category.trim()
      ? obj.category.trim()
      : "General";

  const note = typeof obj.note === "string" ? obj.note.trim() : "";

  return {
    id,
    title: resolvedTitle,
    urduTitle,
    category,
    amount,
    paymentMode,
    warehouseId,
    dateIso: safeDateIso,
    note,
  };
}

export function resolveDefaultExpenseWarehouseId(
  settings: ErpSettingsState | undefined,
  selectedWarehouseId?: string
): string {
  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    return selectedWarehouseId;
  }
  if (settings) {
    return getEffectiveDefaultWarehouseId(settings);
  }
  return "wh-lhr-1";
}

export function validateExpenseAgainstSettings(
  params: {
    title: string;
    urduTitle?: string;
    amount: number;
    note?: string;
    dateIso: string;
  },
  settings?: ErpSettingsState
): ExpenseMutationValidation {
  const cleanTitle = params.title.trim();
  const cleanUrdu = params.urduTitle?.trim() || "";

  if (!cleanTitle && !cleanUrdu) {
    return {
      ok: false,
      error: "Enter an expense title in English or Urdu.",
    };
  }

  const amt = Number(params.amount);
  if (!Number.isFinite(amt) || amt <= 0) {
    return {
      ok: false,
      error: "Expense amount must be greater than 0.",
    };
  }

  if (!settings) {
    return { ok: true };
  }

  const ext = settings as ExtendedSettingsState;
  if (isDateLockedByFiscalCutoff(settings, params.dateIso)) {
    return {
      ok: false,
      error: `Entry date is before the accounting lock cutoff (${ext.lockEntriesBeforeDate}).`,
    };
  }

  if (ext.requireExpenseNote && !(params.note || "").trim()) {
    return {
      ok: false,
      error: "Remarks / Note is required by Settings.",
    };
  }

  const approvalLimit = Number(ext.maxExpenseWithoutApprovalPkr ?? 0);
  if (approvalLimit > 0 && amt > approvalLimit) {
    return {
      ok: true,
      warning: `Amount (${amt.toLocaleString("en-PK")}) exceeds the ${approvalLimit.toLocaleString("en-PK")} direct-approval threshold.`,
    };
  }

  return { ok: true };
}

export function extractExpenseTitlePresets(
  expenses: ExpenseRecord[]
): ExpenseTitlePreset[] {
  const list = Array.isArray(expenses) ? expenses : [];
  const map = new Map<string, ExpenseTitlePreset>();

  for (const exp of list) {
    const cleanTitle = (exp?.title || "").trim();
    if (!cleanTitle) continue;

    const key = cleanTitle.toLowerCase();
    const cleanUrdu = (exp?.urduTitle || "").trim();
    const cleanCat = (exp?.category || "General").trim() || "General";

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        title: cleanTitle,
        urduTitle: cleanUrdu,
        category: cleanCat,
      });
    } else {
      if (!existing.urduTitle && cleanUrdu) {
        existing.urduTitle = cleanUrdu;
      }
      if (existing.category === "General" && cleanCat !== "General") {
        existing.category = cleanCat;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.title.localeCompare(b.title)
  );
}

export function extractExpenseCategoryPresets(
  expenses: ExpenseRecord[],
  baseCategories: string[] = DEFAULT_EXPENSE_CATEGORIES
): ExpenseCategoryPreset[] {
  const map = new Map<string, ExpenseCategoryPreset>();

  for (const baseCat of Array.isArray(baseCategories) ? baseCategories : []) {
    const clean = (baseCat || "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        category: clean,
        urduHint: "",
        entryCount: 0,
      });
    }
  }

  for (const exp of Array.isArray(expenses) ? expenses : []) {
    const cleanCat = (exp?.category || "General").trim() || "General";
    const key = cleanCat.toLowerCase();
    const cleanUrdu = (exp?.urduTitle || "").trim();
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        category: cleanCat,
        urduHint: cleanUrdu,
        entryCount: 1,
      });
    } else {
      existing.entryCount += 1;
      if (!existing.urduHint && cleanUrdu) {
        existing.urduHint = cleanUrdu;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.entryCount !== a.entryCount) {
      return b.entryCount - a.entryCount;
    }
    return a.category.localeCompare(b.category);
  });
}

export function toMonthKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function toDateInputValue(isoOrDate: string | Date): string {
  const dt = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (!(dt instanceof Date) || Number.isNaN(dt.getTime())) return "";
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatExpenseDisplayDate(dateIso?: string): string {
  if (!dateIso) return "—";
  const dt = new Date(dateIso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-PK");
}

export function formatMonthKeyLabel(monthKey: string): string {
  const parts = monthKey.split("-");
  if (parts.length !== 2) return monthKey;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(monthIndex) ||
    monthIndex < 0 ||
    monthIndex > 11
  ) {
    return monthKey;
  }
  const dt = new Date(year, monthIndex, 1);
  return dt.toLocaleDateString("en-PK", { month: "short", year: "numeric" });
}

export function getCurrentMonthKey(now: Date = new Date()): string {
  return toMonthKey(now);
}

export function getCurrentYearKey(now: Date = new Date()): string {
  return String(now.getFullYear());
}

export function extractAvailableExpenseMonths(
  expenses: ExpenseRecord[],
  now: Date = new Date()
): ExpensePeriodOption[] {
  const keys = new Set<string>([getCurrentMonthKey(now)]);
  for (const exp of Array.isArray(expenses) ? expenses : []) {
    if (!exp?.dateIso) continue;
    const dt = new Date(exp.dateIso);
    if (!Number.isNaN(dt.getTime())) {
      keys.add(toMonthKey(dt));
    }
  }

  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((value) => ({
      value,
      label: formatMonthKeyLabel(value),
    }));
}

export function extractAvailableExpenseYears(
  expenses: ExpenseRecord[],
  now: Date = new Date()
): ExpensePeriodOption[] {
  const years = new Set<string>([getCurrentYearKey(now)]);
  for (const exp of Array.isArray(expenses) ? expenses : []) {
    if (!exp?.dateIso) continue;
    const dt = new Date(exp.dateIso);
    if (!Number.isNaN(dt.getTime())) {
      years.add(String(dt.getFullYear()));
    }
  }

  return Array.from(years)
    .sort((a, b) => Number(b) - Number(a))
    .map((value) => ({
      value,
      label: value,
    }));
}

export function loadPersistedExpenses(
  storageKey: string = EXPENSES_STORAGE_KEY
): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeExpenseRecord)
      .filter((item): item is ExpenseRecord => item !== null);
  } catch {
    return [];
  }
}

export function persistExpenses(
  expenses: ExpenseRecord[],
  storageKey: string = EXPENSES_STORAGE_KEY
): boolean {
  if (typeof window === "undefined") return true;
  try {
    const sanitized = (Array.isArray(expenses) ? expenses : [])
      .map(sanitizeExpenseRecord)
      .filter((item): item is ExpenseRecord => item !== null);
    window.localStorage.setItem(storageKey, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

export function buildExpenseWarehouseNameMap(
  warehouses?: Array<{ id: string; name?: string; code?: string }>
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const wh of Array.isArray(warehouses) ? warehouses : []) {
    if (wh && wh.id) {
      map[wh.id] = wh.name || wh.code || wh.id;
    }
  }
  return map;
}

export function formatExpenseWarehouseLabel(
  selectedWarehouseId: string,
  warehouseNameMap: Record<string, string>
): string {
  if (!selectedWarehouseId || selectedWarehouseId === "ALL") {
    return "All Warehouses";
  }
  return warehouseNameMap[selectedWarehouseId] || selectedWarehouseId;
}

export function formatExpensePaymentMode(mode: string): string {
  return PAYMENT_MODE_LABELS[mode] || mode || "Cash";
}

export function extractExpenseCategories(
  expenses: ExpenseRecord[],
  baseCategories: string[] = DEFAULT_EXPENSE_CATEGORIES
): string[] {
  return extractExpenseCategoryPresets(expenses, baseCategories).map(
    (item) => item.category
  );
}

function matchesPeriod(
  dateIso: string | undefined,
  params: {
    periodMode: ExpensePeriodMode;
    targetMonthKey: string;
    targetYearKey: string;
    fromDate?: string;
    toDate?: string;
  }
): boolean {
  if (params.periodMode === "ALL_TIME") return true;
  if (!dateIso) return false;

  const dt = new Date(dateIso);
  if (Number.isNaN(dt.getTime())) return false;

  if (params.periodMode === "MONTHLY") {
    return toMonthKey(dt) === params.targetMonthKey;
  }

  if (params.periodMode === "YEARLY") {
    return String(dt.getFullYear()) === params.targetYearKey;
  }

  const rowDateStr = toDateInputValue(dt);
  const cleanFrom = (params.fromDate || "").trim();
  const cleanTo = (params.toDate || "").trim();
  if (!cleanFrom && !cleanTo) return true;

  const start =
    cleanFrom && cleanTo && cleanFrom > cleanTo ? cleanTo : cleanFrom;
  const end = cleanFrom && cleanTo && cleanFrom > cleanTo ? cleanFrom : cleanTo;

  if (start && rowDateStr < start) return false;
  if (end && rowDateStr > end) return false;
  return true;
}

export function filterExpenses(
  expenses: ExpenseRecord[],
  params: {
    search: string;
    category: string;
    paymentMode?: string;
    selectedWarehouseId?: string;
    periodMode?: ExpensePeriodMode;
    selectedMonth?: string;
    selectedYear?: string;
    fromDate?: string;
    toDate?: string;
    sortField?: ExpenseSortField;
    sortDirection?: SortDirection;
  }
): ExpenseRecord[] {
  const list = Array.isArray(expenses) ? expenses : [];
  const q = params.search.trim().toLowerCase();
  const catFilterLower = (params.category || "ALL").trim().toLowerCase();
  const modeFilter = params.paymentMode || "ALL";
  const periodMode = params.periodMode || "ALL_TIME";
  const now = new Date();
  const targetMonthKey = params.selectedMonth || getCurrentMonthKey(now);
  const targetYearKey = params.selectedYear || getCurrentYearKey(now);

  const filtered = list.filter((exp) => {
    if (!exp) return false;

    if (
      params.selectedWarehouseId &&
      params.selectedWarehouseId !== "ALL" &&
      exp.warehouseId !== params.selectedWarehouseId
    ) {
      return false;
    }

    if (modeFilter !== "ALL" && exp.paymentMode !== modeFilter) {
      return false;
    }

    if (
      !matchesPeriod(exp.dateIso, {
        periodMode,
        targetMonthKey,
        targetYearKey,
        fromDate: params.fromDate,
        toDate: params.toDate,
      })
    ) {
      return false;
    }

    const rowCat = (exp.category || "General").trim() || "General";
    if (catFilterLower !== "all" && rowCat.toLowerCase() !== catFilterLower) {
      return false;
    }

    if (!q) return true;

    return (
      (exp.title || "").toLowerCase().includes(q) ||
      (exp.urduTitle || "").toLowerCase().includes(q) ||
      rowCat.toLowerCase().includes(q) ||
      (exp.note || "").toLowerCase().includes(q) ||
      formatExpensePaymentMode(exp.paymentMode).toLowerCase().includes(q)
    );
  });

  const sortField = params.sortField || "DATE";
  const dirMultiplier = params.sortDirection === "ASC" ? 1 : -1;

  return [...filtered].sort((a, b) => {
    if (sortField === "AMOUNT") {
      return (
        (roundExpenseMoney(a.amount) - roundExpenseMoney(b.amount)) *
        dirMultiplier
      );
    }
    if (sortField === "CATEGORY") {
      return (
        (a.category || "General").localeCompare(b.category || "General") *
        dirMultiplier
      );
    }
    if (sortField === "TITLE") {
      return (a.title || "").localeCompare(b.title || "") * dirMultiplier;
    }
    const timeA = new Date(a.dateIso || 0).getTime() || 0;
    const timeB = new Date(b.dateIso || 0).getTime() || 0;
    return (timeA - timeB) * dirMultiplier;
  });
}

export function calculateExpensesSummary(
  expenses: ExpenseRecord[],
  selectedWarehouseId = "ALL",
  periodOptions?: {
    periodMode?: ExpensePeriodMode;
    selectedMonth?: string;
    selectedYear?: string;
    fromDate?: string;
    toDate?: string;
  }
): ExpensesSummary {
  const list = Array.isArray(expenses) ? expenses : [];
  const scoped =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? list.filter((e) => e.warehouseId === selectedWarehouseId)
      : list;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const periodMode = periodOptions?.periodMode || "ALL_TIME";
  const targetMonthKey = periodOptions?.selectedMonth || getCurrentMonthKey(now);
  const targetYearKey = periodOptions?.selectedYear || getCurrentYearKey(now);

  let totalExpenseAmount = 0;
  let thisMonthExpense = 0;
  let thisYearExpense = 0;
  let periodExpense = 0;
  let periodEntries = 0;
  const allCategoryTotals: Record<string, number> = {};
  const periodCategoryTotals: Record<string, number> = {};

  for (const exp of scoped) {
    const amt = roundExpenseMoney(exp.amount);
    const cat = (exp.category || "General").trim() || "General";

    totalExpenseAmount = roundExpenseMoney(totalExpenseAmount + amt);
    allCategoryTotals[cat] = roundExpenseMoney(
      (allCategoryTotals[cat] || 0) + amt
    );

    const dt = new Date(exp.dateIso);
    const validDate = !Number.isNaN(dt.getTime());

    if (validDate) {
      if (dt.getFullYear() === currentYear) {
        thisYearExpense = roundExpenseMoney(thisYearExpense + amt);
        if (dt.getMonth() === currentMonth) {
          thisMonthExpense = roundExpenseMoney(thisMonthExpense + amt);
        }
      }
    }

    if (
      matchesPeriod(exp.dateIso, {
        periodMode,
        targetMonthKey,
        targetYearKey,
        fromDate: periodOptions?.fromDate,
        toDate: periodOptions?.toDate,
      })
    ) {
      periodExpense = roundExpenseMoney(periodExpense + amt);
      periodEntries += 1;
      periodCategoryTotals[cat] = roundExpenseMoney(
        (periodCategoryTotals[cat] || 0) + amt
      );
    }
  }

  const activeCatTotals =
    periodMode === "ALL_TIME" ? allCategoryTotals : periodCategoryTotals;

  let topCategory = "—";
  let highestCatVal = 0;
  for (const [cat, val] of Object.entries(activeCatTotals)) {
    if (val > highestCatVal) {
      highestCatVal = val;
      topCategory = cat;
    }
  }

  return {
    totalEntries: scoped.length,
    totalExpenseAmount,
    thisMonthExpense,
    thisYearExpense,
    periodExpense,
    periodEntries,
    topCategory,
  };
}

export function calculateFilteredExpensesTotals(
  filteredExpenses: ExpenseRecord[]
): FilteredExpensesTotals {
  const list = Array.isArray(filteredExpenses) ? filteredExpenses : [];
  let filteredTotalAmount = 0;

  for (const exp of list) {
    filteredTotalAmount = roundExpenseMoney(
      filteredTotalAmount + roundExpenseMoney(exp?.amount)
    );
  }

  const averageExpenseAmount =
    list.length === 0 ? 0 : roundExpenseMoney(filteredTotalAmount / list.length);

  return {
    filteredCount: list.length,
    filteredTotalAmount,
    averageExpenseAmount,
  };
}

export function createExpenseRecord(
  params: {
    title: string;
    urduTitle?: string;
    category: string;
    amount: number;
    paymentMode: PaymentModeKey;
    warehouseId: string;
    note?: string;
    dateIso?: string;
  },
  settings?: ErpSettingsState
): {
  ok: boolean;
  error?: string;
  warning?: string;
  record?: ExpenseRecord;
} {
  const cleanTitle = params.title.trim();
  const cleanUrdu = params.urduTitle?.trim() || "";
  const amt = Number(params.amount);

  const resolvedDateIso = params.dateIso
    ? (() => {
        const dt = new Date(params.dateIso);
        return Number.isNaN(dt.getTime())
          ? new Date().toISOString()
          : dt.toISOString();
      })()
    : new Date().toISOString();

  const check = validateExpenseAgainstSettings(
    {
      title: cleanTitle,
      urduTitle: cleanUrdu,
      amount: amt,
      note: params.note,
      dateIso: resolvedDateIso,
    },
    settings
  );

  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  return {
    ok: true,
    warning: check.warning,
    record: {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle || cleanUrdu,
      urduTitle: cleanUrdu,
      category: params.category.trim() || "General",
      amount: roundExpenseMoney(amt),
      paymentMode: params.paymentMode || "cash",
      warehouseId:
        params.warehouseId || resolveDefaultExpenseWarehouseId(settings),
      dateIso: resolvedDateIso,
      note: params.note?.trim() || "",
    },
  };
}

export function updateExpenseRecord(
  expenses: ExpenseRecord[],
  expenseId: string,
  updates: {
    title: string;
    urduTitle?: string;
    category: string;
    amount: number;
    paymentMode: PaymentModeKey;
    warehouseId: string;
    note?: string;
    dateIso?: string;
  },
  settings?: ErpSettingsState
): {
  ok: boolean;
  error?: string;
  warning?: string;
  expenses?: ExpenseRecord[];
} {
  const cleanTitle = updates.title.trim();
  const cleanUrdu = updates.urduTitle?.trim() || "";
  const amt = Number(updates.amount);

  const existing = (Array.isArray(expenses) ? expenses : []).find(
    (e) => e.id === expenseId
  );
  const nextDateIso = updates.dateIso || existing?.dateIso || new Date().toISOString();

  const check = validateExpenseAgainstSettings(
    {
      title: cleanTitle,
      urduTitle: cleanUrdu,
      amount: amt,
      note: updates.note,
      dateIso: nextDateIso,
    },
    settings
  );

  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  const next = (Array.isArray(expenses) ? expenses : []).map((exp) => {
    if (exp.id !== expenseId) return exp;
    return {
      ...exp,
      title: cleanTitle || cleanUrdu,
      urduTitle: cleanUrdu,
      category: updates.category.trim() || "General",
      amount: roundExpenseMoney(amt),
      paymentMode: updates.paymentMode || exp.paymentMode || "cash",
      warehouseId:
        updates.warehouseId ||
        exp.warehouseId ||
        resolveDefaultExpenseWarehouseId(settings),
      dateIso: nextDateIso,
      note: updates.note?.trim() || "",
    };
  });

  return { ok: true, warning: check.warning, expenses: next };
}

export function buildPendingExpenseDelete(
  exp: ExpenseRecord,
  warehouseNameMap: Record<string, string>
): PendingExpenseDelete {
  return {
    id: exp.id,
    title: exp.title,
    urduTitle: exp.urduTitle,
    category: (exp.category || "General").trim() || "General",
    warehouseLabel: formatExpenseWarehouseLabel(
      exp.warehouseId,
      warehouseNameMap
    ),
    amount: roundExpenseMoney(exp.amount),
  };
}

export function deleteExpenseById(
  expenses: ExpenseRecord[],
  expenseId: string
): ExpenseRecord[] {
  return (Array.isArray(expenses) ? expenses : []).filter(
    (exp) => exp.id !== expenseId
  );
}