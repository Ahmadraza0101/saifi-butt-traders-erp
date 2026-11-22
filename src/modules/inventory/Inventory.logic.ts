import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";

export interface InventoryItemRecord {
  id: string;
  sku: string;
  name: string;
  urduName?: string;
  category?: string;
  unit?: string;
  costPrice: number;
  salePrice: number;
  reorderLevel: number;
  warehouseStock: Record<string, number>;
  isActive?: boolean;
}

export interface InventorySummary {
  totalSkus: number;
  totalUnits: number;
  totalStockValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface StockAdjustmentPayload {
  itemId: string;
  warehouseId: string;
  deltaQty: number;
  reason?: string;
}

export interface InventoryActionResult {
  ok: boolean;
  error?: string;
  nextItems?: InventoryItemRecord[];
}

export function getItemsFromSettings(
  settings: ErpSettingsState
): InventoryItemRecord[] {
  const raw = (settings as unknown as { items?: unknown }).items;
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const rec = (item ?? {}) as Record<string, unknown>;
    const whMap: Record<string, number> = {};
    if (rec.warehouseStock && typeof rec.warehouseStock === "object") {
      Object.entries(rec.warehouseStock as Record<string, unknown>).forEach(
        ([k, v]) => {
          const num = Number(v);
          whMap[k] = Number.isFinite(num) ? num : 0;
        }
      );
    }
    return {
      id: String(rec.id ?? `itm-${idx + 1}`),
      sku: String(rec.sku ?? `SKU-${100 + idx}`).trim(),
      name: String(rec.name ?? "Unnamed Item").trim(),
      urduName: String(rec.urduName ?? "").trim(),
      category: String(rec.category ?? "General").trim(),
      unit: String(rec.unit ?? "pcs").trim(),
      costPrice: Number.isFinite(Number(rec.costPrice))
        ? Number(rec.costPrice)
        : 0,
      salePrice: Number.isFinite(Number(rec.salePrice))
        ? Number(rec.salePrice)
        : 0,
      reorderLevel: Number.isFinite(Number(rec.reorderLevel))
        ? Math.max(0, Number(rec.reorderLevel))
        : 5,
      warehouseStock: whMap,
      isActive: rec.isActive !== false,
    };
  });
}

export function getItemTotalStock(
  item: InventoryItemRecord,
  selectedWarehouseId?: string
): number {
  const map = item.warehouseStock ?? {};
  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    const val = Number(map[selectedWarehouseId] ?? 0);
    return Number.isFinite(val) ? val : 0;
  }
  return Object.values(map).reduce((sum, qty) => {
    const n = Number(qty);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);
}

export function calculateInventorySummary(
  items: InventoryItemRecord[],
  selectedWarehouseId?: string
): InventorySummary {
  const activeItems = items.filter((i) => i.isActive !== false);
  let totalUnits = 0;
  let totalStockValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const item of activeItems) {
    const qty = getItemTotalStock(item, selectedWarehouseId);
    totalUnits += qty;
    totalStockValue += qty * (Number(item.costPrice) || 0);

    if (qty <= 0) {
      outOfStockCount += 1;
    } else if (qty <= (Number(item.reorderLevel) || 0)) {
      lowStockCount += 1;
    }
  }

  return {
    totalSkus: activeItems.length,
    totalUnits,
    totalStockValue,
    lowStockCount,
    outOfStockCount,
  };
}

export function filterInventoryItems(
  items: InventoryItemRecord[],
  options: {
    search?: string;
    category?: string;
    stockFilter?: "ALL" | "LOW" | "OUT";
    selectedWarehouseId?: string;
  }
): InventoryItemRecord[] {
  const query = (options.search ?? "").trim().toLowerCase();
  const category = (options.category ?? "ALL").trim();
  const stockFilter = options.stockFilter ?? "ALL";

  return items.filter((item) => {
    if (item.isActive === false) return false;
    if (category !== "ALL" && (item.category || "General") !== category) {
      return false;
    }

    const qty = getItemTotalStock(item, options.selectedWarehouseId);
    if (stockFilter === "OUT" && qty > 0) return false;
    if (
      stockFilter === "LOW" &&
      (qty <= 0 || qty > (Number(item.reorderLevel) || 0))
    ) {
      return false;
    }

    if (query) {
      const hay =
        `${item.name} ${item.urduName ?? ""} ${item.sku} ${item.category ?? ""}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });
}

export function adjustItemStock(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  payload: StockAdjustmentPayload
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Inventory modifications are locked until paid service is active.",
    };
  }

  const delta = Number(payload.deltaQty);
  if (!Number.isFinite(delta) || delta === 0) {
    return { ok: false, error: "Enter a non-zero quantity adjustment." };
  }
  if (!payload.warehouseId) {
    return { ok: false, error: "Select a warehouse location." };
  }

  const idx = items.findIndex((i) => i.id === payload.itemId);
  if (idx === -1) {
    return { ok: false, error: "Selected item not found." };
  }

  const target = items[idx];
  const currentWhQty = Number(target.warehouseStock?.[payload.warehouseId] ?? 0);
  const nextWhQty = currentWhQty + delta;

  if (nextWhQty < 0) {
    return {
      ok: false,
      error: `Insufficient stock in selected warehouse (Available: ${currentWhQty}).`,
    };
  }

  const nextItems = [...items];
  nextItems[idx] = {
    ...target,
    warehouseStock: {
      ...(target.warehouseStock ?? {}),
      [payload.warehouseId]: nextWhQty,
    },
  };

  return { ok: true, nextItems };
}

export function upsertInventoryItem(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  input: {
    id?: string;
    sku: string;
    name: string;
    urduName?: string;
    category: string;
    unit: string;
    costPrice: number;
    salePrice: number;
    reorderLevel: number;
    warehouseId?: string;
    initialQty?: number;
  }
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Adding or editing items is locked until paid service is active.",
    };
  }

  const sku = (input.sku ?? "").trim();
  const name = (input.name ?? "").trim();
  const urduName = (input.urduName ?? "").trim();

  if (!sku) return { ok: false, error: "Item SKU / Code is required." };
  if (!name) return { ok: false, error: "English item name is required." };

  const duplicateSku = items.some(
    (i) =>
      i.isActive !== false &&
      i.sku.toLowerCase() === sku.toLowerCase() &&
      i.id !== input.id
  );
  if (duplicateSku) {
    return { ok: false, error: `SKU "${sku}" already exists.` };
  }

  const costPrice = Math.max(0, Number(input.costPrice) || 0);
  const salePrice = Math.max(0, Number(input.salePrice) || 0);
  const reorderLevel = Math.max(0, Number(input.reorderLevel) || 0);

  if (input.id) {
    const idx = items.findIndex((i) => i.id === input.id);
    if (idx === -1) return { ok: false, error: "Item not found to update." };

    const nextItems = [...items];
    nextItems[idx] = {
      ...items[idx],
      sku,
      name,
      urduName,
      category: (input.category ?? "General").trim() || "General",
      unit: (input.unit ?? "pcs").trim() || "pcs",
      costPrice,
      salePrice,
      reorderLevel,
    };
    return { ok: true, nextItems };
  }

  const warehouseStock: Record<string, number> = {};
  const initQty = Math.max(0, Number(input.initialQty) || 0);
  if (input.warehouseId && initQty > 0) {
    warehouseStock[input.warehouseId] = initQty;
  }

  const created: InventoryItemRecord = {
    id: `itm-${Date.now()}`,
    sku,
    name,
    urduName,
    category: (input.category ?? "General").trim() || "General",
    unit: (input.unit ?? "pcs").trim() || "pcs",
    costPrice,
    salePrice,
    reorderLevel,
    warehouseStock,
    isActive: true,
  };

  return { ok: true, nextItems: [created, ...items] };
}