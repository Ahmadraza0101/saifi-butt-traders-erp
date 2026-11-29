import {
  CustomerLedgerAccount,
  getCustomerBalance,
  loadPersistedCustomerLedger,
} from "@/modules/customer-ledger/CustomerLedger.logic";
import {
  ExpenseRecord,
  loadPersistedExpenses,
} from "@/modules/expenses/Expenses.logic";
import {
  calculateInventorySummary,
  getItemsFromSettings,
  getItemTotalStock,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";
import { loadPersistedInvoices } from "@/modules/invoice-history/InvoiceHistory.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import {
  getSupplierBalance,
  loadPersistedSupplierLedger,
  SupplierLedgerAccount,
} from "@/modules/supplier-ledger/SupplierLedger.logic";
import { ErpSettingsState } from "@/types/erp.types";

export type ReportTabKey = "sales" | "expenses" | "ledgers" | "inventory";
export type ReportSortDirection = "ASC" | "DESC";
export type ReportSortKey =
  | "DEFAULT"
  | "DATE"
  | "AMOUNT"
  | "BALANCE"
  | "STOCK_QTY"
  | "STOCK_VALUE"
  | "NAME";

export type ReportPageSizeOption = 25 | 50 | 100 | "ALL";

export const REPORT_PAGE_SIZE_OPTIONS: ReportPageSizeOption[] = [
  25,
  50,
  100,
  "ALL",
];

export interface ReportsSummary {
  totalSales: number;
  totalExpenses: number;
  netOperatingBalance: number;
  customerReceivable: number;
  supplierPayable: number;
  stockCostValue: number;
}

export interface SalesReportRow {
  id: string;
  invoiceNumber: string;
  dateIso: string;
  customerName: string;
  warehouseId: string;
  paymentMode: string;
  total: number;
}

export interface ExpenseReportRow {
  id: string;
  title: string;
  urduTitle?: string;
  category: string;
  dateIso: string;
  warehouseId: string;
  amount: number;
}

export interface LedgerReportRow {
  id: string;
  partyType: "Customer" | "Supplier";
  name: string;
  urduName?: string;
  phone: string;
  warehouseId: string;
  balance: number;
}

export interface InventoryReportRow {
  id: string;
  sku: string;
  name: string;
  urduName?: string;
  category: string;
  stockQty: number;
  unit: string;
  stockValue: number;
}

export interface ResolvedReportsSources {
  invoices: SavedInvoiceRecord[];
  expenses: ExpenseRecord[];
  customerAccounts: CustomerLedgerAccount[];
  supplierAccounts: SupplierLedgerAccount[];
  inventoryItems: InventoryItemRecord[];
}

export interface ReportCompanyMeta {
  name: string;
  phone: string;
  address: string;
  footer: string;
}

export interface ReportTabMeta {
  key: ReportTabKey;
  label: string;
  shortHint: string;
}

export interface PaginatedReportSlice<T> {
  rows: T[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  startIndex: number;
  endIndex: number;
}

export const REPORT_TAB_ITEMS: ReportTabMeta[] = [
  { key: "sales", label: "Sales Report", shortHint: "Invoices & Revenue" },
  { key: "expenses", label: "Expenses Report", shortHint: "Operating Costs" },
  { key: "ledgers", label: "Party Ledgers", shortHint: "Receivables & Payables" },
  { key: "inventory", label: "Stock Valuation", shortHint: "Inventory & Cost Value" },
];

function safeNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function roundMoney(value: unknown): number {
  const num = safeNumber(value);
  return Math.round(num * 100) / 100;
}

function normalizeQuery(text: unknown): string {
  return String(text ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase();
}

function toTimestamp(dateIso: string | undefined): number {
  if (!dateIso) return 0;
  const ts = new Date(dateIso).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function compareText(a: string | undefined, b: string | undefined): number {
  return String(a ?? "").localeCompare(String(b ?? ""), undefined, {
    sensitivity: "base",
  });
}

function matchesWarehouse(
  recordWarehouseId: string | undefined,
  selectedWarehouseId: string
): boolean {
  if (!selectedWarehouseId || selectedWarehouseId === "ALL") return true;
  if (!recordWarehouseId) return false;
  return recordWarehouseId === selectedWarehouseId;
}

export function resolveReportCompanyInfo(
  settings: ErpSettingsState
): ReportCompanyMeta {
  const company = settings?.company;

  return {
    name: company?.name?.trim() || "Saifi Butt Traders",
    phone: company?.phone?.trim() || "",
    address: company?.headOfficeAddress?.trim() || "",
    footer: company?.invoiceFooterNote?.trim() || "",
  };
}

export function resolveReportSources(params: {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  expenses?: ExpenseRecord[];
  customerAccounts?: CustomerLedgerAccount[];
  supplierAccounts?: SupplierLedgerAccount[];
  inventoryItems?: InventoryItemRecord[];
}): ResolvedReportsSources {
  const inventoryItems =
    Array.isArray(params.inventoryItems) && params.inventoryItems.length > 0
      ? params.inventoryItems
      : getItemsFromSettings(params.settings);

  return {
    invoices: Array.isArray(params.invoices)
      ? params.invoices
      : loadPersistedInvoices(),
    expenses: Array.isArray(params.expenses)
      ? params.expenses
      : loadPersistedExpenses(),
    customerAccounts: Array.isArray(params.customerAccounts)
      ? params.customerAccounts
      : loadPersistedCustomerLedger(),
    supplierAccounts: Array.isArray(params.supplierAccounts)
      ? params.supplierAccounts
      : loadPersistedSupplierLedger(),
    inventoryItems,
  };
}

export function getCurrencySymbol(settings: ErpSettingsState): string {
  const sym = settings?.billing?.currencySymbol?.trim();
  return sym ? sym : "Rs.";
}

export function getActiveReportLabel(tab: ReportTabKey): string {
  return REPORT_TAB_ITEMS.find((t) => t.key === tab)?.label || "Sales Report";
}

export function formatReportDate(dateIso: string): string {
  if (!dateIso) return "—";
  const parsed = new Date(dateIso);
  if (Number.isNaN(parsed.getTime())) return dateIso;
  return parsed.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatReportWarehouseBadge(
  settings: ErpSettingsState,
  selectedWarehouseId = "ALL"
): string {
  if (!selectedWarehouseId || selectedWarehouseId === "ALL") {
    return "All Warehouses";
  }
  const matched = (settings?.warehouses || []).find(
    (w) => w.id === selectedWarehouseId
  );
  return matched?.name || `Warehouse: ${selectedWarehouseId}`;
}

export function formatReportCurrency(
  amount: number,
  currencySymbol = "Rs."
): string {
  const safe = roundMoney(amount);
  const symbol = currencySymbol.trim() || "Rs.";
  const absFormatted = Math.abs(safe).toLocaleString("en-PK", {
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${symbol} ${absFormatted}` : `${symbol} ${absFormatted}`;
}

export function toggleReportSortState(
  currentKey: ReportSortKey,
  currentDir: ReportSortDirection,
  nextKey: ReportSortKey
): { sortKey: ReportSortKey; sortDir: ReportSortDirection } {
  if (currentKey !== nextKey) {
    return {
      sortKey: nextKey,
      sortDir: nextKey === "NAME" ? "ASC" : "DESC",
    };
  }
  const defaultDir: ReportSortDirection = nextKey === "NAME" ? "ASC" : "DESC";
  if (currentDir === defaultDir) {
    return {
      sortKey: nextKey,
      sortDir: defaultDir === "DESC" ? "ASC" : "DESC",
    };
  }
  return {
    sortKey: "DEFAULT",
    sortDir: "DESC",
  };
}

export function slicePaginatedRows<T>(params: {
  items: T[];
  page: number;
  pageSize: ReportPageSizeOption;
}): PaginatedReportSlice<T> {
  const list = Array.isArray(params.items) ? params.items : [];
  const totalCount = list.length;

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

  if (params.pageSize === "ALL") {
    return {
      rows: list,
      totalCount,
      totalPages: 1,
      currentPage: 1,
      startIndex: 1,
      endIndex: totalCount,
    };
  }

  const size = Math.max(1, Math.floor(safeNumber(params.pageSize) || 25));
  const totalPages = Math.max(1, Math.ceil(totalCount / size));
  const currentPage = Math.min(
    Math.max(1, Math.floor(safeNumber(params.page) || 1)),
    totalPages
  );
  const startOffset = (currentPage - 1) * size;
  const rows = list.slice(startOffset, startOffset + size);

  return {
    rows,
    totalCount,
    totalPages,
    currentPage,
    startIndex: startOffset + 1,
    endIndex: startOffset + rows.length,
  };
}

export function calculateReportsSummary(params: {
  invoices: SavedInvoiceRecord[];
  expenses: ExpenseRecord[];
  customerAccounts: CustomerLedgerAccount[];
  supplierAccounts: SupplierLedgerAccount[];
  inventoryItems: InventoryItemRecord[];
  selectedWarehouseId?: string;
}): ReportsSummary {
  const whId = params.selectedWarehouseId || "ALL";

  let totalSales = 0;
  for (const inv of params.invoices || []) {
    if (!inv || !matchesWarehouse(inv.warehouseId, whId)) continue;
    totalSales += safeNumber(inv.totals?.grandTotal);
  }

  let totalExpenses = 0;
  for (const exp of params.expenses || []) {
    if (!exp || !matchesWarehouse(exp.warehouseId, whId)) continue;
    totalExpenses += safeNumber(exp.amount);
  }

  let customerReceivable = 0;
  for (const acc of params.customerAccounts || []) {
    if (!acc || !matchesWarehouse(acc.warehouseId, whId)) continue;
    const bal = safeNumber(getCustomerBalance(acc));
    if (bal > 0) customerReceivable += bal;
  }

  let supplierPayable = 0;
  for (const sup of params.supplierAccounts || []) {
    if (!sup || !matchesWarehouse(sup.warehouseId, whId)) continue;
    const bal = safeNumber(getSupplierBalance(sup));
    if (bal > 0) supplierPayable += bal;
  }

  const invSummary = calculateInventorySummary(params.inventoryItems || [], whId);
  const roundedSales = roundMoney(totalSales);
  const roundedExpenses = roundMoney(totalExpenses);

  return {
    totalSales: roundedSales,
    totalExpenses: roundedExpenses,
    netOperatingBalance: roundMoney(roundedSales - roundedExpenses),
    customerReceivable: roundMoney(customerReceivable),
    supplierPayable: roundMoney(supplierPayable),
    stockCostValue: roundMoney(invSummary.totalStockValue),
  };
}

export function buildSalesReportRows(
  invoices: SavedInvoiceRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): SalesReportRow[] {
  const q = normalizeQuery(search);
  const rows: SalesReportRow[] = [];

  for (const inv of invoices || []) {
    if (!inv || !matchesWarehouse(inv.warehouseId, selectedWarehouseId)) {
      continue;
    }
    if (q) {
      const matches =
        normalizeQuery(inv.invoiceNumber).includes(q) ||
        normalizeQuery(inv.customerName).includes(q) ||
        normalizeQuery(inv.paymentMode).includes(q);
      if (!matches) continue;
    }
    rows.push({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      dateIso: inv.dateIso,
      customerName: inv.customerName,
      warehouseId: inv.warehouseId,
      paymentMode: inv.paymentMode,
      total: roundMoney(inv.totals?.grandTotal),
    });
  }

  return rows;
}

export function sortSalesReportRows(
  rows: SalesReportRow[],
  sortKey: ReportSortKey = "DEFAULT",
  sortDir: ReportSortDirection = "DESC"
): SalesReportRow[] {
  const list = Array.isArray(rows) ? rows : [];
  if (sortKey === "DEFAULT") {
    return [...list].sort(
      (a, b) => toTimestamp(b.dateIso) - toTimestamp(a.dateIso)
    );
  }

  const factor = sortDir === "ASC" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey === "DATE") {
      return (toTimestamp(a.dateIso) - toTimestamp(b.dateIso)) * factor;
    }
    if (sortKey === "AMOUNT") {
      return (a.total - b.total) * factor;
    }
    if (sortKey === "NAME") {
      return compareText(a.customerName, b.customerName) * factor;
    }
    return 0;
  });
}

export function buildExpenseReportRows(
  expenses: ExpenseRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): ExpenseReportRow[] {
  const q = normalizeQuery(search);
  const rows: ExpenseReportRow[] = [];

  for (const exp of expenses || []) {
    if (!exp || !matchesWarehouse(exp.warehouseId, selectedWarehouseId)) {
      continue;
    }
    if (q) {
      const matches =
        normalizeQuery(exp.title).includes(q) ||
        normalizeQuery(exp.urduTitle).includes(q) ||
        normalizeQuery(exp.category).includes(q);
      if (!matches) continue;
    }
    rows.push({
      id: exp.id,
      title: exp.title,
      urduTitle: exp.urduTitle,
      category: exp.category || "General",
      dateIso: exp.dateIso,
      warehouseId: exp.warehouseId,
      amount: roundMoney(exp.amount),
    });
  }

  return rows;
}

export function sortExpenseReportRows(
  rows: ExpenseReportRow[],
  sortKey: ReportSortKey = "DEFAULT",
  sortDir: ReportSortDirection = "DESC"
): ExpenseReportRow[] {
  const list = Array.isArray(rows) ? rows : [];
  if (sortKey === "DEFAULT") {
    return [...list].sort(
      (a, b) => toTimestamp(b.dateIso) - toTimestamp(a.dateIso)
    );
  }

  const factor = sortDir === "ASC" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey === "DATE") {
      return (toTimestamp(a.dateIso) - toTimestamp(b.dateIso)) * factor;
    }
    if (sortKey === "AMOUNT") {
      return (a.amount - b.amount) * factor;
    }
    if (sortKey === "NAME") {
      return compareText(a.title, b.title) * factor;
    }
    return 0;
  });
}

export function buildLedgerReportRows(
  customerAccounts: CustomerLedgerAccount[],
  supplierAccounts: SupplierLedgerAccount[],
  selectedWarehouseId = "ALL",
  search = ""
): LedgerReportRow[] {
  const q = normalizeQuery(search);
  const rows: LedgerReportRow[] = [];

  for (const acc of customerAccounts || []) {
    if (!acc || !matchesWarehouse(acc.warehouseId, selectedWarehouseId)) {
      continue;
    }
    if (q) {
      const matches =
        normalizeQuery(acc.name).includes(q) ||
        normalizeQuery(acc.urduName).includes(q) ||
        normalizeQuery(acc.phone).includes(q) ||
        "customer".includes(q);
      if (!matches) continue;
    }
    rows.push({
      id: acc.id,
      partyType: "Customer",
      name: acc.name,
      urduName: acc.urduName,
      phone: acc.phone,
      warehouseId: acc.warehouseId,
      balance: roundMoney(getCustomerBalance(acc)),
    });
  }

  for (const acc of supplierAccounts || []) {
    if (!acc || !matchesWarehouse(acc.warehouseId, selectedWarehouseId)) {
      continue;
    }
    if (q) {
      const matches =
        normalizeQuery(acc.name).includes(q) ||
        normalizeQuery(acc.urduName).includes(q) ||
        normalizeQuery(acc.phone).includes(q) ||
        "supplier".includes(q);
      if (!matches) continue;
    }
    rows.push({
      id: acc.id,
      partyType: "Supplier",
      name: acc.name,
      urduName: acc.urduName,
      phone: acc.phone,
      warehouseId: acc.warehouseId,
      balance: roundMoney(getSupplierBalance(acc)),
    });
  }

  return rows;
}

export function sortLedgerReportRows(
  rows: LedgerReportRow[],
  sortKey: ReportSortKey = "DEFAULT",
  sortDir: ReportSortDirection = "DESC"
): LedgerReportRow[] {
  const list = Array.isArray(rows) ? rows : [];
  if (sortKey === "DEFAULT") return list;

  const factor = sortDir === "ASC" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey === "BALANCE") {
      return (a.balance - b.balance) * factor;
    }
    if (sortKey === "NAME") {
      return compareText(a.name, b.name) * factor;
    }
    return 0;
  });
}

export function buildInventoryReportRows(
  inventoryItems: InventoryItemRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): InventoryReportRow[] {
  const q = normalizeQuery(search);
  const rows: InventoryReportRow[] = [];

  for (const item of inventoryItems || []) {
    if (!item) continue;
    if (q) {
      const matches =
        normalizeQuery(item.sku).includes(q) ||
        normalizeQuery(item.name).includes(q) ||
        normalizeQuery(item.urduName).includes(q) ||
        normalizeQuery(item.category).includes(q);
      if (!matches) continue;
    }
    const stockQty = roundMoney(getItemTotalStock(item, selectedWarehouseId));
    const cost = Math.max(0, safeNumber(item.costPrice));
    rows.push({
      id: item.id,
      sku: item.sku,
      name: item.name,
      urduName: item.urduName,
      category: item.category || "General",
      stockQty,
      unit: item.unit || "pcs",
      stockValue: roundMoney(Math.max(0, stockQty) * cost),
    });
  }

  return rows;
}

export function sortInventoryReportRows(
  rows: InventoryReportRow[],
  sortKey: ReportSortKey = "DEFAULT",
  sortDir: ReportSortDirection = "DESC"
): InventoryReportRow[] {
  const list = Array.isArray(rows) ? rows : [];
  if (sortKey === "DEFAULT") {
    return [...list].sort((a, b) => b.stockValue - a.stockValue);
  }

  const factor = sortDir === "ASC" ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey === "STOCK_QTY") {
      return (a.stockQty - b.stockQty) * factor;
    }
    if (sortKey === "STOCK_VALUE") {
      return (a.stockValue - b.stockValue) * factor;
    }
    if (sortKey === "NAME") {
      return compareText(a.name, b.name) * factor;
    }
    return 0;
  });
}