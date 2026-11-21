"use client";

import React, { useEffect, useState } from "react";
import { Lock, LogIn } from "lucide-react";
import { TopNavbar } from "@/components/layout/TopNavbar.ui";
import { NAV_TABS } from "@/components/layout/TopNavbar.logic";
import {
  ActionButton,
  ModalDialog,
  SurfaceCard,
  TextInput,
} from "@/components/ui";
import {
  getThemeCssVariables,
  THEME_CONFIG,
  ThemeMode,
} from "@/config/theme.config";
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
  const [loginEmail, setLoginEmail] = useState<string>(
    DEFAULT_ERP_SETTINGS.security.savedLoginEmail
  );
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [loginError, setLoginError] = useState<string>("");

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

    setSettings(normalizedLoaded);
    setSelectedWarehouseId(validWh);
    setThemeMode(resolvedMode);
    setActiveTab(initialTab);
    setLoginEmail(
      normalizedLoaded.security?.savedLoginEmail ||
        normalizedLoaded.security?.activeEmail ||
        ""
    );
    setHydrated(true);

    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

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
    setLoginEmail(rememberEmail);
    setLoginPassword("");
    setLoginError("");
  };

  const handleLoginSubmit = () => {
    const trimmedEmail = (loginEmail ?? "").trim().toLowerCase();
    const enteredPassword = loginPassword ?? "";

    if (!trimmedEmail) {
      setLoginError("Email required.");
      return;
    }
    if (!enteredPassword.trim()) {
      setLoginError("Password required.");
      return;
    }

    const usersList = Array.isArray(settings.users) ? settings.users : [];
    const matchedUser = usersList.find(
      (u) =>
        (u.email ?? "").trim().toLowerCase() === trimmedEmail &&
        u.isActive !== false
    );

    const configuredPassword = (matchedUser?.password ?? "").trim();
    if (configuredPassword && configuredPassword !== enteredPassword) {
      setLoginError("Invalid password.");
      return;
    }

    const adminEmail = (settings.paidService?.softwareAdminEmail ?? "")
      .trim()
      .toLowerCase();
    const isAdminLogin =
      matchedUser?.roleId === "role-admin" ||
      (Boolean(adminEmail) && trimmedEmail === adminEmail) ||
      usersList.length === 0;

    const next: ErpSettingsState = {
      ...settings,
      security: {
        ...settings.security,
        activeUserId:
          matchedUser?.id ?? settings.security?.activeUserId ?? "usr-admin-1",
        activeEmail: trimmedEmail,
        savedLoginEmail: trimmedEmail,
        isLoggedIn: true,
      },
      paidService: {
        ...settings.paidService,
        isSoftwareAdmin: Boolean(isAdminLogin),
      },
    };

    setSettings(next);
    persistSettings(next);
    setLoginPassword("");
    setLoginError("");

    if (canUserAccessTab(next, "dashboard")) {
      setActiveTab("dashboard");
    } else if (!canUserAccessTab(next, activeTab)) {
      const firstAllowed = NAV_TABS.find((t) => canUserAccessTab(next, t.id));
      if (firstAllowed) setActiveTab(firstAllowed.id);
    }
  };

  const activeWarehouses = sanitizeWarehouses(settings.warehouses);
  const isLoggedIn = Boolean(settings.security?.isLoggedIn);
  const isExpiredLocked =
    isLoggedIn && isCurrentSessionBlockedByExpiry(settings);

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
        {activeTab === "settings" ? (
          <div className="h-full overflow-hidden">
            <SettingsUi
              settings={settings}
              onChangeSettings={setSettings}
              onSaveSettings={handleSaveSettings}
              onLogout={handleLogout}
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

      {/* Login Modal */}
      <ModalDialog
        open={!isLoggedIn}
        onClose={() => {}}
        maxWidthClass="max-w-sm"
        footer={
          <ActionButton
            variant="primary"
            icon={<LogIn className="h-3.5 w-3.5" />}
            onClick={handleLoginSubmit}
          >
            Login
          </ActionButton>
        }
      >
        <div
          className="space-y-3 pt-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleLoginSubmit();
            }
          }}
        >
          <TextInput
            label="Email"
            type="email"
            autoComplete="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
          />
          <TextInput
            label="Password"
            type="password"
            autoComplete="current-password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
          />
          {loginError && (
            <div style={{ color: "var(--sbt-danger)" }} className="text-xs">
              {loginError}
            </div>
          )}
        </div>
      </ModalDialog>

      {/* 30-Day Subscription Expired Auto-Lock Modal */}
      <ModalDialog
        open={isExpiredLocked}
        onClose={() => {}}
        maxWidthClass="max-w-md"
        footer={
          <ActionButton variant="secondary" onClick={handleLogout}>
            Logout
          </ActionButton>
        }
      >
        <div className="space-y-2 pt-1 text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <Lock
              style={{ color: "var(--sbt-danger)" }}
              className="h-4 w-4 shrink-0"
            />
            <span>{settings.paidService?.expiredBlockMessage}</span>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}