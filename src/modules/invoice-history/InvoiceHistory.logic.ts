import React from "react";
import { PaymentModeKey } from "@/types/erp.types";
import { InventoryItemRecord } from "@/modules/inventory/Inventory.logic";
import {
  buildThermalReceiptData,
  getPackMultiplierFromBreakdown,
  print80mmReceipt,
  SavedInvoiceRecord,
  syncHostPrintReceiptStage,
} from "@/modules/new-invoice/NewInvoice.logic";

export type InvoiceHistorySortKey =
  | "date_desc"
  | "date_asc"
  | "amount_desc"
  | "amount_asc"
  | "invoice_desc";

export type DateRangeFilter = "ALL" | "TODAY" | "LAST_7_DAYS" | "LAST_30_DAYS";
export type OverallBusinessPeriodMode = "ALL_TIME" | "MONTHLY" | "YEARLY";
export type SortField = "DATE" | "TOTAL" | "DUE" | "PROFIT";
export type SortDirection = "ASC" | "DESC";

export interface ReturnedOrderStockItem {
  itemId?: string;
  productId?: string;
  name: string;
  urduName?: string;
  unit?: string;
  qty: number;
  packMultiplier: number;
  returnUnits: number;
}

export interface OrderReturnDeletePayload {
  invoice: SavedInvoiceRecord;
  warehouseId: string;
  items: ReturnedOrderStockItem[];
}

export interface IndexedInvoice {
  record: SavedInvoiceRecord;
  id: string;
  warehouseId: string;
  customerName: string;
  customerPhone: string;
  customerKey: string;
  isNamedCustomer: boolean;
  timeMs: number;
  monthKey: string;
  yearKey: string;
  paymentMode: string;
  searchBlob: string;
  itemNamesLower: string[];
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  itemsCount: number;
  qtySold: number;
  taxAndCharges: number;
  profit: number;
}

export interface SavedInvoiceSuggestion {
  key: string;
  customerName: string;
  customerPhone: string;
  matchedItemLabel?: string;
  invoiceCount: number;
  totalAmount: number;
}

export interface CustomerDetailStat {
  key: string;
  customerName: string;
  customerPhone: string;
  invoiceCount: number;
  totalAmount: number;
  totalPaid: number;
  totalProfit: number;
  totalItems: number;
  totalQty: number;
  totalDue: number;
  marginPct: number;
  lastTimeMs: number;
  sampleItemNamesLower: string[];
}

export interface HistoryKpiSummary {
  periodLabel: string;
  billedAmount: number;
  realizedProfit: number;
  profitMarginPct: number;
  invoiceCount: number;
  itemsSold: number;
  qtySold: number;
  taxAndCharges: number;
}

export interface InvoiceHistoryFilters {
  search: string;
  paymentMode: "ALL" | PaymentModeKey;
  warehouseId: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: InvoiceHistorySortKey;
}

export interface InvoiceHistorySummary {
  totalInvoices: number;
  totalSalesAmount: number;
  totalTaxAndCharges: number;
  totalUnitsSold: number;
  totalReceivableDue: number;
}

export const INVOICES_STORAGE_KEY = "sbt_erp_invoices_v1";
export const RETURN_INVOICE_STOCK_EVENT = "sbt:return-invoice-stock";

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object") {
    return value as Record<string, unknown>;
  }
  return {};
}

function roundMoney(val: unknown): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round(num * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundQty(val: unknown): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round(num * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function safeTimestampMs(dateIso?: string): number {
  if (!dateIso) return 0;
  const ts = new Date(dateIso).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatHistoryCleanNumber(value: unknown): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function getCurrentMonthKey(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function getCurrentYearKey(now: Date = new Date()): string {
  return String(now.getFullYear());
}

export function formatMonthKeyLabel(monthKey: string): string {
  const parts = String(monthKey || "").split("-");
  if (parts.length !== 2) return monthKey;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const dt = new Date(year, monthIdx, 1);
  if (Number.isNaN(dt.getTime())) return monthKey;
  return dt.toLocaleDateString("en-PK", {
    month: "short",
    year: "numeric",
  });
}

export function getHistoryPanelStyle(): React.CSSProperties {
  return {
    background:
      "linear-gradient(180deg, rgba(15, 23, 42, 0.96) 0%, rgba(10, 16, 30, 0.98) 100%)",
    border: "1px solid rgba(56, 189, 248, 0.18)",
    borderRadius: "12px",
  };
}

export function getHistoryChipStyle(): React.CSSProperties {
  return {
    backgroundColor: "rgba(15, 23, 42, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
  };
}

export function getHistoryInputStyle(): React.CSSProperties {
  return {
    backgroundColor: "#090f1d",
    color: "#f1f5f9",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
  };
}

export function computePaginationMeta(
  totalItems: number,
  currentPage: number,
  pageSize: number
): {
  safePageSize: number;
  totalPages: number;
  safePage: number;
  rangeStart: number;
  rangeEnd: number;
} {
  const safePageSize = Math.max(1, Number(pageSize) || 50);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, Number(currentPage) || 1), totalPages);
  const rangeStart = totalItems === 0 ? 0 : (safePage - 1) * safePageSize + 1;
  const rangeEnd = Math.min(safePage * safePageSize, totalItems);
  return {
    safePageSize,
    totalPages,
    safePage,
    rangeStart,
    rangeEnd,
  };
}

export function resolveInvoiceNetAmount(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv?.totals);
  const currentBill = Number(
    totalsObj.currentInvoiceTotal ?? rec.newInvoiceAmount ?? NaN
  );
  if (Number.isFinite(currentBill) && currentBill >= 0) {
    return roundMoney(currentBill);
  }

  const grandTotal = Number(totalsObj.grandTotal ?? 0);
  const prevBal = Number(
    totalsObj.previousBalance ?? rec.previousBalance ?? 0
  );
  if (Number.isFinite(grandTotal) && grandTotal > 0) {
    return roundMoney(Math.max(0, grandTotal - Math.max(0, prevBal)));
  }

  return roundMoney(
    (inv.items || []).reduce((sum, line) => sum + Number(line.lineTotal || 0), 0)
  );
}

export function resolveInvoiceBalanceDue(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv?.totals);
  const rawDue =
    totalsObj.balanceDue ??
    rec.balanceDue ??
    rec.newInvoiceBalanceDue ??
    0;
  return roundMoney(Math.max(0, Number(rawDue || 0)));
}

export function loadPersistedInvoices(
  storageKey: string = INVOICES_STORAGE_KEY
): SavedInvoiceRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistInvoices(
  invoices: SavedInvoiceRecord[],
  storageKey: string = INVOICES_STORAGE_KEY
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(invoices));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteInvoiceById(
  invoices: SavedInvoiceRecord[],
  invoiceId: string
): SavedInvoiceRecord[] {
  return (Array.isArray(invoices) ? invoices : []).filter(
    (inv) => inv.id !== invoiceId
  );
}

export function buildOrderReturnPayload(
  inv: SavedInvoiceRecord,
  fallbackWarehouseId?: string,
  catalogItems?: InventoryItemRecord[]
): OrderReturnDeletePayload {
  const catalog = Array.isArray(catalogItems) ? catalogItems : [];

  const items: ReturnedOrderStockItem[] = (inv.items || []).map((line) => {
    const rawLine = asRecord(line);
    const qty = Number(line.qty || 0);
    const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 0;

    const itemId =
      typeof rawLine.itemId === "string"
        ? rawLine.itemId
        : typeof rawLine.inventoryItemId === "string"
          ? rawLine.inventoryItemId
          : undefined;

    const matchedCatalog = itemId
      ? catalog.find((c) => c.id === itemId) ?? null
      : null;

    const explicitMultiplier = Number(
      rawLine.packMultiplier ?? rawLine.unitMultiplier ?? rawLine.pcsPerUnit ?? 0
    );

    const profileMultiplier =
      matchedCatalog && line.sellingMode
        ? getPackMultiplierFromBreakdown(matchedCatalog, line.sellingMode)
        : 1;

    const resolvedMultiplier =
      Number.isFinite(explicitMultiplier) && explicitMultiplier > 0
        ? explicitMultiplier
        : profileMultiplier > 0
          ? profileMultiplier
          : 1;

    return {
      itemId,
      productId:
        typeof rawLine.productId === "string" ? rawLine.productId : undefined,
      name: String(line.name || ""),
      urduName: typeof line.urduName === "string" ? line.urduName : undefined,
      unit: typeof line.unit === "string" ? line.unit : "Pcs",
      qty: roundQty(safeQty),
      packMultiplier: resolvedMultiplier,
      returnUnits: roundQty(safeQty * resolvedMultiplier),
    };
  });

  return {
    invoice: inv,
    warehouseId: inv.warehouseId || fallbackWarehouseId || "wh-main",
    items,
  };
}

export function extractGrandTotal(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv.totals);
  const grand = Number(
    totalsObj.grandTotal ?? rec.grandTotal ?? rec.netTotal ?? rec.total ?? 0
  );
  return round2(Number.isFinite(grand) ? grand : 0);
}

export function extractPaidAmount(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv.totals);
  const paid = Number(
    inv.paidAmount ?? totalsObj.paidAmount ?? rec.paidAmount ?? 0
  );
  return round2(Number.isFinite(paid) ? Math.max(0, paid) : 0);
}

export function extractDueAmount(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv.totals);
  const due = Number(
    inv.balanceDue ?? totalsObj.balanceDue ?? rec.balanceDue ?? 0
  );
  return round2(Number.isFinite(due) ? Math.max(0, due) : 0);
}

export function extractTaxAndCharges(inv: SavedInvoiceRecord): number {
  const totalsObj = asRecord(inv.totals);
  const rec = asRecord(inv);
  const tax = Number(
    totalsObj.taxAmount ??
      totalsObj.salesTaxAmount ??
      totalsObj.tax ??
      rec.taxAmount ??
      0
  );
  const withholding = Number(totalsObj.withholdingAmount ?? 0);
  const charges = Number(
    totalsObj.deliveryCharges ??
      totalsObj.extraCharges ??
      totalsObj.charges ??
      rec.deliveryCharges ??
      0
  );
  return round2(
    (Number.isFinite(tax) ? tax : 0) +
      (Number.isFinite(withholding) ? withholding : 0) +
      (Number.isFinite(charges) ? charges : 0)
  );
}

export function extractProfit(inv: SavedInvoiceRecord): number {
  const rec = asRecord(inv);
  const totalsObj = asRecord(inv.totals);
  const directProfit = Number(
    rec.totalProfit ??
      rec.profitAmount ??
      totalsObj.netProfit ??
      totalsObj.profit ??
      NaN
  );
  if (Number.isFinite(directProfit)) {
    return round2(directProfit);
  }

  let sum = 0;
  for (const line of inv.items || []) {
    const l = asRecord(line);
    const lineProfit = Number(l.lineProfit ?? l.profit ?? NaN);
    if (Number.isFinite(lineProfit)) {
      sum += lineProfit;
      continue;
    }

    const qty = Number(line.qty || 0);
    const rate = Number(line.unitPrice || 0);
    const computedGross = qty * rate;
    const rawLineTotal = Number(l.lineTotal);
    const lineTotal =
      Number.isFinite(rawLineTotal) && (rawLineTotal > 0 || computedGross === 0)
        ? rawLineTotal
        : computedGross;

    const packMultiplier = Number(
      l.packMultiplier ?? l.unitMultiplier ?? l.pcsPerUnit ?? 1
    );
    const subUnitCost = Number(l.subUnitCost ?? l.unitCost ?? NaN);
    const fallbackCost = Number(l.costPrice ?? l.purchasePrice ?? NaN);

    if (Number.isFinite(subUnitCost) && subUnitCost > 0) {
      const effectiveCostPerLineUnit =
        packMultiplier > 1 ? subUnitCost * packMultiplier : subUnitCost;
      sum += lineTotal - qty * effectiveCostPerLineUnit;
    } else if (Number.isFinite(fallbackCost) && fallbackCost > 0) {
      sum += lineTotal - qty * fallbackCost;
    }
  }
  return round2(sum);
}

export function isNamedCustomerValue(name?: string): boolean {
  const clean = String(name || "")
    .trim()
    .toLowerCase();
  if (!clean) return false;
  return !(
    clean === "walk-in" ||
    clean === "walk in" ||
    clean === "walk-in customer" ||
    clean === "walk in customer" ||
    clean === "cash customer"
  );
}

export function normalizeCustomerKey(name?: string, phone?: string): string {
  const cleanName = String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  const cleanPhone = String(phone || "")
    .trim()
    .replace(/[^0-9+]/g, "");
  return cleanPhone ? `${cleanName}::${cleanPhone}` : cleanName;
}

export function getDateWindowStartMs(range: DateRangeFilter): number | null {
  if (range === "ALL") return null;
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  if (range === "TODAY") return startOfToday;
  if (range === "LAST_7_DAYS") return startOfToday - 6 * 24 * 60 * 60 * 1000;
  if (range === "LAST_30_DAYS") return startOfToday - 29 * 24 * 60 * 60 * 1000;
  return null;
}

export function buildWarehouseNameMap(
  warehouses?: Array<{ id: string; name?: string; code?: string }>
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const wh of warehouses || []) {
    if (!wh || !wh.id) continue;
    map[wh.id] = wh.name || wh.code || wh.id;
  }
  return map;
}

export function indexInvoices(invoices: SavedInvoiceRecord[]): IndexedInvoice[] {
  return (Array.isArray(invoices) ? invoices : []).map((inv) => {
    const customerName = String(inv.customerName || "").trim();
    const customerPhone = String(inv.customerPhone || "").trim();
    const invoiceNumber = String(inv.invoiceNumber || "").trim();
    const named = isNamedCustomerValue(customerName);
    const customerKey = named
      ? normalizeCustomerKey(customerName, customerPhone)
      : "";

    let qtySum = 0;
    const itemNamesLower: string[] = [];
    const blobParts: string[] = [
      customerName.toLowerCase(),
      customerPhone.toLowerCase(),
      invoiceNumber.toLowerCase(),
    ];

    for (const line of inv.items || []) {
      const q = Number(line.qty || 0);
      if (Number.isFinite(q)) qtySum += q;
      const nameLow = String(line.name || "").toLowerCase();
      const urduLow = String(line.urduName || "").toLowerCase();
      if (nameLow) {
        itemNamesLower.push(nameLow);
        blobParts.push(nameLow);
      }
      if (urduLow) {
        itemNamesLower.push(urduLow);
        blobParts.push(urduLow);
      }
    }

    const timeMs = safeTimestampMs(inv.dateIso);
    const dt = timeMs > 0 ? new Date(timeMs) : null;
    const monthKey = dt
      ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`
      : "";
    const yearKey = dt ? String(dt.getFullYear()) : "";

    return {
      record: inv,
      id: inv.id,
      warehouseId: inv.warehouseId,
      customerName,
      customerPhone,
      customerKey,
      isNamedCustomer: named,
      timeMs,
      monthKey,
      yearKey,
      paymentMode: String(inv.paymentMode || "").toUpperCase(),
      searchBlob: blobParts.join(" "),
      itemNamesLower,
      grandTotal: extractGrandTotal(inv),
      paidAmount: extractPaidAmount(inv),
      dueAmount: extractDueAmount(inv),
      itemsCount: (inv.items || []).length,
      qtySold: round2(qtySum),
      taxAndCharges: extractTaxAndCharges(inv),
      profit: extractProfit(inv),
    };
  });
}

export function extractAvailableMonthsAndYears(
  indexedInvoices: IndexedInvoice[],
  selectedWarehouseId: string
): {
  months: Array<{ value: string; label: string }>;
  years: Array<{ value: string; label: string }>;
} {
  const monthSet = new Set<string>([getCurrentMonthKey()]);
  const yearSet = new Set<string>([getCurrentYearKey()]);

  for (const item of indexedInvoices) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      item.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }
    if (item.monthKey) monthSet.add(item.monthKey);
    if (item.yearKey) yearSet.add(item.yearKey);
  }

  const months = Array.from(monthSet)
    .sort((a, b) => b.localeCompare(a))
    .map((m) => ({
      value: m,
      label: formatMonthKeyLabel(m),
    }));

  const years = Array.from(yearSet)
    .sort((a, b) => b.localeCompare(a))
    .map((y) => ({
      value: y,
      label: y,
    }));

  return { months, years };
}

export function computeOverallBusinessPeriodSummary(params: {
  indexedInvoices: IndexedInvoice[];
  selectedWarehouseId: string;
  mode: OverallBusinessPeriodMode;
  selectedMonthKey: string;
  selectedYearKey: string;
}): HistoryKpiSummary {
  const {
    indexedInvoices,
    selectedWarehouseId,
    mode,
    selectedMonthKey,
    selectedYearKey,
  } = params;

  const effectiveMonthKey = selectedMonthKey || getCurrentMonthKey();
  const effectiveYearKey = selectedYearKey || getCurrentYearKey();

  let billedAmount = 0;
  let realizedProfit = 0;
  let invoiceCount = 0;
  let itemsSold = 0;
  let qtySold = 0;
  let taxAndCharges = 0;

  for (const item of indexedInvoices) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      item.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }

    if (mode === "MONTHLY" && item.monthKey !== effectiveMonthKey) {
      continue;
    }

    if (mode === "YEARLY" && item.yearKey !== effectiveYearKey) {
      continue;
    }

    billedAmount += item.grandTotal;
    realizedProfit += item.profit;
    invoiceCount += 1;
    itemsSold += item.itemsCount;
    qtySold += item.qtySold;
    taxAndCharges += item.taxAndCharges;
  }

  const roundedSales = round2(billedAmount);
  const roundedProfit = round2(realizedProfit);
  const profitMarginPct =
    roundedSales > 0 ? round2((roundedProfit / roundedSales) * 100) : 0;

  const periodLabel =
    mode === "MONTHLY"
      ? formatMonthKeyLabel(effectiveMonthKey)
      : mode === "YEARLY"
        ? `Year ${effectiveYearKey}`
        : "All Time";

  return {
    periodLabel,
    billedAmount: roundedSales,
    realizedProfit: roundedProfit,
    profitMarginPct,
    invoiceCount,
    itemsSold,
    qtySold: round2(qtySold),
    taxAndCharges: round2(taxAndCharges),
  };
}

export function computeSavedCustomerStats(
  indexedInvoices: IndexedInvoice[],
  selectedWarehouseId: string,
  dateRangeFilter: DateRangeFilter = "ALL"
): CustomerDetailStat[] {
  const map = new Map<string, CustomerDetailStat>();
  const minDateMs = getDateWindowStartMs(dateRangeFilter);

  for (const item of indexedInvoices) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      item.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }
    if (minDateMs !== null && item.timeMs < minDateMs) {
      continue;
    }
    if (!item.isNamedCustomer || !item.customerKey) continue;

    const existing = map.get(item.customerKey);
    if (!existing) {
      map.set(item.customerKey, {
        key: item.customerKey,
        customerName: item.customerName,
        customerPhone: item.customerPhone,
        invoiceCount: 1,
        totalAmount: item.grandTotal,
        totalPaid: item.paidAmount,
        totalProfit: item.profit,
        totalItems: item.itemsCount,
        totalQty: item.qtySold,
        totalDue: item.dueAmount,
        marginPct: 0,
        lastTimeMs: item.timeMs,
        sampleItemNamesLower: item.itemNamesLower.slice(0, 12),
      });
    } else {
      existing.invoiceCount += 1;
      existing.totalAmount = round2(existing.totalAmount + item.grandTotal);
      existing.totalPaid = round2(existing.totalPaid + item.paidAmount);
      existing.totalProfit = round2(existing.totalProfit + item.profit);
      existing.totalItems += item.itemsCount;
      existing.totalQty = round2(existing.totalQty + item.qtySold);
      existing.totalDue = round2(existing.totalDue + item.dueAmount);

      if (!existing.customerPhone && item.customerPhone) {
        existing.customerPhone = item.customerPhone;
      }
      if (item.timeMs >= existing.lastTimeMs) {
        existing.lastTimeMs = item.timeMs;
        existing.customerName = item.customerName;
        if (item.customerPhone) existing.customerPhone = item.customerPhone;
      }
      if (existing.sampleItemNamesLower.length < 24) {
        for (const n of item.itemNamesLower) {
          if (!existing.sampleItemNamesLower.includes(n)) {
            existing.sampleItemNamesLower.push(n);
            if (existing.sampleItemNamesLower.length >= 24) break;
          }
        }
      }
    }
  }

  return Array.from(map.values()).map((entry) => ({
    ...entry,
    totalAmount: round2(entry.totalAmount),
    totalPaid: round2(entry.totalPaid),
    totalProfit: round2(entry.totalProfit),
    totalQty: round2(entry.totalQty),
    totalDue: round2(entry.totalDue),
    marginPct:
      entry.totalAmount > 0
        ? round2((entry.totalProfit / entry.totalAmount) * 100)
        : 0,
  }));
}

export function buildSearchSuggestions(
  savedCustomerStats: CustomerDetailStat[],
  search: string,
  limit: number = 8
): SavedInvoiceSuggestion[] {
  const q = search.trim().toLowerCase();
  const out: SavedInvoiceSuggestion[] = [];

  for (const stat of savedCustomerStats) {
    if (out.length >= limit) break;
    const nameHit =
      !q ||
      stat.customerName.toLowerCase().includes(q) ||
      stat.customerPhone.toLowerCase().includes(q);
    const itemHit =
      q && !nameHit
        ? stat.sampleItemNamesLower.find((n) => n.includes(q))
        : undefined;

    if (!nameHit && !itemHit) continue;

    out.push({
      key: stat.key,
      customerName: stat.customerName,
      customerPhone: stat.customerPhone,
      matchedItemLabel: itemHit,
      invoiceCount: stat.invoiceCount,
      totalAmount: stat.totalAmount,
    });
  }

  return out;
}

export function resolveActiveCustomerDetail(
  savedCustomerStats: CustomerDetailStat[],
  selectedCustomerKey: string,
  search: string
): CustomerDetailStat | null {
  if (selectedCustomerKey !== "ALL") {
    return (
      savedCustomerStats.find((c) => c.key === selectedCustomerKey) || null
    );
  }

  const q = search.trim().toLowerCase();
  if (!q) return null;

  let match: CustomerDetailStat | null = null;
  let matchCount = 0;
  for (const c of savedCustomerStats) {
    if (
      c.customerName.toLowerCase().includes(q) ||
      c.customerPhone.toLowerCase().includes(q)
    ) {
      match = c;
      matchCount += 1;
      if (matchCount > 1) return null;
    }
  }
  return match;
}

export function filterAndSortIndexedInvoices(params: {
  indexedInvoices: IndexedInvoice[];
  search: string;
  paymentModeFilter: "ALL" | PaymentModeKey;
  selectedWarehouseId: string;
  dateRangeFilter: DateRangeFilter;
  selectedCustomerKey: string;
  sortField: SortField;
  sortDirection: SortDirection;
}): IndexedInvoice[] {
  const {
    indexedInvoices,
    search,
    paymentModeFilter,
    selectedWarehouseId,
    dateRangeFilter,
    selectedCustomerKey,
    sortField,
    sortDirection,
  } = params;

  const q = search.trim().toLowerCase();
  const minDateMs = getDateWindowStartMs(dateRangeFilter);
  const modeUpper =
    paymentModeFilter === "ALL" ? "ALL" : paymentModeFilter.toUpperCase();

  const matched: IndexedInvoice[] = [];
  for (const item of indexedInvoices) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      item.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }
    if (modeUpper !== "ALL" && item.paymentMode !== modeUpper) {
      continue;
    }
    if (minDateMs !== null && item.timeMs < minDateMs) {
      continue;
    }
    if (selectedCustomerKey !== "ALL") {
      if (!item.isNamedCustomer || item.customerKey !== selectedCustomerKey) {
        continue;
      }
    }
    if (q && !item.searchBlob.includes(q)) {
      continue;
    }
    matched.push(item);
  }

  const dirMultiplier = sortDirection === "ASC" ? 1 : -1;
  matched.sort((a, b) => {
    if (sortField === "TOTAL") {
      return (a.grandTotal - b.grandTotal) * dirMultiplier;
    }
    if (sortField === "DUE") {
      return (a.dueAmount - b.dueAmount) * dirMultiplier;
    }
    if (sortField === "PROFIT") {
      return (a.profit - b.profit) * dirMultiplier;
    }
    return (a.timeMs - b.timeMs) * dirMultiplier;
  });

  return matched;
}

export function paginateIndexedInvoices(
  list: IndexedInvoice[],
  page: number,
  pageSize: number
): IndexedInvoice[] {
  const safeSize = Math.max(1, pageSize);
  const startIdx = (Math.max(1, page) - 1) * safeSize;
  return list.slice(startIdx, startIdx + safeSize);
}

export function computeHistoryKpiSummary(
  filteredIndexedInvoices: IndexedInvoice[]
): HistoryKpiSummary {
  let billedAmount = 0;
  let realizedProfit = 0;
  let itemsSold = 0;
  let qtySold = 0;
  let taxAndCharges = 0;

  for (const item of filteredIndexedInvoices) {
    billedAmount += item.grandTotal;
    realizedProfit += item.profit;
    itemsSold += item.itemsCount;
    qtySold += item.qtySold;
    taxAndCharges += item.taxAndCharges;
  }

  const roundedSales = round2(billedAmount);
  const roundedProfit = round2(realizedProfit);

  return {
    periodLabel: "Filtered",
    billedAmount: roundedSales,
    realizedProfit: roundedProfit,
    profitMarginPct:
      roundedSales > 0 ? round2((roundedProfit / roundedSales) * 100) : 0,
    invoiceCount: filteredIndexedInvoices.length,
    itemsSold,
    qtySold: round2(qtySold),
    taxAndCharges: round2(taxAndCharges),
  };
}

export function executeOrderReturnDispatch(
  payload: OrderReturnDeletePayload,
  onReturnOrderAndDeleteInvoice?: (
    payload: OrderReturnDeletePayload
  ) => void | Promise<void>
): void | Promise<void> {
  if (onReturnOrderAndDeleteInvoice) {
    return onReturnOrderAndDeleteInvoice(payload);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<OrderReturnDeletePayload>(RETURN_INVOICE_STOCK_EVENT, {
        detail: payload,
      })
    );
  }
}

export function syncInvoicePrintStage(
  invoice: SavedInvoiceRecord | null,
  settings: Parameters<typeof buildThermalReceiptData>[0]["settings"]
): void {
  if (!invoice) {
    syncHostPrintReceiptStage(null);
    return;
  }
  const receiptData = buildThermalReceiptData({ invoice, settings });
  syncHostPrintReceiptStage(receiptData);
}

export function triggerThermalInvoicePrint(
  invoice: SavedInvoiceRecord,
  settings: Parameters<typeof buildThermalReceiptData>[0]["settings"]
): boolean {
  const receiptData = buildThermalReceiptData({ invoice, settings });
  syncHostPrintReceiptStage(receiptData);
  return print80mmReceipt(receiptData);
}

function parseDayStartMs(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
  }
  const ts = new Date(dateStr).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function parseDayEndMs(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(
      parts[0],
      parts[1] - 1,
      parts[2],
      23,
      59,
      59,
      999
    ).getTime();
  }
  const ts = new Date(dateStr).getTime();
  return Number.isNaN(ts) ? null : ts;
}

export function filterInvoices(
  invoices: SavedInvoiceRecord[],
  filters: InvoiceHistoryFilters
): SavedInvoiceRecord[] {
  const list = Array.isArray(invoices) ? invoices : [];
  const q = String(filters.search || "").trim().toLowerCase();
  const fromMs = parseDayStartMs(filters.dateFrom);
  const toMs = parseDayEndMs(filters.dateTo);
  const sortBy = filters.sortBy || "date_desc";
  const expectedPaymentMode =
    filters.paymentMode && filters.paymentMode !== "ALL"
      ? String(filters.paymentMode).toLowerCase()
      : "ALL";

  const matched = list.filter((inv) => {
    if (!inv) return false;

    if (
      filters.warehouseId &&
      filters.warehouseId !== "ALL" &&
      inv.warehouseId !== filters.warehouseId
    ) {
      return false;
    }

    if (
      expectedPaymentMode !== "ALL" &&
      String(inv.paymentMode || "").toLowerCase() !== expectedPaymentMode
    ) {
      return false;
    }

    if (fromMs !== null || toMs !== null) {
      const invTs = safeTimestampMs(inv.dateIso);
      if (invTs > 0) {
        if (fromMs !== null && invTs < fromMs) return false;
        if (toMs !== null && invTs > toMs) return false;
      }
    }

    if (!q) return true;

    const matchesNumber = (inv.invoiceNumber || "").toLowerCase().includes(q);
    const matchesCustomer = (inv.customerName || "").toLowerCase().includes(q);
    const matchesPhone = (inv.customerPhone || "").toLowerCase().includes(q);
    const matchesAddress = (inv.customerAddress || "").toLowerCase().includes(q);
    const matchesNotes = (inv.notes || "").toLowerCase().includes(q);
    const matchesItem = (inv.items || []).some(
      (line) =>
        (line.name || "").toLowerCase().includes(q) ||
        (line.urduName || "").toLowerCase().includes(q) ||
        (line.sku || "").toLowerCase().includes(q)
    );

    return (
      matchesNumber ||
      matchesCustomer ||
      matchesPhone ||
      matchesAddress ||
      matchesNotes ||
      matchesItem
    );
  });

  return [...matched].sort((a, b) => {
    if (sortBy === "date_asc") {
      return safeTimestampMs(a.dateIso) - safeTimestampMs(b.dateIso);
    }
    if (sortBy === "amount_desc") {
      return resolveInvoiceNetAmount(b) - resolveInvoiceNetAmount(a);
    }
    if (sortBy === "amount_asc") {
      return resolveInvoiceNetAmount(a) - resolveInvoiceNetAmount(b);
    }
    if (sortBy === "invoice_desc") {
      return String(b.invoiceNumber || "").localeCompare(
        String(a.invoiceNumber || ""),
        undefined,
        { numeric: true }
      );
    }
    return safeTimestampMs(b.dateIso) - safeTimestampMs(a.dateIso);
  });
}

export function calculateInvoiceHistorySummary(
  invoices: SavedInvoiceRecord[]
): InvoiceHistorySummary {
  const list = Array.isArray(invoices) ? invoices : [];
  let totalSalesAmount = 0;
  let totalTaxAndCharges = 0;
  let totalUnitsSold = 0;
  let totalReceivableDue = 0;

  for (const inv of list) {
    totalSalesAmount = roundMoney(
      totalSalesAmount + resolveInvoiceNetAmount(inv)
    );
    totalTaxAndCharges = roundMoney(
      totalTaxAndCharges + extractTaxAndCharges(inv)
    );
    totalReceivableDue = roundMoney(
      totalReceivableDue + resolveInvoiceBalanceDue(inv)
    );

    for (const line of inv.items || []) {
      totalUnitsSold = roundQty(totalUnitsSold + Number(line.qty || 0));
    }
  }

  return {
    totalInvoices: list.length,
    totalSalesAmount,
    totalTaxAndCharges,
    totalUnitsSold,
    totalReceivableDue,
  };
}

export function formatPaymentModeLabel(mode: PaymentModeKey | string): string {
  switch (mode) {
    case "cash":
      return "Cash";
    case "bankTransfer":
      return "Bank Transfer";
    case "cheque":
      return "Cheque";
    case "mobileWallet":
      return "Mobile Wallet";
    case "creditAccount":
      return "Credit / Khata";
    default:
      return String(mode || "Cash");
  }
}

export function formatInvoiceDate(dateIso: string): string {
  if (!dateIso) return "—";
  const dt = new Date(dateIso);
  if (Number.isNaN(dt.getTime())) return dateIso;
  return dt.toLocaleString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function buildInvoiceHistoryCsv(
  invoices: SavedInvoiceRecord[],
  warehouseNameMap: Record<string, string>
): string {
  const headers = [
    "Invoice #",
    "Date",
    "Customer",
    "Phone",
    "Warehouse",
    "Payment Mode",
    "Lines Count",
    "Total Qty",
    "Net Amount",
    "Balance Due",
    "Remarks",
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = (Array.isArray(invoices) ? invoices : []).map((inv) => {
    const qtySum = (inv.items || []).reduce(
      (acc, line) => acc + Number(line.qty || 0),
      0
    );
    return [
      inv.invoiceNumber,
      formatInvoiceDate(inv.dateIso),
      inv.customerName || "Walk-in Customer",
      inv.customerPhone || "",
      warehouseNameMap[inv.warehouseId] || inv.warehouseId || "",
      formatPaymentModeLabel(inv.paymentMode),
      (inv.items || []).length,
      formatHistoryCleanNumber(qtySum),
      resolveInvoiceNetAmount(inv),
      resolveInvoiceBalanceDue(inv),
      inv.notes || "",
    ]
      .map(escapeCsv)
      .join(",");
  });

  return [headers.map(escapeCsv).join(","), ...rows].join("\n");
}