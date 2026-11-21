import {
  ErpSettingsState,
  PaidClientLicense,
  PermissionAction,
  PriceTierConfig,
  PriceTierKey,
  SalesAgent,
  SystemUser,
  TabId,
  TabPermissionConfig,
  UserRole,
  Warehouse,
} from "@/types/erp.types";

export type SettingsSectionId =
  | "company"
  | "warehouses"
  | "roles-permissions"
  | "users"
  | "pricing"
  | "sales-team"
  | "billing"
  | "inventory-rules"
  | "payments"
  | "paid-service"
  | "security-backup";

export const SETTINGS_STORAGE_KEY = "sbt_erp_settings_v1";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const ALL_TAB_IDS: TabId[] = [
  "dashboard",
  "new-invoice",
  "invoice-history",
  "inventory",
  "expenses",
  "reports",
  "customer-ledger",
  "supplier-ledger",
  "settings",
];

export function addDaysToIso(startIso: string, days: number): string {
  const baseMs = Date.parse(startIso);
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const safeDays = Math.max(1, Number(days) || 30);
  return new Date(safeBase + safeDays * MS_PER_DAY).toISOString();
}

export function getRemainingDays(expiryIso: string): number {
  const expMs = Date.parse(expiryIso);
  if (Number.isNaN(expMs)) return 0;
  return Math.ceil((expMs - Date.now()) / MS_PER_DAY);
}

export function isLicenseExpired(client: PaidClientLicense): boolean {
  if (client.status === "suspended") return true;
  if (client.status === "expired") return true;
  return getRemainingDays(client.expiryDateIso) <= 0;
}

export function syncClientStatuses(
  clients: PaidClientLicense[]
): PaidClientLicense[] {
  return clients.map((c) => {
    if (c.status === "suspended") return c;
    const expired = getRemainingDays(c.expiryDateIso) <= 0;
    return {
      ...c,
      status: expired ? "expired" : "active",
    };
  });
}

export function createPaidClient(defaultDays = 30): PaidClientLicense {
  const nowIso = new Date().toISOString();
  const days = Math.max(1, defaultDays || 30);
  return {
    id: `cli-${Date.now()}`,
    clientName: "",
    clientEmail: "",
    businessName: "",
    phone: "",
    planDays: days,
    startDateIso: nowIso,
    expiryDateIso: addDaysToIso(nowIso, days),
    monthlyFeePkr: 0,
    status: "active",
    lastPaymentNote: "",
  };
}

export function upsertPaidClient(
  clients: PaidClientLicense[],
  client: PaidClientLicense
): PaidClientLicense[] {
  const exists = clients.some((c) => c.id === client.id);
  const next = exists
    ? clients.map((c) => (c.id === client.id ? client : c))
    : [...clients, client];
  return syncClientStatuses(next);
}

export function renewPaidClientForDays(
  client: PaidClientLicense,
  extraDays = 30,
  paymentNote = "Renewed"
): PaidClientLicense {
  const days = Math.max(1, extraDays || 30);
  const currentExpMs = Date.parse(client.expiryDateIso);
  const baseMs =
    !Number.isNaN(currentExpMs) && currentExpMs > Date.now()
      ? currentExpMs
      : Date.now();
  const baseIso = new Date(baseMs).toISOString();
  return {
    ...client,
    planDays: days,
    startDateIso: new Date().toISOString(),
    expiryDateIso: addDaysToIso(baseIso, days),
    status: "active",
    lastPaymentNote: paymentNote,
  };
}

export function deletePaidClientById(
  clients: PaidClientLicense[],
  id: string
): PaidClientLicense[] {
  return clients.filter((c) => c.id !== id);
}

export function isCurrentSessionBlockedByExpiry(
  settings: ErpSettingsState
): boolean {
  if (!settings.paidService.autoLockOnExpiry) return false;
  if (settings.paidService.isSoftwareAdmin) return false;

  const activeEmail = (
    settings.security.activeEmail || settings.security.savedLoginEmail || ""
  )
    .trim()
    .toLowerCase();

  if (!activeEmail) return false;

  const matchedClient = settings.paidService.clients.find(
    (c) => c.clientEmail.trim().toLowerCase() === activeEmail
  );

  if (!matchedClient) return false;
  return isLicenseExpired(matchedClient);
}

export function buildPermissionsForRole(
  preset: "admin" | "manager" | "salesman"
): TabPermissionConfig[] {
  return ALL_TAB_IDS.map((tabId) => {
    if (preset === "admin") {
      return {
        tabId,
        allowed: true,
        actions: { view: true, create: true, edit: true, delete: true },
      };
    }

    if (preset === "manager") {
      const isSettings = tabId === "settings";
      return {
        tabId,
        allowed: !isSettings,
        actions: {
          view: !isSettings,
          create: !isSettings,
          edit: !isSettings,
          delete: false,
        },
      };
    }

    const allowedTabs: TabId[] = [
      "dashboard",
      "new-invoice",
      "invoice-history",
      "customer-ledger",
    ];
    const allowed = allowedTabs.includes(tabId);
    return {
      tabId,
      allowed,
      actions: {
        view: allowed,
        create: tabId === "new-invoice",
        edit: false,
        delete: false,
      },
    };
  });
}

const initialStartIso = new Date().toISOString();

export const DEFAULT_ERP_SETTINGS: ErpSettingsState = {
  company: {
    name: "Saifi Butt Traders",
    tagline: "Wholesale, Retail & Multi-Warehouse Distribution",
    ntn: "",
    strn: "",
    phone: "",
    email: "",
    headOfficeAddress: "",
    invoiceFooterNote:
      "Goods once sold will not be taken back. Subject to jurisdiction.",
  },
  warehouses: [
    {
      id: "wh-lhr-1",
      code: "LHR",
      name: "Lahore Central Hub",
      city: "Lahore",
      address: "",
      managerName: "",
      managerPhone: "",
      invoicePrefix: "SBT-LHR",
      isActive: true,
    },
    {
      id: "wh-khi-1",
      code: "KHI",
      name: "Karachi Distribution Center",
      city: "Karachi",
      address: "",
      managerName: "",
      managerPhone: "",
      invoicePrefix: "SBT-KHI",
      isActive: true,
    },
    {
      id: "wh-rwp-1",
      code: "RWP",
      name: "Rawalpindi / Islamabad Depot",
      city: "Rawalpindi",
      address: "",
      managerName: "",
      managerPhone: "",
      invoicePrefix: "SBT-RWP",
      isActive: true,
    },
  ],
  priceTiers: [
    {
      key: "wholesale",
      label: "Wholesale Tier",
      defaultDiscountPercent: 8,
      creditDays: 15,
      maxCreditLimit: 500000,
      description: "Bulk buyers & trade counters",
    },
    {
      key: "retail",
      label: "Retail Tier",
      defaultDiscountPercent: 0,
      creditDays: 0,
      maxCreditLimit: 50000,
      description: "Direct retail & walk-in billing",
    },
    {
      key: "distributor",
      label: "Distributor / Agency Tier",
      defaultDiscountPercent: 14,
      creditDays: 30,
      maxCreditLimit: 2000000,
      description: "Regional distributors & sub-agencies",
    },
  ],
  salesAgents: [],
  billing: {
    currencyCode: "PKR",
    currencySymbol: "Rs.",
    defaultSalesTaxPercent: 0,
    applyWithholdingTax: false,
    defaultWithholdingPercent: 0,
    nextInvoiceSequence: 1001,
  },
  roles: [
    {
      id: "role-admin",
      name: "Admin",
      description: "Full access to all warehouses, ledgers, and system settings",
      isSystemRole: true,
      permissions: buildPermissionsForRole("admin"),
    },
    {
      id: "role-manager",
      name: "Manager",
      description:
        "Warehouse operations, billing, inventory, expenses, and ledgers",
      isSystemRole: false,
      permissions: buildPermissionsForRole("manager"),
    },
    {
      id: "role-salesman",
      name: "Salesman",
      description: "Create invoices and view assigned customer balances",
      isSystemRole: false,
      permissions: buildPermissionsForRole("salesman"),
    },
  ],
  users: [
    {
      id: "usr-admin-1",
      fullName: "System Administrator",
      username: "admin",
      email: "admin@saifibutttraders.com",
      password: "",
      phone: "",
      roleId: "role-admin",
      assignedWarehouseId: "ALL_PAKISTAN",
      isActive: true,
    },
  ],
  inventoryRules: {
    lowStockThreshold: 10,
    allowNegativeStock: false,
    requireWarehouseOnStockMove: true,
  },
  paymentMethods: {
    cash: true,
    bankTransfer: true,
    cheque: true,
    mobileWallet: true,
    creditAccount: true,
  },
  security: {
    autoLockMinutes: 30,
    requireConfirmOnLogout: false,
    activeUserId: "usr-admin-1",
    activeEmail: "admin@saifibutttraders.com",
    savedLoginEmail: "admin@saifibutttraders.com",
    isLoggedIn: true,
  },
  paidService: {
    isSoftwareAdmin: true,
    softwareAdminEmail: "admin@saifibutttraders.com",
    defaultTrialDays: 30,
    autoLockOnExpiry: true,
    expiredBlockMessage:
      "30-day service period expired. Payment required to resume access.",
    clients: [
      {
        id: "cli-demo-1",
        clientName: "Sample Client",
        clientEmail: "client@example.com",
        businessName: "Sample Traders",
        phone: "",
        planDays: 30,
        startDateIso: initialStartIso,
        expiryDateIso: addDaysToIso(initialStartIso, 30),
        monthlyFeePkr: 0,
        status: "active",
        lastPaymentNote: "",
      },
    ],
  },
};

export function getActiveUserRole(
  settings: ErpSettingsState
): UserRole | undefined {
  const activeUser = settings.users.find(
    (u) => u.id === settings.security.activeUserId
  );
  const targetRoleId = activeUser?.roleId ?? "role-admin";
  return settings.roles.find((r) => r.id === targetRoleId) ?? settings.roles[0];
}

export function canUserAccessTab(
  settings: ErpSettingsState,
  tabId: TabId
): boolean {
  const role = getActiveUserRole(settings);
  if (!role) return true;
  const perm = role.permissions.find((p) => p.tabId === tabId);
  return perm ? perm.allowed : true;
}

export function createEmptyRole(): UserRole {
  return {
    id: `role-${Date.now()}`,
    name: "",
    description: "",
    isSystemRole: false,
    permissions: buildPermissionsForRole("salesman"),
  };
}

export function upsertRole(roles: UserRole[], role: UserRole): UserRole[] {
  const exists = roles.some((r) => r.id === role.id);
  if (exists) {
    return roles.map((r) => (r.id === role.id ? role : r));
  }
  return [...roles, role];
}

export function deleteRoleById(roles: UserRole[], id: string): UserRole[] {
  return roles.filter((r) => r.id !== id && !r.isSystemRole);
}

export function toggleRoleTabAllowed(
  role: UserRole,
  tabId: TabId,
  allowed: boolean
): UserRole {
  return {
    ...role,
    permissions: role.permissions.map((p) =>
      p.tabId === tabId
        ? {
            ...p,
            allowed,
            actions: allowed
              ? { ...p.actions, view: true }
              : { view: false, create: false, edit: false, delete: false },
          }
        : p
    ),
  };
}

export function toggleRoleAction(
  role: UserRole,
  tabId: TabId,
  action: PermissionAction,
  enabled: boolean
): UserRole {
  return {
    ...role,
    permissions: role.permissions.map((p) => {
      if (p.tabId !== tabId) return p;
      const nextActions = { ...p.actions, [action]: enabled };
      const anyActionEnabled = Object.values(nextActions).some(Boolean);
      return {
        ...p,
        allowed:
          action === "view" ? enabled || anyActionEnabled : p.allowed || enabled,
        actions: nextActions,
      };
    }),
  };
}

export function createEmptySystemUser(
  defaultRoleId: string,
  defaultWarehouseId: string
): SystemUser {
  return {
    id: `usr-${Date.now()}`,
    fullName: "",
    username: "",
    email: "",
    password: "",
    phone: "",
    roleId: defaultRoleId,
    assignedWarehouseId: defaultWarehouseId,
    isActive: true,
  };
}

export function upsertSystemUser(
  users: SystemUser[],
  user: SystemUser
): SystemUser[] {
  const exists = users.some((u) => u.id === user.id);
  if (exists) {
    return users.map((u) => (u.id === user.id ? user : u));
  }
  return [...users, user];
}

export function deleteSystemUserById(
  users: SystemUser[],
  id: string
): SystemUser[] {
  return users.filter((u) => u.id !== id);
}

export function createEmptyWarehouse(): Warehouse {
  const uniqueSuffix = Date.now().toString().slice(-4);
  return {
    id: `wh-${Date.now()}`,
    code: `W${uniqueSuffix}`,
    name: "",
    city: "",
    address: "",
    managerName: "",
    managerPhone: "",
    invoicePrefix: `SBT-W${uniqueSuffix}`,
    isActive: true,
  };
}

export function createEmptySalesAgent(defaultWarehouseId: string): SalesAgent {
  return {
    id: `agt-${Date.now()}`,
    name: "",
    role: "Field Salesman",
    phone: "",
    assignedWarehouseId: defaultWarehouseId,
    assignedRegions: "",
    commissionPercent: 2,
    isActive: true,
  };
}

export function upsertWarehouse(
  warehouses: Warehouse[],
  warehouse: Warehouse
): Warehouse[] {
  const exists = warehouses.some((w) => w.id === warehouse.id);
  if (exists) {
    return warehouses.map((w) => (w.id === warehouse.id ? warehouse : w));
  }
  return [...warehouses, warehouse];
}

export function deleteWarehouseById(
  warehouses: Warehouse[],
  id: string
): Warehouse[] {
  return warehouses.filter((w) => w.id !== id);
}

export function updatePriceTier(
  tiers: PriceTierConfig[],
  key: PriceTierKey,
  patch: Partial<PriceTierConfig>
): PriceTierConfig[] {
  return tiers.map((t) => (t.key === key ? { ...t, ...patch } : t));
}

export function upsertSalesAgent(
  agents: SalesAgent[],
  agent: SalesAgent
): SalesAgent[] {
  const exists = agents.some((a) => a.id === agent.id);
  if (exists) {
    return agents.map((a) => (a.id === agent.id ? agent : a));
  }
  return [...agents, agent];
}

export function deleteSalesAgentById(
  agents: SalesAgent[],
  id: string
): SalesAgent[] {
  return agents.filter((a) => a.id !== id);
}

export function validateSettings(state: ErpSettingsState): string[] {
  const errors: string[] = [];
  if (!state.company.name.trim()) {
    errors.push("Company Name is required.");
  }
  const activeWarehouses = state.warehouses.filter((w) => w.isActive);
  if (activeWarehouses.length === 0) {
    errors.push("At least one active warehouse is required.");
  }
  state.warehouses.forEach((w, index) => {
    if (!w.name.trim()) {
      errors.push(`Warehouse #${index + 1} name is required.`);
    }
    if (!w.city.trim()) {
      errors.push(`Warehouse #${index + 1} city is required.`);
    }
  });
  state.roles.forEach((r, index) => {
    if (!r.name.trim()) {
      errors.push(`Role #${index + 1} name is required.`);
    }
  });
  state.users.forEach((u, index) => {
    if (!u.fullName.trim()) {
      errors.push(`User #${index + 1} name is required.`);
    }
  });
  return errors;
}

export function loadPersistedSettings(): ErpSettingsState {
  if (typeof window === "undefined") return DEFAULT_ERP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_ERP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ErpSettingsState>;
    const mergedClients = syncClientStatuses(
      parsed.paidService?.clients ?? DEFAULT_ERP_SETTINGS.paidService.clients
    );
    return {
      ...DEFAULT_ERP_SETTINGS,
      ...parsed,
      company: { ...DEFAULT_ERP_SETTINGS.company, ...parsed.company },
      billing: { ...DEFAULT_ERP_SETTINGS.billing, ...parsed.billing },
      inventoryRules: {
        ...DEFAULT_ERP_SETTINGS.inventoryRules,
        ...parsed.inventoryRules,
      },
      paymentMethods: {
        ...DEFAULT_ERP_SETTINGS.paymentMethods,
        ...parsed.paymentMethods,
      },
      security: { ...DEFAULT_ERP_SETTINGS.security, ...parsed.security },
      paidService: {
        ...DEFAULT_ERP_SETTINGS.paidService,
        ...parsed.paidService,
        clients: mergedClients,
      },
      warehouses: parsed.warehouses?.length
        ? parsed.warehouses
        : DEFAULT_ERP_SETTINGS.warehouses,
      priceTiers: parsed.priceTiers?.length
        ? parsed.priceTiers
        : DEFAULT_ERP_SETTINGS.priceTiers,
      salesAgents: parsed.salesAgents ?? DEFAULT_ERP_SETTINGS.salesAgents,
      roles: parsed.roles?.length ? parsed.roles : DEFAULT_ERP_SETTINGS.roles,
      users: parsed.users?.length ? parsed.users : DEFAULT_ERP_SETTINGS.users,
    };
  } catch {
    return DEFAULT_ERP_SETTINGS;
  }
}

export function persistSettings(state: ErpSettingsState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(state));
}

export function exportSettingsJson(state: ErpSettingsState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedSettingsJson(
  rawJson: string
): ErpSettingsState | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ErpSettingsState>;
    if (!parsed || typeof parsed !== "object") return null;
    const mergedClients = syncClientStatuses(
      parsed.paidService?.clients ?? DEFAULT_ERP_SETTINGS.paidService.clients
    );
    return {
      ...DEFAULT_ERP_SETTINGS,
      ...parsed,
      company: { ...DEFAULT_ERP_SETTINGS.company, ...parsed.company },
      billing: { ...DEFAULT_ERP_SETTINGS.billing, ...parsed.billing },
      inventoryRules: {
        ...DEFAULT_ERP_SETTINGS.inventoryRules,
        ...parsed.inventoryRules,
      },
      paymentMethods: {
        ...DEFAULT_ERP_SETTINGS.paymentMethods,
        ...parsed.paymentMethods,
      },
      security: { ...DEFAULT_ERP_SETTINGS.security, ...parsed.security },
      paidService: {
        ...DEFAULT_ERP_SETTINGS.paidService,
        ...parsed.paidService,
        clients: mergedClients,
      },
      warehouses: parsed.warehouses?.length
        ? parsed.warehouses
        : DEFAULT_ERP_SETTINGS.warehouses,
      priceTiers: parsed.priceTiers?.length
        ? parsed.priceTiers
        : DEFAULT_ERP_SETTINGS.priceTiers,
      salesAgents: parsed.salesAgents ?? DEFAULT_ERP_SETTINGS.salesAgents,
      roles: parsed.roles?.length ? parsed.roles : DEFAULT_ERP_SETTINGS.roles,
      users: parsed.users?.length ? parsed.users : DEFAULT_ERP_SETTINGS.users,
    };
  } catch {
    return null;
  }
}