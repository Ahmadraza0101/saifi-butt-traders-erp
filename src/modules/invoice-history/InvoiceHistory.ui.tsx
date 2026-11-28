"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Coins,
  Eye,
  FileText,
  Filter,
  Lock,
  Package,
  Printer,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from "lucide-react";
import { ActionButton, ModalDialog, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  calculateInvoiceHistorySummary,
  deleteInvoiceById,
  filterInvoices,
  formatInvoiceDate,
  formatPaymentModeLabel,
  loadPersistedInvoices,
  persistInvoices,
} from "./InvoiceHistory.logic";

interface InvoiceHistoryUiProps {
  settings: ErpSettingsState;
  invoices?: SavedInvoiceRecord[];
  selectedWarehouseId?: string;
  onInvoicesChange?: (nextInvoices: SavedInvoiceRecord[]) => void;
}

interface CustomerProfitStat {
  key: string;
  customerName: string;
  customerPhone: string;
  invoiceCount: number;
  totalAmount: number;
  totalProfit: number;
  totalUnits: number;
  marginPct: number;
  lastInvoiceIso: string;
}

const SURFACE_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-card-bg)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-card-radius)",
};

const TAG_STYLE: React.CSSProperties = {
  backgroundColor: "var(--sbt-subtle-bg)",
  border: "1px solid var(--sbt-border)",
  borderRadius: "var(--sbt-input-radius)",
};

function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function estimateInvoiceProfit(inv: SavedInvoiceRecord): number {
  const rec = inv as SavedInvoiceRecord & Record<string, unknown>;
  const directProfit = Number(
    rec.totalProfit ?? rec.profitAmount ?? inv.totals?.netProfit ?? NaN
  );
  if (Number.isFinite(directProfit)) {
    return round2(directProfit);
  }

  let sum = 0;
  for (const line of inv.items || []) {
    const l = line as unknown as Record<string, unknown>;
    const lineProfit = Number(l.lineProfit ?? l.profit ?? NaN);
    if (Number.isFinite(lineProfit)) {
      sum += lineProfit;
      continue;
    }

    const qty = Number(line.qty || 0);
    const rate = Number(line.unitPrice || 0);
    const lineTotal = Number(line.lineTotal || qty * rate || 0);
    const costPerUnit = Number(
      l.costPrice ?? l.subUnitCost ?? l.unitCost ?? l.purchasePrice ?? NaN
    );
    if (Number.isFinite(costPerUnit) && costPerUnit > 0) {
      sum += lineTotal - qty * costPerUnit;
    }
  }
  return round2(sum);
}

function buildCustomerKey(name?: string, phone?: string): string {
  const cleanName = String(name || "Walk-in Customer")
    .trim()
    .toLowerCase();
  const cleanPhone = String(phone || "").trim();
  return `${cleanName}__${cleanPhone}`;
}

export const InvoiceHistoryUi: React.FC<InvoiceHistoryUiProps> = ({
  settings,
  invoices: externalInvoices,
  selectedWarehouseId = "ALL",
  onInvoicesChange,
}) => {
  const [localInvoices, setLocalInvoices] = useState<SavedInvoiceRecord[]>(() =>
    externalInvoices && externalInvoices.length > 0
      ? externalInvoices
      : loadPersistedInvoices()
  );

  useEffect(() => {
    if (externalInvoices) {
      setLocalInvoices(externalInvoices);
    }
  }, [externalInvoices]);

  const invoices = externalInvoices ?? localInvoices;
  const locked = isPaidServiceLocked(settings);
  const currencySymbol = settings.billing?.currencySymbol || "Rs.";
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState<string>("");
  const [paymentModeFilter, setPaymentModeFilter] = useState<
    "ALL" | PaymentModeKey
  >("ALL");
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string>("ALL");
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] =
    useState<SavedInvoiceRecord | null>(null);
  const [pendingDeleteInvoice, setPendingDeleteInvoice] =
    useState<SavedInvoiceRecord | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3200);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (locked) return;
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (
        e.key === "/" &&
        !isTypingField &&
        !previewInvoice &&
        !pendingDeleteInvoice
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [locked, previewInvoice, pendingDeleteInvoice]);

  const warehouseNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const wh of settings.warehouses || []) {
      map[wh.id] = wh.name || wh.code || wh.id;
    }
    return map;
  }, [settings.warehouses]);

  const commitInvoices = (next: SavedInvoiceRecord[]) => {
    if (!externalInvoices) {
      setLocalInvoices(next);
    }
    persistInvoices(next);
    onInvoicesChange?.(next);
  };

  const customerLeaderboard = useMemo<CustomerProfitStat[]>(() => {
    const scoped =
      selectedWarehouseId && selectedWarehouseId !== "ALL"
        ? invoices.filter((inv) => inv.warehouseId === selectedWarehouseId)
        : invoices;

    const map = new Map<string, CustomerProfitStat>();

    for (const inv of scoped) {
      const name = (inv.customerName || "Walk-in Customer").trim();
      const phone = (inv.customerPhone || "").trim();
      const key = buildCustomerKey(name, phone);
      const amount = Number(inv.totals?.grandTotal || 0);
      const profit = estimateInvoiceProfit(inv);
      const units = (inv.items || []).reduce(
        (acc, line) => acc + Number(line.qty || 0),
        0
      );

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          customerName: name,
          customerPhone: phone,
          invoiceCount: 1,
          totalAmount: round2(amount),
          totalProfit: round2(profit),
          totalUnits: round2(units),
          marginPct: 0,
          lastInvoiceIso: inv.dateIso || "",
        });
      } else {
        existing.invoiceCount += 1;
        existing.totalAmount = round2(existing.totalAmount + amount);
        existing.totalProfit = round2(existing.totalProfit + profit);
        existing.totalUnits = round2(existing.totalUnits + units);
        if (
          inv.dateIso &&
          (!existing.lastInvoiceIso ||
            new Date(inv.dateIso).getTime() >
              new Date(existing.lastInvoiceIso).getTime())
        ) {
          existing.lastInvoiceIso = inv.dateIso;
        }
      }
    }

    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        marginPct:
          entry.totalAmount > 0
            ? round2((entry.totalProfit / entry.totalAmount) * 100)
            : 0,
      }))
      .sort((a, b) => {
        if (b.totalProfit !== a.totalProfit) return b.totalProfit - a.totalProfit;
        return b.totalAmount - a.totalAmount;
      });
  }, [invoices, selectedWarehouseId]);

  const activeCustomerStat = useMemo(() => {
    if (selectedCustomerKey !== "ALL") {
      return (
        customerLeaderboard.find((c) => c.key === selectedCustomerKey) || null
      );
    }

    const q = search.trim().toLowerCase();
    if (!q) return null;

    const matches = customerLeaderboard.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) ||
        c.customerPhone.toLowerCase().includes(q)
    );
    return matches.length === 1 ? matches[0] : null;
  }, [customerLeaderboard, selectedCustomerKey, search]);

  const filteredInvoices = useMemo(() => {
    const base = filterInvoices(invoices, {
      search,
      paymentMode: paymentModeFilter,
      warehouseId: selectedWarehouseId,
    });

    if (selectedCustomerKey === "ALL") return base;

    return base.filter((inv) => {
      const k = buildCustomerKey(inv.customerName, inv.customerPhone);
      return k === selectedCustomerKey;
    });
  }, [
    invoices,
    search,
    paymentModeFilter,
    selectedWarehouseId,
    selectedCustomerKey,
  ]);

  const summary = useMemo(
    () => calculateInvoiceHistorySummary(filteredInvoices),
    [filteredInvoices]
  );

  const totalFilteredProfit = useMemo(
    () =>
      round2(
        filteredInvoices.reduce((acc, inv) => acc + estimateInvoiceProfit(inv), 0)
      ),
    [filteredInvoices]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    paymentModeFilter !== "ALL" ||
    selectedCustomerKey !== "ALL";

  const handleResetFilters = () => {
    setSearch("");
    setPaymentModeFilter("ALL");
    setSelectedCustomerKey("ALL");
    searchInputRef.current?.focus();
  };

  const handleSelectCustomer = (customer: CustomerProfitStat) => {
    if (selectedCustomerKey === customer.key) {
      setSelectedCustomerKey("ALL");
    } else {
      setSelectedCustomerKey(customer.key);
    }
  };

  const blockIfLocked = (actionLabel: string) => {
    if (!locked) return false;
    setFeedback({
      type: "error",
      message:
        settings.paidService?.expiredBlockMessage ||
        `Paid service is locked. Renew subscription to ${actionLabel}.`,
    });
    return true;
  };

  const handleConfirmDelete = () => {
    if (!pendingDeleteInvoice) return;
    if (blockIfLocked("delete invoices")) return;

    const target = pendingDeleteInvoice;
    const next = deleteInvoiceById(invoices, target.id);
    commitInvoices(next);
    if (previewInvoice?.id === target.id) {
      setPreviewInvoice(null);
    }
    if (selectedRowId === target.id) {
      setSelectedRowId(null);
    }
    setPendingDeleteInvoice(null);
    setFeedback({
      type: "success",
      message: `Invoice #${target.invoiceNumber} removed from history.`,
    });
  };

  const handlePrintInvoice = (inv: SavedInvoiceRecord) => {
    if (blockIfLocked("print invoices")) return;
    setSelectedRowId(inv.id);
    setPreviewInvoice(inv);
    if (typeof window !== "undefined") {
      setTimeout(() => {
        window.print();
      }, 120);
    }
  };

  const activeWarehouseLabel =
    selectedWarehouseId === "ALL"
      ? "All Warehouses"
      : warehouseNameMap[selectedWarehouseId] || selectedWarehouseId;

  const topCustomer = customerLeaderboard[0] || null;

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-2.5 overflow-hidden select-none"
    >
      {/* Lock Banner */}
      {locked && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium shrink-0"
        >
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Invoice history actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: `1px solid ${
              feedback.type === "error"
                ? "var(--sbt-danger)"
                : "var(--sbt-primary)"
            }`,
            color:
              feedback.type === "error"
                ? "var(--sbt-danger)"
                : "var(--sbt-text-main)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium shrink-0"
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2
                style={{ color: "var(--sbt-primary)" }}
                className="h-4 w-4 shrink-0"
              />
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

      {/* Unified Workspace Shell: Header + Metrics + Filter Bar */}
      <div style={SURFACE_STYLE} className="overflow-hidden shrink-0">
        {/* Top Title & Quick Context Row */}
        <div
          style={{ borderBottom: "1px solid var(--sbt-border)" }}
          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-sm font-bold tracking-tight truncate">
              Invoice History & Customer Profit
            </h1>
            <span
              style={TAG_STYLE}
              className="px-2 py-0.5 text-[10px] font-semibold"
            >
              {activeWarehouseLabel}
            </span>
            {topCustomer && (
              <button
                type="button"
                onClick={() => handleSelectCustomer(topCustomer)}
                style={TAG_STYLE}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-semibold cursor-pointer hover:opacity-85"
              >
                <Award
                  style={{ color: "var(--sbt-primary)" }}
                  className="h-3 w-3 shrink-0"
                />
                <span>Top Profit: {topCustomer.customerName}</span>
                <span
                  style={{ color: "var(--sbt-primary)" }}
                  className="font-bold tabular-nums"
                >
                  {currencySymbol} {topCustomer.totalProfit.toLocaleString()}
                </span>
              </button>
            )}
          </div>

          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] font-medium tabular-nums"
          >
            {filteredInvoices.length} of {invoices.length} invoices
          </div>
        </div>

        {/* Clean Horizontal KPI Metrics Row */}
        <div
          style={{ borderBottom: "1px solid var(--sbt-border)" }}
          className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x"
        >
          <div
            style={{ borderColor: "var(--sbt-border)" }}
            className="px-4 py-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Billed Amount
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {currencySymbol} {summary.totalSalesAmount.toLocaleString()}
              </div>
            </div>
            <Coins
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-4 w-4 shrink-0"
            />
          </div>

          <div
            style={{ borderColor: "var(--sbt-border)" }}
            className="px-4 py-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Realized Profit
              </div>
              <div
                style={{
                  color:
                    totalFilteredProfit >= 0
                      ? "var(--sbt-primary)"
                      : "var(--sbt-danger)",
                }}
                className="mt-0.5 text-base font-bold tabular-nums"
              >
                {currencySymbol} {totalFilteredProfit.toLocaleString()}
              </div>
            </div>
            <TrendingUp
              style={{ color: "var(--sbt-primary)" }}
              className="h-4 w-4 shrink-0"
            />
          </div>

          <div
            style={{ borderColor: "var(--sbt-border)" }}
            className="px-4 py-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Invoices
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {summary.totalInvoices.toLocaleString()}
              </div>
            </div>
            <ReceiptText
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-4 w-4 shrink-0"
            />
          </div>

          <div
            style={{ borderColor: "var(--sbt-border)" }}
            className="px-4 py-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Units Sold
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {summary.totalUnitsSold.toLocaleString()}
              </div>
            </div>
            <Package
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-4 w-4 shrink-0"
            />
          </div>

          <div
            style={{ borderColor: "var(--sbt-border)" }}
            className="col-span-2 lg:col-span-1 px-4 py-2.5 flex items-center justify-between gap-2"
          >
            <div>
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-[10px] font-semibold uppercase tracking-wider"
              >
                Tax & Charges
              </div>
              <div className="mt-0.5 text-base font-bold tabular-nums">
                {currencySymbol} {summary.totalTaxAndCharges.toLocaleString()}
              </div>
            </div>
            <FileText
              style={{ color: "var(--sbt-text-muted)" }}
              className="h-4 w-4 shrink-0"
            />
          </div>
        </div>

        {/* Inline Search & Payment Filter Bar */}
        <div className="px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-[210px] max-w-md">
              <Search
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search saved invoices or customer"
                placeholder="Search customer, phone, invoice #, or item..."
                value={search}
                disabled={locked}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && search) {
                    setSearch("");
                  }
                }}
                style={{
                  backgroundColor: "var(--sbt-input-bg)",
                  color: "var(--sbt-text-main)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="w-full h-8 pl-8 pr-8 text-xs outline-none disabled:opacity-50"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    searchInputRef.current?.focus();
                  }}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Filter
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-3.5 w-3.5 hidden sm:block shrink-0"
              />
              <div className="w-full sm:w-44 [&>div]:w-full [&_select]:w-full [&_select]:h-8 [&_select]:py-0 [&_select]:text-xs">
                <SelectInput
                  aria-label="Payment mode filter"
                  value={paymentModeFilter}
                  disabled={locked}
                  onChange={(e) =>
                    setPaymentModeFilter(
                      e.target.value as "ALL" | PaymentModeKey
                    )
                  }
                  options={[
                    { value: "ALL", label: "All Payment Modes" },
                    { value: "cash", label: "Cash" },
                    { value: "bankTransfer", label: "Bank Transfer" },
                    { value: "cheque", label: "Cheque" },
                    { value: "mobileWallet", label: "Mobile Wallet" },
                    { value: "creditAccount", label: "Credit / Khata" },
                  ]}
                />
              </div>
            </div>

            {hasActiveFilters && (
              <ActionButton
                variant="secondary"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={handleResetFilters}
              >
                Reset
              </ActionButton>
            )}
          </div>

          {customerLeaderboard.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              {customerLeaderboard.slice(0, 3).map((cust, idx) => {
                const active = selectedCustomerKey === cust.key;
                return (
                  <button
                    key={cust.key}
                    type="button"
                    onClick={() => handleSelectCustomer(cust)}
                    style={{
                      ...TAG_STYLE,
                      borderColor: active
                        ? "var(--sbt-primary)"
                        : "var(--sbt-border)",
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] shrink-0 cursor-pointer hover:opacity-85"
                  >
                    <span className="font-bold">#{idx + 1}</span>
                    <span className="font-medium truncate max-w-[100px]">
                      {cust.customerName}
                    </span>
                    <span
                      style={{ color: "var(--sbt-primary)" }}
                      className="font-semibold tabular-nums"
                    >
                      {currencySymbol} {cust.totalProfit.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Customer All-Time Summary Strip (Shown when Customer is Searched or Selected) */}
      {activeCustomerStat && (
        <div
          style={SURFACE_STYLE}
          className="px-4 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <UserCheck
              style={{ color: "var(--sbt-primary)" }}
              className="h-4 w-4 shrink-0"
            />
            <div className="min-w-0">
              <span className="text-xs font-bold">
                {activeCustomerStat.customerName}
              </span>
              {activeCustomerStat.customerPhone && (
                <span
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="ml-2 text-[11px] font-mono"
                >
                  {activeCustomerStat.customerPhone}
                </span>
              )}
              <span
                style={{ color: "var(--sbt-text-muted)" }}
                className="ml-2 text-[11px]"
              >
                · Margin {activeCustomerStat.marginPct}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <div>
              <span style={{ color: "var(--sbt-text-muted)" }}>
                All-Time Invoices:{" "}
              </span>
              <span className="font-bold">
                {activeCustomerStat.invoiceCount.toLocaleString()}
              </span>
            </div>
            <div>
              <span style={{ color: "var(--sbt-text-muted)" }}>
                All-Time Total:{" "}
              </span>
              <span className="font-bold">
                {currencySymbol}{" "}
                {activeCustomerStat.totalAmount.toLocaleString()}
              </span>
            </div>
            <div>
              <span style={{ color: "var(--sbt-text-muted)" }}>
                All-Time Profit:{" "}
              </span>
              <span
                style={{
                  color:
                    activeCustomerStat.totalProfit >= 0
                      ? "var(--sbt-primary)"
                      : "var(--sbt-danger)",
                }}
                className="font-bold"
              >
                {currencySymbol}{" "}
                {activeCustomerStat.totalProfit.toLocaleString()}
              </span>
            </div>
            {selectedCustomerKey !== "ALL" && (
              <button
                type="button"
                onClick={() => setSelectedCustomerKey("ALL")}
                className="text-[11px] underline cursor-pointer"
              >
                Show All
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Ledger Table */}
      <div
        style={SURFACE_STYLE}
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-auto">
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
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
                  Invoice #
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
                  Date
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider">
                  Customer
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
                  Warehouse
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap">
                  Payment
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider text-right whitespace-nowrap">
                  Items
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider text-right whitespace-nowrap">
                  Total
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider text-right whitespace-nowrap">
                  Profit
                </th>
                <th className="py-2.5 px-4 text-[10px] font-semibold uppercase tracking-wider text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="h-64 px-4 py-12 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center justify-center gap-2">
                      <ReceiptText
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="h-6 w-6 opacity-75"
                      />
                      <div className="text-xs font-semibold">
                        {hasActiveFilters
                          ? "No matching invoices found"
                          : "No saved invoices found"}
                      </div>
                      <p
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[11px] leading-relaxed"
                      >
                        {hasActiveFilters
                          ? "Try clearing your search or changing the payment filter."
                          : "Invoices created in New Invoice will appear here with all-time customer totals and profit."}
                      </p>
                      {hasActiveFilters && (
                        <div className="pt-1">
                          <ActionButton
                            variant="secondary"
                            icon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={handleResetFilters}
                          >
                            Reset Filters
                          </ActionButton>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const isSelected = selectedRowId === inv.id;
                  const cKey = buildCustomerKey(
                    inv.customerName,
                    inv.customerPhone
                  );
                  const cStat = customerLeaderboard.find((c) => c.key === cKey);
                  const rowProfit = estimateInvoiceProfit(inv);

                  return (
                    <tr
                      key={inv.id}
                      tabIndex={locked ? -1 : 0}
                      onClick={() => {
                        if (locked) return;
                        setSelectedRowId(inv.id);
                        setPreviewInvoice(inv);
                      }}
                      onKeyDown={(e) => {
                        if (!locked && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          setSelectedRowId(inv.id);
                          setPreviewInvoice(inv);
                        }
                      }}
                      style={{
                        borderBottom: "1px solid var(--sbt-border)",
                        backgroundColor: isSelected
                          ? "var(--sbt-subtle-bg)"
                          : "transparent",
                      }}
                      className="hover:opacity-95 focus:outline-none cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono font-bold whitespace-nowrap">
                        #{inv.invoiceNumber}
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-2.5 px-4 text-[11px] tabular-nums whitespace-nowrap"
                      >
                        {formatInvoiceDate(inv.dateIso)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {inv.customerName || "Walk-in Customer"}
                          </span>
                          {cStat && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectCustomer(cStat);
                              }}
                              style={TAG_STYLE}
                              className="px-1.5 py-0.2 text-[10px] font-medium tabular-nums cursor-pointer hover:opacity-85"
                            >
                              {cStat.invoiceCount} inv · {currencySymbol}{" "}
                              {cStat.totalAmount.toLocaleString()}
                            </button>
                          )}
                        </div>
                        {inv.customerPhone && (
                          <div
                            style={{ color: "var(--sbt-text-muted)" }}
                            className="text-[11px] tabular-nums"
                          >
                            {inv.customerPhone}
                          </div>
                        )}
                      </td>
                      <td
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="py-2.5 px-4 whitespace-nowrap"
                      >
                        {warehouseNameMap[inv.warehouseId] || inv.warehouseId}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          style={TAG_STYLE}
                          className="px-2 py-0.5 text-[11px] font-medium"
                        >
                          {formatPaymentModeLabel(inv.paymentMode)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums whitespace-nowrap">
                        {(inv.items || []).length}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold tabular-nums whitespace-nowrap">
                        {currencySymbol}{" "}
                        {(inv.totals?.grandTotal || 0).toLocaleString()}
                      </td>
                      <td
                        style={{
                          color:
                            rowProfit >= 0
                              ? "var(--sbt-primary)"
                              : "var(--sbt-danger)",
                        }}
                        className="py-2.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap"
                      >
                        {currencySymbol} {rowProfit.toLocaleString()}
                      </td>
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="py-2.5 px-4 text-right whitespace-nowrap"
                      >
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setSelectedRowId(inv.id);
                              setPreviewInvoice(inv);
                            }}
                            style={{ color: "var(--sbt-primary)" }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handlePrintInvoice(inv)}
                            style={{ color: "var(--sbt-text-main)" }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Print</span>
                          </button>

                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => setPendingDeleteInvoice(inv)}
                            style={{ color: "var(--sbt-danger)" }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline disabled:opacity-40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div
          style={{
            borderTop: "1px solid var(--sbt-border)",
            color: "var(--sbt-text-muted)",
          }}
          className="px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
        >
          <span>Click any row to view invoice items</span>
          <span className="tabular-nums">
            / Search · Esc Clear · Ctrl+P Print
          </span>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ModalDialog
        open={Boolean(pendingDeleteInvoice)}
        onClose={() => setPendingDeleteInvoice(null)}
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setPendingDeleteInvoice(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={locked}
              onClick={handleConfirmDelete}
              style={{
                backgroundColor: "var(--sbt-danger)",
                color: "#ffffff",
              }}
            >
              Delete
            </ActionButton>
          </div>
        }
      >
        {pendingDeleteInvoice && (
          <div className="space-y-2 text-xs">
            <div className="text-sm font-bold">
              Delete Invoice #{pendingDeleteInvoice.invoiceNumber}?
            </div>
            <p style={{ color: "var(--sbt-text-muted)" }}>
              Remove invoice for{" "}
              <span
                style={{ color: "var(--sbt-text-main)" }}
                className="font-semibold"
              >
                {pendingDeleteInvoice.customerName}
              </span>{" "}
              from saved invoice history?
            </p>
          </div>
        )}
      </ModalDialog>

      {/* Invoice Detail / Print Modal */}
      <ModalDialog
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        maxWidthClass="max-w-2xl"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              disabled={locked}
              icon={<Printer className="h-3.5 w-3.5" />}
              onClick={() => {
                if (!locked && typeof window !== "undefined") {
                  window.print();
                }
              }}
            >
              Print
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={() => setPreviewInvoice(null)}
            >
              Close
            </ActionButton>
          </div>
        }
      >
        {previewInvoice && (
          <div className="space-y-3 text-xs">
            <div
              style={{ borderColor: "var(--sbt-border)" }}
              className="flex flex-wrap items-start justify-between gap-2 border-b pb-2"
            >
              <div>
                <div className="text-sm font-bold">
                  {settings.company?.name || "Saifi Butt Traders"}
                </div>
                {settings.company?.tagline && (
                  <div
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-[11px]"
                  >
                    {settings.company.tagline}
                  </div>
                )}
              </div>
              <div className="text-right font-mono">
                <div className="font-bold">#{previewInvoice.invoiceNumber}</div>
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[11px]"
                >
                  {formatInvoiceDate(previewInvoice.dateIso)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 text-[11px]">
              <div>
                <span style={{ color: "var(--sbt-text-muted)" }}>
                  Customer:{" "}
                </span>
                <span className="font-semibold">
                  {previewInvoice.customerName}
                </span>
                {previewInvoice.customerPhone
                  ? ` (${previewInvoice.customerPhone})`
                  : ""}
              </div>
              <div>
                <span style={{ color: "var(--sbt-text-muted)" }}>
                  Payment:{" "}
                </span>
                <span className="font-semibold">
                  {formatPaymentModeLabel(previewInvoice.paymentMode)}
                </span>
              </div>
            </div>

            <div
              style={{ borderColor: "var(--sbt-border)" }}
              className="max-h-52 overflow-auto border rounded"
            >
              <table className="w-full text-left border-collapse text-xs">
                <thead style={{ backgroundColor: "var(--sbt-subtle-bg)" }}>
                  <tr>
                    <th className="py-1.5 px-2.5">Item</th>
                    <th className="py-1.5 px-2.5 text-center">اردو</th>
                    <th className="py-1.5 px-2.5 text-right">Qty</th>
                    <th className="py-1.5 px-2.5 text-right">Rate</th>
                    <th className="py-1.5 px-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(previewInvoice.items || []).map((line) => (
                    <tr
                      key={line.id}
                      style={{ borderTop: "1px solid var(--sbt-border)" }}
                    >
                      <td className="py-1.5 px-2.5">{line.name}</td>
                      <td
                        dir="rtl"
                        className="font-urdu py-1.5 px-2.5 text-center text-sm font-bold"
                      >
                        {line.urduName || "—"}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {line.qty}
                      </td>
                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                        {line.unitPrice.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                        {line.lineTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs font-bold">
              <span>Net Total</span>
              <span className="tabular-nums">
                {currencySymbol}{" "}
                {(previewInvoice.totals?.grandTotal || 0).toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};