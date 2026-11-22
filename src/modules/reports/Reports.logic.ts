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
  getSupplierBalance,
  SupplierLedgerAccount,
} from "@/modules/supplier-ledger/SupplierLedger.logic";

export type ReportTabKey = "sales" | "expenses" | "ledgers" | "inventory";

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

export function calculateReportsSummary(params: {
  invoices: SavedInvoiceRecord[];
  expenses: ExpenseRecord[];
  customerAccounts: CustomerLedgerAccount[];
  supplierAccounts: SupplierLedgerAccount[];
  inventoryItems: InventoryItemRecord[];
  selectedWarehouseId?: string;
}): ReportsSummary {
  const whId = params.selectedWarehouseId || "ALL";

  const scopedInvoices =
    whId !== "ALL"
      ? (params.invoices || []).filter((i) => i.warehouseId === whId)
      : params.invoices || [];

  const scopedExpenses =
    whId !== "ALL"
      ? (params.expenses || []).filter((e) => e.warehouseId === whId)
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
    (sum, inv) => sum + Number(inv.totals?.grandTotal || 0),
    0
  );

  const totalExpenses = scopedExpenses.reduce(
    (sum, exp) => sum + Number(exp.amount || 0),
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
    totalSales: Number(totalSales.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netOperatingBalance: Number((totalSales - totalExpenses).toFixed(2)),
    customerReceivable: Number(customerReceivable.toFixed(2)),
    supplierPayable: Number(supplierPayable.toFixed(2)),
    stockCostValue: Number(invSummary.totalStockValue.toFixed(2)),
  };
}

export function buildSalesReportRows(
  invoices: SavedInvoiceRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): SalesReportRow[] {
  const q = search.trim().toLowerCase();
  return (invoices || [])
    .filter((inv) => {
      if (
        selectedWarehouseId &&
        selectedWarehouseId !== "ALL" &&
        inv.warehouseId !== selectedWarehouseId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (inv.invoiceNumber || "").toLowerCase().includes(q) ||
        (inv.customerName || "").toLowerCase().includes(q) ||
        (inv.paymentMode || "").toLowerCase().includes(q)
      );
    })
    .map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      dateIso: inv.dateIso,
      customerName: inv.customerName,
      warehouseId: inv.warehouseId,
      paymentMode: inv.paymentMode,
      total: Number(inv.totals?.grandTotal || 0),
    }));
}

export function buildExpenseReportRows(
  expenses: ExpenseRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): ExpenseReportRow[] {
  const q = search.trim().toLowerCase();
  return (expenses || [])
    .filter((exp) => {
      if (
        selectedWarehouseId &&
        selectedWarehouseId !== "ALL" &&
        exp.warehouseId !== selectedWarehouseId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (exp.title || "").toLowerCase().includes(q) ||
        (exp.urduTitle || "").toLowerCase().includes(q) ||
        (exp.category || "").toLowerCase().includes(q)
      );
    })
    .map((exp) => ({
      id: exp.id,
      title: exp.title,
      urduTitle: exp.urduTitle,
      category: exp.category || "General",
      dateIso: exp.dateIso,
      warehouseId: exp.warehouseId,
      amount: Number(exp.amount || 0),
    }));
}

export function buildLedgerReportRows(
  customerAccounts: CustomerLedgerAccount[],
  supplierAccounts: SupplierLedgerAccount[],
  selectedWarehouseId = "ALL",
  search = ""
): LedgerReportRow[] {
  const q = search.trim().toLowerCase();

  const custRows: LedgerReportRow[] = (customerAccounts || []).map((acc) => ({
    id: acc.id,
    partyType: "Customer",
    name: acc.name,
    urduName: acc.urduName,
    phone: acc.phone,
    warehouseId: acc.warehouseId,
    balance: getCustomerBalance(acc),
  }));

  const suppRows: LedgerReportRow[] = (supplierAccounts || []).map((acc) => ({
    id: acc.id,
    partyType: "Supplier",
    name: acc.name,
    urduName: acc.urduName,
    phone: acc.phone,
    warehouseId: acc.warehouseId,
    balance: getSupplierBalance(acc),
  }));

  return [...custRows, ...suppRows].filter((row) => {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      row.warehouseId !== selectedWarehouseId
    ) {
      return false;
    }
    if (!q) return true;
    return (
      (row.name || "").toLowerCase().includes(q) ||
      (row.urduName || "").toLowerCase().includes(q) ||
      (row.phone || "").toLowerCase().includes(q) ||
      row.partyType.toLowerCase().includes(q)
    );
  });
}

export function buildInventoryReportRows(
  inventoryItems: InventoryItemRecord[],
  selectedWarehouseId = "ALL",
  search = ""
): InventoryReportRow[] {
  const q = search.trim().toLowerCase();
  return (inventoryItems || [])
    .filter((item) => {
      if (!q) return true;
      return (
        (item.sku || "").toLowerCase().includes(q) ||
        (item.name || "").toLowerCase().includes(q) ||
        (item.urduName || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q)
      );
    })
    .map((item) => {
      const stockQty = getItemTotalStock(item, selectedWarehouseId);
      const cost = Number(item.costPrice || 0);
      return {
        id: item.id,
        sku: item.sku,
        name: item.name,
        urduName: item.urduName,
        category: item.category || "General",
        stockQty,
        unit: item.unit || "pcs",
        stockValue: Number((Math.max(0, stockQty) * cost).toFixed(2)),
      };
    });
}