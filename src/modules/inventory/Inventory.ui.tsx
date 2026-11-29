"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeftRight,
  Boxes,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Coins,
  Download,
  Filter,
  History,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ActionButton,
  DataTable,
  SearchBar,
  SearchSelectDropdown,
  SelectInput,
  TextInput,
  type DataTableColumn,
  type DropdownOption,
  type SelectOptionItem,
} from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";
import {
  ADJUSTMENT_MODE_OPTIONS,
  adjustItemStockWithUnits,
  appendAuditLogEntries,
  AUDIT_TYPE_OPTIONS,
  type AuditMovementFilter,
  blockNonPositiveNumericKeys,
  buildAuditLedgerCsv,
  buildInventoryCsv,
  calculateDoiMetrics,
  calculateInventorySummary,
  calculateItemStockValuation,
  calculateTurnoverMetrics,
  computeAdjustDeltaPreviewPcs,
  computePackPreviewPcs,
  computeTransferMaxFillUnits,
  computeTransferPreviewPcs,
  deleteInventoryItem,
  filterAuditLogEntries,
  filterInventoryItems,
  formatCleanNumber,
  formatHierarchicalStockLabel,
  formatItemNumber,
  getItemsFromSettings,
  getItemTotalStock,
  getItemUnitBreakdown,
  getNextAvailableItemNumber,
  getPerPieceCost,
  getUniqueInventoryCategories,
  importInventoryCsvText,
  type InventoryAdjustmentType,
  type InventoryAuditEntry,
  type InventoryItemRecord,
  type InventorySortDirection,
  type InventorySortField,
  type InventoryStockFilterMode,
  loadInitialAuditLogs,
  MASTER_UNIT_OPTIONS,
  resolveDefaultWarehouseIdFromSettings,
  returnOrderStockFromInvoice,
  type ReturnedOrderLineInput,
  sanitizeNonNegativeInput,
  saveAuditLogsToStorage,
  SORT_OPTIONS,
  SUB_UNIT_OPTIONS,
  transferItemStockBetweenWarehouses,
  upsertInventoryItem,
} from "./Inventory.logic";

export interface ReturnedInvoiceOrderEventPayload {
  invoice?: {
    id?: string;
    invoiceNumber?: string;
    customerId?: string;
    customerName?: string;
  };
  warehouseId?: string;
  items: ReturnedOrderLineInput[];
}

interface InventoryUiProps {
  settings: ErpSettingsState;
  items?: InventoryItemRecord[];
  selectedWarehouseId?: string;
  onItemsChange?: (nextItems: InventoryItemRecord[]) => void;
  onAuditLogsChange?: (nextLogs: InventoryAuditEntry[]) => void;
  onReturnOrderAndDeleteInvoice?: (
    payload: ReturnedInvoiceOrderEventPayload
  ) => void;
}

interface InventoryTableRow {
  item: InventoryItemRecord;
  itemNo: string;
  index: number;
}

type ActiveToolDrawer = "NONE" | "ADD_ITEM" | "ADJUST" | "TRANSFER" | "FILTER";
type ActiveMainTab = "CATALOG" | "AUDIT_LOG";

const INPUT_CLASS =
  "tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const PANEL_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-card-bg)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-card-radius)",
};

export const InventoryUi: React.FC<InventoryUiProps> = ({
  settings,
  items: externalItems,
  selectedWarehouseId = "ALL",
  onItemsChange,
  onAuditLogsChange,
  onReturnOrderAndDeleteInvoice,
}) => {
  const [localItems, setLocalItems] = useState<InventoryItemRecord[]>(() =>
    externalItems && externalItems.length > 0
      ? externalItems
      : getItemsFromSettings(settings)
  );

  const [auditLogs, setAuditLogs] = useState<InventoryAuditEntry[]>(() =>
    loadInitialAuditLogs(settings)
  );

  useEffect(() => {
    if (externalItems) {
      setLocalItems(externalItems);
    }
  }, [externalItems]);

  const persistAuditLogs = useCallback(
    (next: InventoryAuditEntry[]) => {
      setAuditLogs(next);
      onAuditLogsChange?.(next);
      saveAuditLogsToStorage(next);
    },
    [onAuditLogsChange]
  );

  const appendAuditLogs = useCallback(
    (entries?: InventoryAuditEntry[]) => {
      if (!entries || entries.length === 0) return;
      setAuditLogs((prev) => {
        const merged = appendAuditLogEntries(prev, entries);
        if (merged !== prev) {
          onAuditLogsChange?.(merged);
          saveAuditLogsToStorage(merged);
        }
        return merged;
      });
    },
    [onAuditLogsChange]
  );

  const items = externalItems ?? localItems;
  const locked = isPaidServiceLocked(settings);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  const warehouses = useMemo(() => {
    const list = Array.isArray(settings.warehouses) ? settings.warehouses : [];
    return list.filter((w) => w && w.isActive !== false);
  }, [settings.warehouses]);

  const warehouseOptions: SelectOptionItem[] = useMemo(() => {
    if (warehouses.length > 0) {
      return warehouses.map((w) => ({ value: w.id, label: w.name }));
    }
    return [{ value: "wh-main", label: "Main Warehouse" }];
  }, [warehouses]);

  const ledgerWarehouseOptions: SelectOptionItem[] = useMemo(
    () => [{ value: "ALL", label: "All Warehouses" }, ...warehouseOptions],
    [warehouseOptions]
  );

  const defaultWhId = useMemo(
    () => resolveDefaultWarehouseIdFromSettings(settings, selectedWarehouseId),
    [settings, selectedWarehouseId]
  );

  const commitItems = useCallback(
    (next: InventoryItemRecord[]) => {
      setLocalItems(next);
      onItemsChange?.(next);
    },
    [onItemsChange]
  );

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveMainTab>("CATALOG");
  const [activeDrawer, setActiveDrawer] = useState<ActiveToolDrawer>("NONE");
  const [editingItemId, setEditingItemId] = useState<string | undefined>(
    undefined
  );

  const [auditTypeFilter, setAuditTypeFilter] =
    useState<AuditMovementFilter>("ALL");
  const [auditWhFilter, setAuditWhFilter] = useState<string>("ALL");
  const [confirmClearAuditOpen, setConfirmClearAuditOpen] = useState(false);

  const [name, setName] = useState("");
  const [urduName, setUrduName] = useState("");
  const [category, setCategory] = useState("");
  const [barcode, setBarcode] = useState("");
  const [masterUnit, setMasterUnit] = useState("");
  const [subUnit, setSubUnit] = useState("");
  const [subUnitQty, setSubUnitQty] = useState("");
  const [innerQty, setInnerQty] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [reorderLevel, setReorderLevel] = useState("10");
  const [openingCartons, setOpeningCartons] = useState("");

  const [filterSearch, setFilterSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [stockFilter, setStockFilter] =
    useState<InventoryStockFilterMode>("ALL");
  const [sortOption, setSortOption] = useState("sku:asc");

  const [adjustSearch, setAdjustSearch] = useState("");
  const [adjustItemId, setAdjustItemId] = useState("");
  const [adjustDropdownOpen, setAdjustDropdownOpen] = useState(false);
  const [hoveredAdjustItemId, setHoveredAdjustItemId] = useState<string | null>(
    null
  );
  const [highlightedAdjustIndex, setHighlightedAdjustIndex] =
    useState<number>(-1);
  const adjustContainerRef = useRef<HTMLDivElement | null>(null);
  const adjustOptionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [adjustWhId, setAdjustWhId] = useState(defaultWhId);
  const [adjustMode, setAdjustMode] =
    useState<InventoryAdjustmentType>("STOCK_IN");
  const [adjustCartonDelta, setAdjustCartonDelta] = useState("");
  const [adjustSubUnitDelta, setAdjustSubUnitDelta] = useState("");
  const [adjustLoosePcsDelta, setAdjustLoosePcsDelta] = useState("");
  const [adjustExactCountPcs, setAdjustExactCountPcs] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [transferSearch, setTransferSearch] = useState("");
  const [transferItemId, setTransferItemId] = useState("");
  const [transferFromWhId, setTransferFromWhId] = useState(defaultWhId);
  const [transferToWhId, setTransferToWhId] = useState(() => {
    const second = warehouseOptions.find((w) => w.value !== defaultWhId);
    return second?.value || warehouseOptions[0]?.value || "wh-main";
  });
  const [transferCartons, setTransferCartons] = useState("");
  const [transferSubUnits, setTransferSubUnits] = useState("");
  const [transferLoosePcs, setTransferLoosePcs] = useState("");
  const [transferReason, setTransferReason] = useState("");

  const [inspectedItemId, setInspectedItemId] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<InventoryItemRecord | null>(null);

  const inspectedItem = useMemo(
    () => items.find((it) => it.id === inspectedItemId) || null,
    [items, inspectedItemId]
  );

  useEffect(() => {
    if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
      setAdjustWhId(selectedWarehouseId);
      setTransferFromWhId(selectedWarehouseId);
      if (transferToWhId === selectedWarehouseId) {
        const alt = warehouseOptions.find(
          (w) => w.value !== selectedWarehouseId
        );
        if (alt) setTransferToWhId(alt.value);
      }
    } else {
      if (!warehouseOptions.some((w) => w.value === adjustWhId)) {
        setAdjustWhId(defaultWhId);
      }
      if (!warehouseOptions.some((w) => w.value === transferFromWhId)) {
        setTransferFromWhId(defaultWhId);
      }
    }
  }, [
    selectedWarehouseId,
    warehouseOptions,
    adjustWhId,
    transferFromWhId,
    transferToWhId,
    defaultWhId,
  ]);

  useEffect(() => {
    if (!onReturnOrderAndDeleteInvoice) return;
    const handleReturnedInvoiceEvent = (event: Event) => {
      const customEvent = event as CustomEvent<ReturnedInvoiceOrderEventPayload>;
      const detail = customEvent.detail;
      if (!detail || !Array.isArray(detail.items) || detail.items.length === 0) {
        return;
      }
      const restored = returnOrderStockFromInvoice(
        settings,
        items,
        {
          invoiceNumber: detail.invoice?.invoiceNumber,
          warehouseId: detail.warehouseId,
          items: detail.items,
        },
        defaultWhId
      );
      if (restored.ok && restored.nextItems) {
        commitItems(restored.nextItems);
        appendAuditLogs(restored.auditEntries);
        onReturnOrderAndDeleteInvoice(detail);
        setFeedback({
          type: "success",
          message: `Restored ${formatCleanNumber(restored.addedPieces ?? 0)} pcs from returned invoice.`,
        });
      }
    };

    window.addEventListener(
      "sbt:return-invoice-stock",
      handleReturnedInvoiceEvent
    );
    return () =>
      window.removeEventListener(
        "sbt:return-invoice-stock",
        handleReturnedInvoiceEvent
      );
  }, [
    onReturnOrderAndDeleteInvoice,
    settings,
    items,
    defaultWhId,
    commitItems,
    appendAuditLogs,
  ]);

  useEffect(() => {
    if (!adjustDropdownOpen) {
      setHoveredAdjustItemId(null);
      setHighlightedAdjustIndex(-1);
      return;
    }

    setHighlightedAdjustIndex((prev) => (prev >= 0 ? prev : 0));

    const handlePointerOutside = (e: MouseEvent) => {
      if (
        adjustContainerRef.current &&
        !adjustContainerRef.current.contains(e.target as Node)
      ) {
        setAdjustDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setAdjustDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [adjustDropdownOpen]);

  useEffect(() => {
    if (
      adjustDropdownOpen &&
      highlightedAdjustIndex >= 0 &&
      adjustOptionRefs.current[highlightedAdjustIndex]
    ) {
      adjustOptionRefs.current[highlightedAdjustIndex]?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [adjustDropdownOpen, highlightedAdjustIndex]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3200);
    return () => clearTimeout(timer);
  }, [feedback]);

  const resetFormFields = useCallback(() => {
    setEditingItemId(undefined);
    setName("");
    setUrduName("");
    setCategory("");
    setBarcode("");
    setMasterUnit("");
    setSubUnit("");
    setSubUnitQty("");
    setInnerQty("");
    setCostPrice("");
    setReorderLevel("10");
    setOpeningCartons("");
  }, []);

  const resetAllFilters = () => {
    setFilterSearch("");
    setSelectedCategory("ALL");
    setStockFilter("ALL");
    setSortOption("sku:asc");
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = [];
    if (filterSearch.trim()) {
      chips.push({
        key: "search",
        label: `Search: "${filterSearch.trim()}"`,
        onClear: () => setFilterSearch(""),
      });
    }
    if (selectedCategory !== "ALL") {
      chips.push({
        key: "category",
        label: `Category: ${selectedCategory}`,
        onClear: () => setSelectedCategory("ALL"),
      });
    }
    if (stockFilter !== "ALL") {
      chips.push({
        key: "stock",
        label:
          stockFilter === "LOW" ? "Status: Low Stock" : "Status: Out of Stock",
        onClear: () => setStockFilter("ALL"),
      });
    }
    if (sortOption !== "sku:asc") {
      const sortLabel =
        SORT_OPTIONS.find((opt) => opt.value === sortOption)?.label ||
        sortOption;
      chips.push({
        key: "sort",
        label: sortLabel,
        onClear: () => setSortOption("sku:asc"),
      });
    }
    return chips;
  }, [filterSearch, selectedCategory, stockFilter, sortOption]);

  const activeFilterCount = activeFilterChips.length;

  const categoryOptions: SelectOptionItem[] = useMemo(() => {
    const unique = getUniqueInventoryCategories(items);
    return [
      { value: "ALL", label: "All Categories" },
      ...unique.map((cat) => ({ value: cat, label: cat })),
    ];
  }, [items]);

  const summary = useMemo(
    () => calculateInventorySummary(items, selectedWarehouseId),
    [items, selectedWarehouseId]
  );

  const doiMetrics = useMemo(
    () =>
      calculateDoiMetrics(auditLogs, selectedWarehouseId, summary.totalUnits),
    [auditLogs, selectedWarehouseId, summary.totalUnits]
  );

  const turnoverMetrics = useMemo(
    () =>
      calculateTurnoverMetrics(
        auditLogs,
        items,
        selectedWarehouseId,
        summary.totalStockValue
      ),
    [auditLogs, items, selectedWarehouseId, summary.totalStockValue]
  );

  const [sortBy, sortDir] = useMemo(() => {
    const [field, dir] = sortOption.split(":");
    return [
      (field || "sku") as InventorySortField,
      (dir || "asc") as InventorySortDirection,
    ];
  }, [sortOption]);

  const filteredItems = useMemo(
    () =>
      filterInventoryItems(items, {
        search: filterSearch,
        category: selectedCategory,
        stockFilter,
        selectedWarehouseId,
        sortBy,
        sortDir,
      }),
    [
      items,
      filterSearch,
      selectedCategory,
      stockFilter,
      selectedWarehouseId,
      sortBy,
      sortDir,
    ]
  );

  const filteredAuditLogs = useMemo(
    () =>
      filterAuditLogEntries(auditLogs, {
        type: auditTypeFilter,
        warehouseId: auditWhFilter,
      }),
    [auditLogs, auditTypeFilter, auditWhFilter]
  );

  const indexedItems = useMemo(
    () =>
      items
        .filter((item) => item && item.isActive !== false)
        .map((item, idx) => ({
          item,
          itemNo: item.sku || formatItemNumber(idx + 1),
        })),
    [items]
  );

  const transferItemOptions: DropdownOption[] = useMemo(
    () =>
      indexedItems.map(({ item, itemNo }) => ({
        value: item.id,
        code: itemNo,
        label: `${item.name} (${formatCleanNumber(getItemTotalStock(item, transferFromWhId))} pcs)`,
      })),
    [indexedItems, transferFromWhId]
  );

  const selectedTransferItem = useMemo(
    () => items.find((it) => it.id === transferItemId) || null,
    [items, transferItemId]
  );

  const transferSourceAvailablePcs = useMemo(() => {
    if (!selectedTransferItem) return 0;
    return Math.max(
      0,
      getItemTotalStock(selectedTransferItem, transferFromWhId)
    );
  }, [selectedTransferItem, transferFromWhId]);

  const transferPackHint = useMemo(() => {
    if (!selectedTransferItem) return "";
    const b = getItemUnitBreakdown(selectedTransferItem, 0);
    if (b.totalPcsPerMaster > 0) {
      return `1 ${b.masterUnitLabel || "Master"} = ${b.subUnitQtyPerMaster} ${b.subUnitLabel || "Sub"} (${b.totalPcsPerMaster} pcs)`;
    }
    if (b.innerPcsPerSubUnit > 0) {
      return `1 ${b.subUnitLabel || "Sub"} = ${b.innerPcsPerSubUnit} pcs`;
    }
    return `Base unit: ${selectedTransferItem.unit || "pcs"}`;
  }, [selectedTransferItem]);

  const previewTransferPcs = useMemo(
    () =>
      computeTransferPreviewPcs(
        selectedTransferItem,
        transferCartons,
        transferSubUnits,
        transferLoosePcs
      ),
    [
      selectedTransferItem,
      transferCartons,
      transferSubUnits,
      transferLoosePcs,
    ]
  );

  const handleFillMaxTransferStock = () => {
    if (!selectedTransferItem || transferSourceAvailablePcs <= 0) return;
    const filled = computeTransferMaxFillUnits(
      selectedTransferItem,
      transferSourceAvailablePcs
    );
    setTransferCartons(filled.cartons);
    setTransferSubUnits(filled.subUnits);
    setTransferLoosePcs(filled.loosePcs);
  };

  const inventoryTableRows: InventoryTableRow[] = useMemo(
    () =>
      filteredItems.map((item, index) => ({
        item,
        itemNo: item.sku || formatItemNumber(index + 1),
        index,
      })),
    [filteredItems]
  );

  const matchingAdjustItems = useMemo(() => {
    const q = adjustSearch.trim().toLowerCase();
    if (!q) return indexedItems;
    return indexedItems.filter(
      ({ item, itemNo }) =>
        item.name.toLowerCase().includes(q) ||
        itemNo.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        (item.barcode || "").toLowerCase().includes(q) ||
        (item.urduName || "").toLowerCase().includes(q)
    );
  }, [indexedItems, adjustSearch]);

  const selectedAdjustItem = useMemo(
    () => items.find((it) => it.id === adjustItemId) || null,
    [items, adjustItemId]
  );

  const previewPackPcs = useMemo(
    () => computePackPreviewPcs(subUnitQty, innerQty),
    [subUnitQty, innerQty]
  );

  const previewAdjustDeltaPcs = useMemo(
    () =>
      computeAdjustDeltaPreviewPcs({
        item: selectedAdjustItem,
        warehouseId: adjustWhId,
        mode: adjustMode,
        exactCountPcsRaw: adjustExactCountPcs,
        cartonDeltaRaw: adjustCartonDelta,
        subUnitDeltaRaw: adjustSubUnitDelta,
        loosePcsDeltaRaw: adjustLoosePcsDelta,
      }),
    [
      selectedAdjustItem,
      adjustWhId,
      adjustMode,
      adjustExactCountPcs,
      adjustCartonDelta,
      adjustSubUnitDelta,
      adjustLoosePcsDelta,
    ]
  );

  const handleAdjustSearchChange = (val: string) => {
    setAdjustSearch(val);
    setAdjustDropdownOpen(true);
    setHighlightedAdjustIndex(0);

    const trimmed = val.trim().toLowerCase();
    if (!trimmed) {
      setAdjustItemId("");
      return;
    }

    const exactMatch = indexedItems.find(
      ({ item, itemNo }) =>
        itemNo.toLowerCase() === trimmed ||
        item.sku.toLowerCase() === trimmed ||
        (item.barcode || "").toLowerCase() === trimmed ||
        item.name.toLowerCase() === trimmed ||
        `${itemNo} - ${item.name}`.toLowerCase() === trimmed ||
        `${item.sku} - ${item.name}`.toLowerCase() === trimmed
    );

    if (exactMatch) {
      setAdjustItemId(exactMatch.item.id);
    } else if (matchingAdjustItems.length === 1) {
      setAdjustItemId(matchingAdjustItems[0].item.id);
    } else {
      setAdjustItemId("");
    }
  };

  const handleSelectAdjustItem = (item: InventoryItemRecord, itemNo: string) => {
    setAdjustItemId(item.id);
    setAdjustSearch(`${itemNo} - ${item.name}`);
    setAdjustDropdownOpen(false);
  };

  const toggleDrawer = (target: ActiveToolDrawer) => {
    if (target === "ADD_ITEM") {
      if (activeDrawer === "ADD_ITEM") {
        setActiveDrawer("NONE");
        resetFormFields();
        return;
      }
      if (locked) {
        setFeedback({
          type: "error",
          message:
            settings.paidService?.expiredBlockMessage ||
            "Paid service is locked. Upgrade subscription to add items.",
        });
        return;
      }
      resetFormFields();
    }
    setActiveTab("CATALOG");
    setActiveDrawer((prev) => (prev === target ? "NONE" : target));
    setFeedback(null);
  };

  const handleBeginEditItem = useCallback(
    (item: InventoryItemRecord) => {
      if (locked) {
        setFeedback({
          type: "error",
          message:
            settings.paidService?.expiredBlockMessage ||
            "Paid service is locked. Upgrade subscription to edit items.",
        });
        return;
      }
      setEditingItemId(item.id);
      setName(item.name || "");
      setUrduName(item.urduName || "");
      setCategory(item.category || "");
      setBarcode(item.barcode || "");
      setMasterUnit(item.masterUnit || "");
      setSubUnit(item.subUnit || item.packType || "");
      setSubUnitQty(item.subUnitQty ? String(item.subUnitQty) : "");
      setInnerQty(item.innerQty ? String(item.innerQty) : "");
      setCostPrice(item.costPrice ? String(item.costPrice) : "");
      setReorderLevel(
        item.reorderLevel !== undefined ? String(item.reorderLevel) : "10"
      );
      setOpeningCartons("");
      setActiveTab("CATALOG");
      setActiveDrawer("ADD_ITEM");
      setFeedback(null);
    },
    [locked, settings.paidService?.expiredBlockMessage]
  );

  const handleSaveItem = () => {
    const existingItem = items.find((i) => i.id === editingItemId);
    const sku = existingItem?.sku || getNextAvailableItemNumber(items);
    const wasEditing = Boolean(editingItemId);
    const parsedOpeningCartons = Math.max(0, Number(openingCartons || 0) || 0);

    const res = upsertInventoryItem(settings, items, {
      id: editingItemId,
      sku,
      barcode: barcode.trim(),
      name: name.trim(),
      urduName: urduName.trim(),
      category: category.trim(),
      unit: "pcs",
      packType: subUnit.trim(),
      masterUnit: masterUnit.trim(),
      subUnit: subUnit.trim(),
      subUnitQty: Number(subUnitQty),
      innerQty: Number(innerQty),
      costPrice: Number(costPrice),
      salePrice: existingItem?.salePrice ?? 0,
      reorderLevel: Math.max(0, Number(reorderLevel || 0) || 0),
      warehouseId: adjustWhId || defaultWhId,
      initialQty: wasEditing ? 0 : parsedOpeningCartons,
      initialQtyUnitMode: "pack",
    });

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Could not save item.",
      });
      return;
    }

    resetAllFilters();
    commitItems(res.nextItems);
    appendAuditLogs(res.auditEntries);
    resetFormFields();
    setActiveDrawer("NONE");
    setFeedback({
      type: "success",
      message: wasEditing
        ? "Item updated successfully."
        : "New item added to catalog.",
    });
  };

  const handleApplyAdjust = () => {
    const resolvedItem =
      items.find((it) => it.id === adjustItemId) ||
      (adjustDropdownOpen && highlightedAdjustIndex >= 0
        ? matchingAdjustItems[highlightedAdjustIndex]?.item
        : undefined) ||
      matchingAdjustItems[0]?.item;

    if (!resolvedItem) {
      setFeedback({
        type: "error",
        message: "Search and select a valid item first.",
      });
      return;
    }

    const res = adjustItemStockWithUnits(settings, items, {
      itemId: resolvedItem.id,
      warehouseId: adjustWhId || defaultWhId,
      adjustmentType: adjustMode,
      cartonQty: Number(adjustCartonDelta || 0),
      subUnitQty: Number(adjustSubUnitDelta || 0),
      loosePcsQty: Number(adjustLoosePcsDelta || 0),
      exactCountPcs:
        adjustExactCountPcs.trim() === ""
          ? undefined
          : Number(adjustExactCountPcs),
      reason: adjustReason.trim(),
    });

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Stock update failed.",
      });
      return;
    }

    commitItems(res.nextItems);
    appendAuditLogs(res.auditEntries);
    setAdjustCartonDelta("");
    setAdjustSubUnitDelta("");
    setAdjustLoosePcsDelta("");
    setAdjustExactCountPcs("");
    setAdjustReason("");
    setAdjustDropdownOpen(false);

    const delta = res.addedPieces ?? 0;
    setFeedback({
      type: "success",
      message:
        delta >= 0
          ? `Stock updated: +${formatCleanNumber(delta)} pcs.`
          : `Stock updated: ${formatCleanNumber(delta)} pcs.`,
    });
  };

  const handleApplyTransfer = () => {
    const trimmed = transferSearch.trim().toLowerCase();
    const matchedFromSearch =
      !transferItemId && trimmed
        ? indexedItems.find(
            ({ item, itemNo }) =>
              itemNo.toLowerCase() === trimmed ||
              item.sku.toLowerCase() === trimmed ||
              (item.barcode || "").toLowerCase() === trimmed ||
              item.name.toLowerCase().includes(trimmed)
          )?.item
        : undefined;

    const resolvedTransferId = transferItemId || matchedFromSearch?.id || "";

    if (!resolvedTransferId) {
      setFeedback({
        type: "error",
        message: "Select an item to transfer.",
      });
      return;
    }

    const res = transferItemStockBetweenWarehouses(settings, items, {
      itemId: resolvedTransferId,
      fromWarehouseId: transferFromWhId,
      toWarehouseId: transferToWhId,
      cartonQty: Number(transferCartons || 0),
      subUnitQty: Number(transferSubUnits || 0),
      loosePcsQty: Number(transferLoosePcs || 0),
      reason: transferReason.trim(),
    });

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Warehouse transfer failed.",
      });
      return;
    }

    commitItems(res.nextItems);
    appendAuditLogs(res.auditEntries);
    setTransferCartons("");
    setTransferSubUnits("");
    setTransferLoosePcs("");
    setTransferReason("");
    setFeedback({
      type: "success",
      message: `Transferred ${formatCleanNumber(res.addedPieces ?? 0)} pcs successfully.`,
    });
  };

  const handleClearAuditLog = () => {
    persistAuditLogs([]);
    setConfirmClearAuditOpen(false);
    setFeedback({
      type: "success",
      message: "Stock ledger history cleared.",
    });
  };

  const triggerCsvDownload = (csv: string, fileName: string) => {
    if (typeof window === "undefined") return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (activeTab === "AUDIT_LOG") {
      if (filteredAuditLogs.length === 0) {
        setFeedback({
          type: "error",
          message: "No audit movements available to export.",
        });
        return;
      }
      triggerCsvDownload(
        buildAuditLedgerCsv(filteredAuditLogs),
        `inventory-ledger-${new Date().toISOString().slice(0, 10)}.csv`
      );
      setFeedback({
        type: "success",
        message: `Exported ${filteredAuditLogs.length} ledger movements to CSV.`,
      });
      return;
    }

    if (filteredItems.length === 0) {
      setFeedback({
        type: "error",
        message: "No inventory records available to export.",
      });
      return;
    }
    triggerCsvDownload(
      buildInventoryCsv(filteredItems, settings, selectedWarehouseId),
      `inventory-report-${new Date().toISOString().slice(0, 10)}.csv`
    );
    setFeedback({
      type: "success",
      message: `Exported ${filteredItems.length} items to CSV.`,
    });
  };

  const handleImportCsvFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const imported = importInventoryCsvText({
        csvText: text,
        fileName: file.name,
        settings,
        items,
        selectedWarehouseId,
        defaultWarehouseId: defaultWhId,
      });

      if (!imported.ok || !imported.nextItems) {
        setFeedback({
          type: "error",
          message: imported.error || "Failed to import CSV file.",
        });
        return;
      }

      resetAllFilters();
      commitItems(imported.nextItems);
      if (imported.appendedLogs?.length) {
        appendAuditLogs(imported.appendedLogs);
      }

      setFeedback({
        type: "success",
        message:
          imported.skippedCount > 0
            ? `Imported ${imported.importedCount} items from CSV (${imported.skippedCount} rows skipped).`
            : `Imported ${imported.importedCount} items & stock from CSV.`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Failed to read CSV file. Please check file format.",
      });
    }
  };

  const requestDeleteItem = useCallback(
    (item: InventoryItemRecord) => {
      if (locked) {
        setFeedback({
          type: "error",
          message:
            settings.paidService?.expiredBlockMessage ||
            "Paid service is locked. Upgrade subscription to delete items.",
        });
        return;
      }
      setPendingDeleteItem(item);
    },
    [locked, settings.paidService?.expiredBlockMessage]
  );

  const confirmDeleteItem = () => {
    if (!pendingDeleteItem) return;
    const target = pendingDeleteItem;
    const res = deleteInventoryItem(settings, items, target.id);

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Could not delete item.",
      });
      return;
    }

    commitItems(res.nextItems);
    appendAuditLogs(res.auditEntries);

    if (inspectedItemId === target.id) setInspectedItemId(null);
    if (editingItemId === target.id) {
      resetFormFields();
      setActiveDrawer("NONE");
    }
    if (adjustItemId === target.id) {
      setAdjustItemId("");
      setAdjustSearch("");
    }
    if (transferItemId === target.id) {
      setTransferItemId("");
      setTransferSearch("");
    }

    setPendingDeleteItem(null);
    setFeedback({
      type: "success",
      message: `Deleted "${target.name}".`,
    });
  };

  const inventoryColumns: DataTableColumn<InventoryTableRow>[] = useMemo(
    () => [
      {
        key: "itemNo",
        header: "No",
        align: "center",
        widthClass: "w-14",
        render: ({ itemNo, item }) => (
          <div className="leading-tight whitespace-nowrap">
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="font-mono font-semibold text-xs"
            >
              {itemNo}
            </div>
            {item.barcode && (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-mono opacity-75"
              >
                {item.barcode}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "name",
        header: "Item & Pack Specs",
        align: "center",
        render: ({ item }) => {
          const b = getItemUnitBreakdown(item, 0);
          return (
            <div className="leading-tight">
              <div className="font-semibold text-xs">{item.name}</div>
              {b.totalPcsPerMaster > 0 && (
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] mt-0.5 whitespace-nowrap"
                >
                  1 {b.masterUnitLabel || "Master"} = {b.subUnitQtyPerMaster}{" "}
                  {b.subUnitLabel || "Sub"} ({b.totalPcsPerMaster} pcs)
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "urduName",
        header: "Urdu Name",
        align: "center",
        widthClass: "w-24",
        render: ({ item }) => (
          <span
            dir="rtl"
            className="font-urdu text-[15px] leading-relaxed inline-block whitespace-nowrap"
          >
            {item.urduName || "—"}
          </span>
        ),
      },
      {
        key: "category",
        header: "Category",
        align: "center",
        widthClass: "w-24",
        render: ({ item }) => (
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="font-medium text-xs whitespace-nowrap"
          >
            {item.category || "—"}
          </span>
        ),
      },
      {
        key: "carton",
        header: "Carton",
        align: "center",
        widthClass: "w-20",
        render: ({ item }) => {
          const totalPcs = getItemTotalStock(item, selectedWarehouseId);
          const breakdown = getItemUnitBreakdown(item, totalPcs);
          return (
            <div
              className={`leading-tight whitespace-nowrap ${
                breakdown.masterUnitsInStock <= 0 ? "opacity-60" : ""
              }`}
            >
              <div className="font-semibold text-xs">
                {formatCleanNumber(breakdown.masterUnitsInStock)}
              </div>
              {breakdown.masterUnitLabel && (
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px]"
                >
                  {breakdown.masterUnitLabel}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "subUnit",
        header: "Sub Unit",
        align: "center",
        widthClass: "w-20",
        render: ({ item }) => {
          const totalPcs = getItemTotalStock(item, selectedWarehouseId);
          const breakdown = getItemUnitBreakdown(item, totalPcs);
          return (
            <div
              className={`leading-tight whitespace-nowrap ${
                breakdown.subUnitsInStock <= 0 ? "opacity-60" : ""
              }`}
            >
              <div className="font-semibold text-xs">
                {formatCleanNumber(breakdown.subUnitsInStock)}
              </div>
              {breakdown.subUnitLabel && (
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px]"
                >
                  {breakdown.subUnitLabel}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "cost",
        header: "Sub Unit Cost",
        align: "center",
        widthClass: "w-28",
        render: ({ item }) => {
          const perPc = getPerPieceCost(item);
          return (
            <div className="leading-tight whitespace-nowrap">
              <div className="font-semibold text-xs tabular-nums">
                {(item.costPrice || 0).toLocaleString()} PKR
              </div>
              {perPc > 0 && (item.innerQty || 0) > 0 && (
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[10px] tabular-nums"
                >
                  {formatCleanNumber(perPc)} / pc
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "totalPcs",
        header: "Total Pcs",
        align: "center",
        widthClass: "w-20",
        render: ({ item }) => {
          const totalPcs = getItemTotalStock(item, selectedWarehouseId);
          const isLow = totalPcs > 0 && totalPcs <= (item.reorderLevel || 0);
          const isOut = totalPcs <= 0;

          return (
            <span
              style={{
                color: isOut
                  ? "var(--sbt-danger)"
                  : isLow
                    ? "var(--sbt-warning, var(--sbt-text-main))"
                    : "var(--sbt-primary)",
              }}
              className="font-bold text-xs tabular-nums whitespace-nowrap"
            >
              {formatCleanNumber(totalPcs)}
            </span>
          );
        },
      },
      {
        key: "status",
        header: "Status",
        align: "center",
        widthClass: "w-20",
        render: ({ item }) => {
          const totalPcs = getItemTotalStock(item, selectedWarehouseId);
          const isLow = totalPcs > 0 && totalPcs <= (item.reorderLevel || 0);
          const isOut = totalPcs <= 0;

          return (
            <span
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                color: isOut
                  ? "var(--sbt-danger)"
                  : isLow
                    ? "var(--sbt-warning, var(--sbt-text-main))"
                    : "var(--sbt-primary)",
                border: "1px solid var(--sbt-border)",
              }}
              className="px-2 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wide whitespace-nowrap"
            >
              {isOut ? "Out" : isLow ? "Low" : "In Stock"}
            </span>
          );
        },
      },
      {
        key: "stockAmount",
        header: "Stock Amount",
        align: "center",
        widthClass: "w-28",
        render: ({ item }) => {
          const totalPcs = getItemTotalStock(item, selectedWarehouseId);
          const valuation = calculateItemStockValuation(item, totalPcs);
          return (
            <div className="font-bold text-xs tabular-nums leading-tight whitespace-nowrap">
              {valuation.toLocaleString()}{" "}
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-normal"
              >
                PKR
              </span>
            </div>
          );
        },
      },
      {
        key: "actions",
        header: "Actions",
        align: "center",
        widthClass: "w-20",
        render: ({ item }) => (
          <div
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <button
              type="button"
              title="Edit Item"
              disabled={locked}
              onClick={() => handleBeginEditItem(item)}
              style={{ color: "var(--sbt-primary)" }}
              className="p-1 rounded hover:opacity-80 disabled:opacity-35 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Delete Item"
              disabled={locked}
              onClick={() => requestDeleteItem(item)}
              style={{ color: "var(--sbt-danger)" }}
              className="p-1 rounded hover:opacity-80 disabled:opacity-35 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      },
    ],
    [selectedWarehouseId, locked, handleBeginEditItem, requestDeleteItem]
  );

  const auditColumns: DataTableColumn<InventoryAuditEntry>[] = useMemo(
    () => [
      {
        key: "timestamp",
        header: "Date & Time",
        align: "center",
        render: (entry) => (
          <span
            style={{ color: "var(--sbt-text-muted)" }}
            className="font-mono text-[11px]"
          >
            {new Date(entry.timestamp).toLocaleString()}
          </span>
        ),
      },
      {
        key: "item",
        header: "Item",
        align: "center",
        render: (entry) => (
          <span className="font-semibold text-xs">
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="font-mono mr-1.5"
            >
              {entry.sku}
            </span>
            {entry.itemName}
          </span>
        ),
      },
      {
        key: "warehouse",
        header: "Warehouse",
        align: "center",
        render: (entry) => <span className="text-xs">{entry.warehouseName}</span>,
      },
      {
        key: "type",
        header: "Movement Type",
        align: "center",
        render: (entry) => (
          <span
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              border: "1px solid var(--sbt-border)",
              color:
                entry.type === "ITEM_DELETED" || entry.deltaPcs < 0
                  ? "var(--sbt-danger)"
                  : "var(--sbt-primary)",
            }}
            className="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
          >
            {entry.type.replace("_", " ")}
          </span>
        ),
      },
      {
        key: "delta",
        header: "Qty Change (Pcs)",
        align: "center",
        render: (entry) => (
          <span
            style={{
              color:
                entry.deltaPcs < 0
                  ? "var(--sbt-danger)"
                  : entry.deltaPcs > 0
                    ? "var(--sbt-primary)"
                    : "var(--sbt-text-muted)",
            }}
            className="font-bold text-xs"
          >
            {entry.deltaPcs > 0
              ? `+${formatCleanNumber(entry.deltaPcs)}`
              : formatCleanNumber(entry.deltaPcs)}
          </span>
        ),
      },
      {
        key: "balance",
        header: "Balance After",
        align: "center",
        render: (entry) => (
          <span className="font-semibold text-xs">
            {formatCleanNumber(entry.balanceAfterPcs)} pcs
          </span>
        ),
      },
      {
        key: "reason",
        header: "Reference / Note",
        align: "center",
        render: (entry) => (
          <span style={{ color: "var(--sbt-text-muted)" }} className="text-xs">
            {entry.reason}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="w-full flex flex-col gap-2.5 relative"
    >
      {/* Hidden CSV File Input */}
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleImportCsvFile}
        className="hidden"
      />

      {/* Clear Stock Ledger Confirmation Modal */}
      {confirmClearAuditOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            style={PANEL_STYLE}
            className="w-full max-w-sm p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              <Trash2
                style={{ color: "var(--sbt-danger)" }}
                className="h-4 w-4 shrink-0"
              />
              <span>Clear Stock Ledger</span>
            </div>
            <p
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs leading-relaxed"
            >
              This will permanently remove all{" "}
              <span
                style={{ color: "var(--sbt-text-main)" }}
                className="font-semibold"
              >
                {auditLogs.length}
              </span>{" "}
              recorded stock movement entries from this browser.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <ActionButton
                variant="secondary"
                onClick={() => setConfirmClearAuditOpen(false)}
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant="danger"
                onClick={handleClearAuditLog}
                style={{
                  backgroundColor: "var(--sbt-danger)",
                  color: "#ffffff",
                }}
              >
                Clear All
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Multi-Warehouse Stock Breakdown Inspector Modal */}
      {inspectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            style={PANEL_STYLE}
            className="w-full max-w-lg p-4 space-y-3.5 shadow-xl"
          >
            <div
              style={{ borderBottom: "1px solid var(--sbt-border)" }}
              className="flex items-center justify-between pb-2.5"
            >
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  <span
                    style={{ color: "var(--sbt-primary)" }}
                    className="font-mono"
                  >
                    {inspectedItem.sku}
                  </span>
                  <span>{inspectedItem.name}</span>
                </div>
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[11px] mt-0.5"
                >
                  {inspectedItem.category} · Reorder Alert at{" "}
                  {inspectedItem.reorderLevel} pcs · Sub Unit Cost{" "}
                  {(inspectedItem.costPrice || 0).toLocaleString()} PKR
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedItemId(null)}
                style={{ color: "var(--sbt-text-muted)" }}
                className="p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-bold uppercase tracking-wider"
              >
                Warehouse-Wise Stock Distribution
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {warehouseOptions.map((wh) => {
                  const whPcs = getItemTotalStock(inspectedItem, wh.value);
                  const hierarchical = formatHierarchicalStockLabel(
                    inspectedItem,
                    whPcs
                  );
                  const whVal = calculateItemStockValuation(
                    inspectedItem,
                    whPcs
                  );
                  return (
                    <div
                      key={wh.value}
                      style={{
                        backgroundColor: "var(--sbt-subtle-bg)",
                        border: "1px solid var(--sbt-border)",
                        borderRadius: "var(--sbt-input-radius)",
                      }}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{wh.label}</div>
                        <div
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="text-[11px]"
                        >
                          {hierarchical}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div
                          style={{ color: "var(--sbt-primary)" }}
                          className="font-bold"
                        >
                          {formatCleanNumber(whPcs)} pcs
                        </div>
                        <div
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="text-[10px]"
                        >
                          {whVal.toLocaleString()} PKR
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <ActionButton
                variant="secondary"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => {
                  const target = inspectedItem;
                  setInspectedItemId(null);
                  handleBeginEditItem(target);
                }}
              >
                Edit Item
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => setInspectedItemId(null)}
              >
                Done
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Pop-up */}
      {pendingDeleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div
            style={PANEL_STYLE}
            className="w-full max-w-sm p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Trash2
                  style={{ color: "var(--sbt-danger)" }}
                  className="h-4 w-4 shrink-0"
                />
                <span>Confirm Delete</span>
              </div>
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-mono"
              >
                {pendingDeleteItem.sku}
              </span>
            </div>

            <p
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs leading-relaxed"
            >
              Are you sure you want to delete{" "}
              <span
                style={{ color: "var(--sbt-text-main)" }}
                className="font-semibold"
              >
                {pendingDeleteItem.name}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <ActionButton
                variant="secondary"
                onClick={() => setPendingDeleteItem(null)}
              >
                Cancel
              </ActionButton>
              <ActionButton
                variant="danger"
                onClick={confirmDeleteItem}
                style={{
                  backgroundColor: "var(--sbt-danger)",
                  color: "#ffffff",
                }}
              >
                Confirm Delete
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Lock Notice */}
      {locked && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium shrink-0"
        >
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Inventory actions are locked because paid service is inactive."}
          </span>
        </div>
      )}

      {/* Auto-Dismissing Feedback Banner */}
      {feedback && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: `1px solid ${
              feedback.type === "error"
                ? "var(--sbt-danger)"
                : "var(--sbt-primary)"
            }`,
            color:
              feedback.type === "error"
                ? "var(--sbt-danger)"
                : "var(--sbt-text-main)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium shrink-0"
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <Check
              style={{ color: "var(--sbt-primary)" }}
              className="h-4 w-4 shrink-0"
            />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Enterprise KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 shrink-0">
        <div style={PANEL_STYLE} className="p-2.5">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Days of Inventory (DOI)</span>
            <Clock
              style={{ color: "var(--sbt-primary)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-0.5 flex items-baseline gap-2">
            <span>{doiMetrics.formattedDays}</span>
            {doiMetrics.dailyBurnRate > 0 && (
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-normal"
              >
                ({formatCleanNumber(Math.round(doiMetrics.dailyBurnRate * 10) / 10)} pcs/d · {doiMetrics.spanDays}d)
              </span>
            )}
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-2.5">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Inventory Turnover</span>
            <RefreshCw
              style={{ color: "var(--sbt-primary)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-0.5 flex items-baseline gap-2">
            <span>{turnoverMetrics.formattedRatio}</span>
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[11px] font-normal"
            >
              ({formatCleanNumber(turnoverMetrics.outboundPcs)} pcs out)
            </span>
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-2.5">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Total On-Hand Stock</span>
            <Boxes
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-0.5">
            <span>{formatCleanNumber(summary.totalUnits)} pcs</span>
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-2.5">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Stock Valuation (Cost)</span>
            <Coins
              style={{ color: "var(--sbt-primary)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-0.5">
            {summary.totalStockValue.toLocaleString()}{" "}
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[11px] font-normal"
            >
              PKR
            </span>
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-2.5">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Low / Out of Stock</span>
            <AlertTriangle
              style={{ color: "var(--sbt-danger)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-0.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("CATALOG");
                setStockFilter((prev) => (prev === "LOW" ? "ALL" : "LOW"));
              }}
              style={{
                textDecoration: stockFilter === "LOW" ? "underline" : "none",
              }}
              className="cursor-pointer hover:underline"
            >
              {summary.lowStockCount} Low
            </button>
            <span style={{ color: "var(--sbt-text-muted)" }}>/</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab("CATALOG");
                setStockFilter((prev) => (prev === "OUT" ? "ALL" : "OUT"));
              }}
              style={{
                color: "var(--sbt-danger)",
                textDecoration: stockFilter === "OUT" ? "underline" : "none",
              }}
              className="cursor-pointer hover:underline"
            >
              {summary.outOfStockCount} Out
            </button>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ActionButton
            variant={activeTab === "CATALOG" ? "primary" : "secondary"}
            icon={<ClipboardList className="h-3.5 w-3.5" />}
            onClick={() => setActiveTab("CATALOG")}
          >
            Stock Catalog ({filteredItems.length})
          </ActionButton>

          <ActionButton
            variant={activeTab === "AUDIT_LOG" ? "primary" : "secondary"}
            icon={<History className="h-3.5 w-3.5" />}
            onClick={() => {
              setActiveDrawer("NONE");
              setActiveTab("AUDIT_LOG");
            }}
          >
            Stock Ledger ({filteredAuditLogs.length})
          </ActionButton>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton
            variant={activeDrawer === "ADJUST" ? "primary" : "secondary"}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => toggleDrawer("ADJUST")}
          >
            Stock In / Out
          </ActionButton>

          <ActionButton
            variant={activeDrawer === "TRANSFER" ? "primary" : "secondary"}
            icon={<ArrowLeftRight className="h-3.5 w-3.5" />}
            onClick={() => toggleDrawer("TRANSFER")}
          >
            Transfer
          </ActionButton>

          <ActionButton
            variant={
              activeDrawer === "FILTER" || activeFilterCount > 0
                ? "primary"
                : "secondary"
            }
            icon={<Filter className="h-3.5 w-3.5" />}
            onClick={() => toggleDrawer("FILTER")}
          >
            Filter & Sort
            {activeFilterCount > 0 && (
              <span className="ml-0.5 px-1.5 rounded text-[10px] font-bold bg-black/20">
                {activeFilterCount}
              </span>
            )}
          </ActionButton>

          <ActionButton
            variant="secondary"
            icon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            CSV
          </ActionButton>

          <ActionButton
            variant="secondary"
            icon={<Upload className="h-3.5 w-3.5" />}
            disabled={locked}
            onClick={() => csvFileInputRef.current?.click()}
          >
            Upload CSV
          </ActionButton>

          <ActionButton
            variant={activeDrawer === "ADD_ITEM" ? "primary" : "secondary"}
            icon={<Plus className="h-3.5 w-3.5" />}
            disabled={locked}
            onClick={() => toggleDrawer("ADD_ITEM")}
          >
            Add Item
          </ActionButton>
        </div>
      </div>

      {/* Active Filter Chips Strip */}
      {activeTab === "CATALOG" && activeFilterChips.length > 0 && (
        <div
          style={PANEL_STYLE}
          className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-[11px] font-medium mr-0.5"
            >
              Active filters:
            </span>
            {activeFilterChips.map((chip) => (
              <span
                key={chip.key}
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  border: "1px solid var(--sbt-border)",
                  color: "var(--sbt-text-main)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium"
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  aria-label={`Remove ${chip.label}`}
                  onClick={chip.onClear}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={resetAllFilters}
            style={{ color: "var(--sbt-primary)" }}
            className="text-[11px] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear all</span>
          </button>
        </div>
      )}

      {/* Add / Edit Item Panel */}
      {activeDrawer === "ADD_ITEM" && (
        <div style={PANEL_STYLE} className="p-3.5 space-y-3 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold tracking-wide uppercase">
                {editingItemId ? "Edit Item Master" : "New Item Master"}
              </span>
              {previewPackPcs > 0 && (
                <span
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-medium tabular-nums"
                >
                  1 {masterUnit || "Master"} = {subUnitQty} {subUnit || "Sub"} (
                  {previewPackPcs.toLocaleString()} Pcs)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveDrawer("NONE");
                resetFormFields();
              }}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <TextInput
              compactLabel
              label="Item Name *"
              type="text"
              required
              placeholder="Item Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <TextInput
              compactLabel
              label="Urdu Name *"
              type="text"
              dir="rtl"
              required
              placeholder="اردو نام"
              value={urduName}
              onChange={(e) => setUrduName(e.target.value)}
            />

            <TextInput
              compactLabel
              label="Category *"
              type="text"
              required
              placeholder="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />

            <TextInput
              compactLabel
              label="Barcode / Code (Optional)"
              type="text"
              placeholder="Scan or type barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
            />

            <TextInput
              compactLabel
              label="Reorder Alert (Pcs)"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="10"
              value={reorderLevel}
              onKeyDown={(e) => blockNonPositiveNumericKeys(e, false)}
              onChange={(e) =>
                setReorderLevel(sanitizeNonNegativeInput(e.target.value, false))
              }
              className={INPUT_CLASS}
            />

            <SelectInput
              compactLabel
              label="Master Unit *"
              aria-label="Master Unit"
              placeholder="Master Unit"
              value={masterUnit}
              options={MASTER_UNIT_OPTIONS}
              onChange={(e) => setMasterUnit(e.target.value)}
            />

            <SelectInput
              compactLabel
              label="Sub Unit *"
              aria-label="Sub Unit"
              placeholder="Sub Unit"
              value={subUnit}
              options={SUB_UNIT_OPTIONS}
              onChange={(e) => setSubUnit(e.target.value)}
            />

            <TextInput
              compactLabel
              label="Sub Unit Qty *"
              type="number"
              inputMode="numeric"
              min={1}
              required
              placeholder="Sub Unit Qty"
              value={subUnitQty}
              onKeyDown={(e) => blockNonPositiveNumericKeys(e, false)}
              onChange={(e) =>
                setSubUnitQty(sanitizeNonNegativeInput(e.target.value, false))
              }
              className={INPUT_CLASS}
            />

            <TextInput
              compactLabel
              label="Inner Qty (Pcs) *"
              type="number"
              inputMode="numeric"
              min={1}
              required
              placeholder="Inner Qty"
              value={innerQty}
              onKeyDown={(e) => blockNonPositiveNumericKeys(e, false)}
              onChange={(e) =>
                setInnerQty(sanitizeNonNegativeInput(e.target.value, false))
              }
              className={INPUT_CLASS}
            />

            <TextInput
              compactLabel
              label="Sub Unit Cost (PKR) *"
              type="number"
              inputMode="decimal"
              min={1}
              required
              placeholder="Sub Unit Cost"
              value={costPrice}
              onKeyDown={(e) => blockNonPositiveNumericKeys(e, true)}
              onChange={(e) =>
                setCostPrice(sanitizeNonNegativeInput(e.target.value, true))
              }
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {!editingItemId ? (
              <div className="flex items-center gap-2">
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[11px] font-medium"
                >
                  Opening Cartons (Optional):
                </span>
                <TextInput
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  value={openingCartons}
                  onKeyDown={(e) => blockNonPositiveNumericKeys(e, false)}
                  onChange={(e) =>
                    setOpeningCartons(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  style={{ width: "110px" }}
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <ActionButton variant="secondary" onClick={resetFormFields}>
                Clear
              </ActionButton>
              <ActionButton
                variant="primary"
                disabled={locked}
                onClick={handleSaveItem}
              >
                {editingItemId ? "Update Item" : "Save Item"}
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Stock In / Out / Damage / Cycle Count Panel */}
      {activeDrawer === "ADJUST" && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold tracking-wide uppercase">
                Stock Adjustment & Cycle Count
              </span>
              {selectedAdjustItem && (
                <span
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] tabular-nums"
                >
                  Available:{" "}
                  <strong>
                    {formatCleanNumber(
                      getItemTotalStock(selectedAdjustItem, adjustWhId)
                    )}
                  </strong>{" "}
                  Pcs (
                  {formatHierarchicalStockLabel(
                    selectedAdjustItem,
                    getItemTotalStock(selectedAdjustItem, adjustWhId)
                  )}
                  )
                </span>
              )}
              {previewAdjustDeltaPcs !== 0 && (
                <span
                  style={{
                    backgroundColor:
                      previewAdjustDeltaPcs < 0
                        ? "var(--sbt-danger)"
                        : "var(--sbt-primary)",
                    color: "#ffffff",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums"
                >
                  {previewAdjustDeltaPcs > 0
                    ? `+${formatCleanNumber(previewAdjustDeltaPcs)}`
                    : formatCleanNumber(previewAdjustDeltaPcs)}{" "}
                  Pcs
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer("NONE")}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
            <SelectInput
              compactLabel
              label="Action Mode"
              aria-label="Adjustment Mode"
              placeholder="Select Mode"
              value={adjustMode}
              options={ADJUSTMENT_MODE_OPTIONS}
              onChange={(e) =>
                setAdjustMode(e.target.value as InventoryAdjustmentType)
              }
            />

            <div
              ref={adjustContainerRef}
              className="flex flex-col gap-1 min-w-0 relative lg:col-span-2"
            >
              <label
                style={{ color: "var(--sbt-text-main)" }}
                className="text-[11px] font-medium"
              >
                Select Item (No / Barcode / Name)
              </label>
              <div className="relative flex items-center w-full">
                <TextInput
                  type="text"
                  role="combobox"
                  aria-expanded={adjustDropdownOpen}
                  aria-label="Select item to adjust"
                  value={adjustSearch}
                  onFocus={() => setAdjustDropdownOpen(true)}
                  onChange={(e) => handleAdjustSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      if (!adjustDropdownOpen) {
                        setAdjustDropdownOpen(true);
                        return;
                      }
                      setHighlightedAdjustIndex((prev) =>
                        matchingAdjustItems.length === 0
                          ? -1
                          : (prev + 1) % matchingAdjustItems.length
                      );
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      if (!adjustDropdownOpen) {
                        setAdjustDropdownOpen(true);
                        return;
                      }
                      setHighlightedAdjustIndex((prev) =>
                        matchingAdjustItems.length === 0
                          ? -1
                          : prev <= 0
                            ? matchingAdjustItems.length - 1
                            : prev - 1
                      );
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      if (
                        adjustDropdownOpen &&
                        highlightedAdjustIndex >= 0 &&
                        matchingAdjustItems[highlightedAdjustIndex]
                      ) {
                        const picked = matchingAdjustItems[highlightedAdjustIndex];
                        handleSelectAdjustItem(picked.item, picked.itemNo);
                      } else {
                        handleApplyAdjust();
                      }
                    }
                  }}
                  placeholder="Search item no, barcode or name..."
                  className="pr-8"
                />
                <button
                  type="button"
                  aria-label="Toggle item suggestions"
                  onClick={() => setAdjustDropdownOpen((prev) => !prev)}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="absolute right-2.5 h-6 w-6 inline-flex items-center justify-center cursor-pointer"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      adjustDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              {adjustDropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Matching items"
                  style={{
                    backgroundColor: "var(--sbt-card-bg)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                    boxShadow: "0 10px 25px rgba(0, 0, 0, 0.28)",
                  }}
                  className="absolute left-0 right-0 top-[62px] z-30 max-h-48 overflow-y-auto p-1 space-y-0.5"
                >
                  {matchingAdjustItems.length === 0 ? (
                    <div
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="px-3 py-2 text-xs text-center"
                    >
                      No matching items
                    </div>
                  ) : (
                    matchingAdjustItems.map(({ item: it, itemNo }, idx) => {
                      const isSelected = it.id === adjustItemId;
                      const isHighlighted =
                        hoveredAdjustItemId === it.id ||
                        highlightedAdjustIndex === idx;

                      return (
                        <button
                          key={it.id}
                          ref={(el) => {
                            adjustOptionRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => {
                            setHoveredAdjustItemId(it.id);
                            setHighlightedAdjustIndex(idx);
                          }}
                          onMouseLeave={() => setHoveredAdjustItemId(null)}
                          onClick={() => handleSelectAdjustItem(it, itemNo)}
                          style={{
                            backgroundColor: isSelected
                              ? "var(--sbt-primary)"
                              : isHighlighted
                                ? "var(--sbt-subtle-bg)"
                                : "transparent",
                            color: isSelected
                              ? "var(--sbt-primary-text, #ffffff)"
                              : "var(--sbt-text-main)",
                            border:
                              !isSelected && isHighlighted
                                ? "1px solid var(--sbt-primary)"
                                : "1px solid transparent",
                            borderRadius: "var(--sbt-input-radius)",
                          }}
                          className="w-full px-3 py-1.5 text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                        >
                          <span className="truncate font-medium">
                            <span className="font-mono">{itemNo}</span> -{" "}
                            {it.name}
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <SelectInput
              compactLabel
              label="Warehouse"
              aria-label="Select Warehouse for Adjustment"
              placeholder="Select Warehouse"
              value={adjustWhId}
              options={warehouseOptions}
              onChange={(e) => setAdjustWhId(e.target.value)}
            />

            {adjustMode === "CYCLE_COUNT" ? (
              <div className="lg:col-span-2">
                <TextInput
                  compactLabel
                  label="Actual Physical Count (Total Pcs)"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={adjustExactCountPcs}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, false);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyAdjust();
                    }
                  }}
                  onChange={(e) =>
                    setAdjustExactCountPcs(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  placeholder="Exact counted pcs in warehouse"
                  className={INPUT_CLASS}
                />
              </div>
            ) : (
              <>
                <TextInput
                  compactLabel
                  label="Carton"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={adjustCartonDelta}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, false);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyAdjust();
                    }
                  }}
                  onChange={(e) =>
                    setAdjustCartonDelta(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  placeholder="Carton"
                  className={INPUT_CLASS}
                />

                <div className="flex flex-col gap-1 min-w-0">
                  <label
                    style={{ color: "var(--sbt-text-main)" }}
                    className="text-[11px] font-medium"
                  >
                    Sub Unit / Loose Pcs
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <TextInput
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={adjustSubUnitDelta}
                      onKeyDown={(e) => {
                        blockNonPositiveNumericKeys(e, false);
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleApplyAdjust();
                        }
                      }}
                      onChange={(e) =>
                        setAdjustSubUnitDelta(
                          sanitizeNonNegativeInput(e.target.value, false)
                        )
                      }
                      placeholder="Sub"
                      className={INPUT_CLASS}
                    />
                    <TextInput
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={adjustLoosePcsDelta}
                      onKeyDown={(e) => {
                        blockNonPositiveNumericKeys(e, false);
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleApplyAdjust();
                        }
                      }}
                      onChange={(e) =>
                        setAdjustLoosePcsDelta(
                          sanitizeNonNegativeInput(e.target.value, false)
                        )
                      }
                      placeholder="Pcs"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="w-full max-w-[460px]">
              <TextInput
                type="text"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyAdjust();
                  }
                }}
                placeholder="Reference / Note (e.g., PO-209, Supplier Receipt, Damaged Box)..."
              />
            </div>
            <ActionButton
              variant="primary"
              disabled={locked}
              onClick={handleApplyAdjust}
            >
              Post Stock Entry
            </ActionButton>
          </div>
        </div>
      )}

      {/* Inter-Warehouse Stock Transfer Panel */}
      {activeDrawer === "TRANSFER" && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold tracking-wide uppercase">
                Inter-Warehouse Stock Transfer
              </span>
              {selectedTransferItem && (
                <span
                  style={{
                    backgroundColor: "var(--sbt-subtle-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] tabular-nums"
                >
                  Source Available:{" "}
                  <strong>{formatCleanNumber(transferSourceAvailablePcs)}</strong>{" "}
                  Pcs
                  {transferPackHint ? ` · ${transferPackHint}` : ""}
                </span>
              )}
              {previewTransferPcs > 0 && (
                <span
                  style={{
                    backgroundColor: "var(--sbt-primary)",
                    color: "var(--sbt-primary-text, #ffffff)",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums"
                >
                  Moving {formatCleanNumber(previewTransferPcs)} Pcs
                </span>
              )}
              {transferFromWhId === transferToWhId && (
                <span
                  style={{ color: "var(--sbt-danger)" }}
                  className="text-[11px] font-semibold"
                >
                  Source & Destination must be different
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveDrawer("NONE")}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
            <div className="flex flex-col gap-1 min-w-0 lg:col-span-2">
              <label
                style={{ color: "var(--sbt-text-main)" }}
                className="text-[11px] font-medium"
              >
                Item to Transfer
              </label>
              <SearchSelectDropdown
                ariaLabel="Transfer Item"
                placeholder="Search item no, barcode or name..."
                value={transferSearch}
                selectedValue={transferItemId}
                options={transferItemOptions}
                onChange={(text) => {
                  setTransferSearch(text);
                  const trimmed = text.trim().toLowerCase();
                  if (!trimmed) {
                    setTransferItemId("");
                    return;
                  }
                  const exact = indexedItems.find(
                    ({ item, itemNo }) =>
                      itemNo.toLowerCase() === trimmed ||
                      item.sku.toLowerCase() === trimmed ||
                      (item.barcode || "").toLowerCase() === trimmed ||
                      item.name.toLowerCase() === trimmed
                  );
                  if (exact) {
                    setTransferItemId(exact.item.id);
                  } else {
                    setTransferItemId("");
                  }
                }}
                onSelectOption={(opt) => {
                  setTransferItemId(opt.value);
                  setTransferSearch(
                    opt.code ? `${opt.code} - ${opt.label}` : opt.label
                  );
                }}
                onSubmitEnter={handleApplyTransfer}
              />
            </div>

            <SelectInput
              compactLabel
              label="From Warehouse"
              aria-label="From Warehouse"
              placeholder="Source"
              value={transferFromWhId}
              options={warehouseOptions}
              onChange={(e) => {
                const nextFrom = e.target.value;
                setTransferFromWhId(nextFrom);
                if (nextFrom === transferToWhId) {
                  const alt = warehouseOptions.find(
                    (w) => w.value !== nextFrom
                  );
                  if (alt) setTransferToWhId(alt.value);
                }
              }}
            />

            <SelectInput
              compactLabel
              label="To Warehouse"
              aria-label="To Warehouse"
              placeholder="Destination"
              value={transferToWhId}
              options={warehouseOptions}
              onChange={(e) => setTransferToWhId(e.target.value)}
            />

            <div className="flex flex-col gap-1 min-w-0 lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  style={{ color: "var(--sbt-text-main)" }}
                  className="text-[11px] font-medium"
                >
                  Carton / Sub / Pcs
                </label>
                {selectedTransferItem && transferSourceAvailablePcs > 0 && (
                  <button
                    type="button"
                    onClick={handleFillMaxTransferStock}
                    style={{ color: "var(--sbt-primary)" }}
                    className="text-[10px] font-semibold hover:underline cursor-pointer"
                  >
                    Fill Available ({formatCleanNumber(transferSourceAvailablePcs)})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <TextInput
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={transferCartons}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, false);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyTransfer();
                    }
                  }}
                  onChange={(e) =>
                    setTransferCartons(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  placeholder="Ctn"
                  className={INPUT_CLASS}
                />
                <TextInput
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={transferSubUnits}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, false);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyTransfer();
                    }
                  }}
                  onChange={(e) =>
                    setTransferSubUnits(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  placeholder="Sub"
                  className={INPUT_CLASS}
                />
                <TextInput
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={transferLoosePcs}
                  onKeyDown={(e) => {
                    blockNonPositiveNumericKeys(e, false);
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyTransfer();
                    }
                  }}
                  onChange={(e) =>
                    setTransferLoosePcs(
                      sanitizeNonNegativeInput(e.target.value, false)
                    )
                  }
                  placeholder="Pcs"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="w-full max-w-[460px]">
              <TextInput
                type="text"
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyTransfer();
                  }
                }}
                placeholder="Transfer Note / Gate Pass No (Optional)..."
              />
            </div>
            <ActionButton
              variant="primary"
              disabled={locked || transferFromWhId === transferToWhId}
              onClick={handleApplyTransfer}
            >
              Transfer Stock
            </ActionButton>
          </div>
        </div>
      )}

      {/* Filter & Sort Panel */}
      {activeDrawer === "FILTER" && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <span className="text-xs font-bold tracking-wide uppercase">
              Filter & Sort Inventory
            </span>
            <div className="flex items-center gap-3">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  style={{ color: "var(--sbt-primary)" }}
                  className="text-xs inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveDrawer("NONE")}
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-xs hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 items-center">
            <div className="min-w-0">
              <SearchBar
                value={filterSearch}
                onChange={setFilterSearch}
                placeholder="Search no, barcode, name, Urdu..."
              />
            </div>

            <div className="min-w-0">
              <SelectInput
                aria-label="Filter by Category"
                placeholder="All Categories"
                value={selectedCategory}
                options={categoryOptions}
                onChange={(e) => setSelectedCategory(e.target.value)}
              />
            </div>

            <div className="min-w-0 flex items-center gap-1.5">
              <ArrowDownUp
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-3.5 w-3.5 shrink-0"
              />
              <SelectInput
                aria-label="Sort Inventory"
                placeholder="Sort By"
                value={sortOption}
                options={SORT_OPTIONS}
                onChange={(e) => setSortOption(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: "ALL", label: "All" },
                  { key: "LOW", label: "Low" },
                  { key: "OUT", label: "Out" },
                ] as const
              ).map((tab) => {
                const active = stockFilter === tab.key;
                return (
                  <ActionButton
                    key={tab.key}
                    variant={active ? "primary" : "secondary"}
                    onClick={() => setStockFilter(tab.key)}
                  >
                    {tab.label}
                  </ActionButton>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Stock Ledger Filter & Clear Bar */}
      {activeTab === "AUDIT_LOG" && (
        <div
          style={PANEL_STYLE}
          className="p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <SelectInput
                aria-label="Filter Ledger by Warehouse"
                placeholder="All Warehouses"
                value={auditWhFilter}
                options={ledgerWarehouseOptions}
                onChange={(e) => setAuditWhFilter(e.target.value)}
              />
            </div>
            <div className="w-48">
              <SelectInput
                aria-label="Filter Ledger by Movement Type"
                placeholder="All Movements"
                value={auditTypeFilter}
                options={AUDIT_TYPE_OPTIONS}
                onChange={(e) =>
                  setAuditTypeFilter(e.target.value as AuditMovementFilter)
                }
              />
            </div>
            {(auditTypeFilter !== "ALL" || auditWhFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setAuditTypeFilter("ALL");
                  setAuditWhFilter("ALL");
                }}
                style={{ color: "var(--sbt-primary)" }}
                className="text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer px-1"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {auditLogs.length > 0 && (
            <ActionButton
              variant="secondary"
              icon={
                <Trash2
                  style={{ color: "var(--sbt-danger)" }}
                  className="h-3.5 w-3.5"
                />
              }
              onClick={() => setConfirmClearAuditOpen(true)}
            >
              Clear Log
            </ActionButton>
          )}
        </div>
      )}

      {/* Main Content Grid: Stock Catalog OR Audit Ledger */}
      <div className="w-full flex flex-col">
        {activeTab === "CATALOG" ? (
          inventoryTableRows.length === 0 ? (
            <div
              style={PANEL_STYLE}
              className="flex flex-col items-center justify-center gap-2.5 p-6 text-center"
            >
              <div className="text-xs font-semibold">
                {activeFilterCount > 0
                  ? "No inventory items match your active filters."
                  : "No inventory items found."}
              </div>
              <div className="flex items-center gap-2">
                {activeFilterCount > 0 && (
                  <ActionButton
                    variant="secondary"
                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={resetAllFilters}
                  >
                    Reset Filters
                  </ActionButton>
                )}
                {!locked && (
                  <ActionButton
                    variant="primary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => toggleDrawer("ADD_ITEM")}
                  >
                    Add Item
                  </ActionButton>
                )}
              </div>
            </div>
          ) : (
            <DataTable
              columns={inventoryColumns}
              data={inventoryTableRows}
              getRowKey={(row) => row.item.id}
              onRowClick={({ item }) => setInspectedItemId(item.id)}
              zebra
              compact
              emptyMessage="No inventory items found."
            />
          )
        ) : (
          <DataTable
            columns={auditColumns}
            data={filteredAuditLogs}
            getRowKey={(entry) => entry.id}
            zebra
            compact
            emptyMessage="No stock movements match the selected filter."
          />
        )}
      </div>
    </div>
  );
};