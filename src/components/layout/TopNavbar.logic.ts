import { TabId, Warehouse } from "@/types/erp.types";

export interface NavTabItem {
  id: TabId;
  label: string;
}

export const MAIN_WAREHOUSE_ID = "wh-w01";

export const NAV_TABS: NavTabItem[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "new-invoice", label: "New Invoice" },
  { id: "invoice-history", label: "Invoice History" },
  { id: "inventory", label: "Inventory" },
  { id: "expenses", label: "Expenses" },
  { id: "reports", label: "Reports" },
  { id: "customer-ledger", label: "Customer Ledger" },
  { id: "supplier-ledger", label: "Supplier Ledger" },
  { id: "settings", label: "Settings" },
];

export function formatWarehouseLabel(warehouse: Warehouse): string {
  const name = (warehouse.name ?? "").trim() || "Saifi Butt Traders";
  const code = (warehouse.code ?? "").trim() || "W01";
  return `${name} (${code})`;
}

export function buildWarehouseOptions(
  warehouses: Warehouse[]
): { id: string; label: string }[] {
  const activeList = Array.isArray(warehouses) ? warehouses : [];
  if (activeList.length === 0) {
    return [{ id: MAIN_WAREHOUSE_ID, label: "Saifi Butt Traders (W01)" }];
  }
  return activeList.map((wh) => ({
    id: wh.id,
    label: formatWarehouseLabel(wh),
  }));
}

export function isTabActive(currentTab: TabId, targetTab: TabId): boolean {
  return currentTab === targetTab;
}