import { PERMISSIONS, type PermissionKey } from "./permission-catalog";

// The catalogue itself is plain data in permission-catalog.ts (no database access), so
// scripts and server startup can use it too. Re-exported here for existing imports.
export { PERMISSIONS, SUPERVISOR_DEFAULTS, PERMISSION_GROUPS, type PermissionKey } from "./permission-catalog";

export type Role = "OWNER" | "ADMIN" | "SUPERVISOR";

const OWNER_ONLY_PREFIXES = ["finance.", "settings."];

/**
 * Permissions that reveal money: CMT rates and order values (orders.pricing), wages and
 * buyer default rates (resources.write gates both), the dashboard finance card.
 * A SUPERVISOR never holds them, whatever role_permissions says.
 */
const NEVER_FOR_SUPERVISOR = new Set<PermissionKey>(["orders.pricing", "resources.write", "dashboard.financials"]);

const cache = new Map<Role, Set<string>>();
export function invalidatePermissionCache() { cache.clear(); }

export async function hasPermission(role: Role, key: PermissionKey): Promise<boolean> {
  // Finance and Settings are OWNER-only, unconditionally (Loop 4). Not editable via role_permissions.
  if (OWNER_ONLY_PREFIXES.some((p) => key.startsWith(p))) return role === "OWNER";
  // OWNER and ADMIN hold every other permission, unconditionally.
  // Hard-coded on purpose: the owner can never lock themselves out.
  if (role === "OWNER" || role === "ADMIN") return true;
  if (NEVER_FOR_SUPERVISOR.has(key)) return false;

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
