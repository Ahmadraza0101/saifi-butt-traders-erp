import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  appendAuditLogEntries,
  formatCleanNumber,
  getItemTotalStock,
  getItemUnitBreakdown,
  getItemsFromSettings,
  InventoryAuditEntry,
  InventoryItemRecord,
  loadInitialAuditLogs,
  saveAuditLogsToStorage,
} from "@/modules/inventory/Inventory.logic";

export type InvoicePaymentModeKey = PaymentModeKey;
export type SellingUnitMode = "box" | "jar" | "sack" | "dozen" | "pcs";
export type SalesChannelValue =
  | "order_booker"
  | "direct_counter"
  | "wholesale"
  | "agency"
  | "distributor";

const PREFERRED_WAREHOUSE_STORAGE_KEY = "sbt_new_invoice_selected_warehouse_v1";
const PREFERRED_SALES_AGENT_STORAGE_KEY =
  "sbt_new_invoice_selected_sales_agent_v1";

export const PACK_UNIT_DEFINITIONS: { mode: SellingUnitMode; label: string }[] = [
  { mode: "box", label: "Box" },
  { mode: "jar", label: "Jar" },
  { mode: "sack", label: "Sack" },
  { mode: "dozen", label: "Dozen" },
  { mode: "pcs", label: "Pcs" },
];

export const SALES_CHANNEL_DEFINITIONS: {
  value: SalesChannelValue;
  label: string;
}[] = [
  { value: "order_booker", label: "Order Booker" },
  { value: "direct_counter", label: "Direct Counter" },
  { value: "wholesale", label: "Wholesale" },
  { value: "agency", label: "Agency" },
  { value: "distributor", label: "Distributor" },
];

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
  sellingMode: SellingUnitMode;
  packLabel: string;
  packMultiplier: number;
  qty: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  availableStock: number;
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
  customerAddress?: string;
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

export interface ThermalReceiptLineView {
  id: string;
  sku?: string;
  title: string;
  urduName?: string;
  metaText: string;
  qtyText: string;
  rateText: string;
  totalText: string;
}

export interface ThermalReceiptData {
  businessTitle: string;
  businessAddress: string;
  businessPhone: string;
  receiptFooter: string;
  urduFooterLine: string;
  invoiceNumber: string;
  printedAtLabel: string;
  warehouseLabel: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  paymentModeLabel: string;
  salesChannelLabel: string;
  notes: string;
  currencySymbol: string;
  lines: ThermalReceiptLineView[];
  subTotalText: string;
  discountText: string;
  taxText: string;
  grandTotalText: string;
}

export interface UnitCostValidationResult {
  ok: boolean;
  unitCost: number;
  totalCostForQty: number;
  totalSaleForQty: number;
  error?: string;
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

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

function roundQty(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10000) / 10000;
}

function normalizeAsciiDigits(rawValue: unknown): string {
  return String(rawValue ?? "")
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, "");
}

export function formatPakistaniMobileInput(rawValue: unknown): string {
  const digits = normalizeAsciiDigits(rawValue).slice(0, 11);
  if (!digits) return "";
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

function normalizeCustomerKey(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function extractCustomerAddressFromInvoice(inv: SavedInvoiceRecord): string {
  const rawInv = inv as SavedInvoiceRecord & Record<string, unknown>;
  const candidates = [
    rawInv.customerAddress,
    rawInv.shopAddress,
    rawInv.address,
    rawInv.location,
  ];
  for (const cand of candidates) {
    const cleaned = String(cand ?? "").trim();
    if (cleaned) return cleaned;
  }
  return "";
}

export function findCustomerDetailsFromHistory(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
}): {
  phone: string;
  address: string;
} {
  const normalizedName = normalizeCustomerKey(params.customerName);
  if (!normalizedName) return { phone: "", address: "" };

  const history = Array.isArray(params.invoices) ? params.invoices : [];
  let exactPhone = "";
  let exactAddress = "";
  let exactPhoneTime = -Infinity;
  let exactAddressTime = -Infinity;

  let partialPhone = "";
  let partialAddress = "";
  let partialPhoneTime = -Infinity;
  let partialAddressTime = -Infinity;

  for (const inv of history) {
    if (!inv) continue;
    const invCustomer = normalizeCustomerKey(inv.customerName);
    if (!invCustomer) continue;

    const isExact = invCustomer === normalizedName;
    const isPrefix =
      normalizedName.length >= 2 && invCustomer.startsWith(normalizedName);

    if (!isExact && !isPrefix) continue;

    const invTime = inv.dateIso ? new Date(inv.dateIso).getTime() : 0;
    const effectiveTime = Number.isNaN(invTime) ? 0 : invTime;

    const candidatePhone = formatPakistaniMobileInput(inv.customerPhone);
    const candidateAddress = extractCustomerAddressFromInvoice(inv);

    if (isExact) {
      if (candidatePhone && effectiveTime >= exactPhoneTime) {
        exactPhoneTime = effectiveTime;
        exactPhone = candidatePhone;
      }
      if (candidateAddress && effectiveTime >= exactAddressTime) {
        exactAddressTime = effectiveTime;
        exactAddress = candidateAddress;
      }
    } else if (isPrefix) {
      if (candidatePhone && effectiveTime >= partialPhoneTime) {
        partialPhoneTime = effectiveTime;
        partialPhone = candidatePhone;
      }
      if (candidateAddress && effectiveTime >= partialAddressTime) {
        partialAddressTime = effectiveTime;
        partialAddress = candidateAddress;
      }
    }
  }

  return {
    phone: exactPhone || partialPhone,
    address: exactAddress || partialAddress,
  };
}

export function findCustomerPhoneFromHistory(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
}): string {
  return findCustomerDetailsFromHistory(params).phone;
}

export function handleCustomerNameChangeWithHistory(params: {
  nextCustomerName: string;
  currentCustomerPhone: string;
  currentCustomerAddress?: string;
  invoices: SavedInvoiceRecord[] | undefined | null;
}): {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  matchedExistingCustomer: boolean;
} {
  const nextCustomerName = String(params.nextCustomerName ?? "");
  const historical = findCustomerDetailsFromHistory({
    invoices: params.invoices,
    customerName: nextCustomerName,
  });

  if (historical.phone || historical.address) {
    return {
      customerName: nextCustomerName,
      customerPhone:
        historical.phone || formatPakistaniMobileInput(params.currentCustomerPhone),
      customerAddress:
        historical.address || String(params.currentCustomerAddress ?? ""),
      matchedExistingCustomer: true,
    };
  }

  const previousHistorical = findCustomerDetailsFromHistory({
    invoices: params.invoices,
    customerName: nextCustomerName.slice(0, -1),
  });

  const shouldClearPhone =
    !nextCustomerName.trim() ||
    (Boolean(previousHistorical.phone) &&
      formatPakistaniMobileInput(params.currentCustomerPhone) ===
        previousHistorical.phone);

  const shouldClearAddress =
    !nextCustomerName.trim() ||
    (Boolean(previousHistorical.address) &&
      String(params.currentCustomerAddress ?? "").trim() ===
        previousHistorical.address);

  return {
    customerName: nextCustomerName,
    customerPhone: shouldClearPhone
      ? ""
      : formatPakistaniMobileInput(params.currentCustomerPhone),
    customerAddress: shouldClearAddress
      ? ""
      : String(params.currentCustomerAddress ?? ""),
    matchedExistingCustomer: false,
  };
}

export function isValidPackUnitMode(mode: unknown): mode is SellingUnitMode {
  return (
    mode === "box" ||
    mode === "jar" ||
    mode === "sack" ||
    mode === "dozen" ||
    mode === "pcs"
  );
}

export function normalizePackUnitMode(
  mode: unknown,
  fallback: SellingUnitMode = "pcs"
): SellingUnitMode {
  return isValidPackUnitMode(mode) ? mode : fallback;
}

export function normalizeDiscountPercent(value: unknown): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return 0;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(100, roundMoney(num));
}

export function normalizePositiveQty(value: unknown, fallback = 1): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return roundQty(num);
}

export function normalizeNonNegativeRate(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return roundMoney(num);
}

export function createBlankItemDraftState(): ItemEntryDraftState {
  return {
    itemSearchQuery: "",
    selectedItemId: "",
    selectedItem: null,
    sellingMode: "pcs",
    qtyInput: "1",
    rateInput: "",
    discountInput: "",
    editingLineId: null,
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
    customerAddress: "",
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
  _settings?: ErpSettingsState
): SalesChannelValue {
  const savedChannel = readStorageValue(PREFERRED_SALES_AGENT_STORAGE_KEY);
  const matched = SALES_CHANNEL_DEFINITIONS.find(
    (item) => item.value === savedChannel
  );
  return matched ? matched.value : "order_booker";
}

export function persistPreferredSalesAgentId(salesAgentId: string): void {
  const matched = SALES_CHANNEL_DEFINITIONS.find(
    (item) => item.value === salesAgentId
  );
  writeStorageValue(
    PREFERRED_SALES_AGENT_STORAGE_KEY,
    matched ? matched.value : "order_booker"
  );
}

export function getSalesChannelLabel(channelValue?: string): string {
  const matched = SALES_CHANNEL_DEFINITIONS.find(
    (item) => item.value === channelValue
  );
  return matched ? matched.label : "Order Booker";
}

function getPackMultiplierFromBreakdown(
  item: InventoryItemRecord | null,
  mode: SellingUnitMode
): number {
  if (mode === "pcs" || !item) return 1;

  const breakdown = getItemUnitBreakdown(item, 0);
  const masterLabel = (breakdown.masterUnitLabel || "").toLowerCase();
  const subLabel = (breakdown.subUnitLabel || "").toLowerCase();
  const masterMult =
    breakdown.totalPcsPerMaster > 1 ? breakdown.totalPcsPerMaster : 1;
  const subMult =
    breakdown.innerPcsPerSubUnit > 1 ? breakdown.innerPcsPerSubUnit : 1;

  if (mode === "box") {
    if (subLabel.includes("box") && subMult > 1) return subMult;
    if (masterLabel.includes("box") && masterMult > 1) return masterMult;
    if (subMult > 1) return subMult;
    if (masterMult > 1) return masterMult;
    return 1;
  }

  if (mode === "jar") {
    if (subLabel.includes("jar") && subMult > 1) return subMult;
    if (masterLabel.includes("jar") && masterMult > 1) return masterMult;
    if (subMult > 1) return subMult;
    return 1;
  }

  if (mode === "sack") {
    if (masterLabel.includes("sack") && masterMult > 1) return masterMult;
    if (subLabel.includes("sack") && subMult > 1) return subMult;
    if (masterMult > 1) return masterMult;
    return 1;
  }

  if (mode === "dozen") {
    if (
      (subLabel.includes("dozen") || subLabel.includes("dzn")) &&
      subMult > 1
    ) {
      return subMult;
    }
    if (
      (masterLabel.includes("dozen") || masterLabel.includes("dzn")) &&
      masterMult > 1
    ) {
      return masterMult;
    }
    return 12;
  }

  return 1;
}

export function getSellingModeOptions(
  item: InventoryItemRecord | null
): SellingModeOption[] {
  return PACK_UNIT_DEFINITIONS.map((def) => ({
    mode: def.mode,
    label: def.label,
    multiplier: getPackMultiplierFromBreakdown(item, def.mode),
  }));
}

export function getDefaultSellingMode(
  _item: InventoryItemRecord | null
): SellingUnitMode {
  return "pcs";
}

export function resolveItemUnitCostForMode(
  item: InventoryItemRecord | null,
  sellingMode: SellingUnitMode
): number {
  if (!item) return 0;

  const rawItem = item as InventoryItemRecord & Record<string, unknown>;
  const breakdown = getItemUnitBreakdown(item, 0);

  const subUnitCost = Number(
    rawItem.subUnitCost ??
      rawItem.subUnitPurchasePrice ??
      rawItem.packCost ??
      0
  );
  const basePurchaseCost = Number(
    rawItem.purchasePrice ??
      rawItem.costPrice ??
      rawItem.unitCost ??
      0
  );
  const explicitPcCost = Number(
    rawItem.pcCost ??
      rawItem.pieceCost ??
      rawItem.perPieceCost ??
      0
  );

  const pcsPerSubUnit =
    breakdown.innerPcsPerSubUnit > 1
      ? breakdown.innerPcsPerSubUnit
      : Number(rawItem.pcsPerSubUnit ?? rawItem.innerPcs ?? 1) > 1
        ? Number(rawItem.pcsPerSubUnit ?? rawItem.innerPcs ?? 1)
        : 1;

  const normalizedMode = normalizePackUnitMode(sellingMode, "pcs");

  if (normalizedMode === "pcs") {
    if (subUnitCost > 0) {
      return roundMoney(subUnitCost / pcsPerSubUnit);
    }
    if (explicitPcCost > 0) {
      return roundMoney(explicitPcCost);
    }
    if (basePurchaseCost > 0) {
      return roundMoney(
        pcsPerSubUnit > 1
          ? basePurchaseCost / pcsPerSubUnit
          : basePurchaseCost
      );
    }
    return 0;
  }

  if (subUnitCost > 0) {
    return roundMoney(subUnitCost);
  }
  if (basePurchaseCost > 0) {
    return roundMoney(basePurchaseCost);
  }
  if (explicitPcCost > 0) {
    const mult = getPackMultiplierFromBreakdown(item, normalizedMode);
    return roundMoney(explicitPcCost * mult);
  }

  return 0;
}

export function validateSaleRateAgainstCost(params: {
  item: InventoryItemRecord | null;
  sellingMode: SellingUnitMode;
  qty: number;
  saleRate: number;
  discountPercent?: number;
  currencySymbol?: string;
}): UnitCostValidationResult {
  const {
    item,
    sellingMode,
    qty,
    saleRate,
    discountPercent = 0,
    currencySymbol = "Rs.",
  } = params;

  const safeQty = normalizePositiveQty(qty, 1);
  const safeRate = normalizeNonNegativeRate(saleRate);
  const safeDisc = normalizeDiscountPercent(discountPercent);
  const normalizedMode = normalizePackUnitMode(sellingMode, "pcs");
  const modeLabel =
    PACK_UNIT_DEFINITIONS.find((d) => d.mode === normalizedMode)?.label ||
    "Pcs";

  if (!item) {
    return {
      ok: true,
      unitCost: 0,
      totalCostForQty: 0,
      totalSaleForQty: roundMoney(safeQty * safeRate),
    };
  }

  const unitCost = resolveItemUnitCostForMode(item, normalizedMode);
  const totalCostForQty = roundMoney(unitCost * safeQty);
  const grossSaleForQty = roundMoney(safeRate * safeQty);
  const netSaleForQty = roundMoney(
    grossSaleForQty - (grossSaleForQty * safeDisc) / 100
  );

  if (unitCost <= 0) {
    return {
      ok: true,
      unitCost: 0,
      totalCostForQty: 0,
      totalSaleForQty: netSaleForQty,
    };
  }

  if (normalizedMode === "pcs") {
    if (safeRate <= unitCost + 1e-6 || netSaleForQty <= totalCostForQty + 1e-6) {
      return {
        ok: false,
        unitCost,
        totalCostForQty,
        totalSaleForQty: netSaleForQty,
        error: `Sale rate cannot be less than or equal to cost! Per-Pc Cost: ${currencySymbol} ${formatCleanNumber(
          unitCost
        )} | Cost for ${formatCleanNumber(
          safeQty
        )} Pcs: ${currencySymbol} ${formatCleanNumber(
          totalCostForQty
        )} (Your Total: ${currencySymbol} ${formatCleanNumber(netSaleForQty)}).`,
      };
    }
  } else {
    if (safeRate <= unitCost + 1e-6 || netSaleForQty <= totalCostForQty + 1e-6) {
      return {
        ok: false,
        unitCost,
        totalCostForQty,
        totalSaleForQty: netSaleForQty,
        error: `${modeLabel} sale rate (${currencySymbol} ${formatCleanNumber(
          safeRate
        )}) cannot be less than or equal to ${modeLabel} cost price (${currencySymbol} ${formatCleanNumber(
          unitCost
        )}).`,
      };
    }
  }

  return {
    ok: true,
    unitCost,
    totalCostForQty,
    totalSaleForQty: netSaleForQty,
  };
}

export function formatInvoiceNumber(
  settings: ErpSettingsState,
  _warehouseId?: string,
  existingInvoices?: SavedInvoiceRecord[] | null
): string {
  const list = Array.isArray(existingInvoices) ? existingInvoices : null;

  if (list !== null) {
    if (list.length === 0) {
      return "01";
    }
    let maxSeq = 0;
    for (const inv of list) {
      const digits = String(inv?.invoiceNumber ?? "").replace(/\D/g, "");
      const num = digits ? Number(digits) : 0;
      if (Number.isFinite(num) && num > maxSeq) {
        maxSeq = Math.floor(num);
      }
    }
    const nextSeq = maxSeq + 1;
    return nextSeq < 10 ? `0${nextSeq}` : String(nextSeq);
  }

  const rawSeq = Number(settings?.billing?.nextInvoiceSequence ?? 1);
  const isLegacyDemoDefault = rawSeq >= 1000;
  const seq =
    !Number.isFinite(rawSeq) || rawSeq <= 0 || isLegacyDemoDefault
      ? 1
      : Math.floor(rawSeq);

  return seq < 10 ? `0${seq}` : String(seq);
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
  const activeCatalog = (Array.isArray(catalog) ? catalog : []).filter(
    (c) => c && c.isActive !== false
  );
  if (!q) return activeCatalog;

  if (selectedItem && q === selectedItem.name.trim().toLowerCase()) {
    return activeCatalog;
  }

  return activeCatalog.filter((item) => {
    const skuMatch = (item.sku || "").toLowerCase().includes(q);
    const barcodeMatch = (item.barcode || "").toLowerCase().includes(q);
    const nameMatch = (item.name || "").toLowerCase().includes(q);
    const urduMatch = (item.urduName || "").toLowerCase().includes(q);
    const catMatch = (item.category || "").toLowerCase().includes(q);
    return skuMatch || barcodeMatch || nameMatch || urduMatch || catMatch;
  });
}

export function findExactCatalogMatch(
  catalog: InventoryItemRecord[],
  query: string
): InventoryItemRecord | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return undefined;

  return (Array.isArray(catalog) ? catalog : []).find(
    (c) =>
      c &&
      c.isActive !== false &&
      ((c.name || "").trim().toLowerCase() === normalized ||
        (c.sku || "").trim().toLowerCase() === normalized ||
        (c.barcode || "").trim().toLowerCase() === normalized)
  );
}

export function calculateQuickLinePreview(params: {
  hasSelectedItem: boolean;
  qty: number;
  rate: number;
  discountPercent: number;
}): number {
  if (!params.hasSelectedItem) return 0;
  const qty = Math.max(0, Number(params.qty || 0));
  const rate = Math.max(0, Number(params.rate || 0));
  if (qty <= 0 || rate <= 0) return 0;
  const gross = qty * rate;
  const disc = (gross * normalizeDiscountPercent(params.discountPercent)) / 100;
  return Math.max(0, roundMoney(gross - disc));
}

export function buildInvoiceLineFromCatalog(
  item: InventoryItemRecord,
  warehouseId: string,
  _settings: ErpSettingsState,
  qty = 1,
  sellingMode: SellingUnitMode = "pcs",
  openSalePrice = 0
): InvoiceLineItem {
  const safeQty = normalizePositiveQty(qty, 1);
  const availableStock = getItemTotalStock(item, warehouseId);
  const normalizedMode = normalizePackUnitMode(sellingMode, "pcs");
  const modes = getSellingModeOptions(item);
  const chosenMode =
    modes.find((m) => m.mode === normalizedMode) ??
    modes.find((m) => m.mode === "pcs") ??
    modes[0];

  const unitPrice = normalizeNonNegativeRate(openSalePrice);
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
    lineTotal: Math.max(0, roundMoney(rawAmount - discountAmount)),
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
      ? normalizeNonNegativeRate(patch.unitPrice)
      : normalizeNonNegativeRate(line.unitPrice);
  const discountPercent =
    patch.discountPercent !== undefined
      ? normalizeDiscountPercent(patch.discountPercent)
      : normalizeDiscountPercent(line.discountPercent);
  const nextMode = normalizePackUnitMode(
    patch.sellingMode ?? line.sellingMode,
    "pcs"
  );

  const gross = qty * unitPrice;
  const disc = (gross * discountPercent) / 100;

  return {
    ...line,
    ...patch,
    sellingMode: nextMode,
    qty,
    unitPrice,
    discountPercent,
    lineTotal: Math.max(0, roundMoney(gross - disc)),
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
  editingLineId?: string | null;
}): InvoiceLineItem[] {
  const addQty = normalizePositiveQty(params.qty, 1);
  const chosenRate = normalizeNonNegativeRate(params.unitPrice);
  const chosenDisc = normalizeDiscountPercent(params.discountPercent);
  const chosenMode = normalizePackUnitMode(params.sellingMode, "pcs");

  const baseBuilt = buildInvoiceLineFromCatalog(
    params.item,
    params.warehouseId,
    params.settings,
    addQty,
    chosenMode,
    chosenRate
  );

  const configuredLine = recalculateInvoiceLine(baseBuilt, {
    qty: addQty,
    unitPrice: chosenRate,
    discountPercent: chosenDisc,
  });

  if (params.editingLineId) {
    return params.lines.map((line) =>
      line.id === params.editingLineId
        ? { ...configuredLine, id: line.id }
        : line
    );
  }

  const existingIndex = params.lines.findIndex(
    (l) =>
      l.itemId === params.item.id &&
      normalizePackUnitMode(l.sellingMode, "pcs") === chosenMode &&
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

export function resetItemEntryAfterAdd(params: {
  lines: InvoiceLineItem[];
  item: InventoryItemRecord;
  warehouseId: string;
  settings: ErpSettingsState;
  qty: number;
  sellingMode: SellingUnitMode;
  unitPrice: number;
  discountPercent: number;
  editingLineId?: string | null;
}): {
  lines: InvoiceLineItem[];
  draft: ItemEntryDraftState;
  shouldOpenDropdown: boolean;
} {
  const nextLines = upsertInvoiceLineItem(params);

  return {
    lines: nextLines,
    draft: createBlankItemDraftState(),
    shouldOpenDropdown: false,
  };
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

  const grandTotal = roundMoney(
    taxableAmount + salesTaxAmount + withholdingAmount
  );

  return {
    subTotal: roundMoney(subTotal),
    totalDiscount: roundMoney(totalDiscount),
    taxableAmount: roundMoney(taxableAmount),
    salesTaxAmount: roundMoney(salesTaxAmount),
    withholdingAmount: roundMoney(withholdingAmount),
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
    limit = 25,
  } = params;

  const trimmedCustomer = normalizeCustomerKey(customerName);
  if (!trimmedCustomer || !item) return [];

  const cutoffMs = Date.now() - Math.max(1, daysWindow) * 24 * 60 * 60 * 1000;
  const targetId = item.id;
  const targetSku = (item.sku || "").trim().toLowerCase();

  const matches: CustomerItemHistoryEntry[] = [];

  for (const inv of Array.isArray(invoices) ? invoices : []) {
    const invCustomer = normalizeCustomerKey(inv.customerName);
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
        unit: line.unit || item.unit || "Pcs",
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
  customerAddress?: string;
  salesAgentId: string;
  paymentMode: InvoicePaymentModeKey;
  lines: InvoiceLineItem[];
  notes: string;
  catalogItems?: InventoryItemRecord[];
  existingInvoices?: SavedInvoiceRecord[] | null;
}): {
  ok: boolean;
  error?: string;
  invoice?: SavedInvoiceRecord;
  nextInventoryItems?: InventoryItemRecord[];
  auditEntries?: InventoryAuditEntry[];
} {
  const {
    settings,
    warehouseId,
    customerName,
    customerPhone,
    customerAddress = "",
    salesAgentId,
    paymentMode,
    lines,
    notes,
    catalogItems,
    existingInvoices,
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
  const currencySymbol = settings.billing?.currencySymbol || "Rs.";

  for (const line of lines) {
    const catItem = sourceCatalog.find((c) => c.id === line.itemId) || null;
    const costCheck = validateSaleRateAgainstCost({
      item: catItem,
      sellingMode: line.sellingMode,
      qty: line.qty,
      saleRate: line.unitPrice,
      discountPercent: line.discountPercent,
      currencySymbol,
    });
    if (!costCheck.ok) {
      return {
        ok: false,
        error: `${line.name}: ${costCheck.error}`,
      };
    }

    if (!allowNegativeStock) {
      const currentWhStock = catItem
        ? getItemTotalStock(catItem, warehouseId)
        : Number(line.availableStock || 0);
      const requiredBaseStock =
        Number(line.qty || 0) * Number(line.packMultiplier ?? 1);

      if (requiredBaseStock > currentWhStock + 1e-6) {
        return {
          ok: false,
          error: `Insufficient stock for "${line.name}" (${formatCleanNumber(
            currentWhStock
          )} ${catItem?.unit || "Pcs"} available).`,
        };
      }
    }
  }

  const nowIso = new Date().toISOString();
  const totals = calculateInvoiceTotals(lines, settings);
  const invoiceNumber = formatInvoiceNumber(
    settings,
    warehouseId,
    existingInvoices
  );
  const warehouseLabel =
    (settings.warehouses || []).find((w) => w.id === warehouseId)?.name ||
    warehouseId ||
    "Main Warehouse";

  const auditEntries: InventoryAuditEntry[] = [];

  const nextCatalog: InventoryItemRecord[] = sourceCatalog.map((catItem) => {
    const matchingLines = lines.filter((l) => l.itemId === catItem.id);
    if (matchingLines.length === 0) return catItem;

    const totalDeductBaseQty = roundQty(
      matchingLines.reduce(
        (acc: number, l) =>
          acc + Number(l.qty || 0) * Number(l.packMultiplier ?? 1),
        0
      )
    );

    const prevMap =
      catItem.warehouseStock && typeof catItem.warehouseStock === "object"
        ? catItem.warehouseStock
        : {};

    const currentWhQty =
      prevMap[warehouseId] !== undefined
        ? Number(prevMap[warehouseId])
        : getItemTotalStock(catItem, warehouseId);
    const nextWhQty = roundQty(currentWhQty - totalDeductBaseQty);
    const finalWhQty = allowNegativeStock ? nextWhQty : Math.max(0, nextWhQty);

    auditEntries.push({
      id: `aud-inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      itemId: catItem.id,
      sku: catItem.sku,
      itemName: catItem.name,
      warehouseId,
      warehouseName: warehouseLabel,
      type: "STOCK_OUT",
      deltaPcs: -totalDeductBaseQty,
      balanceAfterPcs: finalWhQty,
      reason: `Invoice ${invoiceNumber} (${customerName.trim() || "Walk-in Customer"})`,
    });

    return {
      ...catItem,
      updatedAt: nowIso,
      warehouseStock: {
        ...prevMap,
        [warehouseId]: finalWhQty,
      },
    };
  });

  const normalizedChannel = resolvePreferredSalesAgentId(settings);
  const validChannel = SALES_CHANNEL_DEFINITIONS.some(
    (ch) => ch.value === salesAgentId
  )
    ? salesAgentId
    : normalizedChannel;

  const invoice: SavedInvoiceRecord = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceNumber,
    dateIso: nowIso,
    warehouseId,
    customerName: customerName.trim() || "Walk-in Customer",
    customerPhone: formatPakistaniMobileInput(customerPhone),
    customerAddress: String(customerAddress ?? "").trim(),
    salesAgentId: validChannel,
    paymentMode,
    items: lines.map((l) => ({
      ...l,
      sellingMode: normalizePackUnitMode(l.sellingMode, "pcs"),
      unit: l.unit || l.packLabel || "Pcs",
      packLabel: l.packLabel || l.unit || "Pcs",
    })),
    totals,
    notes: notes.trim(),
  };

  return {
    ok: true,
    invoice,
    nextInventoryItems: nextCatalog,
    auditEntries,
  };
}

function formatReceiptTimestamp(dateIso?: string): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  if (Number.isNaN(d.getTime())) return formatHistoryDate(dateIso);
  const datePart = d.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
  const timePart = d.toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${datePart} ${timePart}`;
}

export function buildThermalReceiptData(params: {
  invoice: SavedInvoiceRecord;
  settings: ErpSettingsState;
  warehouseLabel?: string;
  paymentModeLabel?: string;
  urduFooterLine?: string;
}): ThermalReceiptData {
  const {
    invoice,
    settings,
    warehouseLabel,
    paymentModeLabel,
    urduFooterLine,
  } = params;
  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const businessTitle = "SAIFI BUTT TRADERS";
  const businessAddress = "";
  const businessPhone = "";
  const receiptFooter = "Thank you for your business!";
  const resolvedUrduFooter =
    urduFooterLine !== undefined
      ? urduFooterLine.trim()
      : "آپ کے کاروبار کا شکریہ";

  const totalTax = roundMoney(
    Number(invoice.totals?.salesTaxAmount || 0) +
      Number(invoice.totals?.withholdingAmount || 0)
  );
  const totalDiscount = roundMoney(Number(invoice.totals?.totalDiscount || 0));
  const subTotal = roundMoney(Number(invoice.totals?.subTotal || 0));
  const grandTotal = roundMoney(Number(invoice.totals?.grandTotal || 0));

  const resolvedWarehouse =
    warehouseLabel ||
    (Array.isArray(settings.warehouses) ? settings.warehouses : []).find(
      (w) => w.id === invoice.warehouseId
    )?.name ||
    invoice.warehouseId ||
    "Main Warehouse";

  const resolvedPayment =
    paymentModeLabel ||
    getAvailablePaymentModes(settings).find((m) => m.key === invoice.paymentMode)
      ?.label ||
    String(invoice.paymentMode || "Cash");

  const resolvedChannel = getSalesChannelLabel(invoice.salesAgentId);

  const safeLines: ThermalReceiptLineView[] = (
    Array.isArray(invoice.items) ? invoice.items : []
  ).map((line, index) => {
    const discText =
      Number(line.discountPercent || 0) > 0
        ? `Disc ${Number(line.discountPercent)}%`
        : "";
    return {
      id: line.id || `r-line-${index}`,
      sku: line.sku || "",
      title: line.name || "Item",
      urduName: line.urduName,
      metaText: discText,
      qtyText: formatCleanNumber(Number(line.qty || 0)),
      rateText: Number(line.unitPrice || 0).toLocaleString(),
      totalText: Number(line.lineTotal || 0).toLocaleString(),
    };
  });

  return {
    businessTitle,
    businessAddress,
    businessPhone,
    receiptFooter,
    urduFooterLine: resolvedUrduFooter,
    invoiceNumber: invoice.invoiceNumber,
    printedAtLabel: formatReceiptTimestamp(invoice.dateIso),
    warehouseLabel: resolvedWarehouse,
    customerName: invoice.customerName || "Walk-in Customer",
    customerPhone: formatPakistaniMobileInput(invoice.customerPhone),
    customerAddress: extractCustomerAddressFromInvoice(invoice),
    paymentModeLabel: resolvedPayment,
    salesChannelLabel: resolvedChannel,
    notes: invoice.notes || "",
    currencySymbol,
    lines: safeLines,
    subTotalText: `${currencySymbol} ${subTotal.toLocaleString()}`,
    discountText:
      totalDiscount > 0
        ? `-${currencySymbol} ${totalDiscount.toLocaleString()}`
        : `${currencySymbol} 0`,
    taxText: `${currencySymbol} ${totalTax.toLocaleString()}`,
    grandTotalText: `${currencySymbol} ${grandTotal.toLocaleString()}`,
  };
}

function escapeReceiptHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function build80mmReceiptHtml(receipt: ThermalReceiptData): string {
  const rowsHtml = (Array.isArray(receipt.lines) ? receipt.lines : [])
    .map((line, idx) => {
      const metaPart = line.metaText
        ? `<div class="meta">${escapeReceiptHtml(line.metaText)}</div>`
        : "";
      const urduValue = (line.urduName || "").trim() || "—";
      return `
        <tr>
          <td class="col-sr bold">${idx + 1}</td>
          <td class="col-eng">
            <div class="item-title">${escapeReceiptHtml(line.title)}</div>
            ${metaPart}
          </td>
          <td class="col-urdu bold" dir="rtl">${escapeReceiptHtml(urduValue)}</td>
          <td class="col-num bold">${escapeReceiptHtml(line.qtyText)}</td>
          <td class="col-num bold">${escapeReceiptHtml(line.rateText)}</td>
          <td class="col-num bold">${escapeReceiptHtml(line.totalText)}</td>
        </tr>
      `;
    })
    .join("");

  const addressRow = receipt.customerAddress
    ? `
      <div class="meta-row">
        <span class="label">Address</span>
        <span class="val bold">${escapeReceiptHtml(receipt.customerAddress)}</span>
      </div>
    `
    : "";

  const customerBlock = `
    <div class="party-section">
      <div class="party-heading">BILL TO / ACCOUNT</div>
      <div class="meta-row">
        <span class="label">Customer</span>
        <span class="val bold">${escapeReceiptHtml(receipt.customerName || "Walk-in Customer")}</span>
      </div>
      <div class="meta-row">
        <span class="label">Phone</span>
        <span class="val bold">${escapeReceiptHtml(receipt.customerPhone || "—")}</span>
      </div>
      ${addressRow}
      <div class="meta-row">
        <span class="label">Payment</span>
        <span class="val bold">${escapeReceiptHtml(receipt.paymentModeLabel)}</span>
      </div>
    </div>
  `;

  const notesLine = receipt.notes
    ? `<div class="notes"><span class="notes-lbl">REMARKS:</span> ${escapeReceiptHtml(receipt.notes)}</div>`
    : "";

  const urduFooterHtml = receipt.urduFooterLine
    ? `<div class="urdu-footer" dir="rtl">${escapeReceiptHtml(receipt.urduFooterLine)}</div>`
    : "";

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>INV # ${escapeReceiptHtml(receipt.invoiceNumber)}</title>
    <style>
      @page {
        size: 80mm auto;
        margin: 4mm;
      }
      * {
        box-sizing: border-box;
        color: #000000 !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      html,
      body {
        width: 72mm;
        max-width: 72mm;
        margin: 0 auto;
        padding: 0;
        background: #ffffff;
        color: #000000;
        font-family: "Courier New", Courier, monospace;
        font-size: 8.2px;
        font-weight: 600;
        line-height: 1.25;
      }
      .invoice-frame {
        width: 100%;
        border: 2px solid #000000;
        padding: 2.2mm;
        background: #ffffff;
        color: #000000;
      }
      .header {
        text-align: center;
        border-bottom: 2px double #000000;
        padding-bottom: 4px;
        margin-bottom: 4px;
      }
      .brand {
        font-size: 12.6px;
        font-weight: 700;
        letter-spacing: 0.9px;
        text-transform: uppercase;
        color: #000000;
      }
      .inv-strip {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 4px;
        margin-top: 4px;
        padding: 2.5px 3px;
        border-top: 1px solid #000000;
        border-bottom: 1px solid #000000;
        background: #ffffff;
        font-size: 7.4px;
        font-weight: 700;
        color: #000000;
      }
      .party-section {
        border: 1px solid #000000;
        padding: 2.5px 3.5px;
        margin-bottom: 4px;
        background: #ffffff;
      }
      .party-heading {
        font-size: 6.8px;
        font-weight: 700;
        letter-spacing: 0.8px;
        text-transform: uppercase;
        padding-bottom: 1.5px;
        margin-bottom: 2px;
        border-bottom: 1px solid #000000;
        color: #000000;
      }
      .meta-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 6px;
        font-size: 7.8px;
        padding: 1px 0;
        color: #000000;
      }
      .label {
        font-weight: 700;
        color: #000000;
        flex-shrink: 0;
      }
      .val {
        color: #000000;
        text-align: right;
        word-break: break-word;
      }
      .bold {
        font-weight: 700;
        color: #000000;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        border: 1.5px solid #000000;
        background: #ffffff;
      }
      th,
      td {
        padding: 2.2px 0.8px;
        text-align: center;
        vertical-align: middle;
        border-right: 1px solid #000000;
        color: #000000;
        background: #ffffff;
      }
      th:last-child,
      td:last-child {
        border-right: 0;
      }
      thead tr {
        border-bottom: 1.5px solid #000000;
        background: #ffffff;
        height: 17px;
      }
      tbody tr {
        border-bottom: 1px solid #000000;
        min-height: 16px;
        background: #ffffff;
      }
      tbody tr:last-child {
        border-bottom: 0;
      }
      th.col-sr,
      td.col-sr {
        width: 7%;
        text-align: center;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      th.col-eng,
      td.col-eng {
        width: 26%;
        text-align: center;
        word-break: break-word;
      }
      th.col-urdu,
      td.col-urdu {
        width: 19%;
        text-align: center;
        word-break: break-word;
      }
      th.col-num,
      td.col-num {
        width: 16%;
        text-align: center;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
      th {
        font-size: 6.7px;
        font-weight: 700;
        letter-spacing: 0.25px;
        text-transform: uppercase;
        line-height: 1.15;
        color: #000000;
      }
      .item-title {
        font-weight: 700;
        font-size: 7.5px;
        text-align: center;
        color: #000000;
      }
      .meta {
        font-size: 6.7px;
        font-weight: 700;
        text-align: center;
        line-height: 1.15;
        color: #000000;
      }
      .summary-section {
        margin-top: 4px;
        padding: 2.5px 3px;
        border: 1px solid #000000;
        background: #ffffff;
        font-size: 8px;
        font-weight: 700;
        color: #000000;
      }
      .total-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        padding: 1.2px 1px;
        color: #000000;
      }
      .grand-total {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 6px;
        margin-top: 3px;
        padding: 3.5px 3px;
        border-top: 1.5px solid #000000;
        border-bottom: 2px solid #000000;
        background: #ffffff;
        color: #000000;
        font-size: 10px;
        font-weight: 700;
      }
      .notes {
        margin-top: 3px;
        padding: 2px 1px;
        border-top: 1px dashed #000000;
        font-size: 7.4px;
        font-weight: 700;
        word-break: break-word;
        color: #000000;
      }
      .notes-lbl {
        font-weight: 700;
        color: #000000;
      }
      .footer {
        margin-top: 4.5px;
        padding-top: 3.5px;
        border-top: 1px solid #000000;
        background: #ffffff;
        text-align: center;
        font-size: 7.8px;
        font-weight: 700;
        color: #000000;
      }
      .urdu-footer {
        margin-top: 2.5px;
        font-family: "Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", Tahoma, Arial, sans-serif;
        font-size: 10.2px;
        font-weight: 700;
        line-height: 1.6;
        color: #000000;
        text-align: center;
      }
    </style>
  </head>
  <body>
    <div class="invoice-frame">
      <div class="header">
        <div class="brand">${escapeReceiptHtml(receipt.businessTitle)}</div>
        <div class="inv-strip">
          <span class="bold">INV #: ${escapeReceiptHtml(receipt.invoiceNumber)}</span>
          <span class="bold">${escapeReceiptHtml(receipt.printedAtLabel)}</span>
        </div>
      </div>

      ${customerBlock}

      <table>
        <thead>
          <tr>
            <th class="col-sr">#</th>
            <th class="col-eng">DESCRIPTION</th>
            <th class="col-urdu">اردو</th>
            <th class="col-num">QTY</th>
            <th class="col-num">RATE</th>
            <th class="col-num">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="summary-section">
        <div class="total-row">
          <span>Subtotal</span>
          <span class="bold">${escapeReceiptHtml(receipt.subTotalText)}</span>
        </div>
        <div class="total-row">
          <span>Discount</span>
          <span class="bold">${escapeReceiptHtml(receipt.discountText)}</span>
        </div>
        <div class="total-row">
          <span>Tax</span>
          <span class="bold">${escapeReceiptHtml(receipt.taxText)}</span>
        </div>
        <div class="grand-total">
          <span>GRAND TOTAL</span>
          <span>${escapeReceiptHtml(receipt.grandTotalText)}</span>
        </div>
        ${notesLine}
      </div>

      <div class="footer">
        <div class="bold">${escapeReceiptHtml(receipt.receiptFooter)}</div>
        ${urduFooterHtml}
      </div>
    </div>
  </body>
</html>`;
}

export function print80mmReceipt(receipt: ThermalReceiptData): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const html = build80mmReceiptHtml(receipt);
  const existingFrame = document.getElementById("sbt-80mm-receipt-frame");
  if (existingFrame && existingFrame.parentNode) {
    existingFrame.parentNode.removeChild(existingFrame);
  }

  const iframe = document.createElement("iframe");
  iframe.id = "sbt-80mm-receipt-frame";
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "80mm";
  iframe.style.height = "1px";
  iframe.style.border = "0";
  iframe.style.opacity = "0.01";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  const iframeWin = iframe.contentWindow;
  const iframeDoc = iframeWin?.document;
  if (!iframeDoc || !iframeWin) {
    iframe.remove();
    return false;
  }

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 600);
  };

  const triggerFramePrint = () => {
    try {
      iframeWin.focus();
      iframeWin.onafterprint = cleanup;
      iframeWin.print();
      setTimeout(cleanup, 4000);
    } catch {
      cleanup();
    }
  };

  requestAnimationFrame(() => {
    setTimeout(triggerFramePrint, 150);
  });

  return true;
}

export function recordInvoiceStockAudit(
  settings: ErpSettingsState,
  entries?: InventoryAuditEntry[],
  onAuditLogsChange?: (nextLogs: InventoryAuditEntry[]) => void
): void {
  if (!entries || entries.length === 0) return;
  const existing = loadInitialAuditLogs(settings);
  const merged = appendAuditLogEntries(existing, entries);
  saveAuditLogsToStorage(merged);
  onAuditLogsChange?.(merged);
}