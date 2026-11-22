import { PaymentModeKey } from "@/types/erp.types";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";

export interface InvoiceHistoryFilters {
  search: string;
  paymentMode: "ALL" | PaymentModeKey;
  warehouseId: string;
}

export interface InvoiceHistorySummary {
  totalInvoices: number;
  totalSalesAmount: number;
  totalTaxAndCharges: number;
  totalUnitsSold: number;
}

export function loadPersistedInvoices(): SavedInvoiceRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("sbt_erp_invoices_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistInvoices(invoices: SavedInvoiceRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("sbt_erp_invoices_v1", JSON.stringify(invoices));
  } catch {
    // ignore storage quota errors
  }
}

export function deleteInvoiceById(
  invoices: SavedInvoiceRecord[],
  invoiceId: string
): SavedInvoiceRecord[] {
  return invoices.filter((inv) => inv.id !== invoiceId);
}

export function filterInvoices(
  invoices: SavedInvoiceRecord[],
  filters: InvoiceHistoryFilters
): SavedInvoiceRecord[] {
  const q = filters.search.trim().toLowerCase();

  return invoices.filter((inv) => {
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

    if (!q) return true;

    const matchesNumber = (inv.invoiceNumber || "").toLowerCase().includes(q);
    const matchesCustomer = (inv.customerName || "").toLowerCase().includes(q);
    const matchesPhone = (inv.customerPhone || "").toLowerCase().includes(q);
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
      matchesNotes ||
      matchesItem
    );
  });
}

export function calculateInvoiceHistorySummary(
  invoices: SavedInvoiceRecord[]
): InvoiceHistorySummary {
  let totalSalesAmount = 0;
  let totalTaxAndCharges = 0;
  let totalUnitsSold = 0;

  for (const inv of invoices) {
    totalSalesAmount += Number(inv.totals?.grandTotal || 0);
    totalTaxAndCharges +=
      Number(inv.totals?.salesTaxAmount || 0) +
      Number(inv.totals?.withholdingAmount || 0);

    for (const line of inv.items || []) {
      totalUnitsSold += Number(line.qty || 0);
    }
  }

  return {
    totalInvoices: invoices.length,
    totalSalesAmount: Number(totalSalesAmount.toFixed(2)),
    totalTaxAndCharges: Number(totalTaxAndCharges.toFixed(2)),
    totalUnitsSold,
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