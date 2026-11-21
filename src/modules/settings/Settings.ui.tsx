"use client";

import React, { useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  KeyRound,
  LogOut,
  MapPin,
  PackageCheck,
  Percent,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from "lucide-react";
import { NAV_TABS } from "@/components/layout/TopNavbar.logic";
import {
  ActionButton,
  CheckboxField,
  FilterTabs,
  ModalDialog,
  SearchBar,
  SelectInput,
  StatusBadge,
  SurfaceCard,
  TextAreaInput,
  TextInput,
  ToolbarRow,
} from "@/components/ui";
import {
  ErpSettingsState,
  PaidClientLicense,
  PaidClientStatus,
  PermissionAction,
  PriceTierKey,
  SalesAgent,
  SystemUser,
  UserRole,
  Warehouse,
} from "@/types/erp.types";
import {
  addDaysToIso,
  createEmptyRole,
  createEmptySalesAgent,
  createEmptySystemUser,
  createEmptyWarehouse,
  createPaidClient,
  DEFAULT_ERP_SETTINGS,
  deletePaidClientById,
  deleteRoleById,
  deleteSalesAgentById,
  deleteSystemUserById,
  deleteWarehouseById,
  exportSettingsJson,
  getRemainingDays,
  isLicenseExpired,
  parseImportedSettingsJson,
  renewPaidClientForDays,
  SettingsSectionId,
  toggleRoleAction,
  toggleRoleTabAllowed,
  updatePriceTier,
  upsertPaidClient,
  upsertRole,
  upsertSalesAgent,
  upsertSystemUser,
  upsertWarehouse,
  validateSettings,
} from "./Settings.logic";

interface SettingsUiProps {
  settings: ErpSettingsState;
  onChangeSettings: (next: ErpSettingsState) => void;
  onSaveSettings: (next: ErpSettingsState) => void;
  onLogout: () => void;
}

type PaidSubTabId = "clients" | "plan-rules" | "admin-mode";

const SECTION_ITEMS: {
  id: SettingsSectionId;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}[] = [
  { id: "company", label: "Company Profile", icon: <Building2 className="h-4 w-4" /> },
  { id: "warehouses", label: "Warehouses", icon: <MapPin className="h-4 w-4" /> },
  { id: "roles-permissions", label: "Roles & Permissions", icon: <ShieldCheck className="h-4 w-4" /> },
  { id: "users", label: "User Accounts", icon: <UserCog className="h-4 w-4" /> },
  { id: "pricing", label: "Price Tiers", icon: <Percent className="h-4 w-4" /> },
  { id: "sales-team", label: "Salesmen & Agencies", icon: <Users className="h-4 w-4" /> },
  { id: "billing", label: "Tax & Invoice No.", icon: <Receipt className="h-4 w-4" /> },
  { id: "inventory-rules", label: "Inventory Rules", icon: <PackageCheck className="h-4 w-4" /> },
  { id: "payments", label: "Payment Modes", icon: <CreditCard className="h-4 w-4" /> },
  { id: "security-backup", label: "Session & Backup", icon: <Database className="h-4 w-4" /> },
  { id: "paid-service", label: "Paid Service", icon: <KeyRound className="h-4 w-4" />, adminOnly: true },
];

const ACTION_KEYS: PermissionAction[] = ["view", "create", "edit", "delete"];

export const SettingsUi: React.FC<SettingsUiProps> = ({
  settings,
  onChangeSettings,
  onSaveSettings,
  onLogout,
}) => {
  const isAdminView = Boolean(settings.paidService?.isSoftwareAdmin);

  const visibleSections = SECTION_ITEMS.filter(
    (s) => !s.adminOnly || isAdminView
  );

  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>("company");
  const [paidSubTab, setPaidSubTab] = useState<PaidSubTabId>("clients");
  const [clientSearch, setClientSearch] = useState<string>("");
  const [warehouseSearch, setWarehouseSearch] = useState<string>("");
  const [agentSearch, setAgentSearch] = useState<string>("");
  const [userSearch, setUserSearch] = useState<string>("");
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    settings.roles[0]?.id ?? ""
  );
  const [backupText, setBackupText] = useState<string>("");
  const [errors, setErrors] = useState<string[]>([]);
  const [savedOpen, setSavedOpen] = useState<boolean>(false);

  const currentSection = visibleSections.some((s) => s.id === activeSection)
    ? activeSection
    : "company";

  const activeRole =
    settings.roles.find((r) => r.id === selectedRoleId) ?? settings.roles[0];

  const handleSave = () => {
    const validationErrors = validateSettings(settings);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }
    setErrors([]);
    onSaveSettings(settings);
    setSavedOpen(true);
  };

  const handleAddClient = () => {
    const fresh = createPaidClient(settings.paidService.defaultTrialDays || 30);
    onChangeSettings({
      ...settings,
      paidService: {
        ...settings.paidService,
        clients: upsertPaidClient(settings.paidService.clients, fresh),
      },
    });
  };

  const handleUpdateClient = (updated: PaidClientLicense) => {
    const nextClient: PaidClientLicense = {
      ...updated,
      expiryDateIso: addDaysToIso(
        updated.startDateIso,
        updated.planDays || settings.paidService.defaultTrialDays || 30
      ),
    };
    onChangeSettings({
      ...settings,
      paidService: {
        ...settings.paidService,
        clients: upsertPaidClient(settings.paidService.clients, nextClient),
      },
    });
  };

  const handleRenewClient = (client: PaidClientLicense) => {
    const renewed = renewPaidClientForDays(
      client,
      client.planDays || settings.paidService.defaultTrialDays || 30,
      `Renewed (+${client.planDays || 30}d)`
    );
    onChangeSettings({
      ...settings,
      paidService: {
        ...settings.paidService,
        clients: upsertPaidClient(settings.paidService.clients, renewed),
      },
    });
  };

  const handleRemoveClient = (id: string) => {
    onChangeSettings({
      ...settings,
      paidService: {
        ...settings.paidService,
        clients: deletePaidClientById(settings.paidService.clients, id),
      },
    });
  };

  const handleAddWarehouse = () => {
    const fresh = createEmptyWarehouse();
    onChangeSettings({
      ...settings,
      warehouses: upsertWarehouse(settings.warehouses, fresh),
    });
  };

  const handleUpdateWarehouse = (updated: Warehouse) => {
    onChangeSettings({
      ...settings,
      warehouses: upsertWarehouse(settings.warehouses, updated),
    });
  };

  const handleRemoveWarehouse = (id: string) => {
    onChangeSettings({
      ...settings,
      warehouses: deleteWarehouseById(settings.warehouses, id),
    });
  };

  const handleAddRole = () => {
    const fresh = createEmptyRole();
    onChangeSettings({
      ...settings,
      roles: upsertRole(settings.roles, fresh),
    });
    setSelectedRoleId(fresh.id);
  };

  const handleUpdateRole = (updated: UserRole) => {
    onChangeSettings({
      ...settings,
      roles: upsertRole(settings.roles, updated),
    });
  };

  const handleRemoveRole = (id: string) => {
    const nextRoles = deleteRoleById(settings.roles, id);
    onChangeSettings({
      ...settings,
      roles: nextRoles,
    });
    if (selectedRoleId === id) {
      setSelectedRoleId(nextRoles[0]?.id ?? "");
    }
  };

  const handleAddUser = () => {
    const defaultRole = settings.roles[0]?.id ?? "role-admin";
    const defaultWh = settings.warehouses[0]?.id ?? "ALL_PAKISTAN";
    const fresh = createEmptySystemUser(defaultRole, defaultWh);
    onChangeSettings({
      ...settings,
      users: upsertSystemUser(settings.users, fresh),
    });
  };

  const handleUpdateUser = (updated: SystemUser) => {
    onChangeSettings({
      ...settings,
      users: upsertSystemUser(settings.users, updated),
    });
  };

  const handleRemoveUser = (id: string) => {
    onChangeSettings({
      ...settings,
      users: deleteSystemUserById(settings.users, id),
    });
  };

  const handleTierChange = (
    key: PriceTierKey,
    field: "defaultDiscountPercent" | "creditDays" | "maxCreditLimit",
    value: number
  ) => {
    onChangeSettings({
      ...settings,
      priceTiers: updatePriceTier(settings.priceTiers, key, { [field]: value }),
    });
  };

  const handleAddAgent = () => {
    const defaultWh = settings.warehouses[0]?.id ?? "";
    const fresh = createEmptySalesAgent(defaultWh);
    onChangeSettings({
      ...settings,
      salesAgents: upsertSalesAgent(settings.salesAgents, fresh),
    });
  };

  const handleUpdateAgent = (updated: SalesAgent) => {
    onChangeSettings({
      ...settings,
      salesAgents: upsertSalesAgent(settings.salesAgents, updated),
    });
  };

  const handleRemoveAgent = (id: string) => {
    onChangeSettings({
      ...settings,
      salesAgents: deleteSalesAgentById(settings.salesAgents, id),
    });
  };

  const handleExportBackup = () => {
    setBackupText(exportSettingsJson(settings));
  };

  const handleImportBackup = () => {
    const imported = parseImportedSettingsJson(backupText);
    if (!imported) {
      setErrors(["Invalid JSON backup data."]);
      return;
    }
    setErrors([]);
    onChangeSettings(imported);
    onSaveSettings(imported);
    setSavedOpen(true);
  };

  const handleResetDefaults = () => {
    onChangeSettings(DEFAULT_ERP_SETTINGS);
    onSaveSettings(DEFAULT_ERP_SETTINGS);
    setSelectedRoleId(DEFAULT_ERP_SETTINGS.roles[0]?.id ?? "");
    setSavedOpen(true);
  };

  const filteredClients = settings.paidService.clients.filter((c) => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.clientName.toLowerCase().includes(q) ||
      c.clientEmail.toLowerCase().includes(q) ||
      c.businessName.toLowerCase().includes(q)
    );
  });

  const filteredWarehouses = settings.warehouses.filter((w) => {
    const q = warehouseSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      w.name.toLowerCase().includes(q) ||
      w.city.toLowerCase().includes(q) ||
      w.code.toLowerCase().includes(q) ||
      w.managerName.toLowerCase().includes(q)
    );
  });

  const filteredAgents = settings.salesAgents.filter((a) => {
    const q = agentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.assignedRegions.toLowerCase().includes(q)
    );
  });

  const filteredUsers = settings.users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.username ?? "").toLowerCase().includes(q) ||
      (u.email ?? "").toLowerCase().includes(q) ||
      (u.phone ?? "").toLowerCase().includes(q)
    );
  });

  const warehouseOptions = settings.warehouses.map((w) => ({
    value: w.id,
    label: w.name || w.code,
  }));

  const userWarehouseOptions = [
    { value: "ALL_PAKISTAN", label: "All Pakistan" },
    ...warehouseOptions,
  ];

  const roleOptions = settings.roles.map((r) => ({
    value: r.id,
    label: r.name || r.id,
  }));

  return (
    <div className="space-y-4">
      <ModalDialog
        open={errors.length > 0}
        onClose={() => setErrors([])}
        maxWidthClass="max-w-md"
        footer={
          <ActionButton variant="primary" onClick={() => setErrors([])}>
            OK
          </ActionButton>
        }
      >
        <div className="space-y-2 text-xs">
          {errors.map((err) => (
            <div key={err} style={{ color: "var(--sbt-danger)" }}>
              {err}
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
          <span>Settings saved</span>
        </div>
      </ModalDialog>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <aside className="lg:col-span-3 space-y-1.5">
          {visibleSections.map((item) => {
            const isSelected = currentSection === item.id;
            return (
              <ActionButton
                key={item.id}
                variant={isSelected ? "primary" : "secondary"}
                icon={item.icon}
                fullWidth
                onClick={() => setActiveSection(item.id)}
                className="justify-start px-3.5 py-2"
              >
                {item.label}
              </ActionButton>
            );
          })}

          <div className="pt-2 space-y-1.5">
            <ActionButton
              variant="success"
              icon={<Save className="h-4 w-4" />}
              fullWidth
              onClick={handleSave}
              className="py-2.5"
            >
              Save Settings
            </ActionButton>

            <ActionButton
              variant="secondary"
              icon={<LogOut className="h-4 w-4" />}
              fullWidth
              onClick={onLogout}
              className="py-2"
            >
              Logout
            </ActionButton>
          </div>
        </aside>

        <SurfaceCard className="lg:col-span-9">
          {/* 1. COMPANY PROFILE */}
          {currentSection === "company" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextInput
                  label="Business Name"
                  value={settings.company.name}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, name: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Tagline / Line of Business"
                  value={settings.company.tagline}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, tagline: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="NTN Number"
                  value={settings.company.ntn}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, ntn: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="STRN / Sales Tax Reg"
                  value={settings.company.strn}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, strn: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Phone / WhatsApp"
                  value={settings.company.phone}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, phone: e.target.value },
                    })
                  }
                />
                <TextInput
                  label="Email"
                  type="email"
                  value={settings.company.email}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      company: { ...settings.company, email: e.target.value },
                    })
                  }
                />
              </div>

              <TextInput
                label="Head Office Address"
                value={settings.company.headOfficeAddress}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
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
                value={settings.company.invoiceFooterNote}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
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
          {currentSection === "warehouses" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SearchBar
                    value={warehouseSearch}
                    onChange={setWarehouseSearch}
                    placeholder="Search warehouse, city, code, or manager..."
                    className="w-full sm:w-72"
                  />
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
                {filteredWarehouses.map((wh) => (
                  <SurfaceCard key={wh.id} subtle className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <TextInput
                        label="Warehouse Name"
                        compactLabel
                        value={wh.name}
                        onChange={(e) =>
                          handleUpdateWarehouse({ ...wh, name: e.target.value })
                        }
                      />
                      <TextInput
                        label="City"
                        compactLabel
                        value={wh.city}
                        onChange={(e) =>
                          handleUpdateWarehouse({ ...wh, city: e.target.value })
                        }
                      />
                      <TextInput
                        label="Short Code"
                        compactLabel
                        value={wh.code}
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
                        value={wh.invoicePrefix}
                        onChange={(e) =>
                          handleUpdateWarehouse({
                            ...wh,
                            invoicePrefix: e.target.value.toUpperCase(),
                          })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
                      <TextInput
                        label="Manager Name"
                        compactLabel
                        value={wh.managerName}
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
                        value={wh.managerPhone}
                        onChange={(e) =>
                          handleUpdateWarehouse({
                            ...wh,
                            managerPhone: e.target.value,
                          })
                        }
                      />
                      <div className="flex items-center justify-between gap-2 pb-1">
                        <CheckboxField
                          label="Active"
                          checked={wh.isActive}
                          onChange={(e) =>
                            handleUpdateWarehouse({
                              ...wh,
                              isActive: e.target.checked,
                            })
                          }
                        />
                        <ActionButton
                          variant="danger"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => handleRemoveWarehouse(wh.id)}
                          className="px-2.5 py-1"
                        >
                          Remove
                        </ActionButton>
                      </div>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            </div>
          )}

          {/* 3. ROLES & PERMISSIONS */}
          {currentSection === "roles-permissions" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SelectInput
                    value={activeRole?.id ?? ""}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                    options={roleOptions}
                    className="w-full sm:w-60"
                  />
                }
                right={
                  <div className="flex items-center gap-2">
                    {activeRole && !activeRole.isSystemRole && (
                      <ActionButton
                        variant="danger"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => handleRemoveRole(activeRole.id)}
                      >
                        Delete Role
                      </ActionButton>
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
                      value={activeRole.name}
                      onChange={(e) =>
                        handleUpdateRole({ ...activeRole, name: e.target.value })
                      }
                    />
                    <TextInput
                      label="Description"
                      compactLabel
                      value={activeRole.description}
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
                            checked={perm.allowed}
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
                                checked={perm.actions[act]}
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
          {currentSection === "users" && (
            <div className="space-y-4">
              <ToolbarRow
                left={
                  <SearchBar
                    value={userSearch}
                    onChange={setUserSearch}
                    placeholder="Search user name, email, or phone..."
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
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <TextInput
                        label="Full Name"
                        compactLabel
                        value={usr.fullName}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, fullName: e.target.value })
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
                        value={usr.roleId}
                        onChange={(e) =>
                          handleUpdateUser({ ...usr, roleId: e.target.value })
                        }
                        options={roleOptions}
                      />
                      <SelectInput
                        label="Warehouse"
                        compactLabel
                        value={usr.assignedWarehouseId}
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
                          checked={usr.isActive}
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
          {currentSection === "pricing" && (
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
                    value={tier.defaultDiscountPercent}
                    onChange={(e) =>
                      handleTierChange(
                        tier.key,
                        "defaultDiscountPercent",
                        Number(e.target.value)
                      )
                    }
                  />
                  <TextInput
                    label="Default Credit Period (Days)"
                    type="number"
                    min={0}
                    value={tier.creditDays}
                    onChange={(e) =>
                      handleTierChange(
                        tier.key,
                        "creditDays",
                        Number(e.target.value)
                      )
                    }
                  />
                  <TextInput
                    label="Credit Limit (PKR)"
                    type="number"
                    min={0}
                    value={tier.maxCreditLimit}
                    onChange={(e) =>
                      handleTierChange(
                        tier.key,
                        "maxCreditLimit",
                        Number(e.target.value)
                      )
                    }
                  />
                </SurfaceCard>
              ))}
            </div>
          )}

          {/* 6. SALESMEN & AGENCIES */}
          {currentSection === "sales-team" && (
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
                <SurfaceCard subtle dashed className="text-center">
                  <span
                    style={{ color: "var(--sbt-text-muted)" }}
                    className="text-xs"
                  >
                    —
                  </span>
                </SurfaceCard>
              ) : (
                <div className="space-y-3">
                  {filteredAgents.map((agent) => (
                    <SurfaceCard
                      key={agent.id}
                      subtle
                      className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
                    >
                      <TextInput
                        label="Name / Agency"
                        compactLabel
                        value={agent.name}
                        onChange={(e) =>
                          handleUpdateAgent({ ...agent, name: e.target.value })
                        }
                      />
                      <SelectInput
                        label="Type"
                        compactLabel
                        value={agent.role}
                        onChange={(e) =>
                          handleUpdateAgent({
                            ...agent,
                            role: e.target.value as SalesAgent["role"],
                          })
                        }
                        options={[
                          { value: "Field Salesman", label: "Field Salesman" },
                          { value: "Sub-Agency", label: "Sub-Agency" },
                          { value: "Distributor Rep", label: "Distributor Rep" },
                        ]}
                      />
                      <SelectInput
                        label="Warehouse"
                        compactLabel
                        value={agent.assignedWarehouseId}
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
                        value={agent.commissionPercent}
                        onChange={(e) =>
                          handleUpdateAgent({
                            ...agent,
                            commissionPercent: Number(e.target.value),
                          })
                        }
                      />
                      <div className="flex justify-end pb-1">
                        <ActionButton
                          variant="danger"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => handleRemoveAgent(agent.id)}
                          className="px-2.5 py-1"
                        >
                          Remove
                        </ActionButton>
                      </div>
                    </SurfaceCard>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. TAX & INVOICE NUMBERING */}
          {currentSection === "billing" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextInput
                label="Default Sales Tax (%)"
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={settings.billing.defaultSalesTaxPercent}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    billing: {
                      ...settings.billing,
                      defaultSalesTaxPercent: Number(e.target.value),
                    },
                  })
                }
              />
              <TextInput
                label="Next Invoice Number"
                type="number"
                min={1}
                value={settings.billing.nextInvoiceSequence}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    billing: {
                      ...settings.billing,
                      nextInvoiceSequence: Number(e.target.value),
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
                value={settings.billing.defaultWithholdingPercent}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    billing: {
                      ...settings.billing,
                      defaultWithholdingPercent: Number(e.target.value),
                    },
                  })
                }
              />
              <div className="flex items-end pb-2">
                <CheckboxField
                  label="Enable Withholding Tax by default on invoices"
                  checked={settings.billing.applyWithholdingTax}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      billing: {
                        ...settings.billing,
                        applyWithholdingTax: e.target.checked,
                      },
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* 8. INVENTORY RULES */}
          {currentSection === "inventory-rules" && (
            <div className="space-y-4">
              <TextInput
                label="Low Stock Alert Threshold (Units)"
                type="number"
                min={0}
                value={settings.inventoryRules.lowStockThreshold}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    inventoryRules: {
                      ...settings.inventoryRules,
                      lowStockThreshold: Number(e.target.value),
                    },
                  })
                }
              />
              <CheckboxField
                label="Allow negative stock during invoice creation"
                checked={settings.inventoryRules.allowNegativeStock}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    inventoryRules: {
                      ...settings.inventoryRules,
                      allowNegativeStock: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Require warehouse selection for stock movements"
                checked={settings.inventoryRules.requireWarehouseOnStockMove}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    inventoryRules: {
                      ...settings.inventoryRules,
                      requireWarehouseOnStockMove: e.target.checked,
                    },
                  })
                }
              />
            </div>
          )}

          {/* 9. PAYMENT MODES */}
          {currentSection === "payments" && (
            <div className="space-y-3">
              <CheckboxField
                label="Cash"
                checked={settings.paymentMethods.cash}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      cash: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Bank Transfer"
                checked={settings.paymentMethods.bankTransfer}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      bankTransfer: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Cheque"
                checked={settings.paymentMethods.cheque}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      cheque: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Mobile Wallet (JazzCash / Easypaisa / Raast)"
                checked={settings.paymentMethods.mobileWallet}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    paymentMethods: {
                      ...settings.paymentMethods,
                      mobileWallet: e.target.checked,
                    },
                  })
                }
              />
              <CheckboxField
                label="Credit / Khata Account"
                checked={settings.paymentMethods.creditAccount}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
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
          {currentSection === "security-backup" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
                <SelectInput
                  label="Active User"
                  value={settings.security.activeUserId}
                  onChange={(e) => {
                    const picked = settings.users.find(
                      (u) => u.id === e.target.value
                    );
                    onChangeSettings({
                      ...settings,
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
                  value={settings.security.autoLockMinutes}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      security: {
                        ...settings.security,
                        autoLockMinutes: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <CheckboxField
                  label="Confirm before logout"
                  checked={settings.security.requireConfirmOnLogout}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      security: {
                        ...settings.security,
                        requireConfirmOnLogout: e.target.checked,
                      },
                    })
                  }
                />
                <ActionButton
                  variant="secondary"
                  icon={<LogOut className="h-3.5 w-3.5" />}
                  onClick={onLogout}
                >
                  Logout Now
                </ActionButton>
              </div>

              <SurfaceCard subtle className="space-y-3">
                <ToolbarRow
                  left={
                    <ActionButton
                      variant="secondary"
                      onClick={handleExportBackup}
                    >
                      Export JSON
                    </ActionButton>
                  }
                  right={
                    <div className="flex items-center gap-2">
                      <ActionButton
                        variant="primary"
                        onClick={handleImportBackup}
                      >
                        Import JSON
                      </ActionButton>
                      <ActionButton
                        variant="danger"
                        onClick={handleResetDefaults}
                      >
                        Reset Defaults
                      </ActionButton>
                    </div>
                  }
                />
                <TextAreaInput
                  rows={4}
                  placeholder="JSON backup..."
                  value={backupText}
                  onChange={(e) => setBackupText(e.target.value)}
                />
              </SurfaceCard>
            </div>
          )}

          {/* 11. PAID SERVICE MODULE (SOFTWARE ADMIN ONLY) */}
          {currentSection === "paid-service" && isAdminView && (
            <div className="space-y-4">
              <FilterTabs<PaidSubTabId>
                activeId={paidSubTab}
                onChange={setPaidSubTab}
                options={[
                  {
                    id: "clients",
                    label: "Clients & 30-Day Expiry",
                    count: settings.paidService.clients.length,
                  },
                  { id: "plan-rules", label: "30-Day Lock Rules" },
                  { id: "admin-mode", label: "Software Admin View" },
                ]}
              />

              {paidSubTab === "clients" && (
                <div className="space-y-4">
                  <ToolbarRow
                    left={
                      <SearchBar
                        value={clientSearch}
                        onChange={setClientSearch}
                        placeholder="Search client name, email, or business..."
                        className="w-full sm:w-72"
                      />
                    }
                    right={
                      <ActionButton
                        variant="primary"
                        icon={<Plus className="h-3.5 w-3.5" />}
                        onClick={handleAddClient}
                      >
                        Add Paid Client
                      </ActionButton>
                    }
                  />

                  <div className="space-y-3">
                    {filteredClients.map((cli) => {
                      const expired = isLicenseExpired(cli);
                      const daysLeft = getRemainingDays(cli.expiryDateIso);
                      return (
                        <SurfaceCard key={cli.id} subtle className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusBadge
                              label={
                                expired
                                  ? "Expired / Locked"
                                  : `${Math.max(0, daysLeft)}d left`
                              }
                              tone={expired ? "danger" : "success"}
                            />
                            <div className="flex items-center gap-2">
                              <ActionButton
                                variant="success"
                                icon={<RefreshCw className="h-3.5 w-3.5" />}
                                onClick={() => handleRenewClient(cli)}
                                className="px-2.5 py-1"
                              >
                                Renew +{cli.planDays || 30}d
                              </ActionButton>
                              <ActionButton
                                variant="danger"
                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                onClick={() => handleRemoveClient(cli.id)}
                                className="px-2.5 py-1"
                              >
                                Remove
                              </ActionButton>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                            <TextInput
                              label="Client Name"
                              compactLabel
                              value={cli.clientName}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  clientName: e.target.value,
                                })
                              }
                            />
                            <TextInput
                              label="Client Login Email"
                              compactLabel
                              type="email"
                              value={cli.clientEmail}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  clientEmail: e.target.value,
                                })
                              }
                            />
                            <TextInput
                              label="Business Name"
                              compactLabel
                              value={cli.businessName}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  businessName: e.target.value,
                                })
                              }
                            />
                            <TextInput
                              label="Cycle Days"
                              compactLabel
                              type="number"
                              min={1}
                              value={cli.planDays}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  planDays: Number(e.target.value),
                                })
                              }
                            />
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <SelectInput
                              label="License Status"
                              compactLabel
                              value={cli.status}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  status: e.target.value as PaidClientStatus,
                                })
                              }
                              options={[
                                { value: "active", label: "Active" },
                                { value: "expired", label: "Expired" },
                                { value: "suspended", label: "Suspended" },
                              ]}
                            />
                            <TextInput
                              label="Monthly Fee (PKR)"
                              compactLabel
                              type="number"
                              min={0}
                              value={cli.monthlyFeePkr}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  monthlyFeePkr: Number(e.target.value),
                                })
                              }
                            />
                            <TextInput
                              label="Payment Note"
                              compactLabel
                              value={cli.lastPaymentNote}
                              onChange={(e) =>
                                handleUpdateClient({
                                  ...cli,
                                  lastPaymentNote: e.target.value,
                                })
                              }
                            />
                          </div>
                        </SurfaceCard>
                      );
                    })}
                  </div>
                </div>
              )}

              {paidSubTab === "plan-rules" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextInput
                      label="Default Billing Cycle (Days)"
                      type="number"
                      min={1}
                      value={settings.paidService.defaultTrialDays}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paidService: {
                            ...settings.paidService,
                            defaultTrialDays: Number(e.target.value),
                          },
                        })
                      }
                    />
                    <TextInput
                      label="Expiry Lock Notice"
                      value={settings.paidService.expiredBlockMessage}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paidService: {
                            ...settings.paidService,
                            expiredBlockMessage: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <CheckboxField
                    label="Automatically stop software access after 30 days until renewed"
                    checked={settings.paidService.autoLockOnExpiry}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        paidService: {
                          ...settings.paidService,
                          autoLockOnExpiry: e.target.checked,
                        },
                      })
                    }
                  />
                </div>
              )}

              {paidSubTab === "admin-mode" && (
                <div className="space-y-4">
                  <TextInput
                    label="Software Admin Email"
                    type="email"
                    value={settings.paidService.softwareAdminEmail}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        paidService: {
                          ...settings.paidService,
                          softwareAdminEmail: e.target.value,
                        },
                      })
                    }
                  />
                  <CheckboxField
                    label="Software Admin Mode (Show Paid Service)"
                    checked={settings.paidService.isSoftwareAdmin}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        paidService: {
                          ...settings.paidService,
                          isSoftwareAdmin: e.target.checked,
                        },
                      })
                    }
                  />
                </div>
              )}
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
};