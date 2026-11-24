"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  Filter,
  Layers,
  Lock,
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
  formatItemNumber,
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

interface ErpSelectOption {
  value: string;
  label: string;
}

interface ErpSelectProps {
  value: string;
  options: ErpSelectOption[];
  placeholder: string;
  ariaLabel: string;
  onChange: (nextValue: string) => void;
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
};

const INPUT_CLASS =
  "px-3 text-xs tabular-nums outline-none transition-colors focus:border-[var(--sbt-primary)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const PANEL_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-card-bg)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-card-radius)",
};

function getToggleButtonStyle(active: boolean): React.CSSProperties {
  return {
    backgroundColor: active ? "var(--sbt-primary)" : "var(--sbt-card-bg)",
    color: active ? "var(--sbt-primary-text, #ffffff)" : "var(--sbt-text-main)",
    border: `1px solid ${active ? "var(--sbt-primary)" : "var(--sbt-border)"}`,
    borderRadius: "var(--sbt-input-radius)",
  };
}

const ErpSelect: React.FC<ErpSelectProps> = ({
  value,
  options,
  placeholder,
  ariaLabel,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [hoveredValue, setHoveredValue] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  useEffect(() => {
    if (!open) {
      setHoveredValue(null);
      return;
    }

    const handlePointerOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        style={{
          ...BOX_STYLE,
          borderColor: open ? "var(--sbt-primary)" : "var(--sbt-border)",
          color: selectedOption
            ? "var(--sbt-text-main)"
            : "var(--sbt-text-muted)",
        }}
        className="px-3 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
      >
        <span className="truncate font-medium">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          style={{ color: "var(--sbt-text-muted)" }}
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
            boxShadow: "0 10px 25px rgba(0, 0, 0, 0.28)",
          }}
          className="absolute left-0 right-0 top-[40px] z-30 max-h-48 overflow-y-auto p-1 space-y-0.5"
        >
          {options.length === 0 ? (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="px-3 py-2 text-xs text-center"
            >
              No options available
            </div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              const isHovered = hoveredValue === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHoveredValue(opt.value)}
                  onMouseLeave={() => setHoveredValue(null)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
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
                  className="w-full px-3 py-1.5 text-xs flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                >
                  <span className="truncate font-medium">{opt.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

const MASTER_UNIT_OPTIONS: ErpSelectOption[] = [
  { value: "Carton", label: "Carton" },
  { value: "Sack", label: "Sack" },
];

const SUB_UNIT_OPTIONS: ErpSelectOption[] = [
  { value: "Box", label: "Box" },
  { value: "Dozen", label: "Dozen" },
  { value: "Jar", label: "Jar" },
  { value: "Sack", label: "Sack" },
];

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

  const warehouseOptions: ErpSelectOption[] = useMemo(() => {
    if (warehouses.length > 0) {
      return warehouses.map((w) => ({ value: w.id, label: w.name }));
    }
    return [{ value: "wh-main", label: "Main Warehouse" }];
  }, [warehouses]);

  const defaultWhId =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? selectedWarehouseId
      : warehouseOptions[0]?.value || "wh-main";

  const [showItemForm, setShowItemForm] = useState(false);
  const [showUpdateStock, setShowUpdateStock] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | undefined>(
    undefined
  );

  const [name, setName] = useState("");
  const [urduName, setUrduName] = useState("");
  const [category, setCategory] = useState("");
  const [masterUnit, setMasterUnit] = useState("");
  const [subUnit, setSubUnit] = useState("");
  const [subUnitQty, setSubUnitQty] = useState("");
  const [innerQty, setInnerQty] = useState("");
  const [costPrice, setCostPrice] = useState("");

  const [filterSearch, setFilterSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<"ALL" | "LOW" | "OUT">("ALL");

  const [adjustSearch, setAdjustSearch] = useState("");
  const [adjustItemId, setAdjustItemId] = useState("");
  const [adjustDropdownOpen, setAdjustDropdownOpen] = useState(false);
  const [hoveredAdjustItemId, setHoveredAdjustItemId] = useState<string | null>(
    null
  );
  const adjustContainerRef = useRef<HTMLDivElement | null>(null);
  const [adjustWhId, setAdjustWhId] = useState(defaultWhId);
  const [adjustCartonDelta, setAdjustCartonDelta] = useState("");
  const [adjustSubUnitDelta, setAdjustSubUnitDelta] = useState("");

  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const [holdingRowId, setHoldingRowId] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<InventoryItemRecord | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
      setAdjustWhId(selectedWarehouseId);
    } else if (!adjustWhId && warehouseOptions[0]?.value) {
      setAdjustWhId(warehouseOptions[0].value);
    }
  }, [selectedWarehouseId, warehouseOptions, adjustWhId]);

  useEffect(() => {
    if (!adjustDropdownOpen) {
      setHoveredAdjustItemId(null);
      return;
    }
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
    setMasterUnit("");
    setSubUnit("");
    setSubUnitQty("");
    setInnerQty("");
    setCostPrice("");
  };

  const resetAllFilters = () => {
    setFilterSearch("");
    setSelectedCategory("ALL");
    setStockFilter("ALL");
  };

  const categoryOptions: ErpSelectOption[] = useMemo(() => {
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

  // Preserve each item's table index so Item No (01, 02, 03...) matches table 1-to-1
  const indexedItems = useMemo(
    () =>
      items.map((item, idx) => ({
        item,
        itemNo: item.sku || formatItemNumber(idx + 1),
      })),
    [items]
  );

  const matchingAdjustItems = useMemo(() => {
    const q = adjustSearch.trim().toLowerCase();
    if (!q) return indexedItems;
    return indexedItems.filter(
      ({ item, itemNo }) =>
        item.name.toLowerCase().includes(q) ||
        itemNo.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        (item.urduName || "").toLowerCase().includes(q)
    );
  }, [indexedItems, adjustSearch]);

  const selectedAdjustItem = useMemo(
    () => items.find((it) => it.id === adjustItemId) || null,
    [items, adjustItemId]
  );

  const previewPackPcs = useMemo(() => {
    const subQty = Number(subUnitQty || 0);
    const innQty = Number(innerQty || 0);
    if (subQty > 0 && innQty > 0) {
      return subQty * innQty;
    }
    return 0;
  }, [subUnitQty, innerQty]);

  const previewIncomingPcs = useMemo(() => {
    if (!selectedAdjustItem) return 0;
    const breakdown = getItemUnitBreakdown(selectedAdjustItem, 0);
    const cartons = Math.max(0, Number(adjustCartonDelta || 0) || 0);
    const subUnits = Math.max(0, Number(adjustSubUnitDelta || 0) || 0);
    return (
      cartons * breakdown.subUnitQtyPerMaster * breakdown.innerPcsPerSubUnit +
      subUnits * breakdown.innerPcsPerSubUnit
    );
  }, [selectedAdjustItem, adjustCartonDelta, adjustSubUnitDelta]);

  const handleAdjustSearchChange = (val: string) => {
    setAdjustSearch(val);
    setAdjustDropdownOpen(true);
    const trimmed = val.trim().toLowerCase();
    if (!trimmed) {
      setAdjustItemId("");
      return;
    }

    const exactMatch = indexedItems.find(
      ({ item, itemNo }) =>
        itemNo.toLowerCase() === trimmed ||
        item.sku.toLowerCase() === trimmed ||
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

  const validateAddItemForm = (): string | null => {
    if (!name.trim()) return "Please enter Item Name.";
    if (!urduName.trim()) return "Please enter Urdu Name.";
    if (!category.trim()) return "Please enter Category.";
    if (!masterUnit.trim()) return "Please select Master Unit.";
    if (!subUnit.trim()) return "Please select Sub Unit.";

    const parsedSubQty = Number(subUnitQty);
    if (
      !subUnitQty.trim() ||
      !Number.isFinite(parsedSubQty) ||
      parsedSubQty <= 0
    ) {
      return "Please enter Sub Unit Qty greater than 0.";
    }

    const parsedInnerQty = Number(innerQty);
    if (
      !innerQty.trim() ||
      !Number.isFinite(parsedInnerQty) ||
      parsedInnerQty <= 0
    ) {
      return "Please enter Inner Qty greater than 0.";
    }

    const parsedCost = Number(costPrice);
    if (
      !costPrice.trim() ||
      !Number.isFinite(parsedCost) ||
      parsedCost <= 0
    ) {
      return "Please enter Cost / Purchase greater than 0.";
    }

    return null;
  };

  const handleSaveItem = () => {
    const validationError = validateAddItemForm();
    if (validationError) {
      setFeedback({
        type: "error",
        message: validationError,
      });
      return;
    }

    const existingItem = items.find((i) => i.id === editingItemId);
    const sku = existingItem?.sku || formatItemNumber(items.length + 1);

    const res = upsertInventoryItem(settings, items, {
      id: editingItemId,
      sku,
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
      reorderLevel: existingItem?.reorderLevel ?? 5,
      warehouseId: adjustWhId || defaultWhId,
      initialQty: 0,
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
      message: editingItemId ? "Item updated." : "New item added.",
    });
  };

  const handleApplyAdjust = () => {
    const resolvedItem =
      items.find((it) => it.id === adjustItemId) ||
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
    setAdjustDropdownOpen(false);
    setFeedback({
      type: "success",
      message: `Added ${res.addedPieces ?? 0} pcs to stock.`,
    });
  };

  const clearHoldTimer = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handleRowPointerDown = (
    e: React.PointerEvent<HTMLTableRowElement>,
    itemId: string
  ) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearHoldTimer();
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setHoldingRowId(itemId);
    holdTimerRef.current = setTimeout(() => {
      setActiveRowId(itemId);
      setHoldingRowId(null);
      pointerStartRef.current = null;
    }, 400);
  };

  const handleRowPointerMove = (e: React.PointerEvent<HTMLTableRowElement>) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 8 || dy > 8) {
      clearHoldTimer();
      setHoldingRowId(null);
      pointerStartRef.current = null;
    }
  };

  const handleRowPointerUp = (
    e: React.PointerEvent<HTMLTableRowElement>,
    itemId: string
  ) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    clearHoldTimer();
    pointerStartRef.current = null;
    if (holdingRowId === itemId) {
      setHoldingRowId(null);
      setActiveRowId((prev) => (prev === itemId ? null : itemId));
    }
  };

  const handleRowPointerCancel = () => {
    clearHoldTimer();
    setHoldingRowId(null);
    pointerStartRef.current = null;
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

  const activeFilterCount =
    (filterSearch.trim() ? 1 : 0) +
    (selectedCategory !== "ALL" ? 1 : 0) +
    (stockFilter !== "ALL" ? 1 : 0);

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
                className="h-9 px-3.5 text-xs font-semibold cursor-pointer"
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
            <CheckCircle2
              style={{ color: "var(--sbt-primary)" }}
              className="h-4 w-4 shrink-0"
            />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Enterprise KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Active Items</span>
            <Layers
              style={{ color: "var(--sbt-primary)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-1">
            {summary.totalSkus.toLocaleString()}
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Total Units</span>
            <Boxes
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-1">
            {summary.totalUnits.toLocaleString()}
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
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
          <div className="text-base font-bold tabular-nums mt-1">
            {summary.totalStockValue.toLocaleString()}
          </div>
        </div>

        <div style={PANEL_STYLE} className="p-3">
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium flex items-center justify-between"
          >
            <span>Low / Out of Stock</span>
            <Warehouse
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5"
            />
          </div>
          <div className="text-base font-bold tabular-nums mt-1">
            <span>{summary.lowStockCount}</span>
            <span style={{ color: "var(--sbt-text-muted)" }}> / </span>
            <span style={{ color: "var(--sbt-danger)" }}>
              {summary.outOfStockCount}
            </span>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div
          style={{ color: "var(--sbt-text-muted)" }}
          className="text-xs font-medium tabular-nums flex items-center gap-2"
        >
          <span>
            Showing{" "}
            <strong style={{ color: "var(--sbt-text-main)" }}>
              {filteredItems.length}
            </strong>{" "}
            {filteredItems.length === 1 ? "item" : "items"}
          </span>
          {activeRowId && (
            <span
              style={{
                backgroundColor: "var(--sbt-subtle-bg)",
                color: "var(--sbt-danger)",
                border: "1px solid var(--sbt-border)",
              }}
              className="px-2 py-0.5 rounded text-[11px] font-medium"
            >
              Row selected — click Delete
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowUpdateStock((prev) => !prev)}
            style={getToggleButtonStyle(showUpdateStock)}
            className="h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Update Stock</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            style={getToggleButtonStyle(showFilters || activeFilterCount > 0)}
            className="h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="ml-0.5 px-1.5 rounded text-[10px] font-bold bg-black/20">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleAddItem}
            disabled={locked}
            style={getToggleButtonStyle(showItemForm)}
            className="h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Add Item Panel */}
      {showItemForm && (
        <div style={PANEL_STYLE} className="p-3.5 space-y-3 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold tracking-wide uppercase">
                {editingItemId ? "Edit Item" : "Add Item"}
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
                required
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
                required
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
                required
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
              <ErpSelect
                ariaLabel="Master Unit"
                placeholder="Master Unit"
                value={masterUnit}
                options={MASTER_UNIT_OPTIONS}
                onChange={setMasterUnit}
              />
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Sub Unit
              </label>
              <ErpSelect
                ariaLabel="Sub Unit"
                placeholder="Sub Unit"
                value={subUnit}
                options={SUB_UNIT_OPTIONS}
                onChange={setSubUnit}
              />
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
                min={1}
                required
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
                min={1}
                required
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
                min={1}
                required
                placeholder="Cost / Purchase"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                style={BOX_STYLE}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={resetFormFields}
              style={BOX_STYLE}
              className="px-3 text-xs font-medium cursor-pointer w-auto"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleSaveItem}
              disabled={locked}
              style={{
                backgroundColor: "var(--sbt-primary)",
                color: "var(--sbt-primary-text, #ffffff)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="h-9 px-4 text-xs font-semibold disabled:opacity-40 cursor-pointer transition-colors shrink-0"
            >
              <span>{editingItemId ? "Update Item" : "Save Item"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Update Stock Panel */}
      {showUpdateStock && (
        <div style={PANEL_STYLE} className="p-3 space-y-2.5 shrink-0">
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-bold tracking-wide uppercase">
                Update Stock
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
                  Current:{" "}
                  <strong>
                    {getItemTotalStock(
                      selectedAdjustItem,
                      adjustWhId
                    ).toLocaleString()}
                  </strong>{" "}
                  Pcs
                </span>
              )}
              {previewIncomingPcs > 0 && (
                <span
                  style={{
                    backgroundColor: "var(--sbt-primary)",
                    color: "var(--sbt-primary-text, #ffffff)",
                  }}
                  className="px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums"
                >
                  +{previewIncomingPcs.toLocaleString()} Pcs
                </span>
              )}
            </div>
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
            <div
              ref={adjustContainerRef}
              className="flex flex-col gap-1 min-w-0 relative"
            >
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Select Item (No / Name)
              </label>
              <div className="relative flex items-center w-full">
                <input
                  type="text"
                  aria-label="Select item to adjust"
                  value={adjustSearch}
                  onFocus={() => setAdjustDropdownOpen(true)}
                  onChange={(e) => handleAdjustSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyAdjust();
                    }
                  }}
                  placeholder="Search item no or name..."
                  style={{
                    ...BOX_STYLE,
                    paddingRight: "30px",
                    borderColor: adjustDropdownOpen
                      ? "var(--sbt-primary)"
                      : "var(--sbt-border)",
                  }}
                  className={INPUT_CLASS}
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
                    matchingAdjustItems.map(({ item: it, itemNo }) => {
                      const isSelected = it.id === adjustItemId;
                      const isHovered = hoveredAdjustItemId === it.id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHoveredAdjustItemId(it.id)}
                          onMouseLeave={() => setHoveredAdjustItemId(null)}
                          onClick={() => handleSelectAdjustItem(it, itemNo)}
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

            <div className="flex flex-col gap-1 min-w-0">
              <label
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[11px] font-medium"
              >
                Warehouse
              </label>
              <ErpSelect
                ariaLabel="Select Warehouse for Adjustment"
                placeholder="Select Warehouse"
                value={adjustWhId}
                options={warehouseOptions}
                onChange={setAdjustWhId}
              />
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
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyAdjust();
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
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyAdjust();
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
                  color: "var(--sbt-primary-text, #ffffff)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="h-9 w-full px-4 text-xs font-semibold disabled:opacity-40 cursor-pointer transition-colors shrink-0"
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
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="flex items-center justify-between pb-2"
          >
            <span className="text-xs font-bold tracking-wide uppercase">
              Filter Inventory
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
                placeholder="Search item no, name, or Urdu..."
                style={{ ...BOX_STYLE, paddingLeft: "30px" }}
                className={INPUT_CLASS}
              />
            </div>

            <div className="min-w-0">
              <ErpSelect
                ariaLabel="Filter by Category"
                placeholder="All Categories"
                value={selectedCategory}
                options={categoryOptions}
                onChange={setSelectedCategory}
              />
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
                      color: active
                        ? "var(--sbt-primary-text, #ffffff)"
                        : "var(--sbt-text-main)",
                      border: `1px solid ${
                        active ? "var(--sbt-primary)" : "var(--sbt-border)"
                      }`,
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="h-9 px-2 text-xs font-semibold cursor-pointer transition-colors truncate"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Inventory Table with Zebra Rows & Item No */}
      <div style={PANEL_STYLE} className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-center border-collapse text-xs tabular-nums select-none">
          <thead
            style={{
              backgroundColor: "var(--sbt-subtle-bg)",
              borderBottom: "1px solid var(--sbt-border)",
              color: "var(--sbt-text-muted)",
            }}
            className="sticky top-0 z-10"
          >
            <tr>
              <th className="py-2.5 px-3 font-semibold text-center">
                Item No
              </th>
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
              <th className="py-2.5 px-3 font-semibold text-center">
                Total Pcs
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-8 text-center text-xs"
                >
                  No inventory items found.
                </td>
              </tr>
            ) : (
              filteredItems.map((item, index) => {
                const itemNo = item.sku || formatItemNumber(index + 1);
                const totalPcs = getItemTotalStock(item, selectedWarehouseId);
                const breakdown = getItemUnitBreakdown(item, totalPcs);
                const isLow =
                  totalPcs > 0 && totalPcs <= (item.reorderLevel || 0);
                const isOut = totalPcs <= 0;
                const isSelectedForDelete = activeRowId === item.id;
                const isZebraEven = index % 2 === 1;

                return (
                  <tr
                    key={item.id}
                    onPointerDown={(e) => handleRowPointerDown(e, item.id)}
                    onPointerMove={handleRowPointerMove}
                    onPointerUp={(e) => handleRowPointerUp(e, item.id)}
                    onPointerCancel={handleRowPointerCancel}
                    onPointerLeave={handleRowPointerCancel}
                    style={{
                      borderBottom: "1px solid var(--sbt-border)",
                      backgroundColor: isSelectedForDelete
                        ? "var(--sbt-subtle-bg)"
                        : isZebraEven
                          ? "var(--sbt-subtle-bg)"
                          : "transparent",
                    }}
                    className="cursor-pointer transition-colors"
                  >
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3 font-mono font-semibold text-center"
                    >
                      {itemNo}
                    </td>
                    <td className="py-2 px-3 font-semibold text-center">
                      {item.name}
                    </td>
                    <td
                      dir="rtl"
                      className="font-urdu py-2.5 px-3 text-sm leading-relaxed text-center"
                    >
                      {item.urduName || "—"}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3 text-center font-medium"
                    >
                      {item.category || "—"}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="font-semibold">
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
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="font-semibold">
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
                    </td>
                    <td className="py-2 px-3 text-center font-medium">
                      <div>{(item.costPrice || 0).toLocaleString()}</div>
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[10px]"
                      >
                        PKR / pc
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center font-bold">
                      <div className="inline-flex items-center justify-center gap-2">
                        {isSelectedForDelete && (
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onPointerUp={(e) => e.stopPropagation()}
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
                                ? "var(--sbt-text-main)"
                                : "var(--sbt-primary)",
                          }}
                        >
                          {totalPcs.toLocaleString()}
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