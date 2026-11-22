import { PaymentModeKey } from "@/types/erp.types";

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

export interface ExpensesSummary {
  totalEntries: number;
  totalExpenseAmount: number;
  thisMonthExpense: number;
  topCategory: string;
}

const EXPENSES_STORAGE_KEY = "sbt_erp_expenses_v1";

export function loadPersistedExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistExpenses(expenses: ExpenseRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses));
  } catch {
    // ignore storage quota errors
  }
}

export function filterExpenses(
  expenses: ExpenseRecord[],
  params: {
    search: string;
    category: string;
    selectedWarehouseId?: string;
  }
): ExpenseRecord[] {
  const q = params.search.trim().toLowerCase();

  return expenses.filter((exp) => {
    if (
      params.selectedWarehouseId &&
      params.selectedWarehouseId !== "ALL" &&
      exp.warehouseId !== params.selectedWarehouseId
    ) {
      return false;
    }

    if (
      params.category &&
      params.category !== "ALL" &&
      (exp.category || "General") !== params.category
    ) {
      return false;
    }

    if (!q) return true;

    return (
      (exp.title || "").toLowerCase().includes(q) ||
      (exp.urduTitle || "").toLowerCase().includes(q) ||
      (exp.category || "").toLowerCase().includes(q) ||
      (exp.note || "").toLowerCase().includes(q)
    );
  });
}

export function calculateExpensesSummary(
  expenses: ExpenseRecord[],
  selectedWarehouseId = "ALL"
): ExpensesSummary {
  const scoped =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? expenses.filter((e) => e.warehouseId === selectedWarehouseId)
      : expenses;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  let totalExpenseAmount = 0;
  let thisMonthExpense = 0;
  const categoryTotals: Record<string, number> = {};

  for (const exp of scoped) {
    const amt = Number(exp.amount || 0);
    const cat = (exp.category || "General").trim() || "General";

    totalExpenseAmount += amt;
    categoryTotals[cat] = (categoryTotals[cat] || 0) + amt;

    const dt = new Date(exp.dateIso);
    if (
      !Number.isNaN(dt.getTime()) &&
      dt.getMonth() === currentMonth &&
      dt.getFullYear() === currentYear
    ) {
      thisMonthExpense += amt;
    }
  }

  let topCategory = "—";
  let highestCatVal = 0;
  for (const [cat, val] of Object.entries(categoryTotals)) {
    if (val > highestCatVal) {
      highestCatVal = val;
      topCategory = cat;
    }
  }

  return {
    totalEntries: scoped.length,
    totalExpenseAmount: Number(totalExpenseAmount.toFixed(2)),
    thisMonthExpense: Number(thisMonthExpense.toFixed(2)),
    topCategory,
  };
}

export function createExpenseRecord(params: {
  title: string;
  urduTitle?: string;
  category: string;
  amount: number;
  paymentMode: PaymentModeKey;
  warehouseId: string;
  note?: string;
}): { ok: boolean; error?: string; record?: ExpenseRecord } {
  const cleanTitle = params.title.trim();
  const cleanUrdu = params.urduTitle?.trim() || "";

  if (!cleanTitle && !cleanUrdu) {
    return { ok: false, error: "Enter an expense title in English or Urdu." };
  }

  const amt = Number(params.amount);
  if (!amt || Number.isNaN(amt) || amt <= 0) {
    return { ok: false, error: "Expense amount must be greater than 0." };
  }

  return {
    ok: true,
    record: {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle || cleanUrdu,
      urduTitle: cleanUrdu,
      category: params.category.trim() || "General",
      amount: Number(amt.toFixed(2)),
      paymentMode: params.paymentMode || "cash",
      warehouseId: params.warehouseId || "wh-w01",
      dateIso: new Date().toISOString(),
      note: params.note?.trim() || "",
    },
  };
}

export function deleteExpenseById(
  expenses: ExpenseRecord[],
  expenseId: string
): ExpenseRecord[] {
  return expenses.filter((exp) => exp.id !== expenseId);
}