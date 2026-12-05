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

export type Role = "OWNER" | "ADMIN" | "SUPERVISOR";

const OWNER_ONLY_PREFIXES = ["finance.", "settings."];

const cache = new Map<Role, Set<string>>();
export function invalidatePermissionCache() { cache.clear(); }

export async function hasPermission(role: Role, key: PermissionKey): Promise<boolean> {
  // Finance and Settings are OWNER-only, unconditionally (Loop 4). Not editable via role_permissions.
  if (OWNER_ONLY_PREFIXES.some((p) => key.startsWith(p))) return role === "OWNER";
  // OWNER and ADMIN hold every other permission, unconditionally.
  // Hard-coded on purpose: the owner can never lock themselves out.
  if (role === "OWNER" || role === "ADMIN") return true;

  let set = cache.get(role);
  if (!set) {
    const { db } = await import("./db");
    const { rolePermissions } = await import("./db/schema");
    const { eq } = await import("drizzle-orm");
    const rows = await db
      .select({ key: rolePermissions.permissionKey })
      .from(rolePermissions)
      .where(eq(rolePermissions.role, role));
    set = new Set(rows.map((r) => r.key));
    cache.set(role, set);
  }
  return set.has(key);
}

export async function allowedPermissions(role: Role): Promise<PermissionKey[]> {
  const out: PermissionKey[] = [];
  for (const k of Object.keys(PERMISSIONS) as PermissionKey[]) {
    if (await hasPermission(role, k)) out.push(k);
  }
  return out;
}
