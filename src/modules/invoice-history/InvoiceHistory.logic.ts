import { PaymentModeKey } from "@/types/erp.types";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";

export type InvoiceHistorySortKey =
  | "date_desc"
  | "date_asc"
  | "amount_desc"
  | "amount_asc"
  | "invoice_desc";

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

function roundMoney(val: unknown): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function roundQty(val: unknown): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 10000) / 10000;
}

export function formatHistoryCleanNumber(value: unknown): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function resolveInvoiceNetAmount(inv: SavedInvoiceRecord): number {
  const rec = inv as SavedInvoiceRecord & Record<string, unknown>;
  const currentBill = Number(
    inv?.totals?.currentInvoiceTotal ?? rec.newInvoiceAmount ?? NaN
  );
  if (Number.isFinite(currentBill) && currentBill >= 0) {
    return roundMoney(currentBill);
  }

  const grandTotal = Number(inv?.totals?.grandTotal ?? 0);
  const prevBal = Number(
    inv?.totals?.previousBalance ?? rec.previousBalance ?? 0
  );
  if (Number.isFinite(grandTotal) && grandTotal > 0) {
    return roundMoney(Math.max(0, grandTotal - Math.max(0, prevBal)));
  }

  return roundMoney(
    (inv.items || []).reduce((sum, line) => sum + Number(line.lineTotal || 0), 0)
  );
}

export function resolveInvoiceBalanceDue(inv: SavedInvoiceRecord): number {
  const rec = inv as SavedInvoiceRecord & Record<string, unknown>;
  const rawDue =
    inv?.totals?.balanceDue ??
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
      filters.paymentMode &&
      filters.paymentMode !== "ALL" &&
      inv.paymentMode !== filters.paymentMode
    ) {
      return false;
    }

    if (fromMs !== null || toMs !== null) {
      const invTs = inv.dateIso ? new Date(inv.dateIso).getTime() : NaN;
      if (!Number.isNaN(invTs)) {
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
      return (
        (a.dateIso ? new Date(a.dateIso).getTime() : 0) -
        (b.dateIso ? new Date(b.dateIso).getTime() : 0)
      );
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
    return (
      (b.dateIso ? new Date(b.dateIso).getTime() : 0) -
      (a.dateIso ? new Date(a.dateIso).getTime() : 0)
    );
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
      totalTaxAndCharges +
        Number(inv.totals?.salesTaxAmount || 0) +
        Number(inv.totals?.withholdingAmount || 0)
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