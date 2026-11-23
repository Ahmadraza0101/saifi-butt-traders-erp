"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Filter,
  Lock,
  PackagePlus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Warehouse,
} from "lucide-react";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";
import {
  adjustItemStockWithUnits,
  calculateInventorySummary,
  filterInventoryItems,
  formatCleanNumber,
  getItemsFromSettings,
  getItemTotalStock,
  getItemUnitBreakdown,
  getUniqueInventoryCategories,
  InventoryItemRecord,
  upsertInventoryItem,
} from "./Inventory.logic";

interface InventoryUiProps {
  settings: ErpSettingsState;
  items?: InventoryItemRecord[];
  selectedWarehouseId?: string;
  onItemsChange?: (nextItems: InventoryItemRecord[]) => void;
}

const BOX_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-input-bg)",
  color: "var(--sbt-text-main)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-input-radius)",
  height: "36px",
  minHeight: "36px",
  maxHeight: "36px",
  lineHeight: "34px",
  width: "100%",
  boxSizing: "border-box",
  overflow: "hidden",
};

const INPUT_CLASS =
  "px-3 text-xs outline-none transition-colors focus:border-sky-500/70 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const PANEL_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-card-bg)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-card-radius)",
};

function getToggleButtonStyle(active: boolean): React.CSSProperties {
  return {
    backgroundColor: active ? "var(--sbt-primary)" : "var(--sbt-card-bg)",
    color: active ? "#ffffff" : "var(--sbt-text-main)",
    border: `1px solid ${active ? "var(--sbt-primary)" : "var(--sbt-border)"}`,
    borderRadius: "var(--sbt-input-radius)",
  };
}

export const InventoryUi: React.FC<InventoryUiProps> = ({
  settings,
  items: externalItems,
  selectedWarehouseId = "ALL",
  onItemsChange,
}) => {
  const [localItems, setLocalItems] = useState<InventoryItemRecord[]>(() =>
    externalItems && externalItems.length > 0
      ? externalItems
      : getItemsFromSettings(settings)
  );

  useEffect(() => {
    if (externalItems) {
      setLocalItems(externalItems);
    }
  }, [externalItems]);

  const items = externalItems ?? localItems;
  const locked = isPaidServiceLocked(settings);

  const warehouses = useMemo(() => {
    const list = Array.isArray(settings.warehouses) ? settings.warehouses : [];
    return list.filter((w) => w && w.isActive !== false);
  }, [settings.warehouses]);

  const defaultWhId =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? selectedWarehouseId
      : warehouses[0]?.id || "wh-main";

  // Collapsible sections (hidden by default so table gets maximum space)
  const [showItemForm, setShowItemForm] = useState(false);
  const [showUpdateStock, setShowUpdateStock] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | undefined>(
    undefined
  );

  // Add/Edit item form states
  const [name, setName] = useState("");
  const [urduName, setUrduName] = useState("");
  const [category, setCategory] = useState("");
  const [masterUnit, setMasterUnit] = useState("Carton");
  const [subUnit, setSubUnit] = useState("Box");
  const [subUnitQty, setSubUnitQty] = useState("");
  const [innerQty, setInnerQty] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");

  // Filter states
  const [filterSearch, setFilterSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<"ALL" | "LOW" | "OUT">("ALL");

  // Update stock states
  const [adjustSearch, setAdjustSearch] = useState("");
  const [adjustItemId, setAdjustItemId] = useState("");
  const [adjustWhId, setAdjustWhId] = useState(defaultWhId);
  const [adjustCartonDelta, setAdjustCartonDelta] = useState("");
  const [adjustSubUnitDelta, setAdjustSubUnitDelta] = useState("");

  // Row press & delete modal states
  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const [holdingRowId, setHoldingRowId] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<InventoryItemRecord | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-dismissing status banner (2 seconds)
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
      setAdjustWhId(selectedWarehouseId);
    } else if (!adjustWhId && warehouses[0]?.id) {
      setAdjustWhId(warehouses[0].id);
    }
  }, [selectedWarehouseId, warehouses, adjustWhId]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const commitItems = (next: InventoryItemRecord[]) => {
    setLocalItems(next);
    onItemsChange?.(next);
  };

  const resetFormFields = () => {
    setEditingItemId(undefined);
    setName("");
    setUrduName("");
    setCategory("");
    setMasterUnit("Carton");
    setSubUnit("Box");
    setSubUnitQty("");
    setInnerQty("");
    setCostPrice("");
    setSalePrice("");
  };

  const resetAllFilters = () => {
    setFilterSearch("");
    setSelectedCategory("ALL");
    setStockFilter("ALL");
  };

  const categoryOptions = useMemo(
    () => getUniqueInventoryCategories(items),
    [items]
  );

  const summary = useMemo(
    () => calculateInventorySummary(items, selectedWarehouseId),
    [items, selectedWarehouseId]
  );

  const filteredItems = useMemo(
    () =>
      filterInventoryItems(items, {
        search: filterSearch,
        category: selectedCategory,
        stockFilter,
        selectedWarehouseId,
      }),
    [items, filterSearch, selectedCategory, stockFilter, selectedWarehouseId]
  );

  const matchingAdjustItems = useMemo(() => {
    const q = adjustSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        it.sku.toLowerCase().includes(q) ||
        (it.urduName || "").toLowerCase().includes(q)
    );
  }, [items, adjustSearch]);

  const handleAdjustSearchChange = (val: string) => {
    setAdjustSearch(val);
    const trimmed = val.trim().toLowerCase();
    if (!trimmed) {
      setAdjustItemId("");
      return;
    }
    const exactMatch = items.find(
      (it) =>
        it.sku.toLowerCase() === trimmed ||
        it.name.toLowerCase() === trimmed ||
        `${it.sku} - ${it.name}`.toLowerCase() === trimmed
    );
    if (exactMatch) {
      setAdjustItemId(exactMatch.id);
    } else if (matchingAdjustItems.length === 1) {
      setAdjustItemId(matchingAdjustItems[0].id);
    } else {
      setAdjustItemId("");
    }
  };

  const handleToggleAddItem = () => {
    if (showItemForm) {
      setShowItemForm(false);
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
    setShowItemForm(true);
    setFeedback(null);
  };

  const handleSaveItem = () => {
    const sku =
      items.find((i) => i.id === editingItemId)?.sku ||
      `ITM-${String(items.length + 1).padStart(3, "0")}-${Date.now()
        .toString()
        .slice(-3)}`;

    const res = upsertInventoryItem(settings, items, {
      id: editingItemId,
      sku,
      name,
      urduName,
      category,
      unit: "pcs",
      packType: subUnit,
      masterUnit,
      subUnit,
      subUnitQty: Number(subUnitQty || 0),
      innerQty: Number(innerQty || 0),
      costPrice: Number(costPrice || 0),
      salePrice: Number(salePrice || 0),
      reorderLevel: items.find((i) => i.id === editingItemId)?.reorderLevel ?? 5,
      warehouseId: adjustWhId || defaultWhId,
      initialQty:
        !editingItemId && (Number(subUnitQty || 0) > 0 || Number(innerQty || 0) > 0)
          ? Math.max(1, Number(subUnitQty || 1)) *
            Math.max(1, Number(innerQty || 1))
          : 0,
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
    resetFormFields();
    setFeedback({
      type: "success",
      message: editingItemId ? "Item updated." : "New item added to inventory.",
    });
  };

  const handleApplyAdjust = () => {
    const resolvedItem =
      items.find((it) => it.id === adjustItemId) || matchingAdjustItems[0];

    if (!resolvedItem) {
      setFeedback({
        type: "error",
        message: "Search and select a valid item by name or code.",
      });
      return;
    }

    const res = adjustItemStockWithUnits(settings, items, {
      itemId: resolvedItem.id,
      warehouseId: adjustWhId || defaultWhId,
      cartonQty: Number(adjustCartonDelta || 0),
      subUnitQty: Number(adjustSubUnitDelta || 0),
    });

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Stock update failed.",
      });
      return;
    }

    commitItems(res.nextItems);
    setAdjustCartonDelta("");
    setAdjustSubUnitDelta("");
    setFeedback({
      type: "success",
      message: `Added ${res.addedPieces ?? 0} pcs to warehouse stock.`,
    });
  };

  const startRowPress = (itemId: string) => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    setHoldingRowId(itemId);
    holdTimerRef.current = setTimeout(() => {
      setActiveRowId(itemId);
      setHoldingRowId(null);
    }, 400);
  };

  const endRowPress = (itemId: string) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdingRowId === itemId) {
      setHoldingRowId(null);
      setActiveRowId((prev) => (prev === itemId ? null : itemId));
    }
  };

  const requestDeleteItem = (item: InventoryItemRecord) => {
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
  };

  const confirmDeleteItem = () => {
    if (!pendingDeleteItem) return;
    const target = pendingDeleteItem;
    commitItems(items.filter((it) => it.id !== target.id));

    if (activeRowId === target.id) setActiveRowId(null);
    if (editingItemId === target.id) resetFormFields();
    if (adjustItemId === target.id) {
      setAdjustItemId("");
      setAdjustSearch("");
    }

    setPendingDeleteItem(null);
    setFeedback({
      type: "success",
      message: `Deleted "${target.name}".`,
    });
  };

  const hasActiveFilter =
    filterSearch.trim() !== "" ||
    selectedCategory !== "ALL" ||
    stockFilter !== "ALL";

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-3 overflow-hidden relative"
    >
      {/* Delete Confirmation Pop-up */}
      {pendingDeleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div style={PANEL_STYLE} className="w-full max-w-sm p-4 space-y-3 shadow-xl">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Trash2
                style={{ color: "var(--sbt-danger)" }}
                className="h-4 w-4 shrink-0"
              />
              <span>Confirm Delete</span>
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
                {pendingDeleteItem.sku} - {pendingDeleteItem.name}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingDeleteItem(null)}
                style={BOX_STYLE}
                className="px-3 text-xs font-medium cursor-pointer w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteItem}
                style={{
                  backgroundColor: "var(--sbt-danger)",
                  color: "#ffffff",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="h-8 px-3.5 text-xs font-semibold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lock Notice */}
      {locked && (
        <div
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-2 text-xs shrink-0"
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
            backgroundColor:
              feedback.type === "error"
                ? "rgba(239, 68, 68, 0.1)"
                : "rgba(16, 185, 129, 0.12)",
            border: `1px solid ${
              feedback.type === "error" ? "var(--sbt-danger)" : "#10b981"
            }`,
            color: feedback.type === "error" ? "var(--sbt-danger)" : "#10b981",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Active SKUs</span>
            <PackagePlus className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">{summary.totalSkus}</div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Units</span>
            <Warehouse className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">{summary.totalUnits}</div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Stock Valuation (Cost)</span>
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalStockValue.toLocaleString()}
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Low / Out of Stock</span>
            <Warehouse className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="text-base font-bold mt-1">
            <span className="text-amber-400">{summary.lowStockCount}</span>
            <span style={{ color: "var(--sbt-text-muted)" }}> / </span>
            <span style={{ color: "var(--sbt-danger)" }}>
              {summary.outOfStockCount}
            </span>
          </div>
        </div>
      </div>

      {/* Single-Line Action Bar */}
      <div className="flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setShowUpdateStock((prev) => !prev)}
          style={getToggleButtonStyle(showUpdateStock)}
          className="h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Update Stock</span>
        </button>

        <button
          type="button"
          onClick={() => setShowFilters((prev) => !prev)}
          style={getToggleButtonStyle(showFilters || hasActiveFilter)}
          className="h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <Filter className="h-3.5 w-3.5" />
          <span>Filter</span>
        </button>

        <button
          type="button"
          onClick={handleToggleAddItem}
          disabled={locked}
          style={getToggleButtonStyle(showItemForm)}
          className="h-9 px-3.5 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Add Item Panel */}
      {showItemForm && (
        <div style={PANEL_STYLE} className="p-3.5 space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide uppercase">
              {editingItemId ? "Edit Item" : "Add Item"}
            </span>
            <button
              type="button"
              onClick={() => setShowItemForm(false)}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Item Name
              </label>
              <input
                type="text"
                placeholder="Item Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Urdu Name
              </label>
              <input
                type="text"
                dir="rtl"
                placeholder="اردو نام"
                value={urduName}
                onChange={(e) => setUrduName(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Category
              </label>
              <input
                type="text"
                placeholder="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Master Unit
              </label>
              <select
                aria-label="Master Unit"
                value={masterUnit}
                onChange={(e) => setMasterUnit(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              >
                <option value="Carton">Carton</option>
                <option value="Sack">Sack</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Sub Unit
              </label>
              <select
                aria-label="Sub Unit"
                value={subUnit}
                onChange={(e) => setSubUnit(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              >
                <option value="Box">Box</option>
                <option value="Jar">Jar</option>
                <option value="Sack">Sack</option>
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Sub Unit Qty
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Sub Unit Qty"
                value={subUnitQty}
                onChange={(e) => setSubUnitQty(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Inner Qty
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Inner Qty"
                value={innerQty}
                onChange={(e) => setInnerQty(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Cost / Purchase
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Cost / Purchase"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Sale
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="Sale"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleSaveItem}
              disabled={locked}
              style={{
                backgroundColor: "var(--sbt-primary)",
                color: "#ffffff",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="h-9 px-4 text-xs font-medium disabled:opacity-40 cursor-pointer transition-colors shrink-0"
            >
              <span>{editingItemId ? "Update Item" : "Save Item"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Update Stock Panel */}
      {showUpdateStock && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide uppercase">
              Update Stock
            </span>
            <button
              type="button"
              onClick={() => setShowUpdateStock(false)}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Select Item (Name / Code)
              </label>
              <input
                type="text"
                list="inventory-item-search-list"
                aria-label="Select item to adjust"
                value={adjustSearch}
                onChange={(e) => handleAdjustSearchChange(e.target.value)}
                placeholder="Search item name or code..."
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
              <datalist id="inventory-item-search-list">
                {matchingAdjustItems.map((it) => (
                  <option key={it.id} value={`${it.sku} - ${it.name}`}>
                    {it.sku} - {it.name}
                  </option>
                ))}
              </datalist>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Warehouse
              </label>
              <select
                aria-label="Select Warehouse for Adjustment"
                value={adjustWhId}
                onChange={(e) => setAdjustWhId(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              >
                {warehouses.length > 0 ? (
                  warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                ) : (
                  <option value="wh-main">Main Warehouse</option>
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Carton (+)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={adjustCartonDelta}
                onChange={(e) =>
                  setAdjustCartonDelta(
                    e.target.value === ""
                      ? ""
                      : String(Math.max(0, Number(e.target.value)))
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "-" || e.key === "e" || e.key === "E") {
                    e.preventDefault();
                  }
                }}
                placeholder="Carton Qty (+)"
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Sub Unit Qty (+)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={adjustSubUnitDelta}
                onChange={(e) =>
                  setAdjustSubUnitDelta(
                    e.target.value === ""
                      ? ""
                      : String(Math.max(0, Number(e.target.value)))
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "-" || e.key === "e" || e.key === "E") {
                    e.preventDefault();
                  }
                }}
                placeholder="Sub Unit Qty (+)"
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleApplyAdjust}
                disabled={locked}
                style={{
                  backgroundColor: "var(--sbt-primary)",
                  color: "#ffffff",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="h-9 w-full px-4 text-xs font-medium disabled:opacity-40 cursor-pointer transition-colors shrink-0"
              >
                <span>Update Stock</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter Panel */}
      {showFilters && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide uppercase">
              Filter Inventory
            </span>
            <div className="flex items-center gap-3">
              {hasActiveFilter && (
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
                onClick={() => setShowFilters(false)}
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-xs hover:underline cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
            <div className="relative flex items-center min-w-0">
              <Search
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-3.5 w-3.5 absolute left-3 pointer-events-none"
              />
              <input
                type="text"
                aria-label="Search Inventory"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Search SKU, name, or Urdu..."
                style={{ ...BOX_STYLE, paddingLeft: "30px" }}
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <select
                aria-label="Filter by Category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              >
                <option value="ALL">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: "ALL", label: "All Stock" },
                  { key: "LOW", label: "Low Stock" },
                  { key: "OUT", label: "Out of Stock" },
                ] as const
              ).map((tab) => {
                const active = stockFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStockFilter(tab.key)}
                    style={{
                      backgroundColor: active
                        ? "var(--sbt-primary)"
                        : "var(--sbt-input-bg)",
                      color: active ? "#ffffff" : "var(--sbt-text-main)",
                      border: `1px solid ${
                        active ? "var(--sbt-primary)" : "var(--sbt-border)"
                      }`,
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="h-9 px-2 text-xs font-medium cursor-pointer transition-colors truncate"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Inventory Table */}
      <div style={PANEL_STYLE} className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-center border-collapse text-xs select-none">
          <thead
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderBottom: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-muted)",
            }}
            className="sticky top-0 z-10"
          >
            <tr>
              <th className="py-2.5 px-2.5 font-semibold text-center">#</th>
              <th className="py-2.5 px-3 font-semibold text-center">SKU</th>
              <th className="py-2.5 px-3 font-semibold text-center">
                Item Name
              </th>
              <th className="py-2.5 px-3 font-semibold text-center">
                Urdu Name
              </th>
              <th className="py-2.5 px-3 font-semibold text-center">
                Category
              </th>
              <th className="py-2.5 px-3 font-semibold text-center">Carton</th>
              <th className="py-2.5 px-3 font-semibold text-center">
                Sub Unit
              </th>
              <th className="py-2.5 px-3 font-semibold text-center">Cost</th>
              <th className="py-2.5 px-3 font-semibold text-center">Sale</th>
              <th className="py-2.5 px-3 font-semibold text-center">
                Total Pcs
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-8 text-center text-xs"
                >
                  No inventory items found.
                </td>
              </tr>
            ) : (
              filteredItems.map((item, index) => {
                const totalPcs = getItemTotalStock(item, selectedWarehouseId);
                const breakdown = getItemUnitBreakdown(item, totalPcs);
                const isLow =
                  totalPcs > 0 && totalPcs <= (item.reorderLevel || 0);
                const isOut = totalPcs <= 0;
                const isSelectedForDelete = activeRowId === item.id;

                return (
                  <tr
                    key={item.id}
                    onMouseDown={() => startRowPress(item.id)}
                    onMouseUp={() => endRowPress(item.id)}
                    onMouseLeave={() => {
                      if (holdTimerRef.current) {
                        clearTimeout(holdTimerRef.current);
                        holdTimerRef.current = null;
                      }
                      if (holdingRowId === item.id) {
                        setHoldingRowId(null);
                      }
                    }}
                    onTouchStart={() => startRowPress(item.id)}
                    onTouchEnd={() => endRowPress(item.id)}
                    style={{
                      borderBottom: "1px solid var(--sbt-border)",
                      backgroundColor: isSelectedForDelete
                        ? "rgba(239, 68, 68, 0.08)"
                        : undefined,
                    }}
                    className="hover:opacity-95 cursor-pointer"
                  >
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-2.5 font-semibold text-center"
                    >
                      {index + 1}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-center">
                      {item.sku}
                    </td>
                    <td className="py-2 px-3 font-semibold text-center">
                      {item.name}
                    </td>
                    <td
                      dir="rtl"
                      className="font-urdu py-2 px-3 text-sm text-center"
                    >
                      {item.urduName || "—"}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3 text-center"
                    >
                      {item.category || "General"}
                    </td>
                    <td className="py-2 px-3 text-center font-medium">
                      {formatCleanNumber(breakdown.masterUnitsInStock)}
                    </td>
                    <td className="py-2 px-3 text-center font-medium">
                      {formatCleanNumber(breakdown.subUnitsInStock)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {(item.costPrice || 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {(item.salePrice || 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-center font-bold">
                      <div className="inline-flex items-center justify-center gap-2.5">
                        {isSelectedForDelete && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onMouseUp={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            onTouchEnd={(e) => e.stopPropagation()}
                            onClick={() => requestDeleteItem(item)}
                            disabled={locked}
                            style={{ color: "var(--sbt-danger)" }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        )}
                        <span
                          style={{
                            color: isOut
                              ? "var(--sbt-danger)"
                              : isLow
                                ? "#f59e0b"
                                : "#10b981",
                          }}
                        >
                          {totalPcs}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};