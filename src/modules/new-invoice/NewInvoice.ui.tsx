"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Hash,
  History,
  Lock,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  User,
  Warehouse,
  X,
} from "lucide-react";
import {
  ActionButton,
  DataTable,
  SelectInput,
  type DataTableColumn,
} from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import {
  blockNonPositiveNumericKeys,
  formatCleanNumber,
  getItemTotalStock,
  getItemUnitBreakdown,
  getItemsFromSettings,
  InventoryAuditEntry,
  InventoryItemRecord,
  sanitizeNonNegativeInput,
} from "@/modules/inventory/Inventory.logic";
import { loadPersistedInvoices } from "@/modules/invoice-history/InvoiceHistory.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  buildThermalReceiptData,
  calculateInvoiceTotals,
  calculateQuickLinePreview,
  filterCatalogItems,
  findExactCatalogMatch,
  formatHistoryDate,
  formatInvoiceNumber,
  formatPakistaniMobileInput,
  getAvailablePaymentModes,
  getCustomerItemHistoryLastTwoMonths,
  getDefaultSellingMode,
  handleCustomerNameChangeWithHistory,
  InvoiceLineItem,
  normalizeDiscountPercent,
  normalizeNonNegativeRate,
  normalizePackUnitMode,
  normalizePositiveQty,
  PACK_UNIT_DEFINITIONS,
  persistPreferredSalesAgentId,
  persistPreferredWarehouseId,
  print80mmReceipt,
  recordInvoiceStockAudit,
  resolvePreferredSalesAgentId,
  resolvePreferredWarehouseId,
  SALES_CHANNEL_DEFINITIONS,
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
  onAuditLogsChange?: (nextLogs: InventoryAuditEntry[]) => void;
}

const FIELD_CLASS =
  "h-8 text-xs leading-none box-border transition-colors duration-150";

const TEXT_INPUT_CLASS = `${FIELD_CLASS} w-full px-2.5 outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`;

const NUMERIC_INPUT_CLASS = `${FIELD_CLASS} w-full px-1.5 text-center font-mono tabular-nums outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`;

function getFieldSurfaceStyle(): React.CSSProperties {
  return {
    backgroundColor: "var(--sbt-input-bg)",
    color: "var(--sbt-text-main)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-input-radius)",
  };
}

function getSummaryChipStyle(): React.CSSProperties {
  return {
    backgroundColor: "var(--sbt-subtle-bg)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-input-radius)",
  };
}

export const NewInvoiceUi: React.FC<NewInvoiceUiProps> = ({
  settings,
  catalogItems: externalCatalog,
  invoices: externalInvoices,
  selectedWarehouseId = "ALL",
  onInventoryChange,
  onInvoiceCreated,
  onAuditLogsChange,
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

  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [itemSearchQuery, setItemSearchQuery] = useState<string>("");
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const itemPickerRef = useRef<HTMLDivElement | null>(null);
  const itemSearchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);
  const rateInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedSellingMode, setSelectedSellingMode] =
    useState<SellingUnitMode>("pcs");
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [rateInput, setRateInput] = useState<string>("");
  const [discountInput, setDiscountInput] = useState<string>("");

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

  useEffect(() => {
    if (
      paymentModes.length > 0 &&
      !paymentModes.some((m) => m.key === paymentMode)
    ) {
      setPaymentMode(paymentModes[0].key);
    }
  }, [paymentModes, paymentMode]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3500);
    return () => clearTimeout(timer);
  }, [feedback]);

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

  const selectedItem = useMemo(
    () => catalog.find((c) => c.id === selectedCatalogId) ?? null,
    [catalog, selectedCatalogId]
  );

  const filteredCatalog = useMemo(
    () => filterCatalogItems(catalog, itemSearchQuery, selectedItem),
    [catalog, itemSearchQuery, selectedItem]
  );

  useEffect(() => {
    if (!isItemDropdownOpen) {
      setHoveredItemId(null);
      setHighlightedIndex(-1);
      return;
    }

    setHighlightedIndex(filteredCatalog.length > 0 ? 0 : -1);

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
  }, [isItemDropdownOpen, filteredCatalog.length]);

  useEffect(() => {
    if (
      isItemDropdownOpen &&
      highlightedIndex >= 0 &&
      optionRefs.current[highlightedIndex]
    ) {
      optionRefs.current[highlightedIndex]?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [isItemDropdownOpen, highlightedIndex]);

  const resolvePackUnit = useCallback(
    (item: InventoryItemRecord | null): SellingUnitMode =>
      normalizePackUnitMode(getDefaultSellingMode(item), "pcs"),
    []
  );

  useEffect(() => {
    const normalized = normalizePackUnitMode(selectedSellingMode, "pcs");
    if (normalized !== selectedSellingMode) {
      setSelectedSellingMode(normalized);
    }
  }, [selectedSellingMode]);

  const activeSellingOption = useMemo(
    () =>
      PACK_UNIT_DEFINITIONS.find((opt) => opt.mode === selectedSellingMode) ??
      PACK_UNIT_DEFINITIONS[3],
    [selectedSellingMode]
  );

  const selectedItemStock = useMemo(
    () => (selectedItem ? getItemTotalStock(selectedItem, warehouseId) : 0),
    [selectedItem, warehouseId]
  );

  const selectedItemStockBreakdown = useMemo(
    () =>
      selectedItem
        ? getItemUnitBreakdown(selectedItem, selectedItemStock)
        : null,
    [selectedItem, selectedItemStock]
  );

  const parsedQty = normalizePositiveQty(qtyInput, 0);
  const parsedRate = normalizeNonNegativeRate(rateInput);
  const parsedDisc = normalizeDiscountPercent(discountInput);

  const quickLinePreviewTotal = useMemo(
    () =>
      calculateQuickLinePreview({
        hasSelectedItem: Boolean(selectedItem),
        qty: parsedQty,
        rate: parsedRate,
        discountPercent: parsedDisc,
      }),
    [selectedItem, parsedQty, parsedRate, parsedDisc]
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

  const resetItemFieldsToBlank = useCallback((focusSearch = false) => {
    setSelectedCatalogId("");
    setEditingLineId(null);
    setItemSearchQuery("");
    setSelectedSellingMode("pcs");
    setQtyInput("1");
    setRateInput("");
    setDiscountInput("");
    setIsItemDropdownOpen(false);
    if (focusSearch) {
      setTimeout(() => {
        itemSearchInputRef.current?.focus();
      }, 10);
    }
  }, []);

  const handleWarehouseChange = (nextWhId: string) => {
    setWarehouseId(nextWhId);
    persistPreferredWarehouseId(nextWhId);
  };

  const handleSalesAgentChange = (nextAgentId: string) => {
    setSalesAgentId(nextAgentId);
    persistPreferredSalesAgentId(nextAgentId);
  };

  const handleCustomerNameInput = (nextName: string) => {
    const resolved = handleCustomerNameChangeWithHistory({
      nextCustomerName: nextName,
      currentCustomerPhone: customerPhone,
      invoices: invoicesHistory,
    });
    setCustomerName(resolved.customerName);
    setCustomerPhone(resolved.customerPhone);
  };

  const handleCustomerPhoneInput = (rawValue: string) => {
    setCustomerPhone(formatPakistaniMobileInput(rawValue));
  };

  const handleSelectCatalogItem = (item: InventoryItemRecord) => {
    setSelectedCatalogId(item.id);
    setItemSearchQuery(item.name);
    setSelectedSellingMode(resolvePackUnit(item));
    setIsItemDropdownOpen(false);
    setTimeout(() => {
      rateInputRef.current?.focus();
    }, 10);
  };

  const handleEditLine = useCallback(
    (line: InvoiceLineItem) => {
      if (locked) return;
      const matchedCatalogItem =
        catalog.find((c) => c.id === line.itemId) || null;
      const validMode = normalizePackUnitMode(line.sellingMode, "pcs");
      setEditingLineId(line.id);
      setSelectedCatalogId(line.itemId);
      setItemSearchQuery(line.name);
      setSelectedSellingMode(validMode);
      setQtyInput(String(line.qty || 1));
      setRateInput(line.unitPrice > 0 ? String(line.unitPrice) : "");
      setDiscountInput(
        line.discountPercent > 0 ? String(line.discountPercent) : ""
      );
      setIsItemDropdownOpen(false);
      setTimeout(() => {
        qtyInputRef.current?.focus();
      }, 10);
      if (!matchedCatalogItem) {
        setFeedback({
          type: "error",
          message: `Catalog record for "${line.name}" not found.`,
        });
      }
    },
    [locked, catalog]
  );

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
      itemSearchInputRef.current?.focus();
      return;
    }

    const finalQty = normalizePositiveQty(qtyInput, 0);
    if (finalQty <= 0) {
      setFeedback({
        type: "error",
        message: "Quantity must be greater than 0.",
      });
      qtyInputRef.current?.focus();
      return;
    }

    const rateRawTrimmed = rateInput.trim();
    if (
      rateRawTrimmed === "" ||
      Number.isNaN(Number(rateRawTrimmed)) ||
      Number(rateRawTrimmed) <= 0
    ) {
      setFeedback({
        type: "error",
        message: "Enter open sale rate greater than 0.",
      });
      rateInputRef.current?.focus();
      return;
    }

    const finalRate = normalizeNonNegativeRate(rateRawTrimmed);
    const finalDisc = normalizeDiscountPercent(discountInput);

    setLines((prev) =>
      upsertInvoiceLineItem({
        lines: prev,
        item: picked,
        warehouseId,
        settings,
        qty: finalQty,
        sellingMode: activeSellingOption.mode,
        unitPrice: finalRate,
        discountPercent: finalDisc,
        editingLineId,
      })
    );

    const wasEditing = Boolean(editingLineId);
    resetItemFieldsToBlank(true);
    setFeedback({
      type: "success",
      message: wasEditing
        ? `Updated "${picked.name}" in invoice.`
        : `Added "${picked.name}" to invoice.`,
    });
  };

  const handleRemoveLine = useCallback(
    (lineId: string) => {
      if (locked) return;
      setLines((prev) => prev.filter((line) => line.id !== lineId));
      if (editingLineId === lineId) {
        resetItemFieldsToBlank(false);
      }
    },
    [locked, editingLineId, resetItemFieldsToBlank]
  );

  const lineColumns: DataTableColumn<InvoiceLineItem>[] = useMemo(
    () => [
      {
        key: "sku",
        header: "SKU",
        align: "center",
        widthClass: "w-16",
        render: (line) => (
          <span className="font-mono text-[11px] whitespace-nowrap">
            {line.sku}
          </span>
        ),
      },
      {
        key: "name",
        header: "Item Name",
        align: "center",
        render: (line) => <span className="font-medium">{line.name}</span>,
      },
      {
        key: "urduName",
        header: "Urdu Name",
        align: "center",
        widthClass: "w-24",
        render: (line) => (
          <span dir="rtl" className="font-urdu text-sm whitespace-nowrap">
            {line.urduName || "—"}
          </span>
        ),
      },
      {
        key: "unit",
        header: "Pack / Unit",
        align: "center",
        widthClass: "w-32",
        render: (line) => (
          <span className="text-xs whitespace-nowrap">{line.unit}</span>
        ),
      },
      {
        key: "qty",
        header: "Qty",
        align: "center",
        widthClass: "w-20",
        render: (line) => (
          <span className="font-mono tabular-nums font-semibold">
            {formatCleanNumber(line.qty)}
          </span>
        ),
      },
      {
        key: "unitPrice",
        header: "Rate",
        align: "center",
        widthClass: "w-24",
        render: (line) => (
          <span className="font-mono tabular-nums">
            {line.unitPrice.toLocaleString()}
          </span>
        ),
      },
      {
        key: "discountPercent",
        header: "Disc %",
        align: "center",
        widthClass: "w-20",
        render: (line) => (
          <span className="font-mono tabular-nums">{line.discountPercent}%</span>
        ),
      },
      {
        key: "lineTotal",
        header: "Total",
        align: "center",
        widthClass: "w-28",
        render: (line) => (
          <span className="font-mono tabular-nums font-bold">
            {line.lineTotal.toLocaleString()}
          </span>
        ),
      },
      {
        key: "actions",
        header: "Actions",
        align: "center",
        widthClass: "w-20",
        render: (line) => (
          <div
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() => handleEditLine(line)}
              disabled={locked}
              style={{ color: "var(--sbt-primary)" }}
              className="inline-flex items-center justify-center p-1 rounded hover:bg-sky-500/10 disabled:opacity-40 cursor-pointer"
              aria-label="Edit item"
              title="Edit line"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleRemoveLine(line.id)}
              disabled={locked}
              style={{ color: "var(--sbt-danger)" }}
              className="inline-flex items-center justify-center p-1 rounded hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
              aria-label="Remove item"
              title="Remove line"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [locked, handleEditLine, handleRemoveLine]
  );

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

    const savedInvoice = result.invoice;
    const receiptData = shouldPrint
      ? buildThermalReceiptData({
          invoice: savedInvoice,
          settings,
        })
      : null;

    if (result.nextInventoryItems) {
      onInventoryChange?.(result.nextInventoryItems);
    }
    if (result.auditEntries?.length) {
      recordInvoiceStockAudit(settings, result.auditEntries, onAuditLogsChange);
    }
    onInvoiceCreated?.(savedInvoice);

    setFeedback({
      type: "success",
      message: `Invoice ${savedInvoice.invoiceNumber} saved (${currencySymbol} ${(
        savedInvoice.totals?.grandTotal ?? totals.grandTotal
      ).toLocaleString()}).`,
    });

    setLines([]);
    setCustomerName("");
    setCustomerPhone("");
    setNotes("");
    resetItemFieldsToBlank(false);

    if (shouldPrint && receiptData) {
      const opened = print80mmReceipt(receiptData);
      if (!opened) {
        setFeedback({
          type: "error",
          message: "80mm print frame could not be opened.",
        });
      }
    }
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="invoice-screen-ui h-full w-full flex flex-col gap-2 overflow-hidden select-none sm:select-auto"
    >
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

      <div className="grid grid-cols-1 lg:grid-cols-10 gap-2 lg:h-[204px] shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-7 h-full relative p-2 flex flex-col justify-between gap-1.5 shadow-sm"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-500/50 via-cyan-400 to-indigo-500/50" />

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
                  ...getSummaryChipStyle(),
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
                onChange={(e) => handleCustomerNameInput(e.target.value)}
                disabled={locked}
                style={getFieldSurfaceStyle()}
                className={TEXT_INPUT_CLASS}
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
                inputMode="tel"
                placeholder=""
                value={customerPhone}
                onChange={(e) => handleCustomerPhoneInput(e.target.value)}
                disabled={locked}
                style={getFieldSurfaceStyle()}
                className={`${TEXT_INPUT_CLASS} font-mono`}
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
                onChange={(e) =>
                  setPaymentMode(e.target.value as PaymentModeKey)
                }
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
                options={SALES_CHANNEL_DEFINITIONS.map((ch) => ({
                  value: ch.value,
                  label: ch.label,
                }))}
                className={`${FIELD_CLASS} w-full`}
              />
            </div>
          </div>

          <div
            style={getSummaryChipStyle()}
            className="p-1.5 grid grid-cols-12 gap-1.5 items-end"
          >
            <div
              ref={itemPickerRef}
              className="col-span-12 sm:col-span-4 relative flex flex-col gap-0.5 min-w-0"
            >
              <div className="flex items-center justify-between text-[10px] px-0.5 gap-1">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="font-semibold uppercase tracking-wider truncate"
                >
                  {editingLineId ? "Editing Item" : "Item Name"}
                </span>
                {selectedItem && (
                  <span
                    title={
                      selectedItemStockBreakdown
                        ? `${formatCleanNumber(selectedItemStockBreakdown.masterUnitsInStock)} Ctn · ${formatCleanNumber(selectedItemStockBreakdown.subUnitsInStock)} Sub`
                        : undefined
                    }
                    className={`font-mono font-semibold tabular-nums truncate ${
                      selectedItemStock > 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {formatCleanNumber(selectedItemStock)} pcs
                  </span>
                )}
              </div>

              <div className="relative flex items-center">
                <Search
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="h-3.5 w-3.5 left-2 absolute pointer-events-none"
                />
                <input
                  ref={itemSearchInputRef}
                  type="text"
                  role="combobox"
                  aria-expanded={isItemDropdownOpen}
                  aria-label="Search Item Name, Code or Barcode"
                  placeholder="Type item name, code or barcode..."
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
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      if (!isItemDropdownOpen) {
                        setIsItemDropdownOpen(true);
                        return;
                      }
                      setHighlightedIndex((prev) =>
                        filteredCatalog.length === 0
                          ? -1
                          : (prev + 1) % filteredCatalog.length
                      );
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      if (!isItemDropdownOpen) {
                        setIsItemDropdownOpen(true);
                        return;
                      }
                      setHighlightedIndex((prev) =>
                        filteredCatalog.length === 0
                          ? -1
                          : prev <= 0
                            ? filteredCatalog.length - 1
                            : prev - 1
                      );
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      if (
                        isItemDropdownOpen &&
                        highlightedIndex >= 0 &&
                        filteredCatalog[highlightedIndex]
                      ) {
                        handleSelectCatalogItem(
                          filteredCatalog[highlightedIndex]
                        );
                      } else if (filteredCatalog.length > 0 && !selectedItem) {
                        handleSelectCatalogItem(filteredCatalog[0]);
                      } else if (selectedItem) {
                        handleAddLine();
                      }
                    } else if (e.key === "Escape") {
                      setIsItemDropdownOpen(false);
                    }
                  }}
                  style={getFieldSurfaceStyle()}
                  className={`${FIELD_CLASS} w-full pl-7 pr-7 outline-none focus:border-sky-500/70 focus:ring-1 focus:ring-sky-500/30 disabled:opacity-50`}
                />
                {itemSearchQuery && !locked && (
                  <button
                    type="button"
                    aria-label="Clear item search"
                    onClick={() => {
                      resetItemFieldsToBlank(true);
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
                    filteredCatalog.map((item, idx) => {
                      const isSelected = item.id === selectedCatalogId;
                      const isHovered =
                        hoveredItemId === item.id || highlightedIndex === idx;

                      return (
                        <button
                          key={item.id}
                          ref={(el) => {
                            optionRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => {
                            setHoveredItemId(item.id);
                            setHighlightedIndex(idx);
                          }}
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
                  setSelectedSellingMode(
                    normalizePackUnitMode(e.target.value, "pcs")
                  )
                }
                disabled={locked || !selectedItem}
                style={getFieldSurfaceStyle()}
                className={`${FIELD_CLASS} w-full px-1.5 font-medium text-center outline-none focus:border-sky-500/70 disabled:opacity-50`}
              >
                {PACK_UNIT_DEFINITIONS.map((opt) => (
                  <option key={opt.mode} value={opt.mode}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-6 sm:col-span-4 grid grid-cols-3 gap-1.5">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
                >
                  Qty
                </span>
                <input
                  ref={qtyInputRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  aria-label="Quantity to add"
                  placeholder="1"
                  value={qtyInput}
                  disabled={locked || !selectedItem}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, true);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLine();
                    }
                  }}
                  onChange={(e) =>
                    setQtyInput(sanitizeNonNegativeInput(e.target.value, true))
                  }
                  className={NUMERIC_INPUT_CLASS}
                  style={getFieldSurfaceStyle()}
                />
              </div>

              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] font-semibold uppercase tracking-wider text-center truncate"
                >
                  Sale Rate
                </span>
                <input
                  ref={rateInputRef}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  aria-label="Open Sale Rate"
                  placeholder="0"
                  value={rateInput}
                  disabled={locked || !selectedItem}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, true);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLine();
                    }
                  }}
                  onChange={(e) =>
                    setRateInput(sanitizeNonNegativeInput(e.target.value, true))
                  }
                  className={NUMERIC_INPUT_CLASS}
                  style={getFieldSurfaceStyle()}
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
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="any"
                  aria-label="Discount Percent"
                  placeholder="0"
                  value={discountInput}
                  disabled={locked || !selectedItem}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, true);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddLine();
                    }
                  }}
                  onChange={(e) => {
                    const sanitized = sanitizeNonNegativeInput(
                      e.target.value,
                      true
                    );
                    if (sanitized === "") {
                      setDiscountInput("");
                      return;
                    }
                    const num = Number(sanitized);
                    setDiscountInput(num > 100 ? "100" : sanitized);
                  }}
                  className={NUMERIC_INPUT_CLASS}
                  style={getFieldSurfaceStyle()}
                />
              </div>
            </div>

            <div className="col-span-12 sm:col-span-2 flex flex-col gap-0.5 min-w-0">
              <div
                style={getFieldSurfaceStyle()}
                className="h-4 px-1.5 flex items-center justify-between text-[10px]"
              >
                <span style={{ color: "var(--sbt-text-muted)" }}>Amt</span>
                <span className="font-mono font-bold tabular-nums text-emerald-400">
                  {quickLinePreviewTotal.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <ActionButton
                  type="button"
                  variant="primary"
                  onClick={handleAddLine}
                  disabled={locked || !selectedItem}
                  icon={<Plus className="h-3.5 w-3.5" />}
                  className={`${FIELD_CLASS} flex-1 justify-center px-2 font-semibold`}
                >
                  <span>{editingLineId ? "Update" : "Add"}</span>
                </ActionButton>
                {editingLineId && (
                  <button
                    type="button"
                    onClick={() => resetItemFieldsToBlank(true)}
                    aria-label="Cancel edit"
                    title="Cancel line edit"
                    style={{
                      ...getFieldSurfaceStyle(),
                      color: "var(--sbt-text-muted)",
                    }}
                    className={`${FIELD_CLASS} px-1.5 inline-flex items-center justify-center hover:text-white cursor-pointer`}
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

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
                  ...getSummaryChipStyle(),
                  color: "var(--sbt-text-muted)",
                }}
                className="px-1.5 py-0.5 font-mono text-[10px] tabular-nums shrink-0"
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
                  <strong className="text-slate-200">
                    {selectedItem.name}
                  </strong>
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
                    <th className="py-1 px-2 font-semibold text-center">
                      Date
                    </th>
                    <th className="py-1 px-2 font-semibold text-center">
                      Qty
                    </th>
                    <th className="py-1 px-2 font-semibold text-center">
                      Rate
                    </th>
                    <th className="py-1 px-2 font-semibold text-center">
                      Use
                    </th>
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
                        {formatCleanNumber(entry.qty)}{" "}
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
                            setRateInput(String(entry.unitPrice));
                            setDiscountInput(
                              entry.discountPercent > 0
                                ? String(entry.discountPercent)
                                : ""
                            );
                            rateInputRef.current?.focus();
                          }}
                          style={{
                            ...getSummaryChipStyle(),
                            color: "var(--sbt-primary)",
                          }}
                          className="px-1.5 py-0.5 text-[10px] font-semibold hover:opacity-90 cursor-pointer"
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

      <div className="flex-1 min-h-0 flex flex-col">
        <DataTable
          columns={lineColumns}
          data={lines}
          getRowKey={(line) => line.id}
          onRowClick={handleEditLine}
          zebra
          compact
          maxHeightClass="h-full"
          emptyMessage="Invoice Line Items Empty — Search item above, choose pack/qty/rate, and click Add to build the bill."
        />
      </div>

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
          style={getFieldSurfaceStyle()}
          className={`${TEXT_INPUT_CLASS} flex-1 min-w-[200px] max-w-sm`}
        />

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div
            style={getSummaryChipStyle()}
            className="h-8 px-2.5 flex items-center gap-1.5"
          >
            <span style={{ color: "var(--sbt-text-muted)" }}>Subtotal</span>
            <span className="font-mono font-semibold tabular-nums">
              {totals.subTotal.toLocaleString()}
            </span>
          </div>

          <div
            style={getSummaryChipStyle()}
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
            style={getSummaryChipStyle()}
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
              type="button"
              variant="secondary"
              onClick={() => handleSaveInvoice(true)}
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              className={`${FIELD_CLASS} px-3`}
            >
              <span>Save & Print</span>
            </ActionButton>

            <ActionButton
              type="button"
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