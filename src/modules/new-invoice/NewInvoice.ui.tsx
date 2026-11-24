"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Hash,
  History,
  Lock,
  Package,
  Plus,
  Printer,
  Search,
  Trash2,
  User,
  Warehouse,
  X,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import {
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";
import { loadPersistedInvoices } from "@/modules/invoice-history/InvoiceHistory.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  calculateInvoiceTotals,
  calculateQuickLinePreview,
  filterCatalogItems,
  findExactCatalogMatch,
  formatHistoryDate,
  formatInvoiceNumber,
  getAvailablePaymentModes,
  getComputedUnitPrice,
  getCustomerItemHistoryLastTwoMonths,
  getSellingModeOptions,
  InvoiceLineItem,
  persistPreferredSalesAgentId,
  persistPreferredWarehouseId,
  resolvePreferredSalesAgentId,
  resolvePreferredWarehouseId,
  SavedInvoiceRecord,
  SellingUnitMode,
  upsertInvoiceLineItem,
  validateAndBuildInvoice,
} from "./NewInvoice.logic";

interface NewInvoiceUiProps {
  settings: ErpSettingsState;
  catalogItems?: InventoryItemRecord[];
  invoices?: SavedInvoiceRecord[];
  selectedWarehouseId?: string;
  onInventoryChange?: (nextItems: InventoryItemRecord[]) => void;
  onInvoiceCreated?: (invoice: SavedInvoiceRecord) => void;
}

const FIELD_CLASS =
  "h-8 text-xs leading-none box-border transition-colors duration-150";

export const NewInvoiceUi: React.FC<NewInvoiceUiProps> = ({
  settings,
  catalogItems: externalCatalog,
  invoices: externalInvoices,
  selectedWarehouseId = "ALL",
  onInventoryChange,
  onInvoiceCreated,
}) => {
  const locked = isPaidServiceLocked(settings);

  const activeWarehouses = useMemo(
    () =>
      (Array.isArray(settings.warehouses) ? settings.warehouses : []).filter(
        (w) => w && w.isActive !== false
      ),
    [settings.warehouses]
  );

  const [warehouseId, setWarehouseId] = useState<string>(() =>
    resolvePreferredWarehouseId({ settings, selectedWarehouseId })
  );

  // Item starts blank until user explicitly selects an item
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [itemSearchQuery, setItemSearchQuery] = useState<string>("");
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const itemPickerRef = useRef<HTMLDivElement | null>(null);

  const [selectedSellingMode, setSelectedSellingMode] =
    useState<SellingUnitMode>("pcs");
  const [quickQty, setQuickQty] = useState<number>(1);
  const [quickRate, setQuickRate] = useState<number>(0);
  const [quickDiscPercent, setQuickDiscPercent] = useState<number>(0);

  // Text fields start blank so placeholders display until user types
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [salesAgentId, setSalesAgentId] = useState<string>(() =>
    resolvePreferredSalesAgentId(settings)
  );

  const paymentModes = useMemo(
    () => getAvailablePaymentModes(settings),
    [settings]
  );

  const [paymentMode, setPaymentMode] = useState<PaymentModeKey>(
    paymentModes[0]?.key || "cash"
  );
  const [lines, setLines] = useState<InvoiceLineItem[]>([]);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  useEffect(() => {
    const resolved = resolvePreferredWarehouseId({
      settings,
      selectedWarehouseId,
    });
    setWarehouseId(resolved);
    persistPreferredWarehouseId(resolved);
  }, [settings, selectedWarehouseId]);

  useEffect(() => {
    setSalesAgentId(resolvePreferredSalesAgentId(settings));
  }, [settings]);

  const catalog = useMemo(
    () =>
      externalCatalog && externalCatalog.length > 0
        ? externalCatalog
        : getItemsFromSettings(settings),
    [externalCatalog, settings]
  );

  const invoicesHistory = useMemo(
    () => externalInvoices ?? loadPersistedInvoices(),
    [externalInvoices]
  );

  useEffect(() => {
    if (!isItemDropdownOpen) {
      setHoveredItemId(null);
      return;
    }
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        itemPickerRef.current &&
        !itemPickerRef.current.contains(event.target as Node)
      ) {
        setIsItemDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsItemDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isItemDropdownOpen]);

  const selectedItem = useMemo(
    () => catalog.find((c) => c.id === selectedCatalogId) ?? null,
    [catalog, selectedCatalogId]
  );

  const filteredCatalog = useMemo(
    () => filterCatalogItems(catalog, itemSearchQuery, selectedItem),
    [catalog, itemSearchQuery, selectedItem]
  );

  const sellingOptions = useMemo(
    () => getSellingModeOptions(selectedItem),
    [selectedItem]
  );

  useEffect(() => {
    if (!sellingOptions.some((opt) => opt.mode === selectedSellingMode)) {
      setSelectedSellingMode(sellingOptions[0]?.mode || "pcs");
    }
  }, [sellingOptions, selectedSellingMode]);

  const activeSellingOption = useMemo(
    () =>
      sellingOptions.find((opt) => opt.mode === selectedSellingMode) ??
      sellingOptions[0],
    [sellingOptions, selectedSellingMode]
  );

  const selectedItemStock = useMemo(
    () => (selectedItem ? getItemTotalStock(selectedItem, warehouseId) : 0),
    [selectedItem, warehouseId]
  );

  const computedUnitPrice = useMemo(
    () =>
      getComputedUnitPrice(selectedItem, activeSellingOption?.multiplier ?? 1),
    [selectedItem, activeSellingOption]
  );

  useEffect(() => {
    setQuickDiscPercent(0);
    if (!selectedItem) {
      setQuickRate(0);
      return;
    }
    setQuickRate(computedUnitPrice);
  }, [selectedItem, computedUnitPrice]);

  const quickLinePreviewTotal = useMemo(
    () =>
      calculateQuickLinePreview({
        hasSelectedItem: Boolean(selectedItem),
        qty: quickQty,
        rate: quickRate,
        discountPercent: quickDiscPercent,
      }),
    [selectedItem, quickQty, quickRate, quickDiscPercent]
  );

  const customerItemHistory = useMemo(
    () =>
      !customerName.trim() || !selectedItem
        ? []
        : getCustomerItemHistoryLastTwoMonths({
            invoices: invoicesHistory,
            customerName,
            item: selectedItem,
            daysWindow: 60,
            limit: 25,
          }),
    [invoicesHistory, customerName, selectedItem]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(lines, settings),
    [lines, settings]
  );

  const invoiceNoPreview = useMemo(
    () => formatInvoiceNumber(settings, warehouseId),
    [settings, warehouseId]
  );

  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const totalTax = totals.salesTaxAmount + totals.withholdingAmount;

  const resetItemFieldsToBlank = () => {
    setSelectedCatalogId("");
    setItemSearchQuery("");
    setSelectedSellingMode("pcs");
    setQuickQty(1);
    setQuickRate(0);
    setQuickDiscPercent(0);
    setIsItemDropdownOpen(false);
  };

  const handleWarehouseChange = (nextWhId: string) => {
    setWarehouseId(nextWhId);
    persistPreferredWarehouseId(nextWhId);
  };

  const handleSalesAgentChange = (nextAgentId: string) => {
    setSalesAgentId(nextAgentId);
    persistPreferredSalesAgentId(nextAgentId);
  };

  const handleSelectCatalogItem = (item: InventoryItemRecord) => {
    setSelectedCatalogId(item.id);
    setItemSearchQuery(item.name);
    setQuickDiscPercent(0);
    setIsItemDropdownOpen(false);
  };

  const handleAddLine = () => {
    if (locked) {
      setFeedback({
        type: "error",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Renew subscription to add invoice items.",
      });
      return;
    }

    const picked = selectedItem;
    if (!picked) {
      setFeedback({ type: "error", message: "Please select an item first." });
      return;
    }

    const safeDisc = Number.isFinite(Number(quickDiscPercent))
      ? Math.min(100, Math.max(0, Number(quickDiscPercent)))
      : 0;

    setLines((prev) =>
      upsertInvoiceLineItem({
        lines: prev,
        item: picked,
        warehouseId,
        settings,
        qty: quickQty,
        sellingMode: activeSellingOption?.mode || "pcs",
        unitPrice: quickRate ?? computedUnitPrice,
        discountPercent: safeDisc,
      })
    );

    resetItemFieldsToBlank();
    setFeedback(null);
  };

  const handleRemoveLine = (lineId: string) => {
    if (locked) return;
    setLines((prev) => prev.filter((line) => line.id !== lineId));
  };

  const handleSaveInvoice = (shouldPrint = false) => {
    if (locked) {
      setFeedback({
        type: "error",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Renew subscription to save invoices.",
      });
      return;
    }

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
      message: `Invoice ${result.invoice.invoiceNumber} saved (${currencySymbol} ${result.invoice.totals.grandTotal.toLocaleString()}).`,
    });

    setLines([]);
    setCustomerName("");
    setCustomerPhone("");
    setNotes("");
    resetItemFieldsToBlank();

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
      className="h-full w-full flex flex-col gap-2 overflow-hidden select-none sm:select-auto"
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
          className="flex items-center gap-2 px-3 py-1 text-xs shrink-0"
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
          className="flex items-center justify-between gap-2 px-3 py-1 text-xs shrink-0"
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
            className="text-[11px] font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Split Section: Compact Equal Height 70% Left / 30% Right */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-2 lg:h-[196px] shrink-0">
        {/* LEFT 70% (7 cols): Voucher & Customer Matrix + High-End Item Bar */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-7 h-full relative p-2 flex flex-col justify-between gap-1.5 shadow-sm"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-500/50 via-cyan-400 to-indigo-500/50" />

          {/* 6 Voucher & Customer Controls (3x2) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider"
              >
                <Hash className="h-2.5 w-2.5 text-sky-400" />
                <span>Invoice #</span>
              </span>
              <div
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                  color: "var(--sbt-primary)",
                }}
                className={`${FIELD_CLASS} px-2.5 flex items-center font-mono font-bold tabular-nums truncate`}
              >
                {invoiceNoPreview}
              </div>
            </div>

            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider"
              >
                <Warehouse className="h-2.5 w-2.5 text-sky-400" />
                <span>Warehouse</span>
              </span>
              <SelectInput
                value={warehouseId}
                onChange={(e) => handleWarehouseChange(e.target.value)}
                disabled={locked}
                options={
                  activeWarehouses.length > 0
                    ? activeWarehouses.map((w) => ({
                        value: w.id,
                        label: w.name || w.code,
                      }))
                    : [{ value: "wh-main", label: "Main Warehouse" }]
                }
                className={`${FIELD_CLASS} w-full`}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider"
              >
                <User className="h-2.5 w-2.5 text-sky-400" />
                <span>Customer Name</span>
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
                className={`${FIELD_CLASS} w-full px-2.5 outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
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
                className={`${FIELD_CLASS} w-full px-2.5 font-mono outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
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
                className={`${FIELD_CLASS} w-full`}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Salesman / Agency
              </span>
              <SelectInput
                value={salesAgentId}
                onChange={(e) => handleSalesAgentChange(e.target.value)}
                disabled={locked}
                options={[
                  { value: "", label: "Direct Counter" },
                  ...(settings.salesAgents || []).map((a) => ({
                    value: a.id,
                    label: a.name,
                  })),
                ]}
                className={`${FIELD_CLASS} w-full`}
              />
            </div>
          </div>

          {/* High-End Item Entry Dock */}
          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="p-1.5 grid grid-cols-12 gap-1.5 items-end"
          >
            {/* Searchable Item Name Input */}
            <div
              ref={itemPickerRef}
              className="col-span-12 sm:col-span-4 relative flex flex-col gap-0.5 min-w-0"
            >
              <div className="flex items-center justify-between text-[10px] px-0.5">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="font-semibold uppercase tracking-wider"
                >
                  Item Name
                </span>
                {selectedItem && (
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      selectedItemStock > 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {selectedItemStock} {selectedItem.unit || "pcs"}
                  </span>
                )}
              </div>

              <div className="relative flex items-center">
                <Search
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="h-3.5 w-3.5 left-2 absolute pointer-events-none"
                />
                <input
                  type="text"
                  aria-label="Search Item Name or Code"
                  placeholder="Type item name or code..."
                  value={itemSearchQuery}
                  disabled={locked || catalog.length === 0}
                  onFocus={() => setIsItemDropdownOpen(true)}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setItemSearchQuery(nextVal);
                    setIsItemDropdownOpen(true);

                    if (!nextVal.trim()) {
                      setSelectedCatalogId("");
                      return;
                    }

                    const exactMatch = findExactCatalogMatch(catalog, nextVal);
                    if (exactMatch) {
                      setSelectedCatalogId(exactMatch.id);
                    } else if (
                      selectedItem &&
                      nextVal.trim().toLowerCase() !==
                        selectedItem.name.trim().toLowerCase()
                    ) {
                      setSelectedCatalogId("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && filteredCatalog.length > 0) {
                      e.preventDefault();
                      handleSelectCatalogItem(filteredCatalog[0]);
                    } else if (e.key === "Escape") {
                      setIsItemDropdownOpen(false);
                    }
                  }}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className={`${FIELD_CLASS} w-full pl-7 pr-7 outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
                />
                {itemSearchQuery && !locked && (
                  <button
                    type="button"
                    aria-label="Clear item search"
                    onClick={() => {
                      resetItemFieldsToBlank();
                      setIsItemDropdownOpen(true);
                    }}
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="right-1.5 absolute p-0.5 rounded hover:bg-white/[0.06] hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {isItemDropdownOpen && !locked && (
                <div
                  role="listbox"
                  aria-label="Matching invoice items"
                  style={{
                    backgroundColor: "var(--sbt-card-bg)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-auto z-30 p-1 space-y-0.5 shadow-2xl"
                >
                  {filteredCatalog.length === 0 ? (
                    <div
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="px-2.5 py-2 text-[11px] text-center"
                    >
                      No matching item found
                    </div>
                  ) : (
                    filteredCatalog.map((item) => {
                      const isSelected = item.id === selectedCatalogId;
                      const isHovered = hoveredItemId === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHoveredItemId(item.id)}
                          onMouseLeave={() => setHoveredItemId(null)}
                          onClick={() => handleSelectCatalogItem(item)}
                          style={{
                            backgroundColor: isSelected
                              ? "var(--sbt-primary)"
                              : isHovered
                                ? "var(--sbt-subtle-bg)"
                                : "transparent",
                            color: isSelected
                              ? "var(--sbt-primary-text, #ffffff)"
                              : "var(--sbt-text-main)",
                            border:
                              !isSelected && isHovered
                                ? "1px solid var(--sbt-primary)"
                                : "1px solid transparent",
                            borderRadius: "var(--sbt-input-radius)",
                          }}
                          className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              style={{
                                color: isSelected
                                  ? "var(--sbt-primary-text, #ffffff)"
                                  : "var(--sbt-primary)",
                              }}
                              className="font-mono text-[10px] font-semibold shrink-0"
                            >
                              {item.sku}
                            </span>
                            <span className="font-medium truncate">
                              {item.name}
                            </span>
                          </div>
                          {item.urduName && (
                            <span
                              dir="rtl"
                              style={{
                                color: isSelected
                                  ? "var(--sbt-primary-text, #ffffff)"
                                  : "var(--sbt-text-muted)",
                              }}
                              className="font-urdu text-xs shrink-0"
                            >
                              {item.urduName}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Pack / Unit */}
            <div className="col-span-6 sm:col-span-2 flex flex-col gap-0.5 min-w-0">
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
              >
                Pack / Unit
              </span>
              <select
                aria-label="Selling Unit Mode"
                value={selectedSellingMode}
                onChange={(e) =>
                  setSelectedSellingMode(e.target.value as SellingUnitMode)
                }
                disabled={locked || !selectedItem}
                style={{
                  backgroundColor: "var(--sbt-input-bg)",
                  color: "var(--sbt-text-main)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className={`${FIELD_CLASS} w-full px-1.5 font-medium text-center outline-none focus:border-sky-500/70 disabled:opacity-50`}
              >
                {sellingOptions.map((opt) => (
                  <option key={opt.mode} value={opt.mode}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Qty, Rate, Disc % */}
            <div className="col-span-6 sm:col-span-4 grid grid-cols-3 gap-1.5">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
                >
                  Qty
                </span>
                <input
                  type="number"
                  min={1}
                  aria-label="Quantity to add"
                  value={quickQty}
                  disabled={locked || !selectedItem}
                  onChange={(e) => setQuickQty(Number(e.target.value))}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className={`${FIELD_CLASS} w-full px-1.5 text-center font-mono tabular-nums outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
                />
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
                >
                  Rate
                </span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label="Unit Rate"
                  value={quickRate}
                  disabled={locked || !selectedItem}
                  onChange={(e) => setQuickRate(Number(e.target.value))}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className={`${FIELD_CLASS} w-full px-1.5 text-center font-mono tabular-nums outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
                />
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
                >
                  Disc %
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  aria-label="Discount Percent"
                  value={quickDiscPercent}
                  disabled={locked || !selectedItem}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      setQuickDiscPercent(0);
                      return;
                    }
                    const parsed = Number(raw);
                    setQuickDiscPercent(
                      Number.isFinite(parsed)
                        ? Math.min(100, Math.max(0, parsed))
                        : 0
                    );
                  }}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className={`${FIELD_CLASS} w-full px-1.5 text-center font-mono tabular-nums outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
                />
              </div>
            </div>

            {/* Line Amount Preview + Add Action */}
            <div className="col-span-12 sm:col-span-2 flex flex-col gap-0.5 min-w-0">
              <div
                style={{
                  backgroundColor: "var(--sbt-input-bg)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="h-4 px-1.5 flex items-center justify-between text-[10px]"
              >
                <span style={{ color: "var(--sbt-text-muted)" }}>Amt</span>
                <span className="font-mono font-bold tabular-nums text-emerald-400">
                  {quickLinePreviewTotal.toLocaleString()}
                </span>
              </div>
              <ActionButton
                variant="primary"
                onClick={handleAddLine}
                disabled={locked || !selectedItem}
                icon={<Plus className="h-3.5 w-3.5" />}
                className={`${FIELD_CLASS} w-full justify-center px-2 font-semibold`}
              >
                <span>Add</span>
              </ActionButton>
            </div>
          </div>
        </div>

        {/* RIGHT 30% (3 cols): Equal-Height Last 2 Months Customer Item History */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-3 h-full flex flex-col overflow-hidden shadow-sm"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <History className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="text-[11px] font-bold tracking-tight truncate">
                {customerName.trim()
                  ? `${customerName.trim()} (Last 2M)`
                  : "Last 2M History"}
              </span>
            </div>
            {customerName.trim().length > 0 && selectedItem && (
              <span
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  border: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-muted)",
                }}
                className="px-1.5 py-0.5 rounded font-mono text-[10px] tabular-nums shrink-0"
              >
                {customerItemHistory.length}
              </span>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {!customerName.trim() || !selectedItem ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-full flex flex-col items-center justify-center px-3 py-2 text-center"
              >
                <span className="text-[11px] font-medium">
                  Customer & Item Required
                </span>
                <span className="text-[10px] opacity-70 mt-0.5 leading-snug">
                  Enter customer name and pick an item to see 60-day rate & qty
                  records.
                </span>
              </div>
            ) : customerItemHistory.length === 0 ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-full flex flex-col items-center justify-center px-3 py-2 text-center"
              >
                <span className="text-[11px] font-medium">
                  No history for{" "}
                  <strong className="text-slate-200">{selectedItem.name}</strong>
                </span>
                <span className="text-[10px] opacity-70 mt-0.5">
                  No purchases by {customerName.trim()} in last 2 months.
                </span>
              </div>
            ) : (
              <table className="w-full text-center border-collapse text-[11px]">
                <thead
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    borderBottom: "1px solid var(--sbt-border)",
                    color: "var(--sbt-text-muted)",
                  }}
                  className="sticky top-0 z-10 text-[9px] uppercase tracking-wider"
                >
                  <tr>
                    <th className="py-1 px-2 font-semibold text-center">Date</th>
                    <th className="py-1 px-2 font-semibold text-center">Qty</th>
                    <th className="py-1 px-2 font-semibold text-center">Rate</th>
                    <th className="py-1 px-2 font-semibold text-center">Use</th>
                  </tr>
                </thead>
                <tbody>
                  {customerItemHistory.map((entry, idx) => (
                    <tr
                      key={`${entry.invoiceId}-${entry.unitPrice}-${entry.qty}-${idx}`}
                      style={{ borderBottom: "1px solid var(--sbt-border)" }}
                      className="transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="py-1 px-2 font-mono text-[10px] text-center align-middle whitespace-nowrap">
                        {formatHistoryDate(entry.dateIso)}
                      </td>
                      <td className="py-1 px-2 font-mono tabular-nums text-emerald-400 text-center align-middle whitespace-nowrap">
                        {entry.qty}{" "}
                        <span
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="text-[9px]"
                        >
                          {entry.unit}
                        </span>
                      </td>
                      <td className="py-1 px-2 font-mono font-semibold tabular-nums text-amber-300 text-center align-middle whitespace-nowrap">
                        {entry.unitPrice.toLocaleString()}
                      </td>
                      <td className="py-1 px-2 text-center align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setQuickRate(entry.unitPrice);
                            setQuickDiscPercent(entry.discountPercent || 0);
                          }}
                          style={{
                            backgroundColor: "var(--sbt-subtle-bg)",
                            border: "1px solid var(--sbt-border)",
                            color: "var(--sbt-primary)",
                          }}
                          className="px-1.5 py-0.5 rounded text-[10px] font-semibold hover:opacity-90 cursor-pointer"
                        >
                          Use
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Invoice Line Items Table: All Columns Centered */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="flex-1 min-h-0 overflow-auto shadow-sm"
      >
        <table className="w-full text-center border-collapse text-xs">
          <thead
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderBottom: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-muted)",
            }}
            className="sticky top-0 z-10 text-[11px] uppercase tracking-wider"
          >
            <tr>
              <th className="py-2 px-3 font-semibold text-center">SKU</th>
              <th className="py-2 px-3 font-semibold text-center">
                Item Name
              </th>
              <th className="py-2 px-3 font-semibold text-center">
                Urdu Name
              </th>
              <th className="py-2 px-3 font-semibold text-center">
                Pack / Unit
              </th>
              <th className="py-2 px-3 font-semibold text-center">Qty</th>
              <th className="py-2 px-3 font-semibold text-center">Rate</th>
              <th className="py-2 px-3 font-semibold text-center">Disc %</th>
              <th className="py-2 px-3 font-semibold text-center">Total</th>
              <th className="py-2 px-3 font-semibold text-center">Remove</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-10 text-center align-middle"
                >
                  <div className="inline-flex flex-col items-center gap-1">
                    <Package className="h-4 w-4 text-sky-400/80" />
                    <span className="text-xs font-medium">
                      Invoice Line Items Empty
                    </span>
                    <span className="text-[11px] opacity-75">
                      Search item above, choose pack/qty/rate, and click Add to
                      build the bill.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              lines.map((line) => (
                <tr
                  key={line.id}
                  style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  className="transition-colors hover:bg-white/[0.025]"
                >
                  <td className="py-1.5 px-3 font-mono text-[11px] text-center align-middle">
                    {line.sku}
                  </td>
                  <td className="py-1.5 px-3 font-medium text-center align-middle">
                    {line.name}
                  </td>
                  <td
                    dir="rtl"
                    className="font-urdu py-1.5 px-3 text-sm text-center align-middle"
                  >
                    {line.urduName || "—"}
                  </td>
                  <td className="py-1.5 px-3 text-center align-middle">
                    {line.unit}
                  </td>
                  <td className="py-1.5 px-3 font-mono tabular-nums text-center align-middle">
                    {line.qty}
                  </td>
                  <td className="py-1.5 px-3 font-mono tabular-nums text-center align-middle">
                    {line.unitPrice.toLocaleString()}
                  </td>
                  <td className="py-1.5 px-3 font-mono tabular-nums text-center align-middle">
                    {line.discountPercent}%
                  </td>
                  <td className="py-1.5 px-3 font-mono tabular-nums font-semibold text-center align-middle">
                    {line.lineTotal.toLocaleString()}
                  </td>
                  <td className="py-1.5 px-3 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      disabled={locked}
                      style={{ color: "var(--sbt-danger)" }}
                      className="inline-flex items-center justify-center p-1 rounded hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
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

      {/* Bottom Summary & Save Actions Dock */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0 shadow-sm"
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
          className={`${FIELD_CLASS} flex-1 min-w-[200px] max-w-sm px-2.5 outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
        />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="h-8 px-2.5 flex items-center gap-1.5"
          >
            <span style={{ color: "var(--sbt-text-muted)" }}>Subtotal</span>
            <span className="font-mono font-semibold tabular-nums">
              {totals.subTotal.toLocaleString()}
            </span>
          </div>

          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="h-8 px-2.5 flex items-center gap-1.5"
          >
            <span style={{ color: "var(--sbt-text-muted)" }}>Discount</span>
            <span className="font-mono font-semibold tabular-nums text-amber-300">
              {totals.totalDiscount > 0
                ? `-${totals.totalDiscount.toLocaleString()}`
                : "0"}
            </span>
          </div>

          <div
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="h-8 px-2.5 flex items-center gap-1.5"
          >
            <span style={{ color: "var(--sbt-text-muted)" }}>Tax</span>
            <span className="font-mono font-semibold tabular-nums">
              {totalTax.toLocaleString()}
            </span>
          </div>

          <div
            style={{
              backgroundColor: "rgba(56, 189, 248, 0.12)",
              border: "1px solid rgba(56, 189, 248, 0.35)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="h-8 px-3 flex items-center gap-2 text-sm font-bold"
          >
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs font-semibold"
            >
              Net Total
            </span>
            <span className="font-mono tabular-nums text-sky-300">
              {totals.grandTotal.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ActionButton
              variant="secondary"
              onClick={() => handleSaveInvoice(true)}
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              className={`${FIELD_CLASS} px-3`}
            >
              <span>Save & Print</span>
            </ActionButton>

            <ActionButton
              variant="primary"
              onClick={() => handleSaveInvoice(false)}
              disabled={locked}
              icon={<FilePlus2 className="h-3.5 w-3.5" />}
              className={`${FIELD_CLASS} px-3.5`}
            >
              <span>Save Invoice</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};