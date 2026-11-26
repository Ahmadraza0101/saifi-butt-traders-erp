"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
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
  Sparkles,
  Trash2,
  TrendingUp,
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
  calculateCustomerAllTimeInvoiceStats,
  calculateInvoiceProfitSummary,
  calculateInvoiceTotals,
  calculateLineProfit,
  calculateQuickLinePreview,
  calculateQuickLineProfitPreview,
  CustomerDirectoryOption,
  filterCatalogItems,
  formatHistoryDate,
  formatInvoiceNumber,
  formatPakistaniMobileInput,
  getAvailablePaymentModes,
  getCustomerItemHistoryLastTwoMonths,
  getDefaultSellingMode,
  getNextDropdownHighlightIndex,
  getSellingModeOptions,
  handleCustomerNameChangeWithHistory,
  InvoiceLineItem,
  normalizeNonNegativeRate,
  normalizePackUnitMode,
  normalizePositiveQty,
  persistPreferredSalesAgentId,
  persistPreferredWarehouseId,
  print80mmReceipt,
  recordInvoiceStockAudit,
  refreshInvoiceHistorySnapshot,
  resolveAutomaticLedgerBalance,
  resolveCustomerLedgerSummary,
  resolveItemUnitCostForMode,
  resolvePreferredSalesAgentId,
  resolvePreferredWarehouseId,
  resolveSearchInputMatchState,
  SALES_CHANNEL_DEFINITIONS,
  SavedInvoiceRecord,
  searchCustomerDirectory,
  SellingUnitMode,
  syncLinesStockForWarehouse,
  validateAndBuildInvoice,
  validateAndUpsertInvoiceLine,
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

interface WarningPopupState {
  title: string;
  message: string;
  itemName?: string;
  packLabel?: string;
  unitCostText?: string;
  totalCostText?: string;
  enteredRateText?: string;
  focusTarget?: "rate" | "qty" | "search";
}

const FIELD_CLASS =
  "h-8 text-xs leading-none box-border transition-all duration-150";

const TEXT_INPUT_CLASS = `${FIELD_CLASS} w-full px-2.5 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50 [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none`;

const NUMERIC_INPUT_CLASS = `${FIELD_CLASS} w-full px-1.5 text-center font-mono tabular-nums outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`;

const BLOCK_CHROME_ADDRESS_AUTOFILL_PROPS = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
  "aria-autocomplete": "none" as const,
  "data-lpignore": "true",
  "data-1p-ignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
};

function getFieldSurfaceStyle(): React.CSSProperties {
  return {
    backgroundColor: "#090f1d",
    color: "#f1f5f9",
    border: "1px solid rgba(148, 163, 184, 0.22)",
    borderRadius: "8px",
  };
}

function getPanelStyle(): React.CSSProperties {
  return {
    background:
      "linear-gradient(180deg, rgba(15, 23, 42, 0.96) 0%, rgba(10, 16, 30, 0.98) 100%)",
    border: "1px solid rgba(56, 189, 248, 0.18)",
    borderRadius: "12px",
  };
}

function getChipStyle(): React.CSSProperties {
  return {
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    borderRadius: "8px",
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

  const [syncedInvoices, setSyncedInvoices] = useState<SavedInvoiceRecord[]>(
    () =>
      refreshInvoiceHistorySnapshot({
        currentInvoices: externalInvoices,
        persistedInvoices: loadPersistedInvoices(),
      })
  );

  const [selectedCatalogId, setSelectedCatalogId] = useState<string>("");
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [itemSearchQuery, setItemSearchQuery] = useState<string>("");
  const [isItemDropdownOpen, setIsItemDropdownOpen] = useState<boolean>(false);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const itemPickerRef = useRef<HTMLDivElement | null>(null);
  const customerPickerRef = useRef<HTMLDivElement | null>(null);
  const itemSearchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const customerOptionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);
  const rateInputRef = useRef<HTMLInputElement | null>(null);
  const savingLockRef = useRef<boolean>(false);

  const [selectedSellingMode, setSelectedSellingMode] =
    useState<SellingUnitMode>("pcs");
  const [qtyInput, setQtyInput] = useState<string>("1");
  const [rateInput, setRateInput] = useState<string>("");

  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerAddress, setCustomerAddress] = useState<string>("");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] =
    useState<boolean>(false);
  const [customerHighlightedIndex, setCustomerHighlightedIndex] =
    useState<number>(-1);
  const [invoiceNotes, setInvoiceNotes] = useState<string>("");
  const [paidAmountInput, setPaidAmountInput] = useState<string>("");

  const [salesAgentId, setSalesAgentId] = useState<string>(() =>
    resolvePreferredSalesAgentId(settings)
  );

  const paymentModes = useMemo(
    () => getAvailablePaymentModes(settings),
    [settings]
  );

  const defaultPaymentMode: PaymentModeKey = paymentModes[0]?.key || "cash";
  const [paymentMode, setPaymentMode] =
    useState<PaymentModeKey>(defaultPaymentMode);
  const [lines, setLines] = useState<InvoiceLineItem[]>([]);
  const [warningPopup, setWarningPopup] = useState<WarningPopupState | null>(
    null
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isSavingInvoice, setIsSavingInvoice] = useState<boolean>(false);

  const catalog = useMemo(
    () =>
      externalCatalog && externalCatalog.length > 0
        ? externalCatalog
        : getItemsFromSettings(settings),
    [externalCatalog, settings]
  );

  useEffect(() => {
    setSyncedInvoices((prev) =>
      refreshInvoiceHistorySnapshot({
        currentInvoices: externalInvoices ?? prev,
        persistedInvoices: loadPersistedInvoices(),
      })
    );
  }, [externalInvoices]);

  useEffect(() => {
    const resolved = resolvePreferredWarehouseId({
      settings,
      selectedWarehouseId,
    });
    setWarehouseId(resolved);
    persistPreferredWarehouseId(resolved);
    setLines((prev) =>
      syncLinesStockForWarehouse({
        lines: prev,
        catalogItems: catalog,
        warehouseId: resolved,
      })
    );
  }, [settings, selectedWarehouseId, catalog]);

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
    if (!statusBanner) return;
    const timer = setTimeout(() => setStatusBanner(null), 6000);
    return () => clearTimeout(timer);
  }, [statusBanner]);

  const focusField = useCallback(
    (target?: "rate" | "qty" | "search") => {
      setTimeout(() => {
        if (target === "rate") {
          const el = rateInputRef.current;
          el?.focus();
          el?.select();
        } else if (target === "qty") {
          const el = qtyInputRef.current;
          el?.focus();
          el?.select();
        } else if (target === "search") {
          itemSearchInputRef.current?.focus();
        }
      }, 15);
    },
    []
  );

  const closeWarningPopup = useCallback(() => {
    const target = warningPopup?.focusTarget;
    setWarningPopup(null);
    focusField(target);
  }, [warningPopup, focusField]);

  useEffect(() => {
    if (!warningPopup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        closeWarningPopup();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [warningPopup, closeWarningPopup]);

  const invoicesHistory = syncedInvoices;

  const customerSuggestions = useMemo(
    () =>
      searchCustomerDirectory({
        invoices: invoicesHistory,
        query: customerName,
        limit: 8,
      }),
    [invoicesHistory, customerName]
  );

  useEffect(() => {
    if (!isCustomerDropdownOpen || customerSuggestions.length === 0) {
      setCustomerHighlightedIndex(-1);
      return;
    }
    setCustomerHighlightedIndex(0);
  }, [isCustomerDropdownOpen, customerSuggestions.length]);

  useEffect(() => {
    if (
      isCustomerDropdownOpen &&
      customerHighlightedIndex >= 0 &&
      customerOptionRefs.current[customerHighlightedIndex]
    ) {
      customerOptionRefs.current[customerHighlightedIndex]?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [isCustomerDropdownOpen, customerHighlightedIndex]);

  useEffect(() => {
    if (!isCustomerDropdownOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        customerPickerRef.current &&
        !customerPickerRef.current.contains(event.target as Node)
      ) {
        setIsCustomerDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isCustomerDropdownOpen]);

  const customerAllTimeInvoiceStats = useMemo(
    () =>
      calculateCustomerAllTimeInvoiceStats({
        invoices: invoicesHistory,
        customerName,
      }),
    [invoicesHistory, customerName]
  );

  const customerLedgerSummary = useMemo(
    () =>
      resolveCustomerLedgerSummary({
        invoices: invoicesHistory,
        customerName,
        fallbackPhone: customerPhone,
        fallbackAddress: customerAddress,
      }),
    [invoicesHistory, customerName, customerPhone, customerAddress]
  );

  const automaticLedgerBalance = useMemo(
    () => resolveAutomaticLedgerBalance(customerLedgerSummary),
    [customerLedgerSummary]
  );

  const selectedItem = useMemo(
    () => catalog.find((c) => c.id === selectedCatalogId) ?? null,
    [catalog, selectedCatalogId]
  );

  const filteredCatalog = useMemo(
    () => filterCatalogItems(catalog, itemSearchQuery, selectedItem),
    [catalog, itemSearchQuery, selectedItem]
  );

  const activeHistoryItem = useMemo(() => {
    if (selectedItem) return selectedItem;
    if (
      isItemDropdownOpen &&
      highlightedIndex >= 0 &&
      filteredCatalog[highlightedIndex]
    ) {
      return filteredCatalog[highlightedIndex];
    }
    return null;
  }, [selectedItem, isItemDropdownOpen, highlightedIndex, filteredCatalog]);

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

  const sellingModeOptions = useMemo(
    () => getSellingModeOptions(selectedItem),
    [selectedItem]
  );

  const activeSellingOption = useMemo(
    () =>
      sellingModeOptions.find((opt) => opt.mode === selectedSellingMode) ??
      sellingModeOptions[sellingModeOptions.length - 1] ?? {
        mode: "pcs" as SellingUnitMode,
        label: "Pcs",
        multiplier: 1,
      },
    [sellingModeOptions, selectedSellingMode]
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

  const selectedItemUnitCost = useMemo(
    () =>
      selectedItem
        ? resolveItemUnitCostForMode(selectedItem, activeSellingOption.mode)
        : 0,
    [selectedItem, activeSellingOption.mode]
  );

  const parsedQty = normalizePositiveQty(qtyInput, 0);
  const parsedRate = normalizeNonNegativeRate(rateInput);

  const quickLinePreviewTotal = useMemo(
    () =>
      calculateQuickLinePreview({
        hasSelectedItem: Boolean(selectedItem),
        qty: parsedQty,
        rate: parsedRate,
      }),
    [selectedItem, parsedQty, parsedRate]
  );

  const quickLineEstimatedProfit = useMemo(
    () =>
      calculateQuickLineProfitPreview({
        item: selectedItem,
        sellingMode: activeSellingOption.mode,
        qty: parsedQty,
        rate: parsedRate,
      }),
    [selectedItem, activeSellingOption.mode, parsedQty, parsedRate]
  );

  const customerItemHistory = useMemo(
    () =>
      !customerName.trim() || !activeHistoryItem
        ? []
        : getCustomerItemHistoryLastTwoMonths({
            invoices: invoicesHistory,
            customerName,
            item: activeHistoryItem,
            daysWindow: 60,
            limit: 25,
          }),
    [invoicesHistory, customerName, activeHistoryItem]
  );

  const parsedPaidAmount = useMemo(() => {
    const trimmed = paidAmountInput.trim();
    if (trimmed === "") return undefined;
    const num = Number(trimmed);
    return Number.isFinite(num) ? Math.max(0, num) : 0;
  }, [paidAmountInput]);

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        lines,
        settings,
        automaticLedgerBalance,
        paymentMode,
        parsedPaidAmount
      ),
    [lines, settings, automaticLedgerBalance, paymentMode, parsedPaidAmount]
  );

  const invoiceProfitSummary = useMemo(
    () =>
      calculateInvoiceProfitSummary({
        lines,
        catalogItems: catalog,
      }),
    [lines, catalog]
  );

  const invoiceNoPreview = useMemo(
    () => formatInvoiceNumber(settings, warehouseId, invoicesHistory),
    [settings, warehouseId, invoicesHistory]
  );

  const currencySymbol = settings.billing?.currencySymbol || "Rs.";

  const resetItemFieldsToBlank = useCallback(
    (focusSearch = false) => {
      setSelectedCatalogId("");
      setEditingLineId(null);
      setItemSearchQuery("");
      setSelectedSellingMode("pcs");
      setQtyInput("1");
      setRateInput("");
      setIsItemDropdownOpen(false);
      if (focusSearch) {
        focusField("search");
      }
    },
    [focusField]
  );

  const handleClearBill = useCallback(() => {
    if (locked) return;
    setLines([]);
    setPaidAmountInput("");
    resetItemFieldsToBlank(false);
  }, [locked, resetItemFieldsToBlank]);

  const handleWarehouseChange = (nextWhId: string) => {
    setWarehouseId(nextWhId);
    persistPreferredWarehouseId(nextWhId);
    setLines((prev) =>
      syncLinesStockForWarehouse({
        lines: prev,
        catalogItems: catalog,
        warehouseId: nextWhId,
      })
    );
  };

  const handleSalesAgentChange = (nextAgentId: string) => {
    setSalesAgentId(nextAgentId);
    persistPreferredSalesAgentId(nextAgentId);
  };

  const handleCustomerNameInput = (nextName: string) => {
    const resolved = handleCustomerNameChangeWithHistory({
      nextCustomerName: nextName,
      currentCustomerPhone: customerPhone,
      currentCustomerAddress: customerAddress,
      invoices: invoicesHistory,
    });
    setCustomerName(resolved.customerName);
    setCustomerPhone(resolved.customerPhone);
    setCustomerAddress(resolved.customerAddress);
    setIsCustomerDropdownOpen(Boolean(nextName.trim()));
  };

  const handleSelectCustomerSuggestion = (entry: CustomerDirectoryOption) => {
    setCustomerName(entry.name);
    if (entry.phone) setCustomerPhone(entry.phone);
    if (entry.address) setCustomerAddress(entry.address);
    setIsCustomerDropdownOpen(false);
    setCustomerHighlightedIndex(-1);
  };

  const handleCustomerPhoneInput = (rawValue: string) => {
    setCustomerPhone(formatPakistaniMobileInput(rawValue));
  };

  const handleSelectCatalogItem = (item: InventoryItemRecord) => {
    setSelectedCatalogId(item.id);
    setItemSearchQuery(item.name);
    setSelectedSellingMode(resolvePackUnit(item));
    setIsItemDropdownOpen(false);
    focusField("rate");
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
      setIsItemDropdownOpen(false);
      focusField("qty");
      if (!matchedCatalogItem) {
        setWarningPopup({
          title: "Item Not Found",
          message: `Catalog record for "${line.name}" was not found.`,
          focusTarget: "search",
        });
      }
    },
    [locked, catalog, focusField]
  );

  const handleAddLine = useCallback(() => {
    if (locked) {
      setWarningPopup({
        title: "Subscription Locked",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Renew subscription to add invoice items.",
      });
      return;
    }

    const result = validateAndUpsertInvoiceLine({
      lines,
      item: selectedItem,
      warehouseId,
      settings,
      qtyInput,
      rateInput,
      sellingMode: activeSellingOption.mode,
      packLabel: activeSellingOption.label,
      editingLineId,
    });

    if (!result.ok) {
      setWarningPopup({
        title: result.title,
        message: result.message,
        itemName: result.itemName,
        packLabel: result.packLabel,
        unitCostText: result.unitCostText,
        totalCostText: result.totalCostText,
        enteredRateText: result.enteredRateText,
        focusTarget: result.focusTarget,
      });
      return;
    }

    setLines(result.nextLines);
    resetItemFieldsToBlank(false);
    setIsItemDropdownOpen(false);
  }, [
    locked,
    settings,
    lines,
    selectedItem,
    warehouseId,
    qtyInput,
    rateInput,
    activeSellingOption,
    editingLineId,
    resetItemFieldsToBlank,
  ]);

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
        key: "srNo",
        header: "#",
        align: "center",
        widthClass: "w-12",
        render: (_line, rowIndex) => (
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-cyan-500/15 border border-cyan-400/30 font-mono text-[10px] tabular-nums font-bold text-cyan-300">
            {rowIndex + 1}
          </span>
        ),
      },
      {
        key: "name",
        header: "Item Name",
        align: "center",
        render: (line) => (
          <span className="font-semibold text-slate-100">{line.name}</span>
        ),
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
        widthClass: "w-36",
        render: (line) => (
          <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold bg-slate-800/90 text-slate-200 border border-slate-700 whitespace-nowrap">
            {line.unit}
          </span>
        ),
      },
      {
        key: "qty",
        header: "Qty",
        align: "center",
        widthClass: "w-20",
        render: (line) => (
          <span className="font-mono tabular-nums font-bold text-cyan-300">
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
          <span className="font-mono tabular-nums text-slate-200">
            {line.unitPrice.toLocaleString()}
          </span>
        ),
      },
      {
        key: "profit",
        header: "Profit",
        align: "center",
        widthClass: "w-24",
        render: (line) => {
          const matchedCatalogItem =
            catalog.find((c) => c.id === line.itemId) ?? null;
          const { profit: lineProfit } = calculateLineProfit({
            line,
            catalogItem: matchedCatalogItem,
          });

          return (
            <span
              className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums font-bold ${
                lineProfit > 0
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : lineProfit < 0
                    ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                    : "text-slate-300"
              }`}
            >
              {lineProfit.toLocaleString()}
            </span>
          );
        },
      },
      {
        key: "lineTotal",
        header: "Total",
        align: "center",
        widthClass: "w-28",
        render: (line) => (
          <span className="font-mono tabular-nums font-bold text-emerald-300">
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
              className="inline-flex items-center justify-center p-1 rounded-md border border-cyan-400/25 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40 cursor-pointer transition-colors"
              aria-label="Edit item"
              title="Edit line"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleRemoveLine(line.id)}
              disabled={locked}
              className="inline-flex items-center justify-center p-1 rounded-md border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:opacity-40 cursor-pointer transition-colors"
              aria-label="Remove item"
              title="Remove line"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [locked, handleEditLine, handleRemoveLine, catalog]
  );

  const handleSaveInvoice = useCallback(
    (shouldPrint = false) => {
      if (savingLockRef.current || isSavingInvoice) return;

      if (locked) {
        setWarningPopup({
          title: "Subscription Locked",
          message:
            settings.paidService?.expiredBlockMessage ||
            "Paid service is locked. Renew subscription to save invoices.",
        });
        return;
      }

      savingLockRef.current = true;
      setIsSavingInvoice(true);

      try {
        const result = validateAndBuildInvoice({
          settings,
          warehouseId,
          customerName,
          customerPhone,
          customerAddress,
          previousBalance: automaticLedgerBalance,
          paidAmount: parsedPaidAmount,
          salesAgentId,
          paymentMode,
          lines,
          notes: invoiceNotes,
          catalogItems: catalog,
          existingInvoices: invoicesHistory,
        });

        if (!result.ok || !result.invoice) {
          setWarningPopup({
            title: "Cannot Save Invoice",
            message: result.error || "Could not save invoice.",
          });
          return;
        }

        const savedInvoice = result.invoice;
        const receiptData = shouldPrint
          ? buildThermalReceiptData({
              invoice: savedInvoice,
              settings,
              previousBalance: automaticLedgerBalance,
            })
          : null;

        if (result.nextInventoryItems) {
          onInventoryChange?.(result.nextInventoryItems);
        }
        if (result.auditEntries?.length) {
          recordInvoiceStockAudit(
            settings,
            result.auditEntries,
            onAuditLogsChange
          );
        }
        onInvoiceCreated?.(savedInvoice);

        setSyncedInvoices((prev) =>
          refreshInvoiceHistorySnapshot({
            currentInvoices: prev,
            persistedInvoices: loadPersistedInvoices(),
            newlyCreatedInvoice: savedInvoice,
          })
        );

        const savedProfit = Number(
          savedInvoice.totalProfit ?? invoiceProfitSummary.totalProfit ?? 0
        );

        setStatusBanner(
          `Invoice ${savedInvoice.invoiceNumber} saved (${currencySymbol} ${(
            savedInvoice.totals?.grandTotal ?? totals.grandTotal
          ).toLocaleString()} · Profit ${currencySymbol} ${savedProfit.toLocaleString()}).`
        );

        setLines([]);
        setCustomerName("");
        setCustomerPhone("");
        setCustomerAddress("");
        setIsCustomerDropdownOpen(false);
        setInvoiceNotes("");
        setPaidAmountInput("");
        setPaymentMode(defaultPaymentMode);
        resetItemFieldsToBlank(false);

        if (shouldPrint && receiptData) {
          const opened = print80mmReceipt(receiptData);
          if (!opened) {
            setWarningPopup({
              title: "Print Error",
              message: "80mm print frame could not be opened.",
            });
          }
        }
      } finally {
        savingLockRef.current = false;
        setIsSavingInvoice(false);
      }
    },
    [
      isSavingInvoice,
      locked,
      settings,
      warehouseId,
      customerName,
      customerPhone,
      customerAddress,
      automaticLedgerBalance,
      parsedPaidAmount,
      salesAgentId,
      paymentMode,
      lines,
      invoiceNotes,
      catalog,
      invoicesHistory,
      onInventoryChange,
      onAuditLogsChange,
      onInvoiceCreated,
      invoiceProfitSummary.totalProfit,
      currencySymbol,
      totals.grandTotal,
      defaultPaymentMode,
      resetItemFieldsToBlank,
    ]
  );

  useEffect(() => {
    if (warningPopup) return;
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (e.shiftKey) {
          handleSaveInvoice(true);
        } else {
          handleSaveInvoice(false);
        }
      } else if (
        e.altKey &&
        (e.key === "Delete" || e.key === "Backspace") &&
        lines.length > 0 &&
        !locked
      ) {
        e.preventDefault();
        handleClearBill();
      }
    };
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, [warningPopup, handleSaveInvoice, handleClearBill, lines.length, locked]);

  return (
    <div className="invoice-screen-ui h-full w-full flex flex-col gap-2 overflow-hidden text-slate-100 select-none sm:select-auto">
      <style jsx global>{`
        .sbt-app-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.35) rgba(9, 15, 29, 0.7);
        }
        .sbt-app-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .sbt-app-scroll::-webkit-scrollbar-track {
          background: rgba(9, 15, 29, 0.75);
          border-radius: 9999px;
        }
        .sbt-app-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            180deg,
            rgba(34, 211, 238, 0.45) 0%,
            rgba(16, 185, 129, 0.35) 100%
          );
          border-radius: 9999px;
          border: 1px solid rgba(56, 189, 248, 0.25);
        }
        .sbt-app-scroll::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(
            180deg,
            rgba(34, 211, 238, 0.7) 0%,
            rgba(16, 185, 129, 0.55) 100%
          );
        }
      `}</style>

      {warningPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sbt-warning-popup-title"
          onClick={closeWarningPopup}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              ...getPanelStyle(),
              borderColor: "rgba(248, 113, 113, 0.55)",
            }}
            className="w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500" />
            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-lg bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-400 shrink-0">
                    <AlertCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3
                      id="sbt-warning-popup-title"
                      className="text-sm font-bold text-rose-300 leading-snug"
                    >
                      {warningPopup.title}
                    </h3>
                    {warningPopup.itemName && (
                      <p className="text-xs font-medium text-slate-400 mt-0.5">
                        {warningPopup.itemName}
                        {warningPopup.packLabel
                          ? ` · ${warningPopup.packLabel}`
                          : ""}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeWarningPopup}
                  aria-label="Close warning popup"
                  className="p-1 rounded text-slate-400 hover:bg-white/[0.06] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div
                style={getChipStyle()}
                className="p-3 text-xs leading-relaxed text-slate-200"
              >
                {warningPopup.message}
              </div>

              {(warningPopup.unitCostText ||
                warningPopup.totalCostText ||
                warningPopup.enteredRateText) && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  {warningPopup.unitCostText && (
                    <div
                      style={getChipStyle()}
                      className="p-2 flex flex-col gap-0.5"
                    >
                      <span className="text-[10px] uppercase font-semibold text-slate-400">
                        Unit Cost
                      </span>
                      <span className="font-mono text-xs font-bold text-amber-300">
                        {warningPopup.unitCostText}
                      </span>
                    </div>
                  )}
                  {warningPopup.totalCostText && (
                    <div
                      style={getChipStyle()}
                      className="p-2 flex flex-col gap-0.5"
                    >
                      <span className="text-[10px] uppercase font-semibold text-slate-400">
                        Total Cost
                      </span>
                      <span className="font-mono text-xs font-bold text-rose-300">
                        {warningPopup.totalCostText}
                      </span>
                    </div>
                  )}
                  {warningPopup.enteredRateText && (
                    <div
                      style={getChipStyle()}
                      className="p-2 flex flex-col gap-0.5"
                    >
                      <span className="text-[10px] uppercase font-semibold text-slate-400">
                        Sale Rate
                      </span>
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        {warningPopup.enteredRateText}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <ActionButton
                  type="button"
                  variant="primary"
                  onClick={closeWarningPopup}
                  className="h-8 px-4 text-xs font-semibold"
                >
                  <span>OK, Fix Input</span>
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {locked && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs shrink-0">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. All invoice actions are locked until renewal."}
          </span>
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold">{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[11px] font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Billing Strip: Invoice Meta + Party Details */}
      <div
        style={getPanelStyle()}
        className="relative p-2 shrink-0 shadow-lg space-y-1.5"
      >
        <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 via-sky-500 to-emerald-400 rounded-t-xl" />

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end">
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Hash className="h-2.5 w-2.5 text-cyan-400" />
              <span>Invoice #</span>
            </span>
            <div
              style={getChipStyle()}
              className={`${FIELD_CLASS} px-2.5 flex items-center justify-between font-mono font-bold tabular-nums text-cyan-300`}
            >
              <span>{invoiceNoPreview}</span>
              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-200">
                Ready
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Warehouse className="h-2.5 w-2.5 text-cyan-400" />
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

          <div ref={customerPickerRef} className="flex flex-col gap-0.5 relative">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <User className="h-2.5 w-2.5 text-cyan-400" />
              <span>Customer Name</span>
            </span>
            <input
              type="search"
              role="combobox"
              aria-expanded={
                isCustomerDropdownOpen && customerSuggestions.length > 0
              }
              id="sbt_party_field_x1"
              name="sbt_party_field_x1"
              {...BLOCK_CHROME_ADDRESS_AUTOFILL_PROPS}
              placeholder="Customer / Shop name"
              value={customerName}
              onFocus={() => {
                if (customerName.trim()) setIsCustomerDropdownOpen(true);
              }}
              onChange={(e) => handleCustomerNameInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  if (customerSuggestions.length === 0) return;
                  e.preventDefault();
                  if (!isCustomerDropdownOpen) {
                    setIsCustomerDropdownOpen(true);
                    return;
                  }
                  setCustomerHighlightedIndex((prev) =>
                    getNextDropdownHighlightIndex({
                      currentIndex: prev,
                      itemCount: customerSuggestions.length,
                      direction: "down",
                    })
                  );
                } else if (e.key === "ArrowUp") {
                  if (customerSuggestions.length === 0) return;
                  e.preventDefault();
                  if (!isCustomerDropdownOpen) {
                    setIsCustomerDropdownOpen(true);
                    return;
                  }
                  setCustomerHighlightedIndex((prev) =>
                    getNextDropdownHighlightIndex({
                      currentIndex: prev,
                      itemCount: customerSuggestions.length,
                      direction: "up",
                    })
                  );
                } else if (
                  e.key === "Enter" &&
                  isCustomerDropdownOpen &&
                  customerHighlightedIndex >= 0 &&
                  customerSuggestions[customerHighlightedIndex]
                ) {
                  e.preventDefault();
                  handleSelectCustomerSuggestion(
                    customerSuggestions[customerHighlightedIndex]
                  );
                } else if (e.key === "Escape") {
                  setIsCustomerDropdownOpen(false);
                }
              }}
              disabled={locked}
              style={getFieldSurfaceStyle()}
              className={TEXT_INPUT_CLASS}
            />
            {isCustomerDropdownOpen &&
              !locked &&
              customerSuggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Customer suggestions"
                  style={getPanelStyle()}
                  className="sbt-app-scroll absolute top-full left-0 right-0 mt-1 max-h-44 overflow-auto z-30 p-1 space-y-0.5 shadow-2xl min-w-[210px]"
                >
                  {customerSuggestions.map((entry, idx) => {
                    const isHighlighted = customerHighlightedIndex === idx;
                    return (
                      <button
                        key={`${entry.source}-${entry.name}`}
                        ref={(el) => {
                          customerOptionRefs.current[idx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setCustomerHighlightedIndex(idx)}
                        onClick={() => handleSelectCustomerSuggestion(entry)}
                        className={`w-full px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                          isHighlighted
                            ? "bg-slate-800/95 text-white border border-cyan-400/35"
                            : "text-slate-200 hover:bg-slate-800/80"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate text-slate-100">
                            {entry.name}
                          </div>
                          {(entry.phone || entry.address) && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {[entry.phone, entry.address]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          )}
                        </div>
                        {entry.balance > 0 && (
                          <span className="font-mono text-[10px] font-bold text-amber-300 shrink-0">
                            {currencySymbol} {entry.balance.toLocaleString()}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Phone / WhatsApp
            </span>
            <input
              type="search"
              inputMode="tel"
              id="sbt_contact_field_x2"
              name="sbt_contact_field_x2"
              {...BLOCK_CHROME_ADDRESS_AUTOFILL_PROPS}
              placeholder="0300-0000000"
              value={customerPhone}
              onChange={(e) => handleCustomerPhoneInput(e.target.value)}
              disabled={locked}
              style={getFieldSurfaceStyle()}
              className={`${TEXT_INPUT_CLASS} font-mono`}
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Address
            </span>
            <input
              type="search"
              id="sbt_location_field_x3"
              name="sbt_location_field_x3"
              {...BLOCK_CHROME_ADDRESS_AUTOFILL_PROPS}
              placeholder="Shop / Market"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              disabled={locked}
              style={getFieldSurfaceStyle()}
              className={TEXT_INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Sales Channel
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

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Remarks / Notes
            </span>
            <input
              type="text"
              placeholder="Bilty / Note..."
              value={invoiceNotes}
              onChange={(e) => setInvoiceNotes(e.target.value)}
              disabled={locked}
              style={getFieldSurfaceStyle()}
              className={TEXT_INPUT_CLASS}
            />
          </div>
        </div>

        {/* Permanent Customer Ledger Detail Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1 rounded-lg border text-xs transition-colors ${
            customerLedgerSummary.hasLedgerData && automaticLedgerBalance > 0
              ? "bg-gradient-to-r from-amber-500/15 via-slate-900/95 to-cyan-500/15 border-amber-400/45"
              : "bg-slate-900/75 border-slate-800/90"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 font-bold ${
                customerLedgerSummary.hasLedgerData && automaticLedgerBalance > 0
                  ? "text-amber-300"
                  : "text-cyan-300"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Customer Ledger</span>
            </span>

            {customerName.trim() ? (
              <>
                <span className="text-slate-100 font-semibold truncate">
                  {customerLedgerSummary.customerName || customerName.trim()}
                </span>
                {customerLedgerSummary.hasLedgerData ? (
                  <>
                    <span
                      title="Total customer ledger / invoice entries"
                      className="rounded bg-slate-800/90 border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {customerLedgerSummary.invoiceCount}{" "}
                      {customerLedgerSummary.invoiceCount === 1
                        ? "Txn"
                        : "Txns"}
                    </span>
                    {customerLedgerSummary.lastInvoiceDate && (
                      <span className="font-mono text-[10px] text-slate-400 hidden sm:inline">
                        Last:{" "}
                        {formatHistoryDate(customerLedgerSummary.lastInvoiceDate)}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    No ledger balance found
                  </span>
                )}
              </>
            ) : (
              <span className="text-[11px] text-slate-400">
                Type customer name to auto-load ledger balance into bill & print
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {paymentMode === "creditAccount" && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-cyan-300">
                  Paid Now:
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  aria-label="Paid amount on credit invoice"
                  placeholder={String(totals.paidAmount)}
                  value={paidAmountInput}
                  disabled={locked}
                  onKeyDown={(e) => blockNonPositiveNumericKeys(e, true)}
                  onChange={(e) =>
                    setPaidAmountInput(
                      sanitizeNonNegativeInput(e.target.value, true)
                    )
                  }
                  style={getFieldSurfaceStyle()}
                  className="h-6 w-24 px-1.5 text-center font-mono text-[11px] tabular-nums outline-none focus:border-cyan-400"
                />
              </div>
            )}
            <span className="text-[11px] font-semibold text-slate-300">
              Receivable Due:
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                automaticLedgerBalance > 0 ? "text-amber-300" : "text-slate-300"
              }`}
            >
              {currencySymbol} {automaticLedgerBalance.toLocaleString()}
            </span>
            {automaticLedgerBalance > 0 && (
              <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
                Auto Added ✓
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Item Quick-Entry Console */}
      <div
        style={{
          ...getPanelStyle(),
          borderColor: editingLineId
            ? "rgba(52, 211, 153, 0.55)"
            : "rgba(56, 189, 248, 0.22)",
        }}
        className="p-2 shrink-0 shadow-md"
      >
        <div className="grid grid-cols-12 gap-2 items-end">
          {/* Item Search Combobox */}
          <div
            ref={itemPickerRef}
            className="col-span-12 md:col-span-5 relative flex flex-col gap-1 min-w-0"
          >
            <div className="flex items-center justify-between text-[10px] px-0.5 gap-1">
              <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-cyan-300 truncate">
                <Sparkles className="h-2.5 w-2.5 shrink-0" />
                <span>
                  {editingLineId ? "Editing Line Item" : "Quick Item Entry"}
                </span>
              </span>
              {selectedItem && (
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedItemUnitCost > 0 && (
                    <span className="rounded bg-amber-500/15 border border-amber-400/25 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-amber-300 tabular-nums">
                      Cost/{activeSellingOption.label}: {currencySymbol}{" "}
                      {formatCleanNumber(selectedItemUnitCost)}
                    </span>
                  )}
                  <span
                    title={
                      selectedItemStockBreakdown
                        ? `${formatCleanNumber(selectedItemStockBreakdown.masterUnitsInStock)} Ctn · ${formatCleanNumber(selectedItemStockBreakdown.subUnitsInStock)} Sub`
                        : undefined
                    }
                    className={`rounded px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums ${
                      selectedItemStock > 0
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                        : "bg-rose-500/15 text-rose-300 border border-rose-500/25"
                    }`}
                  >
                    {formatCleanNumber(selectedItemStock)} pcs
                  </span>
                </div>
              )}
            </div>

            <div className="relative flex items-center">
              <Search className="h-3.5 w-3.5 text-slate-400 left-2.5 absolute pointer-events-none" />
              <input
                ref={itemSearchInputRef}
                type="text"
                role="combobox"
                aria-expanded={isItemDropdownOpen}
                aria-label="Search Item Name, Code or Barcode"
                {...BLOCK_CHROME_ADDRESS_AUTOFILL_PROPS}
                placeholder="Search item name, SKU, barcode, or Urdu..."
                value={itemSearchQuery}
                disabled={locked || catalog.length === 0}
                onFocus={() => setIsItemDropdownOpen(true)}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  const matchState = resolveSearchInputMatchState({
                    catalog,
                    nextQuery: nextVal,
                    selectedItem,
                  });
                  setItemSearchQuery(nextVal);
                  setSelectedCatalogId(matchState.selectedCatalogId);
                  setIsItemDropdownOpen(matchState.shouldOpenDropdown);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (!isItemDropdownOpen) {
                      setIsItemDropdownOpen(true);
                      return;
                    }
                    setHighlightedIndex((prev) =>
                      getNextDropdownHighlightIndex({
                        currentIndex: prev,
                        itemCount: filteredCatalog.length,
                        direction: "down",
                      })
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (!isItemDropdownOpen) {
                      setIsItemDropdownOpen(true);
                      return;
                    }
                    setHighlightedIndex((prev) =>
                      getNextDropdownHighlightIndex({
                        currentIndex: prev,
                        itemCount: filteredCatalog.length,
                        direction: "up",
                      })
                    );
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    if (
                      isItemDropdownOpen &&
                      highlightedIndex >= 0 &&
                      filteredCatalog[highlightedIndex]
                    ) {
                      handleSelectCatalogItem(filteredCatalog[highlightedIndex]);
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
                className={`${FIELD_CLASS} w-full pl-8 pr-7 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/25 disabled:opacity-50`}
              />
              {itemSearchQuery && !locked && (
                <button
                  type="button"
                  aria-label="Clear item search"
                  onClick={() => {
                    resetItemFieldsToBlank(true);
                    setIsItemDropdownOpen(true);
                  }}
                  className="right-1.5 absolute p-0.5 rounded text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {isItemDropdownOpen && !locked && (
              <div
                role="listbox"
                aria-label="Matching invoice items"
                style={getPanelStyle()}
                className="sbt-app-scroll absolute top-full left-0 right-0 mt-1 max-h-52 overflow-auto z-30 p-1 space-y-0.5 shadow-2xl"
              >
                {filteredCatalog.length === 0 ? (
                  <div className="px-2.5 py-2 text-[11px] text-center text-slate-400">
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
                        className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-cyan-500 text-slate-950 font-bold"
                            : isHovered
                              ? "bg-slate-800/90 text-white border border-cyan-400/30"
                              : "text-slate-200 hover:bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono text-[10px] font-bold shrink-0 ${
                              isSelected ? "text-slate-950" : "text-cyan-400"
                            }`}
                          >
                            {item.sku}
                          </span>
                          <span className="truncate">{item.name}</span>
                        </div>
                        {item.urduName && (
                          <span
                            dir="rtl"
                            className={`font-urdu text-xs shrink-0 ${
                              isSelected ? "text-slate-950" : "text-slate-400"
                            }`}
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
          <div className="col-span-6 sm:col-span-2 md:col-span-1 flex flex-col gap-1 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center truncate">
              Pack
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
              className={`${FIELD_CLASS} w-full px-1 font-semibold text-center outline-none focus:border-cyan-400 disabled:opacity-50`}
            >
              {sellingModeOptions.map((opt) => (
                <option key={opt.mode} value={opt.mode}>
                  {opt.multiplier > 1
                    ? `${opt.label} (×${formatCleanNumber(opt.multiplier)})`
                    : opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Qty & Sale Rate */}
          <div className="col-span-6 sm:col-span-4 md:col-span-2 grid grid-cols-2 gap-1.5">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center truncate">
                Qty ({activeSellingOption.label})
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

            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center truncate">
                Rate/{activeSellingOption.label}
              </span>
              <input
                ref={rateInputRef}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                aria-label="Open Sale Rate"
                placeholder="Rate"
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
          </div>

          {/* Live Line Total & Profit Badge */}
          <div className="col-span-6 sm:col-span-3 md:col-span-2 flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between text-[10px] px-0.5">
              <span className="font-bold uppercase tracking-wider text-slate-400">
                Line Amt
              </span>
              {quickLineEstimatedProfit !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 font-mono font-bold tabular-nums ${
                    quickLineEstimatedProfit >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  <TrendingUp className="h-2.5 w-2.5" />
                  {quickLineEstimatedProfit >= 0 ? "+" : ""}
                  {quickLineEstimatedProfit.toLocaleString()}
                </span>
              )}
            </div>
            <div
              style={getChipStyle()}
              className={`${FIELD_CLASS} px-2.5 flex items-center justify-between font-mono font-bold tabular-nums text-emerald-300`}
            >
              <span className="text-[10px] text-slate-400">
                {currencySymbol}
              </span>
              <span>{quickLinePreviewTotal.toLocaleString()}</span>
            </div>
          </div>

          {/* Add / Update Action */}
          <div className="col-span-6 sm:col-span-3 md:col-span-2 flex items-end gap-1.5 min-w-0">
            <ActionButton
              type="button"
              variant="primary"
              onClick={handleAddLine}
              disabled={locked || !selectedItem}
              icon={<Plus className="h-3.5 w-3.5" />}
              className={`${FIELD_CLASS} flex-1 justify-center px-3 font-bold shadow-sm`}
            >
              <span>{editingLineId ? "Update Item" : "Add to Bill"}</span>
            </ActionButton>
            {editingLineId && (
              <button
                type="button"
                onClick={() => resetItemFieldsToBlank(false)}
                aria-label="Cancel edit"
                title="Cancel line edit"
                style={getFieldSurfaceStyle()}
                className={`${FIELD_CLASS} px-2 inline-flex items-center justify-center text-slate-300 hover:text-white cursor-pointer`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace: Line Items Table (Left/Main) + ERP Customer 60D Ledger (Right) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2">
        <div
          style={getPanelStyle()}
          className="lg:col-span-8 min-h-0 flex flex-col overflow-hidden shadow-lg"
        >
          <div
            style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.14)" }}
            className="px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 bg-slate-900/50"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-100">
                Invoice Items
              </span>
              <span className="rounded-md bg-cyan-500/15 border border-cyan-400/25 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-cyan-300">
                {lines.length} {lines.length === 1 ? "Row" : "Rows"}
              </span>
              {editingLineId && (
                <span className="rounded-md bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  Editing Selected Row
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 text-[10px] text-slate-400">
              {lines.length > 0 && (
                <>
                  <span className="font-mono text-emerald-300/90 hidden sm:inline">
                    Qty:{" "}
                    {formatCleanNumber(
                      lines.reduce((sum, l) => sum + Number(l.qty || 0), 0)
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearBill}
                    disabled={locked}
                    title="Clear all items from bill (Alt+Del)"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-300 hover:bg-rose-500/20 font-semibold cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                    <span>Clear Bill</span>
                  </button>
                </>
              )}
              <span className="hidden md:inline">
                {lines.length > 0
                  ? "Click any row to edit rate, pack, or quantity"
                  : "Select an item above and press Enter or click Add to Bill"}
              </span>
            </div>
          </div>

          <div className="sbt-app-scroll flex-1 min-h-0 overflow-auto">
            <DataTable
              columns={lineColumns}
              data={lines}
              getRowKey={(line) => line.id}
              onRowClick={handleEditLine}
              zebra
              compact
              maxHeightClass="h-full"
              emptyMessage="No items added yet — Search an item, enter Qty & Sale Rate, and add it to the invoice."
            />
          </div>
        </div>

        {/* High-End ERP 60-Day Customer Rate Ledger */}
        <div
          style={{
            ...getPanelStyle(),
            borderColor: "rgba(34, 211, 238, 0.24)",
          }}
          className="lg:col-span-4 min-h-[160px] lg:min-h-0 flex flex-col overflow-hidden shadow-xl"
        >
          <div
            style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.16)" }}
            className="px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 bg-gradient-to-r from-slate-900/90 via-slate-900/75 to-cyan-950/35"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-5 w-5 rounded-md bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
                <History className="h-3 w-3" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold tracking-tight text-slate-100 truncate">
                  {customerName.trim()
                    ? `${customerName.trim()} · Rate Ledger`
                    : "Customer Rate Ledger"}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-slate-400 truncate">
                  {activeHistoryItem
                    ? `${activeHistoryItem.name} · Last 60 Days`
                    : "60-Day Pricing Intelligence"}
                </div>
              </div>
            </div>

            {customerName.trim().length > 0 && activeHistoryItem && (
              <span
                title="Past 60-day transactions for this customer & item"
                className="rounded-md bg-cyan-500/15 border border-cyan-400/30 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-cyan-300 shrink-0"
              >
                {customerItemHistory.length}{" "}
                {customerItemHistory.length === 1 ? "Txn" : "Txns"}
              </span>
            )}
          </div>

          <div className="sbt-app-scroll flex-1 min-h-0 overflow-auto">
            {!customerName.trim() || !activeHistoryItem ? (
              <div className="h-full flex flex-col items-center justify-center px-4 py-3 text-center">
                <div className="h-8 w-8 rounded-full bg-slate-800/90 border border-slate-700/80 flex items-center justify-center text-cyan-400/80 mb-1.5">
                  <History className="h-4 w-4" />
                </div>
                <span className="text-xs font-semibold text-slate-200">
                  Customer & Item Required
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 max-w-[240px] leading-relaxed">
                  Select a customer and item to inspect 60-day billing rates,
                  quantities, and one-click rate apply.
                </span>
              </div>
            ) : customerItemHistory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center px-4 py-3 text-center">
                <span className="text-xs font-semibold text-slate-200">
                  No 60-Day Pricing Record
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                  No past sales of{" "}
                  <strong className="text-cyan-300">
                    {activeHistoryItem.name}
                  </strong>{" "}
                  found for{" "}
                  <strong className="text-slate-200">
                    {customerName.trim()}
                  </strong>
                  .
                </span>
              </div>
            ) : (
              <table className="w-full text-center border-collapse text-[11px]">
                <thead className="sticky top-0 z-10 bg-slate-950/95 border-b border-slate-800 text-[9px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-1.5 px-2 font-bold text-left">Date</th>
                    <th className="py-1.5 px-1.5 font-bold text-center">
                      Qty / Pack
                    </th>
                    <th className="py-1.5 px-1.5 font-bold text-right">
                      Rate
                    </th>
                    <th className="py-1.5 px-2 font-bold text-center">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {customerItemHistory.map((entry, idx) => (
                    <tr
                      key={`${entry.invoiceId}-${entry.unitPrice}-${entry.qty}-${idx}`}
                      className={`transition-colors hover:bg-cyan-500/[0.07] ${
                        idx === 0 ? "bg-cyan-500/[0.04]" : ""
                      }`}
                    >
                      <td className="py-1.5 px-2 text-left align-middle whitespace-nowrap">
                        <div className="font-mono text-[10px] font-semibold text-slate-200">
                          {formatHistoryDate(entry.dateIso)}
                        </div>
                        {entry.invoiceNumber && (
                          <div className="font-mono text-[9px] text-cyan-400/80">
                            #{entry.invoiceNumber}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 px-1.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-emerald-300 font-semibold">
                          {formatCleanNumber(entry.qty)}
                          <span className="text-[9px] text-slate-400 font-sans">
                            {entry.unit}
                          </span>
                        </span>
                      </td>
                      <td className="py-1.5 px-1.5 text-right align-middle whitespace-nowrap">
                        <div className="font-mono text-[11px] font-bold tabular-nums text-amber-300">
                          {currencySymbol} {entry.unitPrice.toLocaleString()}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-center align-middle whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setRateInput(String(entry.unitPrice));
                            const matchedMode = normalizePackUnitMode(
                              entry.unit,
                              selectedSellingMode
                            );
                            setSelectedSellingMode(matchedMode);
                            focusField("rate");
                          }}
                          title={`Apply rate ${currencySymbol} ${entry.unitPrice.toLocaleString()}`}
                          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 hover:border-cyan-300/60 cursor-pointer transition-all"
                        >
                          <span>Use</span>
                          <ArrowUpRight className="h-2.5 w-2.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {customerName.trim() &&
            activeHistoryItem &&
            customerItemHistory.length > 0 && (
              <div
                style={{ borderTop: "1px solid rgba(148, 163, 184, 0.14)" }}
                className="px-3 py-1 bg-slate-950/80 flex items-center justify-between text-[10px] text-slate-400 shrink-0"
              >
                <span>
                  Last Rate:{" "}
                  <strong className="font-mono text-amber-300">
                    {currencySymbol}{" "}
                    {customerItemHistory[0].unitPrice.toLocaleString()}
                  </strong>
                </span>
                <span className="font-mono text-cyan-300/90">
                  {customerItemHistory[0].unit}
                </span>
              </div>
            )}
        </div>
      </div>

      {/* Bottom Summary & Save/Print Dock */}
      <div
        style={getPanelStyle()}
        className="px-2.5 py-2 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 shrink-0 shadow-lg"
      >
        {/* Full-Width Equal Summary Cards */}
        <div
          className={`flex-1 grid grid-cols-2 sm:grid-cols-3 ${
            paymentMode === "creditAccount" && totals.balanceDue > 0
              ? "lg:grid-cols-6"
              : "lg:grid-cols-5"
          } gap-2 min-w-0`}
        >
          {/* All-Time Billed Card */}
          <div
            title={
              customerName.trim()
                ? `${customerName.trim()} · ${customerAllTimeInvoiceStats.invoiceCount} ${customerAllTimeInvoiceStats.invoiceCount === 1 ? "invoice" : "invoices"} in Invoice History`
                : "Select a customer to view all-time billed amount from Invoice History"
            }
            style={getChipStyle()}
            className="h-9 px-3 flex flex-col justify-center min-w-0"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-sky-300/90 leading-none truncate">
              All-Time Billed
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-sky-200 leading-tight mt-0.5 truncate">
              {currencySymbol}{" "}
              {customerAllTimeInvoiceStats.totalAmount.toLocaleString()}
            </span>
          </div>

          {/* Subtotal Card */}
          <div
            style={getChipStyle()}
            className="h-9 px-3 flex flex-col justify-center min-w-0"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 leading-none truncate">
              Subtotal
            </span>
            <span className="font-mono text-xs font-bold tabular-nums text-slate-100 leading-tight mt-0.5 truncate">
              {currencySymbol} {totals.subTotal.toLocaleString()}
            </span>
          </div>

          {/* Ledger Due Card */}
          <div
            className={`h-9 px-3 rounded-lg border flex flex-col justify-center min-w-0 ${
              automaticLedgerBalance > 0
                ? "bg-amber-500/12 border-amber-400/40"
                : ""
            }`}
            style={automaticLedgerBalance > 0 ? undefined : getChipStyle()}
          >
            <span
              className={`text-[9px] font-bold uppercase tracking-wider leading-none truncate ${
                automaticLedgerBalance > 0 ? "text-amber-300" : "text-slate-400"
              }`}
            >
              Ledger Due
            </span>
            <span
              className={`font-mono text-xs font-bold tabular-nums leading-tight mt-0.5 truncate ${
                automaticLedgerBalance > 0 ? "text-amber-200" : "text-slate-300"
              }`}
            >
              {automaticLedgerBalance > 0
                ? `+${currencySymbol} ${automaticLedgerBalance.toLocaleString()}`
                : `${currencySymbol} 0`}
            </span>
          </div>

          {/* Net Total Card */}
          <div className="h-9 px-3 rounded-lg bg-gradient-to-r from-cyan-500/20 via-sky-500/15 to-emerald-500/20 border border-cyan-400/50 flex flex-col justify-center min-w-0 shadow-xs">
            <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-200/90 leading-none truncate">
              Net Total
            </span>
            <span className="font-mono text-sm font-extrabold tabular-nums text-cyan-300 leading-tight mt-0.5 truncate">
              {currencySymbol} {totals.grandTotal.toLocaleString()}
            </span>
          </div>

          {/* Credit Due / Paid Card (when creditAccount has balance due) */}
          {paymentMode === "creditAccount" && totals.balanceDue > 0 && (
            <div
              style={getChipStyle()}
              className="h-9 px-3 flex flex-col justify-center min-w-0 border-amber-400/35"
            >
              <span className="text-[9px] font-bold uppercase tracking-wider text-amber-300 leading-none truncate">
                Due ({currencySymbol} {totals.paidAmount.toLocaleString()} Paid)
              </span>
              <span className="font-mono text-xs font-bold tabular-nums text-amber-200 leading-tight mt-0.5 truncate">
                {currencySymbol} {totals.balanceDue.toLocaleString()}
              </span>
            </div>
          )}

          {/* Profit Card */}
          <div
            title={
              invoiceProfitSummary.hasCostData
                ? `Total Cost: ${currencySymbol} ${invoiceProfitSummary.totalCost.toLocaleString()} · Margin: ${invoiceProfitSummary.profitMarginPercent}%`
                : "Item cost price not set for added lines"
            }
            className={`h-9 px-3 rounded-lg border flex flex-col justify-center min-w-0 ${
              invoiceProfitSummary.totalProfit < 0
                ? "bg-rose-500/15 border-rose-400/40 text-rose-300"
                : "bg-emerald-500/12 border-emerald-400/35 text-emerald-300"
            }`}
          >
            <div className="flex items-center gap-1 leading-none">
              <TrendingUp className="h-2.5 w-2.5 shrink-0" />
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-300 truncate">
                Profit
              </span>
            </div>
            <span className="font-mono text-xs font-bold tabular-nums leading-tight mt-0.5 truncate">
              {currencySymbol} {invoiceProfitSummary.totalProfit.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Save & Print Actions */}
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <ActionButton
            type="button"
            variant="secondary"
            onClick={() => handleSaveInvoice(true)}
            disabled={locked || isSavingInvoice}
            icon={<Printer className="h-3.5 w-3.5" />}
            title="Save & Print 80mm receipt (Ctrl+Shift+S)"
            className="h-9 px-3 text-xs font-semibold"
          >
            <span>Save & Print</span>
          </ActionButton>

          <ActionButton
            type="button"
            variant="primary"
            onClick={() => handleSaveInvoice(false)}
            disabled={locked || isSavingInvoice}
            icon={<FilePlus2 className="h-3.5 w-3.5" />}
            title="Save invoice (Ctrl+S)"
            className="h-9 px-3.5 text-xs font-bold shadow-sm"
          >
            <span>Save Invoice</span>
          </ActionButton>
        </div>
      </div>
    </div>
  );
};