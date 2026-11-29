"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Coins,
  Flame,
  Layers,
  Lock,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import {
  CustomerLedgerAccount,
  loadPersistedCustomerLedger,
} from "@/modules/customer-ledger/CustomerLedger.logic";
import {
  ExpenseRecord,
  loadPersistedExpenses,
} from "@/modules/expenses/Expenses.logic";
import {
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";
import { loadPersistedInvoices } from "@/modules/invoice-history/InvoiceHistory.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import {
  loadPersistedSupplierLedger,
  SupplierLedgerAccount,
} from "@/modules/supplier-ledger/SupplierLedger.logic";
import { ErpSettingsState, TabId } from "@/types/erp.types";
import {
  buildDashboardAnalytics,
  calculateDashboardMetrics,
  DashboardPeriodFilter,
  DashboardStockFilterMode,
  formatCompactDate,
  formatSignedAmount,
  getPaymentModeLabel,
  getRecentDashboardInvoices,
  isWithinPeriod,
} from "./Dashboard.logic";

type WatchlistMode = "items" | "dues";

interface DashboardUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  expenses?: ExpenseRecord[];
  customerAccounts?: CustomerLedgerAccount[];
  supplierAccounts?: SupplierLedgerAccount[];
  inventoryItems?: InventoryItemRecord[];
  selectedWarehouseId?: string;
  onNavigateTab?: (tab: TabId) => void;
}

const PERIOD_OPTIONS: Array<{ key: DashboardPeriodFilter; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "all", label: "All Time" },
];

export const DashboardUi: React.FC<DashboardUiProps> = ({
  settings,
  invoices: externalInvoices,
  expenses: externalExpenses,
  customerAccounts: externalCustomers,
  supplierAccounts: externalSuppliers,
  inventoryItems: externalInventory,
  selectedWarehouseId = "ALL",
  onNavigateTab,
}) => {
  const locked = isPaidServiceLocked(settings);
  const [period, setPeriod] = useState<DashboardPeriodFilter>("all");
  const [watchlistMode, setWatchlistMode] = useState<WatchlistMode>("items");
  const [stockFilter, setStockFilter] =
    useState<DashboardStockFilterMode>("all");
  const [hoveredDayKey, setHoveredDayKey] = useState<string | null>(null);

  const invoices = useMemo(
    () => externalInvoices ?? loadPersistedInvoices(),
    [externalInvoices]
  );
  const expenses = useMemo(
    () => externalExpenses ?? loadPersistedExpenses(),
    [externalExpenses]
  );
  const customerAccounts = useMemo(
    () => externalCustomers ?? loadPersistedCustomerLedger(),
    [externalCustomers]
  );
  const supplierAccounts = useMemo(
    () => externalSuppliers ?? loadPersistedSupplierLedger(),
    [externalSuppliers]
  );
  const inventoryItems = useMemo(
    () =>
      externalInventory && externalInventory.length > 0
        ? externalInventory
        : getItemsFromSettings(settings),
    [externalInventory, settings]
  );

  const periodInvoices = useMemo(
    () => invoices.filter((inv) => isWithinPeriod(inv.dateIso, period)),
    [invoices, period]
  );

  const periodExpenses = useMemo(
    () => expenses.filter((exp) => isWithinPeriod(exp.dateIso, period)),
    [expenses, period]
  );

  const metrics = useMemo(
    () =>
      calculateDashboardMetrics({
        invoices: periodInvoices,
        expenses: periodExpenses,
        customerAccounts,
        supplierAccounts,
        inventoryItems,
        selectedWarehouseId,
      }),
    [
      periodInvoices,
      periodExpenses,
      customerAccounts,
      supplierAccounts,
      inventoryItems,
      selectedWarehouseId,
    ]
  );

  const recentInvoices = useMemo(
    () => getRecentDashboardInvoices(periodInvoices, selectedWarehouseId, 6),
    [periodInvoices, selectedWarehouseId]
  );

  const analytics = useMemo(
    () =>
      buildDashboardAnalytics({
        allInvoices: invoices,
        allExpenses: expenses,
        periodInvoices,
        customerAccounts,
        inventoryItems,
        selectedWarehouseId,
        stockFilter,
        metrics,
        settings,
      }),
    [
      invoices,
      expenses,
      periodInvoices,
      customerAccounts,
      inventoryItems,
      selectedWarehouseId,
      stockFilter,
      metrics,
      settings,
    ]
  );

  const currencySymbol = settings.billing?.currencySymbol?.trim() || "Rs.";
  const netOperating = metrics.totalSales - metrics.totalExpenses;

  const activeHoveredDay = useMemo(
    () => analytics.daysSeries.find((d) => d.key === hoveredDayKey) ?? null,
    [analytics.daysSeries, hoveredDayKey]
  );

  const goTab = useCallback(
    (tab: TabId) => {
      if (locked) return;
      onNavigateTab?.(tab);
    },
    [locked, onNavigateTab]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (locked) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "1") setPeriod("today");
      else if (e.key === "2") setPeriod("7d");
      else if (e.key === "3") setPeriod("30d");
      else if (e.key === "4") setPeriod("all");
      else if (e.altKey && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        goTab("new-invoice");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locked, goTab]);

  const cardStyle: React.CSSProperties = {
    backgroundColor: "var(--sbt-card-bg)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-card-radius)",
  };

  const activePeriodLabel =
    PERIOD_OPTIONS.find((opt) => opt.key === period)?.label || "All Time";

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-2 overflow-y-auto lg:overflow-hidden"
    >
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
          className="flex items-center gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Dashboard actions remain locked until renewal."}
          </span>
        </div>
      )}

      {/* Row 1: 4 Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        {/* Revenue */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("invoice-history")}
          style={cardStyle}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-emerald-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500/40 via-emerald-400 to-emerald-500/40" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">
              Total Sales ({activePeriodLabel} · {metrics.totalInvoicesCount})
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400 shrink-0">
              <TrendingUp className="h-3 w-3" />
            </span>
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight truncate">
            {currencySymbol} {metrics.totalSales.toLocaleString("en-PK")}
          </div>
          <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
            <span style={{ color: "var(--sbt-text-muted)" }}>Net margin</span>
            <span
              className={`font-mono font-semibold tabular-nums truncate ${
                netOperating >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatSignedAmount(currencySymbol, netOperating)}
            </span>
          </div>
        </button>

        {/* Operating Expenses */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("expenses")}
          style={cardStyle}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-amber-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-500/40 via-amber-400 to-amber-500/40" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">
              Total Expenses ({activePeriodLabel})
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-400 shrink-0">
              <Coins className="h-3 w-3" />
            </span>
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight truncate">
            {currencySymbol} {metrics.totalExpenses.toLocaleString("en-PK")}
          </div>
          <div className="mt-1 space-y-0.5">
            <div className="flex items-center justify-between text-[10px]">
              <span style={{ color: "var(--sbt-text-muted)" }}>
                Expense ratio
              </span>
              <span className="font-mono font-semibold tabular-nums text-amber-300">
                {analytics.expenseRatio}%
              </span>
            </div>
            <div
              style={{ backgroundColor: "var(--sbt-subtle-bg)" }}
              className="h-1 w-full rounded-full overflow-hidden"
            >
              <div
                style={{ width: `${analytics.expenseRatio}%` }}
                className="h-full rounded-full bg-amber-400 transition-all duration-300"
              />
            </div>
          </div>
        </button>

        {/* Receivables / Payables */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("customer-ledger")}
          style={cardStyle}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-sky-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-sky-500/40 via-sky-400 to-sky-500/40" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">Receivable / Payable</span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-500/15 text-sky-400 shrink-0">
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </div>
          <div className="text-sm sm:text-base font-bold font-mono tabular-nums mt-1 tracking-tight truncate">
            <span className="text-sky-400">
              {currencySymbol} {metrics.customerReceivable.toLocaleString("en-PK")}
            </span>
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="mx-1 font-normal"
            >
              /
            </span>
            <span
              className={
                metrics.supplierPayable > 0
                  ? "text-rose-400"
                  : "text-slate-400"
              }
            >
              {currencySymbol} {metrics.supplierPayable.toLocaleString("en-PK")}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
            <span style={{ color: "var(--sbt-text-muted)" }}>Net ledger</span>
            <span
              className={`font-mono font-semibold tabular-nums truncate ${
                analytics.netLedgerPosition >= 0
                  ? "text-sky-400"
                  : "text-rose-400"
              }`}
            >
              {formatSignedAmount(currencySymbol, analytics.netLedgerPosition)}
            </span>
          </div>
        </button>

        {/* Inventory Valuation */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("inventory")}
          style={cardStyle}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-indigo-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span
            className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${
              analytics.totalAlertCount > 0
                ? "from-rose-500/40 via-rose-400 to-rose-500/40"
                : "from-indigo-500/40 via-indigo-400 to-indigo-500/40"
            }`}
          />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">
              Stock Value ({metrics.activeSkus} SKU)
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/15 text-indigo-400 shrink-0">
              <Layers className="h-3 w-3" />
            </span>
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight truncate">
            {currencySymbol} {analytics.stockValue.toLocaleString("en-PK")}
          </div>
          <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="font-mono tabular-nums truncate"
            >
              Cost: {currencySymbol}{" "}
              {analytics.stockCostValue.toLocaleString("en-PK")}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums shrink-0 ${
                analytics.totalAlertCount > 0
                  ? "text-rose-400"
                  : "text-emerald-400"
              }`}
            >
              {analytics.lowStockCount > 0
                ? `${analytics.lowStockCount} low`
                : ""}
              {analytics.lowStockCount > 0 && analytics.outOfStockCount > 0
                ? " · "
                : ""}
              {analytics.outOfStockCount > 0
                ? `${analytics.outOfStockCount} out`
                : ""}
              {analytics.lowStockCount === 0 && analytics.outOfStockCount === 0
                ? "OK"
                : ""}
            </span>
          </div>
        </button>
      </div>

      {/* Row 2: 7-Day Telemetry + Settlement Mix + Ranked Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 shrink-0">
        {/* 7-Day Sales vs Expense Telemetry (4 cols) */}
        <div
          style={cardStyle}
          className="lg:col-span-4 p-2.5 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold min-w-0">
              <BarChart3 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">7-Day Sales</span>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
                  style={{
                    backgroundColor:
                      period === opt.key
                        ? "var(--sbt-primary)"
                        : "var(--sbt-subtle-bg)",
                    color:
                      period === opt.key ? "#ffffff" : "var(--sbt-text-muted)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-1.5 py-0.5 rounded text-[9px] font-semibold cursor-pointer transition"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 items-end h-12 pt-1">
            {analytics.daysSeries.map((day) => {
              const salesPct =
                day.sales > 0
                  ? Math.max(
                      16,
                      Math.round((day.sales / analytics.maxSeriesValue) * 100)
                    )
                  : 0;
              const expPct =
                day.expense > 0
                  ? Math.max(
                      16,
                      Math.round((day.expense / analytics.maxSeriesValue) * 100)
                    )
                  : 0;
              const isHovered = hoveredDayKey === day.key;

              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDayKey(day.key)}
                  onMouseLeave={() => setHoveredDayKey(null)}
                  title={`${day.label}: Sales ${currencySymbol} ${day.sales.toLocaleString("en-PK")} | Expense ${currencySymbol} ${day.expense.toLocaleString("en-PK")}`}
                  className={`h-full flex flex-col items-center justify-end gap-1 rounded px-0.5 transition-colors cursor-default ${
                    isHovered ? "bg-white/[0.04]" : ""
                  }`}
                >
                  <div className="w-full h-9 flex items-end justify-center gap-0.5 border-b border-white/10">
                    {salesPct > 0 ? (
                      <div
                        style={{ height: `${salesPct}%` }}
                        className="w-2 rounded-t bg-emerald-400 transition-all"
                      />
                    ) : (
                      <span className="w-2 h-[2px] rounded bg-white/15 mb-[1px]" />
                    )}
                    {expPct > 0 && (
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-1.5 rounded-t bg-amber-400 transition-all"
                      />
                    )}
                  </div>
                  <span
                    style={{
                      color: isHovered
                        ? "var(--sbt-text-main)"
                        : "var(--sbt-text-muted)",
                    }}
                    className="text-[9px] font-mono leading-none"
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="flex items-center justify-between text-[10px] font-mono tabular-nums"
          >
            <span className="text-emerald-400 truncate">
              {activeHoveredDay
                ? `${activeHoveredDay.label}: ${currencySymbol} ${activeHoveredDay.sales.toLocaleString("en-PK")}`
                : `7d Sale: ${currencySymbol} ${analytics.sevenDaySalesTotal.toLocaleString("en-PK")}`}
            </span>
            <span className="text-amber-300 shrink-0">
              {activeHoveredDay
                ? `Exp ${currencySymbol} ${activeHoveredDay.expense.toLocaleString("en-PK")}`
                : `Exp ${currencySymbol} ${analytics.sevenDayExpenseTotal.toLocaleString("en-PK")}`}
            </span>
          </div>
        </div>

        {/* Settlement & Collection Split (4 cols) */}
        <div
          style={cardStyle}
          className="lg:col-span-4 p-2.5 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <Wallet className="h-3.5 w-3.5 text-sky-400" />
              <span>Settlement Mix</span>
            </div>
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[10px] font-mono tabular-nums"
            >
              Avg Bill: {currencySymbol}{" "}
              {analytics.avgOrderValue.toLocaleString("en-PK")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                border: "1px solid var(--sbt-border)",
              }}
              className="rounded-lg px-2 py-1"
            >
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px]"
              >
                Direct / Cash
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-emerald-400 truncate">
                {currencySymbol}{" "}
                {analytics.immediateCollection.toLocaleString("en-PK")}
              </div>
            </div>

            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("customer-ledger")}
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                border: "1px solid var(--sbt-border)",
              }}
              className="rounded-lg px-2 py-1 text-left hover:border-sky-400/40 disabled:cursor-not-allowed cursor-pointer transition"
            >
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px]"
              >
                Credit / Khata
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-sky-400 truncate">
                {currencySymbol}{" "}
                {analytics.creditSalesTotal.toLocaleString("en-PK")}
              </div>
            </button>
          </div>

          <div className="space-y-1">
            <div
              style={{ backgroundColor: "var(--sbt-subtle-bg)" }}
              className="h-1.5 w-full rounded-full overflow-hidden flex"
            >
              <div
                style={{ width: `${analytics.cashSharePercent}%` }}
                className="h-full bg-emerald-400 transition-all duration-300"
              />
              <div
                style={{
                  width: `${
                    metrics.totalSales > 0
                      ? Math.max(0, 100 - analytics.cashSharePercent)
                      : 0
                  }%`,
                }}
                className="h-full bg-sky-400 transition-all duration-300"
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-emerald-400">
                Cash {analytics.cashSharePercent}%
              </span>
              <div className="flex flex-wrap gap-1 justify-end">
                {analytics.paymentBreakdown
                  .filter((p) => p.mode !== "cash")
                  .slice(0, 2)
                  .map((entry) => (
                    <span
                      key={entry.mode}
                      style={{ color: "var(--sbt-text-muted)" }}
                    >
                      {entry.label} {entry.percent}%
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Ranked Watchlist: Top Revenue SKUs & Top Khata Dues (4 cols) */}
        <div
          style={cardStyle}
          className="lg:col-span-4 p-2.5 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold min-w-0">
              <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <div
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  border: "1px solid var(--sbt-border)",
                }}
                className="inline-flex rounded p-0.5 text-[10px]"
              >
                <button
                  type="button"
                  onClick={() => setWatchlistMode("items")}
                  className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer transition ${
                    watchlistMode === "items"
                      ? "bg-amber-500/20 text-amber-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Top SKUs
                </button>
                <button
                  type="button"
                  onClick={() => setWatchlistMode("dues")}
                  className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer transition ${
                    watchlistMode === "dues"
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Khata Dues
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={locked}
              onClick={() =>
                goTab(
                  watchlistMode === "items" ? "inventory" : "customer-ledger"
                )
              }
              style={{ color: "var(--sbt-primary)" }}
              className="text-[10px] font-semibold hover:underline disabled:opacity-40 cursor-pointer shrink-0"
            >
              {watchlistMode === "items" ? "Stock →" : "Ledgers →"}
            </button>
          </div>

          {watchlistMode === "items" ? (
            analytics.topSellingItems.length > 0 ? (
              <div className="space-y-1">
                {analytics.topSellingItems.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: "var(--sbt-subtle-bg)",
                      border: "1px solid var(--sbt-border)",
                    }}
                    className="rounded px-2 py-0.5 text-[10px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="font-mono text-slate-400">
                        0{idx + 1}
                      </span>
                      <span className="truncate font-semibold">{item.name}</span>
                      {item.urduName && (
                        <span
                          dir="rtl"
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="font-urdu text-[10px] truncate"
                        >
                          {item.urduName}
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-bold tabular-nums text-emerald-400 shrink-0">
                      {currencySymbol} {item.revenue.toLocaleString("en-PK")}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] py-3 text-center"
              >
                No item sales in {activePeriodLabel}.
              </div>
            )
          ) : analytics.topReceivables.length > 0 ? (
            <div className="space-y-1">
              {analytics.topReceivables.map((cust, idx) => (
                <button
                  key={cust.id}
                  type="button"
                  disabled={locked}
                  onClick={() => goTab("customer-ledger")}
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="w-full rounded px-2 py-0.5 text-[10px] flex items-center justify-between gap-2 hover:border-sky-400/40 cursor-pointer text-left transition"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="font-mono text-slate-400">0{idx + 1}</span>
                    <span className="truncate font-semibold">{cust.name}</span>
                  </div>
                  <span className="font-mono font-bold tabular-nums text-sky-400 shrink-0">
                    {currencySymbol} {cust.due.toLocaleString("en-PK")}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[11px] py-3 text-center"
            >
              No pending customer dues.
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Recent Invoices & Stock Risk Watchlist */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2 lg:overflow-hidden">
        {/* Recent Invoices */}
        <div
          style={cardStyle}
          className="lg:col-span-7 min-h-[190px] lg:h-full lg:min-h-0 flex flex-col overflow-hidden"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="px-3 py-1.5 flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-xs font-bold tracking-tight">
                Recent Invoices
              </span>
              <span
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  color: "var(--sbt-text-muted)",
                  border: "1px solid var(--sbt-border)",
                }}
                className="px-1.5 py-0.5 rounded-full font-mono text-[10px] tabular-nums"
              >
                {recentInvoices.length}
              </span>
            </div>
            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("invoice-history")}
              style={{ color: "var(--sbt-primary)" }}
              className="text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
            >
              View All →
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  borderBottom: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="sticky top-0 z-10 text-[10px] uppercase tracking-wider"
              >
                <tr>
                  <th className="py-1.5 px-3 font-semibold">Invoice #</th>
                  <th className="py-1.5 px-3 font-semibold">Date</th>
                  <th className="py-1.5 px-3 font-semibold">Customer</th>
                  <th className="py-1.5 px-3 font-semibold">Mode</th>
                  <th className="py-1.5 px-3 font-semibold text-right">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs">
                      <div className="inline-flex flex-col items-center gap-2">
                        <span style={{ color: "var(--sbt-text-muted)" }}>
                          No invoices recorded in {activePeriodLabel}.
                        </span>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => goTab("new-invoice")}
                          style={{
                            backgroundColor: "var(--sbt-primary)",
                            color: "#ffffff",
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold hover:opacity-95 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Create First Invoice</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => goTab("invoice-history")}
                      style={{ borderBottom: "1px solid var(--sbt-border)" }}
                      className="transition-colors hover:bg-white/[0.03] cursor-pointer"
                    >
                      <td
                        style={{ color: "var(--sbt-primary)" }}
                        className="py-1.5 px-3 font-mono font-semibold text-[11px] whitespace-nowrap"
                      >
                        {inv.invoiceNumber}
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-1.5 px-3 font-mono text-[10px] whitespace-nowrap"
                      >
                        {formatCompactDate(inv.dateIso)}
                      </td>
                      <td className="py-1.5 px-3 font-medium truncate max-w-[150px]">
                        {inv.customerName || "Walk-in Customer"}
                      </td>
                      <td className="py-1.5 px-3 whitespace-nowrap">
                        <span
                          style={{
                            backgroundColor: "var(--sbt-subtle-bg)",
                            border: "1px solid var(--sbt-border)",
                            color: "var(--sbt-text-muted)",
                          }}
                          className="px-1.5 py-0.5 rounded text-[10px] capitalize"
                        >
                          {getPaymentModeLabel(inv.paymentMode)}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-400 whitespace-nowrap">
                        <span className="inline-flex items-center justify-end gap-1">
                          <ArrowDownLeft className="h-3 w-3 text-emerald-400/80" />
                          {currencySymbol}{" "}
                          {(inv.totals?.grandTotal || 0).toLocaleString(
                            "en-PK"
                          )}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stock Risk Watchlist */}
        <div
          style={cardStyle}
          className="lg:col-span-5 min-h-[190px] lg:h-full lg:min-h-0 flex flex-col overflow-hidden"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="px-3 py-1.5 flex items-center justify-between gap-1 shrink-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="text-xs font-bold tracking-tight truncate">
                Stock Reorder Watch
              </span>
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((prev) => (prev === "low" ? "all" : "low"))
                  }
                  className={`px-1.5 py-0.5 rounded-full font-mono text-[9px] font-semibold tabular-nums leading-none cursor-pointer transition ${
                    stockFilter === "low"
                      ? "bg-amber-400 text-slate-950"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/25 hover:bg-amber-500/25"
                  }`}
                >
                  {analytics.lowStockCount} Low
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((prev) => (prev === "out" ? "all" : "out"))
                  }
                  className={`px-1.5 py-0.5 rounded-full font-mono text-[9px] font-semibold tabular-nums leading-none cursor-pointer transition ${
                    stockFilter === "out"
                      ? "bg-rose-400 text-slate-950"
                      : "bg-rose-500/15 text-rose-400 border border-rose-500/25 hover:bg-rose-500/25"
                  }`}
                >
                  {analytics.outOfStockCount} Out
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("inventory")}
              style={{ color: "var(--sbt-primary)" }}
              className="text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer shrink-0"
            >
              Manage Stock →
            </button>
          </div>

          <div
            className="flex-1 min-h-0 overflow-auto divide-y"
            style={{ borderColor: "var(--sbt-border)" }}
          >
            {analytics.filteredStockAlerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="text-xs font-semibold text-emerald-400">
                  {stockFilter === "low"
                    ? "No low-stock reorder items right now."
                    : stockFilter === "out"
                    ? "No out-of-stock items right now."
                    : "Inventory stock health is optimal."}
                </div>
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] mt-0.5 font-mono tabular-nums"
                >
                  {analytics.stockHealthPercent}% healthy · {metrics.activeSkus}{" "}
                  SKUs
                </div>
              </div>
            ) : (
              analytics.filteredStockAlerts.map((item) => (
                <div
                  key={item.id}
                  onClick={() => goTab("inventory")}
                  style={{ borderColor: "var(--sbt-border)" }}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs transition-colors hover:bg-white/[0.03] cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold truncate">
                        {item.name}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 leading-none ${
                          item.isOut
                            ? "bg-rose-500/15 text-rose-400 border border-rose-500/25"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                        }`}
                      >
                        {item.isOut ? "Out" : "Low"}
                      </span>
                    </div>
                    {item.urduName && (
                      <div
                        dir="rtl"
                        className="font-urdu text-xs truncate"
                        style={{ color: "var(--sbt-text-muted)" }}
                      >
                        {item.urduName}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0 font-mono font-bold tabular-nums">
                    <span
                      style={{
                        color: item.isOut ? "var(--sbt-danger)" : "#f59e0b",
                      }}
                    >
                      {item.qty}
                    </span>{" "}
                    <span
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="font-sans font-normal text-[10px]"
                    >
                      {item.unit}
                    </span>
                    {!item.isOut && item.minStock > 0 && (
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[9px] font-normal"
                      >
                        min {item.minStock}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};