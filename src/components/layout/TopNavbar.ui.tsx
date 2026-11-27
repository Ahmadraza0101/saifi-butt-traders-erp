"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  BookUser,
  Building2,
  FilePlus2,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  Truck,
  X,
} from "lucide-react";
import { ActionButton, SelectInput } from "@/components/ui";
import { THEME_CONFIG, ThemeMode } from "@/config/theme.config";
import { TabId, Warehouse } from "@/types/erp.types";
import { isTabActive, NAV_TABS } from "./TopNavbar.logic";

interface TopNavbarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  allowedTabs?: TabId[];
  warehouses: Warehouse[];
  selectedWarehouseId: string;
  onSelectWarehouse: (warehouseId: string) => void;
  themeMode: ThemeMode;
  onToggleThemeMode: () => void;
  onLogout: () => void;
  companyName?: string;
  companyTagline?: string;
}

const WAREHOUSE_PERSIST_KEY = "sbt_erp_selected_warehouse_v1";

const TAB_ICONS: Record<TabId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  "new-invoice": <FilePlus2 className="h-4 w-4 shrink-0" />,
  "invoice-history": <History className="h-4 w-4 shrink-0" />,
  inventory: <Package className="h-4 w-4 shrink-0" />,
  expenses: <Receipt className="h-4 w-4 shrink-0" />,
  reports: <BarChart3 className="h-4 w-4 shrink-0" />,
  "customer-ledger": <BookUser className="h-4 w-4 shrink-0" />,
  "supplier-ledger": <Truck className="h-4 w-4 shrink-0" />,
  settings: <Settings className="h-4 w-4 shrink-0" />,
};

function getWarehouseDisplayLabel(
  warehouse: Warehouse,
  fallbackName: string
): string {
  const name = (warehouse?.name ?? "").trim() || fallbackName || "Warehouse";
  const code = (warehouse?.code ?? "").trim();
  return code ? `${name} (${code})` : name;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeTab,
  onSelectTab,
  allowedTabs,
  warehouses,
  selectedWarehouseId,
  onSelectWarehouse,
  themeMode,
  onToggleThemeMode,
  onLogout,
  companyName = THEME_CONFIG.brand.name,
  companyTagline,
}) => {
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const warehouseOptions = useMemo(() => {
    const validWarehouses = Array.isArray(warehouses)
      ? warehouses.filter(
          (w) =>
            w &&
            w.id !== "ALL_PAKISTAN" &&
            (w.name ?? "").trim().toLowerCase() !== "all pakistan"
        )
      : [];

    return validWarehouses.length > 0
      ? validWarehouses.map((wh) => ({
          value: wh.id,
          label: getWarehouseDisplayLabel(wh, companyName),
        }))
      : [{ value: "default-wh", label: companyName }];
  }, [warehouses, companyName]);

  const preferredWarehouseId = useMemo(() => {
    const savedWarehouse =
      typeof window !== "undefined"
        ? window.localStorage.getItem(WAREHOUSE_PERSIST_KEY)
        : null;

    if (
      selectedWarehouseId &&
      warehouseOptions.some((o) => o.value === selectedWarehouseId)
    ) {
      return selectedWarehouseId;
    }

    if (
      savedWarehouse &&
      warehouseOptions.some((o) => o.value === savedWarehouse)
    ) {
      return savedWarehouse;
    }

    return warehouseOptions[0]?.value ?? "";
  }, [selectedWarehouseId, warehouseOptions]);

  const handleWarehouseChange = (nextWarehouseId: string) => {
    if (!nextWarehouseId) return;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(WAREHOUSE_PERSIST_KEY, nextWarehouseId);
    }
    onSelectWarehouse(nextWarehouseId);
  };

  const visibleTabs = allowedTabs
    ? NAV_TABS.filter((t) => allowedTabs.includes(t.id))
    : NAV_TABS;

  const activeTabLabel =
    NAV_TABS.find((t) => t.id === activeTab)?.label ?? "Workspace";
  const canViewReports = visibleTabs.some((t) => t.id === "reports");
  const taglineText = (companyTagline ?? "").trim();

  const handleChooseTab = (tabId: TabId) => {
    onSelectTab(tabId);
    setDrawerOpen(false);
  };

  return (
    <>
      <header
        style={{
          backgroundColor: "var(--sbt-navbar-bg)",
          color: "var(--sbt-navbar-text)",
          borderBottom: "1px solid var(--sbt-navbar-border)",
        }}
        className="print:hidden sticky top-0 z-50 w-full overflow-visible backdrop-blur-md"
      >
        <div
          style={{
            maxWidth: "var(--sbt-max-width)",
            minHeight: "60px",
          }}
          className="mx-auto flex items-center justify-between gap-4 px-4 py-2.5 overflow-visible"
        >
          {/* Left + Middle (Business Name <-> Active Tab <-> Warehouse Dropdown) */}
          <div className="flex flex-1 items-center justify-between gap-3 min-w-0 overflow-visible">
            <div className="flex items-center gap-3 min-w-0">
              <ActionButton
                variant="secondary"
                aria-label="Open Navigation Menu"
                onClick={() => setDrawerOpen(true)}
                icon={<Menu className="h-4 w-4" />}
                className="px-3 py-2 shrink-0"
              />

              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  style={{
                    backgroundColor: "var(--sbt-primary)",
                    color: "var(--sbt-primary-text)",
                    borderRadius: "var(--sbt-input-radius)",
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center shadow-sm"
                >
                  <Building2 className="h-4 w-4" />
                </div>

                <div className="min-w-0 leading-tight">
                  <div className="truncate text-sm font-bold tracking-tight">
                    {companyName}
                  </div>
                  {taglineText && (
                    <div
                      style={{ color: "var(--sbt-navbar-muted)" }}
                      className="truncate text-xs mt-0.5"
                    >
                      {taglineText}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Center Between Business Name & Warehouse Dropdown */}
            <div className="flex flex-1 items-center justify-center min-w-0 px-2">
              <div
                style={{
                  backgroundColor: "var(--sbt-subtle-bg)",
                  color: "var(--sbt-text-main)",
                  border: "1px solid var(--sbt-border)",
                  borderRadius: "var(--sbt-input-radius)",
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                {TAB_ICONS[activeTab]}
                <span>{activeTabLabel}</span>
              </div>
            </div>

            {/* Warehouse Dropdown */}
            <div className="relative z-50 hidden sm:block w-56 shrink-0 overflow-visible">
              <SelectInput
                aria-label="Select Warehouse"
                value={preferredWarehouseId}
                onChange={(e) => handleWarehouseChange(e.target.value)}
                options={warehouseOptions}
                className="relative z-50 text-xs"
              />
            </div>
          </div>

          {/* Right Action Buttons: Reports + Theme + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            {canViewReports && (
              <ActionButton
                variant={activeTab === "reports" ? "primary" : "secondary"}
                onClick={() => handleChooseTab("reports")}
                icon={<BarChart3 className="h-4 w-4" />}
                className="px-3 py-2 text-xs font-semibold shrink-0"
              >
                <span>Reports</span>
              </ActionButton>
            )}

            <ActionButton
              variant="secondary"
              aria-label="Toggle Theme Mode"
              onClick={onToggleThemeMode}
              icon={
                themeMode === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )
              }
              className="px-3 py-2 shrink-0"
            />

            <ActionButton
              variant="secondary"
              aria-label="Logout"
              onClick={onLogout}
              icon={<LogOut className="h-4 w-4" />}
              className="px-3 py-2 text-xs shrink-0"
            >
              <span>Logout</span>
            </ActionButton>
          </div>
        </div>
      </header>

      {/* Collapsible Left Drawer (Fixed / No Scroll) */}
      {drawerOpen && (
        <div
          style={{ backgroundColor: "rgba(0, 0, 0, 0.6)" }}
          className="fixed inset-0 z-50 flex overflow-hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            style={{
              backgroundColor: "var(--sbt-navbar-bg)",
              color: "var(--sbt-navbar-text)",
              borderRight: "1px solid var(--sbt-navbar-border)",
            }}
            className="flex h-screen w-72 max-w-[85vw] flex-col justify-between overflow-hidden p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-3 overflow-hidden">
              <div
                style={{ borderBottom: "1px solid var(--sbt-navbar-border)" }}
                className="flex items-center justify-between pb-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    style={{
                      backgroundColor: "var(--sbt-primary)",
                      color: "var(--sbt-primary-text)",
                      borderRadius: "var(--sbt-input-radius)",
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center"
                  >
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div className="leading-tight min-w-0">
                    <div className="truncate text-xs font-bold">
                      {companyName}
                    </div>
                    {taglineText && (
                      <div
                        style={{ color: "var(--sbt-navbar-muted)" }}
                        className="truncate text-[11px]"
                      >
                        {taglineText}
                      </div>
                    )}
                  </div>
                </div>

                <ActionButton
                  variant="ghost"
                  aria-label="Close Navigation Menu"
                  onClick={() => setDrawerOpen(false)}
                  icon={<X className="h-4 w-4" />}
                  className="border-0 px-2 py-1.5 shrink-0"
                />
              </div>

              <div className="space-y-1">
                <div
                  style={{ color: "var(--sbt-navbar-muted)" }}
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <MapPin
                    style={{ color: "var(--sbt-primary)" }}
                    className="h-3.5 w-3.5"
                  />
                  <span>Warehouse</span>
                </div>
                <SelectInput
                  aria-label="Select Warehouse"
                  value={preferredWarehouseId}
                  onChange={(e) => handleWarehouseChange(e.target.value)}
                  options={warehouseOptions}
                />
              </div>

              <nav aria-label="Drawer Navigation" className="space-y-0.5">
                {visibleTabs.map((tab) => {
                  const active = isTabActive(activeTab, tab.id);
                  return (
                    <ActionButton
                      key={tab.id}
                      variant={active ? "primary" : "ghost"}
                      icon={TAB_ICONS[tab.id]}
                      fullWidth
                      onClick={() => handleChooseTab(tab.id)}
                      className="justify-start border-0 px-3 py-2 text-xs"
                    >
                      {tab.label}
                    </ActionButton>
                  );
                })}
              </nav>
            </div>

            <div
              style={{ borderTop: "1px solid var(--sbt-navbar-border)" }}
              className="pt-2.5 space-y-1.5 shrink-0"
            >
              <ActionButton
                variant="secondary"
                fullWidth
                onClick={onToggleThemeMode}
                icon={
                  themeMode === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )
                }
                className="justify-start px-3 py-2 text-xs"
              >
                <span>
                  {themeMode === "dark" ? "Light Mode" : "Dark Mode"}
                </span>
              </ActionButton>

              <ActionButton
                variant="ghost"
                fullWidth
                onClick={() => {
                  setDrawerOpen(false);
                  onLogout();
                }}
                icon={<LogOut className="h-4 w-4" />}
                className="justify-start px-3 py-2 text-xs"
              >
                <span>Logout</span>
              </ActionButton>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};