import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  getItemTotalStock,
  getItemsFromSettings,
  InventoryItemRecord,
} from "@/modules/inventory/Inventory.logic";

export interface InvoiceLineItem {
  id: string;
  itemId: string;
  sku: string;
  name: string;
  urduName?: string;
  unit: string;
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
  salesAgentId: string;
  paymentMode: PaymentModeKey;
  items: InvoiceLineItem[];
  totals: InvoiceTotals;
  notes: string;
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
): { key: PaymentModeKey; label: string }[] {
  const modes = settings.paymentMethods;
  const list: { key: PaymentModeKey; label: string }[] = [];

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
  qty = 1
): InvoiceLineItem {
  const safeQty = Math.max(1, Number(qty || 1));
  const availableStock = getItemTotalStock(item, warehouseId);
  const unitPrice = Number(item.salePrice || 0);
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
    unit: item.unit || "pcs",
    qty: safeQty,
    unitPrice,
    discountPercent: defaultDiscount,
    lineTotal: Math.max(0, Number((rawAmount - discountAmount).toFixed(2))),
    availableStock,
  };
}

export function recalculateInvoiceLine(
  line: InvoiceLineItem,
  patch: Partial<Pick<InvoiceLineItem, "qty" | "unitPrice" | "discountPercent">>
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
  paymentMode: PaymentModeKey;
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

  const nextCatalog = sourceCatalog.map((catItem) => {
    const matchingLines = lines.filter((l) => l.itemId === catItem.id);
    if (matchingLines.length === 0) return catItem;

    const totalDeductQty = matchingLines.reduce(
      (sum, l) => sum + Number(l.qty || 0),
      0
    );
    const currentWhStock = getItemTotalStock(catItem, warehouseId);

    if (!allowNegativeStock && currentWhStock < totalDeductQty) {
      return catItem;
    }

    const updatedStockByWarehouse = {
      ...(catItem.stockByWarehouse || {}),
      [warehouseId]: currentWhStock - totalDeductQty,
    };

    const nextTotalStock = Object.values(updatedStockByWarehouse).reduce(
      (sum, val) => sum + Number(val || 0),
      0
    );

    return {
      ...catItem,
      stockByWarehouse: updatedStockByWarehouse,
      stock: nextTotalStock,
    };
  });

  if (!allowNegativeStock) {
    for (const line of lines) {
      const catItem = sourceCatalog.find((c) => c.id === line.itemId);
      const currentWhStock = catItem
        ? getItemTotalStock(catItem, warehouseId)
        : Number(line.availableStock || 0);
      if (Number(line.qty) > currentWhStock) {
        return {
          ok: false,
          error: `Insufficient stock for "${line.name}" (${currentWhStock} ${line.unit} available).`,
        };
      }
    }
  }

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