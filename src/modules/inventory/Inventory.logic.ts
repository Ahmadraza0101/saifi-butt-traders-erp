import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";

export type InventoryStockUnitMode = "pcs" | "pack";

export interface InventoryItemRecord {
  id: string;
  sku: string;
  name: string;
  urduName?: string;
  category?: string;
  unit?: string;
  packType?: string; // e.g., "Jar", "Box", "Dozen", "Pouch", "Carton"
  packSize?: number; // e.g., subUnitQty * innerQty
  masterUnit?: string; // e.g., "Carton", "Sack"
  subUnit?: string; // e.g., "Box", "Dozen", "Jar", "Sack"
  subUnitQty?: number; // how many sub units make 1 master unit
  innerQty?: number; // how many base pcs make 1 sub unit
  costPrice: number; // cost per single base unit (pcs)
  salePrice: number; // sale price per single base unit (pcs)
  reorderLevel: number;
  warehouseStock: Record<string, number>;
  isActive?: boolean;
}

export interface InventoryUnitBreakdown {
  masterUnitLabel: string;
  subUnitLabel: string;
  subUnitQtyPerMaster: number;
  innerPcsPerSubUnit: number;
  subUnitsInStock: number;
  masterUnitsInStock: number;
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
  unitMode?: InventoryStockUnitMode;
  reason?: string;
}

export interface MultiUnitStockAdjustmentPayload {
  itemId: string;
  warehouseId: string;
  cartonQty?: number;
  subUnitQty?: number;
  reason?: string;
}

export interface InventoryActionResult {
  ok: boolean;
  error?: string;
  nextItems?: InventoryItemRecord[];
  addedPieces?: number;
}

export function formatItemNumber(index: number): string {
  const safeNum = Math.max(1, Math.floor(Number(index) || 1));
  return String(safeNum).padStart(2, "0");
}

export function formatCleanNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

export function getPackSizeForItem(item: Partial<InventoryItemRecord>): number {
  const subQty = Number(item.subUnitQty ?? 0);
  const inner = Number(item.innerQty ?? 0);
  if (Number.isFinite(subQty) && subQty > 0 && Number.isFinite(inner) && inner > 0) {
    return Math.round(subQty * inner);
  }
  const directPackSize = Number(item.packSize ?? 0);
  if (Number.isFinite(directPackSize) && directPackSize > 0) {
    return Math.round(directPackSize);
  }
  return 0;
}

export function getItemUnitBreakdown(
  item: Partial<InventoryItemRecord>,
  totalPcs: number
): InventoryUnitBreakdown {
  const safePcs = Number.isFinite(Number(totalPcs)) ? Number(totalPcs) : 0;
  const masterUnitLabel = (item.masterUnit ?? "").trim();
  const subUnitLabel = (item.subUnit ?? item.packType ?? "").trim();

  const subUnitQtyPerMaster =
    typeof item.subUnitQty === "number" &&
    Number.isFinite(item.subUnitQty) &&
    item.subUnitQty > 0
      ? item.subUnitQty
      : 0;

  const innerPcsPerSubUnit =
    typeof item.innerQty === "number" &&
    Number.isFinite(item.innerQty) &&
    item.innerQty > 0
      ? item.innerQty
      : 0;

  const subUnitsInStock =
    innerPcsPerSubUnit > 0 ? safePcs / innerPcsPerSubUnit : 0;

  const masterUnitsInStock =
    subUnitQtyPerMaster > 0 ? subUnitsInStock / subUnitQtyPerMaster : 0;

  return {
    masterUnitLabel,
    subUnitLabel,
    subUnitQtyPerMaster,
    innerPcsPerSubUnit,
    subUnitsInStock,
    masterUnitsInStock,
  };
}

export function convertBetweenUnits(
  qty: number,
  fromMultiplier = 1,
  toMultiplier = 1
): number {
  const safeQty = Number(qty);
  if (!Number.isFinite(safeQty)) return 0;
  const safeFrom = Math.max(1, Number(fromMultiplier) || 1);
  const safeTo = Math.max(1, Number(toMultiplier) || 1);
  return Number(((safeQty * safeFrom) / safeTo).toFixed(4));
}

export function getUnitRateFromBaseRate(
  basePieceRate: number,
  multiplier = 1
): number {
  const safeRate = Math.max(0, Number(basePieceRate) || 0);
  const safeMult = Math.max(1, Number(multiplier) || 1);
  return Number((safeRate * safeMult).toFixed(2));
}

export function formatStockWithPackBreakdown(
  totalPieces: number,
  item: Pick<InventoryItemRecord, "unit" | "packType" | "packSize">
): string {
  const safePieces = Number(totalPieces) || 0;
  const baseUnit = (item.unit || "pcs").trim();
  const packSize = getPackSizeForItem(item);
  const packLabel = (item.packType || "").trim();

  if (packSize <= 1 || !packLabel) {
    return `${safePieces} ${baseUnit}`;
  }

  const fullPacks = Math.floor(safePieces / packSize);
  const loosePcs = Number((safePieces - fullPacks * packSize).toFixed(2));

  if (loosePcs === 0) {
    return `${fullPacks} ${packLabel} (${safePieces} ${baseUnit})`;
  }
  return `${fullPacks} ${packLabel} + ${loosePcs} ${baseUnit} (${safePieces} total)`;
}

export function getUniqueInventoryCategories(
  items: InventoryItemRecord[]
): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (item.isActive === false) continue;
    const cat = (item.category || "").trim();
    if (cat) set.add(cat);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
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

    const subUnitQty =
      Number.isFinite(Number(rec.subUnitQty)) && Number(rec.subUnitQty) > 0
        ? Number(rec.subUnitQty)
        : 0;
    const innerQty =
      Number.isFinite(Number(rec.innerQty)) && Number(rec.innerQty) > 0
        ? Number(rec.innerQty)
        : 0;

    return {
      id: String(rec.id ?? `itm-${idx + 1}`),
      sku: String(rec.sku ?? formatItemNumber(idx + 1)).trim(),
      name: String(rec.name ?? "").trim(),
      urduName: String(rec.urduName ?? "").trim(),
      category: String(rec.category ?? "").trim(),
      unit: String(rec.unit ?? "pcs").trim() || "pcs",
      packType: String(rec.packType ?? "").trim(),
      packSize: Number(rec.packSize ?? 0) || subUnitQty * innerQty,
      masterUnit: String(rec.masterUnit ?? "").trim(),
      subUnit: String(rec.subUnit ?? "").trim(),
      subUnitQty,
      innerQty,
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
    if (category !== "ALL" && (item.category || "") !== category) {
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
        `${item.name} ${item.urduName ?? ""} ${item.sku} ${item.category ?? ""} ${item.packType ?? ""} ${item.masterUnit ?? ""} ${item.subUnit ?? ""}`.toLowerCase();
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

  const rawDelta = Number(payload.deltaQty);
  if (!Number.isFinite(rawDelta) || rawDelta === 0) {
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
  const multiplier =
    payload.unitMode === "pack" ? Math.max(1, getPackSizeForItem(target)) : 1;
  const effectiveDelta = Number((rawDelta * multiplier).toFixed(4));

  const currentWhQty = Number(target.warehouseStock?.[payload.warehouseId] ?? 0);
  const nextWhQty = Number((currentWhQty + effectiveDelta).toFixed(4));

  const allowNegativeStock = Boolean(
    settings.inventoryRules?.allowNegativeStock
  );

  if (!allowNegativeStock && nextWhQty < 0) {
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
      [payload.warehouseId]: allowNegativeStock
        ? nextWhQty
        : Math.max(0, nextWhQty),
    },
  };

  return { ok: true, nextItems, addedPieces: effectiveDelta };
}

export function adjustItemStockWithUnits(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  payload: MultiUnitStockAdjustmentPayload
): InventoryActionResult {
  const target = items.find((i) => i.id === payload.itemId);
  if (!target) {
    return { ok: false, error: "Selected item not found." };
  }

  const cartons = Math.max(0, Number(payload.cartonQty ?? 0) || 0);
  const subUnits = Math.max(0, Number(payload.subUnitQty ?? 0) || 0);

  if (cartons <= 0 && subUnits <= 0) {
    return {
      ok: false,
      error: "Enter Carton Qty (+) or Sub Unit Qty (+) greater than 0.",
    };
  }

  const breakdown = getItemUnitBreakdown(target, 0);
  if (breakdown.innerPcsPerSubUnit <= 0) {
    return {
      ok: false,
      error: "Item Inner Qty is not configured.",
    };
  }
  if (cartons > 0 && breakdown.subUnitQtyPerMaster <= 0) {
    return {
      ok: false,
      error: "Item Sub Unit Qty is not configured.",
    };
  }

  const pcsFromCartons =
    cartons * breakdown.subUnitQtyPerMaster * breakdown.innerPcsPerSubUnit;
  const pcsFromSubUnits = subUnits * breakdown.innerPcsPerSubUnit;
  const totalPcsToAdd = Number((pcsFromCartons + pcsFromSubUnits).toFixed(4));

  return adjustItemStock(settings, items, {
    itemId: payload.itemId,
    warehouseId: payload.warehouseId,
    deltaQty: totalPcsToAdd,
    unitMode: "pcs",
    reason: payload.reason,
  });
}

export function upsertInventoryItem(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  input: {
    id?: string;
    sku?: string;
    name: string;
    urduName?: string;
    category?: string;
    unit?: string;
    packType?: string;
    packSize?: number;
    masterUnit?: string;
    subUnit?: string;
    subUnitQty?: number;
    innerQty?: number;
    costPrice?: number;
    salePrice?: number;
    reorderLevel?: number;
    warehouseId?: string;
    initialQty?: number;
    initialQtyUnitMode?: InventoryStockUnitMode;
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

  const name = (input.name ?? "").trim();
  const urduName = (input.urduName ?? "").trim();
  const category = (input.category ?? "").trim();
  const masterUnit = (input.masterUnit ?? "").trim();
  const subUnit = (input.subUnit ?? "").trim();
  const subUnitQty = Number(input.subUnitQty ?? 0);
  const innerQty = Number(input.innerQty ?? 0);
  const costPrice = Number(input.costPrice ?? 0);

  if (!name) return { ok: false, error: "Item Name is required." };
  if (!urduName) return { ok: false, error: "Urdu Name is required." };
  if (!category) return { ok: false, error: "Category is required." };
  if (!masterUnit) return { ok: false, error: "Master Unit is required." };
  if (!subUnit) return { ok: false, error: "Sub Unit is required." };
  if (!Number.isFinite(subUnitQty) || subUnitQty <= 0) {
    return { ok: false, error: "Sub Unit Qty must be greater than 0." };
  }
  if (!Number.isFinite(innerQty) || innerQty <= 0) {
    return { ok: false, error: "Inner Qty must be greater than 0." };
  }
  if (!Number.isFinite(costPrice) || costPrice <= 0) {
    return { ok: false, error: "Cost / Purchase must be greater than 0." };
  }

  const existingItem = input.id
    ? items.find((i) => i.id === input.id)
    : undefined;
  const nextSerialNo = formatItemNumber(items.length + 1);
  const sku = (input.sku ?? existingItem?.sku ?? nextSerialNo).trim();

  const duplicateSku = items.some(
    (i) =>
      i.isActive !== false &&
      i.sku.toLowerCase() === sku.toLowerCase() &&
      i.id !== input.id
  );
  if (duplicateSku && input.sku) {
    return { ok: false, error: `Item number "${sku}" already exists.` };
  }

  const unit = (input.unit ?? "pcs").trim() || "pcs";
  const packType = (input.packType ?? subUnit).trim();
  const packSize = Math.round(subUnitQty * innerQty);
  const salePrice = Math.max(0, Number(input.salePrice ?? 0) || 0);
  const reorderLevel = Math.max(0, Number(input.reorderLevel ?? 5) || 0);

  if (input.id) {
    const idx = items.findIndex((i) => i.id === input.id);
    if (idx === -1) return { ok: false, error: "Item not found to update." };

    const nextItems = [...items];
    nextItems[idx] = {
      ...items[idx],
      sku: items[idx].sku || sku,
      name,
      urduName,
      category,
      unit,
      packType,
      packSize,
      masterUnit,
      subUnit,
      subUnitQty,
      innerQty,
      costPrice,
      salePrice,
      reorderLevel,
    };
    return { ok: true, nextItems };
  }

  const warehouseStock: Record<string, number> = {};
  const rawInitQty = Math.max(0, Number(input.initialQty) || 0);
  const initMultiplier =
    input.initialQtyUnitMode === "pack" ? Math.max(1, packSize) : 1;
  const initQty = Number((rawInitQty * initMultiplier).toFixed(4));

  if (input.warehouseId && initQty > 0) {
    warehouseStock[input.warehouseId] = initQty;
  }

  const created: InventoryItemRecord = {
    id: `itm-${Date.now()}`,
    sku,
    name,
    urduName,
    category,
    unit,
    packType,
    packSize,
    masterUnit,
    subUnit,
    subUnitQty,
    innerQty,
    costPrice,
    salePrice,
    reorderLevel,
    warehouseStock,
    isActive: true,
  };

  return { ok: true, nextItems: [...items, created] };
}