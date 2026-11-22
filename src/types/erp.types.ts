export type TabId =
  | "dashboard"
  | "new-invoice"
  | "invoice-history"
  | "inventory"
  | "expenses"
  | "reports"
  | "customer-ledger"
  | "supplier-ledger"
  | "settings";

export type PriceTierKey = "wholesale" | "retail" | "distributor";

export type PaymentModeKey =
  | "cash"
  | "bankTransfer"
  | "cheque"
  | "mobileWallet"
  | "creditAccount";

export type PermissionAction = "view" | "create" | "edit" | "delete";

export interface TabPermissionConfig {
  tabId: TabId;
  allowed: boolean;
  actions: Record<PermissionAction, boolean>;
}

export interface UserRole {
  id: string;
  name: string;
  description: string;
  isSystemRole?: boolean;
  permissions: TabPermissionConfig[];
}

export interface SystemUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  password: string;
  phone: string;
  roleId: string;
  assignedWarehouseId: string;
  isActive: boolean;
}

export type UserAccount = SystemUser;

export type PaidClientStatus = "active" | "expired" | "suspended";

export type PaidServiceStatus = PaidClientStatus | "paid" | "unpaid" | "trial";

export interface PaidClientLicense {
  id: string;
  clientName: string;
  clientEmail: string;
  businessName: string;
  phone: string;
  planDays: number; // default 30 days
  startDateIso: string;
  expiryDateIso: string;
  monthlyFeePkr: number;
  status: PaidClientStatus;
  lastPaymentNote: string;
}

export interface PaidServiceSettings {
  isSoftwareAdmin: boolean;
  softwareAdminEmail: string;
  defaultTrialDays: number; // 30
  autoLockOnExpiry: boolean;
  expiredBlockMessage: string;
  clients: PaidClientLicense[];
  isPaid?: boolean;
  status?: PaidServiceStatus;
}

export interface NavTabItem {
  id: TabId;
  label: string;
}

export interface CompanyProfile {
  name: string;
  tagline: string;
  ntn: string;
  strn: string;
  phone: string;
  email: string;
  headOfficeAddress: string;
  invoiceFooterNote: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  managerName: string;
  managerPhone: string;
  invoicePrefix: string;
  isActive: boolean;
}

export interface PriceTierConfig {
  key: PriceTierKey;
  label: string;
  defaultDiscountPercent: number;
  creditDays: number;
  maxCreditLimit: number;
  description: string;
}

export interface SalesAgent {
  id: string;
  name: string;
  role: "Field Salesman" | "Sub-Agency" | "Distributor Rep";
  phone: string;
  assignedWarehouseId: string;
  assignedRegions: string;
  commissionPercent: number;
  isActive: boolean;
}

export interface TaxAndBillingSettings {
  currencyCode: "PKR";
  currencySymbol: "Rs.";
  defaultSalesTaxPercent: number;
  applyWithholdingTax: boolean;
  defaultWithholdingPercent: number;
  nextInvoiceSequence: number;
}

export interface InventoryRulesSettings {
  lowStockThreshold: number;
  allowNegativeStock: boolean;
  requireWarehouseOnStockMove: boolean;
}

export interface PaymentMethodsSettings {
  cash: boolean;
  bankTransfer: boolean;
  cheque: boolean;
  mobileWallet: boolean;
  creditAccount: boolean;
}

export interface SecuritySessionSettings {
  autoLockMinutes: number;
  requireConfirmOnLogout: boolean;
  activeUserId: string;
  activeEmail: string;
  savedLoginEmail: string;
  isLoggedIn: boolean;
}

export interface ErpSettingsState {
  company: CompanyProfile;
  warehouses: Warehouse[];
  priceTiers: PriceTierConfig[];
  salesAgents: SalesAgent[];
  billing: TaxAndBillingSettings;
  roles: UserRole[];
  users: SystemUser[];
  inventoryRules: InventoryRulesSettings;
  paymentMethods: PaymentMethodsSettings;
  security: SecuritySessionSettings;
  paidService: PaidServiceSettings;
}