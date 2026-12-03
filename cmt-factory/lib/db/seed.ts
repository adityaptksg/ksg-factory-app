/**
 * Idempotent seed: permissions, SUPERVISOR defaults, two test accounts.
 * Run with `npm run db:seed`.
 */
import { eq, sql } from "drizzle-orm";
import { db } from "./index";
import { permissions, rolePermissions, user } from "./schema";
import { auth } from "../auth";
import { PERMISSIONS, SUPERVISOR_DEFAULTS, type PermissionKey, type Role } from "../permissions";

const GROUPS: Record<string, string> = {
  dashboard: "Dashboard",
  orders: "Orders",
  line_balance: "Line Balance",
  production: "Production",
  resources: "Resources",
  finance: "Finance",
  settings: "Settings",
};

const ACCOUNTS: { email: string; password: string; name: string; role: Role }[] = [
  { email: "owner@cmt.local", password: "Owner12345!", name: "Factory Owner", role: "OWNER" },
  { email: "supervisor@cmt.local", password: "Super12345!", name: "Floor Supervisor", role: "SUPERVISOR" },
];

async function main() {
  // 1. Permission catalogue
  const permRows = (Object.keys(PERMISSIONS) as PermissionKey[]).map((key) => ({
    key,
    label: PERMISSIONS[key],
    group: GROUPS[key.split(".")[0]],
  }));
  // Upsert so label/group edits (e.g. wording changes) reach existing databases.
  await db
    .insert(permissions)
    .values(permRows)
    .onConflictDoUpdate({
      target: permissions.key,
      set: { label: sql`excluded.label`, group: sql`excluded."group"` },
    });

  // 2. SUPERVISOR defaults
  await db
    .insert(rolePermissions)
    .values(SUPERVISOR_DEFAULTS.map((permissionKey) => ({ role: "SUPERVISOR" as const, permissionKey })))
    .onConflictDoNothing();

  // 3. Accounts (server-side API, no HTTP)
  const summary: { email: string; name: string; role: string; status: string }[] = [];
  for (const a of ACCOUNTS) {
    const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, a.email));
    let status = "exists";
    if (existing.length === 0) {
      await auth.api.signUpEmail({ body: { email: a.email, password: a.password, name: a.name } });
      status = "created";
    }
    await db.update(user).set({ role: a.role, name: a.name }).where(eq(user.email, a.email));
    summary.push({ email: a.email, name: a.name, role: a.role, status });
  }

  // 4. Summary
  console.log(`permissions: ${permRows.length}, supervisor defaults: ${SUPERVISOR_DEFAULTS.length}`);
  console.table(summary);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
