"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { TopNavbar } from "@/components/layout/TopNavbar.ui";
import { NAV_TABS } from "@/components/layout/TopNavbar.logic";
import { ActionButton, ModalDialog, SurfaceCard } from "@/components/ui";
import {
  getThemeCssVariables,
  THEME_CONFIG,
  ThemeMode,
} from "@/config/theme.config";
import { AuthUi } from "@/modules/auth/Auth.ui";
import { isPaidServiceLocked } from "@/modules/auth/Auth.logic";
import { DashboardUi } from "@/modules/dashboard/Dashboard.ui";
import {
  getItemsFromSettings,
  InventoryItemRecord,
  returnOrderStockFromInvoice,
} from "@/modules/inventory/Inventory.logic";
import { InventoryUi } from "@/modules/inventory/Inventory.ui";
import { NewInvoiceUi } from "@/modules/new-invoice/NewInvoice.ui";
import { SavedInvoiceRecord } from "@/modules/new-invoice/NewInvoice.logic";
import {
  InvoiceHistoryUi,
  type OrderReturnDeletePayload,
} from "@/modules/invoice-history/InvoiceHistory.ui";
import {
  loadPersistedInvoices,
  persistInvoices,
} from "@/modules/invoice-history/InvoiceHistory.logic";
import { CustomerLedgerUi } from "@/modules/customer-ledger/CustomerLedger.ui";
import {
  CustomerLedgerAccount,
  loadPersistedCustomerLedger,
  persistCustomerLedger,
} from "@/modules/customer-ledger/CustomerLedger.logic";
import { SupplierLedgerUi } from "@/modules/supplier-ledger/SupplierLedger.ui";
import {
  loadPersistedSupplierLedger,
  persistSupplierLedger,
  SupplierLedgerAccount,
} from "@/modules/supplier-ledger/SupplierLedger.logic";
import { ExpensesUi } from "@/modules/expenses/Expenses.ui";
import {
  ExpenseRecord,
  loadPersistedExpenses,
  persistExpenses,
} from "@/modules/expenses/Expenses.logic";
import { ReportsUi } from "@/modules/reports/Reports.ui";
import {
  canUserAccessTab,
  DEFAULT_ERP_SETTINGS,
  isCurrentSessionBlockedByExpiry,
  loadPersistedSettings,
  persistSettings,
} from "@/modules/settings/Settings.logic";
import { SettingsUi } from "@/modules/settings/Settings.ui";
import { ErpSettingsState, TabId, Warehouse } from "@/types/erp.types";

const THEME_MODE_STORAGE_KEY = "sbt_erp_theme_mode_v1";
const WAREHOUSE_STORAGE_KEY = "sbt_erp_warehouse_v1";
const INVENTORY_ITEMS_STORAGE_KEY = "sbt_erp_inventory_items_v1";
const MAIN_WAREHOUSE_ID = "wh-w01";

function sanitizeWarehouses(warehouses: Warehouse[] | undefined): Warehouse[] {
  const list = Array.isArray(warehouses)
    ? warehouses.filter(
        (w) =>
          w &&
          w.id !== "ALL_PAKISTAN" &&
          (w.name ?? "").trim().toLowerCase() !== "all pakistan"
      )
    : [];

  if (list.length > 0) {
    return list;
  }

  return [
    {
      id: MAIN_WAREHOUSE_ID,
      name: "Saifi Butt Traders",
      code: "",
      city: "",
      address: "",
      managerName: "",
      managerPhone: "",
      invoicePrefix: "",
      isActive: true,
    },
  ];
}

function loadPersistedInventory(
  fallbackSettings: ErpSettingsState
): InventoryItemRecord[] {
  const baseItems = getItemsFromSettings(fallbackSettings);
  if (typeof window === "undefined") return baseItems;
  try {
    const raw = window.localStorage.getItem(INVENTORY_ITEMS_STORAGE_KEY);
    if (!raw) return baseItems;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : baseItems;
  } catch {
    return baseItems;
  }
}

export default function HomePage() {
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [selectedWarehouseId, setSelectedWarehouseId] =
    useState<string>(MAIN_WAREHOUSE_ID);
  const [themeMode, setThemeMode] = useState<ThemeMode>(
    THEME_CONFIG.defaultMode
  );
  const [settings, setSettings] = useState<ErpSettingsState>(
    DEFAULT_ERP_SETTINGS
  );
  const [inventoryItems, setInventoryItems] = useState<InventoryItemRecord[]>(
    []
  );
  const [invoices, setInvoices] = useState<SavedInvoiceRecord[]>([]);
  const [customerAccounts, setCustomerAccounts] = useState<
    CustomerLedgerAccount[]
  >([]);
  const [supplierAccounts, setSupplierAccounts] = useState<
    SupplierLedgerAccount[]
  >([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);

  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const loaded = loadPersistedSettings();
    const cleanWarehouses = sanitizeWarehouses(loaded.warehouses);
    const normalizedLoaded: ErpSettingsState = {
      ...loaded,
      warehouses: cleanWarehouses,
    };

    const savedWh = window.localStorage.getItem(WAREHOUSE_STORAGE_KEY);
    const validWh =
      savedWh && cleanWarehouses.some((w) => w.id === savedWh)
        ? savedWh
        : cleanWarehouses[0]?.id ?? MAIN_WAREHOUSE_ID;

    const savedMode = window.localStorage.getItem(THEME_MODE_STORAGE_KEY);
    const resolvedMode: ThemeMode =
      savedMode === "light" || savedMode === "dark"
        ? savedMode
        : THEME_CONFIG.defaultMode;

    const initialTab: TabId = canUserAccessTab(normalizedLoaded, "dashboard")
      ? "dashboard"
      : NAV_TABS.find((t) => canUserAccessTab(normalizedLoaded, t.id))?.id ??
        "dashboard";

    const loadedInventory = loadPersistedInventory(normalizedLoaded);
    const loadedInvoices = loadPersistedInvoices();
    const loadedCustomers = loadPersistedCustomerLedger();
    const loadedSuppliers = loadPersistedSupplierLedger();
    const loadedExpenses = loadPersistedExpenses();

    setSettings(normalizedLoaded);
    setInventoryItems(loadedInventory);
    setInvoices(loadedInvoices);
    setCustomerAccounts(loadedCustomers);
    setSupplierAccounts(loadedSuppliers);
    setExpenses(loadedExpenses);
    setSelectedWarehouseId(validWh);
    setThemeMode(resolvedMode);
    setActiveTab(initialTab);
    setHydrated(true);

    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const handleInventoryChange = useCallback((nextItems: InventoryItemRecord[]) => {
    setInventoryItems(nextItems);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          INVENTORY_ITEMS_STORAGE_KEY,
          JSON.stringify(nextItems)
        );
      } catch {
        // ignore storage quota errors
      }
    }
  }, []);

  const handleInvoicesChange = useCallback((nextInvoices: SavedInvoiceRecord[]) => {
    setInvoices(nextInvoices);
    persistInvoices(nextInvoices);
  }, []);

  const handleReturnOrderAndDeleteInvoice = useCallback(
    (payload: OrderReturnDeletePayload) => {
      const fallbackWhId =
        selectedWarehouseId && selectedWarehouseId !== "ALL"
          ? selectedWarehouseId
          : settings.warehouses?.[0]?.id || MAIN_WAREHOUSE_ID;

      const res = returnOrderStockFromInvoice(
        settings,
        inventoryItems,
        {
          invoiceNumber: payload?.invoice?.invoiceNumber,
          warehouseId: payload?.warehouseId,
          items: payload?.items ?? [],
        },
        fallbackWhId
      );

      if (!res.ok || !res.nextItems) {
        return;
      }

      handleInventoryChange(res.nextItems);
    },
    [settings, inventoryItems, selectedWarehouseId, handleInventoryChange]
  );

  const handleInvoiceCreated = (invoice: SavedInvoiceRecord) => {
    setInvoices((prev) => {
      const nextList = [invoice, ...prev];
      persistInvoices(nextList);
      return nextList;
    });

    const nextSeq = Number(settings.billing?.nextInvoiceSequence || 1) + 1;
    const updatedSettings: ErpSettingsState = {
      ...settings,
      billing: {
        ...settings.billing,
        nextInvoiceSequence: nextSeq,
      },
    };
    setSettings(updatedSettings);
    persistSettings(updatedSettings);
  };

  const handleCustomerAccountsChange = (
    nextAccounts: CustomerLedgerAccount[]
  ) => {
    setCustomerAccounts(nextAccounts);
    persistCustomerLedger(nextAccounts);
  };

  const handleSupplierAccountsChange = (
    nextAccounts: SupplierLedgerAccount[]
  ) => {
    setSupplierAccounts(nextAccounts);
    persistSupplierLedger(nextAccounts);
  };

  const handleExpensesChange = (nextExpenses: ExpenseRecord[]) => {
    setExpenses(nextExpenses);
    persistExpenses(nextExpenses);
  };

  const handleSelectWarehouse = (warehouseId: string) => {
    const cleanWarehouses = sanitizeWarehouses(settings.warehouses);
    const validId = cleanWarehouses.some((w) => w.id === warehouseId)
      ? warehouseId
      : cleanWarehouses[0]?.id ?? MAIN_WAREHOUSE_ID;

    setSelectedWarehouseId(validId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(WAREHOUSE_STORAGE_KEY, validId);
    }
  };

  const handleToggleThemeMode = () => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, next);
      return next;
    });
  };

  const handleSaveSettings = (nextSettings: ErpSettingsState) => {
    const cleanWarehouses = sanitizeWarehouses(nextSettings.warehouses);
    const updated: ErpSettingsState = {
      ...nextSettings,
      warehouses: cleanWarehouses,
    };
    setSettings(updated);
    persistSettings(updated);

    if (!cleanWarehouses.some((w) => w.id === selectedWarehouseId)) {
      const fallbackId = cleanWarehouses[0]?.id ?? MAIN_WAREHOUSE_ID;
      setSelectedWarehouseId(fallbackId);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(WAREHOUSE_STORAGE_KEY, fallbackId);
      }
    }
  };

  const handleLogout = () => {
    if (
      settings.security?.requireConfirmOnLogout &&
      typeof window !== "undefined"
    ) {
      const ok = window.confirm("Logout?");
      if (!ok) return;
    }

    const rememberEmail =
      settings.security?.activeEmail || settings.security?.savedLoginEmail || "";

    const next: ErpSettingsState = {
      ...settings,
      security: {
        ...settings.security,
        savedLoginEmail: rememberEmail,
        isLoggedIn: false,
      },
    };

    setSettings(next);
    persistSettings(next);
  };

  const handleAuthSuccess = (nextSettings: ErpSettingsState) => {
    const cleanWarehouses = sanitizeWarehouses(nextSettings.warehouses);
    const updated: ErpSettingsState = {
      ...nextSettings,
      warehouses: cleanWarehouses,
    };
    setSettings(updated);
    persistSettings(updated);

    if (canUserAccessTab(updated, "dashboard")) {
      setActiveTab("dashboard");
    } else if (!canUserAccessTab(updated, activeTab)) {
      const firstAllowed = NAV_TABS.find((t) => canUserAccessTab(updated, t.id));
      if (firstAllowed) setActiveTab(firstAllowed.id);
    }
  };

  const activeWarehouses = sanitizeWarehouses(settings.warehouses);
  const isLoggedIn = Boolean(settings.security?.isLoggedIn);
  const isModuleLockedByPayment =
    isLoggedIn &&
    activeTab !== "settings" &&
    (isCurrentSessionBlockedByExpiry(settings) || isPaidServiceLocked(settings));

  const allowedTabs = NAV_TABS.filter((t) =>
    canUserAccessTab(settings, t.id)
  ).map((t) => t.id);

  const activeTabLabel =
    NAV_TABS.find((t) => t.id === activeTab)?.label ?? "";

  const themeVars = getThemeCssVariables(
    themeMode,
    THEME_CONFIG
  ) as React.CSSProperties;

  if (!hydrated) {
    return (
      <div
        style={{
          ...themeVars,
          backgroundColor: "var(--sbt-page-bg)",
          color: "var(--sbt-text-main)",
          fontFamily: "var(--sbt-font-family)",
        }}
        className="h-screen w-screen overflow-hidden"
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <div
        style={{
          ...themeVars,
          backgroundColor: "var(--sbt-page-bg)",
          color: "var(--sbt-text-main)",
          fontFamily: "var(--sbt-font-family)",
          fontSize: "var(--sbt-font-size)",
        }}
        className="h-screen w-screen overflow-hidden"
      >
        <AuthUi
          settings={settings}
          themeMode={themeMode}
          onToggleThemeMode={handleToggleThemeMode}
          onAuthSuccess={handleAuthSuccess}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        ...themeVars,
        backgroundColor: "var(--sbt-page-bg)",
        color: "var(--sbt-text-main)",
        fontFamily: "var(--sbt-font-family)",
        fontSize: "var(--sbt-font-size)",
      }}
      className="h-screen w-screen flex flex-col overflow-hidden transition-colors duration-150"
    >
      <TopNavbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        allowedTabs={allowedTabs}
        warehouses={activeWarehouses}
        selectedWarehouseId={selectedWarehouseId}
        onSelectWarehouse={handleSelectWarehouse}
        themeMode={themeMode}
        onToggleThemeMode={handleToggleThemeMode}
        onLogout={handleLogout}
        companyName={settings.company.name}
        companyTagline={settings.company.tagline}
      />

      <main
        style={{ maxWidth: "var(--sbt-max-width)" }}
        className="mx-auto w-full flex-1 overflow-hidden px-4 py-3"
      >
        {activeTab === "dashboard" ? (
          <div className="h-full overflow-hidden">
            <DashboardUi
              settings={settings}
              invoices={invoices}
              expenses={expenses}
              customerAccounts={customerAccounts}
              supplierAccounts={supplierAccounts}
              inventoryItems={inventoryItems}
              selectedWarehouseId={selectedWarehouseId}
              onNavigateTab={setActiveTab}
            />
          </div>
        ) : activeTab === "settings" ? (
          <div className="h-full overflow-hidden">
            <SettingsUi
              settings={settings}
              onChangeSettings={setSettings}
              onSaveSettings={handleSaveSettings}
              onLogout={handleLogout}
            />
          </div>
        ) : activeTab === "inventory" ? (
          <div className="h-full overflow-hidden">
            <InventoryUi
              settings={settings}
              items={inventoryItems}
              selectedWarehouseId={selectedWarehouseId}
              onItemsChange={handleInventoryChange}
            />
          </div>
        ) : activeTab === "new-invoice" ? (
          <div className="h-full overflow-hidden">
            <NewInvoiceUi
              settings={settings}
              catalogItems={inventoryItems}
              selectedWarehouseId={selectedWarehouseId}
              onInventoryChange={handleInventoryChange}
              onInvoiceCreated={handleInvoiceCreated}
            />
          </div>
        ) : activeTab === "invoice-history" ? (
          <div className="h-full overflow-hidden">
            <InvoiceHistoryUi
              settings={settings}
              invoices={invoices}
              selectedWarehouseId={selectedWarehouseId}
              onInvoicesChange={handleInvoicesChange}
              onReturnOrderAndDeleteInvoice={handleReturnOrderAndDeleteInvoice}
            />
          </div>
        ) : activeTab === "customer-ledger" ? (
          <div className="h-full overflow-hidden">
            <CustomerLedgerUi
              settings={settings}
              accounts={customerAccounts}
              selectedWarehouseId={selectedWarehouseId}
              onAccountsChange={handleCustomerAccountsChange}
            />
          </div>
        ) : activeTab === "supplier-ledger" ? (
          <div className="h-full overflow-hidden">
            <SupplierLedgerUi
              settings={settings}
              accounts={supplierAccounts}
              selectedWarehouseId={selectedWarehouseId}
              onAccountsChange={handleSupplierAccountsChange}
            />
          </div>
        ) : activeTab === "expenses" ? (
          <div className="h-full overflow-hidden">
            <ExpensesUi
              settings={settings}
              expenses={expenses}
              selectedWarehouseId={selectedWarehouseId}
              onExpensesChange={handleExpensesChange}
            />
          </div>
        ) : activeTab === "reports" ? (
          <div className="h-full overflow-hidden">
            <ReportsUi
              settings={settings}
              invoices={invoices}
              expenses={expenses}
              customerAccounts={customerAccounts}
              supplierAccounts={supplierAccounts}
              inventoryItems={inventoryItems}
              selectedWarehouseId={selectedWarehouseId}
            />
          </div>
        ) : (
          <SurfaceCard className="h-full overflow-hidden">
            <span
              style={{ color: "var(--sbt-text-muted)" }}
              className="text-xs"
            >
              {activeTabLabel}
            </span>
          </SurfaceCard>
        )}
      </main>

      {/* Paid Service / 30-Day Subscription Lock Across All Modules */}
      <ModalDialog
        open={isModuleLockedByPayment}
        onClose={() => {}}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setActiveTab("settings")}
            >
              Settings
            </ActionButton>
            <ActionButton variant="secondary" onClick={handleLogout}>
              Logout
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-2 pt-1 text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <Lock
              style={{ color: "var(--sbt-danger)" }}
              className="h-4 w-4 shrink-0"
            />
            <span>
              {settings.paidService?.expiredBlockMessage ||
                "Paid software license required. Modules remain locked until payment is settled."}
            </span>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}