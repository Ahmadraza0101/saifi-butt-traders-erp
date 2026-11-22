import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";

export type InvoicePaymentModeKey = PaymentModeKey;
export type SellingUnitMode = "base" | "pcs" | "dozen" | "pack";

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
  item: InventoryItemRecord
): { mode: SellingUnitMode; label: string; multiplier: number }[] {
  const baseUnit = (item.unit || "pcs").trim() || "pcs";
  const baseLower = baseUnit.toLowerCase();
  const packCapacity = getItemPackCapacity(item);

  const options: { mode: SellingUnitMode; label: string; multiplier: number }[] = [
    {
      mode: "base",
      label: baseUnit,
      multiplier: 1,
    },
  ];

  // If base unit is Jar/Carton/Box with > 1 capacity, allow loose pcs and dozen
  if (packCapacity > 1 && !baseLower.includes("pcs") && !baseLower.includes("piece")) {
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
  }

  return options;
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

export function buildInvoiceLineFromCatalog(
  item: InventoryItemRecord,
  warehouseId: string,
  settings: ErpSettingsState,
  qty = 1,
  sellingMode: SellingUnitMode = "base"
): InvoiceLineItem {
  const safeQty = Math.max(1, Number(qty || 1));
  const availableStock = getItemTotalStock(item, warehouseId);
  const modes = getSellingModeOptions(item);
  const chosenMode =
    modes.find((m) => m.mode === sellingMode) ?? modes[0];

  const baseSalePrice = Number(item.salePrice || 0);
  const unitPrice = Number((baseSalePrice * chosenMode.multiplier).toFixed(2));
  const defaultDiscount = Number(
    settings.priceTiers?.[0]?.defaultDiscountPercent || 0
  );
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
      "qty" | "unitPrice" | "discountPercent" | "sellingMode" | "unit" | "packLabel" | "packMultiplier"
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
      ? Math.min(100, Math.max(0, Number(patch.discountPercent || 0)))
      : line.discountPercent;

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

export function calculateInvoiceTotals(
  lines: InvoiceLineItem[],
  settings: ErpSettingsState
): InvoiceTotals {
  let subTotal = 0;
  let totalDiscount = 0;

  for (const line of lines) {
    const gross = Number(line.qty || 0) * Number(line.unitPrice || 0);
    const disc = (gross * Number(line.discountPercent || 0)) / 100;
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

    const currentWhQty = Number(prevMap[warehouseId] ?? 0);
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