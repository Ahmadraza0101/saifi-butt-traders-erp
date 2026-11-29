import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  appendAuditLogEntries,
  formatCleanNumber,
  getItemTotalStock,
  getItemUnitBreakdown,
  getItemsFromSettings,
  InventoryAuditEntry,
  InventoryItemRecord,
  InventoryUnitBreakdown,
  loadInitialAuditLogs,
  saveAuditLogsToStorage,
} from "@/modules/inventory/Inventory.logic";

export type InvoicePaymentModeKey = PaymentModeKey;
export type SellingUnitMode = "carton" | "box" | "jar" | "sack" | "dozen" | "pcs";
export type SalesChannelValue =
  | "order_booker"
  | "direct_counter"
  | "wholesale"
  | "agency"
  | "distributor";

const PREFERRED_WAREHOUSE_STORAGE_KEY = "sbt_new_invoice_selected_warehouse_v1";
const PREFERRED_SALES_AGENT_STORAGE_KEY =
  "sbt_new_invoice_selected_sales_agent_v1";

const URDU_FONT_FAMILY_STACK =
  '"Jameel Noori Nastaleeq", "Jameel Noori Nastaleeq Kasheeda", "Noto Nastaliq Urdu", "Urdu Typesetting", Tahoma, Arial, sans-serif';

const LOCAL_URDU_FONT_URLS = [
  "/fonts/Jameel-Noori-Nastaleeq.ttf",
  "/fonts/JameelNooriNastaleeq.ttf",
  "/fonts/Jameel-Noori-Nastaleeq.woff2",
  "/fonts/JameelNooriNastaleeq.woff2",
  "/fonts/Jameel-Noori-Nastaleeq.woff",
  "/fonts/JameelNooriNastaleeq.woff",
];

export const PACK_UNIT_DEFINITIONS: { mode: SellingUnitMode; label: string }[] = [
  { mode: "carton", label: "Carton" },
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

export interface ItemInventoryPackProfile {
  itemId: string;
  masterLabel: string;
  masterPcs: number;
  subLabel: string;
  subPcs: number;
  baseUnitLabel: string;
  options: SellingModeOption[];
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
  /** Current bill net amount before adding customer's prior ledger balance */
  currentInvoiceTotal: number;
  previousBalance: number;
  /** Total payable including prior customer ledger balance */
  grandTotal: number;
  paidAmount: number;
  /** Remaining total balance due after paidAmount */
  balanceDue: number;
  /** Remaining balance specifically from THIS new invoice (prevents ledger double-debit) */
  newInvoiceBalanceDue: number;
}

export interface InvoiceProfitSummary {
  totalCost: number;
  totalProfit: number;
  profitMarginPercent: number;
  hasCostData: boolean;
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
  totalProfit?: number;
  notes: string;
  /** Explicitly marks that `previousBalance` is already included in `totals.grandTotal` */
  includesPreviousBalanceInTotal?: boolean;
  newInvoiceAmount?: number;
  newInvoiceBalanceDue?: number;
  balanceDue?: number;
  remainingBalance?: number;
  ledgerBalance?: number;
  previousBalance?: number;
  paidAmount?: number;
}

export interface CustomerDirectoryOption {
  name: string;
  phone: string;
  address: string;
  balance: number;
  source: "ledger" | "invoices";
}

export interface CustomerLedgerSummary {
  hasLedgerData: boolean;
  customerName: string;
  phone: string;
  address: string;
  previousBalance: number;
  invoiceCount: number;
  lastInvoiceDate?: string;
  sourceType?: "ledger" | "invoices" | "none";
}

export interface CustomerAllTimeInvoiceStats {
  totalAmount: number;
  invoiceCount: number;
}

export interface CustomerItemHistoryEntry {
  invoiceId: string;
  invoiceNumber: string;
  dateIso: string;
  qty: number;
  unit: string;
  sellingMode?: SellingUnitMode;
  packMultiplier?: number;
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
  packLabel?: string;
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
  totalItemsCount: number;
  totalQtyText: string;
  lines: ThermalReceiptLineView[];
  subTotalText: string;
  discountText: string;
  taxText: string;
  hasTax: boolean;
  previousBalance: number;
  previousBalanceText: string;
  paidAmount: number;
  paidAmountText: string;
  balanceDue: number;
  balanceDueText: string;
  grandTotalText: string;
}

export interface UnitCostValidationResult {
  ok: boolean;
  unitCost: number;
  totalCostForQty: number;
  totalSaleForQty: number;
  error?: string;
}

export interface StockBreakdownSnapshot {
  masterLabel: string;
  masterQty: number;
  wholeMasterQty: number;
  subLabel: string;
  subQty: number;
  wholeSubQty: number;
  loosePcs: number;
  totalPcs: number;
  requiredPcs: number;
  shortagePcs: number;
}

export interface WarningPopupState {
  title: string;
  message: string;
  itemName?: string;
  packLabel?: string;
  unitCostText?: string;
  totalCostText?: string;
  enteredRateText?: string;
  stockDetails?: StockBreakdownSnapshot;
  focusTarget?: "rate" | "qty" | "search";
}

export interface LineValidationFailure {
  ok: false;
  title: string;
  message: string;
  itemName?: string;
  packLabel?: string;
  unitCostText?: string;
  totalCostText?: string;
  enteredRateText?: string;
  stockDetails?: StockBreakdownSnapshot;
  focusTarget?: "rate" | "qty" | "search";
}

export interface LineValidationSuccess {
  ok: true;
  nextLines: InvoiceLineItem[];
}

export type LineUpsertResult = LineValidationFailure | LineValidationSuccess;

interface ParsedLedgerCustomerMatch {
  found: boolean;
  name: string;
  phone: string;
  address: string;
  balance: number;
  txCount: number;
  lastDate?: string;
}

interface LedgerCacheEntry {
  fingerprint: string;
  expiresAt: number;
  records: Record<string, unknown>[];
  byName: Map<string, ParsedLedgerCustomerMatch>;
  byPhoneDigits: Map<string, ParsedLedgerCustomerMatch>;
  directory: CustomerDirectoryOption[];
}

const LEDGER_CACHE_TTL_MS = 1000;
let ledgerCacheSnapshot: LedgerCacheEntry | null = null;

export function invalidateCustomerLedgerCache(): void {
  ledgerCacheSnapshot = null;
}

export function formatTwoDecimalNumber(value: unknown): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || Math.abs(num) < 1e-9) return "0";
  const rounded = Math.round(num * 100) / 100;
  return rounded.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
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
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundQty(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function extractPackMetricsFromItem(
  item: InventoryItemRecord,
  breakdown?: InventoryUnitBreakdown | null
): {
  masterLabel: string;
  masterPcs: number;
  subLabel: string;
  subPcs: number;
} {
  const raw = item as InventoryItemRecord & Record<string, unknown>;
  const bd = breakdown as
    | (InventoryUnitBreakdown & Record<string, unknown>)
    | null
    | undefined;

  const masterLabel =
    String(
      raw.masterUnit ??
        raw.masterUnitName ??
        raw.cartonLabel ??
        raw.cartonName ??
        bd?.masterUnitLabel ??
        ""
    ).trim() || "Carton";

  const subLabel =
    String(
      raw.subUnit ??
        raw.subUnitName ??
        raw.boxLabel ??
        raw.boxName ??
        bd?.subUnitLabel ??
        ""
    ).trim() || "Box";

  const masterCandidates: unknown[] = [
    bd?.totalPcsPerMaster,
    raw.totalPcsPerMaster,
    raw.pcsPerMaster,
    raw.masterPcs,
    raw.cartonPcs,
    raw.pcsPerCarton,
    raw.piecesPerCarton,
  ];

  const subCandidates: unknown[] = [
    raw.pcsPerSubUnit,
    raw.innerPcs,
    raw.boxPcs,
    raw.pcsPerBox,
    raw.piecesPerBox,
    raw.subUnitPcs,
    bd?.innerPcsPerSubUnit,
  ];

  const nestedArrays = [raw.packUnits, raw.units, raw.packSizes, raw.conversions];
  for (const arr of nestedArrays) {
    if (!Array.isArray(arr)) continue;
    for (const entry of arr) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const lbl = String(e.label ?? e.name ?? e.unit ?? "").toLowerCase();
      const mult = Number(
        e.multiplier ?? e.pcs ?? e.pieces ?? e.qty ?? e.conversion ?? 0
      );
      if (!Number.isFinite(mult) || mult <= 1) continue;
      if (lbl.includes("carton") || lbl.includes("master") || lbl.includes("ctn")) {
        masterCandidates.push(mult);
      } else if (
        lbl.includes("box") ||
        lbl.includes("sub") ||
        lbl.includes("jar") ||
        lbl.includes("dozen")
      ) {
        subCandidates.push(mult);
      }
    }
  }

  const pickPositiveGtOne = (vals: unknown[]): number => {
    for (const v of vals) {
      const n = Number(v ?? 0);
      if (Number.isFinite(n) && n > 1) return n;
    }
    return 0;
  };

  let masterPcs = pickPositiveGtOne(masterCandidates);
  let subPcs = pickPositiveGtOne(subCandidates);

  const boxesPerCarton = Number(
    raw.boxesPerCarton ?? raw.subUnitsPerMaster ?? bd?.subUnitsPerMaster ?? 0
  );
  if (
    subPcs <= 1 &&
    masterPcs > 1 &&
    Number.isFinite(boxesPerCarton) &&
    boxesPerCarton > 1
  ) {
    subPcs = masterPcs / boxesPerCarton;
  }
  if (
    masterPcs <= 1 &&
    subPcs > 1 &&
    Number.isFinite(boxesPerCarton) &&
    boxesPerCarton > 1
  ) {
    masterPcs = subPcs * boxesPerCarton;
  }

  return {
    masterLabel,
    masterPcs: masterPcs > 1 ? masterPcs : 0,
    subLabel,
    subPcs: subPcs > 1 ? subPcs : 0,
  };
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

function extractInvoiceNewReceivableAmount(inv: SavedInvoiceRecord): number {
  const rawInv = inv as SavedInvoiceRecord & Record<string, unknown>;
  const prevBal = roundMoney(
    Math.max(
      0,
      Number(rawInv.previousBalance ?? inv?.totals?.previousBalance ?? 0)
    )
  );

  const explicitNewDue = [
    rawInv.newInvoiceBalanceDue,
    rawInv.invoiceBalanceDue,
  ].find(
    (v) =>
      v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v))
  );
  if (explicitNewDue !== undefined) {
    return roundMoney(Math.max(0, Number(explicitNewDue)));
  }

  const grandTotal = Number(inv?.totals?.grandTotal ?? 0);
  if (!Number.isFinite(grandTotal) || grandTotal <= 0) return 0;

  const currentBillNet = roundMoney(
    Math.max(
      0,
      Number(
        inv?.totals?.currentInvoiceTotal ?? Math.max(0, grandTotal - prevBal)
      )
    )
  );

  if (inv.paymentMode === "creditAccount") {
    const paid = roundMoney(
      Math.max(0, Number(rawInv.paidAmount ?? inv?.totals?.paidAmount ?? 0))
    );
    const paidTowardsCurrentBill = Math.max(0, paid - prevBal);
    return roundMoney(Math.max(0, currentBillNet - paidTowardsCurrentBill));
  }

  return 0;
}

export function resolveSavedInvoiceAmount(inv: SavedInvoiceRecord): number {
  if (!inv) return 0;
  const rec = inv as unknown as Record<string, unknown>;
  const totalsObj =
    rec.totals && typeof rec.totals === "object"
      ? (rec.totals as Record<string, unknown>)
      : null;

  const candidates = [
    totalsObj?.currentInvoiceTotal,
    rec.newInvoiceAmount,
    totalsObj?.subTotal,
    totalsObj?.grandTotal,
    rec.subTotal,
    rec.grandTotal,
    rec.totalAmount,
    rec.netTotal,
    rec.amount,
  ];

  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return roundMoney(num);
    }
  }

  if (Array.isArray(inv.items) && inv.items.length > 0) {
    const itemsSum = inv.items.reduce((acc, item) => {
      const lineRec = item as unknown as Record<string, unknown>;
      const lineTotal = Number(lineRec.lineTotal ?? lineRec.total ?? 0);
      if (Number.isFinite(lineTotal) && lineTotal > 0) {
        return acc + lineTotal;
      }
      const qty = Number(lineRec.qty ?? 0);
      const rate = Number(lineRec.unitPrice ?? lineRec.rate ?? 0);
      return (
        acc + (Number.isFinite(qty) && Number.isFinite(rate) ? qty * rate : 0)
      );
    }, 0);
    if (itemsSum > 0) return roundMoney(itemsSum);
  }

  return 0;
}

export function refreshInvoiceHistorySnapshot(params: {
  currentInvoices?: SavedInvoiceRecord[] | null;
  persistedInvoices?: SavedInvoiceRecord[] | null;
  newlyCreatedInvoice?: SavedInvoiceRecord | null;
}): SavedInvoiceRecord[] {
  const hasPersisted = Array.isArray(params.persistedInvoices);
  const persistedList = hasPersisted ? params.persistedInvoices! : [];
  const currentList = Array.isArray(params.currentInvoices)
    ? params.currentInvoices
    : [];

  const getDedupKey = (inv: SavedInvoiceRecord): string => {
    const num = String(inv.invoiceNumber ?? "").trim();
    if (num) return `num:${num.toLowerCase()}`;
    return `id:${String(inv.id ?? "").trim()}`;
  };

  const mergedByKey = new Map<string, SavedInvoiceRecord>();

  if (hasPersisted) {
    for (const inv of persistedList) {
      if (!inv || (!inv.id && !inv.invoiceNumber)) continue;
      mergedByKey.set(getDedupKey(inv), inv);
    }
  } else {
    for (const inv of currentList) {
      if (!inv || (!inv.id && !inv.invoiceNumber)) continue;
      mergedByKey.set(getDedupKey(inv), inv);
    }
  }

  if (
    params.newlyCreatedInvoice &&
    (params.newlyCreatedInvoice.id || params.newlyCreatedInvoice.invoiceNumber)
  ) {
    mergedByKey.set(
      getDedupKey(params.newlyCreatedInvoice),
      params.newlyCreatedInvoice
    );
  }

  const combined = Array.from(mergedByKey.values());
  combined.sort((a, b) => {
    const ta = a.dateIso ? new Date(a.dateIso).getTime() : 0;
    const tb = b.dateIso ? new Date(b.dateIso).getTime() : 0;
    return tb - ta;
  });

  return combined;
}

export function calculateCustomerAllTimeInvoiceStats(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
}): CustomerAllTimeInvoiceStats {
  const normalizedTarget = normalizeCustomerKey(params.customerName);
  const history = Array.isArray(params.invoices) ? params.invoices : [];

  if (!normalizedTarget || history.length === 0) {
    return { totalAmount: 0, invoiceCount: 0 };
  }

  let totalAmount = 0;
  let invoiceCount = 0;

  for (const inv of history) {
    if (!inv) continue;
    const invRec = inv as unknown as Record<string, unknown>;
    const customerObj =
      invRec.customer && typeof invRec.customer === "object"
        ? (invRec.customer as Record<string, unknown>)
        : null;

    const rawCustomerName =
      inv.customerName ?? invRec.customer_name ?? customerObj?.name ?? "";

    if (normalizeCustomerKey(rawCustomerName) === normalizedTarget) {
      totalAmount += resolveSavedInvoiceAmount(inv);
      invoiceCount += 1;
    }
  }

  return {
    totalAmount: roundMoney(totalAmount),
    invoiceCount,
  };
}

export function resolveAutomaticLedgerBalance(
  summary: CustomerLedgerSummary | null | undefined
): number {
  if (!summary || !summary.hasLedgerData) return 0;
  return roundMoney(Math.max(0, Number(summary.previousBalance || 0)));
}

function computeCustomerLedgerBalanceFromRecord(
  rec: Record<string, unknown>
): {
  balance: number;
  txCount: number;
  lastDate?: string;
} {
  const transactions = Array.isArray(rec.transactions)
    ? (rec.transactions as Record<string, unknown>[])
    : Array.isArray(rec.entries)
      ? (rec.entries as Record<string, unknown>[])
      : Array.isArray(rec.ledgerEntries)
        ? (rec.ledgerEntries as Record<string, unknown>[])
        : [];

  let latestDate: string | undefined;
  for (const tx of transactions) {
    const d = String(tx.dateIso ?? tx.date ?? tx.createdAt ?? "").trim();
    if (d) latestDate = d;
  }

  const directBalanceCandidates = [
    rec.currentBalance,
    rec.balance,
    rec.receivableBalance,
    rec.ledgerBalance,
    rec.netBalance,
    rec.dueAmount,
    rec.remainingBalance,
  ];

  for (const cand of directBalanceCandidates) {
    if (
      cand !== undefined &&
      cand !== null &&
      cand !== "" &&
      Number.isFinite(Number(cand))
    ) {
      const val = Number(cand);
      const side = String(
        rec.balanceType ?? rec.type ?? rec.side ?? ""
      ).toLowerCase();
      if (side.includes("payable") || side.includes("credit")) {
        return {
          balance: 0,
          txCount: transactions.length,
          lastDate: latestDate,
        };
      }
      return {
        balance: roundMoney(Math.max(0, val)),
        txCount: transactions.length,
        lastDate: latestDate,
      };
    }
  }

  const opening = Number(
    rec.openingBalance ?? rec.opening ?? rec.initialBalance ?? 0
  );
  const openingType = String(
    rec.openingType ?? rec.openingBalanceType ?? rec.balanceType ?? "receivable"
  ).toLowerCase();
  let running =
    openingType.includes("payable") || openingType.includes("credit")
      ? -Math.abs(opening)
      : Math.abs(opening);

  for (const tx of transactions) {
    const amt = Number(tx.amount ?? tx.value ?? 0);
    const kind = String(
      tx.type ?? tx.entryType ?? tx.direction ?? tx.mode ?? ""
    ).toLowerCase();

    if (tx.debit !== undefined || tx.credit !== undefined) {
      running += Number(tx.debit ?? 0) - Number(tx.credit ?? 0);
      continue;
    }

    if (
      kind.includes("credit") ||
      kind.includes("received") ||
      kind.includes("payment") ||
      kind.includes("jama") ||
      kind.includes("vasool")
    ) {
      running -= Math.abs(amt);
    } else if (
      kind.includes("debit") ||
      kind.includes("receivable") ||
      kind.includes("sale") ||
      kind.includes("invoice") ||
      kind.includes("dena") ||
      kind.includes("udhar")
    ) {
      running += Math.abs(amt);
    }
  }

  return {
    balance: roundMoney(Math.max(0, running)),
    txCount: transactions.length,
    lastDate: latestDate,
  };
}

function getLedgerCacheSnapshot(): LedgerCacheEntry {
  if (typeof window === "undefined") {
    return {
      fingerprint: "",
      expiresAt: 0,
      records: [],
      byName: new Map(),
      byPhoneDigits: new Map(),
      directory: [],
    };
  }

  const now = Date.now();
  const matchingKeys: string[] = [];
  const fingerprintParts: string[] = [];

  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i) || "";
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.includes("ledger") ||
        lowerKey.includes("customer") ||
        lowerKey.includes("khata") ||
        lowerKey.includes("party")
      ) {
        matchingKeys.push(key);
        const val = window.localStorage.getItem(key) || "";
        fingerprintParts.push(
          `${key}:${val.length}:${val.slice(0, 48)}:${val.slice(-48)}`
        );
      }
    }
  } catch {
    // ignore storage errors
  }

  const fingerprint = fingerprintParts.join("|");
  if (
    ledgerCacheSnapshot &&
    ledgerCacheSnapshot.fingerprint === fingerprint &&
    ledgerCacheSnapshot.expiresAt > now
  ) {
    return ledgerCacheSnapshot;
  }

  const candidateRecords: Record<string, unknown>[] = [];
  const byName = new Map<string, ParsedLedgerCustomerMatch>();
  const byPhoneDigits = new Map<string, ParsedLedgerCustomerMatch>();
  const directoryMap = new Map<string, CustomerDirectoryOption>();

  for (const key of matchingKeys) {
    let rawVal: string | null = null;
    try {
      rawVal = window.localStorage.getItem(key);
    } catch {
      continue;
    }
    if (!rawVal) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawVal);
    } catch {
      continue;
    }

    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object"
        ? Array.isArray((parsed as Record<string, unknown>).customers)
          ? ((parsed as Record<string, unknown>).customers as unknown[])
          : Array.isArray((parsed as Record<string, unknown>).records)
            ? ((parsed as Record<string, unknown>).records as unknown[])
            : Array.isArray((parsed as Record<string, unknown>).items)
              ? ((parsed as Record<string, unknown>).items as unknown[])
              : [parsed]
        : [];

    for (const entry of list) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      candidateRecords.push(rec);

      const rawName = String(
        rec.name ?? rec.customerName ?? rec.shopName ?? rec.title ?? ""
      ).trim();
      const normName = normalizeCustomerKey(rawName);
      const phone = formatPakistaniMobileInput(
        rec.phone ?? rec.mobile ?? rec.whatsapp ?? rec.contact ?? ""
      );
      const phoneDigits = normalizeAsciiDigits(phone);
      const address = String(
        rec.address ?? rec.shopAddress ?? rec.city ?? rec.location ?? ""
      ).trim();
      const calc = computeCustomerLedgerBalanceFromRecord(rec);

      const matchObj: ParsedLedgerCustomerMatch = {
        found: Boolean(rawName || phoneDigits),
        name: rawName,
        phone,
        address,
        balance: calc.balance,
        txCount: calc.txCount,
        lastDate: calc.lastDate,
      };

      if (normName && !byName.has(normName)) {
        byName.set(normName, matchObj);
      }
      if (phoneDigits && !byPhoneDigits.has(phoneDigits)) {
        byPhoneDigits.set(phoneDigits, matchObj);
      }
      if (normName && !directoryMap.has(normName)) {
        directoryMap.set(normName, {
          name: rawName,
          phone,
          address,
          balance: calc.balance,
          source: "ledger",
        });
      }
    }
  }

  const nextSnapshot: LedgerCacheEntry = {
    fingerprint,
    expiresAt: now + LEDGER_CACHE_TTL_MS,
    records: candidateRecords,
    byName,
    byPhoneDigits,
    directory: Array.from(directoryMap.values()),
  };
  ledgerCacheSnapshot = nextSnapshot;
  return nextSnapshot;
}

function findCustomerFromLedgerStorage(
  customerName: string
): ParsedLedgerCustomerMatch {
  const normalizedQuery = normalizeCustomerKey(customerName);
  const queryDigits = normalizeAsciiDigits(customerName);
  if ((!normalizedQuery && !queryDigits) || typeof window === "undefined") {
    return {
      found: false,
      name: "",
      phone: "",
      address: "",
      balance: 0,
      txCount: 0,
    };
  }

  const cache = getLedgerCacheSnapshot();
  if (normalizedQuery && cache.byName.has(normalizedQuery)) {
    return cache.byName.get(normalizedQuery)!;
  }

  if (queryDigits.length >= 7) {
    for (const [digits, match] of cache.byPhoneDigits.entries()) {
      if (digits.endsWith(queryDigits)) {
        return match;
      }
    }
  }

  return {
    found: false,
    name: "",
    phone: "",
    address: "",
    balance: 0,
    txCount: 0,
  };
}

export function searchCustomerDirectory(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  query: string;
  limit?: number;
}): CustomerDirectoryOption[] {
  const q = normalizeCustomerKey(params.query);
  const qDigits = normalizeAsciiDigits(params.query);
  const limit = Math.max(1, params.limit ?? 8);
  const byKey = new Map<string, CustomerDirectoryOption>();

  const cache = getLedgerCacheSnapshot();
  for (const entry of cache.directory) {
    const key = normalizeCustomerKey(entry.name);
    if (key) {
      byKey.set(key, { ...entry });
    }
  }

  for (const inv of Array.isArray(params.invoices) ? params.invoices : []) {
    if (!inv) continue;
    const rawName = String(inv.customerName ?? "").trim();
    const key = normalizeCustomerKey(rawName);
    if (!key || key === "walk-in customer") continue;
    const existing = byKey.get(key);
    const newDue = extractInvoiceNewReceivableAmount(inv);
    if (!existing) {
      byKey.set(key, {
        name: rawName,
        phone: formatPakistaniMobileInput(inv.customerPhone),
        address: extractCustomerAddressFromInvoice(inv),
        balance: newDue,
        source: "invoices",
      });
    } else {
      if (!existing.phone && inv.customerPhone) {
        existing.phone = formatPakistaniMobileInput(inv.customerPhone);
      }
      const addr = extractCustomerAddressFromInvoice(inv);
      if (!existing.address && addr) {
        existing.address = addr;
      }
      if (existing.source === "invoices") {
        existing.balance = roundMoney(existing.balance + newDue);
      }
    }
  }

  const all = Array.from(byKey.values());
  if (!q) return all.slice(0, limit);

  return all
    .filter((entry) => {
      const nameMatch = normalizeCustomerKey(entry.name).includes(q);
      const phoneMatch =
        qDigits.length >= 3 &&
        normalizeAsciiDigits(entry.phone).includes(qDigits);
      const addrMatch = normalizeCustomerKey(entry.address).includes(q);
      return nameMatch || phoneMatch || addrMatch;
    })
    .slice(0, limit);
}

export function findCustomerLedgerBalanceFromHistory(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
}): {
  hasLedgerData: boolean;
  previousBalance: number;
  invoiceCount: number;
  lastInvoiceDate?: string;
} {
  const normalizedName = normalizeCustomerKey(params.customerName);
  const queryDigits = normalizeAsciiDigits(params.customerName);
  if (!normalizedName && queryDigits.length < 7) {
    return {
      hasLedgerData: false,
      previousBalance: 0,
      invoiceCount: 0,
    };
  }

  const ledgerCustomer = findCustomerFromLedgerStorage(params.customerName);
  const effectiveKey =
    normalizedName || normalizeCustomerKey(ledgerCustomer.name);

  const history = Array.isArray(params.invoices) ? params.invoices : [];
  const exactMatches = effectiveKey
    ? history.filter(
        (inv) => inv && normalizeCustomerKey(inv.customerName) === effectiveKey
      )
    : [];

  let invoiceDue = 0;
  let latestTime = -Infinity;
  let lastInvoiceDate: string | undefined = ledgerCustomer.lastDate;

  for (const inv of exactMatches) {
    invoiceDue += extractInvoiceNewReceivableAmount(inv);
    const t = inv.dateIso ? new Date(inv.dateIso).getTime() : 0;
    if (!Number.isNaN(t) && t >= latestTime) {
      latestTime = t;
      lastInvoiceDate = inv.dateIso;
    }
  }

  const resolvedBalance = ledgerCustomer.found
    ? ledgerCustomer.balance
    : roundMoney(Math.max(0, invoiceDue));

  const hasLedgerData =
    ledgerCustomer.found || exactMatches.length > 0 || resolvedBalance > 0;

  return {
    hasLedgerData,
    previousBalance: resolvedBalance,
    invoiceCount:
      ledgerCustomer.txCount > 0 ? ledgerCustomer.txCount : exactMatches.length,
    lastInvoiceDate,
  };
}

export function resolveCustomerLedgerSummary(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
  fallbackPhone?: string;
  fallbackAddress?: string;
}): CustomerLedgerSummary {
  const trimmedName = String(params.customerName ?? "").trim();
  const ledgerCustomer = findCustomerFromLedgerStorage(trimmedName);
  const details = findCustomerDetailsFromHistory({
    invoices: params.invoices,
    customerName: ledgerCustomer.name || trimmedName,
  });
  const ledger = findCustomerLedgerBalanceFromHistory({
    invoices: params.invoices,
    customerName: ledgerCustomer.name || trimmedName,
  });

  return {
    hasLedgerData: ledger.hasLedgerData,
    customerName: ledgerCustomer.name || trimmedName,
    phone:
      ledgerCustomer.phone ||
      details.phone ||
      formatPakistaniMobileInput(params.fallbackPhone),
    address:
      ledgerCustomer.address ||
      details.address ||
      String(params.fallbackAddress ?? "").trim(),
    previousBalance: ledger.previousBalance,
    invoiceCount: ledger.invoiceCount,
    lastInvoiceDate: ledger.lastInvoiceDate,
    sourceType: ledgerCustomer.found
      ? "ledger"
      : ledger.hasLedgerData
        ? "invoices"
        : "none",
  };
}

export function findCustomerDetailsFromHistory(params: {
  invoices: SavedInvoiceRecord[] | undefined | null;
  customerName: string;
}): {
  phone: string;
  address: string;
} {
  const ledgerCustomer = findCustomerFromLedgerStorage(params.customerName);
  const normalizedName = normalizeCustomerKey(
    ledgerCustomer.name || params.customerName
  );
  if (!normalizedName) return { phone: "", address: "" };

  const history = Array.isArray(params.invoices) ? params.invoices : [];
  let exactPhone = ledgerCustomer.found ? ledgerCustomer.phone : "";
  let exactAddress = ledgerCustomer.found ? ledgerCustomer.address : "";
  let exactPhoneTime = -Infinity;
  let exactAddressTime = -Infinity;

  for (const inv of history) {
    if (!inv) continue;
    const invCustomer = normalizeCustomerKey(inv.customerName);
    if (!invCustomer || invCustomer !== normalizedName) continue;

    const invTime = inv.dateIso ? new Date(inv.dateIso).getTime() : 0;
    const effectiveTime = Number.isNaN(invTime) ? 0 : invTime;

    const candidatePhone = formatPakistaniMobileInput(inv.customerPhone);
    const candidateAddress = extractCustomerAddressFromInvoice(inv);

    if (candidatePhone && effectiveTime >= exactPhoneTime) {
      exactPhoneTime = effectiveTime;
      exactPhone = candidatePhone;
    }
    if (candidateAddress && effectiveTime >= exactAddressTime) {
      exactAddressTime = effectiveTime;
      exactAddress = candidateAddress;
    }
  }

  return {
    phone: exactPhone,
    address: exactAddress,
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
  previousCustomerName?: string;
  invoices: SavedInvoiceRecord[] | undefined | null;
}): {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  previousBalance: number;
  hasLedgerData: boolean;
  matchedExistingCustomer: boolean;
} {
  const nextCustomerName = String(params.nextCustomerName ?? "");
  const historical = findCustomerDetailsFromHistory({
    invoices: params.invoices,
    customerName: nextCustomerName,
  });
  const ledger = findCustomerLedgerBalanceFromHistory({
    invoices: params.invoices,
    customerName: nextCustomerName,
  });

  if (historical.phone || historical.address || ledger.hasLedgerData) {
    return {
      customerName: nextCustomerName,
      customerPhone:
        historical.phone ||
        formatPakistaniMobileInput(params.currentCustomerPhone),
      customerAddress:
        historical.address || String(params.currentCustomerAddress ?? ""),
      previousBalance: ledger.previousBalance,
      hasLedgerData: ledger.hasLedgerData,
      matchedExistingCustomer: true,
    };
  }

  const basisPrevName =
    params.previousCustomerName !== undefined
      ? params.previousCustomerName
      : nextCustomerName.slice(0, -1);

  const previousHistorical = findCustomerDetailsFromHistory({
    invoices: params.invoices,
    customerName: basisPrevName,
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
    previousBalance: 0,
    hasLedgerData: false,
    matchedExistingCustomer: false,
  };
}

export function isValidPackUnitMode(mode: unknown): mode is SellingUnitMode {
  return (
    mode === "carton" ||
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
  if (isValidPackUnitMode(mode)) return mode;
  const cleaned = String(mode ?? "")
    .trim()
    .toLowerCase();
  if (
    cleaned === "carton" ||
    cleaned === "cartons" ||
    cleaned === "ctn" ||
    cleaned.startsWith("carton ") ||
    cleaned.startsWith("ctn ")
  )
    return "carton";
  if (cleaned === "box" || cleaned === "boxes" || cleaned.startsWith("box "))
    return "box";
  if (cleaned === "jar" || cleaned === "jars" || cleaned.startsWith("jar "))
    return "jar";
  if (
    cleaned === "sack" ||
    cleaned === "sacks" ||
    cleaned === "bag" ||
    cleaned === "bags" ||
    cleaned.startsWith("sack ") ||
    cleaned.startsWith("bag ")
  )
    return "sack";
  if (
    cleaned === "dozen" ||
    cleaned === "dozens" ||
    cleaned === "dzn" ||
    cleaned.startsWith("dozen ")
  )
    return "dozen";
  if (
    cleaned === "pcs" ||
    cleaned === "pc" ||
    cleaned === "piece" ||
    cleaned === "pieces"
  )
    return "pcs";
  return fallback;
}

function mapLabelToSellingMode(labelText: string): SellingUnitMode | null {
  const cleaned = String(labelText || "")
    .trim()
    .toLowerCase();
  if (!cleaned) return null;
  if (
    cleaned === "carton" ||
    cleaned === "cartons" ||
    cleaned === "ctn" ||
    cleaned.startsWith("carton ") ||
    cleaned.startsWith("ctn ")
  ) {
    return "carton";
  }
  if (cleaned === "box" || cleaned === "boxes" || cleaned.startsWith("box ")) {
    return "box";
  }
  if (cleaned === "jar" || cleaned === "jars" || cleaned.startsWith("jar ")) {
    return "jar";
  }
  if (
    cleaned === "sack" ||
    cleaned === "sacks" ||
    cleaned === "bag" ||
    cleaned === "bags" ||
    cleaned.startsWith("sack ") ||
    cleaned.startsWith("bag ")
  ) {
    return "sack";
  }
  if (
    cleaned === "dozen" ||
    cleaned === "dozens" ||
    cleaned === "dzn" ||
    cleaned.startsWith("dozen ")
  ) {
    return "dozen";
  }
  if (
    cleaned === "pcs" ||
    cleaned === "pc" ||
    cleaned === "piece" ||
    cleaned === "pieces"
  ) {
    return "pcs";
  }
  return null;
}

export function normalizeDiscountPercent(_value: unknown): number {
  return 0;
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
    previousBalance: 0,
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

export function buildItemInventoryPackProfile(
  item: InventoryItemRecord | null
): ItemInventoryPackProfile {
  if (!item) {
    return {
      itemId: "",
      masterLabel: "Carton",
      masterPcs: 0,
      subLabel: "",
      subPcs: 0,
      baseUnitLabel: "Pcs",
      options: [{ mode: "pcs", label: "Pcs", multiplier: 1 }],
    };
  }

  const rawItem = item as InventoryItemRecord & Record<string, unknown>;
  const breakdown: InventoryUnitBreakdown = getItemUnitBreakdown(item, 0);
  const metrics = extractPackMetricsFromItem(item, breakdown);

  const masterLabel = metrics.masterLabel;
  const subLabel = metrics.subLabel;
  const baseUnitLabel = String(rawItem.unit || "Pcs").trim();

  const masterPcs = metrics.masterPcs;
  const subPcs = metrics.subPcs;

  const modeMultipliers = new Map<SellingUnitMode, SellingModeOption>();
  modeMultipliers.set("pcs", {
    mode: "pcs",
    label: "Pcs",
    multiplier: 1,
  });

  const registerUnit = (
    labelText: string,
    mult: number,
    fallbackMode?: SellingUnitMode
  ) => {
    const cleanMult = Number(mult || 0);
    if (!Number.isFinite(cleanMult) || cleanMult <= 1) return;
    const mappedMode =
      mapLabelToSellingMode(labelText) || fallbackMode || null;
    if (!mappedMode || mappedMode === "pcs") return;

    const cleanLabel =
      String(labelText || "").trim() ||
      PACK_UNIT_DEFINITIONS.find((d) => d.mode === mappedMode)?.label ||
      "Pack";

    if (!modeMultipliers.has(mappedMode)) {
      modeMultipliers.set(mappedMode, {
        mode: mappedMode,
        label: cleanLabel,
        multiplier: cleanMult,
      });
    }
  };

  if (masterPcs > 0) {
    registerUnit(masterLabel || "Carton", masterPcs, "carton");
  }
  if (subPcs > 0) {
    registerUnit(subLabel || "Box", subPcs);
  }

  const orderedModes: SellingUnitMode[] = [
    "carton",
    "box",
    "jar",
    "sack",
    "dozen",
    "pcs",
  ];
  const options = orderedModes
    .map((m) => modeMultipliers.get(m))
    .filter((opt): opt is SellingModeOption => Boolean(opt));

  return {
    itemId: item.id,
    masterLabel: masterLabel || "Carton",
    masterPcs,
    subLabel,
    subPcs,
    baseUnitLabel,
    options,
  };
}

export function getPackMultiplierFromBreakdown(
  item: InventoryItemRecord | null,
  mode: SellingUnitMode
): number {
  const normalized = normalizePackUnitMode(mode, "pcs");
  if (normalized === "pcs" || !item) return 1;

  const profile = buildItemInventoryPackProfile(item);
  const found = profile.options.find((opt) => opt.mode === normalized);
  return found && found.multiplier > 1 ? found.multiplier : 1;
}

export function formatLinePackDisplayLabel(
  baseLabel: string,
  multiplier: number
): string {
  const cleanLabel = String(baseLabel || "Pcs").trim();
  const mult = Number(multiplier || 1);
  if (mult > 1 && !/\(×/i.test(cleanLabel)) {
    return `${cleanLabel} (×${formatCleanNumber(mult)} pcs)`;
  }
  return cleanLabel;
}

export function getSellingModeOptions(
  item: InventoryItemRecord | null
): SellingModeOption[] {
  return buildItemInventoryPackProfile(item).options;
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
  const profile = buildItemInventoryPackProfile(item);
  const normalizedMode = normalizePackUnitMode(sellingMode, "pcs");
  const packMult = Math.max(
    1,
    getPackMultiplierFromBreakdown(item, normalizedMode)
  );

  const explicitPcCost = Number(
    rawItem.pcCost ?? rawItem.pieceCost ?? rawItem.perPieceCost ?? 0
  );
  const subUnitCost = Number(
    rawItem.subUnitCost ??
      rawItem.subUnitPurchasePrice ??
      rawItem.packCost ??
      0
  );
  const masterUnitCost = Number(
    rawItem.masterUnitCost ??
      rawItem.cartonCost ??
      rawItem.cartonPurchasePrice ??
      0
  );
  const basePurchaseCost = Number(
    rawItem.purchasePrice ?? rawItem.costPrice ?? rawItem.unitCost ?? 0
  );

  let perPieceCost = 0;
  if (explicitPcCost > 0) {
    perPieceCost = explicitPcCost;
  } else if (subUnitCost > 0 && profile.subPcs > 1) {
    perPieceCost = subUnitCost / profile.subPcs;
  } else if (basePurchaseCost > 0 && profile.subPcs > 1) {
    perPieceCost = basePurchaseCost / profile.subPcs;
  } else if (masterUnitCost > 0 && profile.masterPcs > 1) {
    perPieceCost = masterUnitCost / profile.masterPcs;
  } else if (basePurchaseCost > 0) {
    perPieceCost = basePurchaseCost;
  } else if (subUnitCost > 0) {
    perPieceCost = subUnitCost;
  }

  if (perPieceCost <= 0) return 0;

  if (normalizedMode === "pcs") {
    return roundMoney(perPieceCost);
  }

  return roundMoney(perPieceCost * packMult);
}

export function calculateLineProfit(params: {
  line: InvoiceLineItem;
  catalogItem?: InventoryItemRecord | null;
}): {
  unitCost: number;
  lineCost: number;
  profit: number;
  hasCost: boolean;
} {
  const { line, catalogItem } = params;
  const mode = normalizePackUnitMode(line.sellingMode, "pcs");
  const qty = Number(line.qty || 0);
  const lineTotal = Number(line.lineTotal || 0);
  const unitCost = resolveItemUnitCostForMode(catalogItem ?? null, mode);
  const hasCost = unitCost > 0 && qty > 0;
  const lineCost = roundMoney(unitCost * qty);
  const profit = hasCost ? roundMoney(lineTotal - lineCost) : 0;

  return {
    unitCost,
    lineCost,
    profit,
    hasCost,
  };
}

export function calculateInvoiceProfitSummary(params: {
  lines: InvoiceLineItem[];
  catalogItems?: InventoryItemRecord[];
  settings?: ErpSettingsState;
}): InvoiceProfitSummary {
  const catalog = Array.isArray(params.catalogItems) ? params.catalogItems : [];
  let totalCost = 0;
  let totalProfit = 0;
  let totalRevenue = 0;
  let hasCostData = false;

  for (const line of Array.isArray(params.lines) ? params.lines : []) {
    const matched =
      catalog.find(
        (c) =>
          c.id === line.itemId ||
          (line.sku &&
            c.sku &&
            c.sku.trim().toLowerCase() === line.sku.trim().toLowerCase())
      ) ?? null;

    const lineCalc = calculateLineProfit({ line, catalogItem: matched });
    const qty = Number(line.qty || 0);
    const lineTotal = Number(line.lineTotal || 0);

    if (qty > 0) {
      totalRevenue += lineTotal;
    }
    if (lineCalc.hasCost) {
      hasCostData = true;
      totalCost += lineCalc.lineCost;
      totalProfit += lineCalc.profit;
    }
  }

  const roundedCost = roundMoney(totalCost);
  const roundedProfit = roundMoney(totalProfit);
  const marginPercent =
    hasCostData && totalRevenue > 0
      ? Math.round((roundedProfit / totalRevenue) * 1000) / 10
      : 0;

  return {
    totalCost: roundedCost,
    totalProfit: roundedProfit,
    profitMarginPercent: marginPercent,
    hasCostData,
  };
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
    currencySymbol = "Rs.",
  } = params;

  const safeQty = normalizePositiveQty(qty, 1);
  const safeRate = normalizeNonNegativeRate(saleRate);
  const normalizedMode = normalizePackUnitMode(sellingMode, "pcs");
  const modeLabel =
    getSellingModeOptions(item).find((d) => d.mode === normalizedMode)?.label ||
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
  const netSaleForQty = roundMoney(safeRate * safeQty);

  if (unitCost <= 0) {
    if (safeRate <= 0) {
      return {
        ok: false,
        unitCost: 0,
        totalCostForQty: 0,
        totalSaleForQty: 0,
        error: `${modeLabel} sale rate must be greater than 0.`,
      };
    }
    return {
      ok: true,
      unitCost: 0,
      totalCostForQty: 0,
      totalSaleForQty: netSaleForQty,
    };
  }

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

  return {
    ok: true,
    unitCost,
    totalCostForQty,
    totalSaleForQty: netSaleForQty,
  };
}

export function buildStockBreakdownSnapshot(params: {
  item: InventoryItemRecord;
  warehouseId: string;
  requiredPcs: number;
}): StockBreakdownSnapshot {
  const { item, warehouseId, requiredPcs } = params;
  const totalPcs = getItemTotalStock(item, warehouseId);
  const profile = buildItemInventoryPackProfile(item);
  const breakdown: InventoryUnitBreakdown = getItemUnitBreakdown(item, totalPcs);
  const safeRequired = roundQty(Math.max(0, Number(requiredPcs || 0)));
  const shortagePcs = roundQty(Math.max(0, safeRequired - totalPcs));

  const metrics = extractPackMetricsFromItem(item, breakdown);

  const effectiveMasterPcs =
    profile.masterPcs > 1 ? profile.masterPcs : metrics.masterPcs;
  const effectiveSubPcs =
    profile.subPcs > 1 ? profile.subPcs : metrics.subPcs;

  const masterLabel = metrics.masterLabel || profile.masterLabel || "Carton";
  const subLabel = metrics.subLabel || profile.subLabel || "Box";

  const masterQty =
    effectiveMasterPcs > 0
      ? roundQty(totalPcs / effectiveMasterPcs)
      : Number(breakdown.masterUnitsInStock ?? 0);

  const subQty =
    effectiveSubPcs > 0
      ? roundQty(totalPcs / effectiveSubPcs)
      : Number(breakdown.subUnitsInStock ?? 0);

  const wholeMasterQty =
    effectiveMasterPcs > 0
      ? Math.floor(Math.max(0, totalPcs) / effectiveMasterPcs)
      : 0;

  const afterMasterPcs =
    effectiveMasterPcs > 0
      ? Math.max(0, totalPcs - wholeMasterQty * effectiveMasterPcs)
      : Math.max(0, totalPcs);

  const wholeSubQty =
    effectiveSubPcs > 0 ? Math.floor(afterMasterPcs / effectiveSubPcs) : 0;

  const loosePcs = roundQty(
    Math.max(
      0,
      effectiveSubPcs > 0
        ? afterMasterPcs - wholeSubQty * effectiveSubPcs
        : afterMasterPcs
    )
  );

  return {
    masterLabel,
    masterQty,
    wholeMasterQty,
    subLabel,
    subQty,
    wholeSubQty,
    loosePcs,
    totalPcs,
    requiredPcs: safeRequired,
    shortagePcs,
  };
}

export function validateLinesStockForWarehouse(params: {
  lines: InvoiceLineItem[];
  catalogItems: InventoryItemRecord[];
  warehouseId: string;
  allowNegativeStock?: boolean;
}): WarningPopupState | null {
  const {
    lines,
    catalogItems,
    warehouseId,
    allowNegativeStock = false,
  } = params;
  if (allowNegativeStock || !Array.isArray(lines) || lines.length === 0) {
    return null;
  }

  const catalog = Array.isArray(catalogItems) ? catalogItems : [];

  for (const line of lines) {
    const matchedItem = catalog.find((c) => c.id === line.itemId);
    if (!matchedItem) continue;

    const sameItemLines = lines.filter((l) => l.itemId === matchedItem.id);
    const totalRequiredPcs = roundQty(
      sameItemLines.reduce((acc, l) => {
        const mult = Math.max(
          1,
          Number(l.packMultiplier ?? 0) > 0
            ? Number(l.packMultiplier)
            : getPackMultiplierFromBreakdown(matchedItem, l.sellingMode)
        );
        return acc + Number(l.qty || 0) * mult;
      }, 0)
    );

    const snap = buildStockBreakdownSnapshot({
      item: matchedItem,
      warehouseId,
      requiredPcs: totalRequiredPcs,
    });

    if (totalRequiredPcs > snap.totalPcs + 1e-6) {
      return {
        title:
          snap.totalPcs <= 0
            ? "Item Out of Stock in Selected Warehouse"
            : "Insufficient Stock in Selected Warehouse",
        message: `"${matchedItem.name}" has only ${formatTwoDecimalNumber(
          snap.totalPcs
        )} pcs in this warehouse, while the current invoice requires ${formatTwoDecimalNumber(
          totalRequiredPcs
        )} pcs.`,
        itemName: matchedItem.name,
        packLabel: `Required: ${formatTwoDecimalNumber(totalRequiredPcs)} pcs`,
        stockDetails: snap,
        focusTarget: "search",
      };
    }
  }

  return null;
}

export function formatInvoiceNumber(
  settings: ErpSettingsState,
  _warehouseId?: string,
  existingInvoices?: SavedInvoiceRecord[] | null
): string {
  const list = Array.isArray(existingInvoices) ? existingInvoices : null;
  const usedNumbers = new Set<number>();

  if (list !== null) {
    for (const inv of list) {
      const digits = String(inv?.invoiceNumber ?? "").replace(/\D/g, "");
      const num = digits ? Number(digits) : 0;
      if (Number.isFinite(num) && num > 0) {
        usedNumbers.add(Math.floor(num));
      }
    }
  }

  const rawSeq = Number(settings?.billing?.nextInvoiceSequence ?? 1);
  const settingsSeq =
    Number.isFinite(rawSeq) && rawSeq > 0 ? Math.floor(rawSeq) : 1;

  let maxUsed = 0;
  for (const n of usedNumbers) {
    if (n > maxUsed) maxUsed = n;
  }

  const candidateSeq =
    list !== null ? Math.max(maxUsed + 1, settingsSeq) : settingsSeq;

  let finalSeq = candidateSeq;
  while (usedNumbers.has(finalSeq)) {
    finalSeq += 1;
  }

  return finalSeq < 10 ? `0${finalSeq}` : String(finalSeq);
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

export function resolveSearchInputMatchState(params: {
  catalog: InventoryItemRecord[];
  nextQuery: string;
  selectedItem: InventoryItemRecord | null;
}): {
  selectedCatalogId: string;
  shouldOpenDropdown: boolean;
} {
  const { catalog, nextQuery, selectedItem } = params;
  const trimmed = nextQuery.trim();

  if (!trimmed) {
    return {
      selectedCatalogId: "",
      shouldOpenDropdown: true,
    };
  }

  const exactMatch = findExactCatalogMatch(catalog, trimmed);
  if (exactMatch) {
    return {
      selectedCatalogId: exactMatch.id,
      shouldOpenDropdown: true,
    };
  }

  if (
    selectedItem &&
    trimmed.toLowerCase() !== (selectedItem.name || "").trim().toLowerCase()
  ) {
    return {
      selectedCatalogId: "",
      shouldOpenDropdown: true,
    };
  }

  return {
    selectedCatalogId: selectedItem?.id || "",
    shouldOpenDropdown: true,
  };
}

export function getNextDropdownHighlightIndex(params: {
  currentIndex: number;
  itemCount: number;
  direction: "up" | "down";
}): number {
  const { currentIndex, itemCount, direction } = params;
  if (!Number.isFinite(itemCount) || itemCount <= 0) return -1;

  if (direction === "down") {
    return currentIndex < 0 ? 0 : (currentIndex + 1) % itemCount;
  }

  return currentIndex <= 0 ? itemCount - 1 : currentIndex - 1;
}

export function calculateQuickLinePreview(params: {
  hasSelectedItem: boolean;
  qty: number;
  rate: number;
  discountPercent?: number;
}): number {
  if (!params.hasSelectedItem) return 0;
  const qty = Math.max(0, Number(params.qty || 0));
  const rate = Math.max(0, Number(params.rate || 0));
  if (qty <= 0 || rate <= 0) return 0;
  return Math.max(0, roundMoney(qty * rate));
}

export function calculateQuickLineProfitPreview(params: {
  item: InventoryItemRecord | null;
  sellingMode: SellingUnitMode;
  qty: number;
  rate: number;
}): number | null {
  const { item, sellingMode, qty, rate } = params;
  if (!item || qty <= 0 || rate <= 0) return null;

  const unitCost = resolveItemUnitCostForMode(item, sellingMode);
  if (unitCost <= 0) return null;

  const lineTotal = calculateQuickLinePreview({
    hasSelectedItem: true,
    qty,
    rate,
  });

  return roundMoney(lineTotal - unitCost * qty);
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
  const modes = getSellingModeOptions(item);
  const chosenMode =
    modes.find((m) => m.mode === sellingMode) ??
    modes.find((m) => m.mode === "pcs") ?? {
      mode: "pcs" as SellingUnitMode,
      label: "Pcs",
      multiplier: 1,
    };

  const strictMult = Math.max(1, Number(chosenMode.multiplier || 1));
  const unitPrice = normalizeNonNegativeRate(openSalePrice);
  const rawAmount = safeQty * unitPrice;
  const formattedLabel = formatLinePackDisplayLabel(
    chosenMode.label,
    strictMult
  );

  return {
    id: `line-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    itemId: item.id,
    sku: item.sku,
    name: item.name,
    urduName: item.urduName,
    unit: formattedLabel,
    sellingMode: chosenMode.mode,
    packLabel: formattedLabel,
    packMultiplier: strictMult,
    qty: safeQty,
    unitPrice,
    discountPercent: 0,
    lineTotal: Math.max(0, roundMoney(rawAmount)),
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
      | "availableStock"
    >
  >
): InvoiceLineItem {
  const qty =
    patch.qty !== undefined ? Math.max(0, Number(patch.qty || 0)) : line.qty;
  const unitPrice =
    patch.unitPrice !== undefined
      ? normalizeNonNegativeRate(patch.unitPrice)
      : normalizeNonNegativeRate(line.unitPrice);
  const nextMode = normalizePackUnitMode(
    patch.sellingMode ?? line.sellingMode,
    "pcs"
  );
  const nextMultiplier = Math.max(
    1,
    Number(
      patch.packMultiplier !== undefined
        ? patch.packMultiplier
        : nextMode === "pcs"
          ? 1
          : line.packMultiplier || 1
    )
  );

  const rawBaseLabel =
    patch.packLabel ??
    patch.unit ??
    PACK_UNIT_DEFINITIONS.find((d) => d.mode === nextMode)?.label ??
    line.packLabel ??
    line.unit ??
    "Pcs";

  const nextLabel = formatLinePackDisplayLabel(rawBaseLabel, nextMultiplier);
  const gross = qty * unitPrice;

  return {
    ...line,
    ...patch,
    sellingMode: nextMode,
    unit: nextLabel,
    packLabel: nextLabel,
    packMultiplier: nextMultiplier,
    qty,
    unitPrice,
    discountPercent: 0,
    lineTotal: Math.max(0, roundMoney(gross)),
  };
}

export function syncLinesStockForWarehouse(params: {
  lines: InvoiceLineItem[];
  catalogItems: InventoryItemRecord[];
  warehouseId: string;
}): InvoiceLineItem[] {
  const { lines, catalogItems, warehouseId } = params;
  if (!Array.isArray(lines) || lines.length === 0) return [];
  const catalog = Array.isArray(catalogItems) ? catalogItems : [];

  return lines.map((line) => {
    const matched = catalog.find((c) => c.id === line.itemId);
    if (!matched) return line;
    const nextStock = getItemTotalStock(matched, warehouseId);
    if (line.availableStock === nextStock) return line;
    return {
      ...line,
      availableStock: nextStock,
    };
  });
}

export function upsertInvoiceLineItem(params: {
  lines: InvoiceLineItem[];
  item: InventoryItemRecord;
  warehouseId: string;
  settings: ErpSettingsState;
  qty: number;
  sellingMode: SellingUnitMode;
  unitPrice: number;
  discountPercent?: number;
  editingLineId?: string | null;
}): InvoiceLineItem[] {
  const addQty = normalizePositiveQty(params.qty, 1);
  const chosenRate = normalizeNonNegativeRate(params.unitPrice);
  const availableModes = getSellingModeOptions(params.item);
  const chosenMode = availableModes.some((m) => m.mode === params.sellingMode)
    ? params.sellingMode
    : ("pcs" as SellingUnitMode);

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
    packMultiplier: Math.max(1, Number(baseBuilt.packMultiplier || 1)),
    discountPercent: 0,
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
      Math.abs(Number(l.unitPrice) - Number(configuredLine.unitPrice)) < 1e-6
  );

  if (existingIndex >= 0) {
    return params.lines.map((line, idx) =>
      idx === existingIndex
        ? recalculateInvoiceLine(line, {
            qty: roundQty(line.qty + addQty),
            packMultiplier: Math.max(
              1,
              Number(line.packMultiplier || configuredLine.packMultiplier || 1)
            ),
          })
        : line
    );
  }

  return [...params.lines, configuredLine];
}

export function validateAndUpsertInvoiceLine(params: {
  lines: InvoiceLineItem[];
  item: InventoryItemRecord | null;
  warehouseId: string;
  settings: ErpSettingsState;
  qtyInput: string;
  rateInput: string;
  sellingMode: SellingUnitMode;
  packLabel: string;
  editingLineId?: string | null;
}): LineUpsertResult {
  const {
    lines,
    item,
    warehouseId,
    settings,
    qtyInput,
    rateInput,
    sellingMode,
    packLabel,
    editingLineId,
  } = params;

  const currencySymbol = settings.billing?.currencySymbol || "Rs.";

  if (!item) {
    return {
      ok: false,
      title: "Item Required",
      message: "Please select an item before adding to the invoice.",
      focusTarget: "search",
    };
  }

  const verifiedOptions = getSellingModeOptions(item);
  const resolvedOption =
    verifiedOptions.find((opt) => opt.mode === sellingMode) ??
    verifiedOptions.find((opt) => opt.mode === "pcs") ?? {
      mode: "pcs" as SellingUnitMode,
      label: "Pcs",
      multiplier: 1,
    };

  const finalQty = normalizePositiveQty(qtyInput, 0);
  if (finalQty <= 0) {
    return {
      ok: false,
      title: "Invalid Quantity",
      message: "Quantity must be greater than 0.",
      itemName: item.name,
      packLabel: resolvedOption.label || packLabel,
      focusTarget: "qty",
    };
  }

  const rateRawTrimmed = String(rateInput ?? "").trim();
  if (
    rateRawTrimmed === "" ||
    Number.isNaN(Number(rateRawTrimmed)) ||
    Number(rateRawTrimmed) <= 0
  ) {
    return {
      ok: false,
      title: "Sale Rate Required",
      message: "Please enter a valid sale rate greater than 0.",
      itemName: item.name,
      packLabel: resolvedOption.label || packLabel,
      focusTarget: "rate",
    };
  }

  const finalRate = normalizeNonNegativeRate(rateRawTrimmed);
  const costValidation = validateSaleRateAgainstCost({
    item,
    sellingMode: resolvedOption.mode,
    qty: finalQty,
    saleRate: finalRate,
    discountPercent: 0,
    currencySymbol,
  });

  if (!costValidation.ok) {
    return {
      ok: false,
      title: "Sale Rate Below or Equal to Cost Price",
      message:
        costValidation.error ||
        "Sale rate cannot be less than or equal to cost price.",
      itemName: item.name,
      packLabel: `${resolvedOption.label} (Qty: ${formatTwoDecimalNumber(finalQty)})`,
      unitCostText: `${currencySymbol} ${formatTwoDecimalNumber(costValidation.unitCost)}`,
      totalCostText: `${currencySymbol} ${formatTwoDecimalNumber(costValidation.totalCostForQty)}`,
      enteredRateText: `${currencySymbol} ${formatTwoDecimalNumber(finalRate)}`,
      focusTarget: "rate",
    };
  }

  const allowNegativeStock = Boolean(
    settings.inventoryRules?.allowNegativeStock
  );

  if (!allowNegativeStock) {
    const modeMult = Math.max(1, Number(resolvedOption.multiplier || 1));
    const currentLineBaseQty = editingLineId
      ? lines
          .filter((l) => l.id === editingLineId && l.itemId === item.id)
          .reduce((acc, l) => {
            const m = Math.max(
              1,
              Number(l.packMultiplier ?? 0) > 0
                ? Number(l.packMultiplier)
                : getPackMultiplierFromBreakdown(item, l.sellingMode)
            );
            return acc + Number(l.qty || 0) * m;
          }, 0)
      : 0;

    const existingSameItemBaseQty = lines
      .filter((l) => l.itemId === item.id && l.id !== editingLineId)
      .reduce((acc, l) => {
        const m = Math.max(
          1,
          Number(l.packMultiplier ?? 0) > 0
            ? Number(l.packMultiplier)
            : getPackMultiplierFromBreakdown(item, l.sellingMode)
        );
        return acc + Number(l.qty || 0) * m;
      }, 0);

    const totalRequiredPcs = roundQty(
      existingSameItemBaseQty + finalQty * modeMult
    );
    const stockSnap = buildStockBreakdownSnapshot({
      item,
      warehouseId,
      requiredPcs: totalRequiredPcs,
    });

    if (totalRequiredPcs > stockSnap.totalPcs + 1e-6) {
      const isOutOfStock = stockSnap.totalPcs <= 0;
      const adjustedDiffNotice =
        currentLineBaseQty > 0
          ? ` (Editing line: ${formatTwoDecimalNumber(currentLineBaseQty)} pcs previously reserved)`
          : "";

      return {
        ok: false,
        title: isOutOfStock
          ? "Item Out of Stock in Inventory"
          : "Insufficient Stock in Inventory",
        message: isOutOfStock
          ? `"${item.name}" has 0 stock available in this warehouse. Needed ${formatTwoDecimalNumber(
              totalRequiredPcs
            )} pcs (${formatTwoDecimalNumber(finalQty)} ${resolvedOption.label}).${adjustedDiffNotice}`
          : `"${item.name}" has only ${formatTwoDecimalNumber(
              stockSnap.totalPcs
            )} pcs available in this warehouse, but ${formatTwoDecimalNumber(
              totalRequiredPcs
            )} pcs (${formatTwoDecimalNumber(finalQty)} ${resolvedOption.label}) are required.${adjustedDiffNotice}`,
        itemName: item.name,
        packLabel: `${resolvedOption.label} (Req: ${formatTwoDecimalNumber(finalQty)})`,
        stockDetails: stockSnap,
        focusTarget: "qty",
      };
    }
  }

  const nextLines = upsertInvoiceLineItem({
    lines,
    item,
    warehouseId,
    settings,
    qty: finalQty,
    sellingMode: resolvedOption.mode,
    unitPrice: finalRate,
    discountPercent: 0,
    editingLineId,
  });

  return {
    ok: true,
    nextLines,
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
  discountPercent?: number;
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
  settings: ErpSettingsState,
  previousBalance = 0,
  paymentMode: InvoicePaymentModeKey = "cash",
  rawPaidAmount?: number
): InvoiceTotals {
  let subTotal = 0;

  for (const line of lines) {
    const gross = Number(line.qty || 0) * Number(line.unitPrice || 0);
    subTotal += gross;
  }

  const taxableAmount = Math.max(0, subTotal);
  const salesTaxRate = Number(settings.billing?.defaultSalesTaxPercent || 0);
  const salesTaxAmount = (taxableAmount * salesTaxRate) / 100;

  const applyWithholding = Boolean(settings.billing?.applyWithholdingTax);
  const withholdingRate = Number(
    settings.billing?.defaultWithholdingPercent || 0
  );
  const withholdingAmount = applyWithholding
    ? ((taxableAmount + salesTaxAmount) * withholdingRate) / 100
    : 0;

  const safePreviousBalance = roundMoney(
    Math.max(0, Number(previousBalance || 0))
  );
  const currentInvoiceTotal = roundMoney(
    taxableAmount + salesTaxAmount + withholdingAmount
  );
  const grandTotal = roundMoney(currentInvoiceTotal + safePreviousBalance);

  const normalizedPaid =
    paymentMode === "creditAccount"
      ? rawPaidAmount !== undefined &&
        rawPaidAmount !== null &&
        Number.isFinite(Number(rawPaidAmount))
        ? roundMoney(Math.max(0, Math.min(grandTotal, Number(rawPaidAmount))))
        : 0
      : grandTotal;

  const balanceDue = roundMoney(Math.max(0, grandTotal - normalizedPaid));
  const paidTowardsCurrentBill = Math.max(
    0,
    normalizedPaid - safePreviousBalance
  );
  const newInvoiceBalanceDue =
    paymentMode === "creditAccount"
      ? roundMoney(Math.max(0, currentInvoiceTotal - paidTowardsCurrentBill))
      : 0;

  return {
    subTotal: roundMoney(subTotal),
    totalDiscount: 0,
    taxableAmount: roundMoney(taxableAmount),
    salesTaxAmount: roundMoney(salesTaxAmount),
    withholdingAmount: roundMoney(withholdingAmount),
    currentInvoiceTotal,
    previousBalance: safePreviousBalance,
    grandTotal,
    paidAmount: normalizedPaid,
    balanceDue,
    newInvoiceBalanceDue,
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
  const targetName = (item.name || "").trim().toLowerCase();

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
      const sameName = Boolean(
        !sameId &&
          !sameSku &&
          targetName &&
          (line.name || "").trim().toLowerCase() === targetName
      );
      if (!sameId && !sameSku && !sameName) continue;

      const resolvedMode = normalizePackUnitMode(
        line.sellingMode ?? line.unit,
        "pcs"
      );
      const resolvedMult = Math.max(
        1,
        Number(line.packMultiplier ?? 0) > 1
          ? Number(line.packMultiplier)
          : getPackMultiplierFromBreakdown(item, resolvedMode)
      );

      matches.push({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        dateIso: inv.dateIso,
        qty: Number(line.qty || 0),
        unit: line.unit || item.unit || "Pcs",
        sellingMode: resolvedMode,
        packMultiplier: resolvedMult,
        unitPrice: Number(line.unitPrice || 0),
        discountPercent: 0,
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
  previousBalance?: number;
  paidAmount?: number;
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
    previousBalance,
    paidAmount,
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
      discountPercent: 0,
      currencySymbol,
    });
    if (!costCheck.ok) {
      return {
        ok: false,
        error: `${line.name}: ${costCheck.error}`,
      };
    }
  }

  if (!allowNegativeStock) {
    for (const catItem of sourceCatalog) {
      const matchingLines = lines.filter((l) => l.itemId === catItem.id);
      if (matchingLines.length === 0) continue;

      const totalReqPcs = roundQty(
        matchingLines.reduce((acc, l) => {
          const mult = Math.max(
            1,
            Number(l.packMultiplier ?? 0) > 0
              ? Number(l.packMultiplier)
              : getPackMultiplierFromBreakdown(catItem, l.sellingMode)
          );
          return acc + Number(l.qty || 0) * mult;
        }, 0)
      );

      const availableWhStock = getItemTotalStock(catItem, warehouseId);
      if (totalReqPcs > availableWhStock + 1e-6) {
        return {
          ok: false,
          error: `Insufficient stock for "${catItem.name}" in selected warehouse (Available: ${formatTwoDecimalNumber(
            availableWhStock
          )} pcs, Required: ${formatTwoDecimalNumber(totalReqPcs)} pcs).`,
        };
      }
    }
  }

  const nowIso = new Date().toISOString();
  const resolvedCustomerName = customerName.trim() || "Walk-in Customer";
  const resolvedPrevBalance =
    previousBalance !== undefined
      ? roundMoney(Math.max(0, Number(previousBalance || 0)))
      : findCustomerLedgerBalanceFromHistory({
          invoices: existingInvoices,
          customerName: resolvedCustomerName,
        }).previousBalance;

  const totals = calculateInvoiceTotals(
    lines,
    settings,
    resolvedPrevBalance,
    paymentMode,
    paidAmount
  );
  const profitSummary = calculateInvoiceProfitSummary({
    lines,
    catalogItems: sourceCatalog,
    settings,
  });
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
      matchingLines.reduce((acc: number, l) => {
        const mult = Math.max(
          1,
          Number(l.packMultiplier ?? 0) > 0
            ? Number(l.packMultiplier)
            : getPackMultiplierFromBreakdown(catItem, l.sellingMode)
        );
        return acc + Number(l.qty || 0) * mult;
      }, 0)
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
      reason: `Invoice ${invoiceNumber} (${resolvedCustomerName})`,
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
    customerName: resolvedCustomerName,
    customerPhone: formatPakistaniMobileInput(customerPhone),
    customerAddress: String(customerAddress ?? "").trim(),
    salesAgentId: validChannel,
    paymentMode,
    items: lines.map((l) => ({
      ...l,
      sellingMode: normalizePackUnitMode(l.sellingMode, "pcs"),
      packMultiplier: Math.max(1, Number(l.packMultiplier || 1)),
      unit: l.unit || l.packLabel || "Pcs",
      packLabel: l.packLabel || l.unit || "Pcs",
      discountPercent: 0,
    })),
    totals,
    totalProfit: profitSummary.totalProfit,
    notes: notes.trim(),
    includesPreviousBalanceInTotal: true,
    newInvoiceAmount: totals.currentInvoiceTotal,
    newInvoiceBalanceDue: totals.newInvoiceBalanceDue,
    previousBalance: resolvedPrevBalance,
    paidAmount: totals.paidAmount,
    balanceDue: totals.balanceDue,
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
  previousBalance?: number;
}): ThermalReceiptData {
  const {
    invoice,
    settings,
    warehouseLabel,
    paymentModeLabel,
    urduFooterLine,
    previousBalance,
  } = params;
  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const businessTitle =
    String(settings.company?.name || "").trim().toUpperCase() ||
    "SAIFI BUTT TRADERS";
  const businessAddress = String(
    settings.company?.headOfficeAddress || ""
  ).trim();
  const businessPhone = String(settings.company?.phone || "").trim();
  const receiptFooter =
    String(settings.company?.invoiceFooterNote || "").trim() ||
    "Thank you for your business!";
  const resolvedUrduFooter =
    urduFooterLine !== undefined
      ? urduFooterLine.trim()
      : "آپ کے کاروبار کا شکریہ";

  const totalTax = roundMoney(
    Number(invoice.totals?.salesTaxAmount || 0) +
      Number(invoice.totals?.withholdingAmount || 0)
  );
  const subTotal = roundMoney(Number(invoice.totals?.subTotal || 0));
  const netCurrentBill = roundMoney(Math.max(0, subTotal) + totalTax);

  const rawPrevBal =
    previousBalance !== undefined
      ? previousBalance
      : (invoice.totals?.previousBalance ?? invoice.previousBalance ?? 0);
  const resolvedPrevBalance = roundMoney(Math.max(0, Number(rawPrevBal || 0)));

  const grandTotal = roundMoney(netCurrentBill + resolvedPrevBalance);
  const paidAmount = roundMoney(
    Math.max(
      0,
      Math.min(
        grandTotal,
        Number(invoice.totals?.paidAmount ?? invoice.paidAmount ?? grandTotal)
      )
    )
  );
  const balanceDue = roundMoney(
    Math.max(
      0,
      Number(
        invoice.totals?.balanceDue ??
          invoice.balanceDue ??
          grandTotal - paidAmount
      )
    )
  );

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

  const rawItems = Array.isArray(invoice.items) ? invoice.items : [];
  let sumQty = 0;

  const safeLines: ThermalReceiptLineView[] = rawItems.map((line, index) => {
    const qtyVal = Number(line.qty || 0);
    sumQty = roundQty(sumQty + qtyVal);
    const packStr = line.unit || line.packLabel || "";
    const metaText = packStr && !/^pcs$/i.test(packStr) ? packStr : "";

    return {
      id: line.id || `r-line-${index}`,
      sku: line.sku || "",
      title: line.name || "Item",
      urduName: line.urduName,
      packLabel: packStr,
      metaText,
      qtyText: formatCleanNumber(qtyVal),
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
    totalItemsCount: safeLines.length,
    totalQtyText: formatCleanNumber(sumQty),
    lines: safeLines,
    subTotalText: `${currencySymbol} ${subTotal.toLocaleString()}`,
    discountText: "",
    taxText: `${currencySymbol} ${totalTax.toLocaleString()}`,
    hasTax: totalTax > 0,
    previousBalance: resolvedPrevBalance,
    previousBalanceText: `${currencySymbol} ${resolvedPrevBalance.toLocaleString()}`,
    paidAmount,
    paidAmountText: `${currencySymbol} ${paidAmount.toLocaleString()}`,
    balanceDue,
    balanceDueText: `${currencySymbol} ${balanceDue.toLocaleString()}`,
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

function buildUrduFontFaceCss(extraFontFaceCss = ""): string {
  const localSources = LOCAL_URDU_FONT_URLS.map((url) => {
    const lower = url.toLowerCase();
    const format = lower.endsWith(".woff2")
      ? "woff2"
      : lower.endsWith(".woff")
        ? "woff"
        : "truetype";
    return `url("${url}") format("${format}")`;
  }).join(",\n        ");

  return `
    @font-face {
      font-family: "Jameel Noori Nastaleeq";
      src:
        local("Jameel Noori Nastaleeq"),
        local("Jameel Noori Nastaleeq Regular"),
        local("JameelNooriNastaleeq"),
        ${localSources};
      font-weight: 700 900;
      font-style: normal;
      font-display: swap;
    }
    ${extraFontFaceCss}
  `;
}

function extractParentFontFaceCss(): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "";
  }

  const rules: string[] = [];

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      let cssRules: CSSRuleList | null = null;
      try {
        cssRules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!cssRules) continue;

      for (const rule of Array.from(cssRules)) {
        if (
          typeof CSSFontFaceRule !== "undefined" &&
          rule instanceof CSSFontFaceRule &&
          /jameel|noori|nastaleeq|urdu/i.test(rule.cssText)
        ) {
          rules.push(rule.cssText);
        }
      }
    }
  } catch {
    // ignore stylesheet inspection restrictions
  }

  return rules.join("\n");
}

function buildReceiptBodyMarkup(receipt: ThermalReceiptData): string {
  const rowsHtml = (Array.isArray(receipt.lines) ? receipt.lines : [])
    .map((line, idx) => {
      const metaPart = line.metaText
        ? `<div class="meta">${escapeReceiptHtml(line.metaText)}</div>`
        : "";
      const urduValue = (line.urduName || "").trim() || "—";
      return `
        <tr>
          <td class="col-center bold">${idx + 1}</td>
          <td class="col-center">
            <div class="item-title">${escapeReceiptHtml(line.title)}</div>
            ${metaPart}
          </td>
          <td class="col-center bold urdu-cell" dir="rtl"><span class="urdu-text">${escapeReceiptHtml(urduValue)}</span></td>
          <td class="col-center bold">${escapeReceiptHtml(line.qtyText)}</td>
          <td class="col-center bold">${escapeReceiptHtml(line.rateText)}</td>
          <td class="col-center bold">${escapeReceiptHtml(line.totalText)}</td>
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

  const phoneRow = receipt.customerPhone
    ? `
      <div class="meta-row">
        <span class="label">Phone</span>
        <span class="val bold">${escapeReceiptHtml(receipt.customerPhone)}</span>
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
      ${phoneRow}
      ${addressRow}
      <div class="meta-row">
        <span class="label">Payment</span>
        <span class="val bold">${escapeReceiptHtml(receipt.paymentModeLabel)}</span>
      </div>
    </div>
  `;

  const packSummaryRow =
    receipt.totalItemsCount > 0
      ? `
        <div class="total-row">
          <span>Items / Qty</span>
          <span class="bold">${escapeReceiptHtml(
            `${receipt.totalItemsCount} Items · ${receipt.totalQtyText} Qty`
          )}</span>
        </div>
      `
      : "";

  const taxRow = receipt.hasTax
    ? `
      <div class="total-row">
        <span>Tax</span>
        <span class="bold">${escapeReceiptHtml(receipt.taxText)}</span>
      </div>
    `
    : "";

  const ledgerDueRow =
    Number(receipt.previousBalance || 0) > 0
      ? `
        <div class="total-row ledger-row">
          <span>Ledger Due</span>
          <span class="bold">${escapeReceiptHtml(receipt.previousBalanceText)}</span>
        </div>
      `
      : "";

  const settlementRows =
    Number(receipt.balanceDue || 0) > 0
      ? `
        <div class="total-row ledger-row">
          <span>Paid Now</span>
          <span class="bold">${escapeReceiptHtml(receipt.paidAmountText)}</span>
        </div>
        <div class="total-row">
          <span>Balance Due</span>
          <span class="bold">${escapeReceiptHtml(receipt.balanceDueText)}</span>
        </div>
      `
      : "";

  const notesLine = receipt.notes
    ? `<div class="notes"><span class="notes-lbl">REMARKS:</span> ${escapeReceiptHtml(receipt.notes)}</div>`
    : "";

  const rawUrduFooter = (receipt.urduFooterLine || "").trim();
  const formattedUrduFooter = rawUrduFooter
    ? /[!！]$/.test(rawUrduFooter)
      ? rawUrduFooter
      : `${rawUrduFooter}!`
    : "";

  const urduFooterHtml = formattedUrduFooter
    ? `<div class="urdu-footer" dir="rtl">${escapeReceiptHtml(formattedUrduFooter)}</div>`
    : "";

  return `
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
            <th class="col-eng">ITEM</th>
            <th class="col-urdu" dir="rtl">اردو</th>
            <th class="col-qty">QTY</th>
            <th class="col-num">RATE</th>
            <th class="col-num">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="summary-section">
        ${packSummaryRow}
        <div class="total-row">
          <span>Subtotal</span>
          <span class="bold">${escapeReceiptHtml(receipt.subTotalText)}</span>
        </div>
        ${taxRow}
        ${ledgerDueRow}
        <div class="grand-total">
          <span>GRAND TOTAL</span>
          <span>${escapeReceiptHtml(receipt.grandTotalText)}</span>
        </div>
        ${settlementRows}
        ${notesLine}
      </div>

      <div class="footer">
        <div class="bold">${escapeReceiptHtml(receipt.receiptFooter)}</div>
        ${urduFooterHtml}
      </div>
    </div>
  `;
}

function buildReceiptStyleBlock(
  urduFontFaceCss: string,
  includePageRule = true
): string {
  return `
    ${urduFontFaceCss}

    ${
      includePageRule
        ? `@page {
      size: 80mm auto;
      margin: 2mm;
    }`
        : ""
    }
    @media print {
      html,
      body {
        width: 76mm;
        max-width: 76mm;
        margin: 0 auto;
        padding: 0;
      }
      .invoice-frame {
        width: 100%;
        max-width: 72mm;
        margin: 0 auto;
      }
    }
    .invoice-frame,
    .invoice-frame * {
      box-sizing: border-box;
      color: #000000;
      background: #ffffff;
      overflow-wrap: anywhere;
      word-break: break-word;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .invoice-frame {
      width: 72mm;
      max-width: 72mm;
      margin: 0 auto;
      border: 2px solid #000000;
      padding: 2mm;
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, monospace;
      font-size: 8px;
      font-weight: 700;
      line-height: 1.25;
    }
    .invoice-frame .header {
      text-align: center;
      border-bottom: 2px solid #000000;
      padding-bottom: 3.5px;
      margin-bottom: 3.5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .invoice-frame .brand {
      font-size: 12.2px;
      font-weight: 700;
      letter-spacing: 0.75px;
      text-transform: uppercase;
      color: #000000;
      line-height: 1.15;
    }
    .invoice-frame .inv-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 3px;
      margin-top: 3.5px;
      padding: 2px 3px;
      border-top: 1px solid #000000;
      border-bottom: 1px solid #000000;
      background: #ffffff;
      font-size: 7px;
      font-weight: 700;
      color: #000000;
    }
    .invoice-frame .party-section {
      border: 1.5px solid #000000;
      padding: 2.2px 3px;
      margin-bottom: 3.5px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .invoice-frame .party-heading {
      font-size: 6.6px;
      font-weight: 700;
      letter-spacing: 0.7px;
      text-transform: uppercase;
      text-align: left;
      padding-bottom: 1.5px;
      margin-bottom: 2px;
      border-bottom: 1px solid #000000;
      color: #000000;
    }
    .invoice-frame .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 5px;
      font-size: 7.4px;
      padding: 1px 0;
      color: #000000;
    }
    .invoice-frame .label {
      font-weight: 700;
      color: #000000;
      flex-shrink: 0;
    }
    .invoice-frame .val {
      color: #000000;
      text-align: right;
      flex: 1;
      min-width: 0;
    }
    .invoice-frame .bold {
      font-weight: 700;
      color: #000000;
    }
    .invoice-frame table {
      width: 100%;
      max-width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 1.5px solid #000000;
      background: #ffffff;
    }
    .invoice-frame th,
    .invoice-frame td {
      padding: 2.2px 0.7px;
      text-align: center;
      vertical-align: middle;
      border-right: 1px solid #000000;
      color: #000000;
      background: #ffffff;
    }
    .invoice-frame th:last-child,
    .invoice-frame td:last-child {
      border-right: 0;
    }
    .invoice-frame thead {
      display: table-header-group;
    }
    .invoice-frame thead tr {
      border-bottom: 1.5px solid #000000;
      background: #ffffff;
    }
    .invoice-frame tbody tr {
      border-bottom: 1px solid #000000;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .invoice-frame tbody tr:last-child {
      border-bottom: 0;
    }
    .invoice-frame th.col-sr,
    .invoice-frame td.col-center:nth-child(1) {
      width: 7%;
      font-variant-numeric: tabular-nums;
    }
    .invoice-frame th.col-eng,
    .invoice-frame td.col-center:nth-child(2) {
      width: 27%;
    }
    .invoice-frame th.col-urdu,
    .invoice-frame td.col-center:nth-child(3) {
      width: 18%;
    }
    .invoice-frame th.col-qty,
    .invoice-frame td.col-center:nth-child(4) {
      width: 12%;
      font-variant-numeric: tabular-nums;
    }
    .invoice-frame th.col-num,
    .invoice-frame td.col-center:nth-child(5),
    .invoice-frame td.col-center:nth-child(6) {
      width: 18%;
      font-variant-numeric: tabular-nums;
    }
    .invoice-frame th {
      font-size: 6.3px;
      font-weight: 700;
      letter-spacing: 0.2px;
      text-transform: uppercase;
      line-height: 1.15;
      color: #000000;
    }
    .invoice-frame th.col-urdu,
    .invoice-frame .urdu-cell,
    .invoice-frame .urdu-text {
      font-family: ${URDU_FONT_FAMILY_STACK};
      font-weight: 700;
      color: #000000;
    }
    .invoice-frame th.col-urdu {
      font-size: 9.4px;
      font-weight: 900;
      font-synthesis-weight: none;
      line-height: 1.25;
      -webkit-text-stroke: 0.35px #000000;
    }
    .invoice-frame .urdu-cell,
    .invoice-frame .urdu-text {
      font-size: 9.4px;
    }
    .invoice-frame .urdu-text {
      display: inline-block;
      line-height: 1.45;
    }
    .invoice-frame .item-title {
      font-weight: 700;
      font-size: 7.2px;
      line-height: 1.18;
      text-align: center;
      color: #000000;
    }
    .invoice-frame .meta {
      font-size: 6.2px;
      font-weight: 700;
      line-height: 1.12;
      margin-top: 0.5px;
      text-align: center;
      color: #000000;
    }
    .invoice-frame .summary-section {
      margin-top: 3.5px;
      padding: 2.2px 3px;
      border: 1.5px solid #000000;
      background: #ffffff;
      font-size: 7.8px;
      font-weight: 700;
      color: #000000;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .invoice-frame .total-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      padding: 1px 0.5px;
      color: #000000;
    }
    .invoice-frame .ledger-row {
      margin-top: 1.5px;
      padding-top: 1.5px;
      border-top: 1px dashed #000000;
    }
    .invoice-frame .grand-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-top: 2.5px;
      padding: 3px 2.5px;
      border-top: 1.5px solid #000000;
      border-bottom: 2px solid #000000;
      background: #ffffff;
      color: #000000;
      font-size: 9.6px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .invoice-frame .notes {
      margin-top: 2.5px;
      padding: 2px 0.5px;
      border-top: 1px dashed #000000;
      font-size: 7px;
      font-weight: 700;
      color: #000000;
    }
    .invoice-frame .notes-lbl {
      font-weight: 700;
      color: #000000;
    }
    .invoice-frame .footer {
      margin-top: 4px;
      padding-top: 3px;
      border-top: 1.5px solid #000000;
      background: #ffffff;
      text-align: center;
      font-size: 7.5px;
      font-weight: 700;
      color: #000000;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .invoice-frame .urdu-footer {
      margin-top: 2px;
      font-family: ${URDU_FONT_FAMILY_STACK};
      font-size: 10.2px;
      font-weight: 700;
      line-height: 1.55;
      color: #000000;
      text-align: center;
    }
  `;
}

export function build80mmReceiptHtml(
  receipt: ThermalReceiptData,
  extraFontFaceCss = ""
): string {
  const urduFontFaceCss = buildUrduFontFaceCss(extraFontFaceCss);
  const styleBlock = buildReceiptStyleBlock(urduFontFaceCss, true);
  const bodyMarkup = buildReceiptBodyMarkup(receipt);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>INV # ${escapeReceiptHtml(receipt.invoiceNumber)}</title>
    <style>
      ${styleBlock}
      html,
      body {
        width: 72mm;
        max-width: 72mm;
        margin: 0 auto;
        padding: 0;
        background: #ffffff;
        color: #000000;
        font-family: "Courier New", Courier, monospace;
        font-size: 8px;
        font-weight: 700;
        line-height: 1.25;
      }
    </style>
  </head>
  <body>
    ${bodyMarkup}
  </body>
</html>`;
}

const HOST_PRINT_STAGE_ID = "sbt-ctrlp-receipt-stage";
const HOST_PRINT_STYLE_ID = "sbt-ctrlp-receipt-style";

export function syncHostPrintReceiptStage(
  receipt: ThermalReceiptData | null
): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  let stage = document.getElementById(HOST_PRINT_STAGE_ID);
  let styleEl = document.getElementById(
    HOST_PRINT_STYLE_ID
  ) as HTMLStyleElement | null;

  if (!receipt) {
    if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
    if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
    return;
  }

  if (!stage) {
    stage = document.createElement("div");
    stage.id = HOST_PRINT_STAGE_ID;
    stage.setAttribute("aria-hidden", "true");
    document.body.appendChild(stage);
  }

  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = HOST_PRINT_STYLE_ID;
    document.head.appendChild(styleEl);
  }

  const extraFontFaceCss = extractParentFontFaceCss();
  const receiptCss = buildReceiptStyleBlock(
    buildUrduFontFaceCss(extraFontFaceCss),
    false
  );

  styleEl.textContent = `
    #${HOST_PRINT_STAGE_ID} {
      position: fixed;
      left: -99999px;
      top: 0;
      width: 80mm;
      background: #ffffff;
      color: #000000;
      pointer-events: none;
      z-index: -1;
    }

    @media print {
      @page {
        size: 80mm auto;
        margin: 2mm;
      }

      html,
      body {
        width: 76mm !important;
        min-width: 0 !important;
        max-width: 76mm !important;
        height: auto !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        overflow: visible !important;
      }

      body > *:not(#${HOST_PRINT_STAGE_ID}) {
        display: none !important;
      }

      #${HOST_PRINT_STAGE_ID} {
        display: block !important;
        position: static !important;
        left: auto !important;
        top: auto !important;
        width: 72mm !important;
        max-width: 72mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        pointer-events: auto !important;
        z-index: auto !important;
      }

      ${receiptCss}
    }
  `;

  stage.innerHTML = buildReceiptBodyMarkup(receipt);
}

export function print80mmReceipt(receipt: ThermalReceiptData): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  syncHostPrintReceiptStage(receipt);

  const extraFontFaceCss = extractParentFontFaceCss();
  const html = build80mmReceiptHtml(receipt, extraFontFaceCss);
  const existingFrame = document.getElementById("sbt-80mm-receipt-frame");
  if (existingFrame && existingFrame.parentNode) {
    existingFrame.parentNode.removeChild(existingFrame);
  }

  const iframe = document.createElement("iframe");
  iframe.id = "sbt-80mm-receipt-frame";
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "0";
  iframe.style.top = "0";
  iframe.style.width = "80mm";
  iframe.style.minWidth = "80mm";
  iframe.style.height = "100vh";
  iframe.style.border = "0";
  iframe.style.opacity = "0.001";
  iframe.style.pointerEvents = "none";
  iframe.style.zIndex = "-1";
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

  let cleanedUp = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 600);
  };

  const runPrint = () => {
    try {
      iframeWin.focus();
      iframeWin.onafterprint = cleanup;
      iframeWin.print();
      fallbackTimer = setTimeout(cleanup, 12000);
    } catch {
      cleanup();
    }
  };

  const waitFontsAndPrint = async () => {
    try {
      if (
        iframeDoc.fonts &&
        typeof iframeDoc.fonts.ready?.then === "function"
      ) {
        await Promise.race([
          iframeDoc.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 900)),
        ]);
      }
    } catch {
      // ignore font readiness errors
    }
    requestAnimationFrame(() => {
      setTimeout(runPrint, 180);
    });
  };

  if (iframeDoc.readyState === "complete") {
    void waitFontsAndPrint();
  } else {
    iframe.addEventListener("load", () => {
      void waitFontsAndPrint();
    });
    setTimeout(() => {
      void waitFontsAndPrint();
    }, 350);
  }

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