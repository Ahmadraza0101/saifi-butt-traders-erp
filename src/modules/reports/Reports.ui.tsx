"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  FileSpreadsheet,
  Lock,
  Printer,
  Receipt,
  Search,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { CustomerLedgerAccount } from "@/modules/customer-ledger/CustomerLedger.logic";
import { ExpenseRecord } from "@/modules/expenses/Expenses.logic";
import { InventoryItemRecord } from "@/modules/inventory/Inventory.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import { SupplierLedgerAccount } from "@/modules/supplier-ledger/SupplierLedger.logic";
import { ErpSettingsState } from "@/types/erp.types";
import {
  buildExpenseReportRows,
  buildInventoryReportRows,
  buildLedgerReportRows,
  buildSalesReportRows,
  calculateReportsSummary,
  formatReportCurrency,
  formatReportDate,
  formatReportWarehouseBadge,
  getActiveReportLabel,
  getCurrencySymbol,
  REPORT_PAGE_SIZE_OPTIONS,
  REPORT_TAB_ITEMS,
  ReportPageSizeOption,
  ReportSortDirection,
  ReportSortKey,
  ReportTabKey,
  resolveReportCompanyInfo,
  resolveReportSources,
  slicePaginatedRows,
  sortExpenseReportRows,
  sortInventoryReportRows,
  sortLedgerReportRows,
  sortSalesReportRows,
  toggleReportSortState,
} from "./Reports.logic";

interface ReportsUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  expenses?: ExpenseRecord[];
  customerAccounts?: CustomerLedgerAccount[];
  supplierAccounts?: SupplierLedgerAccount[];
  inventoryItems?: InventoryItemRecord[];
  selectedWarehouseId?: string;
}

export const ReportsUi: React.FC<ReportsUiProps> = ({
  settings,
  invoices: externalInvoices,
  expenses: externalExpenses,
  customerAccounts: externalCustomers,
  supplierAccounts: externalSuppliers,
  inventoryItems: externalInventory,
  selectedWarehouseId = "ALL",
}) => {
  const locked = isPaidServiceLocked(settings);
  const currencySymbol = getCurrencySymbol(settings);
  const companyInfo = useMemo(
    () => resolveReportCompanyInfo(settings),
    [settings]
  );

  const {
    invoices,
    expenses,
    customerAccounts,
    supplierAccounts,
    inventoryItems,
  } = useMemo(
    () =>
      resolveReportSources({
        settings,
        invoices: externalInvoices,
        expenses: externalExpenses,
        customerAccounts: externalCustomers,
        supplierAccounts: externalSuppliers,
        inventoryItems: externalInventory,
      }),
    [
      settings,
      externalInvoices,
      externalExpenses,
      externalCustomers,
      externalSuppliers,
      externalInventory,
    ]
  );

  const [activeReport, setActiveReport] = useState<ReportTabKey>("sales");
  const [search, setSearch] = useState<string>("");
  const [sortKey, setSortKey] = useState<ReportSortKey>("DEFAULT");
  const [sortDir, setSortDir] = useState<ReportSortDirection>("DESC");
  const [pageSize, setPageSize] = useState<ReportPageSizeOption>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const handleSelectTab = (tab: ReportTabKey) => {
    setActiveReport(tab);
    setSortKey("DEFAULT");
    setSortDir("DESC");
    setCurrentPage(1);
  };

  const handleSortColumn = (nextKey: ReportSortKey) => {
    const next = toggleReportSortState(sortKey, sortDir, nextKey);
    setSortKey(next.sortKey);
    setSortDir(next.sortDir);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (nextSize: ReportPageSizeOption) => {
    setPageSize(nextSize);
    setCurrentPage(1);
  };

  const summary = useMemo(
    () =>
      calculateReportsSummary({
        invoices,
        expenses,
        customerAccounts,
        supplierAccounts,
        inventoryItems,
        selectedWarehouseId,
      }),
    [
      invoices,
      expenses,
      customerAccounts,
      supplierAccounts,
      inventoryItems,
      selectedWarehouseId,
    ]
  );

  const salesUnfilteredCount = useMemo(
    () => buildSalesReportRows(invoices, selectedWarehouseId, "").length,
    [invoices, selectedWarehouseId]
  );

  const expenseUnfilteredCount = useMemo(
    () => buildExpenseReportRows(expenses, selectedWarehouseId, "").length,
    [expenses, selectedWarehouseId]
  );

  const ledgerUnfilteredCount = useMemo(
    () =>
      buildLedgerReportRows(
        customerAccounts,
        supplierAccounts,
        selectedWarehouseId,
        ""
      ).length,
    [customerAccounts, supplierAccounts, selectedWarehouseId]
  );

  const inventoryUnfilteredCount = useMemo(
    () => buildInventoryReportRows(inventoryItems, selectedWarehouseId, "").length,
    [inventoryItems, selectedWarehouseId]
  );

  const salesFilteredRows = useMemo(
    () => buildSalesReportRows(invoices, selectedWarehouseId, search),
    [invoices, selectedWarehouseId, search]
  );

  const expenseFilteredRows = useMemo(
    () => buildExpenseReportRows(expenses, selectedWarehouseId, search),
    [expenses, selectedWarehouseId, search]
  );

  const ledgerFilteredRows = useMemo(
    () =>
      buildLedgerReportRows(
        customerAccounts,
        supplierAccounts,
        selectedWarehouseId,
        search
      ),
    [customerAccounts, supplierAccounts, selectedWarehouseId, search]
  );

  const inventoryFilteredRows = useMemo(
    () => buildInventoryReportRows(inventoryItems, selectedWarehouseId, search),
    [inventoryItems, selectedWarehouseId, search]
  );

  const salesSortedRows = useMemo(
    () => sortSalesReportRows(salesFilteredRows, sortKey, sortDir),
    [salesFilteredRows, sortKey, sortDir]
  );

  const expenseSortedRows = useMemo(
    () => sortExpenseReportRows(expenseFilteredRows, sortKey, sortDir),
    [expenseFilteredRows, sortKey, sortDir]
  );

  const ledgerSortedRows = useMemo(
    () => sortLedgerReportRows(ledgerFilteredRows, sortKey, sortDir),
    [ledgerFilteredRows, sortKey, sortDir]
  );

  const inventorySortedRows = useMemo(
    () => sortInventoryReportRows(inventoryFilteredRows, sortKey, sortDir),
    [inventoryFilteredRows, sortKey, sortDir]
  );

  const salesSlice = useMemo(
    () =>
      slicePaginatedRows({
        items: salesSortedRows,
        page: currentPage,
        pageSize,
      }),
    [salesSortedRows, currentPage, pageSize]
  );

  const expenseSlice = useMemo(
    () =>
      slicePaginatedRows({
        items: expenseSortedRows,
        page: currentPage,
        pageSize,
      }),
    [expenseSortedRows, currentPage, pageSize]
  );

  const ledgerSlice = useMemo(
    () =>
      slicePaginatedRows({
        items: ledgerSortedRows,
        page: currentPage,
        pageSize,
      }),
    [ledgerSortedRows, currentPage, pageSize]
  );

  const inventorySlice = useMemo(
    () =>
      slicePaginatedRows({
        items: inventorySortedRows,
        page: currentPage,
        pageSize,
      }),
    [inventorySortedRows, currentPage, pageSize]
  );

  const activeSlice =
    activeReport === "sales"
      ? salesSlice
      : activeReport === "expenses"
      ? expenseSlice
      : activeReport === "ledgers"
      ? ledgerSlice
      : inventorySlice;

  const unfilteredCount =
    activeReport === "sales"
      ? salesUnfilteredCount
      : activeReport === "expenses"
      ? expenseUnfilteredCount
      : activeReport === "ledgers"
      ? ledgerUnfilteredCount
      : inventoryUnfilteredCount;

  const activeReportLabel = getActiveReportLabel(activeReport);
  const warehouseLabel = formatReportWarehouseBadge(
    settings,
    selectedWarehouseId
  );

  const handlePrintReport = () => {
    if (locked) {
      setFeedback({
        type: "error",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Renew subscription to print reports.",
      });
      return;
    }
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const renderSortIcon = (colKey: ReportSortKey) => {
    if (sortKey !== colKey) {
      return <ArrowUpDown className="h-3 w-3 opacity-50 shrink-0" />;
    }
    return sortDir === "ASC" ? (
      <ArrowUp className="h-3 w-3 text-cyan-300 shrink-0" />
    ) : (
      <ArrowDown className="h-3 w-3 text-cyan-300 shrink-0" />
    );
  };

  const isNetPositive = summary.netOperatingBalance >= 0;
  const hasActiveFilter = search.trim().length > 0;

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="reports-ui h-full w-full flex flex-col gap-2.5 overflow-hidden select-text"
    >
      <style jsx global>{`
        .sbt-reports-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.35) rgba(9, 15, 29, 0.7);
        }
        .sbt-reports-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .sbt-reports-scroll::-webkit-scrollbar-track {
          background: rgba(9, 15, 29, 0.75);
          border-radius: 9999px;
        }
        .sbt-reports-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            180deg,
            rgba(34, 211, 238, 0.45) 0%,
            rgba(16, 185, 129, 0.35) 100%
          );
          border-radius: 9999px;
          border: 1px solid rgba(56, 189, 248, 0.25);
        }
        @media print {
          .reports-ui .sbt-reports-print-hide {
            display: none !important;
          }
          .reports-ui {
            height: auto !important;
            overflow: visible !important;
          }
          .reports-ui .sbt-reports-scroll {
            overflow: visible !important;
          }
        }
      `}</style>

      {/* Print Context Header */}
      <div className="hidden print:flex items-center justify-between pb-2 mb-1 border-b border-slate-300 text-xs text-slate-900">
        <div>
          <div className="font-bold text-sm">
            {companyInfo.name} — {activeReportLabel}
          </div>
          {(companyInfo.phone || companyInfo.address) && (
            <div className="text-[11px] text-slate-700">
              {[companyInfo.phone, companyInfo.address]
                .filter(Boolean)
                .join(" · ")}
            </div>
          )}
          <div className="text-[11px]">
            {warehouseLabel} · {activeSlice.totalCount.toLocaleString("en-PK")}{" "}
            {activeSlice.totalCount === 1 ? "record" : "records"}
            {hasActiveFilter ? ` (filtered from ${unfilteredCount})` : ""}
          </div>
        </div>
        <div className="text-right font-mono text-[11px]">
          {activeSlice.totalCount > 0
            ? `Rows ${activeSlice.startIndex}–${activeSlice.endIndex} of ${activeSlice.totalCount}`
            : "0 rows"}
        </div>
      </div>

      {/* Lock Banner */}
      {locked && (
        <div
          role="status"
          aria-live="polite"
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.12)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="sbt-reports-print-hide flex items-center gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Reports actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          style={{ borderRadius: "var(--sbt-input-radius)" }}
          className={`sbt-reports-print-hide flex items-center justify-between gap-2 px-3 py-1.5 text-xs shrink-0 border ${
            feedback.type === "error"
              ? "bg-rose-500/12 border-rose-500/40 text-rose-300"
              : "bg-emerald-500/12 border-emerald-400/40 text-emerald-300"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="font-medium truncate">{feedback.message}</span>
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

      {/* Executive Business Position Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3 py-2 shadow-sm"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 to-sky-500" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">Total Sales</span>
            <TrendingUp className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          </div>
          <div
            title={formatReportCurrency(summary.totalSales, currencySymbol)}
            className="text-xs sm:text-sm font-extrabold font-mono tabular-nums mt-1 text-cyan-300 truncate"
          >
            {formatReportCurrency(summary.totalSales, currencySymbol)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3 py-2 shadow-sm"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 to-orange-500" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">Total Expenses</span>
            <Receipt className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          </div>
          <div
            title={formatReportCurrency(summary.totalExpenses, currencySymbol)}
            className="text-xs sm:text-sm font-extrabold font-mono tabular-nums mt-1 text-amber-300 truncate"
          >
            {formatReportCurrency(summary.totalExpenses, currencySymbol)}
          </div>
        </div>

        <div
          style={{ borderRadius: "var(--sbt-card-radius)" }}
          className={`relative min-w-0 overflow-hidden px-3 py-2 border shadow-sm ${
            isNetPositive
              ? "bg-emerald-500/10 border-emerald-400/35"
              : "bg-rose-500/10 border-rose-400/35"
          }`}
        >
          <span
            className={`absolute inset-x-0 top-0 h-[2px] ${
              isNetPositive
                ? "bg-gradient-to-r from-emerald-400 to-teal-300"
                : "bg-gradient-to-r from-rose-400 to-red-500"
            }`}
          />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">Net Operating</span>
            <Coins
              className={`h-3.5 w-3.5 shrink-0 ${
                isNetPositive ? "text-emerald-400" : "text-rose-400"
              }`}
            />
          </div>
          <div
            title={formatReportCurrency(
              summary.netOperatingBalance,
              currencySymbol
            )}
            className={`text-xs sm:text-sm font-extrabold font-mono tabular-nums mt-1 truncate ${
              isNetPositive ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {formatReportCurrency(summary.netOperatingBalance, currencySymbol)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3 py-2 shadow-sm"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 to-indigo-400" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">Receivable / Payable</span>
            <Wallet className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          </div>
          <div
            title={`${formatReportCurrency(
              summary.customerReceivable,
              currencySymbol
            )} / ${formatReportCurrency(
              summary.supplierPayable,
              currencySymbol
            )}`}
            className="text-xs font-extrabold font-mono tabular-nums mt-1 flex items-center gap-1.5 truncate"
          >
            <span className="text-cyan-300 truncate">
              {formatReportCurrency(summary.customerReceivable, currencySymbol)}
            </span>
            <span style={{ color: "var(--sbt-text-muted)" }}>/</span>
            <span className="text-amber-300 truncate">
              {formatReportCurrency(summary.supplierPayable, currencySymbol)}
            </span>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3 py-2 shadow-sm col-span-2 sm:col-span-1"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-violet-400 to-cyan-400" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-1.5"
          >
            <span className="truncate">Stock Cost Value</span>
            <Boxes className="h-3.5 w-3.5 text-violet-400 shrink-0" />
          </div>
          <div
            title={formatReportCurrency(summary.stockCostValue, currencySymbol)}
            className="text-xs sm:text-sm font-extrabold font-mono tabular-nums mt-1 text-slate-100 truncate"
          >
            {formatReportCurrency(summary.stockCostValue, currencySymbol)}
          </div>
        </div>
      </div>

      {/* Report Switcher + Search + Page Size + Print Toolbar */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="sbt-reports-print-hide px-3 py-2 flex items-center justify-between gap-3 shrink-0 shadow-sm overflow-x-auto sbt-reports-scroll"
      >
        <div
          role="tablist"
          aria-label="Report sections"
          className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-950/75 border border-slate-800/90 shrink-0"
        >
          <span className="px-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
            <BarChart3 className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <span>Reports</span>
          </span>
          {REPORT_TAB_ITEMS.map((tab) => {
            const active = activeReport === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                title={tab.shortHint}
                disabled={locked}
                onClick={() => handleSelectTab(tab.key)}
                style={{ borderRadius: "var(--sbt-input-radius)" }}
                className={`px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  active
                    ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 shadow-xs"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-40 sm:w-48 lg:w-60">
            <Search
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              aria-label="Filter report rows"
              placeholder="Filter report rows..."
              value={search}
              disabled={locked}
              onChange={(e) => handleSearchChange(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="w-full h-8 pl-8 pr-7 text-xs outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-50"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => handleSearchChange("")}
                className="right-1.5 top-1/2 -translate-y-1/2 absolute p-0.5 rounded text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Rows per page"
            value={String(pageSize)}
            disabled={locked}
            onChange={(e) => {
              const val = e.target.value;
              handlePageSizeChange(
                val === "ALL" ? "ALL" : (Number(val) as ReportPageSizeOption)
              );
            }}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="h-8 px-2.5 text-xs font-mono outline-none focus:border-cyan-400 cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-50"
          >
            {REPORT_PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={String(opt)} value={String(opt)}>
                {opt === "ALL" ? "All rows" : `${opt} / page`}
              </option>
            ))}
          </select>

          <ActionButton
            variant="secondary"
            disabled={locked}
            icon={<Printer className="h-3.5 w-3.5" />}
            onClick={handlePrintReport}
            className="h-8 px-3 text-xs shrink-0 whitespace-nowrap"
          >
            <span>Print</span>
          </ActionButton>
        </div>
      </div>

      {/* Report Table Area */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden shadow-sm"
      >
        <div className="sbt-reports-scroll flex-1 min-h-0 overflow-auto">
          {activeReport === "sales" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider"
              >
                <tr>
                  <th className="py-2 px-3 whitespace-nowrap">Invoice #</th>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("DATE")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Date</span>
                      {renderSortIcon("DATE")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("NAME")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Customer</span>
                      {renderSortIcon("NAME")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">Mode</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("AMOUNT")}
                      className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Amount</span>
                      {renderSortIcon("AMOUNT")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {salesSlice.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-56 px-4 py-10 text-center"
                    >
                      <div className="max-w-xs mx-auto flex flex-col items-center gap-1.5">
                        <FileSpreadsheet className="h-5 w-5 text-cyan-400/80" />
                        <div className="text-xs font-semibold text-slate-200">
                          No sales report records available
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Saved invoices and filter matches will appear here.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  salesSlice.rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-2 px-3 font-mono font-bold text-cyan-300 whitespace-nowrap">
                        {row.invoiceNumber}
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-2 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap"
                      >
                        {formatReportDate(row.dateIso)}
                      </td>
                      <td
                        title={row.customerName}
                        className="py-2 px-3 font-semibold text-slate-100 whitespace-nowrap max-w-[260px] truncate"
                      >
                        {row.customerName}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-[10px] font-semibold text-slate-200 capitalize">
                          {row.paymentMode}
                        </span>
                      </td>
                      <td
                        title={formatReportCurrency(row.total, currencySymbol)}
                        className="py-2 px-3 text-right font-mono font-bold tabular-nums text-emerald-300 whitespace-nowrap"
                      >
                        {formatReportCurrency(row.total, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeReport === "expenses" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider"
              >
                <tr>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("DATE")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Date</span>
                      {renderSortIcon("DATE")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("NAME")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Expense</span>
                      {renderSortIcon("NAME")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">Urdu</th>
                  <th className="py-2 px-3 whitespace-nowrap">Category</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("AMOUNT")}
                      className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Amount</span>
                      {renderSortIcon("AMOUNT")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {expenseSlice.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-56 px-4 py-10 text-center"
                    >
                      <div className="max-w-xs mx-auto flex flex-col items-center gap-1.5">
                        <FileSpreadsheet className="h-5 w-5 text-amber-400/80" />
                        <div className="text-xs font-semibold text-slate-200">
                          No expense report records available
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Recorded business expenses will appear here.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  expenseSlice.rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-800/45 transition-colors"
                    >
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-2 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap"
                      >
                        {formatReportDate(row.dateIso)}
                      </td>
                      <td
                        title={row.title}
                        className="py-2 px-3 font-semibold text-slate-100 whitespace-nowrap max-w-[240px] truncate"
                      >
                        {row.title}
                      </td>
                      <td
                        dir="rtl"
                        className="font-urdu py-2 px-3 text-sm text-slate-200 whitespace-nowrap"
                      >
                        {row.urduTitle || "—"}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/80 text-[10px] font-medium text-slate-300">
                          {row.category}
                        </span>
                      </td>
                      <td
                        title={formatReportCurrency(row.amount, currencySymbol)}
                        className="py-2 px-3 text-right font-mono font-bold tabular-nums text-amber-300 whitespace-nowrap"
                      >
                        {formatReportCurrency(row.amount, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeReport === "ledgers" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider"
              >
                <tr>
                  <th className="py-2 px-3 whitespace-nowrap">Type</th>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("NAME")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Name</span>
                      {renderSortIcon("NAME")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">Urdu Name</th>
                  <th className="py-2 px-3 whitespace-nowrap">Phone</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("BALANCE")}
                      className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Balance</span>
                      {renderSortIcon("BALANCE")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {ledgerSlice.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-56 px-4 py-10 text-center"
                    >
                      <div className="max-w-xs mx-auto flex flex-col items-center gap-1.5">
                        <FileSpreadsheet className="h-5 w-5 text-sky-400/80" />
                        <div className="text-xs font-semibold text-slate-200">
                          No ledger accounts available
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Customer and supplier balances will appear here.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  ledgerSlice.rows.map((row) => (
                    <tr
                      key={`${row.partyType}-${row.id}`}
                      className="hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${
                            row.partyType === "Customer"
                              ? "bg-cyan-500/12 border-cyan-400/25 text-cyan-300"
                              : "bg-amber-500/12 border-amber-400/25 text-amber-300"
                          }`}
                        >
                          {row.partyType}
                        </span>
                      </td>
                      <td
                        title={row.name}
                        className="py-2 px-3 font-semibold text-slate-100 whitespace-nowrap max-w-[240px] truncate"
                      >
                        {row.name}
                      </td>
                      <td
                        dir="rtl"
                        className="font-urdu py-2 px-3 text-sm text-slate-200 whitespace-nowrap"
                      >
                        {row.urduName || "—"}
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-2 px-3 font-mono text-[11px] tabular-nums whitespace-nowrap"
                      >
                        {row.phone || "—"}
                      </td>
                      <td
                        title={formatReportCurrency(row.balance, currencySymbol)}
                        className={`py-2 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          row.partyType === "Customer"
                            ? "text-cyan-300"
                            : "text-amber-300"
                        }`}
                      >
                        {formatReportCurrency(row.balance, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeReport === "inventory" && (
            <table className="w-full text-left border-collapse text-xs">
              <thead
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider"
              >
                <tr>
                  <th className="py-2 px-3 whitespace-nowrap">SKU</th>
                  <th className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("NAME")}
                      className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Item Name</span>
                      {renderSortIcon("NAME")}
                    </button>
                  </th>
                  <th className="py-2 px-3 whitespace-nowrap">Urdu Name</th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("STOCK_QTY")}
                      className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Stock</span>
                      {renderSortIcon("STOCK_QTY")}
                    </button>
                  </th>
                  <th className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSortColumn("STOCK_VALUE")}
                      className="inline-flex items-center justify-end gap-1 ml-auto uppercase tracking-wider hover:text-slate-200 cursor-pointer"
                    >
                      <span>Stock Value</span>
                      {renderSortIcon("STOCK_VALUE")}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {inventorySlice.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="h-56 px-4 py-10 text-center"
                    >
                      <div className="max-w-xs mx-auto flex flex-col items-center gap-1.5">
                        <FileSpreadsheet className="h-5 w-5 text-emerald-400/80" />
                        <div className="text-xs font-semibold text-slate-200">
                          No inventory items available
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Inventory stock quantities and valuations appear here.
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  inventorySlice.rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-2 px-3 font-mono font-semibold text-[11px] text-cyan-300 whitespace-nowrap">
                        {row.sku}
                      </td>
                      <td
                        title={row.name}
                        className="py-2 px-3 font-semibold text-slate-100 whitespace-nowrap max-w-[240px] truncate"
                      >
                        {row.name}
                      </td>
                      <td
                        dir="rtl"
                        className="font-urdu py-2 px-3 text-sm text-slate-200 whitespace-nowrap"
                      >
                        {row.urduName || "—"}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          row.stockQty <= 0
                            ? "text-amber-300/85"
                            : "text-slate-200"
                        }`}
                      >
                        {row.stockQty.toLocaleString("en-PK")} {row.unit}
                      </td>
                      <td
                        title={formatReportCurrency(
                          row.stockValue,
                          currencySymbol
                        )}
                        className={`py-2 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          row.stockValue <= 0
                            ? "text-slate-400"
                            : "text-emerald-300"
                        }`}
                      >
                        {formatReportCurrency(row.stockValue, currencySymbol)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Status + Pagination Strip */}
        <div
          style={{
            borderTop: "1px solid var(--sbt-border)",
            backgroundColor: "var(--sbt-subtle-bg)",
          }}
          className="px-3.5 pr-12 sm:pr-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-300">
              {activeReportLabel} ·{" "}
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {activeSlice.totalCount.toLocaleString("en-PK")}
              </span>{" "}
              {activeSlice.totalCount === 1 ? "record" : "records"}
            </span>
            {hasActiveFilter && (
              <span className="font-mono text-[10px] text-amber-300/90 tabular-nums">
                (filtered from {unfilteredCount.toLocaleString("en-PK")})
              </span>
            )}
            {activeSlice.totalCount > 0 && (
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                ({activeSlice.startIndex}–{activeSlice.endIndex} of{" "}
                {activeSlice.totalCount.toLocaleString("en-PK")})
              </span>
            )}
            {companyInfo.footer && (
              <span className="hidden print:inline font-mono text-[10px] text-slate-700">
                · {companyInfo.footer}
              </span>
            )}
          </div>

          <div className="sbt-reports-print-hide flex items-center gap-2">
            {activeSlice.totalPages > 1 && (
              <div className="flex items-center gap-1 font-mono text-[11px]">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={activeSlice.currentPage <= 1}
                  onClick={() =>
                    setCurrentPage(Math.max(1, activeSlice.currentPage - 1))
                  }
                  className="p-1 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 hover:bg-slate-700/70 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 tabular-nums text-slate-300">
                  {activeSlice.currentPage} / {activeSlice.totalPages}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={activeSlice.currentPage >= activeSlice.totalPages}
                  onClick={() =>
                    setCurrentPage(
                      Math.min(
                        activeSlice.totalPages,
                        activeSlice.currentPage + 1
                      )
                    )
                  }
                  className="p-1 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 hover:bg-slate-700/70 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <span className="font-mono text-[10px] text-slate-400">
              {warehouseLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};