"use client";

import React, { useMemo } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Coins,
  FilePlus2,
  Lock,
  Package,
  Receipt,
  TrendingUp,
  TriangleAlert,
  Users,
} from "lucide-react";
import { ActionButton } from "@/components/ui";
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
  calculateDashboardMetrics,
  getLowStockAlertItems,
  getRecentDashboardInvoices,
} from "./Dashboard.logic";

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

  const metrics = useMemo(
    () =>
      calculateDashboardMetrics({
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

  const recentInvoices = useMemo(
    () => getRecentDashboardInvoices(invoices, selectedWarehouseId, 6),
    [invoices, selectedWarehouseId]
  );

  const lowStockAlerts = useMemo(
    () => getLowStockAlertItems(inventoryItems, selectedWarehouseId, 6),
    [inventoryItems, selectedWarehouseId]
  );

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
      className="h-full w-full flex flex-col gap-2.5 overflow-hidden"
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
          className="flex items-center gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Dashboard actions remain locked until renewal."}
          </span>
        </div>
      )}

      {/* Top Quick Actions Strip */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="min-w-0">
          <span className="text-xs font-bold">
            {settings.company?.name || "Saifi Butt Traders"}
          </span>
          {settings.company?.tagline && (
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="ml-2 text-[11px]"
            >
              {settings.company.tagline}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <ActionButton
            variant="primary"
            disabled={locked}
            icon={<FilePlus2 className="h-3.5 w-3.5" />}
            onClick={() => goTab("new-invoice")}
            className="px-2.5 py-1 text-xs"
          >
            <span>New Invoice</span>
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={locked}
            icon={<Package className="h-3.5 w-3.5" />}
            onClick={() => goTab("inventory")}
            className="px-2.5 py-1 text-xs"
          >
            <span>Inventory</span>
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={locked}
            icon={<Users className="h-3.5 w-3.5" />}
            onClick={() => goTab("customer-ledger")}
            className="px-2.5 py-1 text-xs"
          >
            <span>Customer Khata</span>
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={locked}
            icon={<Receipt className="h-3.5 w-3.5" />}
            onClick={() => goTab("expenses")}
            className="px-2.5 py-1 text-xs"
          >
            <span>Expenses</span>
          </ActionButton>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Sales ({metrics.totalInvoicesCount})</span>
            <TrendingUp className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {metrics.totalSales.toLocaleString()}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Expenses</span>
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {metrics.totalExpenses.toLocaleString()}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Receivable / Payable</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
          <div className="text-sm font-bold mt-1">
            <span>{metrics.customerReceivable.toLocaleString()}</span>
            <span style={{ color: "var(--sbt-text-muted)" }}> / </span>
            <span>{metrics.supplierPayable.toLocaleString()}</span>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>SKUs / Low Stock</span>
            <TriangleAlert className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="text-base font-bold mt-1">
            <span>{metrics.activeSkus}</span>
            <span style={{ color: "var(--sbt-text-muted)" }}> / </span>
            <span className="text-amber-400">
              {metrics.lowOrOutStockCount}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Split Panels: Recent Invoices + Stock Alerts */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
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
            className="p-2.5 flex items-center justify-between shrink-0"
          >
            <span className="text-xs font-bold">Recent Invoices</span>
            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("invoice-history")}
              style={{ color: "var(--sbt-primary)" }}
              className="text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
            >
              View All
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
                className="sticky top-0 z-10"
              >
                <tr>
                  <th className="py-2 px-3 font-semibold">Invoice #</th>
                  <th className="py-2 px-3 font-semibold">Customer</th>
                  <th className="py-2 px-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-8 text-center"
                    >
                      No invoices created yet.
                    </td>
                  </tr>
                ) : (
                  recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      style={{ borderBottom: "1px solid var(--sbt-border)" }}
                    >
                      <td className="py-2 px-3 font-mono font-semibold">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-2 px-3">{inv.customerName}</td>
                      <td className="py-2 px-3 text-right font-bold">
                        {(inv.totals?.grandTotal || 0).toLocaleString()}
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
            className="p-2.5 flex items-center justify-between shrink-0"
          >
            <div className="flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-xs font-bold">Low / Out of Stock</span>
            </div>
            <button
              type="button"
              disabled={locked}
              onClick={() => goTab("inventory")}
              style={{ color: "var(--sbt-primary)" }}
              className="text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
            >
              Manage Stock
            </button>
          </div>

          <div
            className="flex-1 min-h-0 overflow-auto divide-y"
            style={{ borderColor: "var(--sbt-border)" }}
          >
            {lowStockAlerts.length === 0 ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="p-6 text-center text-xs"
              >
                All tracked items have healthy stock levels.
              </div>
            ) : (
              lowStockAlerts.map((item) => (
                <div
                  key={item.id}
                  style={{ borderColor: "var(--sbt-border)" }}
                  className="p-2.5 flex items-center justify-between gap-2 text-xs"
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

                  <div className="text-right shrink-0 font-bold">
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
                      className="font-normal text-[11px]"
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