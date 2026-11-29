"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Coins,
  Filter,
  Lock,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { ActionButton, ModalDialog, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  buildExpenseWarehouseNameMap,
  buildPendingExpenseDelete,
  calculateExpensesSummary,
  calculateFilteredExpensesTotals,
  createExpenseRecord,
  deleteExpenseById,
  ExpenseCategoryPreset,
  ExpensePeriodMode,
  ExpenseRecord,
  ExpenseSortField,
  ExpenseTitlePreset,
  extractAvailableExpenseMonths,
  extractAvailableExpenseYears,
  extractExpenseCategories,
  extractExpenseCategoryPresets,
  extractExpenseTitlePresets,
  filterExpenses,
  formatExpenseDisplayDate,
  formatExpensePaymentMode,
  formatMonthKeyLabel,
  getCurrentMonthKey,
  getCurrentYearKey,
  loadPersistedExpenses,
  PendingExpenseDelete,
  persistExpenses,
  resolveDefaultExpenseWarehouseId,
  SortDirection,
  toDateInputValue,
  updateExpenseRecord,
} from "./Expenses.logic";

interface ExpensesUiProps {
  settings: ErpSettingsState;
  expenses?: ExpenseRecord[];
  selectedWarehouseId?: string;
  onExpensesChange?: (nextExpenses: ExpenseRecord[]) => void;
}

interface EditingExpenseState {
  id: string;
  title: string;
  urduTitle: string;
  category: string;
  amount: string;
  paymentMode: PaymentModeKey;
  warehouseId: string;
  dateInput: string;
  note: string;
}

const PAYMENT_MODE_OPTIONS: Array<{ value: PaymentModeKey; label: string }> = [
  { value: "cash", label: "Cash" },
  { value: "bankTransfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "mobileWallet", label: "Mobile Wallet" },
  { value: "creditAccount", label: "Credit / Khata" },
];

export const ExpensesUi: React.FC<ExpensesUiProps> = ({
  settings,
  expenses: externalExpenses,
  selectedWarehouseId = "ALL",
  onExpensesChange,
}) => {
  const [localExpenses, setLocalExpenses] = useState<ExpenseRecord[]>(() =>
    externalExpenses && externalExpenses.length > 0
      ? externalExpenses
      : loadPersistedExpenses()
  );

  useEffect(() => {
    if (externalExpenses) {
      setLocalExpenses(externalExpenses);
    }
  }, [externalExpenses]);

  const expenses = externalExpenses ?? localExpenses;
  const locked = isPaidServiceLocked(settings);
  const currencySymbol = settings.billing?.currencySymbol?.trim() || "Rs.";

  const activeWarehouses = useMemo(() => {
    const list = Array.isArray(settings.warehouses) ? settings.warehouses : [];
    return list.filter((w) => w && w.isActive !== false);
  }, [settings.warehouses]);

  const warehouseNameMap = useMemo(
    () => buildExpenseWarehouseNameMap(settings.warehouses),
    [settings.warehouses]
  );

  const defaultWhId = useMemo(
    () => resolveDefaultExpenseWarehouseId(settings, selectedWarehouseId),
    [settings, selectedWarehouseId]
  );

  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [paymentModeFilter, setPaymentModeFilter] = useState<string>("ALL");
  const [periodMode, setPeriodMode] = useState<ExpensePeriodMode>("ALL_TIME");
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthKey()
  );
  const [selectedYear, setSelectedYear] = useState<string>(() =>
    getCurrentYearKey()
  );
  const [fromDate, setFromDate] = useState<string>(() =>
    toDateInputValue(new Date())
  );
  const [toDate, setToDate] = useState<string>(() =>
    toDateInputValue(new Date())
  );
  const [sortField, setSortField] = useState<ExpenseSortField>("DATE");
  const [sortDirection, setSortDirection] = useState<SortDirection>("DESC");

  const [title, setTitle] = useState<string>("");
  const [urduTitle, setUrduTitle] = useState<string>("");
  const [urduManuallyEdited, setUrduManuallyEdited] = useState<boolean>(false);
  const [categoryManuallyEdited, setCategoryManuallyEdited] =
    useState<boolean>(false);
  const [category, setCategory] = useState<string>("General");
  const [amount, setAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<PaymentModeKey>("cash");
  const [warehouseId, setWarehouseId] = useState<string>(defaultWhId);
  const [note, setNote] = useState<string>("");
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] =
    useState<EditingExpenseState | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<PendingExpenseDelete | null>(null);

  const [titleDropdownOpen, setTitleDropdownOpen] = useState<boolean>(false);
  const [highlightedPresetIdx, setHighlightedPresetIdx] = useState<number>(0);

  const [categoryDropdownOpen, setCategoryDropdownOpen] =
    useState<boolean>(false);
  const [highlightedCategoryIdx, setHighlightedCategoryIdx] =
    useState<number>(0);

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const titleFieldWrapperRef = useRef<HTMLDivElement | null>(null);
  const categoryFieldWrapperRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const urduTitleInputRef = useRef<HTMLInputElement | null>(null);
  const categoryInputRef = useRef<HTMLInputElement | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const noteInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const titlePresets = useMemo(
    () => extractExpenseTitlePresets(expenses),
    [expenses]
  );

  const presetByTitleMap = useMemo(() => {
    const map = new Map<string, ExpenseTitlePreset>();
    for (const item of titlePresets) {
      map.set(item.title.trim().toLowerCase(), item);
    }
    return map;
  }, [titlePresets]);

  const visibleTitlePresets = useMemo(() => {
    const q = title.trim().toLowerCase();
    if (!q) return titlePresets.slice(0, 8);
    return titlePresets
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.urduTitle || "").toLowerCase().includes(q) ||
          (item.category || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [title, titlePresets]);

  const categoryPresets = useMemo(
    () => extractExpenseCategoryPresets(expenses),
    [expenses]
  );

  const visibleCategoryPresets = useMemo(() => {
    const q = category.trim().toLowerCase();
    if (!q) return categoryPresets.slice(0, 8);
    return categoryPresets
      .filter(
        (item) =>
          item.category.toLowerCase().includes(q) ||
          (item.urduHint || "").toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [category, categoryPresets]);

  useEffect(() => {
    setHighlightedPresetIdx(0);
  }, [title, visibleTitlePresets.length]);

  useEffect(() => {
    setHighlightedCategoryIdx(0);
  }, [category, visibleCategoryPresets.length]);

  useEffect(() => {
    if (!titleDropdownOpen && !categoryDropdownOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const targetNode = e.target as Node;
      if (
        titleDropdownOpen &&
        titleFieldWrapperRef.current &&
        !titleFieldWrapperRef.current.contains(targetNode)
      ) {
        setTitleDropdownOpen(false);
      }
      if (
        categoryDropdownOpen &&
        categoryFieldWrapperRef.current &&
        !categoryFieldWrapperRef.current.contains(targetNode)
      ) {
        setCategoryDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [titleDropdownOpen, categoryDropdownOpen]);

  const applyTitlePresetIfMatched = useCallback(
    (nextTitleValue: string) => {
      const matched = presetByTitleMap.get(nextTitleValue.trim().toLowerCase());
      if (!matched) return false;

      if (matched.urduTitle && !urduManuallyEdited) {
        setUrduTitle(matched.urduTitle);
      }
      if (matched.category && !categoryManuallyEdited) {
        setCategory(matched.category);
      }
      return true;
    },
    [presetByTitleMap, urduManuallyEdited, categoryManuallyEdited]
  );

  const selectTitlePreset = useCallback(
    (preset: ExpenseTitlePreset, advanceFocus = true) => {
      setTitle(preset.title);
      if (preset.urduTitle) {
        setUrduTitle(preset.urduTitle);
        setUrduManuallyEdited(false);
      }
      if (preset.category && !categoryManuallyEdited) {
        setCategory(preset.category);
      }
      setTitleDropdownOpen(false);

      if (advanceFocus) {
        if (preset.urduTitle) {
          amountInputRef.current?.focus();
        } else {
          urduTitleInputRef.current?.focus();
        }
      }
    },
    [categoryManuallyEdited]
  );

  const selectCategoryPreset = useCallback(
    (preset: ExpenseCategoryPreset, advanceFocus = true) => {
      setCategory(preset.category);
      setCategoryManuallyEdited(true);
      setCategoryDropdownOpen(false);

      if (advanceFocus) {
        amountInputRef.current?.focus();
      }
    },
    []
  );

  useEffect(() => {
    if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
      setWarehouseId(selectedWarehouseId);
    } else if (
      activeWarehouses.length > 0 &&
      !activeWarehouses.some((w) => w.id === warehouseId)
    ) {
      setWarehouseId(defaultWhId);
    }
  }, [selectedWarehouseId, activeWarehouses, warehouseId, defaultWhId]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const monthOptions = useMemo(
    () => extractAvailableExpenseMonths(expenses),
    [expenses]
  );

  const yearOptions = useMemo(
    () => extractAvailableExpenseYears(expenses),
    [expenses]
  );

  useEffect(() => {
    if (
      monthOptions.length > 0 &&
      !monthOptions.some((opt) => opt.value === selectedMonth)
    ) {
      setSelectedMonth(monthOptions[0].value);
    }
  }, [monthOptions, selectedMonth]);

  useEffect(() => {
    if (
      yearOptions.length > 0 &&
      !yearOptions.some((opt) => opt.value === selectedYear)
    ) {
      setSelectedYear(yearOptions[0].value);
    }
  }, [yearOptions, selectedYear]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilter !== "ALL" ||
    paymentModeFilter !== "ALL" ||
    periodMode !== "ALL_TIME";

  const handleResetFilters = useCallback(() => {
    setSearch("");
    setCategoryFilter("ALL");
    setPaymentModeFilter("ALL");
    setPeriodMode("ALL_TIME");
  }, []);

  const handleClearAddForm = useCallback(() => {
    setTitle("");
    setUrduTitle("");
    setUrduManuallyEdited(false);
    setCategoryManuallyEdited(false);
    setCategory("General");
    setAmount("");
    setPaymentMode("cash");
    setNote("");
    setTitleDropdownOpen(false);
    setCategoryDropdownOpen(false);
    titleInputRef.current?.focus();
  }, []);

  const handleToggleSort = useCallback((field: ExpenseSortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === "ASC" ? "DESC" : "ASC"));
        return prevField;
      }
      setSortDirection(field === "AMOUNT" || field === "DATE" ? "DESC" : "ASC");
      return field;
    });
  }, []);

  const categories = useMemo(
    () => extractExpenseCategories(expenses),
    [expenses]
  );

  const summary = useMemo(
    () =>
      calculateExpensesSummary(expenses, selectedWarehouseId, {
        periodMode,
        selectedMonth,
        selectedYear,
        fromDate,
        toDate,
      }),
    [
      expenses,
      selectedWarehouseId,
      periodMode,
      selectedMonth,
      selectedYear,
      fromDate,
      toDate,
    ]
  );

  const filteredExpenses = useMemo(
    () =>
      filterExpenses(expenses, {
        search,
        category: categoryFilter,
        paymentMode: paymentModeFilter,
        selectedWarehouseId,
        periodMode,
        selectedMonth,
        selectedYear,
        fromDate,
        toDate,
        sortField,
        sortDirection,
      }),
    [
      expenses,
      search,
      categoryFilter,
      paymentModeFilter,
      selectedWarehouseId,
      periodMode,
      selectedMonth,
      selectedYear,
      fromDate,
      toDate,
      sortField,
      sortDirection,
    ]
  );

  const filteredTotals = useMemo(
    () => calculateFilteredExpensesTotals(filteredExpenses),
    [filteredExpenses]
  );

  const periodLabel = useMemo(() => {
    if (periodMode === "MONTHLY") {
      return `${formatMonthKeyLabel(selectedMonth)} Expense`;
    }
    if (periodMode === "YEARLY") {
      return `${selectedYear} Expense`;
    }
    if (periodMode === "CUSTOM") {
      return `${fromDate || "Start"} → ${toDate || "End"}`;
    }
    return "Total Expenses";
  }, [periodMode, selectedMonth, selectedYear, fromDate, toDate]);

  const openEditModalForRecord = useCallback((exp: ExpenseRecord) => {
    setSelectedRowId(exp.id);
    setEditError(null);
    setEditingExpense({
      id: exp.id,
      title: exp.title || "",
      urduTitle: exp.urduTitle || "",
      category: exp.category || "General",
      amount: String(exp.amount ?? ""),
      paymentMode: exp.paymentMode || "cash",
      warehouseId: exp.warehouseId || "wh-lhr-1",
      dateInput: toDateInputValue(exp.dateIso) || toDateInputValue(new Date()),
      note: exp.note || "",
    });
  }, []);

  const openDeleteModalForRecord = useCallback(
    (exp: ExpenseRecord) => {
      setSelectedRowId(exp.id);
      setPendingDelete(buildPendingExpenseDelete(exp, warehouseNameMap));
    },
    [warehouseNameMap]
  );

  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if (locked || pendingDelete || editingExpense) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && !isTyping && hasActiveFilters) {
        e.preventDefault();
        handleResetFilters();
      }
    };

    window.addEventListener("keydown", handleGlobalShortcuts);
    return () => window.removeEventListener("keydown", handleGlobalShortcuts);
  }, [
    locked,
    pendingDelete,
    editingExpense,
    hasActiveFilters,
    handleResetFilters,
  ]);

  const commitExpenses = (next: ExpenseRecord[], successMessage?: string) => {
    if (!externalExpenses) {
      setLocalExpenses(next);
    }
    const saved = persistExpenses(next);
    onExpensesChange?.(next);
    if (!saved) {
      setFeedback({
        type: "error",
        message:
          "Updated in session, but browser storage could not persist changes.",
      });
      return;
    }
    if (successMessage) {
      setFeedback({
        type: "success",
        message: successMessage,
      });
    }
  };

  const blockIfLocked = (actionLabel: string) => {
    if (!locked) return false;
    setFeedback({
      type: "error",
      message:
        settings.paidService?.expiredBlockMessage ||
        `Paid service is locked. Renew subscription to ${actionLabel}.`,
    });
    return true;
  };

  const handleAddExpense = () => {
    if (blockIfLocked("add expenses")) return;

    const cleanCategory = category.trim() || "General";
    const numericAmount = Number(amount);
    const res = createExpenseRecord(
      {
        title,
        urduTitle,
        category: cleanCategory,
        amount: numericAmount,
        paymentMode,
        warehouseId: warehouseId || defaultWhId,
        note,
      },
      settings
    );

    if (!res.ok || !res.record) {
      setFeedback({
        type: "error",
        message: res.error || "Could not record expense.",
      });
      if (!title.trim() && !urduTitle.trim()) {
        titleInputRef.current?.focus();
      } else if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        amountInputRef.current?.focus();
      } else if (!note.trim()) {
        noteInputRef.current?.focus();
      }
      return;
    }

    const next = [res.record, ...expenses];
    const baseMsg = `Expense "${res.record.title}" (${currencySymbol} ${res.record.amount.toLocaleString("en-PK")}) recorded.`;
    commitExpenses(
      next,
      res.warning ? `${baseMsg} Note: ${res.warning}` : baseMsg
    );
    setSelectedRowId(res.record.id);
    setTitle("");
    setUrduTitle("");
    setUrduManuallyEdited(false);
    setCategoryManuallyEdited(false);
    setAmount("");
    setNote("");
    setTitleDropdownOpen(false);
    setCategoryDropdownOpen(false);
    titleInputRef.current?.focus();
  };

  const handleSaveEditExpense = () => {
    if (!editingExpense) return;
    if (blockIfLocked("edit expenses")) return;

    const existing = expenses.find((e) => e.id === editingExpense.id);
    const parsedDate = editingExpense.dateInput
      ? new Date(`${editingExpense.dateInput}T12:00:00`)
      : null;
    const nextDateIso =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : existing?.dateIso || new Date().toISOString();

    const res = updateExpenseRecord(
      expenses,
      editingExpense.id,
      {
        title: editingExpense.title,
        urduTitle: editingExpense.urduTitle,
        category: editingExpense.category,
        amount: Number(editingExpense.amount),
        paymentMode: editingExpense.paymentMode,
        warehouseId: editingExpense.warehouseId,
        dateIso: nextDateIso,
        note: editingExpense.note,
      },
      settings
    );

    if (!res.ok || !res.expenses) {
      setEditError(res.error || "Could not update expense.");
      return;
    }

    setEditError(null);
    setEditingExpense(null);
    const label =
      editingExpense.title.trim() || editingExpense.urduTitle.trim();
    const baseMsg = `Expense "${label}" updated.`;
    commitExpenses(
      res.expenses,
      res.warning ? `${baseMsg} Note: ${res.warning}` : baseMsg
    );
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (blockIfLocked("delete expenses")) return;
    const target = pendingDelete;
    const next = deleteExpenseById(expenses, target.id);
    if (selectedRowId === target.id) {
      setSelectedRowId(null);
    }
    setPendingDelete(null);
    commitExpenses(next, `Expense "${target.title}" deleted.`);
  };

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: "var(--sbt-card-bg)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-card-radius)",
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: "var(--sbt-input-bg)",
    color: "var(--sbt-text-main)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-input-radius)",
  };

  const primaryExpenseAmount =
    periodMode === "ALL_TIME"
      ? summary.totalExpenseAmount
      : summary.periodExpense;

  const renderSortIcon = (field: ExpenseSortField) => {
    if (sortField !== field) return null;
    return sortDirection === "ASC" ? (
      <ArrowUp className="h-3 w-3 inline-block ml-1 text-cyan-400" />
    ) : (
      <ArrowDown className="h-3 w-3 inline-block ml-1 text-cyan-400" />
    );
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-2 overflow-hidden select-text"
    >
      {/* Subscription Lock Banner */}
      {locked && (
        <div
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.12)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-1 text-xs shrink-0"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Expense actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          role="status"
          style={{
            backgroundColor:
              feedback.type === "error"
                ? "rgba(239, 68, 68, 0.12)"
                : "rgba(16, 185, 129, 0.12)",
            border: `1px solid ${
              feedback.type === "error" ? "var(--sbt-danger)" : "#10b981"
            }`,
            color: feedback.type === "error" ? "var(--sbt-danger)" : "#10b981",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center justify-between gap-2 px-3 py-1 text-xs shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="font-semibold truncate">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        <div style={surfaceStyle} className="px-3 py-2 min-w-0">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">{periodLabel}</span>
            <Coins className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          </div>
          <div className="mt-1 inline-flex items-baseline gap-1 font-mono text-sm font-extrabold tabular-nums truncate">
            <span>{currencySymbol}</span>
            <span>{primaryExpenseAmount.toLocaleString("en-PK")}</span>
          </div>
        </div>

        <div style={surfaceStyle} className="px-3 py-2 min-w-0">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">This Month</span>
            <CalendarDays className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          </div>
          <div className="mt-1 inline-flex items-baseline gap-1 font-mono text-sm font-extrabold tabular-nums text-cyan-300 truncate">
            <span>{currencySymbol}</span>
            <span>{summary.thisMonthExpense.toLocaleString("en-PK")}</span>
          </div>
        </div>

        <div style={surfaceStyle} className="px-3 py-2 min-w-0">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">This Year ({getCurrentYearKey()})</span>
            <Calendar className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          </div>
          <div className="mt-1 inline-flex items-baseline gap-1 font-mono text-sm font-extrabold tabular-nums truncate">
            <span>{currencySymbol}</span>
            <span>{summary.thisYearExpense.toLocaleString("en-PK")}</span>
          </div>
        </div>

        <div style={surfaceStyle} className="px-3 py-2 min-w-0">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">
              {periodMode === "ALL_TIME"
                ? "Top Category"
                : `${
                    periodMode === "MONTHLY"
                      ? formatMonthKeyLabel(selectedMonth)
                      : periodMode === "YEARLY"
                      ? selectedYear
                      : "Range"
                  } Top Cat`}
            </span>
            <Tag className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          </div>
          <div className="mt-1 text-sm font-bold truncate">
            {summary.topCategory}
          </div>
        </div>
      </div>

      {/* Keyboard-Driven Entry Bar */}
      <div style={surfaceStyle} className="p-2.5 flex flex-col gap-1.5 shrink-0">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-center">
          <div ref={titleFieldWrapperRef} className="relative">
            <input
              ref={titleInputRef}
              type="text"
              autoComplete="off"
              aria-label="Expense Title"
              placeholder="Expense Title *"
              value={title}
              disabled={locked}
              onFocus={() => {
                setCategoryDropdownOpen(false);
                if (titlePresets.length > 0) {
                  setTitleDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                const nextVal = e.target.value;
                setTitle(nextVal);
                applyTitlePresetIfMatched(nextVal);
                if (titlePresets.length > 0) {
                  setTitleDropdownOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && visibleTitlePresets.length > 0) {
                  e.preventDefault();
                  setCategoryDropdownOpen(false);
                  setTitleDropdownOpen(true);
                  setHighlightedPresetIdx((prev) =>
                    prev < visibleTitlePresets.length - 1 ? prev + 1 : 0
                  );
                } else if (
                  e.key === "ArrowUp" &&
                  visibleTitlePresets.length > 0
                ) {
                  e.preventDefault();
                  setCategoryDropdownOpen(false);
                  setTitleDropdownOpen(true);
                  setHighlightedPresetIdx((prev) =>
                    prev > 0 ? prev - 1 : visibleTitlePresets.length - 1
                  );
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (
                    titleDropdownOpen &&
                    visibleTitlePresets[highlightedPresetIdx]
                  ) {
                    selectTitlePreset(
                      visibleTitlePresets[highlightedPresetIdx],
                      true
                    );
                    return;
                  }
                  const matched = presetByTitleMap.get(
                    title.trim().toLowerCase()
                  );
                  if (matched?.urduTitle) {
                    setUrduTitle(matched.urduTitle);
                    if (matched.category && !categoryManuallyEdited) {
                      setCategory(matched.category);
                    }
                    setTitleDropdownOpen(false);
                    amountInputRef.current?.focus();
                  } else {
                    setTitleDropdownOpen(false);
                    urduTitleInputRef.current?.focus();
                  }
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (titleDropdownOpen) {
                    setTitleDropdownOpen(false);
                  } else {
                    handleClearAddForm();
                  }
                }
              }}
              style={inputStyle}
              className="w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
            />

            {titleDropdownOpen && visibleTitlePresets.length > 0 && (
              <div
                role="listbox"
                aria-label="Saved expense titles"
                style={{
                  backgroundColor: "var(--sbt-card-bg)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="z-30 mt-1 left-0 right-0 absolute shadow-xl max-h-56 overflow-y-auto py-1"
              >
                {visibleTitlePresets.map((preset, idx) => {
                  const isHighlighted = idx === highlightedPresetIdx;
                  return (
                    <button
                      key={preset.title}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setHighlightedPresetIdx(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectTitlePreset(preset, true);
                      }}
                      className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                        isHighlighted
                          ? "bg-cyan-500/15 text-cyan-200"
                          : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">
                          {preset.title}
                        </div>
                        <div
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="text-[10px] truncate"
                        >
                          {preset.category}
                        </div>
                      </div>
                      <span
                        dir="rtl"
                        className="font-urdu text-xs font-bold text-cyan-300 shrink-0"
                      >
                        {preset.urduTitle || "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <input
            ref={urduTitleInputRef}
            type="text"
            dir="rtl"
            aria-label="Expense Urdu Title"
            placeholder="اردو نام"
            value={urduTitle}
            disabled={locked}
            onChange={(e) => {
              setUrduManuallyEdited(true);
              setUrduTitle(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                categoryInputRef.current?.focus();
              } else if (e.key === "Escape") {
                e.preventDefault();
                handleClearAddForm();
              }
            }}
            style={inputStyle}
            className="font-urdu h-8 px-2.5 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
          />

          <div ref={categoryFieldWrapperRef} className="relative">
            <input
              ref={categoryInputRef}
              type="text"
              autoComplete="off"
              aria-label="Expense Category"
              placeholder="Category"
              value={category}
              disabled={locked}
              onFocus={() => {
                setTitleDropdownOpen(false);
                if (categoryPresets.length > 0) {
                  setCategoryDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                setCategoryManuallyEdited(true);
                setCategory(e.target.value);
                if (categoryPresets.length > 0) {
                  setCategoryDropdownOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "ArrowDown" &&
                  visibleCategoryPresets.length > 0
                ) {
                  e.preventDefault();
                  setTitleDropdownOpen(false);
                  setCategoryDropdownOpen(true);
                  setHighlightedCategoryIdx((prev) =>
                    prev < visibleCategoryPresets.length - 1 ? prev + 1 : 0
                  );
                } else if (
                  e.key === "ArrowUp" &&
                  visibleCategoryPresets.length > 0
                ) {
                  e.preventDefault();
                  setTitleDropdownOpen(false);
                  setCategoryDropdownOpen(true);
                  setHighlightedCategoryIdx((prev) =>
                    prev > 0 ? prev - 1 : visibleCategoryPresets.length - 1
                  );
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (
                    categoryDropdownOpen &&
                    visibleCategoryPresets[highlightedCategoryIdx]
                  ) {
                    selectCategoryPreset(
                      visibleCategoryPresets[highlightedCategoryIdx],
                      true
                    );
                    return;
                  }
                  setCategoryDropdownOpen(false);
                  amountInputRef.current?.focus();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (categoryDropdownOpen) {
                    setCategoryDropdownOpen(false);
                  } else {
                    handleClearAddForm();
                  }
                }
              }}
              style={inputStyle}
              className="w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
            />

            {categoryDropdownOpen && visibleCategoryPresets.length > 0 && (
              <div
                role="listbox"
                aria-label="Saved expense categories"
                style={{
                  backgroundColor: "var(--sbt-card-bg)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="z-30 mt-1 left-0 right-0 absolute shadow-xl max-h-56 overflow-y-auto py-1"
              >
                {visibleCategoryPresets.map((preset, idx) => {
                  const isHighlighted = idx === highlightedCategoryIdx;
                  return (
                    <button
                      key={preset.category}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseEnter={() => setHighlightedCategoryIdx(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectCategoryPreset(preset, true);
                      }}
                      className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                        isHighlighted
                          ? "bg-cyan-500/15 text-cyan-200"
                          : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">
                          {preset.category}
                        </div>
                        {preset.urduHint && (
                          <div
                            dir="rtl"
                            style={{ color: "var(--sbt-text-muted)" }}
                            className="font-urdu text-[10px] truncate"
                          >
                            {preset.urduHint}
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-[10px] font-bold text-cyan-300 shrink-0 tabular-nums">
                        {preset.entryCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <datalist id="sbt-expense-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>

          <input
            ref={amountInputRef}
            type="number"
            min={0}
            step="any"
            aria-label="Expense Amount"
            placeholder={`Amount (${currencySymbol}) *`}
            value={amount}
            disabled={locked}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                noteInputRef.current?.focus();
              } else if (e.key === "Escape") {
                e.preventDefault();
                handleClearAddForm();
              }
            }}
            style={inputStyle}
            className="h-8 px-2.5 text-xs font-mono tabular-nums outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />

          <div className="[&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
            <SelectInput
              aria-label="Payment Mode"
              value={paymentMode}
              disabled={locked}
              onChange={(e) => setPaymentMode(e.target.value as PaymentModeKey)}
              options={PAYMENT_MODE_OPTIONS}
            />
          </div>

          <div className="[&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
            <SelectInput
              aria-label="Warehouse"
              value={warehouseId}
              disabled={locked}
              onChange={(e) => setWarehouseId(e.target.value)}
              options={
                activeWarehouses.length > 0
                  ? activeWarehouses.map((w) => ({
                      value: w.id,
                      label: w.name || w.code,
                    }))
                  : [{ value: "wh-lhr-1", label: "Lahore Central Hub" }]
              }
            />
          </div>

          <input
            ref={noteInputRef}
            type="text"
            aria-label="Remarks or Note"
            placeholder="Remarks / Note"
            value={note}
            disabled={locked}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddExpense();
              } else if (e.key === "Escape") {
                e.preventDefault();
                handleClearAddForm();
              }
            }}
            style={inputStyle}
            className="h-8 px-2.5 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
          />

          <ActionButton
            variant="primary"
            disabled={locked}
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={handleAddExpense}
            className="h-8 px-3 text-xs justify-center"
          >
            <span>Add Expense</span>
          </ActionButton>
        </div>

        <div
          style={{ color: "var(--sbt-text-muted)" }}
          className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono px-0.5"
        >
          <span>
            Saved title &amp; category lists · ↑↓ Enter select · Enter on
            Remarks: Save
          </span>
          <span>
            / Search · Esc Reset filters · ↑↓ Row select · Enter Edit · Del
            Remove
          </span>
        </div>
      </div>

      {/* Filter, Period & Search Toolbar (Single Row) */}
      <div
        style={surfaceStyle}
        className="px-3 py-1.5 flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <div className="relative w-44 shrink-0">
            <Search
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Search expenses"
              placeholder="Search expense, note..."
              value={search}
              disabled={locked}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  if (search) {
                    setSearch("");
                  } else {
                    e.currentTarget.blur();
                  }
                }
              }}
              style={inputStyle}
              className="w-full h-8 pl-7 pr-6 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear expense search"
                onClick={() => {
                  setSearch("");
                  searchInputRef.current?.focus();
                }}
                className="right-1.5 top-1/2 -translate-y-1/2 absolute p-0.5 rounded opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Filter className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <div className="w-32 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
              <SelectInput
                aria-label="Filter by category"
                value={categoryFilter}
                disabled={locked}
                onChange={(e) => setCategoryFilter(e.target.value)}
                options={[
                  { value: "ALL", label: "All Categories" },
                  ...categories.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>
          </div>

          <div className="w-32 shrink-0 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
            <SelectInput
              aria-label="Filter by payment mode"
              value={paymentModeFilter}
              disabled={locked}
              onChange={(e) => setPaymentModeFilter(e.target.value)}
              options={[
                { value: "ALL", label: "All Modes" },
                ...PAYMENT_MODE_OPTIONS,
              ]}
            />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <CalendarDays className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <div className="w-24 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
              <SelectInput
                aria-label="Filter by period"
                value={periodMode}
                disabled={locked}
                onChange={(e) =>
                  setPeriodMode(e.target.value as ExpensePeriodMode)
                }
                options={[
                  { value: "ALL_TIME", label: "All Time" },
                  { value: "MONTHLY", label: "Monthly" },
                  { value: "YEARLY", label: "Yearly" },
                  { value: "CUSTOM", label: "Custom" },
                ]}
              />
            </div>

            {periodMode === "MONTHLY" && (
              <div className="w-28 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <SelectInput
                  aria-label="Select month"
                  value={selectedMonth}
                  disabled={locked}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  options={monthOptions}
                />
              </div>
            )}

            {periodMode === "YEARLY" && (
              <div className="w-20 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <SelectInput
                  aria-label="Select year"
                  value={selectedYear}
                  disabled={locked}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  options={yearOptions}
                />
              </div>
            )}

            {periodMode === "CUSTOM" && (
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="date"
                  aria-label="From Date"
                  value={fromDate}
                  disabled={locked}
                  onChange={(e) => setFromDate(e.target.value)}
                  style={inputStyle}
                  className="h-8 px-1.5 text-[11px] font-mono outline-none focus:border-cyan-400"
                />
                <input
                  type="date"
                  aria-label="To Date"
                  value={toDate}
                  disabled={locked}
                  onChange={(e) => setToDate(e.target.value)}
                  style={inputStyle}
                  className="h-8 px-1.5 text-[11px] font-mono outline-none focus:border-cyan-400"
                />
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <ActionButton
              variant="secondary"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                handleResetFilters();
                searchInputRef.current?.focus();
              }}
              className="h-8 px-2 text-xs shrink-0"
            >
              <span>Reset</span>
            </ActionButton>
          )}
        </div>

        <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/25 font-mono text-[10px] font-bold tabular-nums text-cyan-300 whitespace-nowrap shrink-0">
          {filteredExpenses.length} / {expenses.length} Entries
        </span>
      </div>

      {/* Ledger Table */}
      <div
        style={surfaceStyle}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-auto flex flex-col">
          <table className="w-full text-left border-collapse text-xs">
            <thead
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                borderBottom: "1px solid var(--sbt-border)",
                color: "var(--sbt-text-muted)",
              }}
              className="sticky top-0 z-10"
            >
              <tr>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("DATE")}
                    className="inline-flex items-center uppercase cursor-pointer hover:text-cyan-300"
                  >
                    <span>Date</span>
                    {renderSortIcon("DATE")}
                  </button>
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("TITLE")}
                    className="inline-flex items-center uppercase cursor-pointer hover:text-cyan-300"
                  >
                    <span>Expense &amp; Remarks</span>
                    {renderSortIcon("TITLE")}
                  </button>
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-center whitespace-nowrap">
                  اردو
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("CATEGORY")}
                    className="inline-flex items-center uppercase cursor-pointer hover:text-cyan-300"
                  >
                    <span>Category</span>
                    {renderSortIcon("CATEGORY")}
                  </button>
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                  Warehouse
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-center whitespace-nowrap">
                  Mode
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("AMOUNT")}
                    className="inline-flex items-center justify-end uppercase cursor-pointer hover:text-cyan-300"
                  >
                    <span>Amount</span>
                    {renderSortIcon("AMOUNT")}
                  </button>
                </th>
                <th className="py-2 px-3 text-[10px] font-bold uppercase tracking-wider text-right whitespace-nowrap w-[1%]">
                  Action
                </th>
              </tr>
            </thead>
            {filteredExpenses.length > 0 && (
              <tbody className="divide-y divide-slate-800/70">
                {filteredExpenses.map((exp, idx) => {
                  const isSelected = selectedRowId === exp.id;
                  return (
                    <tr
                      key={exp.id}
                      ref={(el) => {
                        rowRefs.current[exp.id] = el;
                      }}
                      tabIndex={locked ? -1 : 0}
                      onClick={() => {
                        if (locked) return;
                        setSelectedRowId(exp.id);
                      }}
                      onDoubleClick={() => {
                        if (locked) return;
                        openEditModalForRecord(exp);
                      }}
                      onKeyDown={(e) => {
                        if (locked) return;
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          const nextRow = filteredExpenses[idx + 1];
                          if (nextRow) {
                            setSelectedRowId(nextRow.id);
                            const nextEl = rowRefs.current[nextRow.id];
                            nextEl?.focus();
                            nextEl?.scrollIntoView({ block: "nearest" });
                          }
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          const prevRow = filteredExpenses[idx - 1];
                          if (prevRow) {
                            setSelectedRowId(prevRow.id);
                            const prevEl = rowRefs.current[prevRow.id];
                            prevEl?.focus();
                            prevEl?.scrollIntoView({ block: "nearest" });
                          }
                        } else if (e.key === "Enter") {
                          e.preventDefault();
                          openEditModalForRecord(exp);
                        } else if (e.key === "Delete" || e.key === "Backspace") {
                          e.preventDefault();
                          openDeleteModalForRecord(exp);
                        }
                      }}
                      className={`transition-colors focus:outline-none cursor-pointer ${
                        isSelected
                          ? "bg-cyan-500/12 ring-1 ring-inset ring-cyan-400/25"
                          : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-1.5 px-3 text-[11px] font-mono tabular-nums whitespace-nowrap"
                      >
                        {formatExpenseDisplayDate(exp.dateIso)}
                      </td>
                      <td className="py-1.5 px-3">
                        <div className="font-semibold truncate">{exp.title}</div>
                        {exp.note && (
                          <div
                            style={{ color: "var(--sbt-text-muted)" }}
                            className="text-[11px] truncate"
                          >
                            {exp.note}
                          </div>
                        )}
                      </td>
                      <td
                        dir="rtl"
                        className="font-urdu py-1.5 px-3 text-center text-sm font-bold whitespace-nowrap"
                      >
                        {exp.urduTitle || "—"}
                      </td>
                      <td className="py-1.5 px-3 whitespace-nowrap">
                        <span
                          style={inputStyle}
                          className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {exp.category || "General"}
                        </span>
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-1.5 px-3 text-[11px] whitespace-nowrap"
                      >
                        {warehouseNameMap[exp.warehouseId] || exp.warehouseId}
                      </td>
                      <td className="py-1.5 px-3 text-center whitespace-nowrap">
                        <span
                          style={inputStyle}
                          className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {formatExpensePaymentMode(exp.paymentMode)}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {currencySymbol}{" "}
                        {Number(exp.amount || 0).toLocaleString("en-PK")}
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="py-1.5 px-3 text-right whitespace-nowrap w-[1%]"
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openEditModalForRecord(exp)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-[10px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                            aria-label={`Edit ${exp.title}`}
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openDeleteModalForRecord(exp)}
                            style={{ color: "var(--sbt-danger)" }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-[10px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                            aria-label={`Delete ${exp.title}`}
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>

          {filteredExpenses.length === 0 && (
            <div className="flex-1 min-h-0 px-4 flex flex-col items-center justify-center text-center">
              <div
                style={inputStyle}
                className="px-6 py-4 max-w-sm w-full flex flex-col items-center gap-1.5 shadow-sm"
              >
                <div className="h-8 w-8 rounded-full bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center text-cyan-400">
                  <Receipt className="h-4 w-4" />
                </div>
                <div className="text-xs font-bold">
                  {hasActiveFilters
                    ? "No matching expenses found"
                    : "No expense entries found"}
                </div>
                <p
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[11px] leading-relaxed"
                >
                  {hasActiveFilters
                    ? "Try clearing your search, period, or category filter."
                    : "Record daily operational expenses using the entry bar above."}
                </p>
                {hasActiveFilters && (
                  <div className="pt-1">
                    <ActionButton
                      variant="secondary"
                      icon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={handleResetFilters}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      <span>Reset Filters</span>
                    </ActionButton>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Ledger Footer */}
        <div
          style={{
            backgroundColor: "var(--sbt-subtle-bg)",
            borderTop: "1px solid var(--sbt-border)",
            color: "var(--sbt-text-muted)",
          }}
          className="px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
        >
          <span className="font-mono tabular-nums">
            Showing {filteredExpenses.length} of {expenses.length} expense
            records
          </span>
          <div className="flex items-center gap-3 font-mono tabular-nums">
            {filteredExpenses.length > 0 && (
              <span>
                Avg: {currencySymbol}{" "}
                {filteredTotals.averageExpenseAmount.toLocaleString("en-PK")}
              </span>
            )}
            <span className="font-semibold text-cyan-300">
              Total Shown: {currencySymbol}{" "}
              {filteredTotals.filteredTotalAmount.toLocaleString("en-PK")}
            </span>
          </div>
        </div>
      </div>

      {/* Edit Expense Modal */}
      <ModalDialog
        open={Boolean(editingExpense)}
        onClose={() => {
          setEditError(null);
          setEditingExpense(null);
        }}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => {
                setEditError(null);
                setEditingExpense(null);
              }}
            >
              <span>Cancel</span>
            </ActionButton>
            <ActionButton
              variant="primary"
              disabled={locked}
              onClick={handleSaveEditExpense}
            >
              <span>Save Changes</span>
            </ActionButton>
          </div>
        }
      >
        {editingExpense && (
          <div
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const target = e.target as HTMLElement | null;
                if (target?.tagName === "SELECT") return;
                e.preventDefault();
                handleSaveEditExpense();
              }
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="text-sm font-bold text-cyan-300">
              Edit Expense Entry
            </div>

            {editError && (
              <div
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.12)",
                  border: "1px solid var(--sbt-danger)",
                  color: "var(--sbt-danger)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="px-2.5 py-1.5 text-[11px] font-semibold"
              >
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Expense Title *
                </label>
                <input
                  type="text"
                  value={editingExpense.title}
                  onChange={(e) => {
                    setEditError(null);
                    setEditingExpense({
                      ...editingExpense,
                      title: e.target.value,
                    });
                  }}
                  style={inputStyle}
                  className="w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Urdu Name
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={editingExpense.urduTitle}
                  onChange={(e) => {
                    setEditError(null);
                    setEditingExpense({
                      ...editingExpense,
                      urduTitle: e.target.value,
                    });
                  }}
                  style={inputStyle}
                  className="font-urdu w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Category
                </label>
                <input
                  type="text"
                  list="sbt-expense-categories"
                  value={editingExpense.category}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      category: e.target.value,
                    })
                  }
                  style={inputStyle}
                  className="w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Amount ({currencySymbol}) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={editingExpense.amount}
                  onChange={(e) => {
                    setEditError(null);
                    setEditingExpense({
                      ...editingExpense,
                      amount: e.target.value,
                    });
                  }}
                  style={inputStyle}
                  className="w-full h-8 px-2.5 text-xs font-mono tabular-nums outline-none focus:border-cyan-400 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="space-y-1 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Mode
                </label>
                <SelectInput
                  value={editingExpense.paymentMode}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      paymentMode: e.target.value as PaymentModeKey,
                    })
                  }
                  options={PAYMENT_MODE_OPTIONS}
                />
              </div>

              <div className="space-y-1 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Warehouse
                </label>
                <SelectInput
                  value={editingExpense.warehouseId}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      warehouseId: e.target.value,
                    })
                  }
                  options={
                    activeWarehouses.length > 0
                      ? activeWarehouses.map((w) => ({
                          value: w.id,
                          label: w.name || w.code,
                        }))
                      : [{ value: "wh-lhr-1", label: "Lahore Central Hub" }]
                  }
                />
              </div>

              <div className="space-y-1">
                <label
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-bold uppercase"
                >
                  Date
                </label>
                <input
                  type="date"
                  value={editingExpense.dateInput}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      dateInput: e.target.value,
                    })
                  }
                  style={inputStyle}
                  className="w-full h-8 px-2 text-xs font-mono outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-bold uppercase"
              >
                Remarks / Note
              </label>
              <input
                type="text"
                value={editingExpense.note}
                onChange={(e) =>
                  setEditingExpense({ ...editingExpense, note: e.target.value })
                }
                style={inputStyle}
                className="w-full h-8 px-2.5 text-xs outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Delete Confirmation Modal */}
      <ModalDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setPendingDelete(null)}
            >
              <span>Cancel</span>
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={locked}
              onClick={handleConfirmDelete}
            >
              <span>Delete Expense</span>
            </ActionButton>
          </div>
        }
      >
        {pendingDelete && (
          <div
            onKeyDown={(e) => {
              if (e.key === "Enter" && !locked) {
                e.preventDefault();
                handleConfirmDelete();
              }
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="text-sm font-bold text-rose-400">
              Delete Expense Entry?
            </div>
            <p className="opacity-90 leading-relaxed">
              Kya aap is expense entry ko permanently hatana chahte hain?
            </p>
            <div
              style={inputStyle}
              className="p-2.5 space-y-1 text-[11px] font-mono"
            >
              <div className="font-sans text-xs font-bold">
                {pendingDelete.title}
                {pendingDelete.urduTitle ? ` · ${pendingDelete.urduTitle}` : ""}
              </div>
              <div style={{ color: "var(--sbt-text-muted)" }}>
                Category: {pendingDelete.category} ·{" "}
                {pendingDelete.warehouseLabel}
              </div>
              <div className="font-bold text-rose-400 tabular-nums">
                Amount: {currencySymbol}{" "}
                {pendingDelete.amount.toLocaleString("en-PK")}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};