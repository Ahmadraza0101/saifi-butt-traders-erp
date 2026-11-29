"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  LogOut,
  MapPin,
  PackageCheck,
  Percent,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
  UserCog,
  Users,
} from "lucide-react";
import { NAV_TABS } from "@/components/layout/TopNavbar.logic";
import {
  ActionButton,
  CheckboxField,
  ModalDialog,
  SearchBar,
  SelectInput,
  SurfaceCard,
  TextAreaInput,
  TextInput,
  ToolbarRow,
} from "@/components/ui";
import {
  ErpSettingsState,
  PermissionAction,
  PriceTierKey,
  SalesAgent,
  SystemUser,
  UserRole,
  Warehouse,
} from "@/types/erp.types";
import {
  cloneSettingsState,
  createEmptyRole,
  createEmptySalesAgent,
  createEmptySystemUser,
  createEmptyWarehouse,
  CreditLimitBehavior,
  DEFAULT_ERP_SETTINGS,
  deleteRoleById,
  deleteSalesAgentById,
  deleteSystemUserById,
  deleteWarehouseById,
  exportSettingsJson,
  ExtendedSettingsState,
  formatInvoiceNumberPreview,
  InvoiceNumberPattern,
  parseImportedSettingsJson,
  parseInputNumber,
  SettingsSectionId,
  toggleRoleAction,
  toggleRoleTabAllowed,
  updatePriceTier,
  upsertRole,
  upsertSalesAgent,
  upsertSystemUser,
  upsertWarehouse,
  validateSettingsDetailed,
  ValidationIssue,
} from "./Settings.logic";

interface SettingsUiProps {
  settings: ErpSettingsState;
  onChangeSettings: (next: ErpSettingsState) => void;
  onSaveSettings: (next: ErpSettingsState) => boolean | void;
  onLogout: () => void;
}

type VisibleSectionId = Exclude<SettingsSectionId, "paid-service">;

const SECTION_ITEMS: {
  id: VisibleSectionId;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: "company", label: "Company Profile", icon: <Building2 className="h-3.5 w-3.5" /> },
  { id: "warehouses", label: "Warehouses", icon: <MapPin className="h-3.5 w-3.5" /> },
  { id: "roles-permissions", label: "Roles & Permissions", icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: "users", label: "User Accounts", icon: <UserCog className="h-3.5 w-3.5" /> },
  { id: "pricing", label: "Price Tiers", icon: <Percent className="h-3.5 w-3.5" /> },
  { id: "sales-team", label: "Salesmen & Agencies", icon: <Users className="h-3.5 w-3.5" /> },
  { id: "billing", label: "Tax & Invoice No.", icon: <Receipt className="h-3.5 w-3.5" /> },
  { id: "inventory-rules", label: "Inventory Rules", icon: <PackageCheck className="h-3.5 w-3.5" /> },
  { id: "payments", label: "Payment Modes", icon: <CreditCard className="h-3.5 w-3.5" /> },
  { id: "security-backup", label: "Session & Backup", icon: <Database className="h-3.5 w-3.5" /> },
];

const ACTION_KEYS: PermissionAction[] = ["view", "create", "edit", "delete"];

const MONTH_OPTIONS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export const SettingsUi: React.FC<SettingsUiProps> = ({
  settings,
  onChangeSettings,
  onSaveSettings,
  onLogout,
}) => {
  const [activeSection, setActiveSection] = useState<VisibleSectionId>("company");
  const [warehouseSearch, setWarehouseSearch] = useState<string>("");
  const [agentSearch, setAgentSearch] = useState<string>("");
  const [userSearch, setUserSearch] = useState<string>("");
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    settings.roles[0]?.id ?? ""
  );
  const [backupText, setBackupText] = useState<string>("");
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [savedNotice, setSavedNotice] = useState<string>("Settings saved");
  const [savedOpen, setSavedOpen] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState<boolean>(false);
  const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const baselineRef = useRef<ExtendedSettingsState>(
    cloneSettingsState(settings as ExtendedSettingsState)
  );
  const extSettings = settings as ExtendedSettingsState;

  useEffect(() => {
    if (!isDirty) {
      baselineRef.current = cloneSettingsState(extSettings);
    }
  }, [extSettings, isDirty]);

  useEffect(() => {
    if (!settings.roles.some((r) => r.id === selectedRoleId)) {
      setSelectedRoleId(settings.roles[0]?.id ?? "");
    }
  }, [settings.roles, selectedRoleId]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const markDirtyChange = (next: ExtendedSettingsState) => {
    setIsDirty(true);
    onChangeSettings(cloneSettingsState(next));
  };

  const handleDiscardChanges = () => {
    const reverted = cloneSettingsState(baselineRef.current);
    setIssues([]);
    setConfirmDeleteId(null);
    setConfirmDeleteRoleId(null);
    setIsDirty(false);
    onChangeSettings(reverted);
  };

  const commitSave = (
    payload: ExtendedSettingsState,
    successMessage: string
  ): boolean => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      const cloned = cloneSettingsState(payload);
      const result = onSaveSettings(cloned);
      if (result === false) {
        setIssues([
          {
            message: "Unable to save settings. Check storage or parent handler.",
            section: "security-backup",
          },
        ]);
        return false;
      }
      baselineRef.current = cloneSettingsState(cloned);
      setIssues([]);
      setSavedNotice(successMessage);
      setIsDirty(false);
      setSavedOpen(true);
      return true;
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : "Unexpected error while saving settings.";
      setIssues([{ message: errMsg, section: "security-backup" }]);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const activeRole =
    settings.roles.find((r) => r.id === selectedRoleId) ?? settings.roles[0];

  const handleSave = () => {
    const validationIssues = validateSettingsDetailed(settings);
    if (validationIssues.length > 0) {
      setIssues(validationIssues);
      return;
    }
    commitSave(extSettings, "Settings saved");
  };

  const handleRequestLogout = () => {
    if (settings.security.requireConfirmOnLogout || isDirty) {
      setConfirmLogoutOpen(true);
      return;
    }
    onLogout();
  };

  const handleAddWarehouse = () => {
    const fresh = createEmptyWarehouse();
    markDirtyChange({
      ...extSettings,
      warehouses: upsertWarehouse(settings.warehouses, fresh),
    });
  };

  const handleUpdateWarehouse = (updated: Warehouse) => {
    markDirtyChange({
      ...extSettings,
      warehouses: upsertWarehouse(settings.warehouses, updated),
    });
  };

  const handleRemoveWarehouse = (id: string) => {
    const remainingWarehouses = deleteWarehouseById(settings.warehouses, id);
    const fallbackWh =
      remainingWarehouses.find((w) => w.isActive)?.id ??
      remainingWarehouses[0]?.id ??
      "ALL_PAKISTAN";
    const nextDefaultWh =
      extSettings.defaultWarehouseId === id
        ? remainingWarehouses.find((w) => w.isActive)?.id ??
          remainingWarehouses[0]?.id ??
          ""
        : extSettings.defaultWarehouseId;

    const nextUsers = settings.users.map((u) =>
      u.assignedWarehouseId === id
        ? { ...u, assignedWarehouseId: fallbackWh }
        : u
    );
    const nextAgents = settings.salesAgents.map((a) =>
      a.assignedWarehouseId === id
        ? { ...a, assignedWarehouseId: fallbackWh }
        : a
    );
    setConfirmDeleteId(null);
    markDirtyChange({
      ...extSettings,
      defaultWarehouseId: nextDefaultWh,
      warehouses: remainingWarehouses,
      users: nextUsers,
      salesAgents: nextAgents,
    });
  };

  const handleAddRole = () => {
    const fresh = createEmptyRole();
    markDirtyChange({
      ...extSettings,
      roles: upsertRole(settings.roles, fresh),
    });
    setSelectedRoleId(fresh.id);
  };

  const handleUpdateRole = (updated: UserRole) => {
    markDirtyChange({
      ...extSettings,
      roles: upsertRole(settings.roles, updated),
    });
  };

  const handleRemoveRole = (id: string) => {
    const nextRoles = deleteRoleById(settings.roles, id);
    const fallbackRoleId = nextRoles[0]?.id ?? "role-admin";
    const nextUsers = settings.users.map((u) =>
      u.roleId === id ? { ...u, roleId: fallbackRoleId } : u
    );
    setConfirmDeleteRoleId(null);
    markDirtyChange({
      ...extSettings,
      roles: nextRoles,
      users: nextUsers,
    });
    if (selectedRoleId === id) {
      setSelectedRoleId(fallbackRoleId);
    }
  };

  const handleAddUser = () => {
    const defaultRole = settings.roles[0]?.id ?? "role-admin";
    const defaultWh = extSettings.defaultWarehouseId || "ALL_PAKISTAN";
    const fresh = createEmptySystemUser(defaultRole, defaultWh);
    markDirtyChange({
      ...extSettings,
      users: upsertSystemUser(settings.users, fresh),
    });
  };

  const handleUpdateUser = (updated: SystemUser) => {
    markDirtyChange({
      ...extSettings,
      users: upsertSystemUser(settings.users, updated),
    });
  };

  const handleRemoveUser = (id: string) => {
    setConfirmDeleteId(null);
    markDirtyChange({
      ...extSettings,
      users: deleteSystemUserById(settings.users, id),
    });
  };

  const handleTierChange = (
    key: PriceTierKey,
    field: "defaultDiscountPercent" | "creditDays" | "maxCreditLimit",
    value: number
  ) => {
    markDirtyChange({
      ...extSettings,
      priceTiers: updatePriceTier(settings.priceTiers, key, {
        [field]: Number.isFinite(value) ? value : 0,
      }),
    });
  };

  const handleAddAgent = () => {
    const defaultWh = extSettings.defaultWarehouseId || "";
    const fresh = createEmptySalesAgent(defaultWh);
    markDirtyChange({
      ...extSettings,
      salesAgents: upsertSalesAgent(settings.salesAgents, fresh),
    });
  };

  const handleUpdateAgent = (updated: SalesAgent) => {
    markDirtyChange({
      ...extSettings,
      salesAgents: upsertSalesAgent(settings.salesAgents, updated),
    });
  };

  const handleRemoveAgent = (id: string) => {
    setConfirmDeleteId(null);
    markDirtyChange({
      ...extSettings,
      salesAgents: deleteSalesAgentById(settings.salesAgents, id),
    });
  };

  const handleExportBackup = () => {
    const exportedAt = new Date().toISOString();
    const withTimestamp: ExtendedSettingsState = {
      ...extSettings,
      lastBackupAtIso: exportedAt,
    };
    const json = exportSettingsJson(withTimestamp);
    setBackupText(json);
    onChangeSettings(cloneSettingsState(withTimestamp));
    try {
      onSaveSettings(cloneSettingsState(withTimestamp));
      baselineRef.current = cloneSettingsState(withTimestamp);
    } catch {
      // keep exported text usable even if parent save fails
    }
    try {
      const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sbt-erp-settings-${exportedAt.slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // textarea fallback remains available
    }
    setSavedNotice("Backup exported & timestamp recorded");
    setSavedOpen(true);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setBackupText(text);
    };
    reader.onerror = () => {
      setIssues([
        {
          message: "Failed to read selected backup file.",
          section: "security-backup",
        },
      ]);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleImportBackup = () => {
    if (!backupText.trim()) {
      setIssues([
        {
          message: "Paste JSON backup or select a backup file first.",
          section: "security-backup",
        },
      ]);
      return;
    }
    const imported = parseImportedSettingsJson(backupText);
    if (!imported) {
      setIssues([
        {
          message: "Invalid JSON backup format.",
          section: "security-backup",
        },
      ]);
      return;
    }
    const validationIssues = validateSettingsDetailed(imported);
    if (validationIssues.length > 0) {
      setIssues(validationIssues);
      return;
    }
    const finalized: ExtendedSettingsState = {
      ...(imported as ExtendedSettingsState),
      lastBackupAtIso: new Date().toISOString(),
    };
    onChangeSettings(cloneSettingsState(finalized));
    if (commitSave(finalized, "Backup imported & applied")) {
      setBackupText("");
    }
  };

  const handleResetDefaults = () => {
    setConfirmResetOpen(false);
    const freshDefaults = cloneSettingsState(DEFAULT_ERP_SETTINGS);
    onChangeSettings(freshDefaults);
    if (commitSave(freshDefaults, "Default settings restored")) {
      setSelectedRoleId(freshDefaults.roles[0]?.id ?? "");
    }
  };

  const filteredWarehouses = useMemo(() => {
    const q = warehouseSearch.trim().toLowerCase();
    if (!q) return settings.warehouses;
    return settings.warehouses.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.managerName.toLowerCase().includes(q)
    );
  }, [settings.warehouses, warehouseSearch]);

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    if (!q) return settings.salesAgents;
    return settings.salesAgents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.assignedRegions.toLowerCase().includes(q)
    );
  }, [settings.salesAgents, agentSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return settings.users;
    return settings.users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q)
    );
  }, [settings.users, userSearch]);

  const warehouseOptions = useMemo(
    () =>
      settings.warehouses.map((w) => ({
        value: w.id,
        label: w.name || w.code,
      })),
    [settings.warehouses]
  );

  const userWarehouseOptions = useMemo(
    () => [{ value: "ALL_PAKISTAN", label: "All Pakistan" }, ...warehouseOptions],
    [warehouseOptions]
  );

  const roleOptions = useMemo(
    () =>
      settings.roles.map((r) => ({
        value: r.id,
        label: r.name || r.id,
      })),
    [settings.roles]
  );

  const firstIssueSection = issues[0]?.section;
  const firstIssueSectionLabel =
    SECTION_ITEMS.find((s) => s.id === firstIssueSection)?.label ?? "";

  const invoicePreview = useMemo(() => {
    const preferredWh =
      settings.warehouses.find((w) => w.id === extSettings.defaultWarehouseId) ||
      settings.warehouses.find((w) => w.isActive) ||
      settings.warehouses[0];
    const prefix = preferredWh?.invoicePrefix || "SBT-LHR";
    return formatInvoiceNumberPreview(
      prefix,
      settings.billing.nextInvoiceSequence,
      extSettings.invoiceNumberPattern,
      extSettings.invoiceSequencePadLength
    );
  }, [
    settings.warehouses,
    extSettings.defaultWarehouseId,
    settings.billing.nextInvoiceSequence,
    extSettings.invoiceNumberPattern,
    extSettings.invoiceSequencePadLength,
  ]);

  const activePaymentCount = useMemo(
    () => Object.values(settings.paymentMethods).filter(Boolean).length,
    [settings.paymentMethods]
  );

  return (
    <div className="h-full min-h-0">
      <ModalDialog
        open={issues.length > 0}
        onClose={() => setIssues([])}
        maxWidthClass="max-w-md"
        footer={
          <div className="flex items-center gap-2">
            {firstIssueSection && firstIssueSection !== activeSection && (
              <ActionButton
                variant="secondary"
                onClick={() => {
                  setActiveSection(firstIssueSection);
                  setIssues([]);
                }}
              >
                Go to {firstIssueSectionLabel}
              </ActionButton>
            )}
            <ActionButton variant="primary" onClick={() => setIssues([])}>
              OK
            </ActionButton>
          </div>
        }
      >
        <div className="space-y-1.5 text-xs">
          {issues.map((issue, idx) => (
            <div
              key={`${issue.section}-${idx}`}
              style={{ color: "var(--sbt-danger)" }}
            >
              {issue.message}
            </div>
          ))}
        </div>
      </ModalDialog>

      <ModalDialog
        open={savedOpen}
        onClose={() => setSavedOpen(false)}
        maxWidthClass="max-w-sm"
        footer={
          <ActionButton variant="success" onClick={() => setSavedOpen(false)}>
            Done
          </ActionButton>
        }
      >
        <div className="flex items-center gap-2.5 text-xs font-semibold">
          <CheckCircle2
            style={{ color: "var(--sbt-success)" }}
            className="h-4 w-4 shrink-0"
          />
          <span>{savedNotice}</span>
        </div>
      </ModalDialog>

      <ModalDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setConfirmResetOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              variant="danger"
              disabled={isSaving}
              onClick={handleResetDefaults}
            >
              Reset All
            </ActionButton>
          </div>
        }
      >
        <div className="text-xs leading-relaxed">
          Reset all company, warehouse, role, tax, and inventory settings back to
          default values?
        </div>
      </ModalDialog>

      <ModalDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex items-center gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => setConfirmLogoutOpen(false)}
            >
              Stay Signed In
            </ActionButton>
            <ActionButton
              variant="danger"
              onClick={() => {
                setConfirmLogoutOpen(false);
                onLogout();
              }}
            >
              Logout
            </ActionButton>
          </div>
        }
      >
        <div className="text-xs leading-relaxed">
          {isDirty
            ? "You have unsaved changes. Are you sure you want to logout now?"
            : "Are you sure you want to logout from your current session?"}
        </div>
      </ModalDialog>

      <div className="grid h-full min-h-0 grid-cols-1 gap-3 lg:grid-cols-12">
        <aside className="flex min-h-0 flex-col justify-between gap-2 lg:col-span-3">
          <div className="min-h-0 space-y-1 overflow-y-auto pr-0.5">
            {SECTION_ITEMS.map((item) => {
              const isSelected = activeSection === item.id;
              return (
                <ActionButton
                  key={item.id}
                  variant={isSelected ? "primary" : "secondary"}
                  icon={item.icon}
                  fullWidth
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setConfirmDeleteRoleId(null);
                    setActiveSection(item.id);
                  }}
                  className="justify-start px-3 py-1.5 text-xs"
                >
                  {item.label}
                </ActionButton>
              );
            })}
          </div>

          <div className="shrink-0 space-y-1.5 pt-1">
            {isDirty && (
              <div className="flex items-center justify-between gap-1 px-1">
                <span
                  style={{ color: "#fbbf24" }}
                  className="text-[11px] font-medium"
                >
                  Unsaved changes
                </span>
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  className="inline-flex items-center gap-1 text-[11px] underline opacity-80 hover:opacity-100"
                >
                  <Undo2 className="h-3 w-3" />
                  Discard
                </button>
              </div>
            )}

            <ActionButton
              variant="success"
              icon={<Save className="h-3.5 w-3.5" />}
              fullWidth
              disabled={isSaving}
              onClick={handleSave}
              className="py-2 text-xs"
            >
              {isSaving ? "Saving..." : "Save Settings"}
            </ActionButton>

            <ActionButton
              variant="secondary"
              icon={<LogOut className="h-3.5 w-3.5" />}
              fullWidth
              onClick={handleRequestLogout}
              className="py-1.5 text-xs"
            >
              Logout
            </ActionButton>
          </div>
        </aside>

        <SurfaceCard className="h-full min-h-0 overflow-y-auto lg:col-span-9">
          {/* 1. COMPANY PROFILE */}
          {activeSection === "company" && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <TextInput
                  label="Business Name"
                  value={settings.company.name ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, name: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Tagline / Line of Business"
                  value={settings.company.tagline ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, tagline: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="NTN Number"
                  value={settings.company.ntn ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, ntn: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="STRN / Sales Tax Reg"
                  value={settings.company.strn ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, strn: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Phone / WhatsApp"
                  value={settings.company.phone ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, phone: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Email"
                  type="email"
                  value={settings.company.email ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      company: { ...settings.company, email: e.target.value },
                    })
                  }
                />
              </div>

              <TextInput
                label="Head Office Address"
                value={settings.company.headOfficeAddress ?? ""}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    company: {
                      ...settings.company,
                      headOfficeAddress: e.target.value,
                    },
                  })
                }
              />

              <TextAreaInput
                label="Invoice Footer Terms"
                rows={2}
                value={settings.company.invoiceFooterNote ?? ""}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    company: {
                      ...settings.company,
                      invoiceFooterNote: e.target.value,
                    },
                  })
                }
              />
            </div>
          )}

          {/* 2. WAREHOUSES */}
          {activeSection === "warehouses" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <div className="flex flex-wrap items-center gap-2">
                    <SearchBar
                      value={warehouseSearch}
                      onChange={setWarehouseSearch}
                      placeholder="Search warehouse, city, code, or manager..."
                      className="w-full sm:w-64"
                    />
                    <SelectInput
                      value={extSettings.defaultWarehouseId ?? ""}
                      onChange={(e) =>
                        markDirtyChange({
                          ...extSettings,
                          defaultWarehouseId: e.target.value,
                        })
                      }
                      options={warehouseOptions}
                      className="w-full sm:w-48"
                    />
                  </div>
                }
                right={
                  <ActionButton
                    variant="primary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={handleAddWarehouse}
                  >
                    Add Warehouse
                  </ActionButton>
                }
              />

              <div className="space-y-3">
                {filteredWarehouses.map((wh) => {
                  const confirming = confirmDeleteId === wh.id;
                  const isDefaultWh = extSettings.defaultWarehouseId === wh.id;
                  return (
                    <SurfaceCard key={wh.id} subtle className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <TextInput
                          label="Warehouse Name"
                          compactLabel
                          value={wh.name ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              name: e.target.value,
                            })
                          }
                        />
                        <TextInput
                          label="City"
                          compactLabel
                          value={wh.city ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              city: e.target.value,
                            })
                          }
                        />
                        <TextInput
                          label="Short Code"
                          compactLabel
                          value={wh.code ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              code: e.target.value.toUpperCase(),
                            })
                          }
                        />
                        <TextInput
                          label="Invoice Prefix"
                          compactLabel
                          value={wh.invoicePrefix ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              invoicePrefix: e.target.value.toUpperCase(),
                            })
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
                        <TextInput
                          label="Manager Name"
                          compactLabel
                          value={wh.managerName ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              managerName: e.target.value,
                            })
                          }
                        />
                        <TextInput
                          label="Manager Contact"
                          compactLabel
                          value={wh.managerPhone ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              managerPhone: e.target.value,
                            })
                          }
                        />
                        <TextInput
                          label="Street / Depot Address"
                          compactLabel
                          value={wh.address ?? ""}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              address: e.target.value,
                            })
                          }
                        />
                        <div className="flex items-center justify-between gap-2 pb-1">
                          <div className="flex items-center gap-3">
                            <CheckboxField
                              label="Active"
                              checked={Boolean(wh.isActive)}
                              onChange={(e) =>
                                handleUpdateWarehouse({
                                  ...wh,
                                  isActive: e.target.checked,
                                })
                              }
                            />
                            <CheckboxField
                              label="Default"
                              checked={isDefaultWh}
                              onChange={() =>
                                markDirtyChange({
                                  ...extSettings,
                                  defaultWarehouseId: wh.id,
                                })
                              }
                            />
                          </div>
                          {confirming ? (
                            <div className="flex items-center gap-1">
                              <ActionButton
                                variant="danger"
                                onClick={() => handleRemoveWarehouse(wh.id)}
                                className="px-2 py-1"
                              >
                                Confirm
                              </ActionButton>
                              <ActionButton
                                variant="secondary"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1"
                              >
                                No
                              </ActionButton>
                            </div>
                          ) : (
                            <ActionButton
                              variant="danger"
                              icon={<Trash2 className="h-3.5 w-3.5" />}
                              onClick={() => setConfirmDeleteId(wh.id)}
                              className="px-2.5 py-1"
                            >
                              Remove
                            </ActionButton>
                          )}
                        </div>
                      </div>
                    </SurfaceCard>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. ROLES & PERMISSIONS */}
          {activeSection === "roles-permissions" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SelectInput
                    value={activeRole?.id ?? ""}
                    onChange={(e) => {
                      setConfirmDeleteRoleId(null);
                      setSelectedRoleId(e.target.value);
                    }}
                    options={roleOptions}
                    className="w-full sm:w-60"
                  />
                }
                right={
                  <div className="flex items-center gap-2">
                    {activeRole && !activeRole.isSystemRole && (
                      confirmDeleteRoleId === activeRole.id ? (
                        <div className="flex items-center gap-1.5">
                          <ActionButton
                            variant="danger"
                            onClick={() => handleRemoveRole(activeRole.id)}
                          >
                            Confirm Delete
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => setConfirmDeleteRoleId(null)}
                          >
                            Cancel
                          </ActionButton>
                        </div>
                      ) : (
                        <ActionButton
                          variant="danger"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => setConfirmDeleteRoleId(activeRole.id)}
                        >
                          Delete Role
                        </ActionButton>
                      )
                    )}
                    <ActionButton
                      variant="primary"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={handleAddRole}
                    >
                      New Role
                    </ActionButton>
                  </div>
                }
              />

              {activeRole && (
                <div className="space-y-4">
                  <SurfaceCard
                    subtle
                    className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  >
                    <TextInput
                      label="Role Title"
                      compactLabel
                      disabled={activeRole.isSystemRole}
                      value={activeRole.name ?? ""}
                      onChange={(e) =>
                        handleUpdateRole({ ...activeRole, name: e.target.value })
                      }
                    />
                    <TextInput
                      label="Description"
                      compactLabel
                      value={activeRole.description ?? ""}
                      onChange={(e) =>
                        handleUpdateRole({
                          ...activeRole,
                          description: e.target.value,
                        })
                      }
                    />
                  </SurfaceCard>

                  <div className="space-y-2">
                    {activeRole.permissions.map((perm) => {
                      const tabLabel =
                        NAV_TABS.find((t) => t.id === perm.tabId)?.label ??
                        perm.tabId;
                      return (
                        <SurfaceCard
                          key={perm.tabId}
                          subtle
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <CheckboxField
                            label={tabLabel}
                            checked={Boolean(perm.allowed)}
                            onChange={(e) =>
                              handleUpdateRole(
                                toggleRoleTabAllowed(
                                  activeRole,
                                  perm.tabId,
                                  e.target.checked
                                )
                              )
                            }
                          />

                          <div className="flex flex-wrap items-center gap-4">
                            {ACTION_KEYS.map((act) => (
                              <CheckboxField
                                key={act}
                                label={act.toUpperCase()}
                                checked={Boolean(perm.actions[act])}
                                onChange={(e) =>
                                  handleUpdateRole(
                                    toggleRoleAction(
                                      activeRole,
                                      perm.tabId,
                                      act,
                                      e.target.checked
                                    )
                                  )
                                }
                              />
                            ))}
                          </div>
                        </SurfaceCard>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. USER ACCOUNTS */}
          {activeSection === "users" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SearchBar
                    value={userSearch}
                    onChange={setUserSearch}
                    placeholder="Search user name, username, email, or phone..."
                    className="w-full sm:w-72"
                  />
                }
                right={
                  <ActionButton
                    variant="primary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={handleAddUser}
                  >
                    Add User
                  </ActionButton>
                }
              />

              <div className="space-y-3">
                {filteredUsers.map((usr) => (
                  <SurfaceCard key={usr.id} subtle className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <TextInput
                        label="Full Name"
                        compactLabel
                        value={usr.fullName ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, fullName: e.target.value })
                        }
                      />
                      <TextInput
                        label="Username"
                        compactLabel
                        value={usr.username ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, username: e.target.value })
                        }
                      />
                      <TextInput
                        label="Login Email"
                        compactLabel
                        type="email"
                        value={usr.email ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, email: e.target.value })
                        }
                      />
                      <TextInput
                        label="Password"
                        compactLabel
                        type="password"
                        value={usr.password ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, password: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
                      <SelectInput
                        label="Role"
                        compactLabel
                        value={usr.roleId ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, roleId: e.target.value })
                        }
                        options={roleOptions}
                      />
                      <SelectInput
                        label="Warehouse"
                        compactLabel
                        value={usr.assignedWarehouseId ?? "ALL_PAKISTAN"}
                        onChange={(e) =>
                          handleUpdateUser({
                            ...usr,
                            assignedWarehouseId: e.target.value,
                          })
                        }
                        options={userWarehouseOptions}
                      />
                      <TextInput
                        label="Phone"
                        compactLabel
                        value={usr.phone ?? ""}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, phone: e.target.value })
                        }
                      />
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <CheckboxField
                          label="Active"
                          checked={Boolean(usr.isActive)}
                          onChange={(e) =>
                            handleUpdateUser({
                              ...usr,
                              isActive: e.target.checked,
                            })
                          }
                        />
                        {usr.id !== "usr-admin-1" && (
                          <ActionButton
                            variant="danger"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => handleRemoveUser(usr.id)}
                            className="px-2.5 py-1"
                          >
                            Remove
                          </ActionButton>
                        )}
                      </div>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            </div>
          )}

          {/* 5. PRICE TIERS */}
          {activeSection === "pricing" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {settings.priceTiers.map((tier) => (
                  <SurfaceCard key={tier.key} subtle className="space-y-3">
                    <div>
                      <div className="text-sm font-bold">{tier.label}</div>
                      <div
                        style={{ color: "var(--sbt-text-muted)" }}
                        className="text-xs"
                      >
                        {tier.description}
                      </div>
                    </div>
                    <TextInput
                      label="Default Discount (%)"
                      type="number"
                      min={0}
                      max={100}
                      value={tier.defaultDiscountPercent ?? 0}
                      onChange={(e) =>
                        handleTierChange(
                          tier.key,
                          "defaultDiscountPercent",
                          parseInputNumber(e.target.value, 0)
                        )
                      }
                    />
                    <TextInput
                      label="Default Credit Period (Days)"
                      type="number"
                      min={0}
                      value={tier.creditDays ?? 0}
                      onChange={(e) =>
                        handleTierChange(
                          tier.key,
                          "creditDays",
                          parseInputNumber(e.target.value, 0)
                        )
                      }
                    />
                    <TextInput
                      label={`Credit Limit (${settings.billing.currencyCode})`}
                      type="number"
                      min={0}
                      value={tier.maxCreditLimit ?? 0}
                      onChange={(e) =>
                        handleTierChange(
                          tier.key,
                          "maxCreditLimit",
                          parseInputNumber(e.target.value, 0)
                        )
                      }
                    />
                  </SurfaceCard>
                ))}
              </div>

              <SurfaceCard
                subtle
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end"
              >
                <SelectInput
                  label="Credit Limit Exceed Policy"
                  value={extSettings.creditLimitBehavior ?? "warn"}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      creditLimitBehavior: e.target
                        .value as CreditLimitBehavior,
                    })
                  }
                  options={[
                    { value: "warn", label: "Warn & Allow Override" },
                    { value: "block", label: "Block Invoice Above Limit" },
                  ]}
                />
                <TextInput
                  label="Overdue Grace Period (Days)"
                  type="number"
                  min={0}
                  value={extSettings.creditGraceDays ?? 7}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      creditGraceDays: parseInputNumber(e.target.value, 7),
                    })
                  }
                />
              </SurfaceCard>
            </div>
          )}

          {/* 6. SALESMEN & AGENCIES */}
          {activeSection === "sales-team" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SearchBar
                    value={agentSearch}
                    onChange={setAgentSearch}
                    placeholder="Search salesman, agency, or region..."
                    className="w-full sm:w-72"
                  />
                }
                right={
                  <ActionButton
                    variant="primary"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={handleAddAgent}
                  >
                    Add Salesman / Agency
                  </ActionButton>
                }
              />

              {filteredAgents.length === 0 ? (
                <SurfaceCard subtle dashed className="text-center py-6">
                  <span
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-xs"
                  >
                    No salesmen or agencies added yet. Click &quot;Add Salesman /
                    Agency&quot; to create one.
                  </span>
                </SurfaceCard>
              ) : (
                <div className="space-y-3">
                  {filteredAgents.map((agent) => (
                    <SurfaceCard key={agent.id} subtle className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <TextInput
                          label="Name / Agency"
                          compactLabel
                          value={agent.name ?? ""}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              name: e.target.value,
                            })
                          }
                        />
                        <SelectInput
                          label="Type"
                          compactLabel
                          value={agent.role ?? "Field Salesman"}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              role: e.target.value as SalesAgent["role"],
                            })
                          }
                          options={[
                            {
                              value: "Field Salesman",
                              label: "Field Salesman",
                            },
                            { value: "Sub-Agency", label: "Sub-Agency" },
                            {
                              value: "Distributor Rep",
                              label: "Distributor Rep",
                            },
                          ]}
                        />
                        <SelectInput
                          label="Warehouse"
                          compactLabel
                          value={agent.assignedWarehouseId ?? ""}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              assignedWarehouseId: e.target.value,
                            })
                          }
                          options={warehouseOptions}
                        />
                        <TextInput
                          label="Commission (%)"
                          compactLabel
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={agent.commissionPercent ?? 0}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              commissionPercent: parseInputNumber(
                                e.target.value,
                                0
                              ),
                            })
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
                        <TextInput
                          label="Phone"
                          compactLabel
                          value={agent.phone ?? ""}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              phone: e.target.value,
                            })
                          }
                        />
                        <TextInput
                          label="Assigned Territories / Cities"
                          compactLabel
                          value={agent.assignedRegions ?? ""}
                          onChange={(e) =>
                            handleUpdateAgent({
                              ...agent,
                              assignedRegions: e.target.value,
                            })
                          }
                        />
                        <div className="flex items-center justify-between gap-2 pb-1">
                          <CheckboxField
                            label="Active"
                            checked={Boolean(agent.isActive)}
                            onChange={(e) =>
                              handleUpdateAgent({
                                ...agent,
                                isActive: e.target.checked,
                              })
                            }
                          />
                          <ActionButton
                            variant="danger"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => handleRemoveAgent(agent.id)}
                            className="px-2.5 py-1"
                          >
                            Remove
                          </ActionButton>
                        </div>
                      </div>
                    </SurfaceCard>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. TAX, INVOICE NUMBERING & PRINT */}
          {activeSection === "billing" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <TextInput
                  label="Currency Code"
                  disabled
                  value={settings.billing.currencyCode}
                />
                <TextInput
                  label="Currency Symbol"
                  disabled
                  value={settings.billing.currencySymbol}
                />
                <TextInput
                  label="Next Invoice Number"
                  type="number"
                  min={1}
                  value={settings.billing.nextInvoiceSequence ?? 1001}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      billing: {
                        ...settings.billing,
                        nextInvoiceSequence: parseInputNumber(
                          e.target.value,
                          1001
                        ),
                      },
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <SelectInput
                  label="Invoice Format Pattern"
                  value={extSettings.invoiceNumberPattern ?? "{PREFIX}-{SEQ}"}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      invoiceNumberPattern: e.target
                        .value as InvoiceNumberPattern,
                    })
                  }
                  options={[
                    { value: "{PREFIX}-{SEQ}", label: "Prefix + Sequence" },
                    {
                      value: "{PREFIX}-{YY}-{SEQ}",
                      label: "Prefix + Year (YY) + Sequence",
                    },
                    {
                      value: "{PREFIX}-{YYYY}-{SEQ}",
                      label: "Prefix + Year (YYYY) + Sequence",
                    },
                  ]}
                />
                <TextInput
                  label="Sequence Padding (Digits)"
                  type="number"
                  min={1}
                  max={8}
                  value={extSettings.invoiceSequencePadLength ?? 4}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      invoiceSequencePadLength: parseInputNumber(
                        e.target.value,
                        4
                      ),
                    })
                  }
                />
                <TextInput
                  label="Default Print Copies"
                  type="number"
                  min={1}
                  max={5}
                  value={extSettings.printCopiesCount ?? 1}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      printCopiesCount: parseInputNumber(e.target.value, 1),
                    })
                  }
                />
              </div>

              <SurfaceCard
                subtle
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <span style={{ color: "var(--sbt-text-muted)" }}>
                  Sample Invoice Number Preview
                </span>
                <span className="font-semibold">{invoicePreview}</span>
              </SurfaceCard>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextInput
                  label="Default Sales Tax (%)"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={settings.billing.defaultSalesTaxPercent ?? 0}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      billing: {
                        ...settings.billing,
                        defaultSalesTaxPercent: parseInputNumber(
                          e.target.value,
                          0
                        ),
                      },
                    })
                  }
                />
                <TextInput
                  label="Withholding Tax Rate (%)"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={settings.billing.defaultWithholdingPercent ?? 0}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      billing: {
                        ...settings.billing,
                        defaultWithholdingPercent: parseInputNumber(
                          e.target.value,
                          0
                        ),
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <CheckboxField
                  label="Show company header & tagline on printed invoices"
                  checked={Boolean(extSettings.showCompanyHeaderOnPrint)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      showCompanyHeaderOnPrint: e.target.checked,
                    })
                  }
                />
                <CheckboxField
                  label="Show tax numbers (NTN / STRN) on printed invoices"
                  checked={Boolean(extSettings.showTaxAndRegOnPrint)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      showTaxAndRegOnPrint: e.target.checked,
                    })
                  }
                />
                <CheckboxField
                  label="Enable Withholding Tax by default on invoices"
                  checked={Boolean(settings.billing.applyWithholdingTax)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      billing: {
                        ...settings.billing,
                        applyWithholdingTax: e.target.checked,
                      },
                    })
                  }
                />
                <CheckboxField
                  label="Allow manual discount adjustment on invoices"
                  checked={Boolean(extSettings.allowInvoiceDiscountEdit)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      allowInvoiceDiscountEdit: e.target.checked,
                    })
                  }
                />
                <CheckboxField
                  label="Require customer selection for credit / khata invoices"
                  checked={Boolean(extSettings.requireCustomerOnCreditInvoice)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      requireCustomerOnCreditInvoice: e.target.checked,
                    })
                  }
                />
                <CheckboxField
                  label="Lock already posted invoices from editing"
                  checked={Boolean(extSettings.lockPostedInvoices)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      lockPostedInvoices: e.target.checked,
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* 8. INVENTORY RULES */}
          {activeSection === "inventory-rules" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextInput
                  label="Low Stock Alert Threshold (Units)"
                  type="number"
                  min={0}
                  value={settings.inventoryRules.lowStockThreshold ?? 10}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      inventoryRules: {
                        ...settings.inventoryRules,
                        lowStockThreshold: parseInputNumber(
                          e.target.value,
                          10
                        ),
                      },
                    })
                  }
                />
                <TextInput
                  label="Default Reorder Quantity (Units)"
                  type="number"
                  min={0}
                  value={extSettings.defaultReorderQty ?? 25}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      defaultReorderQty: parseInputNumber(e.target.value, 25),
                    })
                  }
                />
              </div>

              <div className="space-y-2.5">
                <CheckboxField
                  label="Allow negative stock during invoice creation"
                  checked={Boolean(settings.inventoryRules.allowNegativeStock)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      inventoryRules: {
                        ...settings.inventoryRules,
                        allowNegativeStock: e.target.checked,
                      },
                    })
                  }
                />
                <CheckboxField
                  label="Require warehouse selection for stock movements"
                  checked={Boolean(
                    settings.inventoryRules.requireWarehouseOnStockMove
                  )}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      inventoryRules: {
                        ...settings.inventoryRules,
                        requireWarehouseOnStockMove: e.target.checked,
                      },
                    })
                  }
                />
                <CheckboxField
                  label="Highlight zero-stock items in low-stock alerts"
                  checked={Boolean(extSettings.autoAlertOnZeroStock)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      autoAlertOnZeroStock: e.target.checked,
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* 9. PAYMENT MODES */}
          {activeSection === "payments" && (
            <div className="space-y-3">
              <div
                style={{ color: "var(--sbt-text-muted)" }}
                className="text-xs"
              >
                Active modes: {activePaymentCount} of 5
              </div>
              <CheckboxField
                label="Cash"
                checked={Boolean(settings.paymentMethods.cash)}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      cash: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Bank Transfer"
                checked={Boolean(settings.paymentMethods.bankTransfer)}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      bankTransfer: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Cheque"
                checked={Boolean(settings.paymentMethods.cheque)}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      cheque: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Mobile Wallet (JazzCash / Easypaisa / Raast)"
                checked={Boolean(settings.paymentMethods.mobileWallet)}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      mobileWallet: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Credit / Khata Account"
                checked={Boolean(settings.paymentMethods.creditAccount)}
                onChange={(e) =>
                  markDirtyChange({
                    ...extSettings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      creditAccount: e.target.checked,
                    },
                  })
                }
              />
            </div>
          )}

          {/* 10. SESSION & BACKUP */}
          {activeSection === "security-backup" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
                <SelectInput
                  label="Active User"
                  value={settings.security.activeUserId ?? ""}
                  onChange={(e) => {
                    const picked = settings.users.find(
                      (u) => u.id === e.target.value
                    );
                    markDirtyChange({
                      ...extSettings,
                      security: {
                        ...settings.security,
                        activeUserId: e.target.value,
                        activeEmail:
                          picked?.email ?? settings.security.activeEmail,
                        savedLoginEmail:
                          picked?.email ?? settings.security.savedLoginEmail,
                      },
                    });
                  }}
                  options={settings.users.map((u) => ({
                    value: u.id,
                    label: u.fullName || u.email || u.id,
                  }))}
                />
                <TextInput
                  label="Idle Auto-Lock (Minutes)"
                  type="number"
                  min={0}
                  value={settings.security.autoLockMinutes ?? 30}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      security: {
                        ...settings.security,
                        autoLockMinutes: parseInputNumber(e.target.value, 30),
                      },
                    })
                  }
                />
                <TextInput
                  label={`Expense Approval Limit (${settings.billing.currencyCode})`}
                  type="number"
                  min={0}
                  value={extSettings.maxExpenseWithoutApprovalPkr ?? 50000}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      maxExpenseWithoutApprovalPkr: parseInputNumber(
                        e.target.value,
                        50000
                      ),
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
                <SelectInput
                  label="Fiscal Year Start Month"
                  value={String(extSettings.fiscalYearStartMonth ?? 7)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      fiscalYearStartMonth: parseInputNumber(
                        e.target.value,
                        7
                      ),
                    })
                  }
                  options={MONTH_OPTIONS}
                />
                <TextInput
                  label="Lock Entries Before Date (YYYY-MM-DD)"
                  placeholder="2026-07-01"
                  value={extSettings.lockEntriesBeforeDate ?? ""}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      lockEntriesBeforeDate: e.target.value,
                    })
                  }
                />
              </div>

              <div className="space-y-2.5">
                <CheckboxField
                  label="Confirm before logout"
                  checked={Boolean(settings.security.requireConfirmOnLogout)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      security: {
                        ...settings.security,
                        requireConfirmOnLogout: e.target.checked,
                      },
                    })
                  }
                />
                <CheckboxField
                  label="Require note / reason when recording expenses"
                  checked={Boolean(extSettings.requireExpenseNote)}
                  onChange={(e) =>
                    markDirtyChange({
                      ...extSettings,
                      requireExpenseNote: e.target.checked,
                    })
                  }
                />
              </div>

              <div className="flex justify-end">
                <ActionButton
                  variant="secondary"
                  icon={<LogOut className="h-3.5 w-3.5" />}
                  onClick={handleRequestLogout}
                >
                  Logout Now
                </ActionButton>
              </div>

              <SurfaceCard subtle className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <ToolbarRow
                  left={
                    <div className="flex items-center gap-2">
                      <ActionButton
                        variant="secondary"
                        icon={<Download className="h-3.5 w-3.5" />}
                        onClick={handleExportBackup}
                      >
                        Export JSON
                      </ActionButton>
                      <ActionButton
                        variant="secondary"
                        icon={<Upload className="h-3.5 w-3.5" />}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Load File
                      </ActionButton>
                    </div>
                  }
                  right={
                    <div className="flex items-center gap-2">
                      <ActionButton
                        variant="primary"
                        disabled={isSaving}
                        onClick={handleImportBackup}
                      >
                        Import JSON
                      </ActionButton>
                      <ActionButton
                        variant="danger"
                        disabled={isSaving}
                        icon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => setConfirmResetOpen(true)}
                      >
                        Reset Defaults
                      </ActionButton>
                    </div>
                  }
                />
                <div
                  style={{ color: "var(--sbt-text-muted)" }}
                  className="text-[11px]"
                >
                  Last Backup:{" "}
                  {extSettings.lastBackupAtIso
                    ? new Date(extSettings.lastBackupAtIso).toLocaleString()
                    : "Not recorded yet"}{" "}
                  • Schema v{extSettings.schemaVersion ?? 2}
                </div>
                <TextAreaInput
                  rows={4}
                  placeholder="JSON backup..."
                  value={backupText ?? ""}
                  onChange={(e) => setBackupText(e.target.value)}
                />
              </SurfaceCard>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
};