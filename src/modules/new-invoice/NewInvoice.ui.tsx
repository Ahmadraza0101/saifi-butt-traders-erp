"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Lock,
  Plus,
  Printer,
  Trash2,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import {
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  buildInvoiceLineFromCatalog,
  calculateInvoiceTotals,
  formatInvoiceNumber,
  getAvailablePaymentModes,
  InvoiceLineItem,
  recalculateInvoiceLine,
  SavedInvoiceRecord,
  validateAndBuildInvoice,
} from "./NewInvoice.logic";

interface NewInvoiceUiProps {
  settings: ErpSettingsState;
  catalogItems?: InventoryItemRecord[];
  selectedWarehouseId?: string;
  onInventoryChange?: (nextItems: InventoryItemRecord[]) => void;
  onInvoiceCreated?: (invoice: SavedInvoiceRecord) => void;
}

export const NewInvoiceUi: React.FC<NewInvoiceUiProps> = ({
  settings,
  catalogItems: externalCatalog,
  selectedWarehouseId = "ALL",
  onInventoryChange,
  onInvoiceCreated,
}) => {
  const locked = isPaidServiceLocked(settings);

  const activeWarehouses = useMemo(() => {
    const list = Array.isArray(settings.warehouses) ? settings.warehouses : [];
    return list.filter((w) => w && w.isActive !== false);
  }, [settings.warehouses]);

  const initialWhId =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? selectedWarehouseId
      : activeWarehouses[0]?.id || "wh-main";

  const [warehouseId, setWarehouseId] = useState<string>(initialWhId);
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [salesAgentId, setSalesAgentId] = useState<string>(
    settings.salesAgents?.[0]?.id || ""
  );

  const paymentModes = useMemo(
    () => getAvailablePaymentModes(settings),
    [settings]
  );

  const [paymentMode, setPaymentMode] = useState<PaymentModeKey>(
    paymentModes[0]?.key || "cash"
  );
  const [notes, setNotes] = useState<string>("");
  const [lines, setLines] = useState<InvoiceLineItem[]>([]);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
      setWarehouseId(selectedWarehouseId);
    }
  }, [selectedWarehouseId]);

  const catalog = useMemo(() => {
    return externalCatalog && externalCatalog.length > 0
      ? externalCatalog
      : getItemsFromSettings(settings);
  }, [externalCatalog, settings]);

  useEffect(() => {
    if (!selectedCatalogId && catalog.length > 0) {
      setSelectedCatalogId(catalog[0].id);
    }
  }, [catalog, selectedCatalogId]);

  const totals = useMemo(
    () => calculateInvoiceTotals(lines, settings),
    [lines, settings]
  );

  const invoiceNoPreview = useMemo(
    () => formatInvoiceNumber(settings, warehouseId),
    [settings, warehouseId]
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

  const handleAddLine = () => {
    if (blockIfLocked("add invoice items")) return;

    const picked = catalog.find((c) => c.id === selectedCatalogId);
    if (!picked) {
      setFeedback({ type: "error", message: "Please select an item first." });
      return;
    }

    setLines((prev) => {
      const existingIndex = prev.findIndex((l) => l.itemId === picked.id);
      if (existingIndex >= 0) {
        return prev.map((line, idx) =>
          idx === existingIndex
            ? recalculateInvoiceLine(line, { qty: line.qty + 1 })
            : line
        );
      }
      return [
        ...prev,
        buildInvoiceLineFromCatalog(picked, warehouseId, settings, 1),
      ];
    });
    setFeedback(null);
  };

  const handleLineChange = (
    lineId: string,
    patch: Partial<Pick<InvoiceLineItem, "qty" | "unitPrice" | "discountPercent">>
  ) => {
    if (blockIfLocked("edit invoice items")) return;
    setLines((prev) =>
      prev.map((line) =>
        line.id === lineId ? recalculateInvoiceLine(line, patch) : line
      )
    );
  };

  const handleRemoveLine = (lineId: string) => {
    if (blockIfLocked("remove invoice items")) return;
    setLines((prev) => prev.filter((line) => line.id !== lineId));
  };

  const handleSaveInvoice = (shouldPrint = false) => {
    if (blockIfLocked("generate or save invoices")) return;

    const result = validateAndBuildInvoice({
      settings,
      warehouseId,
      customerName,
      customerPhone,
      salesAgentId,
      paymentMode,
      lines,
      notes,
      catalogItems: catalog,
    });

    if (!result.ok || !result.invoice) {
      setFeedback({
        type: "error",
        message: result.error || "Could not save invoice.",
      });
      return;
    }

    if (result.nextInventoryItems) {
      onInventoryChange?.(result.nextInventoryItems);
    }
    onInvoiceCreated?.(result.invoice);

    setFeedback({
      type: "success",
      message: `Invoice ${result.invoice.invoiceNumber} saved (${result.invoice.totals.grandTotal.toLocaleString()}).`,
    });

    setLines([]);
    setCustomerName("");
    setCustomerPhone("");
    setNotes("");

    if (shouldPrint && typeof window !== "undefined") {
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
              "Subscription expired. All invoice actions are locked until renewal."}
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

      {/* Top Invoice Header & Item Picker */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end shrink-0"
      >
        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Invoice #
          </span>
          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="px-2.5 py-1.5 text-xs font-mono font-semibold"
          >
            {invoiceNoPreview}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Warehouse
          </span>
          <SelectInput
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            disabled={locked}
            options={
              activeWarehouses.length > 0
                ? activeWarehouses.map((w) => ({
                    value: w.id,
                    label: w.name || w.code,
                  }))
                : [{ value: "wh-main", label: "Main Warehouse" }]
            }
            className="text-xs"
          />
        </div>

        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Customer Name
          </span>
          <input
            type="text"
            placeholder="Walk-in / Customer"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            disabled={locked}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Phone / WhatsApp
          </span>
          <input
            type="text"
            placeholder="0300-0000000"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            disabled={locked}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
          />
        </div>

        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Payment Mode
          </span>
          <SelectInput
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value as PaymentModeKey)}
            disabled={locked}
            options={paymentModes.map((m) => ({
              value: m.key,
              label: m.label,
            }))}
            className="text-xs"
          />
        </div>

        <div className="flex flex-col gap-1">
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px]"
          >
            Salesman / Agency
          </span>
          <SelectInput
            value={salesAgentId}
            onChange={(e) => setSalesAgentId(e.target.value)}
            disabled={locked}
            options={[
              { value: "", label: "Direct Counter" },
              ...(settings.salesAgents || []).map((a) => ({
                value: a.id,
                label: a.name,
              })),
            ]}
            className="text-xs"
          />
        </div>
      </div>

      {/* Add Item Row */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2 flex flex-wrap items-center gap-2 shrink-0"
      >
        <select
          aria-label="Select Item for Invoice"
          value={selectedCatalogId}
          onChange={(e) => setSelectedCatalogId(e.target.value)}
          disabled={locked}
          style={{
            backgroundColor: "var(--sbt-input-bg)",
            color: "var(--sbt-text-main)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex-1 min-w-[220px] px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
        >
          {catalog.length === 0 ? (
            <option value="">No items in inventory</option>
          ) : (
            catalog.map((item) => {
              const stock = getItemTotalStock(item, warehouseId);
              return (
                <option key={item.id} value={item.id}>
                  {item.sku} — {item.name}
                  {item.urduName ? ` (${item.urduName})` : ""} | Stock: {stock}{" "}
                  {item.unit || "pcs"} | Rs. {item.salePrice || 0}
                </option>
              );
            })
          )}
        </select>

        <ActionButton
          variant="primary"
          onClick={handleAddLine}
          disabled={locked || catalog.length === 0}
          icon={<Plus className="h-3.5 w-3.5" />}
          className="px-3 py-1.5 text-xs"
        >
          <span>Add Item</span>
        </ActionButton>
      </div>

      {/* Invoice Line Items Table */}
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
              <th className="py-2 px-3 font-semibold">SKU</th>
              <th className="py-2 px-3 font-semibold">Item Name</th>
              <th className="py-2 px-3 font-semibold">Urdu Name</th>
              <th className="py-2 px-3 font-semibold text-right">Qty</th>
              <th className="py-2 px-3 font-semibold text-right">Rate</th>
              <th className="py-2 px-3 font-semibold text-right">Disc %</th>
              <th className="py-2 px-3 font-semibold text-right">Total</th>
              <th className="py-2 px-3 font-semibold text-right">Remove</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-8 text-center text-xs"
                >
                  No items added yet. Select an item above and click Add Item.
                </td>
              </tr>
            ) : (
              lines.map((line) => (
                <tr
                  key={line.id}
                  style={{ borderBottom: "1px solid var(--sbt-border)" }}
                >
                  <td className="py-1.5 px-3 font-mono text-[11px]">
                    {line.sku}
                  </td>
                  <td className="py-1.5 px-3 font-medium">
                    {line.name}{" "}
                    <span
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="text-[11px]"
                    >
                      ({line.unit})
                    </span>
                  </td>
                  <td dir="rtl" className="font-urdu py-1.5 px-3 text-sm">
                    {line.urduName || "—"}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <input
                      type="number"
                      min={1}
                      value={line.qty}
                      disabled={locked}
                      onChange={(e) =>
                        handleLineChange(line.id, {
                          qty: Number(e.target.value),
                        })
                      }
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-16 px-2 py-1 text-right text-xs outline-none disabled:opacity-50"
                    />
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <input
                      type="number"
                      min={0}
                      value={line.unitPrice}
                      disabled={locked}
                      onChange={(e) =>
                        handleLineChange(line.id, {
                          unitPrice: Number(e.target.value),
                        })
                      }
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-20 px-2 py-1 text-right text-xs outline-none disabled:opacity-50"
                    />
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={line.discountPercent}
                      disabled={locked}
                      onChange={(e) =>
                        handleLineChange(line.id, {
                          discountPercent: Number(e.target.value),
                        })
                      }
                      style={{
                        backgroundColor: "var(--sbt-input-bg)",
                        color: "var(--sbt-text-main)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="w-16 px-2 py-1 text-right text-xs outline-none disabled:opacity-50"
                    />
                  </td>
                  <td className="py-1.5 px-3 text-right font-semibold">
                    {line.lineTotal.toLocaleString()}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      disabled={locked}
                      style={{ color: "var(--sbt-danger)" }}
                      className="inline-flex items-center justify-center p-1 hover:opacity-80 disabled:opacity-40 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Summary & Save Actions */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0"
      >
        <input
          type="text"
          placeholder="Invoice remarks / notes..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={locked}
          style={{
            backgroundColor: "var(--sbt-input-bg)",
            color: "var(--sbt-text-main)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex-1 min-w-[200px] max-w-sm px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
        />

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span style={{ color: "var(--sbt-text-muted)" }}>Subtotal: </span>
            <span className="font-semibold">
              {totals.subTotal.toLocaleString()}
            </span>
          </div>
          <div>
            <span style={{ color: "var(--sbt-text-muted)" }}>Discount: </span>
            <span className="font-semibold">
              -{totals.totalDiscount.toLocaleString()}
            </span>
          </div>
          <div>
            <span style={{ color: "var(--sbt-text-muted)" }}>Tax: </span>
            <span className="font-semibold">
              {(
                totals.salesTaxAmount + totals.withholdingAmount
              ).toLocaleString()}
            </span>
          </div>
          <div className="text-sm font-bold">
            <span style={{ color: "var(--sbt-text-muted)" }}>Net Total: </span>
            <span>{totals.grandTotal.toLocaleString()}</span>
          </div>

          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => handleSaveInvoice(true)}
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              className="px-3 py-1.5 text-xs"
            >
              <span>Save & Print</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              onClick={() => handleSaveInvoice(false)}
              disabled={locked}
              icon={<FilePlus2 className="h-3.5 w-3.5" />}
              className="px-3.5 py-1.5 text-xs"
            >
              <span>Save Invoice</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};