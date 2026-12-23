/**
 * The permission catalogue: plain data, no database access. Shared by the app
 * (lib/permissions.ts re-exports it), the seed and reset scripts, and startup setup.
 */
export const PERMISSIONS = {
  "dashboard.view": "View dashboard",
  "dashboard.financials": "View financial summary",
  "orders.view": "View orders",
  "orders.pricing": "View CMT pricing",
  "orders.write": "Edit orders",
  "orders.update_status": "Update order status",
  "line_balance.view": "View line balance",
  "line_balance.write": "Edit line balance",
  "production.view": "View production",
  "production.write": "Enter production",
  "resources.view": "View resources",
  "resources.write": "Edit resources",
  "resources.update_machine_status": "Update machine status",
  "timesheet.view": "View timesheet and decide leave",
  "finance.view": "View finance",
  "finance.write": "Edit finance",
  "settings.view": "View settings",
  "settings.write": "Edit settings",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const SUPERVISOR_DEFAULTS: PermissionKey[] = [
  "dashboard.view",
  "orders.view",
  "orders.update_status", // no orders.write / orders.pricing: status moves only
  "line_balance.view",
  "line_balance.write",
  "production.view",
  "production.write",
  "resources.view",
  "resources.update_machine_status",
];

/** Settings-page group heading for each permission prefix. */
export const PERMISSION_GROUPS: Record<string, string> = {
  dashboard: "Dashboard",
  orders: "Orders",
  line_balance: "Line Balance",
  production: "Production",
  resources: "Resources",
  timesheet: "Timesheet",
  finance: "Finance",
  settings: "Settings",
};
