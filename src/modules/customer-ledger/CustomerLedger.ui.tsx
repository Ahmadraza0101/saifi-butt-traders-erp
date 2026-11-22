"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Lock,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  addLedgerEntryToCustomer,
  calculateCustomerLedgerSummary,
  createCustomerAccount,
  CustomerLedgerAccount,
  deleteCustomerAccountById,
  filterCustomerAccounts,
  getCustomerBalance,
  loadPersistedCustomerLedger,
  persistCustomerLedger,
} from "./CustomerLedger.logic";

interface CustomerLedgerUiProps {
  settings: ErpSettingsState;
  accounts?: CustomerLedgerAccount[];
  selectedWarehouseId?: string;
  onAccountsChange?: (nextAccounts: CustomerLedgerAccount[]) => void;
}

export const CustomerLedgerUi: React.FC<CustomerLedgerUiProps> = ({
  settings,
  accounts: externalAccounts,
  selectedWarehouseId = "ALL",
  onAccountsChange,
}) => {
  const [localAccounts, setLocalAccounts] = useState<CustomerLedgerAccount[]>(
    () =>
      externalAccounts && externalAccounts.length > 0
        ? externalAccounts
        : loadPersistedCustomerLedger()
  );

  const accounts = externalAccounts ?? localAccounts;
  const locked = isPaidServiceLocked(settings);

  const activeWarehouses = useMemo(() => {
    const list = Array.isArray(settings.warehouses) ? settings.warehouses : [];
    return list.filter((w) => w && w.isActive !== false);
  }, [settings.warehouses]);

  const defaultWhId =
    selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? selectedWarehouseId
      : activeWarehouses[0]?.id || "wh-w01";

  const [search, setSearch] = useState<string>("");
  const [onlyPending, setOnlyPending] = useState<boolean>(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    accounts[0]?.id || ""
  );

  const [showAddCustomer, setShowAddCustomer] = useState<boolean>(false);
  const [custName, setCustName] = useState<string>("");
  const [custUrduName, setCustUrduName] = useState<string>("");
  const [custPhone, setCustPhone] = useState<string>("");
  const [custCity, setCustCity] = useState<string>("");
  const [custOpening, setCustOpening] = useState<string>("");
  const [custWhId, setCustWhId] = useState<string>(defaultWhId);

  const [entryType, setEntryType] = useState<"debit" | "credit">("credit");
  const [entryAmount, setEntryAmount] = useState<string>("");
  const [entryPaymentMode, setEntryPaymentMode] =
    useState<PaymentModeKey>("cash");
  const [entryReference, setEntryReference] = useState<string>("");
  const [entryNote, setEntryNote] = useState<string>("");

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const commitAccounts = (next: CustomerLedgerAccount[]) => {
    if (!externalAccounts) {
      setLocalAccounts(next);
    }
    persistCustomerLedger(next);
    onAccountsChange?.(next);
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

  const summary = useMemo(
    () => calculateCustomerLedgerSummary(accounts, selectedWarehouseId),
    [accounts, selectedWarehouseId]
  );

  const filteredAccounts = useMemo(
    () =>
      filterCustomerAccounts(accounts, {
        search,
        selectedWarehouseId,
        onlyPendingBalance: onlyPending,
      }),
    [accounts, search, selectedWarehouseId, onlyPending]
  );

  const activeAccount = useMemo(
    () =>
      filteredAccounts.find((a) => a.id === selectedCustomerId) ||
      accounts.find((a) => a.id === selectedCustomerId) ||
      filteredAccounts[0] ||
      null,
    [filteredAccounts, accounts, selectedCustomerId]
  );

  const handleCreateCustomer = () => {
    if (blockIfLocked("add customers")) return;

    const res = createCustomerAccount({
      name: custName,
      urduName: custUrduName,
      phone: custPhone,
      city: custCity,
      warehouseId: custWhId || defaultWhId,
      openingBalance: Number(custOpening || 0),
    });

    if (!res.ok || !res.account) {
      setFeedback({
        type: "error",
        message: res.error || "Could not create customer.",
      });
      return;
    }

    const next = [res.account, ...accounts];
    commitAccounts(next);
    setSelectedCustomerId(res.account.id);
    setCustName("");
    setCustUrduName("");
    setCustPhone("");
    setCustCity("");
    setCustOpening("");
    setShowAddCustomer(false);
    setFeedback({
      type: "success",
      message: `Customer "${res.account.name}" added to ledger.`,
    });
  };

  const handleRecordEntry = () => {
    if (blockIfLocked("record ledger entries")) return;

    const targetId = activeAccount?.id || selectedCustomerId;
    const res = addLedgerEntryToCustomer(accounts, {
      customerId: targetId,
      type: entryType,
      amount: Number(entryAmount),
      paymentMode: entryPaymentMode,
      reference: entryReference,
      note: entryNote,
    });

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
    setFeedback({
      type: "success",
      message:
        entryType === "credit"
          ? "Payment received (Credit) recorded."
          : "Debit entry recorded.",
    });
  };

  const handleDeleteCustomer = (customerId: string, name: string) => {
    if (blockIfLocked("delete customer accounts")) return;
    const next = deleteCustomerAccountById(accounts, customerId);
    commitAccounts(next);
    if (selectedCustomerId === customerId) {
      setSelectedCustomerId(next[0]?.id || "");
    }
    setFeedback({
      type: "success",
      message: `Customer "${name}" removed.`,
    });
  };

  return (
    <div
      style={{
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
      }}
      className="h-full w-full flex flex-col gap-2.5 overflow-hidden"
    >
      {/* Lock Banner */}
      {locked && (
        <div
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
            {settings.paidService?.expiredBlockMessage ||
              "Subscription expired. Customer ledger actions are locked until renewal."}
          </span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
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
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0">
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Customers</span>
            <Users className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalCustomers}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Receivable Balance</span>
            <Wallet className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalReceivable.toLocaleString()}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Debit</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalDebits.toLocaleString()}
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5"
        >
          <div
            style={{ color: "var(--sbt-text-muted)" }}
            className="text-[11px] flex items-center justify-between"
          >
            <span>Total Credit (Received)</span>
            <ArrowDownLeft className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalCredits.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Add Customer Form */}
      {showAddCustomer && (
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="p-2.5 space-y-2 shrink-0"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">New Customer Account</span>
            <button
              type="button"
              onClick={() => setShowAddCustomer(false)}
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input
              type="text"
              placeholder="Customer Name"
              value={custName}
              disabled={locked}
              onChange={(e) => setCustName(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
            />
            <input
              type="text"
              dir="rtl"
              placeholder="کسٹمر کا اردو نام"
              value={custUrduName}
              disabled={locked}
              onChange={(e) => setCustUrduName(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="font-urdu px-2.5 py-1.5 text-sm outline-none disabled:opacity-50"
            />
            <input
              type="text"
              placeholder="Phone / WhatsApp"
              value={custPhone}
              disabled={locked}
              onChange={(e) => setCustPhone(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
            />
            <input
              type="text"
              placeholder="City"
              value={custCity}
              disabled={locked}
              onChange={(e) => setCustCity(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
            />
            <select
              aria-label="Customer Warehouse"
              value={custWhId}
              disabled={locked}
              onChange={(e) => setCustWhId(e.target.value)}
              style={{
                backgroundColor: "var(--sbt-input-bg)",
                color: "var(--sbt-text-main)",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2 py-1.5 text-xs outline-none disabled:opacity-50"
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
            <div className="flex gap-1.5">
              <input
                type="number"
                placeholder="Opening Bal"
                value={custOpening}
                disabled={locked}
                onChange={(e) => setCustOpening(e.target.value)}
                style={{
                  backgroundColor: "var(--sbt-input-bg)",
                  color: "var(--sbt-text-main)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="w-full px-2 py-1.5 text-xs outline-none disabled:opacity-50"
              />
              <ActionButton
                variant="primary"
                disabled={locked}
                onClick={handleCreateCustomer}
                className="px-2.5 py-1.5 text-xs shrink-0"
              >
                Save
              </ActionButton>
            </div>
          </div>
        </div>
      )}

      {/* Main Split View: Customers List + Selected Ledger Statement */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
        {/* Left: Customers Directory */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-5 h-full min-h-0 flex flex-col overflow-hidden"
        >
          <div
            style={{ borderBottom: "1px solid var(--sbt-border)" }}
            className="p-2.5 flex flex-wrap items-center gap-2 shrink-0"
          >
            <div className="relative flex-1 min-w-[150px]">
              <Search
                style={{ color: "var(--sbt-text-muted)" }}
                className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search customer, phone, city..."
                value={search}
                disabled={locked}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  backgroundColor: "var(--sbt-input-bg)",
                  color: "var(--sbt-text-main)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="w-full pl-8 pr-2 py-1.5 text-xs outline-none disabled:opacity-50"
              />
            </div>

            <button
              type="button"
              disabled={locked}
              onClick={() => setOnlyPending((prev) => !prev)}
              style={{
                backgroundColor: onlyPending
                  ? "var(--sbt-subtle-bg)"
                  : "transparent",
                border: "1px solid var(--sbt-border)",
                borderRadius: "var(--sbt-input-radius)",
              }}
              className="px-2 py-1.5 text-[11px] cursor-pointer disabled:opacity-50"
            >
              Pending Only
            </button>

            <ActionButton
              variant="primary"
              disabled={locked}
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => {
                if (blockIfLocked("add customers")) return;
                setShowAddCustomer((prev) => !prev);
              }}
              className="px-2.5 py-1.5 text-xs"
            >
              <span>Add</span>
            </ActionButton>
          </div>

          <div className="flex-1 min-h-0 overflow-auto divide-y" style={{ borderColor: "var(--sbt-border)" }}>
            {filteredAccounts.length === 0 ? (
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="p-6 text-center text-xs"
              >
                No customer accounts found.
              </div>
            ) : (
              filteredAccounts.map((acc) => {
                const bal = getCustomerBalance(acc);
                const isSelected = activeAccount?.id === acc.id;

                return (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedCustomerId(acc.id)}
                    style={{
                      backgroundColor: isSelected
                        ? "var(--sbt-subtle-bg)"
                        : "transparent",
                      borderColor: "var(--sbt-border)",
                    }}
                    className="p-2.5 flex items-center justify-between gap-2 cursor-pointer hover:opacity-95"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate">
                          {acc.name}
                        </span>
                        {acc.urduName && (
                          <span
                            dir="rtl"
                            className="font-urdu text-xs truncate"
                            style={{ color: "var(--sbt-text-muted)" }}
                          >
                            {acc.urduName}
                          </span>
                        )}
                      </div>
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[11px] truncate"
                      >
                        {acc.phone || "—"}
                        {acc.city ? ` • ${acc.city}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-xs font-bold">
                          {bal.toLocaleString()}
                        </div>
                        <div
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="text-[10px]"
                        >
                          {bal > 0 ? "Receivable" : "Settled"}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={locked}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCustomer(acc.id, acc.name);
                        }}
                        style={{ color: "var(--sbt-danger)" }}
                        className="p-1 disabled:opacity-40 cursor-pointer"
                        aria-label={`Delete ${acc.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Ledger Entries & Quick Voucher Entry */}
        <div
          style={{
            backgroundColor: "var(--sbt-card-bg)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-card-radius)",
          }}
          className="lg:col-span-7 h-full min-h-0 flex flex-col overflow-hidden"
        >
          {!activeAccount ? (
            <div
              style={{ color: "var(--sbt-text-muted)" }}
              className="flex-1 flex items-center justify-center text-xs"
            >
              Select or add a customer account to view ledger statement.
            </div>
          ) : (
            <>
              <div
                style={{ borderBottom: "1px solid var(--sbt-border)" }}
                className="p-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">
                      {activeAccount.name}
                    </span>
                    {activeAccount.urduName && (
                      <span dir="rtl" className="font-urdu text-sm">
                        {activeAccount.urduName}
                      </span>
                    )}
                  </div>
                  <div
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-[11px]"
                  >
                    Opening Balance:{" "}
                    {Number(activeAccount.openingBalance || 0).toLocaleString()}
                  </div>
                </div>

                <div className="text-right">
                  <div
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-[10px]"
                  >
                    Current Balance
                  </div>
                  <div className="text-sm font-bold">
                    {getCustomerBalance(activeAccount).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Add Debit / Credit Bar */}
              <div
                style={{ borderBottom: "1px solid var(--sbt-border)" }}
                className="p-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2 items-end shrink-0"
              >
                <SelectInput
                  value={entryType}
                  disabled={locked}
                  onChange={(e) =>
                    setEntryType(e.target.value as "debit" | "credit")
                  }
                  options={[
                    { value: "credit", label: "Credit (Received)" },
                    { value: "debit", label: "Debit (Udhar / Sale)" },
                  ]}
                  className="text-xs"
                />

                <SelectInput
                  value={entryPaymentMode}
                  disabled={locked}
                  onChange={(e) =>
                    setEntryPaymentMode(e.target.value as PaymentModeKey)
                  }
                  options={[
                    { value: "cash", label: "Cash" },
                    { value: "bankTransfer", label: "Bank Transfer" },
                    { value: "cheque", label: "Cheque" },
                    { value: "mobileWallet", label: "Mobile Wallet" },
                    { value: "creditAccount", label: "Khata" },
                  ]}
                  className="text-xs"
                />

                <input
                  type="number"
                  min={0}
                  placeholder="Amount"
                  value={entryAmount}
                  disabled={locked}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
                />

                <input
                  type="text"
                  dir="rtl"
                  placeholder="تفصیل / نوٹ"
                  value={entryNote}
                  disabled={locked}
                  onChange={(e) => setEntryNote(e.target.value)}
                  style={{
                    backgroundColor: "var(--sbt-input-bg)",
                    color: "var(--sbt-text-main)",
                    border: "1px solid var(--sbt-border)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="font-urdu px-2.5 py-1.5 text-sm outline-none disabled:opacity-50"
                />

                <ActionButton
                  variant="primary"
                  disabled={locked}
                  icon={<Coins className="h-3.5 w-3.5" />}
                  onClick={handleRecordEntry}
                  className="px-3 py-1.5 text-xs"
                >
                  <span>Record</span>
                </ActionButton>
              </div>

              {/* Statement Table */}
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
                      <th className="py-2 px-3 font-semibold">Date</th>
                      <th className="py-2 px-3 font-semibold">Type</th>
                      <th className="py-2 px-3 font-semibold">Note</th>
                      <th className="py-2 px-3 font-semibold text-right">
                        Debit
                      </th>
                      <th className="py-2 px-3 font-semibold text-right">
                        Credit
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeAccount.entries || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          style={{ color: "var(--sbt-text-muted)" }}
                          className="py-8 text-center text-xs"
                        >
                          No transactions recorded for this customer yet.
                        </td>
                      </tr>
                    ) : (
                      (activeAccount.entries || []).map((entry) => (
                        <tr
                          key={entry.id}
                          style={{ borderBottom: "1px solid var(--sbt-border)" }}
                        >
                          <td
                            style={{ color: "var(--sbt-text-muted)" }}
                            className="py-2 px-3 text-[11px]"
                          >
                            {new Date(entry.dateIso).toLocaleDateString("en-PK")}
                          </td>
                          <td className="py-2 px-3 font-semibold uppercase text-[11px]">
                            {entry.type}
                          </td>
                          <td
                            dir={entry.note ? "rtl" : "ltr"}
                            className={
                              entry.note
                                ? "font-urdu py-2 px-3 text-sm"
                                : "py-2 px-3"
                            }
                          >
                            {entry.note || "—"}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold">
                            {entry.type === "debit"
                              ? Number(entry.amount || 0).toLocaleString()
                              : "—"}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold">
                            {entry.type === "credit"
                              ? Number(entry.amount || 0).toLocaleString()
                              : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};