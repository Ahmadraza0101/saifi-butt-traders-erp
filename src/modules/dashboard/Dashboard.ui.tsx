"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Coins,
  Flame,
  Layers,
  Lock,
  TrendingUp,
  Users,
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
  getItemTotalStock,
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
  calculateDashboardMetrics,
  getLowStockAlertItems,
  getRecentDashboardInvoices,
} from "./Dashboard.logic";

type PeriodFilter = "all" | "today" | "7d" | "30d";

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

const PAYMENT_MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  bankTransfer: "Bank",
  cheque: "Cheque",
  mobileWallet: "Wallet",
  creditAccount: "Credit",
};

function getItemPricing(item: InventoryItemRecord): {
  salePrice: number;
  purchasePrice: number;
} {
  const raw = item as unknown as {
    salePrice?: number;
    purchasePrice?: number;
    costPrice?: number;
  };
  return {
    salePrice: Number(raw.salePrice ?? raw.purchasePrice ?? raw.costPrice ?? 0),
    purchasePrice: Number(
      raw.purchasePrice ?? raw.costPrice ?? raw.salePrice ?? 0
    ),
  };
}

function parseValidDate(dateInput?: string): Date | null {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isWithinPeriod(
  dateInput: string | undefined,
  period: PeriodFilter
): boolean {
  if (period === "all") return true;
  const dt = parseValidDate(dateInput);
  if (!dt) return true;

  const now = new Date();
  if (period === "today") {
    return (
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate()
    );
  }

  const days = period === "7d" ? 7 : 30;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  return dt.getTime() >= cutoff.getTime();
}

function toDayKey(dateInput?: string): string {
  const parsed = parseValidDate(dateInput) ?? new Date();
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatShortDay(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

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
  const [period, setPeriod] = useState<PeriodFilter>("all");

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
    () => getRecentDashboardInvoices(periodInvoices, selectedWarehouseId, 5),
    [periodInvoices, selectedWarehouseId]
  );

  const lowStockAlerts = useMemo(
    () => getLowStockAlertItems(inventoryItems, selectedWarehouseId, 5),
    [inventoryItems, selectedWarehouseId]
  );

  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const netOperating = metrics.totalSales - metrics.totalExpenses;

  const analytics = useMemo(() => {
    const scopedInvoices =
      !selectedWarehouseId || selectedWarehouseId === "ALL"
        ? periodInvoices
        : periodInvoices.filter((inv) => inv.warehouseId === selectedWarehouseId);

    const scopedExpenses =
      !selectedWarehouseId || selectedWarehouseId === "ALL"
        ? periodExpenses
        : periodExpenses.filter(
            (exp) => !exp.warehouseId || exp.warehouseId === selectedWarehouseId
          );

    const avgOrderValue =
      scopedInvoices.length > 0
        ? Math.round(metrics.totalSales / scopedInvoices.length)
        : 0;

    const stockValue = inventoryItems.reduce((sum, item) => {
      const qty = getItemTotalStock(item, selectedWarehouseId);
      const { salePrice } = getItemPricing(item);
      return sum + Math.max(0, qty) * Math.max(0, salePrice);
    }, 0);

    const stockCostValue = inventoryItems.reduce((sum, item) => {
      const qty = getItemTotalStock(item, selectedWarehouseId);
      const { purchasePrice } = getItemPricing(item);
      return sum + Math.max(0, qty) * Math.max(0, purchasePrice);
    }, 0);

    const healthySkuCount = Math.max(
      0,
      metrics.activeSkus - metrics.lowOrOutStockCount
    );
    const stockHealthPercent =
      metrics.activeSkus > 0
        ? Math.round((healthySkuCount / metrics.activeSkus) * 100)
        : 100;

    let immediateCollection = 0;
    let creditSalesTotal = 0;
    const modeTotals = new Map<string, number>();
    const itemSalesMap = new Map<
      string,
      {
        id: string;
        name: string;
        urduName?: string;
        revenue: number;
        qty: number;
      }
    >();

    for (const inv of scopedInvoices) {
      const mode = inv.paymentMode || "cash";
      const amt = Number(inv.totals?.grandTotal ?? 0);
      modeTotals.set(mode, (modeTotals.get(mode) ?? 0) + amt);

      if (mode === "creditAccount") {
        creditSalesTotal += amt;
      } else {
        immediateCollection += amt;
      }

      const lineItems = Array.isArray(inv.items) ? inv.items : [];
      for (const line of lineItems) {
        const key = line.itemId || line.sku || line.name;
        const prev = itemSalesMap.get(key) ?? {
          id: key,
          name: line.name || line.sku || "Item",
          urduName: line.urduName,
          revenue: 0,
          qty: 0,
        };
        prev.revenue += Number(
          line.lineTotal ?? Number(line.qty || 0) * Number(line.unitPrice || 0)
        );
        prev.qty += Number(line.qty ?? 0);
        if (!prev.urduName && line.urduName) {
          prev.urduName = line.urduName;
        }
        itemSalesMap.set(key, prev);
      }
    }

    const topSellingItems = Array.from(itemSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 3);

    const paymentBreakdown = Array.from(modeTotals.entries())
      .map(([mode, amount]) => ({
        mode,
        label: PAYMENT_MODE_LABELS[mode] || mode,
        amount,
        percent:
          metrics.totalSales > 0
            ? Math.min(100, Math.round((amount / metrics.totalSales) * 100))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const expenseRatio =
      metrics.totalSales > 0
        ? Math.min(
            100,
            Math.round((metrics.totalExpenses / metrics.totalSales) * 100)
          )
        : metrics.totalExpenses > 0
          ? 100
          : 0;

    const netLedgerPosition =
      metrics.customerReceivable - metrics.supplierPayable;

    const topReceivables = [...customerAccounts]
      .map((acc) => {
        const raw = acc as unknown as {
          balance?: number;
          receivable?: number;
          name?: string;
          customerName?: string;
        };
        const due =
          typeof raw.receivable === "number"
            ? raw.receivable
            : Number(raw.balance ?? 0);
        return {
          id: acc.id,
          name: raw.name || raw.customerName || "Customer",
          due,
        };
      })
      .filter((c) => c.due > 0)
      .sort((a, b) => b.due - a.due)
      .slice(0, 3);

    const salesByDay = new Map<string, number>();
    const expByDay = new Map<string, number>();

    for (const inv of scopedInvoices) {
      const key = toDayKey(inv.dateIso);
      salesByDay.set(
        key,
        (salesByDay.get(key) ?? 0) + Number(inv.totals?.grandTotal ?? 0)
      );
    }

    for (const exp of scopedExpenses) {
      const key = toDayKey(exp.dateIso);
      expByDay.set(key, (expByDay.get(key) ?? 0) + Number(exp.amount ?? 0));
    }

    const daysSeries: {
      key: string;
      label: string;
      sales: number;
      expense: number;
    }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = toDayKey(d.toISOString());
      daysSeries.push({
        key,
        label: formatShortDay(d),
        sales: salesByDay.get(key) ?? 0,
        expense: expByDay.get(key) ?? 0,
      });
    }

    const maxSeriesValue = Math.max(
      1,
      ...daysSeries.flatMap((d) => [d.sales, d.expense])
    );

    return {
      avgOrderValue,
      stockValue,
      stockCostValue,
      healthySkuCount,
      stockHealthPercent,
      immediateCollection,
      creditSalesTotal,
      paymentBreakdown,
      topSellingItems,
      expenseRatio,
      netLedgerPosition,
      topReceivables,
      daysSeries,
      maxSeriesValue,
    };
  }, [
    periodInvoices,
    periodExpenses,
    selectedWarehouseId,
    metrics.totalSales,
    metrics.totalExpenses,
    metrics.activeSkus,
    metrics.lowOrOutStockCount,
    metrics.customerReceivable,
    metrics.supplierPayable,
    inventoryItems,
    customerAccounts,
  ]);

  const goTab = (tab: TabId) => {
    if (locked) return;
    onNavigateTab?.(tab);
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-2 overflow-hidden"
    >
      {/* Lock Banner */}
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
              "Subscription expired. Dashboard actions remain locked until renewal."}
          </span>
        </div>
      )}

      {/* Row 1: 4 Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        {/* Total Sales */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("invoice-history")}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-emerald-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500/40 via-emerald-400 to-emerald-500/40" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">
              Total Sales ({metrics.totalInvoicesCount})
            </span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400 shrink-0">
              <TrendingUp className="h-3 w-3" />
            </span>
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight">
            {currencySymbol} {metrics.totalSales.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span style={{ color: "var(--sbt-text-muted)" }}>Net operating</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                netOperating >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {netOperating >= 0 ? "+" : ""}
              {netOperating.toLocaleString()}
            </span>
          </div>
        </button>

        {/* Total Expenses & Burn Ratio */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("expenses")}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-amber-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-500/40 via-amber-400 to-amber-500/40" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between gap-1"
          >
            <span className="truncate">Total Expenses</span>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/15 text-amber-400 shrink-0">
              <Coins className="h-3 w-3" />
            </span>
          </div>
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight">
            {currencySymbol} {metrics.totalExpenses.toLocaleString()}
          </div>
          <div className="mt-1 space-y-0.5">
            <div className="flex items-center justify-between text-[10px]">
              <span style={{ color: "var(--sbt-text-muted)" }}>
                Expense / Sales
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

        {/* Receivable / Payable */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("customer-ledger")}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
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
              {metrics.customerReceivable.toLocaleString()}
            </span>
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="mx-1 font-normal"
            >
              /
            </span>
            <span className="text-rose-400">
              {metrics.supplierPayable.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span style={{ color: "var(--sbt-text-muted)" }}>Net Khata</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                analytics.netLedgerPosition >= 0
                  ? "text-sky-400"
                  : "text-rose-400"
              }`}
            >
              {analytics.netLedgerPosition >= 0 ? "+" : ""}
              {analytics.netLedgerPosition.toLocaleString()}
            </span>
          </div>
        </button>

        {/* Stock Valuation & Health */}
        <button
          type="button"
          disabled={locked}
          onClick={() => goTab("inventory")}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="group relative overflow-hidden p-2.5 text-left flex flex-col justify-between transition hover:border-indigo-500/50 hover:bg-white/[0.015] disabled:cursor-not-allowed cursor-pointer"
        >
          <span
            className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${
              metrics.lowOrOutStockCount > 0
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
          <div className="text-base font-bold font-mono tabular-nums mt-1 tracking-tight">
            {currencySymbol} {analytics.stockValue.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="font-mono tabular-nums truncate"
            >
              Cost: {analytics.stockCostValue.toLocaleString()}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums shrink-0 ${
                metrics.lowOrOutStockCount > 0
                  ? "text-rose-400"
                  : "text-emerald-400"
              }`}
            >
              {metrics.lowOrOutStockCount} low/out
            </span>
          </div>
        </button>
      </div>

      {/* Row 2: 7-Day Trend + Cash vs Credit & Channels + Top Items & Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 shrink-0">
        {/* 7-Day Trend + Period Switcher (4 cols) */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-4 p-2 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between gap-1 text-xs">
            <div className="flex items-center gap-1.5 font-bold min-w-0">
              <BarChart3 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">7-Day Sales Pulse</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {(["today", "7d", "30d", "all"] as PeriodFilter[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  style={{
                    backgroundColor:
                      period === key
                        ? "var(--sbt-primary)"
                        : "var(--sbt-subtle-bg)",
                    color: period === key ? "#ffffff" : "var(--sbt-text-muted)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase cursor-pointer transition"
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 items-end h-12">
            {analytics.daysSeries.map((day) => {
              const salesPct = Math.max(
                8,
                Math.round((day.sales / analytics.maxSeriesValue) * 100)
              );
              const expPct =
                day.expense > 0
                  ? Math.max(
                      8,
                      Math.round((day.expense / analytics.maxSeriesValue) * 100)
                    )
                  : 0;

              return (
                <div
                  key={day.key}
                  title={`${day.label}: Sales ${currencySymbol} ${day.sales.toLocaleString()} | Exp ${currencySymbol} ${day.expense.toLocaleString()}`}
                  className="h-full flex flex-col items-center justify-end gap-0.5"
                >
                  <div className="w-full h-9 flex items-end justify-center gap-0.5">
                    <div
                      style={{ height: `${salesPct}%` }}
                      className="w-2 rounded-t bg-emerald-400/85"
                    />
                    {expPct > 0 && (
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-1.5 rounded-t bg-amber-400/85"
                      />
                    )}
                  </div>
                  <span
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-[9px] font-mono leading-none"
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cash vs Credit + Payment Mode Breakdown (4 cols) */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-4 p-2 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <Wallet className="h-3.5 w-3.5 text-sky-400" />
              <span>Cash vs Credit</span>
            </div>
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[10px] font-mono tabular-nums"
            >
              Avg: {currencySymbol} {analytics.avgOrderValue.toLocaleString()}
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
                {analytics.immediateCollection.toLocaleString()}
              </div>
            </div>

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
                Credit / Khata
              </div>
              <div className="font-mono text-xs font-bold tabular-nums text-sky-400 truncate">
                {currencySymbol}{" "}
                {analytics.creditSalesTotal.toLocaleString()}
              </div>
            </div>
          </div>

          {analytics.paymentBreakdown.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {analytics.paymentBreakdown.slice(0, 4).map((entry) => (
                <span
                  key={entry.mode}
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums"
                >
                  {entry.label}: {entry.percent}%
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Top Selling Items & Customer Dues Watchlist (4 cols) */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-4 p-2 flex flex-col justify-between gap-1.5"
        >
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <span>Top Moving & Dues</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <button
                type="button"
                disabled={locked}
                onClick={() => goTab("customer-ledger")}
                style={{ color: "var(--sbt-primary)" }}
                className="hover:underline disabled:opacity-40 cursor-pointer"
              >
                Khata
              </button>
              <span style={{ color: "var(--sbt-text-muted)" }}>•</span>
              <button
                type="button"
                disabled={locked}
                onClick={() => goTab("supplier-ledger")}
                style={{ color: "var(--sbt-primary)" }}
                className="hover:underline disabled:opacity-40 cursor-pointer inline-flex items-center gap-0.5"
              >
                <Users className="h-3 w-3" />
                <span>Supp.</span>
              </button>
            </div>
          </div>

          {analytics.topSellingItems.length > 0 ? (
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
                    <span className="truncate font-medium">
                      #{idx + 1} {item.name}
                    </span>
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
                  <span className="font-mono font-semibold tabular-nums text-emerald-400 shrink-0">
                    {currencySymbol} {item.revenue.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : analytics.topReceivables.length > 0 ? (
            <div className="space-y-1">
              {analytics.topReceivables.map((cust) => (
                <div
                  key={cust.id}
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="rounded px-2 py-0.5 text-[10px] flex items-center justify-between gap-2"
                >
                  <span className="truncate font-medium">{cust.name}</span>
                  <span className="font-mono font-semibold tabular-nums text-sky-400 shrink-0">
                    {currencySymbol} {cust.due.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[11px] py-2"
            >
              No item sales or pending customer dues yet.
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Recent Invoices + Low Stock Alerts */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
        {/* Recent Invoices */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-7 h-full min-h-0 flex flex-col overflow-hidden"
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
                    <td
                      colSpan={4}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-8 text-center text-xs"
                    >
                      No invoices created yet.
                    </td>
                  </tr>
                ) : (
                  recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      style={{ borderBottom: "1px solid var(--sbt-border)" }}
                      className="transition-colors hover:bg-white/[0.03]"
                    >
                      <td
                        style={{ color: "var(--sbt-primary)" }}
                        className="py-1.5 px-3 font-mono font-semibold text-[11px]"
                      >
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-1.5 px-3 font-medium truncate max-w-[160px]">
                        {inv.customerName || "Walk-in Customer"}
                      </td>
                      <td className="py-1.5 px-3">
                        <span
                          style={{
                            backgroundColor: "var(--sbt-subtle-bg)",
                            border: "1px solid var(--sbt-border)",
                            color: "var(--sbt-text-muted)",
                          }}
                          className="px-1.5 py-0.5 rounded text-[10px] capitalize"
                        >
                          {PAYMENT_MODE_LABELS[inv.paymentMode] ||
                            inv.paymentMode ||
                            "Cash"}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                        <span className="inline-flex items-center justify-end gap-1">
                          <ArrowDownLeft className="h-3 w-3 text-emerald-400/80" />
                          {currencySymbol}{" "}
                          {(inv.totals?.grandTotal || 0).toLocaleString()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-5 h-full min-h-0 flex flex-col overflow-hidden"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="px-3 py-1.5 flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-xs font-bold tracking-tight">
                Low / Out of Stock
              </span>
            </div>
            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("inventory")}
              style={{ color: "var(--sbt-primary)" }}
              className="text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
            >
              Manage Stock →
            </button>
          </div>

          <div
            className="flex-1 min-h-0 overflow-auto divide-y"
            style={{ borderColor: "var(--sbt-border)" }}
          >
            {lowStockAlerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <div className="mb-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="text-xs font-semibold text-emerald-400">
                  All tracked items have healthy stock levels.
                </div>
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] mt-0.5"
                >
                  Stock health at {analytics.stockHealthPercent}% across{" "}
                  {metrics.activeSkus} SKUs.
                </div>
              </div>
            ) : (
              lowStockAlerts.map((item) => (
                <div
                  key={item.id}
                  style={{ borderColor: "var(--sbt-border)" }}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs transition-colors hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{item.name}</div>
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
                        color:
                          item.qty <= 0 ? "var(--sbt-danger)" : "#f59e0b",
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