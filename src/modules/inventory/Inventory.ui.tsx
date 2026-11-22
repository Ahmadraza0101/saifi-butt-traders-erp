"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Lock,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  TriangleAlert,
  Warehouse,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";
import {
  adjustItemStock,
  calculateInventorySummary,
  filterInventoryItems,
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
  upsertInventoryItem,
} from "./Inventory.logic";

interface InventoryUiProps {
  settings: ErpSettingsState;
  items?: InventoryItemRecord[];
  selectedWarehouseId?: string;
  onItemsChange?: (nextItems: InventoryItemRecord[]) => void;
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

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<"ALL" | "LOW" | "OUT">("ALL");

  const [showItemForm, setShowItemForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | undefined>(
    undefined
  );
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [urduName, setUrduName] = useState("");
  const [category, setCategory] = useState("General");
  const [unit, setUnit] = useState("pcs");
  const [costPrice, setCostPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [reorderLevel, setReorderLevel] = useState("");
  const [initialQty, setInitialQty] = useState("");
  const [formWhId, setFormWhId] = useState(defaultWhId);

  const [adjustItemId, setAdjustItemId] = useState<string>("");
  const [adjustWhId, setAdjustWhId] = useState<string>(defaultWhId);
  const [adjustDelta, setAdjustDelta] = useState<string>("");

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const commitItems = (next: InventoryItemRecord[]) => {
    if (!externalItems) {
      setLocalItems(next);
    }
    onItemsChange?.(next);
  };

  const categories = useMemo(() => {
    const set = new Set<string>(["General"]);
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set);
  }, [items]);

  const summary = useMemo(
    () => calculateInventorySummary(items, selectedWarehouseId),
    [items, selectedWarehouseId]
  );

  const filteredItems = useMemo(
    () =>
      filterInventoryItems(items, {
        search,
        category: categoryFilter,
        stockFilter,
        selectedWarehouseId,
      }),
    [items, search, categoryFilter, stockFilter, selectedWarehouseId]
  );

  const openCreateForm = () => {
    if (locked) {
      setFeedback({
        type: "error",
        message:
          settings.paidService?.expiredBlockMessage ||
          "Paid service is locked. Upgrade subscription to add items.",
      });
      return;
    }
    setEditingItemId(undefined);
    setSku("");
    setName("");
    setUrduName("");
    setCategory("");
    setUnit("");
    setCostPrice("");
    setSalePrice("");
    setReorderLevel("");
    setInitialQty("");
    setFormWhId(defaultWhId);
    setShowItemForm(true);
    setFeedback(null);
  };

  const openEditForm = (item: InventoryItemRecord) => {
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
    setSku(item.sku);
    setName(item.name);
    setUrduName(item.urduName || "");
    setCategory(item.category || "General");
    setUnit(item.unit || "pcs");
    setCostPrice(item.costPrice ? String(item.costPrice) : "");
    setSalePrice(item.salePrice ? String(item.salePrice) : "");
    setReorderLevel(item.reorderLevel ? String(item.reorderLevel) : "");
    setShowItemForm(true);
    setFeedback(null);
  };

  const handleSaveItem = () => {
    const res = upsertInventoryItem(settings, items, {
      id: editingItemId,
      sku,
      name,
      urduName,
      category: category || "General",
      unit: unit || "pcs",
      costPrice: Number(costPrice || 0),
      salePrice: Number(salePrice || 0),
      reorderLevel: Number(reorderLevel || 5),
      warehouseId: formWhId,
      initialQty: Number(initialQty || 0),
    });

    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Could not save item.",
      });
      return;
    }

    commitItems(res.nextItems);
    setShowItemForm(false);
    setFeedback({
      type: "success",
      message: editingItemId ? "Item updated." : "New item added to inventory.",
    });
  };

  const handleApplyAdjust = () => {
    if (!adjustItemId) {
      setFeedback({ type: "error", message: "Select an item to adjust stock." });
      return;
    }
    const res = adjustItemStock(settings, items, {
      itemId: adjustItemId,
      warehouseId: adjustWhId || defaultWhId,
      deltaQty: Number(adjustDelta),
    });
    if (!res.ok || !res.nextItems) {
      setFeedback({
        type: "error",
        message: res.error || "Stock adjustment failed.",
      });
      return;
    }
    commitItems(res.nextItems);
    setAdjustDelta("");
    setFeedback({ type: "success", message: "Warehouse stock updated." });
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-3 overflow-hidden"
    >
      {/* Lock Banner if Paid Service Locked */}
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

      {/* Feedback Banner */}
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-3"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Active SKUs</span>
            <PackagePlus className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">{summary.totalSkus}</div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-3"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Units</span>
            <Warehouse className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">{summary.totalUnits}</div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-3"
        >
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

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-3"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Low / Out of Stock</span>
            <TriangleAlert className="h-3.5 w-3.5 text-amber-400" />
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

      {/* Add / Edit Item Compact Panel */}
      {showItemForm && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-3 space-y-2.5 shrink-0"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">
              {editingItemId ? "Edit Item" : "New Inventory Item"}
            </span>
            <button
              type="button"
              onClick={() => setShowItemForm(false)}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              placeholder="Item Code / SKU (e.g. ITM-001)"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="text"
              placeholder="Item Name in English (e.g. Register)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="text"
              dir="rtl"
              placeholder="اردو نام (بل پر چھپنے کے لیے)"
              value={urduName}
              onChange={(e) => setUrduName(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
                fontFamily: "'Jameel Noori Nastaleeq', serif",
              }}
              className="px-2.5 py-1.5 text-sm outline-none"
            />

            <input
              type="text"
              placeholder="Category (e.g. Stationary)"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="text"
              placeholder="Unit (pcs, kg, box, dozen)"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="number"
              placeholder="Purchase / Cost Price"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="number"
              placeholder="Sale Price"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            <input
              type="number"
              placeholder="Low Stock Alert Qty"
              value={reorderLevel}
              onChange={(e) => setReorderLevel(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none"
            />

            {!editingItemId && (
              <div className="flex gap-1.5 sm:col-span-2">
                <select
                  aria-label="Opening Stock Warehouse"
                  value={formWhId}
                  onChange={(e) => setFormWhId(e.target.value)}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="px-2 py-1.5 text-xs outline-none flex-1 min-w-0"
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
                <input
                  type="number"
                  placeholder="Opening Stock Qty"
                  value={initialQty}
                  onChange={(e) => setInitialQty(e.target.value)}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="w-36 px-2.5 py-1.5 text-xs outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <ActionButton
              variant="primary"
              onClick={handleSaveItem}
              disabled={locked}
              className="px-3.5 py-1.5 text-xs"
            >
              <span>{editingItemId ? "Update Item" : "Save Item"}</span>
            </ActionButton>
          </div>
        </div>
      )}

      {/* Search, Filters, Quick Stock Adjust & Add Item Bar */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[170px] max-w-xs">
            <Search
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search SKU, English or Urdu name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="w-full pl-8 pr-2.5 py-1.5 text-xs outline-none"
            />
          </div>

          <SelectInput
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { value: "ALL", label: "All Categories" },
              ...categories.map((c) => ({ value: c, label: c })),
            ]}
            className="text-xs"
          />

          <SelectInput
            value={stockFilter}
            onChange={(e) =>
              setStockFilter(e.target.value as "ALL" | "LOW" | "OUT")
            }
            options={[
              { value: "ALL", label: "All Stock" },
              { value: "LOW", label: "Low Stock" },
              { value: "OUT", label: "Out of Stock" },
            ]}
            className="text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SlidersHorizontal
            style={{ color: "var(--sbt-text-muted)" }}
            className="h-3.5 w-3.5 shrink-0"
          />
          <select
            aria-label="Select Item for Adjustment"
            value={adjustItemId}
            onChange={(e) => setAdjustItemId(e.target.value)}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="px-2 py-1.5 text-xs outline-none max-w-[150px]"
          >
            <option value="">Select item to adjust</option>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.sku} - {it.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Warehouse for Adjustment"
            value={adjustWhId}
            onChange={(e) => setAdjustWhId(e.target.value)}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="px-2 py-1.5 text-xs outline-none max-w-[135px]"
          >
            {warehouses.length > 0 ? (
              warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))
            ) : (
              <option value="wh-main">Main WH</option>
            )}
          </select>

          <input
            type="number"
            value={adjustDelta}
            onChange={(e) => setAdjustDelta(e.target.value)}
            placeholder="Qty (+ / -)"
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="w-24 px-2 py-1.5 text-xs outline-none"
          />

          <ActionButton
            variant="secondary"
            onClick={handleApplyAdjust}
            disabled={locked}
            className="px-2.5 py-1.5 text-xs"
          >
            <span>Adjust</span>
          </ActionButton>

          <ActionButton
            variant="primary"
            onClick={openCreateForm}
            disabled={locked}
            icon={<Plus className="h-3.5 w-3.5" />}
            className="px-3 py-1.5 text-xs"
          >
            <span>Add Item</span>
          </ActionButton>
        </div>
      </div>

      {/* Inventory Table Container */}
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
              <th className="py-2.5 px-3 font-semibold">SKU</th>
              <th className="py-2.5 px-3 font-semibold">Item Name</th>
              <th className="py-2.5 px-3 font-semibold">Urdu Name</th>
              <th className="py-2.5 px-3 font-semibold">Category</th>
              <th className="py-2.5 px-3 font-semibold text-right">Cost</th>
              <th className="py-2.5 px-3 font-semibold text-right">Sale</th>
              <th className="py-2.5 px-3 font-semibold text-right">Stock</th>
              <th className="py-2.5 px-3 font-semibold text-right">Action</th>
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
                  No inventory items found matching your current filter.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => {
                const qty = getItemTotalStock(item, selectedWarehouseId);
                const isLow = qty > 0 && qty <= (item.reorderLevel || 0);
                const isOut = qty <= 0;

                return (
                  <tr
                    key={item.id}
                    style={{ borderBottom: "1px solid var(--sbt-border)" }}
                    className="hover:opacity-95"
                  >
                    <td className="py-2 px-3 font-mono text-[11px]">
                      {item.sku}
                    </td>
                    <td className="py-2 px-3 font-semibold">{item.name}</td>
                    <td
                      dir="rtl"
                      style={{
                        fontFamily: "'Jameel Noori Nastaleeq', serif",
                      }}
                      className="py-2 px-3 text-sm"
                    >
                      {item.urduName || "—"}
                    </td>
                    <td
                      style={{ color: "var(--sbt-text-muted)" }}
                      className="py-2 px-3"
                    >
                      {item.category || "General"}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {(item.costPrice || 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right">
                      {(item.salePrice || 0).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right font-bold">
                      <span
                        style={{
                          color: isOut
                            ? "var(--sbt-danger)"
                            : isLow
                              ? "#f59e0b"
                              : "#10b981",
                        }}
                      >
                        {qty}
                      </span>{" "}
                      <span
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="font-normal text-[11px]"
                      >
                        {item.unit || "pcs"}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        disabled={locked}
                        style={{ color: "var(--sbt-primary)" }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline disabled:opacity-40 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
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