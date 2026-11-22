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
      ? (params.expenses || []).filter((exp) => exp.warehouseId === whId)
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
    totalInvoicesCount: scopedInvoices.length,
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netCashFlow: Number((totalSales - totalExpenses).toFixed(2)),
    customerReceivable: Number(customerReceivable.toFixed(2)),
    supplierPayable: Number(supplierPayable.toFixed(2)),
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

  return scoped.slice(0, limit);
}

export function getLowStockAlertItems(
  items: InventoryItemRecord[],
  selectedWarehouseId = "ALL",
  limit = 6
): LowStockAlertItem[] {
  return (items || [])
    .map((item) => {
      const qty = getItemTotalStock(item, selectedWarehouseId);
      const reorderLevel = Number(item.reorderLevel ?? 5);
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
    .slice(0, limit);
}