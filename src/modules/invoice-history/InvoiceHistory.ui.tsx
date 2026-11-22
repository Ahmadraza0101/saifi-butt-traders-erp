"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Eye,
  FileText,
  Lock,
  Package,
  Printer,
  ReceiptText,
  Search,
  Trash2,
} from "lucide-react";
import { ActionButton, ModalDialog, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  calculateInvoiceHistorySummary,
  deleteInvoiceById,
  filterInvoices,
  formatInvoiceDate,
  formatPaymentModeLabel,
  loadPersistedInvoices,
  persistInvoices,
} from "./InvoiceHistory.logic";

interface InvoiceHistoryUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  selectedWarehouseId?: string;
  onInvoicesChange?: (nextInvoices: SavedInvoiceRecord[]) => void;
}

export const InvoiceHistoryUi: React.FC<InvoiceHistoryUiProps> = ({
  settings,
  invoices: externalInvoices,
  selectedWarehouseId = "ALL",
  onInvoicesChange,
}) => {
  const [localInvoices, setLocalInvoices] = useState<SavedInvoiceRecord[]>(() =>
    externalInvoices && externalInvoices.length > 0
      ? externalInvoices
      : loadPersistedInvoices()
  );

  const invoices = externalInvoices ?? localInvoices;
  const locked = isPaidServiceLocked(settings);

  const [search, setSearch] = useState<string>("");
  const [paymentModeFilter, setPaymentModeFilter] = useState<
    "ALL" | PaymentModeKey
  >("ALL");
  const [previewInvoice, setPreviewInvoice] =
    useState<SavedInvoiceRecord | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const commitInvoices = (next: SavedInvoiceRecord[]) => {
    if (!externalInvoices) {
      setLocalInvoices(next);
    }
    persistInvoices(next);
    onInvoicesChange?.(next);
  };

  const warehouseNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const wh of settings.warehouses || []) {
      map[wh.id] = wh.name || wh.code || wh.id;
    }
    return map;
  }, [settings.warehouses]);

  const filteredInvoices = useMemo(
    () =>
      filterInvoices(invoices, {
        search,
        paymentMode: paymentModeFilter,
        warehouseId: selectedWarehouseId,
      }),
    [invoices, search, paymentModeFilter, selectedWarehouseId]
  );

  const summary = useMemo(
    () => calculateInvoiceHistorySummary(filteredInvoices),
    [filteredInvoices]
  );

  const blockIfLocked = (actionLabel: string) => {
    if (!locked) return false;
    setFeedback({
      type: "error",
      message:
        settings.paidService?.expiredBlockMessage ||
        `Paid service is locked. Renew subscription to ${actionLabel}.`,
    });
    return true;
  };

  const handleDeleteInvoice = (invoiceId: string, invoiceNumber: string) => {
    if (blockIfLocked("delete invoices")) return;
    const next = deleteInvoiceById(invoices, invoiceId);
    commitInvoices(next);
    if (previewInvoice?.id === invoiceId) {
      setPreviewInvoice(null);
    }
    setFeedback({
      type: "success",
      message: `Invoice ${invoiceNumber} removed from history.`,
    });
  };

  const handlePrintInvoice = (inv: SavedInvoiceRecord) => {
    if (blockIfLocked("print invoices")) return;
    setPreviewInvoice(inv);
    if (typeof window !== "undefined") {
      setTimeout(() => {
        window.print();
      }, 100);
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
              "Subscription expired. Invoice history actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            backgroundColor:
              feedback.type === "error"
                ? "rgba(239, 68, 68, 0.12)"
                : "rgba(16, 185, 129, 0.12)",
            border: `1px solid ${
              feedback.type === "error" ? "var(--sbt-danger)" : "#10b981"
            }`,
            color: feedback.type === "error" ? "var(--sbt-danger)" : "#10b981",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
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

      {/* KPI Summary Strip */}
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
            <span>Invoices</span>
            <ReceiptText className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalInvoices}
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
            <span>Total Sales</span>
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalSalesAmount.toLocaleString()}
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
            <span>Units Sold</span>
            <Package className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalUnitsSold.toLocaleString()}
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
            <span>Tax Collected</span>
            <FileText className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalTaxAndCharges.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            style={{ color: "var(--sbt-text-muted)" }}
            className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search invoice #, customer, phone, or item..."
            value={search}
            disabled={locked}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="w-full pl-8 pr-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
          />
        </div>

        <SelectInput
          value={paymentModeFilter}
          disabled={locked}
          onChange={(e) =>
            setPaymentModeFilter(e.target.value as "ALL" | PaymentModeKey)
          }
          options={[
            { value: "ALL", label: "All Payment Modes" },
            { value: "cash", label: "Cash" },
            { value: "bankTransfer", label: "Bank Transfer" },
            { value: "cheque", label: "Cheque" },
            { value: "mobileWallet", label: "Mobile Wallet" },
            { value: "creditAccount", label: "Credit / Khata" },
          ]}
          className="text-xs"
        />
      </div>

      {/* Invoices Table */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="flex-1 min-h-0 overflow-auto"
      >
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
              <th className="py-2 px-3 font-semibold">Warehouse</th>
              <th className="py-2 px-3 font-semibold">Payment</th>
              <th className="py-2 px-3 font-semibold text-right">Items</th>
              <th className="py-2 px-3 font-semibold text-right">Net Total</th>
              <th className="py-2 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredInvoices.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-8 text-center text-xs"
                >
                  No saved invoices found.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => (
                <tr
                  key={inv.id}
                  style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  className="hover:opacity-95"
                >
                  <td className="py-2 px-3 font-mono font-semibold">
                    {inv.invoiceNumber}
                  </td>
                  <td
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-2 px-3 text-[11px]"
                  >
                    {formatInvoiceDate(inv.dateIso)}
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-semibold">{inv.customerName}</div>
                    {inv.customerPhone && (
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[11px]"
                      >
                        {inv.customerPhone}
                      </div>
                    )}
                  </td>
                  <td
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-2 px-3"
                  >
                    {warehouseNameMap[inv.warehouseId] || inv.warehouseId}
                  </td>
                  <td className="py-2 px-3">
                    {formatPaymentModeLabel(inv.paymentMode)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {(inv.items || []).length}
                  </td>
                  <td className="py-2 px-3 text-right font-bold">
                    {(inv.totals?.grandTotal || 0).toLocaleString()}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => setPreviewInvoice(inv)}
                        style={{ color: "var(--sbt-primary)" }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        <span>View</span>
                      </button>

                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => handlePrintInvoice(inv)}
                        style={{ color: "var(--sbt-text-main)" }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        <Printer className="h-3 w-3" />
                        <span>Print</span>
                      </button>

                      <button
                        type="button"
                        disabled={locked}
                        onClick={() =>
                          handleDeleteInvoice(inv.id, inv.invoiceNumber)
                        }
                        style={{ color: "var(--sbt-danger)" }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Invoice Detail / Print Modal */}
      <ModalDialog
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => {
                if (!locked && typeof window !== "undefined") {
                  window.print();
                }
              }}
            >
              Print
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={() => setPreviewInvoice(null)}
            >
              Close
            </ActionButton>
          </div>
        }
      >
        {previewInvoice && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--sbt-border)" }}>
              <div>
                <div className="text-sm font-bold">
                  {settings.company?.name || "Saifi Butt Traders"}
                </div>
                {settings.company?.tagline && (
                  <div style={{ color: "var(--sbt-text-muted)" }} className="text-[11px]">
                    {settings.company.tagline}
                  </div>
                )}
              </div>
              <div className="text-right font-mono">
                <div className="font-bold">{previewInvoice.invoiceNumber}</div>
                <div style={{ color: "var(--sbt-text-muted)" }} className="text-[11px]">
                  {formatInvoiceDate(previewInvoice.dateIso)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 text-[11px]">
              <div>
                <span style={{ color: "var(--sbt-text-muted)" }}>Customer: </span>
                <span className="font-semibold">{previewInvoice.customerName}</span>
                {previewInvoice.customerPhone ? ` (${previewInvoice.customerPhone})` : ""}
              </div>
              <div>
                <span style={{ color: "var(--sbt-text-muted)" }}>Payment: </span>
                <span className="font-semibold">
                  {formatPaymentModeLabel(previewInvoice.paymentMode)}
                </span>
              </div>
            </div>

            <div className="max-h-52 overflow-auto border rounded" style={{ borderColor: "var(--sbt-border)" }}>
              <table className="w-full text-left border-collapse text-xs">
                <thead style={{ backgroundColor: "var(--sbt-subtle-bg)" }}>
                  <tr>
                    <th className="py-1.5 px-2.5">Item</th>
                    <th className="py-1.5 px-2.5">Urdu</th>
                    <th className="py-1.5 px-2.5 text-right">Qty</th>
                    <th className="py-1.5 px-2.5 text-right">Rate</th>
                    <th className="py-1.5 px-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(previewInvoice.items || []).map((line) => (
                    <tr key={line.id} style={{ borderTop: "1px solid var(--sbt-border)" }}>
                      <td className="py-1.5 px-2.5">{line.name}</td>
                      <td dir="rtl" className="font-urdu py-1.5 px-2.5 text-sm">
                        {line.urduName || "—"}
                      </td>
                      <td className="py-1.5 px-2.5 text-right">{line.qty}</td>
                      <td className="py-1.5 px-2.5 text-right">
                        {line.unitPrice.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold">
                        {line.lineTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs font-bold">
              <span>Net Total</span>
              <span>{(previewInvoice.totals?.grandTotal || 0).toLocaleString()}</span>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};