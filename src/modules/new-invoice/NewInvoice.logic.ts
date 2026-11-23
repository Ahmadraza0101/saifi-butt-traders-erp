import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";

export type InvoicePaymentModeKey = PaymentModeKey;
export type SellingUnitMode = "base" | "pcs" | "dozen" | "pack";

const PREFERRED_WAREHOUSE_STORAGE_KEY = "sbt_new_invoice_selected_warehouse_v1";
const PREFERRED_SALES_AGENT_STORAGE_KEY =
  "sbt_new_invoice_selected_sales_agent_v1";

export interface SellingModeOption {
  mode: SellingUnitMode;
  label: string;
  multiplier: number;
}

export interface InvoiceLineItem {
  id: string;
  itemId: string;
  sku: string;
  name: string;
  urduName?: string;
  unit: string;
  sellingMode?: SellingUnitMode;
  packLabel?: string;
  packMultiplier?: number; // how many base stock units 1 selected unit equals
  qty: number; // quantity in selected sellingMode
  unitPrice: number; // price per selected sellingMode unit
  discountPercent: number;
  lineTotal: number;
  availableStock: number; // in base stock units
}

export interface InvoiceTotals {
  subTotal: number;
  totalDiscount: number;
  taxableAmount: number;
  salesTaxAmount: number;
  withholdingAmount: number;
  grandTotal: number;
}

export interface SavedInvoiceRecord {
  id: string;
  invoiceNumber: string;
  dateIso: string;
  warehouseId: string;
  customerName: string;
  customerPhone: string;
  salesAgentId: string;
  paymentMode: InvoicePaymentModeKey;
  items: InvoiceLineItem[];
  totals: InvoiceTotals;
  notes: string;
}

export interface CustomerItemHistoryEntry {
  invoiceId: string;
  invoiceNumber: string;
  dateIso: string;
  qty: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
}

export interface ItemEntryDraftState {
  itemSearchQuery: string;
  selectedItemId: string;
  selectedItem: InventoryItemRecord | null;
  sellingMode: SellingUnitMode;
  qtyInput: string;
  rateInput: string;
  discountInput: string;
  editingLineId: string | null;
}

function readStorageValue(key: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeStorageValue(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function normalizeDiscountPercent(value: unknown): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100, Number(num.toFixed(2)));
}

export function createBlankItemDraftState(): ItemEntryDraftState {
  return {
    itemSearchQuery: "",
    selectedItemId: "",
    selectedItem: null,
    sellingMode: "base",
    qtyInput: "",
    rateInput: "",
    discountInput: "",
    editingLineId: null,
  };
}

export function resetItemEntryAfterAdd(params: {
  lines: InvoiceLineItem[];
  item: InventoryItemRecord;
  warehouseId: string;
  settings: ErpSettingsState;
  qty: number;
  sellingMode: SellingUnitMode;
  unitPrice: number;
  discountPercent: number;
}): {
  lines: InvoiceLineItem[];
  draft: ItemEntryDraftState;
} {
  const nextLines = upsertInvoiceLineItem(params);

  return {
    lines: nextLines,
    draft: createBlankItemDraftState(),
  };
}

export function createInitialNewInvoiceState(params: {
  settings: ErpSettingsState;
  selectedWarehouseId?: string;
}) {
  return {
    warehouseId: resolvePreferredWarehouseId({
      settings: params.settings,
      selectedWarehouseId: params.selectedWarehouseId,
    }),
    salesAgentId: resolvePreferredSalesAgentId(params.settings),
    customerName: "",
    customerPhone: "",
    notes: "",
    lines: [] as InvoiceLineItem[],
    itemDraft: createBlankItemDraftState(),
  };
}

export function resolvePreferredWarehouseId(params: {
  settings: ErpSettingsState;
  selectedWarehouseId?: string;
}): string {
  const activeWarehouses = (
    Array.isArray(params.settings.warehouses) ? params.settings.warehouses : []
  ).filter((w) => w && w.isActive !== false);

  const fallbackWhId = activeWarehouses[0]?.id || "wh-main";
  const savedWhId = readStorageValue(PREFERRED_WAREHOUSE_STORAGE_KEY);

  if (savedWhId && activeWarehouses.some((w) => w.id === savedWhId)) {
    return savedWhId;
  }

  if (
    params.selectedWarehouseId &&
    params.selectedWarehouseId !== "ALL" &&
    (activeWarehouses.length === 0 ||
      activeWarehouses.some((w) => w.id === params.selectedWarehouseId))
  ) {
    return params.selectedWarehouseId;
  }

  return fallbackWhId;
}

export function persistPreferredWarehouseId(warehouseId: string): void {
  if (!warehouseId || warehouseId === "ALL") return;
  writeStorageValue(PREFERRED_WAREHOUSE_STORAGE_KEY, warehouseId);
}

export function resolvePreferredSalesAgentId(
  settings: ErpSettingsState
): string {
  const agents = Array.isArray(settings.salesAgents) ? settings.salesAgents : [];
  const savedAgentId = readStorageValue(PREFERRED_SALES_AGENT_STORAGE_KEY);

  if (savedAgentId === "") {
    return "";
  }

  if (agents.some((a) => a.id === savedAgentId)) {
    return savedAgentId;
  }

  return "";
}

export function persistPreferredSalesAgentId(salesAgentId: string): void {
  writeStorageValue(PREFERRED_SALES_AGENT_STORAGE_KEY, salesAgentId ?? "");
}

export function getItemPackCapacity(item: InventoryItemRecord): number {
  const raw = item as unknown as {
    packSize?: number;
    unitsPerPack?: number;
    pcsPerPack?: number;
    itemsPerJar?: number;
    itemsPerCarton?: number;
    unit?: string;
  };
  const explicit = Number(
    raw.packSize ??
      raw.unitsPerPack ??
      raw.pcsPerPack ??
      raw.itemsPerJar ??
      raw.itemsPerCarton ??
      0
  );
  if (explicit > 1) return explicit;

  const unitLower = (raw.unit || item.unit || "").trim().toLowerCase();
  if (unitLower.includes("dozen")) return 12;
  return 1;
}

export function getSellingModeOptions(
  item: InventoryItemRecord | null
): SellingModeOption[] {
  if (!item) {
    return [{ mode: "pcs", label: "Loose (pcs)", multiplier: 1 }];
  }

  const baseUnit = (item.unit || "pcs").trim() || "pcs";
  const baseLower = baseUnit.toLowerCase();
  const packCapacity = getItemPackCapacity(item);

  const options: SellingModeOption[] = [
    {
      mode: "base",
      label: baseUnit,
      multiplier: 1,
    },
  ];

  if (
    packCapacity > 1 &&
    !baseLower.includes("pcs") &&
    !baseLower.includes("piece")
  ) {
    options.push({
      mode: "pcs",
      label: "Loose (pcs)",
      multiplier: 1 / packCapacity,
    });
    if (packCapacity >= 12) {
      options.push({
        mode: "dozen",
        label: "Dozen (12 pcs)",
        multiplier: 12 / packCapacity,
      });
    }
  } else if (baseLower.includes("dozen")) {
    options.push({
      mode: "pcs",
      label: "Loose (pcs)",
      multiplier: 1 / 12,
    });
  } else if (!options.some((o) => o.mode === "pcs")) {
    options.push({
      mode: "pcs",
      label: "Loose (pcs)",
      multiplier: 1,
    });
  }

  return options;
}

export function getComputedUnitPrice(
  item: InventoryItemRecord | null,
  multiplier = 1
): number {
  if (!item) return 0;
  const basePrice = Number(item.salePrice || 0);
  return Number((basePrice * Math.max(0, multiplier)).toFixed(2));
}

export function formatInvoiceNumber(
  settings: ErpSettingsState,
  warehouseId?: string
): string {
  const whList = Array.isArray(settings.warehouses) ? settings.warehouses : [];
  const matchedWh = whList.find((w) => w.id === warehouseId);
  const prefix = matchedWh?.invoicePrefix?.trim() || "INV";
  const seq = Number(settings.billing?.nextInvoiceSequence || 1);
  return `${prefix}-${String(seq).padStart(5, "0")}`;
}

export function formatHistoryDate(dateIso?: string): string {
  if (!dateIso) return "Recent";
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return "Recent";
  return d.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

export function getAvailablePaymentModes(
  settings: ErpSettingsState
): { key: InvoicePaymentModeKey; label: string }[] {
  const modes = settings.paymentMethods;
  const list: { key: InvoicePaymentModeKey; label: string }[] = [];

  if (modes?.cash !== false) list.push({ key: "cash", label: "Cash" });
  if (modes?.bankTransfer)
    list.push({ key: "bankTransfer", label: "Bank Transfer" });
  if (modes?.cheque) list.push({ key: "cheque", label: "Cheque" });
  if (modes?.mobileWallet)
    list.push({ key: "mobileWallet", label: "Mobile Wallet" });
  if (modes?.creditAccount)
    list.push({ key: "creditAccount", label: "Credit / Khata" });

  return list.length > 0 ? list : [{ key: "cash", label: "Cash" }];
}

export function filterCatalogItems(
  catalog: InventoryItemRecord[],
  query: string,
  selectedItem: InventoryItemRecord | null
): InventoryItemRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return catalog;

  if (selectedItem && q === selectedItem.name.trim().toLowerCase()) {
    return catalog;
  }

  return catalog.filter((item) => {
    const skuMatch = (item.sku || "").toLowerCase().includes(q);
    const nameMatch = (item.name || "").toLowerCase().includes(q);
    const urduMatch = (item.urduName || "").toLowerCase().includes(q);
    return skuMatch || nameMatch || urduMatch;
  });
}

export function findExactCatalogMatch(
  catalog: InventoryItemRecord[],
  query: string
): InventoryItemRecord | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;

  return catalog.find(
    (c) =>
      (c.name || "").trim().toLowerCase() === normalized ||
      (c.sku || "").trim().toLowerCase() === normalized
  );
}

export function calculateQuickLinePreview(params: {
  hasSelectedItem: boolean;
  qty: number;
  rate: number;
  discountPercent: number;
}): number {
  if (!params.hasSelectedItem) return 0;
  const gross =
    Math.max(1, Number(params.qty || 1)) * Math.max(0, Number(params.rate || 0));
  const disc = (gross * normalizeDiscountPercent(params.discountPercent)) / 100;
  return Math.max(0, Number((gross - disc).toFixed(2)));
}

export function buildInvoiceLineFromCatalog(
  item: InventoryItemRecord,
  warehouseId: string,
  _settings: ErpSettingsState,
  qty = 1,
  sellingMode: SellingUnitMode = "base"
): InvoiceLineItem {
  const safeQty = Math.max(1, Number(qty || 1));
  const availableStock = getItemTotalStock(item, warehouseId);
  const modes = getSellingModeOptions(item);
  const chosenMode = modes.find((m) => m.mode === sellingMode) ?? modes[0];

  const unitPrice = getComputedUnitPrice(item, chosenMode.multiplier);
  const defaultDiscount = 0;
  const rawAmount = safeQty * unitPrice;
  const discountAmount = (rawAmount * defaultDiscount) / 100;

  return {
    id: `line-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: item.id,
    sku: item.sku,
    name: item.name,
    urduName: item.urduName,
    unit: chosenMode.label,
    sellingMode: chosenMode.mode,
    packLabel: chosenMode.label,
    packMultiplier: chosenMode.multiplier,
    qty: safeQty,
    unitPrice,
    discountPercent: defaultDiscount,
    lineTotal: Math.max(0, Number((rawAmount - discountAmount).toFixed(2))),
    availableStock,
  };
}

export function recalculateInvoiceLine(
  line: InvoiceLineItem,
  patch: Partial<
    Pick<
      InvoiceLineItem,
      | "qty"
      | "unitPrice"
      | "discountPercent"
      | "sellingMode"
      | "unit"
      | "packLabel"
      | "packMultiplier"
    >
  >
): InvoiceLineItem {
  const qty =
    patch.qty !== undefined ? Math.max(0, Number(patch.qty || 0)) : line.qty;
  const unitPrice =
    patch.unitPrice !== undefined
      ? Math.max(0, Number(patch.unitPrice || 0))
      : line.unitPrice;
  const discountPercent =
    patch.discountPercent !== undefined
      ? normalizeDiscountPercent(patch.discountPercent)
      : normalizeDiscountPercent(line.discountPercent);

  const gross = qty * unitPrice;
  const disc = (gross * discountPercent) / 100;

  return {
    ...line,
    ...patch,
    qty,
    unitPrice,
    discountPercent,
    lineTotal: Math.max(0, Number((gross - disc).toFixed(2))),
  };
}

export function upsertInvoiceLineItem(params: {
  lines: InvoiceLineItem[];
  item: InventoryItemRecord;
  warehouseId: string;
  settings: ErpSettingsState;
  qty: number;
  sellingMode: SellingUnitMode;
  unitPrice: number;
  discountPercent: number;
}): InvoiceLineItem[] {
  const addQty = Math.max(1, Number(params.qty || 1));
  const chosenRate = Math.max(0, Number(params.unitPrice || 0));
  const chosenDisc = normalizeDiscountPercent(params.discountPercent);

  const baseBuilt = buildInvoiceLineFromCatalog(
    params.item,
    params.warehouseId,
    params.settings,
    addQty,
    params.sellingMode
  );

  const configuredLine = recalculateInvoiceLine(baseBuilt, {
    qty: addQty,
    unitPrice: chosenRate,
    discountPercent: chosenDisc,
  });

  const existingIndex = params.lines.findIndex(
    (l) =>
      l.itemId === params.item.id &&
      (l.sellingMode || "base") === params.sellingMode &&
      Number(l.unitPrice) === Number(configuredLine.unitPrice) &&
      Number(l.discountPercent) === Number(configuredLine.discountPercent)
  );

  if (existingIndex >= 0) {
    return params.lines.map((line, idx) =>
      idx === existingIndex
        ? recalculateInvoiceLine(line, { qty: line.qty + addQty })
        : line
    );
  }

  return [...params.lines, configuredLine];
}

export function calculateInvoiceTotals(
  lines: InvoiceLineItem[],
  settings: ErpSettingsState
): InvoiceTotals {
  let subTotal = 0;
  let totalDiscount = 0;

  for (const line of lines) {
    const gross = Number(line.qty || 0) * Number(line.unitPrice || 0);
    const disc = (gross * normalizeDiscountPercent(line.discountPercent)) / 100;
    subTotal += gross;
    totalDiscount += disc;
  }

  const taxableAmount = Math.max(0, subTotal - totalDiscount);
  const salesTaxRate = Number(settings.billing?.defaultSalesTaxPercent || 0);
  const salesTaxAmount = (taxableAmount * salesTaxRate) / 100;

  const applyWithholding = Boolean(settings.billing?.applyWithholdingTax);
  const withholdingRate = Number(
    settings.billing?.defaultWithholdingPercent || 0
  );
  const withholdingAmount = applyWithholding
    ? ((taxableAmount + salesTaxAmount) * withholdingRate) / 100
    : 0;

  const grandTotal = Number(
    (taxableAmount + salesTaxAmount + withholdingAmount).toFixed(2)
  );

  return {
    subTotal: Number(subTotal.toFixed(2)),
    totalDiscount: Number(totalDiscount.toFixed(2)),
    taxableAmount: Number(taxableAmount.toFixed(2)),
    salesTaxAmount: Number(salesTaxAmount.toFixed(2)),
    withholdingAmount: Number(withholdingAmount.toFixed(2)),
    grandTotal,
  };
}

export function getCustomerItemHistoryLastTwoMonths(params: {
  invoices: SavedInvoiceRecord[];
  customerName: string;
  item?: InventoryItemRecord | null;
  daysWindow?: number;
  limit?: number;
}): CustomerItemHistoryEntry[] {
  const {
    invoices,
    customerName,
    item,
    daysWindow = 60,
    limit = 3,
  } = params;

  const trimmedCustomer = customerName.trim().toLowerCase();
  if (!trimmedCustomer || !item) return [];

  const cutoffMs = Date.now() - Math.max(1, daysWindow) * 24 * 60 * 60 * 1000;
  const targetId = item.id;
  const targetSku = (item.sku || "").trim().toLowerCase();

  const matches: CustomerItemHistoryEntry[] = [];

  for (const inv of invoices) {
    const invCustomer = (inv.customerName || "").trim().toLowerCase();
    if (!invCustomer || invCustomer !== trimmedCustomer) continue;

    const invTime = inv.dateIso ? new Date(inv.dateIso).getTime() : NaN;
    if (!Number.isNaN(invTime) && invTime < cutoffMs) continue;

    const lineItems = Array.isArray(inv.items) ? inv.items : [];
    for (const line of lineItems) {
      const sameId = Boolean(targetId && line.itemId === targetId);
      const sameSku = Boolean(
        targetSku && (line.sku || "").trim().toLowerCase() === targetSku
      );
      if (!sameId && !sameSku) continue;

      matches.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        dateIso: inv.dateIso,
        qty: Number(line.qty || 0),
        unit: line.unit || item.unit || "pcs",
        unitPrice: Number(line.unitPrice || 0),
        discountPercent: normalizeDiscountPercent(line.discountPercent),
        lineTotal: Number(line.lineTotal || 0),
      });
    }
  }

  matches.sort((a, b) => {
    const ta = a.dateIso ? new Date(a.dateIso).getTime() : 0;
    const tb = b.dateIso ? new Date(b.dateIso).getTime() : 0;
    return tb - ta;
  });

  return matches.slice(0, Math.max(1, limit));
}

export function validateAndBuildInvoice(params: {
  settings: ErpSettingsState;
  warehouseId: string;
  customerName: string;
  customerPhone: string;
  salesAgentId: string;
  paymentMode: InvoicePaymentModeKey;
  lines: InvoiceLineItem[];
  notes: string;
  catalogItems?: InventoryItemRecord[];
}): {
  ok: boolean;
  error?: string;
  invoice?: SavedInvoiceRecord;
  nextInventoryItems?: InventoryItemRecord[];
} {
  const {
    settings,
    warehouseId,
    customerName,
    customerPhone,
    salesAgentId,
    paymentMode,
    lines,
    notes,
    catalogItems,
  } = params;

  if (!lines || lines.length === 0) {
    return { ok: false, error: "Add at least one item to create an invoice." };
  }

  const invalidLine = lines.find((l) => Number(l.qty) <= 0);
  if (invalidLine) {
    return {
      ok: false,
      error: `Quantity for "${invalidLine.name}" must be greater than 0.`,
    };
  }

  const allowNegativeStock = Boolean(
    settings.inventoryRules?.allowNegativeStock
  );
  const sourceCatalog =
    catalogItems && catalogItems.length > 0
      ? catalogItems
      : getItemsFromSettings(settings);

  if (!allowNegativeStock) {
    for (const line of lines) {
      const catItem = sourceCatalog.find((c) => c.id === line.itemId);
      const currentWhStock = catItem
        ? getItemTotalStock(catItem, warehouseId)
        : Number(line.availableStock || 0);
      const requiredBaseStock =
        Number(line.qty || 0) * Number(line.packMultiplier ?? 1);

      if (requiredBaseStock > currentWhStock + 1e-6) {
        return {
          ok: false,
          error: `Insufficient stock for "${line.name}" (${currentWhStock} ${
            catItem?.unit || "pcs"
          } available).`,
        };
      }
    }
  }

  const nextCatalog: InventoryItemRecord[] = sourceCatalog.map((catItem) => {
    const matchingLines = lines.filter((l) => l.itemId === catItem.id);
    if (matchingLines.length === 0) return catItem;

    const totalDeductBaseQty = matchingLines.reduce(
      (acc: number, l) =>
        acc + Number(l.qty || 0) * Number(l.packMultiplier ?? 1),
      0
    );

    const prevMap =
      catItem.warehouseStock && typeof catItem.warehouseStock === "object"
        ? catItem.warehouseStock
        : {};

    const currentWhQty =
      prevMap[warehouseId] !== undefined
        ? Number(prevMap[warehouseId])
        : getItemTotalStock(catItem, warehouseId);
    const nextWhQty = Number((currentWhQty - totalDeductBaseQty).toFixed(4));

    return {
      ...catItem,
      warehouseStock: {
        ...prevMap,
        [warehouseId]: allowNegativeStock ? nextWhQty : Math.max(0, nextWhQty),
      },
    };
  });

  const totals = calculateInvoiceTotals(lines, settings);
  const invoiceNumber = formatInvoiceNumber(settings, warehouseId);

  const invoice: SavedInvoiceRecord = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber,
    dateIso: new Date().toISOString(),
    warehouseId,
    customerName: customerName.trim() || "Walk-in Customer",
    customerPhone: customerPhone.trim(),
    salesAgentId,
    paymentMode,
    items: lines,
    totals,
    notes: notes.trim(),
  };

  return {
    ok: true,
    invoice,
    nextInventoryItems: nextCatalog,
  };
}