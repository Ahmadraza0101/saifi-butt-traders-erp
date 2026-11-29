"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Eye,
  FileText,
  Filter,
  Hash,
  Lock,
  Package,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { ActionButton, ModalDialog, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import {
  getAvailablePaymentModes,
  SavedInvoiceRecord,
} from "@/modules/new-invoice/NewInvoice.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  buildOrderReturnPayload,
  buildSearchSuggestions,
  buildWarehouseNameMap,
  computeOverallBusinessPeriodSummary,
  computePaginationMeta,
  computeSavedCustomerStats,
  DateRangeFilter,
  deleteInvoiceById,
  executeOrderReturnDispatch,
  extractAvailableMonthsAndYears,
  extractDueAmount,
  extractGrandTotal,
  extractPaidAmount,
  filterAndSortIndexedInvoices,
  formatInvoiceDate,
  formatPaymentModeLabel,
  getCurrentMonthKey,
  getCurrentYearKey,
  getHistoryChipStyle,
  getHistoryInputStyle,
  getHistoryPanelStyle,
  IndexedInvoice,
  indexInvoices,
  loadPersistedInvoices,
  OrderReturnDeletePayload,
  OverallBusinessPeriodMode,
  paginateIndexedInvoices,
  persistInvoices,
  resolveActiveCustomerDetail,
  ReturnedOrderStockItem,
  SavedInvoiceSuggestion,
  SortDirection,
  SortField,
  syncInvoicePrintStage,
  triggerThermalInvoicePrint,
} from "./InvoiceHistory.logic";

export type { OrderReturnDeletePayload, ReturnedOrderStockItem };

interface InvoiceHistoryUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  selectedWarehouseId?: string;
  onInvoicesChange?: (nextInvoices: SavedInvoiceRecord[]) => void;
  onReturnOrderAndDeleteInvoice?: (
    payload: OrderReturnDeletePayload
  ) => void | Promise<void>;
}

export const InvoiceHistoryUi: React.FC<InvoiceHistoryUiProps> = ({
  settings,
  invoices: externalInvoices,
  selectedWarehouseId = "ALL",
  onInvoicesChange,
  onReturnOrderAndDeleteInvoice,
}) => {
  const [localInvoices, setLocalInvoices] = useState<SavedInvoiceRecord[]>(() =>
    externalInvoices && externalInvoices.length > 0
      ? externalInvoices
      : loadPersistedInvoices()
  );

  useEffect(() => {
    if (externalInvoices) {
      setLocalInvoices(externalInvoices);
    }
  }, [externalInvoices]);

  const invoices = externalInvoices ?? localInvoices;
  const locked = isPaidServiceLocked(settings);
  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const availablePaymentModes = useMemo(
    () => getAvailablePaymentModes(settings),
    [settings]
  );

  const [overallPeriodMode, setOverallPeriodMode] =
    useState<OverallBusinessPeriodMode>("ALL_TIME");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getCurrentMonthKey()
  );
  const [selectedYearKey, setSelectedYearKey] = useState<string>(() =>
    getCurrentYearKey()
  );

  const [search, setSearch] = useState<string>("");
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] =
    useState<boolean>(false);
  const [highlightedSuggestionIndex, setHighlightedSuggestionIndex] =
    useState<number>(0);
  const [paymentModeFilter, setPaymentModeFilter] = useState<
    "ALL" | PaymentModeKey
  >("ALL");
  const [dateRangeFilter, setDateRangeFilter] =
    useState<DateRangeFilter>("ALL");
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string>("ALL");
  const [sortField, setSortField] = useState<SortField>("DATE");
  const [sortDirection, setSortDirection] = useState<SortDirection>("DESC");
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] =
    useState<SavedInvoiceRecord | null>(null);
  const [pendingDeleteInvoice, setPendingDeleteInvoice] =
    useState<SavedInvoiceRecord | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    paymentModeFilter !== "ALL" ||
    dateRangeFilter !== "ALL" ||
    selectedCustomerKey !== "ALL";

  const hasCustomSort = sortField !== "DATE" || sortDirection !== "DESC";

  const handleResetFilters = useCallback(() => {
    setSearch("");
    setPaymentModeFilter("ALL");
    setDateRangeFilter("ALL");
    setSelectedCustomerKey("ALL");
    setCurrentPage(1);
    setIsSearchDropdownOpen(false);
  }, []);

  const handleResetSort = useCallback(() => {
    setSortField("DATE");
    setSortDirection("DESC");
    setCurrentPage(1);
  }, []);

  const handleToggleSort = useCallback((field: SortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prevDir) => (prevDir === "DESC" ? "ASC" : "DESC"));
        return prevField;
      }
      setSortDirection("DESC");
      return field;
    });
    setCurrentPage(1);
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    paymentModeFilter,
    dateRangeFilter,
    selectedCustomerKey,
    selectedWarehouseId,
    pageSize,
  ]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (!isSearchDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isSearchDropdownOpen]);

  const activePrintInvoice = useMemo(() => {
    if (previewInvoice) return previewInvoice;
    if (selectedRowId) {
      return invoices.find((inv) => inv.id === selectedRowId) || null;
    }
    return null;
  }, [previewInvoice, selectedRowId, invoices]);

  useEffect(() => {
    syncInvoicePrintStage(activePrintInvoice, settings);
    return () => {
      syncInvoicePrintStage(null, settings);
    };
  }, [activePrintInvoice, settings]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        if (activePrintInvoice) {
          syncInvoicePrintStage(activePrintInvoice, settings);
        }
        return;
      }

      if (locked) return;
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (
        e.key === "/" &&
        !isTypingField &&
        !previewInvoice &&
        !pendingDeleteInvoice
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (
        e.key === "Escape" &&
        !isTypingField &&
        !previewInvoice &&
        !pendingDeleteInvoice &&
        (hasActiveFilters || hasCustomSort)
      ) {
        e.preventDefault();
        handleResetFilters();
        handleResetSort();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [
    locked,
    previewInvoice,
    pendingDeleteInvoice,
    hasActiveFilters,
    hasCustomSort,
    handleResetFilters,
    handleResetSort,
    activePrintInvoice,
    settings,
  ]);

  const warehouseNameMap = useMemo(
    () => buildWarehouseNameMap(settings.warehouses),
    [settings.warehouses]
  );

  const commitInvoices = useCallback(
    (next: SavedInvoiceRecord[]) => {
      if (!externalInvoices) {
        setLocalInvoices(next);
      }
      persistInvoices(next);
      onInvoicesChange?.(next);
    },
    [externalInvoices, onInvoicesChange]
  );

  const indexedInvoices = useMemo<IndexedInvoice[]>(
    () => indexInvoices(invoices),
    [invoices]
  );

  const availablePeriods = useMemo(
    () => extractAvailableMonthsAndYears(indexedInvoices, selectedWarehouseId),
    [indexedInvoices, selectedWarehouseId]
  );

  const overallKpiSummary = useMemo(
    () =>
      computeOverallBusinessPeriodSummary({
        indexedInvoices,
        selectedWarehouseId,
        mode: overallPeriodMode,
        selectedMonthKey,
        selectedYearKey,
      }),
    [
      indexedInvoices,
      selectedWarehouseId,
      overallPeriodMode,
      selectedMonthKey,
      selectedYearKey,
    ]
  );

  const savedCustomerStats = useMemo(
    () =>
      computeSavedCustomerStats(
        indexedInvoices,
        selectedWarehouseId,
        dateRangeFilter
      ),
    [indexedInvoices, selectedWarehouseId, dateRangeFilter]
  );

  const searchSuggestions = useMemo(
    () => buildSearchSuggestions(savedCustomerStats, search, 8),
    [savedCustomerStats, search]
  );

  useEffect(() => {
    setHighlightedSuggestionIndex(0);
  }, [searchSuggestions.length, search]);

  const activeCustomerDetail = useMemo(
    () =>
      resolveActiveCustomerDetail(
        savedCustomerStats,
        selectedCustomerKey,
        search
      ),
    [savedCustomerStats, selectedCustomerKey, search]
  );

  const filteredIndexedInvoices = useMemo<IndexedInvoice[]>(
    () =>
      filterAndSortIndexedInvoices({
        indexedInvoices,
        search,
        paymentModeFilter,
        selectedWarehouseId,
        dateRangeFilter,
        selectedCustomerKey,
        sortField,
        sortDirection,
      }),
    [
      indexedInvoices,
      search,
      paymentModeFilter,
      selectedWarehouseId,
      dateRangeFilter,
      selectedCustomerKey,
      sortField,
      sortDirection,
    ]
  );

  const { safePageSize, totalPages, safePage, rangeStart, rangeEnd } =
    computePaginationMeta(
      filteredIndexedInvoices.length,
      currentPage,
      pageSize
    );

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedInvoices = useMemo<IndexedInvoice[]>(
    () =>
      paginateIndexedInvoices(filteredIndexedInvoices, safePage, safePageSize),
    [filteredIndexedInvoices, safePage, safePageSize]
  );

  const pendingReturnPreview = useMemo(() => {
    if (!pendingDeleteInvoice) return null;
    const fallbackWh =
      selectedWarehouseId && selectedWarehouseId !== "ALL"
        ? selectedWarehouseId
        : settings.warehouses?.[0]?.id || "wh-main";
    return buildOrderReturnPayload(pendingDeleteInvoice, fallbackWh);
  }, [pendingDeleteInvoice, selectedWarehouseId, settings.warehouses]);

  const handleSelectSuggestion = (item: SavedInvoiceSuggestion) => {
    setSearch(item.customerName);
    setSelectedCustomerKey(item.key);
    setIsSearchDropdownOpen(false);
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

  const cleanupDeletedInvoiceUi = (target: SavedInvoiceRecord) => {
    if (previewInvoice?.id === target.id) {
      setPreviewInvoice(null);
    }
    if (selectedRowId === target.id) {
      setSelectedRowId(null);
    }
    setPendingDeleteInvoice(null);
  };

  const handleConfirmDeleteOnly = () => {
    if (!pendingDeleteInvoice) return;
    if (blockIfLocked("delete invoices")) return;

    const target = pendingDeleteInvoice;
    const next = deleteInvoiceById(invoices, target.id);
    commitInvoices(next);
    cleanupDeletedInvoiceUi(target);
    setFeedback({
      type: "success",
      message: `Invoice #${target.invoiceNumber} removed from history (stock & previous balance unchanged).`,
    });
  };

  const handleConfirmReturnStockAndDelete = async () => {
    if (!pendingDeleteInvoice || !pendingReturnPreview) return;
    if (blockIfLocked("return order stock and delete invoices")) return;

    const target = pendingDeleteInvoice;
    const returnPayload = pendingReturnPreview;

    await executeOrderReturnDispatch(
      returnPayload,
      onReturnOrderAndDeleteInvoice
    );

    const next = deleteInvoiceById(invoices, target.id);
    commitInvoices(next);
    cleanupDeletedInvoiceUi(target);
    setFeedback({
      type: "success",
      message: `Invoice #${target.invoiceNumber} deleted & its ${returnPayload.items.length} item line(s) returned to stock.`,
    });
  };

  const handlePrintThermalInvoice = (inv: SavedInvoiceRecord) => {
    if (blockIfLocked("print invoices")) return;
    setSelectedRowId(inv.id);
    const opened = triggerThermalInvoicePrint(inv, settings);
    if (!opened) {
      setFeedback({
        type: "error",
        message: "80mm thermal print frame could not be opened.",
      });
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-2.5 w-2.5 opacity-55 shrink-0" />;
    }
    return sortDirection === "ASC" ? (
      <ArrowUp className="h-2.5 w-2.5 text-cyan-300 shrink-0" />
    ) : (
      <ArrowDown className="h-2.5 w-2.5 text-cyan-300 shrink-0" />
    );
  };

  const panelStyle = getHistoryPanelStyle();
  const chipStyle = getHistoryChipStyle();
  const inputStyle = getHistoryInputStyle();

  return (
    <div className="invoice-history-ui h-full w-full flex flex-col gap-2.5 overflow-visible text-slate-100 select-text">
      <style jsx global>{`
        .sbt-history-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.35) rgba(9, 15, 29, 0.7);
        }
        .sbt-history-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .sbt-history-scroll::-webkit-scrollbar-track {
          background: rgba(9, 15, 29, 0.75);
          border-radius: 9999px;
        }
        .sbt-history-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            180deg,
            rgba(34, 211, 238, 0.45) 0%,
            rgba(16, 185, 129, 0.35) 100%
          );
          border-radius: 9999px;
          border: 1px solid rgba(56, 189, 248, 0.25);
        }
      `}</style>

      {locked && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs shrink-0">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Invoice history actions are locked until renewal."}
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-xs shrink-0 ${
            feedback.type === "error"
              ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
              : "bg-emerald-500/15 border-emerald-400/40 text-emerald-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="font-semibold">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Summary & Filter Panel */}
      <div
        style={panelStyle}
        className="relative z-20 overflow-visible shrink-0 shadow-lg"
      >
        <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-sky-500 to-emerald-400 rounded-t-xl" />

        {/* 6 KPI Cards driven by Overall Business Period */}
        <div
          style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.14)" }}
          className="p-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
        >
          <div
            style={chipStyle}
            className="px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Billed ({overallKpiSummary.periodLabel})
              </div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums text-slate-100 truncate">
                {currencySymbol}{" "}
                {overallKpiSummary.billedAmount.toLocaleString()}
              </div>
            </div>
            <Coins className="h-3.5 w-3.5 text-cyan-400/80 shrink-0" />
          </div>

          <div
            className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-1.5 min-w-0 ${
              overallKpiSummary.realizedProfit >= 0
                ? "bg-emerald-500/10 border-emerald-400/35"
                : "bg-rose-500/12 border-rose-400/40"
            }`}
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-300 truncate">
                Profit ({overallKpiSummary.profitMarginPct}%)
              </div>
              <div
                className={`mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums truncate ${
                  overallKpiSummary.realizedProfit >= 0
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {currencySymbol}{" "}
                {overallKpiSummary.realizedProfit.toLocaleString()}
              </div>
            </div>
            <TrendingUp
              className={`h-3.5 w-3.5 shrink-0 ${
                overallKpiSummary.realizedProfit >= 0
                  ? "text-emerald-400"
                  : "text-rose-400"
              }`}
            />
          </div>

          <div
            style={chipStyle}
            className="px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Invoices
              </div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums text-cyan-300 truncate">
                {overallKpiSummary.invoiceCount.toLocaleString()}
              </div>
            </div>
            <ReceiptText className="h-3.5 w-3.5 text-sky-400/80 shrink-0" />
          </div>

          <div
            style={chipStyle}
            className="px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Items Sold
              </div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums text-cyan-300 truncate">
                {overallKpiSummary.itemsSold.toLocaleString()}
              </div>
            </div>
            <Hash className="h-3.5 w-3.5 text-cyan-400/80 shrink-0" />
          </div>

          <div
            style={chipStyle}
            className="px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Qty Sold
              </div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums text-slate-100 truncate">
                {overallKpiSummary.qtySold.toLocaleString()}
              </div>
            </div>
            <Package className="h-3.5 w-3.5 text-amber-400/80 shrink-0" />
          </div>

          <div
            style={chipStyle}
            className="px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
          >
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 truncate">
                Tax & Charges
              </div>
              <div className="mt-0.5 font-mono text-xs sm:text-sm font-extrabold tabular-nums text-slate-200 truncate">
                {currencySymbol}{" "}
                {overallKpiSummary.taxAndCharges.toLocaleString()}
              </div>
            </div>
            <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </div>
        </div>

        {/* Unified Action Row */}
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 overflow-visible">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 overflow-visible">
            <div
              ref={searchBoxRef}
              className="relative flex-1 min-w-[210px] max-w-xs overflow-visible"
            >
              <Search className="h-3.5 w-3.5 text-slate-400 left-2.5 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                role="combobox"
                aria-expanded={
                  isSearchDropdownOpen && searchSuggestions.length > 0
                }
                aria-label="Search saved invoices, customer, or item"
                placeholder="Search customer, phone, invoice #, or item..."
                value={search}
                disabled={locked}
                onFocus={() => setIsSearchDropdownOpen(true)}
                onBlur={(e) => {
                  const nextFocused = e.relatedTarget as Node | null;
                  if (
                    !nextFocused ||
                    !searchBoxRef.current?.contains(nextFocused)
                  ) {
                    setIsSearchDropdownOpen(false);
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (selectedCustomerKey !== "ALL") {
                    setSelectedCustomerKey("ALL");
                  }
                  setIsSearchDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    if (searchSuggestions.length === 0) return;
                    e.preventDefault();
                    if (!isSearchDropdownOpen) {
                      setIsSearchDropdownOpen(true);
                      return;
                    }
                    setHighlightedSuggestionIndex((prev) =>
                      prev + 1 >= searchSuggestions.length ? 0 : prev + 1
                    );
                  } else if (e.key === "ArrowUp") {
                    if (searchSuggestions.length === 0) return;
                    e.preventDefault();
                    if (!isSearchDropdownOpen) {
                      setIsSearchDropdownOpen(true);
                      return;
                    }
                    setHighlightedSuggestionIndex((prev) =>
                      prev - 1 < 0 ? searchSuggestions.length - 1 : prev - 1
                    );
                  } else if (e.key === "Enter") {
                    if (
                      isSearchDropdownOpen &&
                      searchSuggestions[highlightedSuggestionIndex]
                    ) {
                      e.preventDefault();
                      handleSelectSuggestion(
                        searchSuggestions[highlightedSuggestionIndex]
                      );
                    } else {
                      setIsSearchDropdownOpen(false);
                    }
                  } else if (e.key === "Tab") {
                    setIsSearchDropdownOpen(false);
                  } else if (e.key === "Escape") {
                    if (isSearchDropdownOpen) {
                      setIsSearchDropdownOpen(false);
                    } else if (search) {
                      setSearch("");
                    } else {
                      e.currentTarget.blur();
                    }
                  }
                }}
                style={inputStyle}
                className="w-full h-8 pl-8 pr-7 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    setSelectedCustomerKey("ALL");
                    searchInputRef.current?.focus();
                    setIsSearchDropdownOpen(true);
                  }}
                  className="right-1.5 top-1/2 -translate-y-1/2 absolute p-0.5 rounded text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}

              {isSearchDropdownOpen &&
                !locked &&
                searchSuggestions.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Saved invoice suggestions"
                    style={panelStyle}
                    className="sbt-history-scroll absolute top-full left-0 right-0 mt-1 max-h-52 overflow-auto z-50 p-1 space-y-0.5 shadow-2xl"
                  >
                    {searchSuggestions.map((item, idx) => {
                      const isHighlighted = highlightedSuggestionIndex === idx;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="option"
                          aria-selected={isHighlighted}
                          onMouseEnter={() =>
                            setHighlightedSuggestionIndex(idx)
                          }
                          onClick={() => handleSelectSuggestion(item)}
                          className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                            isHighlighted
                              ? "bg-slate-800/95 text-white border border-cyan-400/35"
                              : "text-slate-200 hover:bg-slate-800/75"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate text-slate-100">
                              {item.customerName}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 truncate">
                              {item.customerPhone ||
                                (item.matchedItemLabel
                                  ? `Item: ${item.matchedItemLabel}`
                                  : "Saved Invoice")}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-cyan-300 shrink-0 tabular-nums">
                            {item.invoiceCount}{" "}
                            {item.invoiceCount === 1 ? "inv" : "invs"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Calendar className="h-3.5 w-3.5 text-cyan-400 hidden sm:block shrink-0" />
              <div className="w-32 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <SelectInput
                  aria-label="Customer date range filter"
                  value={dateRangeFilter}
                  disabled={locked}
                  onChange={(e) =>
                    setDateRangeFilter(e.target.value as DateRangeFilter)
                  }
                  options={[
                    { value: "ALL", label: "All Time" },
                    { value: "TODAY", label: "Today" },
                    { value: "LAST_7_DAYS", label: "Last 7 Days" },
                    { value: "LAST_30_DAYS", label: "Last 30 Days" },
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Filter className="h-3.5 w-3.5 text-cyan-400 hidden sm:block shrink-0" />
              <div className="w-36 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <SelectInput
                  aria-label="Payment mode filter"
                  value={paymentModeFilter}
                  disabled={locked}
                  onChange={(e) =>
                    setPaymentModeFilter(
                      e.target.value as "ALL" | PaymentModeKey
                    )
                  }
                  options={[
                    { value: "ALL", label: "All Modes" },
                    ...availablePaymentModes.map((m) => ({
                      value: m.key,
                      label: m.label,
                    })),
                  ]}
                />
              </div>
            </div>

            {hasActiveFilters && (
              <ActionButton
                variant="secondary"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => {
                  handleResetFilters();
                  searchInputRef.current?.focus();
                }}
                className="h-8 px-2.5 text-xs"
              >
                <span>Reset</span>
              </ActionButton>
            )}
          </div>

          {/* Segmented Control for Overall KPI Period */}
          <div
            role="group"
            aria-label="Overall sales and profit period"
            className="inline-flex items-center h-8 rounded-lg bg-[#090f1d] border border-slate-700/75 p-0.5 shadow-inner shrink-0"
          >
            <button
              type="button"
              onClick={() => setOverallPeriodMode("ALL_TIME")}
              className={`h-full px-2.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                overallPeriodMode === "ALL_TIME"
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              All Time
            </button>

            <button
              type="button"
              onClick={() => setOverallPeriodMode("MONTHLY")}
              className={`h-full px-2.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                overallPeriodMode === "MONTHLY"
                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              Monthly
            </button>

            <button
              type="button"
              onClick={() => setOverallPeriodMode("YEARLY")}
              className={`h-full px-2.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                overallPeriodMode === "YEARLY"
                  ? "bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm"
                  : "text-slate-400 hover:text-slate-200 border border-transparent"
              }`}
            >
              Yearly
            </button>

            {overallPeriodMode === "MONTHLY" && (
              <>
                <span className="h-4 w-[1px] bg-slate-800 mx-1" />
                <select
                  aria-label="Select business month"
                  value={selectedMonthKey}
                  onChange={(e) => setSelectedMonthKey(e.target.value)}
                  className="h-full px-2 rounded-md bg-slate-900/90 text-[11px] font-mono font-semibold text-emerald-300 outline-none cursor-pointer hover:bg-slate-800"
                >
                  {availablePeriods.months.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            {overallPeriodMode === "YEARLY" && (
              <>
                <span className="h-4 w-[1px] bg-slate-800 mx-1" />
                <select
                  aria-label="Select business year"
                  value={selectedYearKey}
                  onChange={(e) => setSelectedYearKey(e.target.value)}
                  className="h-full px-2 rounded-md bg-slate-900/90 text-[11px] font-mono font-semibold text-sky-300 outline-none cursor-pointer hover:bg-slate-800"
                >
                  {availablePeriods.years.map((y) => (
                    <option key={y.value} value={y.value}>
                      {y.label}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </div>
      </div>

      {activeCustomerDetail && (
        <div
          style={panelStyle}
          className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0 border-cyan-400/35"
        >
          <div className="flex items-center gap-2 min-w-0">
            <UserCheck className="h-4 w-4 text-cyan-400 shrink-0" />
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-100">
                {activeCustomerDetail.customerName}
              </span>
              {activeCustomerDetail.customerPhone && (
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {activeCustomerDetail.customerPhone}
                </span>
              )}
              <span className="rounded bg-cyan-500/15 border border-cyan-400/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 whitespace-nowrap">
                {dateRangeFilter === "ALL"
                  ? "All Time"
                  : dateRangeFilter === "TODAY"
                  ? "Today"
                  : dateRangeFilter === "LAST_7_DAYS"
                  ? "Last 7 Days"
                  : "Last 30 Days"}{" "}
                · Margin {activeCustomerDetail.marginPct}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Invoices: </span>
              <span className="font-mono font-bold text-slate-100">
                {activeCustomerDetail.invoiceCount.toLocaleString()}
              </span>
            </div>
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Items: </span>
              <span className="font-mono font-bold text-cyan-300">
                {activeCustomerDetail.totalItems.toLocaleString()}
              </span>
            </div>
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Qty: </span>
              <span className="font-mono font-bold text-slate-200">
                {activeCustomerDetail.totalQty.toLocaleString()}
              </span>
            </div>
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Total: </span>
              <span className="font-mono font-bold text-cyan-300">
                {currencySymbol}{" "}
                {activeCustomerDetail.totalAmount.toLocaleString()}
              </span>
            </div>
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Paid: </span>
              <span className="font-mono font-bold text-slate-200">
                {currencySymbol}{" "}
                {activeCustomerDetail.totalPaid.toLocaleString()}
              </span>
            </div>
            {activeCustomerDetail.totalDue > 0 && (
              <div className="whitespace-nowrap">
                <span className="text-slate-400">Due: </span>
                <span className="font-mono font-bold text-amber-300">
                  {currencySymbol}{" "}
                  {activeCustomerDetail.totalDue.toLocaleString()}
                </span>
              </div>
            )}
            <div className="whitespace-nowrap">
              <span className="text-slate-400">Profit: </span>
              <span
                className={`font-mono font-bold ${
                  activeCustomerDetail.totalProfit >= 0
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {currencySymbol}{" "}
                {activeCustomerDetail.totalProfit.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer whitespace-nowrap"
            >
              Show All
            </button>
          </div>
        </div>
      )}

      <div
        style={panelStyle}
        className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden shadow-lg"
      >
        <div className="sbt-history-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <table className="w-full table-auto text-left border-collapse text-[10px]">
            <thead
              style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.16)" }}
              className="sticky top-0 z-10 bg-slate-950/95 text-slate-400"
            >
              <tr>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
                  Inv #
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("DATE")}
                    className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                  >
                    <span>Date</span>
                    {renderSortIcon("DATE")}
                  </button>
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
                  Customer
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap">
                  Warehouse
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-center whitespace-nowrap">
                  Payment
                </th>
                <th
                  title="Billed line items count"
                  className="py-2 px-1 text-[9px] font-bold uppercase tracking-wider text-center whitespace-nowrap"
                >
                  Items
                </th>
                <th
                  title="Total quantity across items"
                  className="py-2 px-1 text-[9px] font-bold uppercase tracking-wider text-center whitespace-nowrap"
                >
                  Qty
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("TOTAL")}
                    className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                  >
                    <span>Total</span>
                    {renderSortIcon("TOTAL")}
                  </button>
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-right whitespace-nowrap">
                  Paid
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("DUE")}
                    className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                  >
                    <span>Due</span>
                    {renderSortIcon("DUE")}
                  </button>
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleToggleSort("PROFIT")}
                    className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                  >
                    <span>Profit</span>
                    {renderSortIcon("PROFIT")}
                  </button>
                </th>
                <th className="py-2 px-1.5 text-[9px] font-bold uppercase tracking-wider text-right whitespace-nowrap w-[1%]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/75">
              {paginatedInvoices.length === 0 ? (
                <tr>
                  <td colSpan={12} className="h-64 px-4 py-12 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center justify-center gap-2">
                      <div className="h-9 w-9 rounded-full bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-cyan-400">
                        <ReceiptText className="h-4 w-4" />
                      </div>
                      <div className="text-xs font-semibold text-slate-200">
                        {hasActiveFilters
                          ? "No matching invoices found"
                          : "No saved invoices found"}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {hasActiveFilters
                          ? "Try clearing your search or changing the active filters."
                          : "Invoices created in New Invoice will appear here with profit and payment details."}
                      </p>
                      {hasActiveFilters && (
                        <div className="pt-1">
                          <ActionButton
                            variant="secondary"
                            icon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={handleResetFilters}
                          >
                            <span>Reset Filters</span>
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedInvoices.map((entry, rowIdx) => {
                  const inv = entry.record;
                  const isSelected = selectedRowId === entry.id;

                  return (
                    <tr
                      key={entry.id}
                      ref={(el) => {
                        rowRefs.current[entry.id] = el;
                      }}
                      tabIndex={locked ? -1 : 0}
                      onClick={() => {
                        if (locked) return;
                        setSelectedRowId(entry.id);
                      }}
                      onDoubleClick={() => {
                        if (locked) return;
                        setSelectedRowId(entry.id);
                        setPreviewInvoice(inv);
                      }}
                      onKeyDown={(e) => {
                        if (locked) return;
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          const nextEntry = paginatedInvoices[rowIdx + 1];
                          if (nextEntry) {
                            setSelectedRowId(nextEntry.id);
                            rowRefs.current[nextEntry.id]?.focus();
                          }
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          const prevEntry = paginatedInvoices[rowIdx - 1];
                          if (prevEntry) {
                            setSelectedRowId(prevEntry.id);
                            rowRefs.current[prevEntry.id]?.focus();
                          }
                        } else if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedRowId(entry.id);
                          setPreviewInvoice(inv);
                        }
                      }}
                      className={`transition-colors focus:outline-none cursor-pointer ${
                        isSelected
                          ? "bg-cyan-500/12 ring-1 ring-inset ring-cyan-400/25"
                          : "hover:bg-slate-800/55"
                      }`}
                    >
                      <td className="py-2 px-1.5 font-mono font-bold text-cyan-300 whitespace-nowrap">
                        #{inv.invoiceNumber}
                      </td>
                      <td className="py-2 px-1.5 font-mono text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
                        {formatInvoiceDate(inv.dateIso)}
                      </td>
                      <td className="py-2 px-1.5 whitespace-nowrap">
                        <div className="text-[11px] font-semibold text-slate-100">
                          {entry.customerName || "Walk-in Customer"}
                        </div>
                        {entry.customerPhone && (
                          <div className="font-mono text-[9px] text-slate-400 tabular-nums">
                            {entry.customerPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-1.5 text-[10px] text-slate-300 whitespace-nowrap">
                        {warehouseNameMap[entry.warehouseId] ||
                          entry.warehouseId}
                      </td>
                      <td className="py-2 px-1.5 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-[10px] font-semibold text-slate-200 whitespace-nowrap">
                          {formatPaymentModeLabel(inv.paymentMode)}
                        </span>
                      </td>
                      <td className="py-2 px-1 text-center font-mono text-[11px] font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                        {entry.itemsCount}
                      </td>
                      <td className="py-2 px-1 text-center font-mono text-[11px] font-bold text-slate-200 tabular-nums whitespace-nowrap">
                        {entry.qtySold}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono text-[11px] font-bold text-slate-100 tabular-nums whitespace-nowrap">
                        {currencySymbol} {entry.grandTotal.toLocaleString()}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
                        {entry.paidAmount > 0 ? (
                          <span>
                            {currencySymbol} {entry.paidAmount.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-2 px-1.5 text-right font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap">
                        {entry.dueAmount > 0 ? (
                          <span className="text-amber-300">
                            {currencySymbol} {entry.dueAmount.toLocaleString()}
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300/90">
                            Paid
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                            entry.profit >= 0
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {currencySymbol} {entry.profit.toLocaleString()}
                        </span>
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="py-2 px-1.5 text-right whitespace-nowrap w-[1%]"
                      >
                        <div className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setSelectedRowId(entry.id);
                              setPreviewInvoice(inv);
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-cyan-400/25 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 text-[10px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            <Eye className="h-2.5 w-2.5" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handlePrintThermalInvoice(inv)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-slate-600/60 bg-slate-800/80 text-slate-200 hover:bg-slate-700/80 text-[10px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            <Printer className="h-2.5 w-2.5" />
                            <span>Print</span>
                          </button>

                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => setPendingDeleteInvoice(inv)}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 text-[10px] font-semibold disabled:opacity-40 cursor-pointer transition-colors"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div
          style={{ borderTop: "1px solid rgba(148, 163, 184, 0.14)" }}
          className="px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0 bg-slate-900/50"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span>
              Showing {rangeStart}–{rangeEnd} of {filteredIndexedInvoices.length}
            </span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="h-6 px-1.5 rounded bg-slate-900 border border-slate-700 font-mono text-[10px] text-slate-200 outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
              <option value={250}>250 / page</option>
            </select>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-6 px-1.5 rounded border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <span className="font-mono text-[10px] text-slate-300 px-1 tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="h-6 px-1.5 rounded border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {hasCustomSort && (
              <button
                type="button"
                onClick={handleResetSort}
                className="font-mono text-[10px] text-cyan-300 hover:underline cursor-pointer"
              >
                Sort: {sortField} {sortDirection === "ASC" ? "↑" : "↓"} · Reset
              </button>
            )}
            <span className="font-mono text-[10px] tabular-nums text-slate-400">
              {filteredIndexedInvoices.length} / {invoices.length} Invoices · /
              Search · Esc Reset · Ctrl+P Print 80mm
            </span>
          </div>
        </div>
      </div>

      <ModalDialog
        open={Boolean(pendingDeleteInvoice)}
        onClose={() => setPendingDeleteInvoice(null)}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setPendingDeleteInvoice(null)}
            >
              <span>Cancel</span>
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={locked}
              onClick={handleConfirmDeleteOnly}
            >
              <span>Delete Only</span>
            </ActionButton>
            <ActionButton
              variant="primary"
              disabled={locked}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={handleConfirmReturnStockAndDelete}
            >
              <span>Return Stock & Delete</span>
            </ActionButton>
          </div>
        }
      >
        {pendingDeleteInvoice && pendingReturnPreview && (
          <div className="space-y-2.5 text-xs">
            <div className="text-sm font-bold text-rose-300">
              Invoice #{pendingDeleteInvoice.invoiceNumber} —{" "}
              {pendingDeleteInvoice.customerName || "Walk-in Customer"}
            </div>
            <p className="text-slate-300 leading-relaxed">
              Agar order wapis aa gaya hai (payment nahi hui ya masla hai), to{" "}
              <span className="font-semibold text-cyan-300">
                Return Stock &amp; Delete
              </span>{" "}
              sirf is invoice ka stock wapis warehouse mein add karega. Aam{" "}
              <span className="font-semibold text-rose-300">Delete Only</span>{" "}
              sirf history record hatata hai.
            </p>
            <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Items in This Invoice ({pendingReturnPreview.items.length})
              </div>
              {pendingReturnPreview.items.map((it, i) => (
                <div
                  key={`${it.name}-${i}`}
                  className="flex items-center justify-between text-[11px] font-mono text-slate-200"
                >
                  <span className="truncate">{it.name || "Item"}</span>
                  <span className="text-emerald-300 shrink-0 ml-2">
                    +{it.returnUnits} {it.unit || "Pcs"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => {
                if (previewInvoice) {
                  handlePrintThermalInvoice(previewInvoice);
                }
              }}
            >
              <span>Print 80mm</span>
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={() => setPreviewInvoice(null)}
            >
              <span>Close</span>
            </ActionButton>
          </div>
        }
      >
        {previewInvoice && (
          <div className="space-y-3 text-xs text-slate-100">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div>
                <div className="text-sm font-bold text-white">
                  {settings.company?.name || "Saifi Butt Traders"}
                </div>
                {settings.company?.tagline && (
                  <div className="text-[11px] text-slate-400">
                    {settings.company.tagline}
                  </div>
                )}
              </div>
              <div className="text-right font-mono">
                <div className="font-bold text-cyan-300">
                  #{previewInvoice.invoiceNumber}
                </div>
                <div className="text-[11px] text-slate-400">
                  {formatInvoiceDate(previewInvoice.dateIso)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 text-[11px]">
              <div>
                <span className="text-slate-400">Customer: </span>
                <span className="font-semibold text-white">
                  {previewInvoice.customerName}
                </span>
                {previewInvoice.customerPhone
                  ? ` (${previewInvoice.customerPhone})`
                  : ""}
                {previewInvoice.customerAddress
                  ? ` · ${previewInvoice.customerAddress}`
                  : ""}
              </div>
              <div>
                <span className="text-slate-400">Payment: </span>
                <span className="font-semibold text-cyan-300">
                  {formatPaymentModeLabel(previewInvoice.paymentMode)}
                </span>
              </div>
            </div>

            <div className="max-h-52 overflow-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/95 text-slate-400">
                  <tr>
                    <th className="py-1.5 px-2.5">Item</th>
                    <th className="py-1.5 px-2.5 text-center">اردو</th>
                    <th className="py-1.5 px-2.5 text-center">Pack / Unit</th>
                    <th className="py-1.5 px-2.5 text-right">Qty</th>
                    <th className="py-1.5 px-2.5 text-right">Rate</th>
                    <th className="py-1.5 px-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {(previewInvoice.items || []).map((line) => (
                    <tr key={line.id}>
                      <td className="py-1.5 px-2.5 font-medium text-slate-100">
                        {line.name}
                      </td>
                      <td
                        dir="rtl"
                        className="font-urdu py-1.5 px-2.5 text-center text-sm font-bold text-slate-200"
                      >
                        {line.urduName || "—"}
                      </td>
                      <td className="py-1.5 px-2.5 text-center text-[11px] text-slate-300 whitespace-nowrap">
                        {line.unit || "Pcs"}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-cyan-300">
                        {line.qty}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-200">
                        {line.unitPrice.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold tabular-nums text-emerald-300">
                        {line.lineTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-800 pt-2 space-y-1 text-xs">
              {Number(previewInvoice.previousBalance ?? 0) > 0 && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Previous Balance</span>
                  <span className="font-mono tabular-nums font-semibold text-amber-300">
                    {currencySymbol}{" "}
                    {Number(previewInvoice.previousBalance).toLocaleString()}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between font-bold text-sm">
                <span className="text-slate-100">Net Total</span>
                <span className="font-mono tabular-nums text-cyan-300">
                  {currencySymbol}{" "}
                  {extractGrandTotal(previewInvoice).toLocaleString()}
                </span>
              </div>

              {extractPaidAmount(previewInvoice) > 0 && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Paid Amount</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-300">
                    {currencySymbol}{" "}
                    {extractPaidAmount(previewInvoice).toLocaleString()}
                  </span>
                </div>
              )}

              {extractDueAmount(previewInvoice) > 0 && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-rose-300">Balance Due</span>
                  <span className="font-mono tabular-nums font-bold text-rose-300">
                    {currencySymbol}{" "}
                    {extractDueAmount(previewInvoice).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};