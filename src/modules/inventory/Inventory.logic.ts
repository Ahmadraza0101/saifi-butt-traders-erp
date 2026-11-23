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
  packType?: string; // e.g., "Jar", "Box", "Pouch", "Dozen", "Carton"
  packSize?: number; // e.g., 48 for Jar, 12 for Box/Pouch/Dozen
  masterUnit?: string; // e.g., "Carton", "Sack"
  subUnit?: string; // e.g., "Box", "Jar", "Sack"
  subUnitQty?: number; // how many sub units make 1 master unit (e.g., 200)
  innerQty?: number; // how many base pcs make 1 sub unit (e.g., 12)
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

export function formatCleanNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

export function inferPackTypeFromText(
  packType?: string,
  unit?: string
): string {
  const explicit = (packType ?? "").trim();
  if (explicit) return explicit;

  const u = (unit ?? "").trim().toLowerCase();
  if (u.includes("jar")) return "Jar";
  if (u.includes("pouch")) return "Pouch";
  if (u.includes("box")) return "Box";
  if (u.includes("dozen")) return "Dozen";
  if (u.includes("carton") || u.includes("ctn")) return "Carton";
  if (u.includes("pack")) return "Pack";
  return "Pack";
}

export function getPackSizeForItem(item: Partial<InventoryItemRecord>): number {
  const raw = item as unknown as {
    packSize?: unknown;
    unitsPerPack?: unknown;
    pcsPerPack?: unknown;
    itemsPerJar?: unknown;
    itemsPerBox?: unknown;
    itemsPerPouch?: unknown;
    itemsPerCarton?: unknown;
    subUnitQty?: unknown;
    innerQty?: unknown;
    unit?: unknown;
  };

  const subQty = Number(raw.subUnitQty ?? 0);
  const inner = Number(raw.innerQty ?? 0);
  if (Number.isFinite(subQty) && subQty > 0 && Number.isFinite(inner) && inner > 0) {
    return Math.round(subQty * inner);
  }

  const candidate = Number(
    raw.packSize ??
      raw.unitsPerPack ??
      raw.pcsPerPack ??
      raw.itemsPerJar ??
      raw.itemsPerBox ??
      raw.itemsPerPouch ??
      raw.itemsPerCarton ??
      0
  );

  if (Number.isFinite(candidate) && candidate > 1) {
    return Math.round(candidate);
  }

  const unitLower = String(raw.unit ?? item.unit ?? "").trim().toLowerCase();
  if (unitLower.includes("dozen")) return 12;

  return 1;
}

export function getItemUnitBreakdown(
  item: Partial<InventoryItemRecord>,
  totalPcs: number
): InventoryUnitBreakdown {
  const safePcs = Number.isFinite(Number(totalPcs)) ? Number(totalPcs) : 0;
  const masterUnitLabel = (item.masterUnit ?? "Carton").trim() || "Carton";
  const subUnitLabel =
    (item.subUnit ?? item.packType ?? "Box").trim() || "Box";

  const fallbackPack = getPackSizeForItem(item);

  const subUnitQtyPerMaster =
    typeof item.subUnitQty === "number" &&
    Number.isFinite(item.subUnitQty) &&
    item.subUnitQty > 0
      ? item.subUnitQty
      : fallbackPack > 1
        ? fallbackPack
        : 1;

  const innerPcsPerSubUnit =
    typeof item.innerQty === "number" &&
    Number.isFinite(item.innerQty) &&
    item.innerQty > 0
      ? item.innerQty
      : fallbackPack > 1
        ? fallbackPack
        : 1;

  const subUnitsInStock =
    innerPcsPerSubUnit > 0 ? safePcs / innerPcsPerSubUnit : safePcs;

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

/**
 * Converts a quantity between two unit multipliers (e.g. from pack=48 to pcs=1, or pcs=1 to pack=48).
 */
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

/**
 * Calculates unit selling/cost price from single-piece base rate.
 * Example: single piece rate = 80, multiplier = 1 -> 80; multiplier = 48 -> 3840.
 */
export function getUnitRateFromBaseRate(
  basePieceRate: number,
  multiplier = 1
): number {
  const safeRate = Math.max(0, Number(basePieceRate) || 0);
  const safeMult = Math.max(1, Number(multiplier) || 1);
  return Number((safeRate * safeMult).toFixed(2));
}

/**
 * Formats stock breakdown like "2 Jar (96 pcs)" or "1 Box + 4 pcs" when packSize > 1.
 */
export function formatStockWithPackBreakdown(
  totalPieces: number,
  item: Pick<InventoryItemRecord, "unit" | "packType" | "packSize">
): string {
  const safePieces = Number(totalPieces) || 0;
  const baseUnit = (item.unit || "pcs").trim() || "pcs";
  const packSize = getPackSizeForItem(item);
  const packLabel = inferPackTypeFromText(item.packType, item.unit);

  if (packSize <= 1) {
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

    const unit = String(rec.unit ?? "pcs").trim() || "pcs";
    const subUnitQty =
      Number.isFinite(Number(rec.subUnitQty)) && Number(rec.subUnitQty) > 0
        ? Number(rec.subUnitQty)
        : undefined;
    const innerQty =
      Number.isFinite(Number(rec.innerQty)) && Number(rec.innerQty) > 0
        ? Number(rec.innerQty)
        : undefined;

    const packSize = getPackSizeForItem({
      unit,
      packSize: Number(rec.packSize ?? 0),
      subUnitQty,
      innerQty,
    });
    const packType = inferPackTypeFromText(
      rec.packType !== undefined ? String(rec.packType) : undefined,
      unit
    );
    const masterUnit =
      String(rec.masterUnit ?? "Carton").trim() || "Carton";
    const subUnit = String(rec.subUnit ?? packType).trim() || packType;

    return {
      id: String(rec.id ?? `itm-${idx + 1}`),
      sku: String(rec.sku ?? `SKU-${100 + idx}`).trim(),
      name: String(rec.name ?? "Unnamed Item").trim(),
      urduName: String(rec.urduName ?? "").trim(),
      category: String(rec.category ?? "General").trim(),
      unit,
      packType,
      packSize,
      masterUnit,
      subUnit,
      subUnitQty: subUnitQty ?? (packSize > 1 ? packSize : 1),
      innerQty: innerQty ?? (packSize > 1 ? packSize : 1),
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
    payload.unitMode === "pack" ? getPackSizeForItem(target) : 1;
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

/**
 * Adds stock using Carton Qty (+) and/or Sub Unit Qty (+), converting both to base pieces.
 */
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
    sku: string;
    name: string;
    urduName?: string;
    category: string;
    unit: string;
    packType?: string;
    packSize?: number;
    masterUnit?: string;
    subUnit?: string;
    subUnitQty?: number;
    innerQty?: number;
    costPrice: number;
    salePrice: number;
    reorderLevel: number;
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

  const unit = (input.unit ?? "pcs").trim() || "pcs";
  const parsedSubQty = Math.max(0, Number(input.subUnitQty ?? 0) || 0);
  const parsedInnerQty = Math.max(0, Number(input.innerQty ?? 0) || 0);

  const effectiveSubUnitQty =
    parsedSubQty > 0
      ? parsedSubQty
      : input.packSize && input.packSize > 1
        ? input.packSize
        : 1;
  const effectiveInnerQty =
    parsedInnerQty > 0
      ? parsedInnerQty
      : input.packSize && input.packSize > 1
        ? input.packSize
        : 1;

  const packSize = getPackSizeForItem({
    unit,
    packSize:
      input.packSize && input.packSize > 1
        ? input.packSize
        : effectiveSubUnitQty * effectiveInnerQty,
    subUnitQty: effectiveSubUnitQty,
    innerQty: effectiveInnerQty,
  });
  const packType = inferPackTypeFromText(input.packType ?? input.subUnit, unit);
  const masterUnit = (input.masterUnit ?? "Carton").trim() || "Carton";
  const subUnit = (input.subUnit ?? packType).trim() || packType;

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
      unit,
      packType,
      packSize,
      masterUnit,
      subUnit,
      subUnitQty: effectiveSubUnitQty,
      innerQty: effectiveInnerQty,
      costPrice,
      salePrice,
      reorderLevel,
    };
    return { ok: true, nextItems };
  }

  const warehouseStock: Record<string, number> = {};
  const rawInitQty = Math.max(0, Number(input.initialQty) || 0);
  const initMultiplier = input.initialQtyUnitMode === "pack" ? packSize : 1;
  const initQty = Number((rawInitQty * initMultiplier).toFixed(4));

  if (input.warehouseId && initQty > 0) {
    warehouseStock[input.warehouseId] = initQty;
  }

  const created: InventoryItemRecord = {
    id: `itm-${Date.now()}`,
    sku,
    name,
    urduName,
    category: (input.category ?? "General").trim() || "General",
    unit,
    packType,
    packSize,
    masterUnit,
    subUnit,
    subUnitQty: effectiveSubUnitQty,
    innerQty: effectiveInnerQty,
    costPrice,
    salePrice,
    reorderLevel,
    warehouseStock,
    isActive: true,
  };

  return { ok: true, nextItems: [...items, created] };
}