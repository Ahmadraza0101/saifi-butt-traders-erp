import type React from "react";
import type { SelectOptionItem } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState } from "@/types/erp.types";

export type InventoryStockUnitMode = "pcs" | "pack";
export type InventoryStockFilterMode = "ALL" | "LOW" | "OUT" | "HEALTHY";
export type InventoryAdjustmentType =
  | "STOCK_IN"
  | "STOCK_OUT"
  | "DAMAGE"
  | "CYCLE_COUNT";

export type InventorySortField =
  | "sku"
  | "name"
  | "category"
  | "stock"
  | "costPrice"
  | "valuation";

export type InventorySortDirection = "asc" | "desc";

export interface InventoryItemRecord {
  id: string;
  sku: string;
  barcode?: string;
  name: string;
  urduName?: string;
  category?: string;
  brand?: string;
  unit?: string;
  packType?: string;
  packSize?: number;
  masterUnit?: string;
  subUnit?: string;
  subUnitQty?: number;
  innerQty?: number;
  costPrice: number;
  salePrice: number;
  reorderLevel: number;
  warehouseStock: Record<string, number>;
  updatedAt?: string;
  isActive?: boolean;
}

export type InventoryAuditMovementType =
  | "OPENING"
  | "STOCK_IN"
  | "STOCK_OUT"
  | "DAMAGE"
  | "CYCLE_COUNT"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "ITEM_UPDATED"
  | "ITEM_DELETED";

export type AuditMovementFilter = "ALL" | InventoryAuditMovementType;

export interface InventoryAuditEntry {
  id: string;
  timestamp: string;
  itemId: string;
  sku: string;
  itemName: string;
  warehouseId: string;
  warehouseName: string;
  type: InventoryAuditMovementType;
  deltaPcs: number;
  balanceAfterPcs: number;
  reason: string;
}

export interface InventoryUnitBreakdown {
  masterUnitLabel: string;
  subUnitLabel: string;
  subUnitQtyPerMaster: number;
  innerPcsPerSubUnit: number;
  totalPcsPerMaster: number;
  fullMasterUnits: number;
  remainingSubUnits: number;
  remainingLoosePcs: number;
  subUnitsInStock: number;
  masterUnitsInStock: number;
}

export interface InventorySummary {
  totalSkus: number;
  totalUnits: number;
  totalMasterCartons: number;
  totalStockValue: number;
  potentialRetailValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  healthyStockCount: number;
}

export interface StockAdjustmentPayload {
  itemId: string;
  warehouseId: string;
  deltaQty: number;
  unitMode?: InventoryStockUnitMode;
  adjustmentType?: InventoryAdjustmentType;
  reason?: string;
}

export interface MultiUnitStockAdjustmentPayload {
  itemId: string;
  warehouseId: string;
  adjustmentType?: InventoryAdjustmentType;
  cartonQty?: number;
  subUnitQty?: number;
  loosePcsQty?: number;
  exactCountPcs?: number;
  reason?: string;
}

export interface WarehouseTransferPayload {
  itemId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  cartonQty?: number;
  subUnitQty?: number;
  loosePcsQty?: number;
  reason?: string;
}

export interface ReturnedOrderLineInput {
  itemId?: string;
  productId?: string;
  name?: string;
  unit?: string;
  qty?: number;
  packMultiplier?: number;
  returnUnits?: number;
}

export interface ReturnInvoiceStockInput {
  invoiceNumber?: string;
  warehouseId?: string;
  items: ReturnedOrderLineInput[];
}

export interface UpsertInventoryItemInput {
  id?: string;
  sku?: string;
  barcode?: string;
  name: string;
  urduName?: string;
  category?: string;
  brand?: string;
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

export interface InventoryActionResult {
  ok: boolean;
  error?: string;
  nextItems?: InventoryItemRecord[];
  addedPieces?: number;
  savedItem?: InventoryItemRecord;
  auditEntries?: InventoryAuditEntry[];
}

export interface DoiMetricsResult {
  formattedDays: string;
  dailyBurnRate: number;
  spanDays: number;
}

export interface TurnoverMetricsResult {
  ratio: number;
  formattedRatio: string;
  outboundPcs: number;
  outboundCostValue: number;
}

export interface CsvImportResult {
  ok: boolean;
  error?: string;
  nextItems?: InventoryItemRecord[];
  appendedLogs?: InventoryAuditEntry[];
  importedCount: number;
  skippedCount: number;
}

export const AUDIT_STORAGE_KEY = "sbt_inventory_audit_log_v1";

export const MASTER_UNIT_OPTIONS: SelectOptionItem[] = [
  { value: "Carton", label: "Carton" },
  { value: "Sack", label: "Sack" },
  { value: "Bundle", label: "Bundle" },
];

export const SUB_UNIT_OPTIONS: SelectOptionItem[] = [
  { value: "Box", label: "Box" },
  { value: "Dozen", label: "Dozen" },
  { value: "Jar", label: "Jar" },
  { value: "Pack", label: "Pack" },
  { value: "Sack", label: "Sack" },
];

export const ADJUSTMENT_MODE_OPTIONS: SelectOptionItem[] = [
  { value: "STOCK_IN", label: "Stock In (+)" },
  { value: "STOCK_OUT", label: "Stock Out (-)" },
  { value: "DAMAGE", label: "Damage / Expiry" },
  { value: "CYCLE_COUNT", label: "Physical Count" },
];

export const SORT_OPTIONS: SelectOptionItem[] = [
  { value: "sku:asc", label: "Sort: Item No (01 → 99)" },
  { value: "name:asc", label: "Sort: Name (A → Z)" },
  { value: "stock:desc", label: "Sort: Highest Stock First" },
  { value: "stock:asc", label: "Sort: Lowest Stock First" },
  { value: "valuation:desc", label: "Sort: Highest Value First" },
  { value: "costPrice:desc", label: "Sort: Highest Cost First" },
];

export const AUDIT_TYPE_OPTIONS: SelectOptionItem[] = [
  { value: "ALL", label: "All Movements" },
  { value: "STOCK_IN", label: "Stock In (+)" },
  { value: "STOCK_OUT", label: "Stock Out (-)" },
  { value: "TRANSFER_OUT", label: "Transfer Out" },
  { value: "TRANSFER_IN", label: "Transfer In" },
  { value: "DAMAGE", label: "Damage / Write-off" },
  { value: "CYCLE_COUNT", label: "Physical Count" },
  { value: "OPENING", label: "Opening Stock" },
  { value: "ITEM_UPDATED", label: "Item Updated" },
  { value: "ITEM_DELETED", label: "Item Deleted" },
];

function toSafeFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function roundQuantity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundUnitRate(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function resolveDefaultWarehouseIdFromSettings(
  settings: ErpSettingsState,
  selectedWarehouseId?: string
): string {
  const activeWarehouses = (settings.warehouses ?? []).filter(
    (w) => w && w.isActive !== false
  );
  if (
    selectedWarehouseId &&
    selectedWarehouseId !== "ALL" &&
    activeWarehouses.some((w) => w.id === selectedWarehouseId)
  ) {
    return selectedWarehouseId;
  }
  const configuredDefaultId = (
    settings as ErpSettingsState & { defaultWarehouseId?: string }
  ).defaultWarehouseId;
  if (
    configuredDefaultId &&
    activeWarehouses.some((w) => w.id === configuredDefaultId)
  ) {
    return configuredDefaultId;
  }
  return activeWarehouses[0]?.id || "wh-main";
}

export function blockNonPositiveNumericKeys(
  e: React.KeyboardEvent<HTMLInputElement>,
  allowDecimal = false
): void {
  const blocked = allowDecimal ? ["-", "+", "e", "E"] : ["-", "+", ".", "e", "E"];
  if (blocked.includes(e.key)) {
    e.preventDefault();
  }
}

export function sanitizeNonNegativeInput(
  raw: string,
  allowDecimal = false
): string {
  if (raw === "") return "";
  if (!allowDecimal) {
    const cleaned = raw.replace(/[^0-9]/g, "");
    if (!cleaned) return "";
    const num = Number(cleaned);
    return Number.isFinite(num) && num >= 0 ? cleaned : "";
  }

  const stripped = raw.replace(/[^0-9.]/g, "");
  if (!stripped) return "";
  const firstDotIndex = stripped.indexOf(".");
  const normalized =
    firstDotIndex === -1
      ? stripped
      : stripped.slice(0, firstDotIndex + 1) +
        stripped.slice(firstDotIndex + 1).replace(/\./g, "");

  if (normalized === ".") return "0.";
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return "";
  return normalized;
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const normalized = csvText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function parseNumericCell(raw?: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function parsePackSpecFromCombinedText(raw?: string): {
  masterUnit?: string;
  subUnit?: string;
  subUnitQty?: number;
  innerQty?: number;
} {
  if (!raw) return {};
  const match = raw.match(
    /(?:1\s+)?([A-Za-z]+)\s*=\s*(\d+(?:\.\d+)?)\s+([A-Za-z]+)(?:\s*\((\d+(?:\.\d+)?)\s*pcs\))?/i
  );
  if (!match) return {};

  const masterUnit = match[1]?.trim();
  const subUnitQty = Number(match[2] || 0);
  const subUnit = match[3]?.trim();
  const totalPcs = Number(match[4] || 0);
  const innerQty =
    totalPcs > 0 && subUnitQty > 0 ? Math.round(totalPcs / subUnitQty) : 0;

  return {
    ...(masterUnit ? { masterUnit } : {}),
    ...(subUnit ? { subUnit } : {}),
    ...(subUnitQty > 0 ? { subUnitQty } : {}),
    ...(innerQty > 0 ? { innerQty } : {}),
  };
}

export function loadInitialAuditLogs(
  settings: ErpSettingsState
): InventoryAuditEntry[] {
  const settingsLogs = (
    settings as ErpSettingsState & {
      inventoryAuditLog?: InventoryAuditEntry[];
    }
  ).inventoryAuditLog;
  if (Array.isArray(settingsLogs) && settingsLogs.length > 0) {
    return settingsLogs;
  }
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAuditLogsToStorage(next: InventoryAuditEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function appendAuditLogEntries(
  existingLogs: InventoryAuditEntry[],
  entries?: InventoryAuditEntry[]
): InventoryAuditEntry[] {
  if (!entries || entries.length === 0) return existingLogs;
  return [...entries, ...existingLogs].slice(0, 300);
}

export function filterAuditLogEntries(
  logs: InventoryAuditEntry[],
  filters: {
    type?: AuditMovementFilter;
    warehouseId?: string;
  }
): InventoryAuditEntry[] {
  const typeFilter = filters.type ?? "ALL";
  const whFilter = filters.warehouseId ?? "ALL";

  return logs.filter((entry) => {
    if (typeFilter !== "ALL" && entry.type !== typeFilter) return false;
    if (whFilter !== "ALL" && entry.warehouseId !== whFilter) return false;
    return true;
  });
}

export function getPerPieceCost(
  item: Pick<InventoryItemRecord, "costPrice" | "innerQty">
): number {
  const subUnitCost = Math.max(0, toSafeFiniteNumber(item?.costPrice, 0));
  const innerQty = toSafeFiniteNumber(item?.innerQty, 0);
  if (subUnitCost <= 0) return 0;
  if (innerQty > 0) {
    return roundUnitRate(subUnitCost / innerQty);
  }
  return roundUnitRate(subUnitCost);
}

export function calculateItemStockValuation(
  item: Pick<InventoryItemRecord, "costPrice" | "innerQty">,
  totalPcs: number
): number {
  const safePcs = Math.max(0, toSafeFiniteNumber(totalPcs, 0));
  const subUnitCost = Math.max(0, toSafeFiniteNumber(item?.costPrice, 0));
  const innerQty = toSafeFiniteNumber(item?.innerQty, 0);

  if (safePcs <= 0 || subUnitCost <= 0) return 0;
  if (innerQty > 0) {
    return roundCurrency((safePcs * subUnitCost) / innerQty);
  }
  return roundCurrency(safePcs * subUnitCost);
}

function resolveWarehouseLabel(
  settings: ErpSettingsState,
  warehouseId: string
): string {
  const found = (settings.warehouses ?? []).find((w) => w.id === warehouseId);
  return found?.name || warehouseId || "Main Warehouse";
}

function buildAuditId(): string {
  return `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatItemNumber(index: number): string {
  const safeNum = Math.max(1, Math.floor(toSafeFiniteNumber(index, 1)));
  return String(safeNum).padStart(2, "0");
}

export function getNextAvailableItemNumber(
  items: InventoryItemRecord[]
): string {
  const list = Array.isArray(items) ? items : [];
  let maxSerial = 0;

  for (const item of list) {
    if (!item || item.isActive === false) continue;
    const digits = String(item.sku ?? "").replace(/\D/g, "");
    if (digits) {
      const parsed = Number(digits);
      if (Number.isFinite(parsed) && parsed > maxSerial) {
        maxSerial = parsed;
      }
    }
  }

  const candidateStart = Math.max(maxSerial + 1, list.length + 1);
  let candidate = candidateStart;
  const usedSkus = new Set(
    list
      .filter((i) => i && i.isActive !== false)
      .map((i) => String(i.sku ?? "").trim().toLowerCase())
  );

  while (usedSkus.has(formatItemNumber(candidate).toLowerCase())) {
    candidate += 1;
  }

  return formatItemNumber(candidate);
}

export function formatCleanNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export function getPackSizeForItem(item: Partial<InventoryItemRecord>): number {
  const subQty = toSafeFiniteNumber(item.subUnitQty, 0);
  const inner = toSafeFiniteNumber(item.innerQty, 0);
  if (subQty > 0 && inner > 0) {
    return Math.max(1, Math.round(subQty * inner));
  }
  const directPackSize = toSafeFiniteNumber(item.packSize, 0);
  if (directPackSize > 0) {
    return Math.max(1, Math.round(directPackSize));
  }
  return 0;
}

export function getItemUnitBreakdown(
  item: Partial<InventoryItemRecord>,
  totalPcs: number
): InventoryUnitBreakdown {
  const safePcs = roundQuantity(toSafeFiniteNumber(totalPcs, 0));
  const masterUnitLabel = String(item.masterUnit ?? "").trim();
  const subUnitLabel = String(item.subUnit ?? item.packType ?? "").trim();

  const rawSubUnitQty = toSafeFiniteNumber(item.subUnitQty, 0);
  const rawInnerQty = toSafeFiniteNumber(item.innerQty, 0);

  const subUnitQtyPerMaster = rawSubUnitQty > 0 ? rawSubUnitQty : 0;
  const innerPcsPerSubUnit = rawInnerQty > 0 ? rawInnerQty : 0;
  const totalPcsPerMaster =
    subUnitQtyPerMaster > 0 && innerPcsPerSubUnit > 0
      ? roundQuantity(subUnitQtyPerMaster * innerPcsPerSubUnit)
      : getPackSizeForItem(item);

  const subUnitsInStock =
    innerPcsPerSubUnit > 0 ? roundQuantity(safePcs / innerPcsPerSubUnit) : 0;

  const masterUnitsInStock =
    totalPcsPerMaster > 0 ? roundQuantity(safePcs / totalPcsPerMaster) : 0;

  const absPcs = Math.max(0, safePcs);
  const fullMasterUnits =
    totalPcsPerMaster > 0 ? Math.floor(absPcs / totalPcsPerMaster) : 0;
  const afterMasterPcs =
    totalPcsPerMaster > 0
      ? roundQuantity(absPcs - fullMasterUnits * totalPcsPerMaster)
      : absPcs;
  const remainingSubUnits =
    innerPcsPerSubUnit > 0 ? Math.floor(afterMasterPcs / innerPcsPerSubUnit) : 0;
  const remainingLoosePcs =
    innerPcsPerSubUnit > 0
      ? roundQuantity(afterMasterPcs - remainingSubUnits * innerPcsPerSubUnit)
      : afterMasterPcs;

  return {
    masterUnitLabel,
    subUnitLabel,
    subUnitQtyPerMaster,
    innerPcsPerSubUnit,
    totalPcsPerMaster,
    fullMasterUnits,
    remainingSubUnits,
    remainingLoosePcs,
    subUnitsInStock,
    masterUnitsInStock,
  };
}

export function formatHierarchicalStockLabel(
  item: Partial<InventoryItemRecord>,
  totalPcs: number
): string {
  const b = getItemUnitBreakdown(item, totalPcs);
  const parts: string[] = [];

  if (b.fullMasterUnits > 0 && b.masterUnitLabel) {
    parts.push(`${b.fullMasterUnits} ${b.masterUnitLabel}`);
  }
  if (b.remainingSubUnits > 0 && b.subUnitLabel) {
    parts.push(`${b.remainingSubUnits} ${b.subUnitLabel}`);
  }
  if (b.remainingLoosePcs > 0 || parts.length === 0) {
    parts.push(`${formatCleanNumber(b.remainingLoosePcs)} ${item.unit || "pcs"}`);
  }

  return parts.join(" · ");
}

export function convertBetweenUnits(
  qty: number,
  fromMultiplier = 1,
  toMultiplier = 1
): number {
  const safeQty = toSafeFiniteNumber(qty, 0);
  const safeFrom = Math.max(1, toSafeFiniteNumber(fromMultiplier, 1));
  const safeTo = Math.max(1, toSafeFiniteNumber(toMultiplier, 1));
  return roundQuantity((safeQty * safeFrom) / safeTo);
}

export function getUnitRateFromBaseRate(
  basePieceRate: number,
  multiplier = 1
): number {
  const safeRate = Math.max(0, toSafeFiniteNumber(basePieceRate, 0));
  const safeMult = Math.max(1, toSafeFiniteNumber(multiplier, 1));
  return roundCurrency(safeRate * safeMult);
}

export function formatStockWithPackBreakdown(
  totalPieces: number,
  item: Pick<InventoryItemRecord, "unit" | "packType" | "packSize">
): string {
  const safePieces = roundQuantity(toSafeFiniteNumber(totalPieces, 0));
  const baseUnit = String(item.unit || "pcs").trim() || "pcs";
  const packSize = getPackSizeForItem(item);
  const packLabel = String(item.packType || "").trim();

  if (packSize <= 1 || !packLabel) {
    return `${formatCleanNumber(safePieces)} ${baseUnit}`;
  }

  const fullPacks = Math.floor(safePieces / packSize);
  const loosePcs = roundQuantity(safePieces - fullPacks * packSize);

  if (loosePcs === 0) {
    return `${fullPacks} ${packLabel} (${formatCleanNumber(safePieces)} ${baseUnit})`;
  }
  return `${fullPacks} ${packLabel} + ${formatCleanNumber(loosePcs)} ${baseUnit} (${formatCleanNumber(safePieces)} total)`;
}

export function getUniqueInventoryCategories(
  items: InventoryItemRecord[]
): string[] {
  const set = new Set<string>();
  for (const item of items) {
    if (!item || item.isActive === false) continue;
    const cat = String(item.category || "").trim();
    if (cat) set.add(cat);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function getItemsFromSettings(
  settings: ErpSettingsState
): InventoryItemRecord[] {
  const raw = (settings as unknown as { items?: unknown })?.items;
  if (!Array.isArray(raw)) return [];

  return raw.map((item, idx) => {
    const rec = (item && typeof item === "object" ? item : {}) as Record<
      string,
      unknown
    >;
    const whMap: Record<string, number> = {};

    if (rec.warehouseStock && typeof rec.warehouseStock === "object") {
      for (const [k, v] of Object.entries(
        rec.warehouseStock as Record<string, unknown>
      )) {
        const key = String(k ?? "").trim();
        if (!key) continue;
        whMap[key] = roundQuantity(toSafeFiniteNumber(v, 0));
      }
    }

    const subUnitQty = Math.max(0, toSafeFiniteNumber(rec.subUnitQty, 0));
    const innerQty = Math.max(0, toSafeFiniteNumber(rec.innerQty, 0));
    const computedPack =
      subUnitQty > 0 && innerQty > 0 ? Math.round(subUnitQty * innerQty) : 0;
    const directPack = Math.max(
      0,
      Math.round(toSafeFiniteNumber(rec.packSize, 0))
    );

    return {
      id: String(rec.id ?? `itm-${idx + 1}`).trim() || `itm-${idx + 1}`,
      sku: String(rec.sku ?? formatItemNumber(idx + 1)).trim(),
      barcode: String(rec.barcode ?? "").trim(),
      name: String(rec.name ?? "").trim(),
      urduName: String(rec.urduName ?? "").trim(),
      category: String(rec.category ?? "").trim(),
      brand: String(rec.brand ?? "").trim(),
      unit: String(rec.unit ?? "pcs").trim() || "pcs",
      packType: String(rec.packType ?? "").trim(),
      packSize: directPack > 0 ? directPack : computedPack,
      masterUnit: String(rec.masterUnit ?? "").trim(),
      subUnit: String(rec.subUnit ?? "").trim(),
      subUnitQty,
      innerQty,
      costPrice: Math.max(0, toSafeFiniteNumber(rec.costPrice, 0)),
      salePrice: Math.max(0, toSafeFiniteNumber(rec.salePrice, 0)),
      reorderLevel: Math.max(0, toSafeFiniteNumber(rec.reorderLevel, 5)),
      warehouseStock: whMap,
      updatedAt: String(rec.updatedAt ?? ""),
      isActive: rec.isActive !== false,
    };
  });
}

export function getItemTotalStock(
  item: InventoryItemRecord,
  selectedWarehouseId?: string
): number {
  const map = item?.warehouseStock ?? {};
  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    return roundQuantity(toSafeFiniteNumber(map[selectedWarehouseId], 0));
  }
  const sum = Object.values(map).reduce(
    (acc, qty) => acc + toSafeFiniteNumber(qty, 0),
    0
  );
  return roundQuantity(sum);
}

export function calculateInventorySummary(
  items: InventoryItemRecord[],
  selectedWarehouseId?: string
): InventorySummary {
  const activeItems = (Array.isArray(items) ? items : []).filter(
    (i) => i && i.isActive !== false
  );
  let totalUnits = 0;
  let totalMasterCartons = 0;
  let totalStockValue = 0;
  let potentialRetailValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let healthyStockCount = 0;

  for (const item of activeItems) {
    const qty = getItemTotalStock(item, selectedWarehouseId);
    const perPieceCost = getPerPieceCost(item);
    const sale = Math.max(0, toSafeFiniteNumber(item.salePrice, 0));
    const reorder = Math.max(0, toSafeFiniteNumber(item.reorderLevel, 0));
    const breakdown = getItemUnitBreakdown(item, qty);

    totalUnits = roundQuantity(totalUnits + qty);
    totalMasterCartons = roundQuantity(
      totalMasterCartons + breakdown.masterUnitsInStock
    );
    totalStockValue = roundCurrency(
      totalStockValue + calculateItemStockValuation(item, qty)
    );
    potentialRetailValue = roundCurrency(
      potentialRetailValue + qty * (sale > 0 ? sale : perPieceCost)
    );

    if (qty <= 0) {
      outOfStockCount += 1;
    } else if (qty <= reorder) {
      lowStockCount += 1;
    } else {
      healthyStockCount += 1;
    }
  }

  return {
    totalSkus: activeItems.length,
    totalUnits,
    totalMasterCartons,
    totalStockValue,
    potentialRetailValue,
    lowStockCount,
    outOfStockCount,
    healthyStockCount,
  };
}

export function calculateDoiMetrics(
  auditLogs: InventoryAuditEntry[],
  selectedWarehouseId: string | undefined,
  totalOnHandUnits: number
): DoiMetricsResult {
  const outboundEntries: InventoryAuditEntry[] = [];
  let outboundPcs = 0;

  for (const entry of auditLogs) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      entry.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }

    const isOutbound =
      entry.type === "STOCK_OUT" ||
      entry.type === "DAMAGE" ||
      entry.type === "TRANSFER_OUT" ||
      (entry.type === "CYCLE_COUNT" && Number(entry.deltaPcs || 0) < 0);

    if (!isOutbound) continue;

    const movedPcs = Math.abs(Number(entry.deltaPcs || 0) || 0);
    if (movedPcs <= 0) continue;

    outboundEntries.push(entry);
    outboundPcs += movedPcs;
  }

  if (outboundPcs <= 0 || outboundEntries.length === 0) {
    return {
      formattedDays: "—",
      dailyBurnRate: 0,
      spanDays: 0,
    };
  }

  const timestamps = outboundEntries
    .map((e) => new Date(e.timestamp).getTime())
    .filter((t) => Number.isFinite(t));

  const minTs = timestamps.length > 0 ? Math.min(...timestamps) : Date.now();
  const maxTs = timestamps.length > 0 ? Math.max(...timestamps) : Date.now();
  const spanDays = Math.max(
    1,
    Math.ceil((maxTs - minTs) / (1000 * 60 * 60 * 24)) || 1
  );

  const dailyBurnRate = outboundPcs / spanDays;
  const totalOnHand = Math.max(0, totalOnHandUnits || 0);
  const daysRemaining = dailyBurnRate > 0 ? totalOnHand / dailyBurnRate : 0;

  return {
    formattedDays: `${Math.round(daysRemaining).toLocaleString()}d`,
    dailyBurnRate,
    spanDays,
  };
}

export function calculateTurnoverMetrics(
  auditLogs: InventoryAuditEntry[],
  items: InventoryItemRecord[],
  selectedWarehouseId: string | undefined,
  totalStockValue: number
): TurnoverMetricsResult {
  const itemById = new Map<string, InventoryItemRecord>();
  const itemBySku = new Map<string, InventoryItemRecord>();
  for (const it of items) {
    itemById.set(it.id, it);
    if (it.sku) itemBySku.set(it.sku.toLowerCase(), it);
  }

  let outboundPcs = 0;
  let outboundCostValue = 0;

  for (const entry of auditLogs) {
    if (
      selectedWarehouseId &&
      selectedWarehouseId !== "ALL" &&
      entry.warehouseId !== selectedWarehouseId
    ) {
      continue;
    }

    const isOutbound =
      entry.type === "STOCK_OUT" ||
      entry.type === "DAMAGE" ||
      entry.type === "TRANSFER_OUT" ||
      (entry.type === "CYCLE_COUNT" && Number(entry.deltaPcs || 0) < 0);

    if (!isOutbound) continue;

    const movedPcs = Math.abs(Number(entry.deltaPcs || 0) || 0);
    if (movedPcs <= 0) continue;

    const matchedItem =
      itemById.get(entry.itemId) ||
      itemBySku.get((entry.sku || "").toLowerCase());
    const perPcCost = matchedItem ? getPerPieceCost(matchedItem) : 0;

    outboundPcs += movedPcs;
    outboundCostValue += movedPcs * perPcCost;
  }

  const baseValuation = Math.max(0, totalStockValue || 0);
  const ratio =
    baseValuation > 0 && outboundCostValue > 0
      ? outboundCostValue / baseValuation
      : 0;

  return {
    ratio,
    formattedRatio: ratio > 0 ? `${ratio.toFixed(2)}x` : "0.00x",
    outboundPcs,
    outboundCostValue: Math.round(outboundCostValue),
  };
}

export function computePackPreviewPcs(
  subUnitQtyRaw: string,
  innerQtyRaw: string
): number {
  const subQty = Number(subUnitQtyRaw || 0);
  const innQty = Number(innerQtyRaw || 0);
  if (subQty > 0 && innQty > 0) {
    return Math.round(subQty * innQty);
  }
  return 0;
}

export function computeTransferPreviewPcs(
  item: InventoryItemRecord | null,
  cartonsRaw: string,
  subUnitsRaw: string,
  loosePcsRaw: string
): number {
  if (!item) return 0;
  const b = getItemUnitBreakdown(item, 0);
  const cartons = Math.max(0, Number(cartonsRaw || 0) || 0);
  const subUnits = Math.max(0, Number(subUnitsRaw || 0) || 0);
  const loose = Math.max(0, Number(loosePcsRaw || 0) || 0);
  return (
    cartons * b.subUnitQtyPerMaster * b.innerPcsPerSubUnit +
    subUnits * b.innerPcsPerSubUnit +
    loose
  );
}

export function computeTransferMaxFillUnits(
  item: InventoryItemRecord,
  availablePcs: number
): { cartons: string; subUnits: string; loosePcs: string } {
  const b = getItemUnitBreakdown(item, 0);
  let rem = Math.max(0, availablePcs);

  if (b.totalPcsPerMaster > 0) {
    const ctn = Math.floor(rem / b.totalPcsPerMaster);
    rem = Math.round((rem - ctn * b.totalPcsPerMaster) * 10000) / 10000;
    const sub =
      b.innerPcsPerSubUnit > 0 ? Math.floor(rem / b.innerPcsPerSubUnit) : 0;
    rem =
      b.innerPcsPerSubUnit > 0
        ? Math.round((rem - sub * b.innerPcsPerSubUnit) * 10000) / 10000
        : rem;

    return {
      cartons: ctn > 0 ? String(ctn) : "",
      subUnits: sub > 0 ? String(sub) : "",
      loosePcs: rem > 0 ? formatCleanNumber(rem) : "",
    };
  }

  if (b.innerPcsPerSubUnit > 0) {
    const sub = Math.floor(rem / b.innerPcsPerSubUnit);
    rem = Math.round((rem - sub * b.innerPcsPerSubUnit) * 10000) / 10000;
    return {
      cartons: "",
      subUnits: sub > 0 ? String(sub) : "",
      loosePcs: rem > 0 ? formatCleanNumber(rem) : "",
    };
  }

  return {
    cartons: "",
    subUnits: "",
    loosePcs: formatCleanNumber(rem),
  };
}

export function computeAdjustDeltaPreviewPcs(params: {
  item: InventoryItemRecord | null;
  warehouseId: string;
  mode: InventoryAdjustmentType;
  exactCountPcsRaw: string;
  cartonDeltaRaw: string;
  subUnitDeltaRaw: string;
  loosePcsDeltaRaw: string;
}): number {
  const {
    item,
    warehouseId,
    mode,
    exactCountPcsRaw,
    cartonDeltaRaw,
    subUnitDeltaRaw,
    loosePcsDeltaRaw,
  } = params;
  if (!item) return 0;

  const currentWhQty = getItemTotalStock(item, warehouseId);

  if (mode === "CYCLE_COUNT") {
    if (exactCountPcsRaw.trim() === "") return 0;
    const exact = Math.max(0, Number(exactCountPcsRaw) || 0);
    return exact - currentWhQty;
  }

  const breakdown = getItemUnitBreakdown(item, 0);
  const cartons = Math.max(0, Number(cartonDeltaRaw || 0) || 0);
  const subUnits = Math.max(0, Number(subUnitDeltaRaw || 0) || 0);
  const loose = Math.max(0, Number(loosePcsDeltaRaw || 0) || 0);
  const total =
    cartons * breakdown.subUnitQtyPerMaster * breakdown.innerPcsPerSubUnit +
    subUnits * breakdown.innerPcsPerSubUnit +
    loose;

  return mode === "STOCK_OUT" || mode === "DAMAGE" ? -total : total;
}

export function importInventoryCsvText(params: {
  csvText: string;
  fileName: string;
  settings: ErpSettingsState;
  items: InventoryItemRecord[];
  selectedWarehouseId?: string;
  defaultWarehouseId: string;
}): CsvImportResult {
  const {
    csvText,
    fileName,
    settings,
    items,
    selectedWarehouseId,
    defaultWarehouseId,
  } = params;

  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Paid service is locked. Upgrade subscription to import CSV.",
    };
  }

  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount: 0,
      error: "CSV file is empty or has no data rows.",
    };
  }

  const headers = rows[0].map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const findCol = (...aliases: string[]) => {
    for (const alias of aliases) {
      const idx = headers.indexOf(
        alias.toLowerCase().replace(/[^a-z0-9]/g, "")
      );
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxNo = findCol("no", "itemno", "sku", "code", "itemcode");
  const idxName = findCol(
    "name",
    "itemname",
    "item",
    "itempackspecs",
    "product"
  );
  const idxUrdu = findCol("urduname", "urdu");
  const idxCategory = findCol("category", "cat");
  const idxBarcode = findCol("barcode", "ean");
  const idxMasterUnit = findCol("masterunit", "master");
  const idxSubUnit = findCol("subunit", "sub", "packtype");
  const idxSubUnitQty = findCol("subunitqty", "subqty", "boxespercarton");
  const idxInnerQty = findCol(
    "innerqty",
    "inner",
    "pcsperbox",
    "pcsperunit"
  );
  const idxCost = findCol("costprice", "subunitcost", "cost", "rate", "price");
  const idxReorder = findCol("reorderlevel", "reorder", "minstock");
  const idxCartons = findCol(
    "carton",
    "cartons",
    "masterunits",
    "openingcartons"
  );
  const idxSubStock = findCol("subunitstock", "subunits", "boxes");
  const idxTotalPcs = findCol(
    "totalpcs",
    "stockpcs",
    "stock",
    "qty",
    "quantity"
  );

  let workingItems = [...items];
  const appendedLogs: InventoryAuditEntry[] = [];
  let importedCount = 0;
  let skippedCount = 0;
  const targetWh = resolveDefaultWarehouseIdFromSettings(
    settings,
    selectedWarehouseId || defaultWarehouseId
  );

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const cell = (idx: number) => (idx >= 0 ? row[idx] || "" : "");

    const rawSku = cell(idxNo).trim();
    let rawName = cell(idxName).trim();
    if (!rawName && !rawSku) {
      skippedCount++;
      continue;
    }

    const existingMatch = workingItems.find(
      (it) =>
        it.isActive !== false &&
        ((rawSku &&
          (it.sku.toLowerCase() === rawSku.toLowerCase() ||
            it.id.toLowerCase() === rawSku.toLowerCase())) ||
          (rawName && it.name.toLowerCase() === rawName.toLowerCase()))
    );

    const parsedPackFromText = parsePackSpecFromCombinedText(rawName);
    if (rawName.includes("\n")) {
      rawName = rawName.split("\n")[0].trim();
    }

    const resolvedName = rawName || existingMatch?.name || "";
    if (!resolvedName) {
      skippedCount++;
      continue;
    }

    const resolvedMasterUnit =
      cell(idxMasterUnit) ||
      parsedPackFromText.masterUnit ||
      existingMatch?.masterUnit ||
      "Carton";
    const resolvedSubUnit =
      cell(idxSubUnit) ||
      parsedPackFromText.subUnit ||
      existingMatch?.subUnit ||
      existingMatch?.packType ||
      "Box";
    const resolvedSubUnitQty =
      parseNumericCell(cell(idxSubUnitQty)) ||
      parsedPackFromText.subUnitQty ||
      existingMatch?.subUnitQty ||
      1;
    const resolvedInnerQty =
      parseNumericCell(cell(idxInnerQty)) ||
      parsedPackFromText.innerQty ||
      existingMatch?.innerQty ||
      1;
    const resolvedCost =
      parseNumericCell(cell(idxCost)) || existingMatch?.costPrice || 0;
    const resolvedReorder =
      cell(idxReorder).trim() !== ""
        ? Math.max(0, parseNumericCell(cell(idxReorder)))
        : existingMatch?.reorderLevel ?? 10;

    const ctnQty = Math.max(0, parseNumericCell(cell(idxCartons)));
    const subQty = Math.max(0, parseNumericCell(cell(idxSubStock)));
    const directPcs = Math.max(0, parseNumericCell(cell(idxTotalPcs)));

    const pcsFromUnits =
      ctnQty * resolvedSubUnitQty * resolvedInnerQty +
      subQty * resolvedInnerQty;
    const totalImportedPcs = directPcs > 0 ? directPcs : pcsFromUnits;

    const upsertRes = upsertInventoryItem(settings, workingItems, {
      id: existingMatch?.id,
      sku:
        existingMatch?.sku ||
        rawSku ||
        getNextAvailableItemNumber(workingItems),
      barcode: cell(idxBarcode) || existingMatch?.barcode || "",
      name: resolvedName,
      urduName: cell(idxUrdu) || existingMatch?.urduName || "",
      category: cell(idxCategory) || existingMatch?.category || "General",
      unit: "pcs",
      packType: resolvedSubUnit,
      masterUnit: resolvedMasterUnit,
      subUnit: resolvedSubUnit,
      subUnitQty: resolvedSubUnitQty,
      innerQty: resolvedInnerQty,
      costPrice: resolvedCost,
      salePrice: existingMatch?.salePrice ?? 0,
      reorderLevel: resolvedReorder,
      warehouseId: targetWh,
      initialQty: 0,
      initialQtyUnitMode: "pcs",
    });

    if (!upsertRes.ok || !upsertRes.nextItems) {
      skippedCount++;
      continue;
    }

    workingItems = upsertRes.nextItems;
    if (upsertRes.auditEntries?.length) {
      appendedLogs.push(...upsertRes.auditEntries);
    }

    const savedItem = workingItems.find(
      (it) =>
        (existingMatch?.id && it.id === existingMatch.id) ||
        it.name.toLowerCase() === resolvedName.toLowerCase() ||
        (rawSku && it.sku.toLowerCase() === rawSku.toLowerCase())
    );

    if (savedItem && totalImportedPcs > 0) {
      const adjustRes = adjustItemStockWithUnits(settings, workingItems, {
        itemId: savedItem.id,
        warehouseId: targetWh,
        adjustmentType: "STOCK_IN",
        cartonQty: 0,
        subUnitQty: 0,
        loosePcsQty: totalImportedPcs,
        reason: `CSV Import (${fileName})`,
      });

      if (adjustRes.ok && adjustRes.nextItems) {
        workingItems = adjustRes.nextItems;
        if (adjustRes.auditEntries?.length) {
          appendedLogs.push(...adjustRes.auditEntries);
        }
      }
    }

    importedCount++;
  }

  if (importedCount === 0) {
    return {
      ok: false,
      importedCount: 0,
      skippedCount,
      error: "No valid item rows found in CSV file.",
    };
  }

  return {
    ok: true,
    nextItems: workingItems,
    appendedLogs,
    importedCount,
    skippedCount,
  };
}

export function filterInventoryItems(
  items: InventoryItemRecord[],
  options: {
    search?: string;
    category?: string;
    stockFilter?: InventoryStockFilterMode;
    selectedWarehouseId?: string;
    sortBy?: InventorySortField;
    sortDir?: InventorySortDirection;
  }
): InventoryItemRecord[] {
  const query = String(options?.search ?? "")
    .trim()
    .toLowerCase();
  const category = String(options?.category ?? "ALL").trim();
  const stockFilter = options?.stockFilter ?? "ALL";
  const selectedWh = options?.selectedWarehouseId;

  const filtered = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || item.isActive === false) return false;
    if (category !== "ALL" && String(item.category || "").trim() !== category) {
      return false;
    }

    const qty = getItemTotalStock(item, selectedWh);
    const reorder = Math.max(0, toSafeFiniteNumber(item.reorderLevel, 0));

    if (stockFilter === "OUT" && qty > 0) return false;
    if (stockFilter === "LOW" && (qty <= 0 || qty > reorder)) return false;
    if (stockFilter === "HEALTHY" && qty <= reorder) return false;

    if (query) {
      const hay = [
        item.name,
        item.urduName,
        item.sku,
        item.barcode,
        item.category,
        item.brand,
        item.packType,
        item.masterUnit,
        item.subUnit,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });

  if (!options?.sortBy) return filtered;

  const dir = options.sortDir === "desc" ? -1 : 1;
  const sortBy = options.sortBy;

  return [...filtered].sort((a, b) => {
    if (sortBy === "sku") {
      return a.sku.localeCompare(b.sku, undefined, { numeric: true }) * dir;
    }
    if (sortBy === "name") {
      return a.name.localeCompare(b.name) * dir;
    }
    if (sortBy === "category") {
      return (a.category || "").localeCompare(b.category || "") * dir;
    }
    if (sortBy === "costPrice") {
      return (getPerPieceCost(a) - getPerPieceCost(b)) * dir;
    }
    if (sortBy === "stock") {
      return (
        (getItemTotalStock(a, selectedWh) - getItemTotalStock(b, selectedWh)) *
        dir
      );
    }
    if (sortBy === "valuation") {
      const valA = calculateItemStockValuation(
        a,
        getItemTotalStock(a, selectedWh)
      );
      const valB = calculateItemStockValuation(
        b,
        getItemTotalStock(b, selectedWh)
      );
      return (valA - valB) * dir;
    }
    return 0;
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

  const rawDelta = toSafeFiniteNumber(payload?.deltaQty, 0);
  if (rawDelta === 0) {
    return { ok: false, error: "Enter a non-zero quantity adjustment." };
  }

  const warehouseId = String(payload?.warehouseId ?? "").trim();
  if (!warehouseId) {
    return { ok: false, error: "Select a warehouse location." };
  }

  const list = Array.isArray(items) ? items : [];
  const idx = list.findIndex((i) => i.id === payload.itemId);
  if (idx === -1) {
    return { ok: false, error: "Selected item not found." };
  }

  const target = list[idx];
  const multiplier =
    payload.unitMode === "pack" ? Math.max(1, getPackSizeForItem(target)) : 1;
  const effectiveDelta = roundQuantity(rawDelta * multiplier);

  const currentWhQty = toSafeFiniteNumber(target.warehouseStock?.[warehouseId], 0);
  const nextWhQty = roundQuantity(currentWhQty + effectiveDelta);

  const allowNegativeStock = Boolean(
    settings.inventoryRules?.allowNegativeStock
  );

  if (!allowNegativeStock && nextWhQty < 0) {
    return {
      ok: false,
      error: `Insufficient stock in ${resolveWarehouseLabel(settings, warehouseId)} (Available: ${formatCleanNumber(currentWhQty)} pcs).`,
    };
  }

  const finalWhQty = allowNegativeStock ? nextWhQty : Math.max(0, nextWhQty);
  const nowIso = new Date().toISOString();

  const updatedItem: InventoryItemRecord = {
    ...target,
    updatedAt: nowIso,
    warehouseStock: {
      ...(target.warehouseStock ?? {}),
      [warehouseId]: finalWhQty,
    },
  };

  const nextItems = [...list];
  nextItems[idx] = updatedItem;

  const auditEntry: InventoryAuditEntry = {
    id: buildAuditId(),
    timestamp: nowIso,
    itemId: target.id,
    sku: target.sku,
    itemName: target.name,
    warehouseId,
    warehouseName: resolveWarehouseLabel(settings, warehouseId),
    type:
      payload.adjustmentType ||
      (effectiveDelta >= 0 ? "STOCK_IN" : "STOCK_OUT"),
    deltaPcs: effectiveDelta,
    balanceAfterPcs: finalWhQty,
    reason:
      String(payload.reason ?? "").trim() ||
      (effectiveDelta >= 0 ? "Manual Stock Receipt" : "Manual Stock Issue"),
  };

  return {
    ok: true,
    nextItems,
    addedPieces: effectiveDelta,
    savedItem: updatedItem,
    auditEntries: [auditEntry],
  };
}

export function adjustItemStockWithUnits(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  payload: MultiUnitStockAdjustmentPayload
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Inventory modifications are locked until paid service is active.",
    };
  }

  const list = Array.isArray(items) ? items : [];
  const target = list.find((i) => i.id === payload.itemId);
  if (!target) {
    return { ok: false, error: "Selected item not found." };
  }

  const warehouseId = String(payload?.warehouseId ?? "").trim();
  if (!warehouseId) {
    return { ok: false, error: "Select a warehouse location." };
  }

  const mode: InventoryAdjustmentType = payload.adjustmentType || "STOCK_IN";

  if (mode === "CYCLE_COUNT") {
    const exactPcs = toSafeFiniteNumber(payload.exactCountPcs, -1);
    if (exactPcs < 0 || !Number.isFinite(Number(payload.exactCountPcs))) {
      return {
        ok: false,
        error: "Enter a valid physical count (0 or greater).",
      };
    }
    const currentWhQty = toSafeFiniteNumber(
      target.warehouseStock?.[warehouseId],
      0
    );
    const diffPcs = roundQuantity(exactPcs - currentWhQty);
    if (diffPcs === 0) {
      return {
        ok: false,
        error: `Physical count already matches system stock (${formatCleanNumber(currentWhQty)} pcs).`,
      };
    }
    return adjustItemStock(settings, list, {
      itemId: payload.itemId,
      warehouseId,
      deltaQty: diffPcs,
      unitMode: "pcs",
      adjustmentType: "CYCLE_COUNT",
      reason:
        String(payload.reason ?? "").trim() ||
        `Cycle Count Reconciliation (${formatCleanNumber(currentWhQty)} → ${formatCleanNumber(exactPcs)} pcs)`,
    });
  }

  const cartons = Math.max(0, toSafeFiniteNumber(payload.cartonQty, 0));
  const subUnits = Math.max(0, toSafeFiniteNumber(payload.subUnitQty, 0));
  const loosePcs = Math.max(0, toSafeFiniteNumber(payload.loosePcsQty, 0));

  if (cartons <= 0 && subUnits <= 0 && loosePcs <= 0) {
    return {
      ok: false,
      error: "Enter Carton, Sub Unit, or Loose Pcs greater than 0.",
    };
  }

  const breakdown = getItemUnitBreakdown(target, 0);
  if (subUnits > 0 && breakdown.innerPcsPerSubUnit <= 0) {
    return {
      ok: false,
      error: "Item Inner Qty is not configured.",
    };
  }
  if (
    cartons > 0 &&
    (breakdown.subUnitQtyPerMaster <= 0 || breakdown.innerPcsPerSubUnit <= 0)
  ) {
    return {
      ok: false,
      error: "Item Master/Sub Unit packaging is not configured.",
    };
  }

  const pcsFromCartons =
    cartons * breakdown.subUnitQtyPerMaster * breakdown.innerPcsPerSubUnit;
  const pcsFromSubUnits = subUnits * breakdown.innerPcsPerSubUnit;
  const magnitudePcs = roundQuantity(
    pcsFromCartons + pcsFromSubUnits + loosePcs
  );

  const signedDelta =
    mode === "STOCK_OUT" || mode === "DAMAGE" ? -magnitudePcs : magnitudePcs;

  return adjustItemStock(settings, list, {
    itemId: payload.itemId,
    warehouseId,
    deltaQty: signedDelta,
    unitMode: "pcs",
    adjustmentType: mode,
    reason:
      String(payload.reason ?? "").trim() ||
      (mode === "DAMAGE"
        ? "Damaged / Expired Write-off"
        : mode === "STOCK_OUT"
          ? "Manual Stock Deduction"
          : "Stock Purchase / Receipt"),
  });
}

export function returnOrderStockFromInvoice(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  payload: ReturnInvoiceStockInput,
  fallbackWarehouseId?: string
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Inventory modifications are locked until paid service is active.",
    };
  }

  const list = Array.isArray(items) ? items : [];
  const lines = Array.isArray(payload?.items) ? payload.items : [];
  if (lines.length === 0) {
    return {
      ok: false,
      error: "No items found in returned invoice to restore stock.",
    };
  }

  const targetWhId = resolveDefaultWarehouseIdFromSettings(
    settings,
    payload?.warehouseId || fallbackWarehouseId
  );

  const whLabel = resolveWarehouseLabel(settings, targetWhId);
  const nowIso = new Date().toISOString();
  const nextItems = [...list];
  const auditEntries: InventoryAuditEntry[] = [];
  let totalRestoredPcs = 0;

  for (const line of lines) {
    const lineId = String(line.itemId ?? line.productId ?? "").trim();
    const lineName = String(line.name ?? "").trim().toLowerCase();

    const idx = nextItems.findIndex((invItem) => {
      if (!invItem || invItem.isActive === false) return false;
      if (lineId && invItem.id === lineId) return true;
      if (lineName && invItem.name.trim().toLowerCase() === lineName) return true;
      return false;
    });

    if (idx === -1) continue;

    const invItem = nextItems[idx];
    const directReturnUnits = toSafeFiniteNumber(line.returnUnits, NaN);
    const qty = Math.max(0, toSafeFiniteNumber(line.qty, 0));
    const multiplier = Math.max(1, toSafeFiniteNumber(line.packMultiplier, 1));
    const restoreDelta = roundQuantity(
      Number.isFinite(directReturnUnits) && directReturnUnits > 0
        ? directReturnUnits
        : qty * multiplier
    );

    if (restoreDelta <= 0) continue;

    const currentWhQty = toSafeFiniteNumber(
      invItem.warehouseStock?.[targetWhId],
      0
    );
    const nextWhQty = roundQuantity(currentWhQty + restoreDelta);

    const updatedItem: InventoryItemRecord = {
      ...invItem,
      updatedAt: nowIso,
      warehouseStock: {
        ...(invItem.warehouseStock ?? {}),
        [targetWhId]: nextWhQty,
      },
    };

    nextItems[idx] = updatedItem;
    totalRestoredPcs = roundQuantity(totalRestoredPcs + restoreDelta);

    auditEntries.push({
      id: buildAuditId(),
      timestamp: nowIso,
      itemId: invItem.id,
      sku: invItem.sku,
      itemName: invItem.name,
      warehouseId: targetWhId,
      warehouseName: whLabel,
      type: "STOCK_IN",
      deltaPcs: restoreDelta,
      balanceAfterPcs: nextWhQty,
      reason: payload.invoiceNumber
        ? `Returned Order - Invoice #${payload.invoiceNumber}`
        : "Returned Order Stock Restore",
    });
  }

  if (totalRestoredPcs <= 0) {
    return {
      ok: false,
      error: "Matching inventory items or positive return quantities not found.",
    };
  }

  return {
    ok: true,
    nextItems,
    addedPieces: totalRestoredPcs,
    auditEntries,
  };
}

export function transferItemStockBetweenWarehouses(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  payload: WarehouseTransferPayload
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Warehouse transfers are locked until paid service is active.",
    };
  }

  const fromWh = String(payload?.fromWarehouseId ?? "").trim();
  const toWh = String(payload?.toWarehouseId ?? "").trim();

  if (!fromWh || !toWh) {
    return { ok: false, error: "Select both Source and Destination warehouses." };
  }
  if (fromWh === toWh) {
    return {
      ok: false,
      error: "Source and Destination warehouses must be different.",
    };
  }

  const list = Array.isArray(items) ? items : [];
  const idx = list.findIndex((i) => i.id === payload.itemId);
  if (idx === -1) {
    return { ok: false, error: "Selected item not found." };
  }

  const target = list[idx];
  const cartons = Math.max(0, toSafeFiniteNumber(payload.cartonQty, 0));
  const subUnits = Math.max(0, toSafeFiniteNumber(payload.subUnitQty, 0));
  const loosePcs = Math.max(0, toSafeFiniteNumber(payload.loosePcsQty, 0));

  if (cartons <= 0 && subUnits <= 0 && loosePcs <= 0) {
    return {
      ok: false,
      error: "Enter transfer quantity greater than 0.",
    };
  }

  const breakdown = getItemUnitBreakdown(target, 0);
  if (subUnits > 0 && breakdown.innerPcsPerSubUnit <= 0) {
    return { ok: false, error: "Item Inner Qty is not configured." };
  }
  if (
    cartons > 0 &&
    (breakdown.subUnitQtyPerMaster <= 0 || breakdown.innerPcsPerSubUnit <= 0)
  ) {
    return {
      ok: false,
      error: "Item Master/Sub Unit packaging is not configured.",
    };
  }

  const transferPcs = roundQuantity(
    cartons * breakdown.subUnitQtyPerMaster * breakdown.innerPcsPerSubUnit +
      subUnits * breakdown.innerPcsPerSubUnit +
      loosePcs
  );

  const sourceAvailable = toSafeFiniteNumber(target.warehouseStock?.[fromWh], 0);
  const allowNegativeStock = Boolean(
    settings.inventoryRules?.allowNegativeStock
  );

  if (!allowNegativeStock && sourceAvailable < transferPcs) {
    return {
      ok: false,
      error: `Insufficient stock in ${resolveWarehouseLabel(settings, fromWh)} (Available: ${formatCleanNumber(sourceAvailable)} pcs).`,
    };
  }

  const nextSourceQty = roundQuantity(sourceAvailable - transferPcs);
  const destAvailable = toSafeFiniteNumber(target.warehouseStock?.[toWh], 0);
  const nextDestQty = roundQuantity(destAvailable + transferPcs);
  const nowIso = new Date().toISOString();

  const updatedItem: InventoryItemRecord = {
    ...target,
    updatedAt: nowIso,
    warehouseStock: {
      ...(target.warehouseStock ?? {}),
      [fromWh]: allowNegativeStock ? nextSourceQty : Math.max(0, nextSourceQty),
      [toWh]: nextDestQty,
    },
  };

  const nextItems = [...list];
  nextItems[idx] = updatedItem;

  const fromLabel = resolveWarehouseLabel(settings, fromWh);
  const toLabel = resolveWarehouseLabel(settings, toWh);
  const note = String(payload.reason ?? "").trim();

  const auditEntries: InventoryAuditEntry[] = [
    {
      id: buildAuditId(),
      timestamp: nowIso,
      itemId: target.id,
      sku: target.sku,
      itemName: target.name,
      warehouseId: fromWh,
      warehouseName: fromLabel,
      type: "TRANSFER_OUT",
      deltaPcs: -transferPcs,
      balanceAfterPcs: updatedItem.warehouseStock[fromWh],
      reason: note
        ? `Transfer to ${toLabel} (${note})`
        : `Transfer to ${toLabel}`,
    },
    {
      id: buildAuditId(),
      timestamp: nowIso,
      itemId: target.id,
      sku: target.sku,
      itemName: target.name,
      warehouseId: toWh,
      warehouseName: toLabel,
      type: "TRANSFER_IN",
      deltaPcs: transferPcs,
      balanceAfterPcs: updatedItem.warehouseStock[toWh],
      reason: note
        ? `Transfer from ${fromLabel} (${note})`
        : `Transfer from ${fromLabel}`,
    },
  ];

  return {
    ok: true,
    nextItems,
    addedPieces: transferPcs,
    savedItem: updatedItem,
    auditEntries,
  };
}

export function upsertInventoryItem(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  input: UpsertInventoryItemInput
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Adding or editing items is locked until paid service is active.",
    };
  }

  const list = Array.isArray(items) ? items : [];
  const name = String(input?.name ?? "").trim();
  const urduName = String(input?.urduName ?? "").trim();
  const category = String(input?.category ?? "").trim();
  const barcode = String(input?.barcode ?? "").trim();
  const brand = String(input?.brand ?? "").trim();
  const masterUnit = String(input?.masterUnit ?? "").trim();
  const subUnit = String(input?.subUnit ?? "").trim();
  const subUnitQty = toSafeFiniteNumber(input?.subUnitQty, 0);
  const innerQty = toSafeFiniteNumber(input?.innerQty, 0);
  const costPrice = toSafeFiniteNumber(input?.costPrice, 0);

  if (!name) return { ok: false, error: "Item Name is required." };
  if (!urduName) return { ok: false, error: "Urdu Name is required." };
  if (!category) return { ok: false, error: "Category is required." };
  if (!masterUnit) return { ok: false, error: "Master Unit is required." };
  if (!subUnit) return { ok: false, error: "Sub Unit is required." };
  if (subUnitQty <= 0) {
    return { ok: false, error: "Sub Unit Qty must be greater than 0." };
  }
  if (innerQty <= 0) {
    return { ok: false, error: "Inner Qty must be greater than 0." };
  }
  if (costPrice <= 0) {
    return { ok: false, error: "Cost / Purchase must be greater than 0." };
  }

  const duplicateName = list.some(
    (i) =>
      i.isActive !== false &&
      i.id !== input.id &&
      i.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (duplicateName) {
    return { ok: false, error: `An item named "${name}" already exists.` };
  }

  if (barcode) {
    const duplicateBarcode = list.some(
      (i) =>
        i.isActive !== false &&
        i.id !== input.id &&
        String(i.barcode ?? "").trim().toLowerCase() === barcode.toLowerCase()
    );
    if (duplicateBarcode) {
      return {
        ok: false,
        error: `Barcode "${barcode}" is already assigned to another item.`,
      };
    }
  }

  const existingItem = input.id
    ? list.find((i) => i.id === input.id)
    : undefined;
  const nextSerialNo = getNextAvailableItemNumber(list);
  const sku = String(input.sku ?? existingItem?.sku ?? nextSerialNo).trim();

  const duplicateSku = list.some(
    (i) =>
      i.isActive !== false &&
      i.sku.trim().toLowerCase() === sku.toLowerCase() &&
      i.id !== input.id
  );
  if (duplicateSku && input.sku && input.sku.trim() !== existingItem?.sku) {
    return { ok: false, error: `Item number "${sku}" already exists.` };
  }

  const unit = String(input.unit ?? existingItem?.unit ?? "pcs").trim() || "pcs";
  const packType = String(input.packType ?? subUnit).trim();
  const packSize = Math.max(1, Math.round(subUnitQty * innerQty));
  const salePrice = Math.max(
    0,
    roundCurrency(
      toSafeFiniteNumber(input.salePrice, existingItem?.salePrice ?? 0)
    )
  );
  const reorderLevel = Math.max(
    0,
    toSafeFiniteNumber(input.reorderLevel, existingItem?.reorderLevel ?? 5)
  );
  const roundedCost = roundCurrency(costPrice);
  const nowIso = new Date().toISOString();

  if (input.id) {
    const idx = list.findIndex((i) => i.id === input.id);
    if (idx === -1) return { ok: false, error: "Item not found to update." };

    const updatedItem: InventoryItemRecord = {
      ...list[idx],
      sku: list[idx].sku || sku,
      barcode,
      name,
      urduName,
      category,
      brand: brand || list[idx].brand || "",
      unit,
      packType,
      packSize,
      masterUnit,
      subUnit,
      subUnitQty,
      innerQty,
      costPrice: roundedCost,
      salePrice,
      reorderLevel,
      updatedAt: nowIso,
    };

    const nextItems = [...list];
    nextItems[idx] = updatedItem;

    const auditEntry: InventoryAuditEntry = {
      id: buildAuditId(),
      timestamp: nowIso,
      itemId: updatedItem.id,
      sku: updatedItem.sku,
      itemName: updatedItem.name,
      warehouseId: "ALL",
      warehouseName: "Master Catalog",
      type: "ITEM_UPDATED",
      deltaPcs: 0,
      balanceAfterPcs: getItemTotalStock(updatedItem, "ALL"),
      reason: "Item specifications / cost updated",
    };

    return {
      ok: true,
      nextItems,
      savedItem: updatedItem,
      auditEntries: [auditEntry],
    };
  }

  const warehouseStock: Record<string, number> = {};
  const rawInitQty = Math.max(0, toSafeFiniteNumber(input.initialQty, 0));
  const initMultiplier =
    input.initialQtyUnitMode === "pack" ? Math.max(1, packSize) : 1;
  const initQty = roundQuantity(rawInitQty * initMultiplier);
  const targetWhId = String(input.warehouseId ?? "").trim();

  if (targetWhId && initQty > 0) {
    warehouseStock[targetWhId] = initQty;
  }

  const uniqueSuffix = Math.random().toString(36).slice(2, 6);
  const created: InventoryItemRecord = {
    id: `itm-${Date.now()}-${uniqueSuffix}`,
    sku,
    barcode,
    name,
    urduName,
    category,
    brand,
    unit,
    packType,
    packSize,
    masterUnit,
    subUnit,
    subUnitQty,
    innerQty,
    costPrice: roundedCost,
    salePrice,
    reorderLevel,
    warehouseStock,
    updatedAt: nowIso,
    isActive: true,
  };

  const auditEntries: InventoryAuditEntry[] =
    targetWhId && initQty > 0
      ? [
          {
            id: buildAuditId(),
            timestamp: nowIso,
            itemId: created.id,
            sku: created.sku,
            itemName: created.name,
            warehouseId: targetWhId,
            warehouseName: resolveWarehouseLabel(settings, targetWhId),
            type: "OPENING",
            deltaPcs: initQty,
            balanceAfterPcs: initQty,
            reason: "Opening Stock on Item Creation",
          },
        ]
      : [];

  return {
    ok: true,
    nextItems: [...list, created],
    savedItem: created,
    auditEntries,
  };
}

export function deleteInventoryItem(
  settings: ErpSettingsState,
  items: InventoryItemRecord[],
  itemId: string
): InventoryActionResult {
  if (isPaidServiceLocked(settings)) {
    return {
      ok: false,
      error:
        settings.paidService?.expiredBlockMessage ||
        "Deleting items is locked until paid service is active.",
    };
  }

  const list = Array.isArray(items) ? items : [];
  const target = list.find((i) => i.id === itemId);
  if (!target) {
    return { ok: false, error: "Item not found to delete." };
  }

  const totalStock = getItemTotalStock(target, "ALL");
  const nowIso = new Date().toISOString();

  const auditEntry: InventoryAuditEntry = {
    id: buildAuditId(),
    timestamp: nowIso,
    itemId: target.id,
    sku: target.sku,
    itemName: target.name,
    warehouseId: "ALL",
    warehouseName: "Master Catalog",
    type: "ITEM_DELETED",
    deltaPcs: -totalStock,
    balanceAfterPcs: 0,
    reason: `Item deleted from catalog (${formatCleanNumber(totalStock)} pcs removed)`,
  };

  return {
    ok: true,
    nextItems: list.filter((i) => i.id !== itemId),
    addedPieces: -totalStock,
    savedItem: target,
    auditEntries: [auditEntry],
  };
}

export function buildInventoryCsv(
  items: InventoryItemRecord[],
  settings: ErpSettingsState,
  selectedWarehouseId?: string
): string {
  const warehouses = (settings.warehouses ?? []).filter(
    (w) => w && w.isActive !== false
  );
  const headers = [
    "Item No",
    "Barcode",
    "Item Name",
    "Urdu Name",
    "Category",
    "Master Unit",
    "Sub Unit",
    "Sub Unit Qty",
    "Inner Qty",
    "Pcs Per Master",
    "Sub Unit Cost (PKR)",
    "Per Pc Cost (PKR)",
    "Reorder Level (Pcs)",
    "Total Pcs",
    "Cartons in Stock",
    "Sub Units in Stock",
    "Stock Valuation (PKR)",
    ...warehouses.map((w) => `${w.name} (Pcs)`),
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = items.map((item) => {
    const totalPcs = getItemTotalStock(item, selectedWarehouseId);
    const b = getItemUnitBreakdown(item, totalPcs);
    const perPcCost = getPerPieceCost(item);
    const valuation = calculateItemStockValuation(item, totalPcs);

    return [
      item.sku,
      item.barcode || "",
      item.name,
      item.urduName || "",
      item.category || "",
      item.masterUnit || "",
      item.subUnit || "",
      item.subUnitQty || 0,
      item.innerQty || 0,
      b.totalPcsPerMaster,
      item.costPrice || 0,
      perPcCost,
      item.reorderLevel || 0,
      totalPcs,
      formatCleanNumber(b.masterUnitsInStock),
      formatCleanNumber(b.subUnitsInStock),
      valuation,
      ...warehouses.map((w) => getItemTotalStock(item, w.id)),
    ]
      .map(escapeCsv)
      .join(",");
  });

  return [headers.map(escapeCsv).join(","), ...rows].join("\n");
}

export function buildAuditLedgerCsv(entries: InventoryAuditEntry[]): string {
  const headers = [
    "Timestamp",
    "Item No",
    "Item Name",
    "Warehouse",
    "Movement Type",
    "Qty Change (Pcs)",
    "Balance After (Pcs)",
    "Reference / Note",
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) =>
    [
      new Date(e.timestamp).toLocaleString(),
      e.sku,
      e.itemName,
      e.warehouseName,
      e.type,
      e.deltaPcs,
      e.balanceAfterPcs,
      e.reason,
    ]
      .map(escapeCsv)
      .join(",")
  );

  return [headers.map(escapeCsv).join(","), ...rows].join("\n");
}