"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  Coins,
  Lock,
  Printer,
  Receipt,
  Search,
  TrendingUp,
  Wallet,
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
import { ErpSettingsState } from "@/types/erp.types";
import {
  buildExpenseReportRows,
  buildInventoryReportRows,
  buildLedgerReportRows,
  buildSalesReportRows,
  calculateReportsSummary,
  ReportTabKey,
} from "./Reports.logic";

interface ReportsUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  expenses?: ExpenseRecord[];
  customerAccounts?: CustomerLedgerAccount[];
  supplierAccounts?: SupplierLedgerAccount[];
  inventoryItems?: InventoryItemRecord[];
  selectedWarehouseId?: string;
}

export const ReportsUi: React.FC<ReportsUiProps> = ({
  settings,
  invoices: externalInvoices,
  expenses: externalExpenses,
  customerAccounts: externalCustomers,
  supplierAccounts: externalSuppliers,
  inventoryItems: externalInventory,
  selectedWarehouseId = "ALL",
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

  const [activeReport, setActiveReport] = useState<ReportTabKey>("sales");
  const [search, setSearch] = useState<string>("");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const summary = useMemo(
    () =>
      calculateReportsSummary({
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

  const salesRows = useMemo(
    () => buildSalesReportRows(invoices, selectedWarehouseId, search),
    [invoices, selectedWarehouseId, search]
  );

  const expenseRows = useMemo(
    () => buildExpenseReportRows(expenses, selectedWarehouseId, search),
    [expenses, selectedWarehouseId, search]
  );

  const ledgerRows = useMemo(
    () =>
      buildLedgerReportRows(
        customerAccounts,
        supplierAccounts,
        selectedWarehouseId,
        search
      ),
    [customerAccounts, supplierAccounts, selectedWarehouseId, search]
  );

  const inventoryRows = useMemo(
    () =>
      buildInventoryReportRows(inventoryItems, selectedWarehouseId, search),
    [inventoryItems, selectedWarehouseId, search]
  );

  const handlePrintReport = () => {
    if (locked) {
      setFeedback({
        type: "error",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Renew subscription to print reports.",
      });
      return;
    }
    if (typeof window !== "undefined") {
      window.print();
    }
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
              "Subscription expired. Reports actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.12)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Strip */}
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
            <span>Total Sales</span>
            <TrendingUp className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalSales.toLocaleString()}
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
            <Receipt className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalExpenses.toLocaleString()}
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
            <span>Net Operating</span>
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.netOperatingBalance.toLocaleString()}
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
            <Wallet className="h-3.5 w-3.5" />
          </div>
          <div className="text-sm font-bold mt-1">
            <span>{summary.customerReceivable.toLocaleString()}</span>
            <span style={{ color: "var(--sbt-text-muted)" }}> / </span>
            <span>{summary.supplierPayable.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Report Switcher + Search + Print Bar */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <BarChart3
            style={{ color: "var(--sbt-text-muted)" }}
            className="h-3.5 w-3.5 mr-0.5"
          />
          {(
            [
              { key: "sales", label: "Sales Report" },
              { key: "expenses", label: "Expenses Report" },
              { key: "ledgers", label: "Party Ledgers" },
              { key: "inventory", label: "Stock Valuation" },
            ] as { key: ReportTabKey; label: string }[]
          ).map((tab) => {
            const active = activeReport === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                disabled={locked}
                onClick={() => setActiveReport(tab.key)}
                style={{
                  backgroundColor: active
                    ? "var(--sbt-subtle-bg)"
                    : "transparent",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="px-2.5 py-1 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-[180px]">
            <Search
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Filter report rows..."
              value={search}
              disabled={locked}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="w-full pl-8 pr-2.5 py-1 text-xs outline-none disabled:opacity-50"
            />
          </div>

          <ActionButton
            variant="secondary"
            disabled={locked}
            icon={<Printer className="h-3.5 w-3.5" />}
            onClick={handlePrintReport}
            className="px-2.5 py-1 text-xs"
          >
            <span>Print</span>
          </ActionButton>
        </div>
      </div>

      {/* Report Table Area */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="flex-1 min-h-0 overflow-auto"
      >
        {activeReport === "sales" && (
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
                <th className="py-2 px-3 font-semibold">Date</th>
                <th className="py-2 px-3 font-semibold">Customer</th>
                <th className="py-2 px-3 font-semibold">Mode</th>
                <th className="py-2 px-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {salesRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-8 text-center"
                  >
                    No sales report records available.
                  </td>
                </tr>
              ) : (
                salesRows.map((row) => (
                  <tr
                    key={row.id}
                    style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  >
                    <td className="py-2 px-3 font-mono font-semibold">
                      {row.invoiceNumber}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3 text-[11px]"
                    >
                      {new Date(row.dateIso).toLocaleDateString("en-PK")}
                    </td>
                    <td className="py-2 px-3 font-medium">{row.customerName}</td>
                    <td className="py-2 px-3 capitalize">{row.paymentMode}</td>
                    <td className="py-2 px-3 text-right font-bold">
                      {row.total.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeReport === "expenses" && (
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
                <th className="py-2 px-3 font-semibold">Date</th>
                <th className="py-2 px-3 font-semibold">Expense</th>
                <th className="py-2 px-3 font-semibold">Urdu</th>
                <th className="py-2 px-3 font-semibold">Category</th>
                <th className="py-2 px-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenseRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-8 text-center"
                  >
                    No expense report records available.
                  </td>
                </tr>
              ) : (
                expenseRows.map((row) => (
                  <tr
                    key={row.id}
                    style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  >
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3 text-[11px]"
                    >
                      {new Date(row.dateIso).toLocaleDateString("en-PK")}
                    </td>
                    <td className="py-2 px-3 font-medium">{row.title}</td>
                    <td dir="rtl" className="font-urdu py-2 px-3 text-sm">
                      {row.urduTitle || "—"}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3"
                    >
                      {row.category}
                    </td>
                    <td className="py-2 px-3 text-right font-bold">
                      {row.amount.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeReport === "ledgers" && (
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
                <th className="py-2 px-3 font-semibold">Type</th>
                <th className="py-2 px-3 font-semibold">Name</th>
                <th className="py-2 px-3 font-semibold">Urdu Name</th>
                <th className="py-2 px-3 font-semibold">Phone</th>
                <th className="py-2 px-3 font-semibold text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-8 text-center"
                  >
                    No ledger accounts available.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => (
                  <tr
                    key={`${row.partyType}-${row.id}`}
                    style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  >
                    <td className="py-2 px-3 font-semibold">{row.partyType}</td>
                    <td className="py-2 px-3">{row.name}</td>
                    <td dir="rtl" className="font-urdu py-2 px-3 text-sm">
                      {row.urduName || "—"}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3"
                    >
                      {row.phone || "—"}
                    </td>
                    <td className="py-2 px-3 text-right font-bold">
                      {row.balance.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeReport === "inventory" && (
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
                <th className="py-2 px-3 font-semibold">SKU</th>
                <th className="py-2 px-3 font-semibold">Item Name</th>
                <th className="py-2 px-3 font-semibold">Urdu Name</th>
                <th className="py-2 px-3 font-semibold text-right">Stock</th>
                <th className="py-2 px-3 font-semibold text-right">
                  Stock Value
                </th>
              </tr>
            </thead>
            <tbody>
              {inventoryRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-8 text-center"
                  >
                    No inventory items available.
                  </td>
                </tr>
              ) : (
                inventoryRows.map((row) => (
                  <tr
                    key={row.id}
                    style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  >
                    <td className="py-2 px-3 font-mono text-[11px]">
                      {row.sku}
                    </td>
                    <td className="py-2 px-3 font-medium">{row.name}</td>
                    <td dir="rtl" className="font-urdu py-2 px-3 text-sm">
                      {row.urduName || "—"}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {row.stockQty} {row.unit}
                    </td>
                    <td className="py-2 px-3 text-right font-bold">
                      {row.stockValue.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};