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

export type InvoiceNumberPattern =
  | "{PREFIX}-{SEQ}"
  | "{PREFIX}-{YY}-{SEQ}"
  | "{PREFIX}-{YYYY}-{SEQ}";

export type CreditLimitBehavior = "warn" | "block";

export interface ExtendedSettingsState extends ErpSettingsState {
  schemaVersion?: number;
  defaultWarehouseId?: string;
  fiscalYearStartMonth?: number;
  lockEntriesBeforeDate?: string;
  allowInvoiceDiscountEdit?: boolean;
  requireCustomerOnCreditInvoice?: boolean;
  lockPostedInvoices?: boolean;
  invoiceNumberPattern?: InvoiceNumberPattern;
  invoiceSequencePadLength?: number;
  printCopiesCount?: number;
  showTaxAndRegOnPrint?: boolean;
  showCompanyHeaderOnPrint?: boolean;
  creditLimitBehavior?: CreditLimitBehavior;
  creditGraceDays?: number;
  defaultReorderQty?: number;
  autoAlertOnZeroStock?: boolean;
  requireExpenseNote?: boolean;
  maxExpenseWithoutApprovalPkr?: number;
  lastBackupAtIso?: string;
}

export interface ValidationIssue {
  message: string;
  section: Exclude<SettingsSectionId, "paid-service">;
}

export interface SettingsBackupEnvelope {
  schemaVersion: number;
  exportedAtIso: string;
  settings: ExtendedSettingsState;
}

export const SETTINGS_STORAGE_KEY = "sbt_erp_settings_v1";
export const SETTINGS_SCHEMA_VERSION = 2;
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

function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function toSafeNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").trim();
    if (!cleaned) return fallback;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
  }
  return fallback;
}

export function parseInputNumber(rawValue: string, fallback = 0): number {
  const trimmed = rawValue.trim();
  if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
    return fallback;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function clampNumber(
  value: number,
  min: number,
  max = Number.POSITIVE_INFINITY
): number {
  const safe = Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, safe));
}

export function formatInvoiceNumberPreview(
  prefix: string,
  sequence: number,
  pattern: InvoiceNumberPattern = "{PREFIX}-{SEQ}",
  padLength = 4,
  date = new Date()
): string {
  const cleanPrefix = (prefix || "SBT").trim().toUpperCase() || "SBT";
  const safeSeq = Math.max(1, Math.round(toSafeNumber(sequence, 1001)));
  const safePad = clampNumber(
    Math.round(toSafeNumber(padLength, 4)),
    1,
    8
  );
  const seqStr = String(safeSeq).padStart(safePad, "0");
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const yearFull = String(safeDate.getFullYear());
  const yearShort = yearFull.slice(-2);

  return pattern
    .replace("{PREFIX}", cleanPrefix)
    .replace("{YYYY}", yearFull)
    .replace("{YY}", yearShort)
    .replace("{SEQ}", seqStr);
}

export function getEffectiveDefaultWarehouseId(
  settings: ErpSettingsState
): string {
  const ext = settings as ExtendedSettingsState;
  const warehouses = Array.isArray(settings?.warehouses)
    ? settings.warehouses
    : [];
  const activeWarehouses = warehouses.filter((w) => w && w.isActive !== false);
  if (
    ext.defaultWarehouseId &&
    activeWarehouses.some((w) => w.id === ext.defaultWarehouseId)
  ) {
    return ext.defaultWarehouseId;
  }
  return activeWarehouses[0]?.id ?? warehouses[0]?.id ?? "wh-lhr-1";
}

export function getEffectiveLowStockThreshold(settings: ErpSettingsState): number {
  return Math.max(0, toSafeNumber(settings.inventoryRules.lowStockThreshold, 10));
}

export function getEffectiveReorderQty(settings: ErpSettingsState): number {
  const ext = settings as ExtendedSettingsState;
  return Math.max(0, toSafeNumber(ext.defaultReorderQty, 25));
}

export function isDateLockedByFiscalCutoff(
  settings: ErpSettingsState,
  isoOrDateString: string
): boolean {
  const ext = settings as ExtendedSettingsState;
  const cutoff = (ext.lockEntriesBeforeDate || "").trim();
  if (!cutoff || !isoOrDateString) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) return false;
  const entryDate = isoOrDateString.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) return false;
  return entryDate < cutoff;
}

export function addDaysToIso(startIso: string, days: number): string {
  const baseMs = Date.parse(startIso);
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  const safeDays = Math.max(1, Math.round(toSafeNumber(days, 30)));
  return new Date(safeBase + safeDays * MS_PER_DAY).toISOString();
}

export function getRemainingDays(expiryIso: string): number {
  const expMs = Date.parse(expiryIso);
  if (Number.isNaN(expMs)) return 0;
  return Math.ceil((expMs - Date.now()) / MS_PER_DAY);
}

export function isLicenseExpired(client: PaidClientLicense): boolean {
  if (client.status === "suspended" || client.status === "expired") {
    return true;
  }
  return getRemainingDays(client.expiryDateIso) <= 0;
}

export function syncClientStatuses(
  clients: PaidClientLicense[]
): PaidClientLicense[] {
  return (Array.isArray(clients) ? clients : []).map((c) => {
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
  const days = Math.max(1, Math.round(toSafeNumber(defaultDays, 30)));
  return {
    id: createSafeId("cli"),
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
  const days = Math.max(1, Math.round(toSafeNumber(extraDays, 30)));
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
    lastPaymentNote: paymentNote.trim() || "Renewed",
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

export const DEFAULT_ERP_SETTINGS: ExtendedSettingsState = {
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  defaultWarehouseId: "wh-lhr-1",
  fiscalYearStartMonth: 7,
  lockEntriesBeforeDate: "",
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
    requireConfirmOnLogout: true,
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
  allowInvoiceDiscountEdit: true,
  requireCustomerOnCreditInvoice: true,
  lockPostedInvoices: false,
  invoiceNumberPattern: "{PREFIX}-{SEQ}",
  invoiceSequencePadLength: 4,
  printCopiesCount: 1,
  showTaxAndRegOnPrint: true,
  showCompanyHeaderOnPrint: true,
  creditLimitBehavior: "warn",
  creditGraceDays: 7,
  defaultReorderQty: 25,
  autoAlertOnZeroStock: true,
  requireExpenseNote: false,
  maxExpenseWithoutApprovalPkr: 50000,
  lastBackupAtIso: "",
};

export function cloneSettingsState<T>(data: T): T {
  try {
    if (typeof structuredClone === "function") {
      return structuredClone(data);
    }
  } catch {
    // fallback below
  }
  return JSON.parse(JSON.stringify(data)) as T;
}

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

export function canUserPerformAction(
  settings: ErpSettingsState,
  tabId: TabId,
  action: PermissionAction
): boolean {
  const role = getActiveUserRole(settings);
  if (!role) return true;
  const perm = role.permissions.find((p) => p.tabId === tabId);
  if (!perm || !perm.allowed) return false;
  return Boolean(perm.actions[action]);
}

export function createEmptyRole(): UserRole {
  return {
    id: createSafeId("role"),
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
  const remaining = roles.filter((r) => r.id !== id || r.isSystemRole);
  return remaining.length > 0 ? remaining : roles;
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
      const nextActions = {
        ...p.actions,
        [action]: enabled,
        ...(action === "view" && !enabled
          ? { create: false, edit: false, delete: false }
          : {}),
      };
      if (enabled && action !== "view") {
        nextActions.view = true;
      }
      const anyActionEnabled = Object.values(nextActions).some(Boolean);
      return {
        ...p,
        allowed: action === "view" ? enabled : p.allowed || anyActionEnabled,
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
    id: createSafeId("usr"),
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
  if (id === "usr-admin-1") return users;
  return users.filter((u) => u.id !== id);
}

export function createEmptyWarehouse(): Warehouse {
  const uniqueSuffix = `${Date.now().toString().slice(-3)}${Math.floor(
    Math.random() * 9 + 1
  )}`;
  return {
    id: createSafeId("wh"),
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
    id: createSafeId("agt"),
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

export function validateSettingsDetailed(
  state: ErpSettingsState
): ValidationIssue[] {
  const ext = state as ExtendedSettingsState;
  const issues: ValidationIssue[] = [];

  if (!state.company.name.trim()) {
    issues.push({ message: "Company Name is required.", section: "company" });
  }

  const activeWarehouses = state.warehouses.filter((w) => w.isActive);
  if (activeWarehouses.length === 0) {
    issues.push({
      message: "At least one active warehouse is required.",
      section: "warehouses",
    });
  }

  if (ext.defaultWarehouseId) {
    const defaultWh = state.warehouses.find(
      (w) => w.id === ext.defaultWarehouseId
    );
    if (!defaultWh || !defaultWh.isActive) {
      issues.push({
        message: "Default warehouse must exist and stay active.",
        section: "warehouses",
      });
    }
  }

  const seenCodes = new Set<string>();
  const seenPrefixes = new Set<string>();
  state.warehouses.forEach((w, index) => {
    if (!w.name.trim()) {
      issues.push({
        message: `Warehouse #${index + 1} name is required.`,
        section: "warehouses",
      });
    }
    if (!w.city.trim()) {
      issues.push({
        message: `Warehouse #${index + 1} city is required.`,
        section: "warehouses",
      });
    }
    const cleanCode = w.code.trim().toUpperCase();
    if (!cleanCode) {
      issues.push({
        message: `Warehouse #${index + 1} short code is required.`,
        section: "warehouses",
      });
    } else if (seenCodes.has(cleanCode)) {
      issues.push({
        message: `Duplicate warehouse code "${cleanCode}".`,
        section: "warehouses",
      });
    } else {
      seenCodes.add(cleanCode);
    }

    const cleanPrefix = (w.invoicePrefix || "").trim().toUpperCase();
    if (!cleanPrefix) {
      issues.push({
        message: `Warehouse #${index + 1} invoice prefix is required.`,
        section: "warehouses",
      });
    } else if (seenPrefixes.has(cleanPrefix)) {
      issues.push({
        message: `Duplicate invoice prefix "${cleanPrefix}".`,
        section: "warehouses",
      });
    } else {
      seenPrefixes.add(cleanPrefix);
    }
  });

  const seenRoleNames = new Set<string>();
  state.roles.forEach((r, index) => {
    const trimmedName = r.name.trim();
    if (!trimmedName) {
      issues.push({
        message: `Role #${index + 1} name is required.`,
        section: "roles-permissions",
      });
    } else {
      const lowerName = trimmedName.toLowerCase();
      if (seenRoleNames.has(lowerName)) {
        issues.push({
          message: `Duplicate role name "${trimmedName}".`,
          section: "roles-permissions",
        });
      } else {
        seenRoleNames.add(lowerName);
      }
    }
  });

  const seenUsernames = new Set<string>();
  const seenEmails = new Set<string>();
  state.users.forEach((u, index) => {
    if (!u.fullName.trim()) {
      issues.push({
        message: `User #${index + 1} name is required.`,
        section: "users",
      });
    }
    const cleanUsername = (u.username || "").trim().toLowerCase();
    if (cleanUsername) {
      if (seenUsernames.has(cleanUsername)) {
        issues.push({
          message: `Duplicate username "${u.username.trim()}".`,
          section: "users",
        });
      } else {
        seenUsernames.add(cleanUsername);
      }
    }
    const cleanEmail = (u.email || "").trim().toLowerCase();
    if (cleanEmail) {
      if (seenEmails.has(cleanEmail)) {
        issues.push({
          message: `Duplicate user email "${u.email.trim()}".`,
          section: "users",
        });
      } else {
        seenEmails.add(cleanEmail);
      }
    }
  });

  state.priceTiers.forEach((tier) => {
    if (tier.defaultDiscountPercent < 0 || tier.defaultDiscountPercent > 100) {
      issues.push({
        message: `${tier.label}: discount must be between 0% and 100%.`,
        section: "pricing",
      });
    }
    if (tier.creditDays < 0) {
      issues.push({
        message: `${tier.label}: credit days cannot be negative.`,
        section: "pricing",
      });
    }
    if (tier.maxCreditLimit < 0) {
      issues.push({
        message: `${tier.label}: credit limit cannot be negative.`,
        section: "pricing",
      });
    }
  });

  if (
    state.billing.defaultSalesTaxPercent < 0 ||
    state.billing.defaultSalesTaxPercent > 100
  ) {
    issues.push({
      message: "Default Sales Tax must be between 0% and 100%.",
      section: "billing",
    });
  }
  if (
    state.billing.defaultWithholdingPercent < 0 ||
    state.billing.defaultWithholdingPercent > 100
  ) {
    issues.push({
      message: "Withholding Tax Rate must be between 0% and 100%.",
      section: "billing",
    });
  }
  if (state.billing.nextInvoiceSequence < 1) {
    issues.push({
      message: "Next Invoice Number must be at least 1.",
      section: "billing",
    });
  }
  if (
    toSafeNumber(ext.invoiceSequencePadLength, 4) < 1 ||
    toSafeNumber(ext.invoiceSequencePadLength, 4) > 8
  ) {
    issues.push({
      message: "Invoice Number Padding must be between 1 and 8 digits.",
      section: "billing",
    });
  }
  if (
    toSafeNumber(ext.printCopiesCount, 1) < 1 ||
    toSafeNumber(ext.printCopiesCount, 1) > 5
  ) {
    issues.push({
      message: "Print Copies count must be between 1 and 5.",
      section: "billing",
    });
  }
  if (toSafeNumber(ext.creditGraceDays, 0) < 0) {
    issues.push({
      message: "Credit Grace Days cannot be negative.",
      section: "billing",
    });
  }

  if (toSafeNumber(state.inventoryRules.lowStockThreshold, 0) < 0) {
    issues.push({
      message: "Low Stock Alert Threshold cannot be negative.",
      section: "inventory-rules",
    });
  }
  if (toSafeNumber(ext.defaultReorderQty, 0) < 0) {
    issues.push({
      message: "Default Reorder Quantity cannot be negative.",
      section: "inventory-rules",
    });
  }

  const anyPaymentEnabled = Object.values(state.paymentMethods).some(Boolean);
  if (!anyPaymentEnabled) {
    issues.push({
      message: "At least one payment mode must stay enabled.",
      section: "payments",
    });
  }

  if (toSafeNumber(ext.maxExpenseWithoutApprovalPkr, 0) < 0) {
    issues.push({
      message: "Expense approval limit cannot be negative.",
      section: "security-backup",
    });
  }

  const fiscalMonth = toSafeNumber(ext.fiscalYearStartMonth, 7);
  if (fiscalMonth < 1 || fiscalMonth > 12) {
    issues.push({
      message: "Fiscal Year Start Month must be between 1 and 12.",
      section: "security-backup",
    });
  }

  const lockDate = (ext.lockEntriesBeforeDate || "").trim();
  if (lockDate && !/^\d{4}-\d{2}-\d{2}$/.test(lockDate)) {
    issues.push({
      message: "Accounting lock date must be in YYYY-MM-DD format.",
      section: "security-backup",
    });
  }

  const activeUserObj = state.users.find(
    (u) => u.id === state.security.activeUserId
  );
  if (activeUserObj && !activeUserObj.isActive) {
    issues.push({
      message: "Selected active user is currently marked inactive.",
      section: "security-backup",
    });
  }

  return issues;
}

export function validateSettings(state: ErpSettingsState): string[] {
  return validateSettingsDetailed(state).map((item) => item.message);
}

function mergeSettingsWithDefaults(
  raw: Partial<ExtendedSettingsState> | null | undefined
): ExtendedSettingsState {
  const parsed = raw && typeof raw === "object" ? raw : {};
  const rawBilling =
    parsed.billing || ({} as Partial<ErpSettingsState["billing"]>);
  const rawInv =
    parsed.inventoryRules ||
    ({} as Partial<ErpSettingsState["inventoryRules"]>);
  const rawSec =
    parsed.security || ({} as Partial<ErpSettingsState["security"]>);
  const rawCompany =
    parsed.company || ({} as Partial<ErpSettingsState["company"]>);
  const rawPaid =
    parsed.paidService || ({} as Partial<ErpSettingsState["paidService"]>);

  const mergedClients = syncClientStatuses(
    rawPaid.clients ?? DEFAULT_ERP_SETTINGS.paidService.clients
  );

  const mergedWarehouses = parsed.warehouses?.length
    ? parsed.warehouses.map((w, idx) => {
        const fallbackWh =
          DEFAULT_ERP_SETTINGS.warehouses[idx] ??
          DEFAULT_ERP_SETTINGS.warehouses[0];
        const cleanCode = String(w.code ?? "").trim().toUpperCase();
        return {
          ...fallbackWh,
          ...w,
          name: String(w.name ?? "").trim() || fallbackWh.name,
          city: String(w.city ?? "").trim() || fallbackWh.city,
          code: cleanCode || fallbackWh.code,
          invoicePrefix:
            String(w.invoicePrefix ?? "").trim().toUpperCase() ||
            `SBT-${cleanCode || fallbackWh.code}`,
          isActive: Boolean(w.isActive ?? true),
        };
      })
    : DEFAULT_ERP_SETTINGS.warehouses;

  const activeWhIds = new Set(
    mergedWarehouses.filter((w) => w.isActive).map((w) => w.id)
  );
  const resolvedDefaultWarehouseId =
    parsed.defaultWarehouseId && activeWhIds.has(parsed.defaultWarehouseId)
      ? parsed.defaultWarehouseId
      : mergedWarehouses.find((w) => w.isActive)?.id ??
        mergedWarehouses[0]?.id ??
        "wh-lhr-1";

  const mergedPayments = {
    ...DEFAULT_ERP_SETTINGS.paymentMethods,
    ...(parsed.paymentMethods || {}),
  };
  const hasAnyPayment = Object.values(mergedPayments).some(Boolean);

  const pattern: InvoiceNumberPattern =
    parsed.invoiceNumberPattern === "{PREFIX}-{YY}-{SEQ}" ||
    parsed.invoiceNumberPattern === "{PREFIX}-{YYYY}-{SEQ}" ||
    parsed.invoiceNumberPattern === "{PREFIX}-{SEQ}"
      ? parsed.invoiceNumberPattern
      : "{PREFIX}-{SEQ}";

  const creditBehavior: CreditLimitBehavior =
    parsed.creditLimitBehavior === "block" ? "block" : "warn";

  const fiscalMonth = clampNumber(
    Math.round(toSafeNumber(parsed.fiscalYearStartMonth, 7)),
    1,
    12
  );

  const rawLockDate = String(parsed.lockEntriesBeforeDate ?? "").trim();
  const safeLockDate = /^\d{4}-\d{2}-\d{2}$/.test(rawLockDate)
    ? rawLockDate
    : "";

  return {
    ...DEFAULT_ERP_SETTINGS,
    ...parsed,
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    defaultWarehouseId: resolvedDefaultWarehouseId,
    fiscalYearStartMonth: fiscalMonth,
    lockEntriesBeforeDate: safeLockDate,
    company: {
      ...DEFAULT_ERP_SETTINGS.company,
      ...rawCompany,
      name: String(rawCompany.name ?? DEFAULT_ERP_SETTINGS.company.name),
      tagline: String(rawCompany.tagline ?? ""),
      ntn: String(rawCompany.ntn ?? ""),
      strn: String(rawCompany.strn ?? ""),
      phone: String(rawCompany.phone ?? ""),
      email: String(rawCompany.email ?? ""),
      headOfficeAddress: String(rawCompany.headOfficeAddress ?? ""),
      invoiceFooterNote: String(
        rawCompany.invoiceFooterNote ??
          DEFAULT_ERP_SETTINGS.company.invoiceFooterNote
      ),
    },
    billing: {
      ...DEFAULT_ERP_SETTINGS.billing,
      ...rawBilling,
      currencyCode: "PKR",
      currencySymbol: "Rs.",
      defaultSalesTaxPercent: toSafeNumber(
        rawBilling.defaultSalesTaxPercent,
        DEFAULT_ERP_SETTINGS.billing.defaultSalesTaxPercent
      ),
      applyWithholdingTax: Boolean(
        rawBilling.applyWithholdingTax ??
          DEFAULT_ERP_SETTINGS.billing.applyWithholdingTax
      ),
      defaultWithholdingPercent: toSafeNumber(
        rawBilling.defaultWithholdingPercent,
        DEFAULT_ERP_SETTINGS.billing.defaultWithholdingPercent
      ),
      nextInvoiceSequence: Math.max(
        1,
        toSafeNumber(
          rawBilling.nextInvoiceSequence,
          DEFAULT_ERP_SETTINGS.billing.nextInvoiceSequence
        )
      ),
    },
    inventoryRules: {
      ...DEFAULT_ERP_SETTINGS.inventoryRules,
      ...rawInv,
      lowStockThreshold: toSafeNumber(
        rawInv.lowStockThreshold,
        DEFAULT_ERP_SETTINGS.inventoryRules.lowStockThreshold
      ),
      allowNegativeStock: Boolean(
        rawInv.allowNegativeStock ??
          DEFAULT_ERP_SETTINGS.inventoryRules.allowNegativeStock
      ),
      requireWarehouseOnStockMove: Boolean(
        rawInv.requireWarehouseOnStockMove ??
          DEFAULT_ERP_SETTINGS.inventoryRules.requireWarehouseOnStockMove
      ),
    },
    paymentMethods: hasAnyPayment
      ? mergedPayments
      : DEFAULT_ERP_SETTINGS.paymentMethods,
    security: {
      ...DEFAULT_ERP_SETTINGS.security,
      ...rawSec,
      autoLockMinutes: toSafeNumber(
        rawSec.autoLockMinutes,
        DEFAULT_ERP_SETTINGS.security.autoLockMinutes
      ),
      requireConfirmOnLogout: Boolean(
        rawSec.requireConfirmOnLogout ??
          DEFAULT_ERP_SETTINGS.security.requireConfirmOnLogout
      ),
      activeUserId: String(
        rawSec.activeUserId ?? DEFAULT_ERP_SETTINGS.security.activeUserId
      ),
      activeEmail: String(rawSec.activeEmail ?? ""),
      savedLoginEmail: String(rawSec.savedLoginEmail ?? ""),
      isLoggedIn: Boolean(
        rawSec.isLoggedIn ?? DEFAULT_ERP_SETTINGS.security.isLoggedIn
      ),
    },
    paidService: {
      ...DEFAULT_ERP_SETTINGS.paidService,
      ...rawPaid,
      clients: mergedClients,
    },
    warehouses: mergedWarehouses,
    priceTiers: parsed.priceTiers?.length
      ? parsed.priceTiers
      : DEFAULT_ERP_SETTINGS.priceTiers,
    salesAgents: parsed.salesAgents ?? DEFAULT_ERP_SETTINGS.salesAgents,
    roles: parsed.roles?.length ? parsed.roles : DEFAULT_ERP_SETTINGS.roles,
    users: parsed.users?.length ? parsed.users : DEFAULT_ERP_SETTINGS.users,
    allowInvoiceDiscountEdit: Boolean(
      parsed.allowInvoiceDiscountEdit ??
        DEFAULT_ERP_SETTINGS.allowInvoiceDiscountEdit
    ),
    requireCustomerOnCreditInvoice: Boolean(
      parsed.requireCustomerOnCreditInvoice ??
        DEFAULT_ERP_SETTINGS.requireCustomerOnCreditInvoice
    ),
    lockPostedInvoices: Boolean(
      parsed.lockPostedInvoices ?? DEFAULT_ERP_SETTINGS.lockPostedInvoices
    ),
    invoiceNumberPattern: pattern,
    invoiceSequencePadLength: clampNumber(
      Math.round(
        toSafeNumber(
          parsed.invoiceSequencePadLength,
          DEFAULT_ERP_SETTINGS.invoiceSequencePadLength ?? 4
        )
      ),
      1,
      8
    ),
    printCopiesCount: clampNumber(
      Math.round(
        toSafeNumber(
          parsed.printCopiesCount,
          DEFAULT_ERP_SETTINGS.printCopiesCount ?? 1
        )
      ),
      1,
      5
    ),
    showTaxAndRegOnPrint: Boolean(
      parsed.showTaxAndRegOnPrint ??
        DEFAULT_ERP_SETTINGS.showTaxAndRegOnPrint
    ),
    showCompanyHeaderOnPrint: Boolean(
      parsed.showCompanyHeaderOnPrint ??
        DEFAULT_ERP_SETTINGS.showCompanyHeaderOnPrint
    ),
    creditLimitBehavior: creditBehavior,
    creditGraceDays: Math.max(
      0,
      Math.round(
        toSafeNumber(
          parsed.creditGraceDays,
          DEFAULT_ERP_SETTINGS.creditGraceDays ?? 7
        )
      )
    ),
    defaultReorderQty: toSafeNumber(
      parsed.defaultReorderQty,
      DEFAULT_ERP_SETTINGS.defaultReorderQty ?? 25
    ),
    autoAlertOnZeroStock: Boolean(
      parsed.autoAlertOnZeroStock ?? DEFAULT_ERP_SETTINGS.autoAlertOnZeroStock
    ),
    requireExpenseNote: Boolean(
      parsed.requireExpenseNote ?? DEFAULT_ERP_SETTINGS.requireExpenseNote
    ),
    maxExpenseWithoutApprovalPkr: Math.max(
      0,
      toSafeNumber(
        parsed.maxExpenseWithoutApprovalPkr,
        DEFAULT_ERP_SETTINGS.maxExpenseWithoutApprovalPkr ?? 50000
      )
    ),
    lastBackupAtIso: String(parsed.lastBackupAtIso ?? ""),
  };
}

function unwrapBackupPayload(
  rawJson: string
): Partial<ExtendedSettingsState> | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const envelope = parsed as Partial<SettingsBackupEnvelope>;
    if (
      envelope.settings &&
      typeof envelope.settings === "object" &&
      !Array.isArray(envelope.settings)
    ) {
      return envelope.settings;
    }
    return parsed as Partial<ExtendedSettingsState>;
  } catch {
    return null;
  }
}

export function loadPersistedSettings(): ErpSettingsState {
  if (typeof window === "undefined") return cloneSettingsState(DEFAULT_ERP_SETTINGS);
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return cloneSettingsState(DEFAULT_ERP_SETTINGS);
    const parsed = unwrapBackupPayload(raw);
    if (!parsed) return cloneSettingsState(DEFAULT_ERP_SETTINGS);
    return mergeSettingsWithDefaults(parsed);
  } catch {
    return cloneSettingsState(DEFAULT_ERP_SETTINGS);
  }
}

export function persistSettings(state: ErpSettingsState): boolean {
  if (typeof window === "undefined") return false;
  try {
    const normalized = mergeSettingsWithDefaults(state as ExtendedSettingsState);
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function exportSettingsJson(state: ErpSettingsState): string {
  const normalized = mergeSettingsWithDefaults(state as ExtendedSettingsState);
  const envelope: SettingsBackupEnvelope = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    exportedAtIso: new Date().toISOString(),
    settings: normalized,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseImportedSettingsJson(
  rawJson: string
): ErpSettingsState | null {
  const unwrapped = unwrapBackupPayload(rawJson);
  if (!unwrapped) return null;
  return mergeSettingsWithDefaults(unwrapped);
}