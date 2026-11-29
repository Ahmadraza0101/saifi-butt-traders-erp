import {
  CustomerLedgerAccount,
  getCustomerBalance,
} from "@/modules/customer-ledger/CustomerLedger.logic";
import { ExpenseRecord } from "@/modules/expenses/Expenses.logic";
import {
  calculateInventorySummary,
  getItemTotalStock,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import {
  ExtendedSettingsState,
  getEffectiveLowStockThreshold,
} from "@/modules/settings/Settings.logic";
import {
  getSupplierBalance,
  SupplierLedgerAccount,
} from "@/modules/supplier-ledger/SupplierLedger.logic";
import { ErpSettingsState } from "@/types/erp.types";

export type DashboardPeriodFilter = "all" | "today" | "7d" | "30d";
export type DashboardStockFilterMode = "all" | "low" | "out";

export interface DashboardMetrics {
  totalSales: number;
  totalInvoicesCount: number;
  totalExpenses: number;
  netCashFlow: number;
  customerReceivable: number;
  supplierPayable: number;
  activeSkus: number;
  lowOrOutStockCount: number;
}

export interface LowStockAlertItem {
  id: string;
  sku: string;
  name: string;
  urduName?: string;
  qty: number;
  reorderLevel: number;
  unit: string;
}

export interface EnrichedStockAlertItem extends LowStockAlertItem {
  minStock: number;
  isOut: boolean;
}

export interface TopSellingItemRow {
  id: string;
  name: string;
  urduName?: string;
  revenue: number;
  qty: number;
}

export interface TopReceivableRow {
  id: string;
  name: string;
  due: number;
}

export interface PaymentBreakdownRow {
  mode: string;
  label: string;
  amount: number;
  percent: number;
}

export interface SevenDayTrendPoint {
  key: string;
  label: string;
  sales: number;
  expense: number;
}

export interface DashboardAnalytics {
  avgOrderValue: number;
  stockValue: number;
  stockCostValue: number;
  totalAlertCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  healthySkuCount: number;
  stockHealthPercent: number;
  immediateCollection: number;
  creditSalesTotal: number;
  cashSharePercent: number;
  paymentBreakdown: PaymentBreakdownRow[];
  topSellingItems: TopSellingItemRow[];
  expenseRatio: number;
  netLedgerPosition: number;
  topReceivables: TopReceivableRow[];
  daysSeries: SevenDayTrendPoint[];
  maxSeriesValue: number;
  sevenDaySalesTotal: number;
  sevenDayExpenseTotal: number;
  enrichedStockAlerts: EnrichedStockAlertItem[];
  filteredStockAlerts: EnrichedStockAlertItem[];
}

const PAYMENT_MODE_LABELS: Record<string, string> = {
  cash: "Cash",
  bankTransfer: "Bank",
  cheque: "Cheque",
  mobileWallet: "Wallet",
  creditAccount: "Credit",
};

function safeNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function roundMoney(value: number): number {
  return Math.round(safeNum(value, 0) * 100) / 100;
}

export function getPaymentModeLabel(mode?: string): string {
  if (!mode) return "Cash";
  return PAYMENT_MODE_LABELS[mode] || mode;
}

export function getItemPricing(item: InventoryItemRecord): {
  salePrice: number;
  purchasePrice: number;
} {
  const raw = item as unknown as {
    salePrice?: number;
    retailPrice?: number;
    rate?: number;
    purchasePrice?: number;
    costPrice?: number;
    unitCost?: number;
  };
  const purchase = safeNum(
    raw.purchasePrice ?? raw.costPrice ?? raw.unitCost,
    0
  );
  const sale = safeNum(
    raw.salePrice ?? raw.retailPrice ?? raw.rate ?? purchase,
    0
  );
  return {
    salePrice: Math.max(0, sale),
    purchasePrice: Math.max(0, purchase),
  };
}

export function getItemMinStock(
  item: InventoryItemRecord,
  settings?: ErpSettingsState
): number {
  const raw = item as unknown as {
    minStock?: number;
    minStockLevel?: number;
    reorderLevel?: number;
    lowStockThreshold?: number;
  };
  const itemLevel = safeNum(
    raw.minStock ??
      raw.minStockLevel ??
      raw.reorderLevel ??
      raw.lowStockThreshold,
    Number.NaN
  );
  if (Number.isFinite(itemLevel) && itemLevel >= 0) {
    return itemLevel;
  }
  return settings ? getEffectiveLowStockThreshold(settings) : 10;
}

export function parseValidDate(dateInput?: string): Date | null {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatCompactDate(dateInput?: string): string {
  const dt = parseValidDate(dateInput);
  if (!dt) return "—";
  return dt.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
  });
}

export function isWithinPeriod(
  dateInput: string | undefined,
  period: DashboardPeriodFilter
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

export function toDayKey(dateInput?: string): string {
  const parsed = parseValidDate(dateInput) ?? new Date();
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatShortDay(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

export function formatSignedAmount(symbol: string, value: number): string {
  const clean = roundMoney(value);
  const prefix = clean > 0 ? "+" : clean < 0 ? "-" : "";
  return `${prefix}${symbol} ${Math.abs(clean).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  })}`;
}

export function calculateDashboardMetrics(params: {
  invoices: SavedInvoiceRecord[];
  expenses: ExpenseRecord[];
  customerAccounts: CustomerLedgerAccount[];
  supplierAccounts: SupplierLedgerAccount[];
  inventoryItems: InventoryItemRecord[];
  selectedWarehouseId?: string;
}): DashboardMetrics {
  const whId = params.selectedWarehouseId || "ALL";

  const scopedInvoices =
    whId !== "ALL"
      ? (params.invoices || []).filter((inv) => inv.warehouseId === whId)
      : params.invoices || [];

  const scopedExpenses =
    whId !== "ALL"
      ? (params.expenses || []).filter(
          (exp) => !exp.warehouseId || exp.warehouseId === whId
        )
      : params.expenses || [];

  const scopedCustomers =
    whId !== "ALL"
      ? (params.customerAccounts || []).filter((c) => c.warehouseId === whId)
      : params.customerAccounts || [];

  const scopedSuppliers =
    whId !== "ALL"
      ? (params.supplierAccounts || []).filter((s) => s.warehouseId === whId)
      : params.supplierAccounts || [];

  const totalSales = scopedInvoices.reduce(
    (sum, inv) => sum + safeNum(inv.totals?.grandTotal, 0),
    0
  );

  const totalExpenses = scopedExpenses.reduce(
    (sum, exp) => sum + safeNum(exp.amount, 0),
    0
  );

  const customerReceivable = scopedCustomers.reduce((sum, acc) => {
    const bal = getCustomerBalance(acc);
    return bal > 0 ? sum + bal : sum;
  }, 0);

  const supplierPayable = scopedSuppliers.reduce((sum, acc) => {
    const bal = getSupplierBalance(acc);
    return bal > 0 ? sum + bal : sum;
  }, 0);

  const invSummary = calculateInventorySummary(params.inventoryItems || [], whId);

  return {
    totalSales: roundMoney(totalSales),
    totalInvoicesCount: scopedInvoices.length,
    totalExpenses: roundMoney(totalExpenses),
    netCashFlow: roundMoney(totalSales - totalExpenses),
    customerReceivable: roundMoney(customerReceivable),
    supplierPayable: roundMoney(supplierPayable),
    activeSkus: invSummary.totalSkus,
    lowOrOutStockCount: invSummary.lowStockCount + invSummary.outOfStockCount,
  };
}

export function getRecentDashboardInvoices(
  invoices: SavedInvoiceRecord[],
  selectedWarehouseId = "ALL",
  limit = 6
): SavedInvoiceRecord[] {
  const scoped =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? (invoices || []).filter((inv) => inv.warehouseId === selectedWarehouseId)
      : invoices || [];

  return scoped.slice(0, Math.max(0, limit));
}

export function getLowStockAlertItems(
  items: InventoryItemRecord[],
  selectedWarehouseId = "ALL",
  limit = 6,
  settings?: ErpSettingsState
): LowStockAlertItem[] {
  const defaultThreshold = settings
    ? getEffectiveLowStockThreshold(settings)
    : 10;

  return (items || [])
    .map((item) => {
      const qty = safeNum(getItemTotalStock(item, selectedWarehouseId), 0);
      const reorderLevel = safeNum(item.reorderLevel, defaultThreshold);
      return {
        id: item.id,
        sku: item.sku,
        name: item.name,
        urduName: item.urduName,
        qty,
        reorderLevel,
        unit: item.unit || "pcs",
      };
    })
    .filter((row) => row.qty <= row.reorderLevel)
    .slice(0, Math.max(0, limit));
}

export function buildDashboardAnalytics(params: {
  allInvoices: SavedInvoiceRecord[];
  allExpenses: ExpenseRecord[];
  periodInvoices: SavedInvoiceRecord[];
  customerAccounts: CustomerLedgerAccount[];
  inventoryItems: InventoryItemRecord[];
  selectedWarehouseId?: string;
  stockFilter?: DashboardStockFilterMode;
  metrics: DashboardMetrics;
  settings?: ErpSettingsState;
}): DashboardAnalytics {
  const whId = params.selectedWarehouseId || "ALL";
  const stockFilter = params.stockFilter || "all";
  const { metrics, settings } = params;
  const ext = settings as ExtendedSettingsState | undefined;
  const showZeroAlerts = ext?.autoAlertOnZeroStock !== false;
  const defaultMinStock = settings
    ? getEffectiveLowStockThreshold(settings)
    : 10;

  const scopedInvoices =
    whId !== "ALL"
      ? (params.periodInvoices || []).filter((inv) => inv.warehouseId === whId)
      : params.periodInvoices || [];

  const allScopedInvoices =
    whId !== "ALL"
      ? (params.allInvoices || []).filter((inv) => inv.warehouseId === whId)
      : params.allInvoices || [];

  const allScopedExpenses =
    whId !== "ALL"
      ? (params.allExpenses || []).filter(
          (exp) => !exp.warehouseId || exp.warehouseId === whId
        )
      : params.allExpenses || [];

  const baseStockAlerts = getLowStockAlertItems(
    params.inventoryItems || [],
    whId,
    50,
    settings
  );

  const itemById = new Map<string, InventoryItemRecord>();
  for (const invItem of params.inventoryItems || []) {
    itemById.set(invItem.id, invItem);
  }

  const enrichedStockAlerts: EnrichedStockAlertItem[] = baseStockAlerts
    .map((alert) => {
      const matched = itemById.get(alert.id);
      const minStock = matched
        ? getItemMinStock(matched, settings)
        : alert.reorderLevel || defaultMinStock;
      return {
        ...alert,
        minStock,
        isOut: alert.qty <= 0,
      };
    })
    .filter((item) => (item.isOut ? showZeroAlerts : true));

  const knownIds = new Set(enrichedStockAlerts.map((a) => a.id));
  for (const invItem of params.inventoryItems || []) {
    if (knownIds.has(invItem.id)) continue;
    const qty = safeNum(getItemTotalStock(invItem, whId), 0);
    const minStock = getItemMinStock(invItem, settings);
    const isOut = qty <= 0;
    if (isOut && !showZeroAlerts) continue;
    if (qty <= minStock && minStock >= 0) {
      const raw = invItem as unknown as {
        sku?: string;
        name?: string;
        urduName?: string;
        unit?: string;
      };
      enrichedStockAlerts.push({
        id: invItem.id,
        sku: raw.sku || invItem.id,
        name: raw.name || "Item",
        urduName: raw.urduName,
        qty,
        reorderLevel: minStock,
        unit: raw.unit || "pcs",
        minStock,
        isOut,
      });
    }
  }

  const lowStockCount = enrichedStockAlerts.filter((i) => !i.isOut).length;
  const outOfStockCount = enrichedStockAlerts.filter((i) => i.isOut).length;

  let filteredStockAlerts: EnrichedStockAlertItem[];
  if (stockFilter === "low") {
    filteredStockAlerts = enrichedStockAlerts.filter((i) => !i.isOut).slice(0, 6);
  } else if (stockFilter === "out") {
    filteredStockAlerts = enrichedStockAlerts.filter((i) => i.isOut).slice(0, 6);
  } else {
    const lowItems = enrichedStockAlerts.filter((i) => !i.isOut);
    const outItems = enrichedStockAlerts.filter((i) => i.isOut);
    const combined: EnrichedStockAlertItem[] = [];
    const maxLen = Math.max(lowItems.length, outItems.length);
    for (let i = 0; i < maxLen && combined.length < 6; i++) {
      if (i < lowItems.length && combined.length < 6) {
        combined.push(lowItems[i]);
      }
      if (i < outItems.length && combined.length < 6) {
        combined.push(outItems[i]);
      }
    }
    filteredStockAlerts = combined;
  }

  const avgOrderValue =
    scopedInvoices.length > 0
      ? Math.round(metrics.totalSales / scopedInvoices.length)
      : 0;

  let stockValue = 0;
  let stockCostValue = 0;
  for (const item of params.inventoryItems || []) {
    const qty = Math.max(0, safeNum(getItemTotalStock(item, whId), 0));
    const { salePrice, purchasePrice } = getItemPricing(item);
    stockValue += qty * salePrice;
    stockCostValue += qty * purchasePrice;
  }

  const totalAlertCount = Math.max(
    metrics.lowOrOutStockCount,
    enrichedStockAlerts.length
  );
  const healthySkuCount = Math.max(0, metrics.activeSkus - totalAlertCount);
  const stockHealthPercent =
    metrics.activeSkus > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((healthySkuCount / metrics.activeSkus) * 100))
        )
      : 100;

  let immediateCollection = 0;
  let creditSalesTotal = 0;
  const modeTotals = new Map<string, number>();
  const itemSalesMap = new Map<string, TopSellingItemRow>();

  for (const inv of scopedInvoices) {
    const mode = inv.paymentMode || "cash";
    const amt = safeNum(inv.totals?.grandTotal, 0);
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
      prev.revenue += safeNum(
        line.lineTotal,
        safeNum(line.qty, 0) * safeNum(line.unitPrice, 0)
      );
      prev.qty += safeNum(line.qty, 0);
      if (!prev.urduName && line.urduName) {
        prev.urduName = line.urduName;
      }
      itemSalesMap.set(key, prev);
    }
  }

  const cashSharePercent =
    metrics.totalSales > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((immediateCollection / metrics.totalSales) * 100))
        )
      : 0;

  const topSellingItems = Array.from(itemSalesMap.values())
    .map((row) => ({ ...row, revenue: roundMoney(row.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 3);

  const paymentBreakdown: PaymentBreakdownRow[] = Array.from(modeTotals.entries())
    .map(([mode, amount]) => ({
      mode,
      label: getPaymentModeLabel(mode),
      amount: roundMoney(amount),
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

  const netLedgerPosition = roundMoney(
    metrics.customerReceivable - metrics.supplierPayable
  );

  const scopedCustomers =
    whId !== "ALL"
      ? (params.customerAccounts || []).filter((c) => c.warehouseId === whId)
      : params.customerAccounts || [];

  const topReceivables: TopReceivableRow[] = scopedCustomers
    .map((acc) => {
      const due = roundMoney(getCustomerBalance(acc));
      return {
        id: acc.id,
        name: acc.name || "Customer",
        due,
      };
    })
    .filter((c) => c.due > 0)
    .sort((a, b) => b.due - a.due)
    .slice(0, 3);

  const salesByDay = new Map<string, number>();
  const expByDay = new Map<string, number>();

  for (const inv of allScopedInvoices) {
    const key = toDayKey(inv.dateIso);
    salesByDay.set(
      key,
      (salesByDay.get(key) ?? 0) + safeNum(inv.totals?.grandTotal, 0)
    );
  }

  for (const exp of allScopedExpenses) {
    const key = toDayKey(exp.dateIso);
    expByDay.set(key, (expByDay.get(key) ?? 0) + safeNum(exp.amount, 0));
  }

  const daysSeries: SevenDayTrendPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toDayKey(d.toISOString());
    daysSeries.push({
      key,
      label: formatShortDay(d),
      sales: roundMoney(salesByDay.get(key) ?? 0),
      expense: roundMoney(expByDay.get(key) ?? 0),
    });
  }

  const maxSeriesValue = Math.max(
    1,
    ...daysSeries.flatMap((d) => [d.sales, d.expense])
  );

  const sevenDaySalesTotal = roundMoney(
    daysSeries.reduce((sum, d) => sum + d.sales, 0)
  );
  const sevenDayExpenseTotal = roundMoney(
    daysSeries.reduce((sum, d) => sum + d.expense, 0)
  );

  return {
    avgOrderValue,
    stockValue: roundMoney(stockValue),
    stockCostValue: roundMoney(stockCostValue),
    totalAlertCount,
    lowStockCount,
    outOfStockCount,
    healthySkuCount,
    stockHealthPercent,
    immediateCollection: roundMoney(immediateCollection),
    creditSalesTotal: roundMoney(creditSalesTotal),
    cashSharePercent,
    paymentBreakdown,
    topSellingItems,
    expenseRatio,
    netLedgerPosition,
    topReceivables,
    daysSeries,
    maxSeriesValue,
    sevenDaySalesTotal,
    sevenDayExpenseTotal,
    enrichedStockAlerts,
    filteredStockAlerts,
  };
}