/**
 * Idempotent seed: permissions, SUPERVISOR defaults, two test accounts.
 * Run with `npm run db:seed`.
 */
import { count, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { buyers, machines, permissions, rolePermissions, user, workers } from "./schema";
import { auth } from "../auth";
import {
  PERMISSIONS, SUPERVISOR_DEFAULTS, invalidatePermissionCache, type PermissionKey, type Role,
} from "../permissions";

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

  // 5. Resources sample data (idempotent)
  await db
    .insert(workers)
    .values([
      { employeeCode: "W-001", name: "Budi Santoso", skill: "Single Needle", isActive: true, wageType: "DAILY", wageRate: 85000 },
      { employeeCode: "W-002", name: "Siti Rahayu", skill: "Overlock", isActive: true, wageType: "PIECE_RATE", wageRate: 1500 },
      { employeeCode: "W-003", name: "Agus Wijaya", skill: "Cutting", isActive: true, wageType: "DAILY", wageRate: 90000 },
    ])
    .onConflictDoNothing({ target: workers.employeeCode });

  await db
    .insert(machines)
    .values([
      { code: "SN-01", name: "Single Needle 01", type: "SINGLE_NEEDLE", status: "WORKING", location: "Line A" },
      { code: "OL-01", name: "Overlock 01", type: "OVERLOCK", status: "WORKING", location: "Line A" },
      { code: "CS-01", name: "Coverstitch 01", type: "COVERSTITCH", status: "MAINTENANCE", location: "Line B" },
    ])
    .onConflictDoNothing({ target: machines.code });

  // buyers.name has no unique index, so dedupe by name explicitly.
  const sampleBuyers = [
    { name: "Nordika Apparel", contactName: "Erik Johansson", phone: "+46-8-1234", email: "erik@nordika.se", defaultCmtRate: 25000 },
    { name: "Urban Thread Co.", contactName: "Maya Chen", phone: "+1-415-555-0199", email: "maya@urbanthread.co", defaultCmtRate: 32000 },
    { name: "Sakura Uniforms", contactName: "Kenji Tanaka", phone: "+81-3-1234", email: "kenji@sakura-u.jp", defaultCmtRate: 28000 },
  ];
  for (const b of sampleBuyers) {
    const found = await db.select({ id: buyers.id }).from(buyers).where(eq(buyers.name, b.name)).limit(1);
    if (found.length === 0) await db.insert(buyers).values(b);
  }

  const [{ w }] = await db.select({ w: count() }).from(workers);
  const [{ m }] = await db.select({ m: count() }).from(machines);
  const [{ b }] = await db.select({ b: count() }).from(buyers);
  const supervisorKeys = (
    await db.select({ k: rolePermissions.permissionKey }).from(rolePermissions).where(eq(rolePermissions.role, "SUPERVISOR"))
  ).map((r) => r.k);
  console.log(`resources: ${w} workers, ${m} machines, ${b} buyers`);
  console.log(`supervisor has resources.update_machine_status: ${supervisorKeys.includes("resources.update_machine_status")}`);

  // Clears this process's cache only; a running server keeps its own cache until restart.
  invalidatePermissionCache();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
