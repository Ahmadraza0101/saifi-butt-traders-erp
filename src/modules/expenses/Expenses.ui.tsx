"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Coins,
  Lock,
  Plus,
  Receipt,
  Search,
  Tag,
  Trash2,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { ErpSettingsState, PaymentModeKey } from "@/types/erp.types";
import {
  calculateExpensesSummary,
  createExpenseRecord,
  deleteExpenseById,
  ExpenseRecord,
  filterExpenses,
  loadPersistedExpenses,
  persistExpenses,
} from "./Expenses.logic";

interface ExpensesUiProps {
  settings: ErpSettingsState;
  expenses?: ExpenseRecord[];
  selectedWarehouseId?: string;
  onExpensesChange?: (nextExpenses: ExpenseRecord[]) => void;
}

export const ExpensesUi: React.FC<ExpensesUiProps> = ({
  settings,
  expenses: externalExpenses,
  selectedWarehouseId = "ALL",
  onExpensesChange,
}) => {
  const [localExpenses, setLocalExpenses] = useState<ExpenseRecord[]>(() =>
    externalExpenses && externalExpenses.length > 0
      ? externalExpenses
      : loadPersistedExpenses()
  );

  const expenses = externalExpenses ?? localExpenses;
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
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const [title, setTitle] = useState<string>("");
  const [urduTitle, setUrduTitle] = useState<string>("");
  const [category, setCategory] = useState<string>("General");
  const [amount, setAmount] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<PaymentModeKey>("cash");
  const [warehouseId, setWarehouseId] = useState<string>(defaultWhId);
  const [note, setNote] = useState<string>("");

  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const commitExpenses = (next: ExpenseRecord[]) => {
    if (!externalExpenses) {
      setLocalExpenses(next);
    }
    persistExpenses(next);
    onExpensesChange?.(next);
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

  const categories = useMemo(() => {
    const set = new Set<string>(["General", "Rent", "Utility", "Carriage"]);
    for (const exp of expenses) {
      if (exp.category) set.add(exp.category);
    }
    return Array.from(set);
  }, [expenses]);

  const summary = useMemo(
    () => calculateExpensesSummary(expenses, selectedWarehouseId),
    [expenses, selectedWarehouseId]
  );

  const filteredExpenses = useMemo(
    () =>
      filterExpenses(expenses, {
        search,
        category: categoryFilter,
        selectedWarehouseId,
      }),
    [expenses, search, categoryFilter, selectedWarehouseId]
  );

  const handleAddExpense = () => {
    if (blockIfLocked("add expenses")) return;

    const res = createExpenseRecord({
      title,
      urduTitle,
      category: category || "General",
      amount: Number(amount),
      paymentMode,
      warehouseId: warehouseId || defaultWhId,
      note,
    });

    if (!res.ok || !res.record) {
      setFeedback({
        type: "error",
        message: res.error || "Could not record expense.",
      });
      return;
    }

    const next = [res.record, ...expenses];
    commitExpenses(next);
    setTitle("");
    setUrduTitle("");
    setAmount("");
    setNote("");
    setFeedback({
      type: "success",
      message: `Expense "${res.record.title}" (${res.record.amount.toLocaleString()}) added.`,
    });
  };

  const handleDeleteExpense = (id: string, label: string) => {
    if (blockIfLocked("delete expenses")) return;
    const next = deleteExpenseById(expenses, id);
    commitExpenses(next);
    setFeedback({
      type: "success",
      message: `Expense "${label}" deleted.`,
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
              "Subscription expired. Expense actions are locked until renewal."}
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

      {/* KPI Summary Strip */}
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
            <span>Total Expenses</span>
            <Coins className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.totalExpenseAmount.toLocaleString()}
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
            <span>This Month</span>
            <CalendarDays className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">
            {summary.thisMonthExpense.toLocaleString()}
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
            <span>Entries</span>
            <Receipt className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1">{summary.totalEntries}</div>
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
            <span>Top Category</span>
            <Tag className="h-3.5 w-3.5" />
          </div>
          <div className="text-base font-bold mt-1 truncate">
            {summary.topCategory}
          </div>
        </div>
      </div>

      {/* Add Expense Compact Form */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end shrink-0"
      >
        <input
          type="text"
          placeholder="Expense Title"
          value={title}
          disabled={locked}
          onChange={(e) => setTitle(e.target.value)}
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
          placeholder="خرچے کا اردو نام"
          value={urduTitle}
          disabled={locked}
          onChange={(e) => setUrduTitle(e.target.value)}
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
          placeholder="Category"
          value={category}
          disabled={locked}
          onChange={(e) => setCategory(e.target.value)}
          style={{
            backgroundColor: "var(--sbt-input-bg)",
            color: "var(--sbt-text-main)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
        />

        <input
          type="number"
          min={0}
          placeholder="Amount"
          value={amount}
          disabled={locked}
          onChange={(e) => setAmount(e.target.value)}
          style={{
            backgroundColor: "var(--sbt-input-bg)",
            color: "var(--sbt-text-main)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
        />

        <SelectInput
          value={paymentMode}
          disabled={locked}
          onChange={(e) => setPaymentMode(e.target.value as PaymentModeKey)}
          options={[
            { value: "cash", label: "Cash" },
            { value: "bankTransfer", label: "Bank Transfer" },
            { value: "cheque", label: "Cheque" },
            { value: "mobileWallet", label: "Mobile Wallet" },
          ]}
          className="text-xs"
        />

        <SelectInput
          value={warehouseId}
          disabled={locked}
          onChange={(e) => setWarehouseId(e.target.value)}
          options={
            activeWarehouses.length > 0
              ? activeWarehouses.map((w) => ({
                  value: w.id,
                  label: w.name || w.code,
                }))
              : [{ value: "wh-w01", label: "Main Warehouse" }]
          }
          className="text-xs"
        />

        <input
          type="text"
          placeholder="Remarks / Note"
          value={note}
          disabled={locked}
          onChange={(e) => setNote(e.target.value)}
          style={{
            backgroundColor: "var(--sbt-input-bg)",
            color: "var(--sbt-text-main)",
            border: "1px solid var(--sbt-border)",
            borderRadius: "var(--sbt-input-radius)",
          }}
          className="px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
        />

        <ActionButton
          variant="primary"
          disabled={locked}
          icon={<Plus className="h-3.5 w-3.5" />}
          onClick={handleAddExpense}
          className="px-3 py-1.5 text-xs"
        >
          <span>Add Expense</span>
        </ActionButton>
      </div>

      {/* Filter & Search Bar */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="p-2 flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search
            style={{ color: "var(--sbt-text-muted)" }}
            className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Search expense, Urdu name, note..."
            value={search}
            disabled={locked}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              backgroundColor: "var(--sbt-input-bg)",
              color: "var(--sbt-text-main)",
              border: "1px solid var(--sbt-border)",
              borderRadius: "var(--sbt-input-radius)",
            }}
            className="w-full pl-8 pr-2.5 py-1 text-xs outline-none disabled:opacity-50"
          />
        </div>

        <SelectInput
          value={categoryFilter}
          disabled={locked}
          onChange={(e) => setCategoryFilter(e.target.value)}
          options={[
            { value: "ALL", label: "All Categories" },
            ...categories.map((c) => ({ value: c, label: c })),
          ]}
          className="text-xs"
        />
      </div>

      {/* Expenses Table */}
      <div
        style={{
          backgroundColor: "var(--sbt-card-bg)",
          border: "1px solid var(--sbt-border)",
          borderRadius: "var(--sbt-card-radius)",
        }}
        className="flex-1 min-h-0 overflow-auto"
      >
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
              <th className="py-2 px-3 font-semibold">Expense</th>
              <th className="py-2 px-3 font-semibold">Urdu</th>
              <th className="py-2 px-3 font-semibold">Category</th>
              <th className="py-2 px-3 font-semibold">Mode</th>
              <th className="py-2 px-3 font-semibold text-right">Amount</th>
              <th className="py-2 px-3 font-semibold text-right">Delete</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="py-8 text-center text-xs"
                >
                  No expense entries found.
                </td>
              </tr>
            ) : (
              filteredExpenses.map((exp) => (
                <tr
                  key={exp.id}
                  style={{ borderBottom: "1px solid var(--sbt-border)" }}
                >
                  <td
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-2 px-3 text-[11px]"
                  >
                    {new Date(exp.dateIso).toLocaleDateString("en-PK")}
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-semibold">{exp.title}</div>
                    {exp.note && (
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-[11px]"
                      >
                        {exp.note}
                      </div>
                    )}
                  </td>
                  <td dir="rtl" className="font-urdu py-2 px-3 text-sm">
                    {exp.urduTitle || "—"}
                  </td>
                  <td
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="py-2 px-3"
                  >
                    {exp.category || "General"}
                  </td>
                  <td className="py-2 px-3 capitalize">{exp.paymentMode}</td>
                  <td className="py-2 px-3 text-right font-bold">
                    {Number(exp.amount || 0).toLocaleString()}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => handleDeleteExpense(exp.id, exp.title)}
                      style={{ color: "var(--sbt-danger)" }}
                      className="inline-flex items-center p-1 disabled:opacity-40 cursor-pointer"
                      aria-label={`Delete ${exp.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};