"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Filter,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  addLedgerEntryToSupplier,
  buildSupplierStatementCsv,
  buildSupplierStatementRows,
  calculateSupplierAccountTotals,
  calculateSupplierLedgerSummary,
  createSupplierAccount,
  deleteLedgerEntryFromSupplier,
  deleteSupplierAccountById,
  filterSupplierAccounts,
  formatLedgerMoney,
  formatLedgerShortDate,
  getSupplierBalance,
  getTodayDateInputValue,
  hasDuplicateSupplierEntry,
  loadPersistedSupplierLedger,
  paginateSupplierList,
  persistSupplierLedger,
  previewSupplierVoucherOutcome,
  resolveDefaultPaymentMode,
  resolveDefaultWarehouseId,
  resolveSupplierPaymentModes,
  roundLedgerAmount,
  safeFiniteNumber,
  SUPPLIER_PAGE_SIZE,
  SupplierBalanceFilterMode,
  SupplierLedgerAccount,
  SupplierStatementPageSize,
  SupplierStatementSortOrder,
  SupplierStatementTypeFilter,
  sumSupplierStatementRows,
  toDateInputValue,
  toEntryIsoDate,
  updateLedgerEntryInSupplier,
  updateSupplierAccountById,
} from "./SupplierLedger.logic";

interface SupplierLedgerUiProps {
  settings: ErpSettingsState;
  accounts?: SupplierLedgerAccount[];
  selectedWarehouseId?: string;
  onAccountsChange?: (nextAccounts: SupplierLedgerAccount[]) => void;
}

export const SupplierLedgerUi: React.FC<SupplierLedgerUiProps> = ({
  settings,
  accounts: externalAccounts,
  selectedWarehouseId = "ALL",
  onAccountsChange,
}) => {
  const [localAccounts, setLocalAccounts] = useState<SupplierLedgerAccount[]>(
    () =>
      externalAccounts !== undefined
        ? externalAccounts
        : loadPersistedSupplierLedger(settings)
  );

  const accounts = externalAccounts !== undefined ? externalAccounts : localAccounts;
  const locked = isPaidServiceLocked(settings);
  const currencySymbol = settings?.billing?.currencySymbol?.trim() || "Rs.";

  const paymentModeOptions = useMemo(
    () => resolveSupplierPaymentModes(settings),
    [settings]
  );

  const defaultPaymentMode = useMemo(
    () => resolveDefaultPaymentMode(settings),
    [settings]
  );

  const activeWarehouses = useMemo(
    () =>
      (Array.isArray(settings?.warehouses) ? settings.warehouses : []).filter(
        (w) => w && w.isActive !== false
      ),
    [settings?.warehouses]
  );

  const defaultWhId = resolveDefaultWarehouseId(
    settings?.warehouses,
    selectedWarehouseId
  );

  const [search, setSearch] = useState("");
  const [balanceFilter, setBalanceFilter] =
    useState<SupplierBalanceFilterMode>("ALL");
  const [supplierPage, setSupplierPage] = useState(1);
  const [selectedSupplierId, setSelectedSupplierId] = useState(
    accounts[0]?.id || ""
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(
    null
  );
  const [suppName, setSuppName] = useState("");
  const [suppUrduName, setSuppUrduName] = useState("");
  const [suppPhone, setSuppPhone] = useState("");
  const [suppCity, setSuppCity] = useState("");
  const [suppOpening, setSuppOpening] = useState("");
  const [suppWhId, setSuppWhId] = useState(defaultWhId);

  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [entryType, setEntryType] = useState<"debit" | "credit">("debit");
  const [entryDate, setEntryDate] = useState(() => getTodayDateInputValue());
  const [entryAmount, setEntryAmount] = useState("");
  const [entryPaymentMode, setEntryPaymentMode] =
    useState<PaymentModeKey>(defaultPaymentMode);
  const [entryReference, setEntryReference] = useState("");
  const [entryNote, setEntryNote] = useState("");
  const [confirmOverPayment, setConfirmOverPayment] = useState(false);
  const [confirmDuplicateEntry, setConfirmDuplicateEntry] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryType, setEditEntryType] = useState<"debit" | "credit">(
    "debit"
  );
  const [editEntryDate, setEditEntryDate] = useState("");
  const [editEntryAmount, setEditEntryAmount] = useState("");
  const [editEntryMode, setEditEntryMode] =
    useState<PaymentModeKey>(defaultPaymentMode);
  const [editEntryRef, setEditEntryRef] = useState("");
  const [editEntryNote, setEditEntryNote] = useState("");

  const [statementTypeFilter, setStatementTypeFilter] =
    useState<SupplierStatementTypeFilter>("ALL");
  const [statementSearch, setStatementSearch] = useState("");
  const [statementFromDate, setStatementFromDate] = useState("");
  const [statementToDate, setStatementToDate] = useState("");
  const [statementSortOrder, setStatementSortOrder] =
    useState<SupplierStatementSortOrder>("DESC");
  const [statementPageSize, setStatementPageSize] =
    useState<SupplierStatementPageSize>(25);
  const [statementPage, setStatementPage] = useState(1);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<
    string | null
  >(null);

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!editingSupplierId) setSuppWhId(defaultWhId);
  }, [defaultWhId, editingSupplierId]);

  useEffect(() => {
    const allowedKeys = new Set(paymentModeOptions.map((m) => m.key));
    if (!allowedKeys.has(entryPaymentMode)) {
      setEntryPaymentMode(defaultPaymentMode);
    }
    if (!allowedKeys.has(editEntryMode)) {
      setEditEntryMode(defaultPaymentMode);
    }
  }, [paymentModeOptions, defaultPaymentMode, entryPaymentMode, editEntryMode]);

  useEffect(() => {
    setSupplierPage(1);
  }, [search, balanceFilter, selectedWarehouseId]);

  useEffect(() => {
    if (accounts.length === 0) {
      if (selectedSupplierId) setSelectedSupplierId("");
      return;
    }
    const stillExists = accounts.some((a) => a.id === selectedSupplierId);
    if (!stillExists) {
      setSelectedSupplierId(accounts[0].id);
    }
  }, [accounts, selectedSupplierId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAddSupplier(false);
        setEditingSupplierId(null);
        setShowFiltersDrawer(false);
        setConfirmDeleteId(null);
        setConfirmDeleteEntryId(null);
        setConfirmOverPayment(false);
        setConfirmDuplicateEntry(false);
        setEditingEntryId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commitAccounts = (next: SupplierLedgerAccount[]) => {
    if (externalAccounts === undefined) setLocalAccounts(next);
    persistSupplierLedger(next, settings);
    onAccountsChange?.(next);
  };

  const blockIfLocked = (actionLabel: string) => {
    if (!locked) return false;
    const fallbackMsg =
      "Paid service is locked. Renew subscription to " + actionLabel + ".";
    setFeedback({
      type: "error",
      message: settings?.paidService?.expiredBlockMessage || fallbackMsg,
    });
    return true;
  };

  const summary = useMemo(
    () => calculateSupplierLedgerSummary(accounts, selectedWarehouseId),
    [accounts, selectedWarehouseId]
  );

  const filteredAccounts = useMemo(
    () =>
      filterSupplierAccounts(accounts, {
        search,
        selectedWarehouseId,
        balanceFilter,
      }),
    [accounts, search, selectedWarehouseId, balanceFilter]
  );

  const paginatedSuppliers = useMemo(
    () =>
      paginateSupplierList(filteredAccounts, supplierPage, SUPPLIER_PAGE_SIZE),
    [filteredAccounts, supplierPage]
  );

  const activeAccount = useMemo(
    () =>
      filteredAccounts.find((a) => a.id === selectedSupplierId) ||
      accounts.find((a) => a.id === selectedSupplierId) ||
      filteredAccounts[0] ||
      null,
    [filteredAccounts, accounts, selectedSupplierId]
  );

  useEffect(() => {
    setStatementPage(1);
    setConfirmDeleteId(null);
    setConfirmDeleteEntryId(null);
    setConfirmOverPayment(false);
    setConfirmDuplicateEntry(false);
    setEditingEntryId(null);
  }, [
    activeAccount?.id,
    statementPageSize,
    statementTypeFilter,
    statementSearch,
    statementFromDate,
    statementToDate,
    statementSortOrder,
  ]);

  useEffect(() => {
    setConfirmOverPayment(false);
    setConfirmDuplicateEntry(false);
  }, [entryAmount, entryType, entryDate, entryReference]);

  const accountStatementSummary = useMemo(
    () => calculateSupplierAccountTotals(activeAccount),
    [activeAccount]
  );

  const entriesWithRunningBalance = useMemo(
    () =>
      buildSupplierStatementRows(activeAccount, {
        typeFilter: statementTypeFilter,
        search: statementSearch,
        fromDate: statementFromDate,
        toDate: statementToDate,
        sortOrder: statementSortOrder,
      }),
    [
      activeAccount,
      statementTypeFilter,
      statementSearch,
      statementFromDate,
      statementToDate,
      statementSortOrder,
    ]
  );

  const filteredStatementTotals = useMemo(
    () => sumSupplierStatementRows(entriesWithRunningBalance),
    [entriesWithRunningBalance]
  );

  const paginatedStatement = useMemo(
    () =>
      paginateSupplierList(
        entriesWithRunningBalance,
        statementPage,
        statementPageSize
      ),
    [entriesWithRunningBalance, statementPage, statementPageSize]
  );

  const activeBalance = activeAccount
    ? roundLedgerAmount(getSupplierBalance(activeAccount))
    : 0;

  const voucherPreview = previewSupplierVoucherOutcome({
    currentBalance: activeBalance,
    entryType,
    amountInput: entryAmount,
  });

  const isPotentialDuplicate = useMemo(
    () =>
      voucherPreview.hasValidAmount &&
      hasDuplicateSupplierEntry(activeAccount, {
        type: entryType,
        amount: voucherPreview.parsedAmount,
        dateIso: toEntryIsoDate(entryDate),
        reference: entryReference,
      }),
    [
      activeAccount,
      entryType,
      voucherPreview.hasValidAmount,
      voucherPreview.parsedAmount,
      entryDate,
      entryReference,
    ]
  );

  const projectedStatusLabel =
    voucherPreview.projectedBalance > 0
      ? "Payable"
      : voucherPreview.projectedBalance < 0
      ? "Advance"
      : "Settled";

  const hasStatementFilters =
    statementTypeFilter !== "ALL" ||
    statementSearch.trim().length > 0 ||
    Boolean(statementFromDate) ||
    Boolean(statementToDate);

  const handleSelectSupplier = (id: string) => {
    setSelectedSupplierId(id);
    setStatementPage(1);
    setConfirmDeleteId(null);
    setConfirmDeleteEntryId(null);
    setEditingEntryId(null);
  };

  const handleResetFilters = () => {
    setSearch("");
    setBalanceFilter("ALL");
    setSupplierPage(1);
  };

  const handleResetStatementFilters = () => {
    setStatementTypeFilter("ALL");
    setStatementSearch("");
    setStatementFromDate("");
    setStatementToDate("");
    setStatementPage(1);
  };

  const handleExportCsv = () => {
    if (!activeAccount) return;
    const csv = buildSupplierStatementCsv(
      activeAccount,
      entriesWithRunningBalance,
      currencySymbol
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeSlug =
      activeAccount.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "supplier";
    a.href = url;
    a.download = `${safeSlug}-ledger-${getTodayDateInputValue()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({
      type: "success",
      message: `Exported ${entriesWithRunningBalance.length} rows for "${activeAccount.name}".`,
    });
  };

  const openAddSupplierDrawer = () => {
    if (blockIfLocked("add suppliers")) return;
    setEditingSupplierId(null);
    setSuppName("");
    setSuppUrduName("");
    setSuppPhone("");
    setSuppCity("");
    setSuppOpening("");
    setSuppWhId(defaultWhId);
    setShowAddSupplier(true);
  };

  const openEditSupplierDrawer = (acc: SupplierLedgerAccount) => {
    if (blockIfLocked("edit supplier accounts")) return;
    setEditingSupplierId(acc.id);
    setSuppName(acc.name || "");
    setSuppUrduName(acc.urduName || "");
    setSuppPhone(acc.phone || "");
    setSuppCity(acc.city || "");
    setSuppOpening(String(safeFiniteNumber(acc.openingBalance, 0)));
    setSuppWhId(acc.warehouseId || defaultWhId);
    setShowAddSupplier(true);
  };

  const handleSaveSupplierForm = () => {
    if (
      blockIfLocked(editingSupplierId ? "edit suppliers" : "add suppliers")
    ) {
      return;
    }

    if (editingSupplierId) {
      const updated = updateSupplierAccountById(accounts, {
        supplierId: editingSupplierId,
        name: suppName,
        urduName: suppUrduName,
        phone: suppPhone,
        city: suppCity,
        warehouseId: suppWhId || defaultWhId,
        openingBalance: suppOpening,
      });

      if (!updated.ok || !updated.nextAccounts) {
        setFeedback({
          type: "error",
          message: updated.error || "Could not update supplier.",
        });
        return;
      }

      commitAccounts(updated.nextAccounts);
      setEditingSupplierId(null);
      setShowAddSupplier(false);
      setFeedback({
        type: "success",
        message: 'Supplier "' + suppName.trim() + '" updated.',
      });
      return;
    }

    const created = createSupplierAccount({
      name: suppName,
      urduName: suppUrduName,
      phone: suppPhone,
      city: suppCity,
      warehouseId: suppWhId || defaultWhId,
      openingBalance: suppOpening,
    });

    if (!created.ok || !created.account) {
      setFeedback({
        type: "error",
        message: created.error || "Could not create supplier.",
      });
      return;
    }

    commitAccounts([created.account, ...accounts]);
    setSelectedSupplierId(created.account.id);
    setSuppName("");
    setSuppUrduName("");
    setSuppPhone("");
    setSuppCity("");
    setSuppOpening("");
    setShowAddSupplier(false);
    setSupplierPage(1);
    setStatementPage(1);
    setFeedback({
      type: "success",
      message: 'Supplier "' + created.account.name + '" added to ledger.',
    });
  };

  const handleSettleFullBalance = () => {
    if (activeBalance <= 0) return;
    setEntryType("debit");
    setEntryAmount(String(activeBalance));
    setConfirmOverPayment(false);
    setConfirmDuplicateEntry(false);
    amountInputRef.current?.focus();
  };

  const handleRecordEntry = () => {
    if (isRecording) return;
    if (blockIfLocked("record supplier ledger entries")) return;

    if (!voucherPreview.hasValidAmount) {
      setFeedback({
        type: "error",
        message: "Please enter a valid amount greater than 0.",
      });
      return;
    }

    if (voucherPreview.isOverPayment && !confirmOverPayment) {
      setConfirmOverPayment(true);
      const formattedAmt = formatLedgerMoney(
        voucherPreview.parsedAmount,
        currencySymbol
      );
      const formattedBal = formatLedgerMoney(activeBalance, currencySymbol);
      setFeedback({
        type: "error",
        message:
          "Payment (" +
          formattedAmt +
          ") exceeds current payable (" +
          formattedBal +
          '). Click "Confirm" to post advance payment.',
      });
      return;
    }

    if (isPotentialDuplicate && !confirmDuplicateEntry) {
      setConfirmDuplicateEntry(true);
      setFeedback({
        type: "error",
        message:
          'Similar entry already exists for this date & amount. Click "Confirm" to save anyway.',
      });
      return;
    }

    setIsRecording(true);
    try {
      const targetId = activeAccount?.id || selectedSupplierId;
      const res = addLedgerEntryToSupplier(
        accounts,
        {
          supplierId: targetId,
          type: entryType,
          amount: voucherPreview.parsedAmount,
          paymentMode: entryPaymentMode,
          reference: entryReference,
          note: entryNote,
          dateIso: toEntryIsoDate(entryDate),
        },
        settings
      );

      if (!res.ok || !res.nextAccounts) {
        setFeedback({
          type: "error",
          message: res.error || "Could not save ledger entry.",
        });
        return;
      }

      commitAccounts(res.nextAccounts);
      setEntryAmount("");
      setEntryReference("");
      setEntryNote("");
      setConfirmOverPayment(false);
      setConfirmDuplicateEntry(false);
      setStatementPage(1);
      setFeedback({
        type: "success",
        message:
          entryType === "debit"
            ? "Payment made (Debit) recorded."
            : "Purchase / Payable (Credit) recorded.",
      });
      amountInputRef.current?.focus();
    } finally {
      setIsRecording(false);
    }
  };

  const startEditEntry = (entry: {
    id: string;
    type: "debit" | "credit";
    amount: number;
    paymentMode?: PaymentModeKey;
    reference?: string;
    note?: string;
    dateIso: string;
  }) => {
    if (blockIfLocked("edit supplier ledger entries")) return;
    setConfirmDeleteEntryId(null);
    setEditingEntryId(entry.id);
    setEditEntryType(entry.type);
    setEditEntryDate(toDateInputValue(entry.dateIso));
    setEditEntryAmount(String(roundLedgerAmount(entry.amount)));
    setEditEntryMode(entry.paymentMode || defaultPaymentMode);
    setEditEntryRef(entry.reference || "");
    setEditEntryNote(entry.note || "");
  };

  const handleSaveEditedEntry = () => {
    if (blockIfLocked("edit supplier ledger entries")) return;
    if (!activeAccount || !editingEntryId) return;

    const editedAmt = safeFiniteNumber(editEntryAmount, NaN);
    if (!Number.isFinite(editedAmt) || editedAmt <= 0) {
      setFeedback({
        type: "error",
        message: "Amount must be greater than 0.",
      });
      return;
    }

    const res = updateLedgerEntryInSupplier(
      accounts,
      activeAccount.id,
      {
        entryId: editingEntryId,
        type: editEntryType,
        amount: editedAmt,
        paymentMode: editEntryMode,
        reference: editEntryRef,
        note: editEntryNote,
        dateIso: toEntryIsoDate(editEntryDate),
      },
      settings
    );

    if (!res.ok || !res.nextAccounts) {
      setFeedback({
        type: "error",
        message: res.error || "Could not update entry.",
      });
      return;
    }

    commitAccounts(res.nextAccounts);
    setEditingEntryId(null);
    setFeedback({
      type: "success",
      message: "Statement entry updated and running balance recalculated.",
    });
  };

  const handleDeleteEntry = (entryId: string) => {
    if (blockIfLocked("remove supplier ledger entries")) return;
    if (!activeAccount) return;

    commitAccounts(
      deleteLedgerEntryFromSupplier(accounts, activeAccount.id, entryId)
    );
    setConfirmDeleteEntryId(null);
    if (editingEntryId === entryId) {
      setEditingEntryId(null);
    }
    setFeedback({
      type: "success",
      message: "Statement entry removed and balance recalculated.",
    });
  };

  const handleDeleteSupplier = (supplierId: string, name: string) => {
    if (blockIfLocked("delete supplier accounts")) return;
    const next = deleteSupplierAccountById(accounts, supplierId);
    commitAccounts(next);
    setConfirmDeleteId(null);
    if (editingSupplierId === supplierId) {
      setEditingSupplierId(null);
      setShowAddSupplier(false);
    }
    if (selectedSupplierId === supplierId) {
      setSelectedSupplierId(next[0]?.id || "");
    }
    setStatementPage(1);
    setFeedback({
      type: "success",
      message: 'Supplier "' + name + '" removed.',
    });
  };

  const controlBaseStyle: React.CSSProperties = {
    backgroundColor: "var(--sbt-input-bg)",
    color: "var(--sbt-text-main)",
    border: "1px solid var(--sbt-border)",
    borderRadius: "var(--sbt-input-radius)",
  };

  const selectClass =
    "w-full h-8 pl-2.5 pr-7 text-xs font-medium outline-none focus:border-cyan-400 cursor-pointer appearance-none disabled:opacity-50";

  const needsConfirmBadge =
    (voucherPreview.isOverPayment && !confirmOverPayment) ||
    (isPotentialDuplicate && !confirmDuplicateEntry);

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="supplier-ledger-ui h-full w-full flex flex-col gap-2.5 overflow-hidden select-text"
    >
      <style jsx global>{`
        .supplier-ledger-ui input[type="number"]::-webkit-inner-spin-button,
        .supplier-ledger-ui input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .supplier-ledger-ui input[type="number"] {
          -moz-appearance: textfield;
        }
        .sbt-ledger-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(56, 189, 248, 0.35) rgba(9, 15, 29, 0.7);
        }
        .sbt-ledger-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .sbt-ledger-scroll::-webkit-scrollbar-track {
          background: rgba(9, 15, 29, 0.75);
          border-radius: 9999px;
        }
        .sbt-ledger-scroll::-webkit-scrollbar-thumb {
          background: linear-gradient(
            180deg,
            rgba(34, 211, 238, 0.45) 0%,
            rgba(16, 185, 129, 0.35) 100%
          );
          border-radius: 9999px;
          border: 1px solid rgba(56, 189, 248, 0.25);
        }
      `}</style>

      {locked && (
        <div
          role="status"
          aria-live="polite"
          style={{
            backgroundColor: "rgba(239, 68, 68, 0.12)",
            border: "1px solid var(--sbt-danger)",
            color: "var(--sbt-danger)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {settings?.paidService?.expiredBlockMessage ||
              "Subscription expired. Supplier ledger actions are locked until renewal."}
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          style={{
            backgroundColor:
              feedback.type === "error"
                ? "rgba(239, 68, 68, 0.12)"
                : "rgba(16, 185, 129, 0.12)",
            border: `1px solid ${
              feedback.type === "error" ? "var(--sbt-danger)" : "#10b981"
            }`,
            color: feedback.type === "error" ? "var(--sbt-danger)" : "#10b981",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3.5 py-2 shadow-sm flex flex-col justify-between"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-cyan-400 to-sky-500" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2"
          >
            <span className="truncate">Suppliers</span>
            <Truck className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          </div>
          <div className="text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 text-slate-100 truncate">
            {summary.totalSuppliers.toLocaleString("en-PK")}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3.5 py-2 shadow-sm flex flex-col justify-between"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-amber-400 to-orange-500" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2"
          >
            <span className="truncate">Payable Balance</span>
            <Wallet className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          </div>
          <div
            title={formatLedgerMoney(summary.totalPayable, currencySymbol)}
            className="text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 text-amber-300 truncate"
          >
            {formatLedgerMoney(summary.totalPayable, currencySymbol)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3.5 py-2 shadow-sm flex flex-col justify-between"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 to-indigo-400" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2"
          >
            <span className="truncate">Total Credit (Bills)</span>
            <ArrowDownLeft className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          </div>
          <div
            title={formatLedgerMoney(summary.totalCredits, currencySymbol)}
            className="text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 text-slate-100 truncate"
          >
            {formatLedgerMoney(summary.totalCredits, currencySymbol)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="relative min-w-0 overflow-hidden px-3.5 py-2 shadow-sm flex flex-col justify-between"
        >
          <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-400 to-teal-300" />
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2"
          >
            <span className="truncate">Total Debit (Paid)</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          </div>
          <div
            title={formatLedgerMoney(summary.totalDebits, currencySymbol)}
            className="text-sm sm:text-base font-extrabold font-mono tabular-nums mt-1 text-emerald-300 truncate"
          >
            {formatLedgerMoney(summary.totalDebits, currencySymbol)}
          </div>
        </div>
      </div>

      {/* Add / Edit Supplier Drawer */}
      {showAddSupplier && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5 space-y-2 shrink-0 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-100">
              {editingSupplierId
                ? "Edit Supplier Account"
                : "New Supplier Account"}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowAddSupplier(false);
                setEditingSupplierId(null);
              }}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs hover:text-slate-100 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-center">
            <input
              type="text"
              placeholder="Supplier Name *"
              value={suppName}
              disabled={locked}
              onChange={(e) => setSuppName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveSupplierForm();
              }}
              style={controlBaseStyle}
              className="h-8 px-2.5 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
            />
            <input
              type="text"
              dir="rtl"
              placeholder="سپلائر کا اردو نام"
              value={suppUrduName}
              disabled={locked}
              onChange={(e) => setSuppUrduName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveSupplierForm();
              }}
              style={controlBaseStyle}
              className="font-urdu h-8 px-2.5 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
            />
            <input
              type="text"
              placeholder="Phone / WhatsApp"
              value={suppPhone}
              disabled={locked}
              onChange={(e) => setSuppPhone(e.target.value)}
              style={controlBaseStyle}
              className="h-8 px-2.5 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
            />
            <input
              type="text"
              placeholder="City"
              value={suppCity}
              disabled={locked}
              onChange={(e) => setSuppCity(e.target.value)}
              style={controlBaseStyle}
              className="h-8 px-2.5 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
            />
            <div className="relative">
              <select
                aria-label="Supplier Warehouse"
                value={suppWhId}
                disabled={locked}
                onChange={(e) => setSuppWhId(e.target.value)}
                style={controlBaseStyle}
                className={selectClass}
              >
                {activeWarehouses.length > 0 ? (
                  activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name || w.code}
                    </option>
                  ))
                ) : (
                  <option value="wh-w01">Main Warehouse</option>
                )}
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none right-2 top-1/2 -translate-y-1/2 absolute" />
            </div>
            <div className="flex gap-1.5">
              <input
                type="number"
                inputMode="decimal"
                placeholder="Opening Bal"
                value={suppOpening}
                disabled={locked}
                onChange={(e) => setSuppOpening(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveSupplierForm();
                }}
                style={controlBaseStyle}
                className="w-full h-8 px-2 text-xs font-mono tabular-nums outline-none focus:border-cyan-400 disabled:opacity-50"
              />
              <ActionButton
                variant="primary"
                disabled={locked}
                onClick={handleSaveSupplierForm}
                className="h-8 px-3 text-xs shrink-0"
              >
                {editingSupplierId ? "Update" : "Save"}
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Main Split View */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-y-auto lg:overflow-hidden">
        {/* Left: Suppliers Directory */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-4 min-h-[260px] lg:h-full lg:min-h-0 flex flex-col overflow-hidden shadow-sm"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="p-2.5 space-y-2 shrink-0"
          >
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-[100px]">
                <Search
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  aria-label="Search supplier, phone, or city"
                  placeholder="Search supplier..."
                  value={search}
                  disabled={locked}
                  onChange={(e) => setSearch(e.target.value)}
                  style={controlBaseStyle}
                  className="w-full h-8 pl-8 pr-7 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear supplier search"
                    onClick={() => setSearch("")}
                    className="right-1.5 top-1/2 -translate-y-1/2 absolute p-0.5 rounded text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <ActionButton
                variant="primary"
                disabled={locked}
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={openAddSupplierDrawer}
                className="h-8 px-3 text-xs shrink-0 whitespace-nowrap"
              >
                <span>Add</span>
              </ActionButton>
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { key: "ALL", label: "All" },
                  { key: "PAYABLE", label: "Payable" },
                  { key: "ADVANCE", label: "Advance" },
                ] as const
              ).map((chip) => {
                const active = balanceFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    disabled={locked}
                    onClick={() => setBalanceFilter(chip.key)}
                    style={{
                      backgroundColor: active
                        ? "rgba(34, 211, 238, 0.14)"
                        : "var(--sbt-input-bg)",
                      border: `1px solid ${
                        active ? "rgba(34, 211, 238, 0.45)" : "var(--sbt-border)"
                      }`,
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className={`h-6 px-2.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50 ${
                      active
                        ? "text-cyan-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sbt-ledger-scroll flex-1 min-h-0 overflow-auto divide-y divide-slate-800/75">
            {paginatedSuppliers.rows.length === 0 ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="p-6 text-center text-xs flex flex-col items-center justify-center gap-2"
              >
                <span>No supplier accounts found.</span>
                {(search || balanceFilter !== "ALL") && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-slate-800/70 text-[11px] text-cyan-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Filters</span>
                  </button>
                )}
              </div>
            ) : (
              paginatedSuppliers.rows.map((acc) => {
                const bal = roundLedgerAmount(getSupplierBalance(acc));
                const isSelected = activeAccount?.id === acc.id;
                const isConfirmingDelete = confirmDeleteId === acc.id;
                const metaParts = [acc.phone, acc.city].filter(Boolean);

                return (
                  <div
                    key={acc.id}
                    onClick={() => handleSelectSupplier(acc.id)}
                    style={{
                      backgroundColor: isSelected
                        ? "rgba(34, 211, 238, 0.08)"
                        : "transparent",
                    }}
                    className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-slate-800/45 ${
                      isSelected ? "border-l-2 border-l-cyan-400" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          title={acc.name}
                          className="text-xs font-semibold text-slate-100 truncate"
                        >
                          {acc.name}
                        </span>
                        {acc.urduName && (
                          <span
                            dir="rtl"
                            className="font-urdu text-xs text-slate-300 truncate shrink-0"
                          >
                            {acc.urduName}
                          </span>
                        )}
                      </div>
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[11px] font-mono truncate mt-0.5"
                      >
                        {metaParts.length > 0
                          ? metaParts.join(" • ")
                          : "No contact info"}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right mr-0.5">
                        <div
                          title={formatLedgerMoney(bal, currencySymbol)}
                          className={`text-xs font-bold font-mono tabular-nums ${
                            bal > 0
                              ? "text-amber-300"
                              : bal < 0
                              ? "text-cyan-300"
                              : "text-emerald-300"
                          }`}
                        >
                          {formatLedgerMoney(bal, currencySymbol)}
                        </div>
                        <div className="text-[10px]">
                          {bal > 0 ? (
                            <span className="text-amber-300/90 font-medium">
                              Payable
                            </span>
                          ) : bal < 0 ? (
                            <span className="text-cyan-300/90 font-medium">
                              Advance
                            </span>
                          ) : (
                            <span className="text-emerald-400/90 font-medium">
                              Settled
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={locked}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditSupplierDrawer(acc);
                        }}
                        aria-label={`Edit ${acc.name}`}
                        className="p-1.5 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800/70 disabled:opacity-40 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {isConfirmingDelete ? (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1"
                        >
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handleDeleteSupplier(acc.id, acc.name)}
                            className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-[10px] font-bold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-300 hover:bg-slate-700 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={locked}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(acc.id);
                          }}
                          style={{ color: "var(--sbt-danger)" }}
                          className="p-1.5 rounded hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
                          aria-label={`Delete ${acc.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div
            style={{
              borderTop: "1px solid var(--sbt-border)",
              backgroundColor: "var(--sbt-subtle-bg)",
            }}
            className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0"
          >
            <span className="font-mono tabular-nums">
              {paginatedSuppliers.totalCount > 0
                ? `${paginatedSuppliers.startIndex}–${paginatedSuppliers.endIndex} of ${paginatedSuppliers.totalCount.toLocaleString("en-PK")}`
                : "0 suppliers"}
            </span>

            {paginatedSuppliers.totalPages > 1 && (
              <div className="flex items-center gap-1 font-mono text-[11px]">
                <button
                  type="button"
                  aria-label="Previous suppliers page"
                  disabled={paginatedSuppliers.currentPage <= 1}
                  onClick={() => setSupplierPage((p) => Math.max(1, p - 1))}
                  className="p-0.5 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 tabular-nums text-slate-300">
                  {paginatedSuppliers.currentPage} /{" "}
                  {paginatedSuppliers.totalPages}
                </span>
                <button
                  type="button"
                  aria-label="Next suppliers page"
                  disabled={
                    paginatedSuppliers.currentPage >=
                    paginatedSuppliers.totalPages
                  }
                  onClick={() =>
                    setSupplierPage((p) =>
                      Math.min(paginatedSuppliers.totalPages, p + 1)
                    )
                  }
                  className="p-0.5 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Ledger Statement & Quick Entry */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-8 min-h-[380px] lg:h-full lg:min-h-0 flex flex-col overflow-hidden shadow-sm"
        >
          {!activeAccount ? (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="flex-1 flex items-center justify-center p-6 text-center text-xs"
            >
              Select or add a supplier account to view ledger statement.
            </div>
          ) : (
            <>
              <div
                style={{ borderBottom: "1px solid var(--sbt-border)" }}
                className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
              >
                <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                    {activeAccount.name}
                  </span>
                  {activeAccount.urduName && (
                    <span
                      dir="rtl"
                      className="font-urdu text-xs sm:text-sm text-slate-200 shrink-0"
                    >
                      {activeAccount.urduName}
                    </span>
                  )}
                  <span
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-[11px] font-mono tabular-nums"
                  >
                    Open:{" "}
                    {formatLedgerMoney(
                      safeFiniteNumber(activeAccount.openingBalance, 0),
                      currencySymbol
                    )}{" "}
                    ·{" "}
                    <span className="text-emerald-300/90">
                      Dr:{" "}
                      {formatLedgerMoney(
                        accountStatementSummary.totalDebit,
                        currencySymbol
                      )}
                    </span>{" "}
                    ·{" "}
                    <span className="text-amber-300/90">
                      Cr:{" "}
                      {formatLedgerMoney(
                        accountStatementSummary.totalCredit,
                        currencySymbol
                      )}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="h-7 inline-flex items-center gap-1 px-2.5 rounded border border-slate-700 bg-slate-800/70 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3 w-3 text-cyan-400" />
                    <span>CSV</span>
                  </button>

                  {activeBalance > 0 && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={handleSettleFullBalance}
                      className="h-7 px-2.5 rounded border border-emerald-500/40 bg-emerald-500/12 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      Settle {formatLedgerMoney(activeBalance, currencySymbol)}
                    </button>
                  )}

                  <div className="text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Current Payable
                    </div>
                    <div
                      title={formatLedgerMoney(activeBalance, currencySymbol)}
                      className={`text-xs sm:text-sm font-extrabold font-mono tabular-nums ${
                        activeBalance > 0
                          ? "text-amber-300"
                          : activeBalance < 0
                          ? "text-cyan-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {formatLedgerMoney(activeBalance, currencySymbol)}
                    </div>
                  </div>
                </div>
              </div>

              <div
                style={{
                  borderBottom: "1px solid var(--sbt-border)",
                  backgroundColor: "var(--sbt-subtle-bg)",
                }}
                className="px-3.5 py-2 space-y-2 shrink-0"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <div className="relative sm:col-span-3">
                    <select
                      aria-label="Entry Type"
                      value={entryType}
                      disabled={locked}
                      onChange={(e) =>
                        setEntryType(e.target.value as "debit" | "credit")
                      }
                      style={controlBaseStyle}
                      className={selectClass}
                    >
                      <option value="debit">Debit (Paid / -)</option>
                      <option value="credit">Credit (Bill / +)</option>
                    </select>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none right-2 top-1/2 -translate-y-1/2 absolute" />
                  </div>

                  <div className="relative sm:col-span-2">
                    <select
                      aria-label="Payment Mode"
                      value={entryPaymentMode}
                      disabled={locked}
                      onChange={(e) =>
                        setEntryPaymentMode(e.target.value as PaymentModeKey)
                      }
                      style={controlBaseStyle}
                      className={selectClass}
                    >
                      {paymentModeOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none right-2 top-1/2 -translate-y-1/2 absolute" />
                  </div>

                  <div className="relative sm:col-span-3">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 pointer-events-none left-2.5 top-1/2 -translate-y-1/2 absolute" />
                    <input
                      type="date"
                      aria-label="Entry Date"
                      value={entryDate}
                      disabled={locked}
                      onChange={(e) => setEntryDate(e.target.value)}
                      style={controlBaseStyle}
                      className="w-full h-8 pl-8 pr-2 text-xs font-mono outline-none focus:border-cyan-400 disabled:opacity-50"
                    />
                  </div>

                  <input
                    ref={amountInputRef}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    placeholder={`${currencySymbol} Amount *`}
                    value={entryAmount}
                    disabled={locked}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRecordEntry();
                    }}
                    style={{
                      ...controlBaseStyle,
                      border: `1px solid ${
                        needsConfirmBadge
                          ? "rgba(245, 158, 11, 0.7)"
                          : "var(--sbt-border)"
                      }`,
                    }}
                    className="sm:col-span-2 h-8 px-2.5 text-xs font-mono tabular-nums outline-none focus:border-cyan-400 disabled:opacity-50"
                  />

                  <ActionButton
                    variant="primary"
                    disabled={locked || isRecording}
                    icon={
                      needsConfirmBadge ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Coins className="h-3.5 w-3.5" />
                      )
                    }
                    onClick={handleRecordEntry}
                    className="sm:col-span-2 h-8 px-3 text-xs justify-center whitespace-nowrap"
                  >
                    <span>
                      {needsConfirmBadge
                        ? "Confirm"
                        : isRecording
                        ? "Saving..."
                        : "Record"}
                    </span>
                  </ActionButton>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Bill / Slip / Cheque #"
                    value={entryReference}
                    disabled={locked}
                    onChange={(e) => setEntryReference(e.target.value)}
                    style={controlBaseStyle}
                    className="sm:col-span-4 h-8 px-2.5 text-xs outline-none focus:border-cyan-400 disabled:opacity-50"
                  />

                  <input
                    type="text"
                    dir="rtl"
                    placeholder="تفصیل / نوٹ"
                    value={entryNote}
                    disabled={locked}
                    onChange={(e) => setEntryNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRecordEntry();
                    }}
                    style={controlBaseStyle}
                    className="sm:col-span-8 font-urdu h-8 px-2.5 text-xs sm:text-sm outline-none focus:border-cyan-400 disabled:opacity-50"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="truncate">
                    {entryType === "debit"
                      ? "Debit (Paid): supplier ko paisa diya, payable kam hoga."
                      : "Credit (Bill): maal / bill aaya, payable barhega."}
                  </span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0">
                    After Entry ({projectedStatusLabel}):{" "}
                    <strong
                      className={
                        voucherPreview.projectedBalance > 0
                          ? "text-amber-300"
                          : voucherPreview.projectedBalance < 0
                          ? "text-cyan-300"
                          : "text-emerald-300"
                      }
                    >
                      {formatLedgerMoney(
                        voucherPreview.projectedBalance,
                        currencySymbol
                      )}
                    </strong>
                  </span>
                </div>
              </div>

              <div
                style={{ borderBottom: "1px solid var(--sbt-border)" }}
                className="px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 bg-slate-950/30 shrink-0"
              >
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { key: "ALL", label: "All" },
                      { key: "credit", label: "Credit (+)" },
                      { key: "debit", label: "Debit (-)" },
                    ] as const
                  ).map((f) => {
                    const active = statementTypeFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setStatementTypeFilter(f.key)}
                        className={`h-6 px-2.5 rounded text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                          active
                            ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                            : "text-slate-400 hover:text-slate-200 border border-transparent"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setStatementSortOrder((prev) =>
                        prev === "DESC" ? "ASC" : "DESC"
                      )
                    }
                    className="h-6 inline-flex items-center gap-1 px-2.5 rounded border border-slate-700/80 bg-slate-800/60 text-[10px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <ArrowUpDown className="h-2.5 w-2.5 text-cyan-400" />
                    <span>
                      {statementSortOrder === "DESC" ? "Newest" : "Oldest"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFiltersDrawer((prev) => !prev)}
                    className={`h-6 inline-flex items-center gap-1 px-2.5 rounded border text-[10px] font-semibold cursor-pointer ${
                      showFiltersDrawer || hasStatementFilters
                        ? "border-cyan-400/45 bg-cyan-500/15 text-cyan-200"
                        : "border-slate-700/80 bg-slate-800/60 text-slate-300 hover:text-white"
                    }`}
                  >
                    <Filter className="h-2.5 w-2.5" />
                    <span>Filters{hasStatementFilters ? " •" : ""}</span>
                  </button>
                </div>
              </div>

              {showFiltersDrawer && (
                <div
                  style={{ borderBottom: "1px solid var(--sbt-border)" }}
                  className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-slate-900/70 shrink-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Date:
                    </span>
                    <input
                      type="date"
                      aria-label="Statement from date"
                      value={statementFromDate}
                      onChange={(e) => setStatementFromDate(e.target.value)}
                      style={controlBaseStyle}
                      className="h-7 px-2 text-[11px] font-mono outline-none focus:border-cyan-400"
                    />
                    <span className="text-[10px] text-slate-500">to</span>
                    <input
                      type="date"
                      aria-label="Statement to date"
                      value={statementToDate}
                      onChange={(e) => setStatementToDate(e.target.value)}
                      style={controlBaseStyle}
                      className="h-7 px-2 text-[11px] font-mono outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="relative w-44 sm:w-52">
                      <Search className="h-3 w-3 text-slate-400 left-2 top-1/2 -translate-y-1/2 absolute pointer-events-none" />
                      <input
                        type="text"
                        aria-label="Filter statement notes or references"
                        placeholder="Filter note / bill #..."
                        value={statementSearch}
                        onChange={(e) => setStatementSearch(e.target.value)}
                        style={controlBaseStyle}
                        className="w-full h-7 pl-6 pr-6 text-xs outline-none focus:border-cyan-400"
                      />
                      {statementSearch && (
                        <button
                          type="button"
                          aria-label="Clear statement filter"
                          onClick={() => setStatementSearch("")}
                          className="right-1.5 top-1/2 -translate-y-1/2 absolute p-0.5 text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {hasStatementFilters && (
                      <button
                        type="button"
                        onClick={handleResetStatementFilters}
                        className="h-7 px-2.5 rounded border border-slate-700 bg-slate-800 text-[11px] text-cyan-300 hover:bg-slate-700 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="sbt-ledger-scroll flex-1 min-h-0 overflow-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead
                    style={{
                      backgroundColor: "var(--sbt-subtle-bg)",
                      borderBottom: "1px solid var(--sbt-border)",
                      color: "var(--sbt-text-muted)",
                    }}
                    className="sticky top-0 z-10 text-[10px] font-bold uppercase tracking-wider"
                  >
                    <tr>
                      <th className="py-2 px-3.5 whitespace-nowrap">Date</th>
                      <th className="py-2 px-3.5 whitespace-nowrap">Type</th>
                      <th className="py-2 px-3.5 whitespace-nowrap">
                        Mode / Ref
                      </th>
                      <th className="py-2 px-3.5 whitespace-nowrap">Note</th>
                      <th className="py-2 px-3.5 text-right whitespace-nowrap">
                        Credit (+)
                      </th>
                      <th className="py-2 px-3.5 text-right whitespace-nowrap">
                        Debit (-)
                      </th>
                      <th className="py-2 px-3.5 text-right whitespace-nowrap">
                        Balance
                      </th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/75">
                    {paginatedStatement.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="py-10 px-4 text-center text-xs"
                        >
                          <div className="flex flex-col items-center gap-2">
                            <span>
                              {hasStatementFilters
                                ? "No matching transactions for the selected filter."
                                : "No transactions recorded for this supplier yet."}
                            </span>
                            {hasStatementFilters && (
                              <button
                                type="button"
                                onClick={handleResetStatementFilters}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-700 bg-slate-800/70 text-[11px] text-cyan-300 hover:bg-slate-800 cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Show All Entries</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedStatement.rows.map((entry) => {
                        const isEditingRow = editingEntryId === entry.id;
                        const modeLabel = entry.paymentMode || defaultPaymentMode;
                        const refText = entry.reference
                          ? ` · ${entry.reference}`
                          : "";
                        const isConfirmingEntryDelete =
                          confirmDeleteEntryId === entry.id;
                        const amt = roundLedgerAmount(entry.amount);

                        if (isEditingRow) {
                          return (
                            <tr
                              key={entry.id}
                              className="bg-cyan-500/[0.06]"
                            >
                              <td className="py-1.5 px-2 whitespace-nowrap">
                                <input
                                  type="date"
                                  aria-label="Edit entry date"
                                  value={editEntryDate}
                                  onChange={(e) =>
                                    setEditEntryDate(e.target.value)
                                  }
                                  style={controlBaseStyle}
                                  className="h-7 px-1.5 text-[11px] font-mono outline-none"
                                />
                              </td>
                              <td className="py-1.5 px-2 whitespace-nowrap">
                                <select
                                  aria-label="Edit entry type"
                                  value={editEntryType}
                                  onChange={(e) =>
                                    setEditEntryType(
                                      e.target.value as "debit" | "credit"
                                    )
                                  }
                                  style={controlBaseStyle}
                                  className="h-7 px-1.5 text-[11px] outline-none"
                                >
                                  <option value="debit">Debit</option>
                                  <option value="credit">Credit</option>
                                </select>
                              </td>
                              <td className="py-1.5 px-2 whitespace-nowrap">
                                <div className="flex items-center gap-1">
                                  <select
                                    aria-label="Edit payment mode"
                                    value={editEntryMode}
                                    onChange={(e) =>
                                      setEditEntryMode(
                                        e.target.value as PaymentModeKey
                                      )
                                    }
                                    style={controlBaseStyle}
                                    className="h-7 px-1.5 text-[11px] outline-none"
                                  >
                                    {paymentModeOptions.map((opt) => (
                                      <option key={opt.key} value={opt.key}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    aria-label="Edit reference"
                                    placeholder="Ref #"
                                    value={editEntryRef}
                                    onChange={(e) =>
                                      setEditEntryRef(e.target.value)
                                    }
                                    style={controlBaseStyle}
                                    className="w-20 h-7 px-1.5 text-[11px] outline-none"
                                  />
                                </div>
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  dir="rtl"
                                  aria-label="Edit note"
                                  placeholder="نوٹ"
                                  value={editEntryNote}
                                  onChange={(e) =>
                                    setEditEntryNote(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleSaveEditedEntry();
                                    }
                                  }}
                                  style={controlBaseStyle}
                                  className="font-urdu w-full h-7 px-2 text-xs outline-none"
                                />
                              </td>
                              <td colSpan={2} className="py-1.5 px-2 text-right">
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  min={0}
                                  step="any"
                                  aria-label="Edit amount"
                                  value={editEntryAmount}
                                  onChange={(e) =>
                                    setEditEntryAmount(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      handleSaveEditedEntry();
                                    }
                                  }}
                                  style={controlBaseStyle}
                                  className="w-28 h-7 px-2 text-xs font-mono text-right tabular-nums outline-none"
                                />
                              </td>
                              <td
                                title={formatLedgerMoney(
                                  entry.runningBalance,
                                  currencySymbol
                                )}
                                className="py-1.5 px-3 text-right font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap"
                              >
                                {formatLedgerMoney(
                                  entry.runningBalance,
                                  currencySymbol
                                )}
                              </td>
                              <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={handleSaveEditedEntry}
                                    aria-label="Save edited entry"
                                    className="p-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingEntryId(null)}
                                    aria-label="Cancel editing entry"
                                    className="p-1 rounded bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr
                            key={entry.id}
                            className="hover:bg-slate-800/45 transition-colors"
                          >
                            <td
                              style={{ color: "var(--sbt-text-muted)" }}
                              className="py-2 px-3.5 font-mono text-[11px] tabular-nums whitespace-nowrap"
                            >
                              {formatLedgerShortDate(entry.dateIso)}
                            </td>
                            <td className="py-2 px-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                                  entry.type === "debit"
                                    ? "bg-emerald-500/12 border-emerald-400/25 text-emerald-300"
                                    : "bg-amber-500/12 border-amber-400/25 text-amber-300"
                                }`}
                              >
                                {entry.type}
                              </span>
                            </td>
                            <td className="py-2 px-3.5 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                              {modeLabel}
                              {refText}
                            </td>
                            <td
                              dir={entry.note ? "rtl" : "ltr"}
                              title={entry.note || undefined}
                              className={
                                entry.note
                                  ? "font-urdu py-2 px-3.5 text-xs sm:text-sm text-slate-200 max-w-[220px] truncate"
                                  : "py-2 px-3.5 text-slate-400"
                              }
                            >
                              {entry.note || "—"}
                            </td>
                            <td className="py-2 px-3.5 text-right font-mono font-semibold tabular-nums text-amber-300 whitespace-nowrap">
                              {entry.type === "credit"
                                ? formatLedgerMoney(amt, currencySymbol)
                                : "—"}
                            </td>
                            <td className="py-2 px-3.5 text-right font-mono font-semibold tabular-nums text-emerald-300 whitespace-nowrap">
                              {entry.type === "debit"
                                ? formatLedgerMoney(amt, currencySymbol)
                                : "—"}
                            </td>
                            <td
                              title={formatLedgerMoney(
                                entry.runningBalance,
                                currencySymbol
                              )}
                              className="py-2 px-3.5 text-right font-mono font-bold tabular-nums text-slate-100 whitespace-nowrap"
                            >
                              {formatLedgerMoney(
                                entry.runningBalance,
                                currencySymbol
                              )}
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {isConfirmingEntryDelete ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={locked}
                                    onClick={() => handleDeleteEntry(entry.id)}
                                    className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-[10px] font-bold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteEntryId(null)
                                    }
                                    className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] text-slate-300 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={locked}
                                    onClick={() => startEditEntry(entry)}
                                    aria-label="Edit statement entry"
                                    className="p-1 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800/70 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={locked}
                                    onClick={() =>
                                      setConfirmDeleteEntryId(entry.id)
                                    }
                                    aria-label="Remove statement entry"
                                    className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  borderTop: "1px solid var(--sbt-border)",
                  backgroundColor: "var(--sbt-subtle-bg)",
                }}
                className="px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 shrink-0"
              >
                <div className="font-mono tabular-nums flex flex-wrap items-center gap-2">
                  <span>
                    {paginatedStatement.totalCount > 0
                      ? `${paginatedStatement.startIndex}–${paginatedStatement.endIndex} of ${paginatedStatement.totalCount.toLocaleString("en-PK")} entries`
                      : "0 entries"}
                  </span>
                  {hasStatementFilters && paginatedStatement.totalCount > 0 && (
                    <span className="text-[10px] text-cyan-300/90">
                      (Cr:{" "}
                      {formatLedgerMoney(
                        filteredStatementTotals.credit,
                        currencySymbol
                      )}{" "}
                      · Dr:{" "}
                      {formatLedgerMoney(
                        filteredStatementTotals.debit,
                        currencySymbol
                      )}
                      )
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <select
                      aria-label="Statement rows per page"
                      value={String(statementPageSize)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStatementPageSize(
                          val === "ALL"
                            ? "ALL"
                            : (Number(val) as SupplierStatementPageSize)
                        );
                      }}
                      style={controlBaseStyle}
                      className="h-6 pl-2 pr-6 text-[10px] font-mono outline-none cursor-pointer appearance-none"
                    >
                      <option value="25">25 / page</option>
                      <option value="50">50 / page</option>
                      <option value="100">100 / page</option>
                      <option value="ALL">All</option>
                    </select>
                    <ChevronDown className="h-3 w-3 text-slate-400 pointer-events-none right-1.5 top-1/2 -translate-y-1/2 absolute" />
                  </div>

                  {paginatedStatement.totalPages > 1 && (
                    <div className="flex items-center gap-1 font-mono text-[11px]">
                      <button
                        type="button"
                        aria-label="Previous statement page"
                        disabled={paginatedStatement.currentPage <= 1}
                        onClick={() =>
                          setStatementPage((p) => Math.max(1, p - 1))
                        }
                        className="p-0.5 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-1 tabular-nums text-slate-300">
                        {paginatedStatement.currentPage} /{" "}
                        {paginatedStatement.totalPages}
                      </span>
                      <button
                        type="button"
                        aria-label="Next statement page"
                        disabled={
                          paginatedStatement.currentPage >=
                          paginatedStatement.totalPages
                        }
                        onClick={() =>
                          setStatementPage((p) =>
                            Math.min(paginatedStatement.totalPages, p + 1)
                          )
                        }
                        className="p-0.5 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};