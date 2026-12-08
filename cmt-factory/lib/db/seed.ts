/**
 * Idempotent seed: permissions, SUPERVISOR defaults, two test accounts.
 * Run with `npm run db:seed`.
 */
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index";
import {
  attendance, buyers, expenses, invoices, lineBalanceOperations, lineBalanceSheets, machines, orders, permissions, productionEntries,
  rolePermissions, user, workers,
} from "./schema";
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
  // Loop 0 granted orders.write to SUPERVISOR; supervisors may only move status, never edit or see pricing.
  await db
    .delete(rolePermissions)
    .where(and(eq(rolePermissions.role, "SUPERVISOR"), inArray(rolePermissions.permissionKey, ["orders.write", "orders.pricing"])));

  // 3. Accounts (server-side API, no HTTP)
  const summary: { email: string; name: string; role: string; status: string }[] = [];
  for (const a of ACCOUNTS) {
    const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, a.email));
    let status = "exists";
    if (existing.length === 0) {
      // Public sign-up is disabled; a server-side admin call (no request headers) is trusted.
      await auth.api.createUser({ body: { email: a.email, password: a.password, name: a.name, role: a.role } });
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

  // 6. Orders + line balance sample data (idempotent)
  const [nordika] = await db.select({ id: buyers.id }).from(buyers).where(eq(buyers.name, "Nordika Apparel")).limit(1);
  await db
    .insert(orders)
    .values({
      buyerId: nordika.id,
      poNumber: "PO-2024-001",
      styleCode: "Basic Tee",
      quantity: 1000,
      isFabricReceived: true,
      cmtRate: 25000,
      status: "CUTTING",
      orderDate: new Date(),
    })
    .onConflictDoNothing({ target: [orders.buyerId, orders.poNumber] });
  const [po] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.buyerId, nordika.id), eq(orders.poNumber, "PO-2024-001")))
    .limit(1);

  await db
    .insert(lineBalanceSheets)
    .values({ orderId: po.id, name: "PO-2024-001", workHoursPerDay: 8, efficiencyFactor: 0.7 })
    .onConflictDoNothing({ target: lineBalanceSheets.orderId });
  const [sheet] = await db
    .select({ id: lineBalanceSheets.id })
    .from(lineBalanceSheets)
    .where(eq(lineBalanceSheets.orderId, po.id))
    .limit(1);

  const [{ ops }] = await db
    .select({ ops: count() })
    .from(lineBalanceOperations)
    .where(eq(lineBalanceOperations.sheetId, sheet.id));
  if (ops === 0) {
    const workerId = async (name: string) =>
      (await db.select({ id: workers.id }).from(workers).where(eq(workers.name, name)).limit(1))[0]?.id ?? null;
    const budi = await workerId("Budi Santoso");
    const siti = await workerId("Siti Rahayu");
    await db.insert(lineBalanceOperations).values([
      { sheetId: sheet.id, seq: 1, name: "Make Collar", machineType: "SINGLE_NEEDLE", secondsPerPiece: 45, workerId: budi },
      { sheetId: sheet.id, seq: 2, name: "Make Sleeve", machineType: "OVERLOCK", secondsPerPiece: 60, workerId: siti },
      { sheetId: sheet.id, seq: 3, name: "Attach Sleeve", machineType: "OVERLOCK", secondsPerPiece: 30, workerId: siti },
    ]);
  }
  const [{ o }] = await db.select({ o: count() }).from(orders);
  console.log(`orders: ${o}, PO-2024-001 operations: ${ops === 0 ? "3 (created)" : `${ops} (exist)`}`);
  console.log(`supervisor has orders.update_status: ${(
    await db.select({ k: rolePermissions.permissionKey }).from(rolePermissions)
      .where(and(eq(rolePermissions.role, "SUPERVISOR"), eq(rolePermissions.permissionKey, "orders.update_status")))
  ).length === 1}`);

  // 7. Production + attendance sample data for today (Asia/Jakarta business day; idempotent)
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const workerIdByName = async (name: string) =>
    (await db.select({ id: workers.id }).from(workers).where(eq(workers.name, name)).limit(1))[0]?.id;
  const [budiId, sitiId, agusId] = await Promise.all(
    ["Budi Santoso", "Siti Rahayu", "Agus Wijaya"].map(workerIdByName),
  );
  const [collar] = await db
    .select({ id: lineBalanceOperations.id })
    .from(lineBalanceOperations)
    .where(and(eq(lineBalanceOperations.sheetId, sheet.id), eq(lineBalanceOperations.name, "Make Collar")))
    .limit(1);

  if (budiId && collar) {
    await db
      .insert(productionEntries)
      .values({
        entryDate: today, orderId: po.id, workerId: budiId, operationId: collar.id,
        qtyStitched: 150, qtyRework: 5, qtyDefect: 2, hoursWorked: 8,
      })
      // No target: SQLite's bare ON CONFLICT DO NOTHING covers the partial unique indexes.
      // (drizzle 0.45 emits `onConflictDoNothing({ where })` after DO NOTHING — invalid SQL.)
      .onConflictDoNothing();
  }
  const sampleAttendance = [
    { workerId: budiId, status: "PRESENT" as const, hoursWorked: 8 },
    { workerId: sitiId, status: "PRESENT" as const, hoursWorked: 8 },
    { workerId: agusId, status: "ABSENT" as const, hoursWorked: 0 },
  ].filter((a): a is { workerId: string; status: "PRESENT" | "ABSENT"; hoursWorked: number } => Boolean(a.workerId));
  if (sampleAttendance.length) {
    await db
      .insert(attendance)
      .values(sampleAttendance.map((a) => ({ ...a, attendanceDate: today })))
      .onConflictDoNothing({ target: [attendance.attendanceDate, attendance.workerId] });
  }
  const [{ pe }] = await db.select({ pe: count() }).from(productionEntries).where(eq(productionEntries.entryDate, today));
  const [{ at }] = await db.select({ at: count() }).from(attendance).where(eq(attendance.attendanceDate, today));
  console.log(`production (${today}): ${pe} entries, ${at} attendance rows`);

  // 8. Finance sample data (idempotent): two expenses dated today, one part-paid invoice for PO-2024-001.
  const sampleExpenses = [
    { category: "Utilities", description: "Electricity Bill", amount: 1500000, paymentMethod: "Bank transfer" },
    { category: "Machine Repair", description: "Sewing machine repair", amount: 500000, paymentMethod: "Cash" },
  ];
  for (const e of sampleExpenses) {
    const found = await db.select({ id: expenses.id }).from(expenses).where(eq(expenses.description, e.description)).limit(1);
    if (found.length === 0) await db.insert(expenses).values({ ...e, expenseDate: today });
  }
  const [poRow] = await db
    .select({ quantity: orders.quantity, cmtRate: orders.cmtRate })
    .from(orders)
    .where(eq(orders.id, po.id))
    .limit(1);
  const invoiceTotal = poRow.quantity * (poRow.cmtRate ?? 0); // 1,000 pcs × Rp 25,000 = Rp 25,000,000
  await db
    .insert(invoices)
    .values({
      invoiceNumber: "INV-PO-2024-001",
      orderId: po.id,
      buyerId: nordika.id,
      issueDate: today,
      quantity: poRow.quantity,
      rate: poRow.cmtRate ?? 0,
      subtotal: invoiceTotal,
      total: invoiceTotal,
      paidAmount: 10000000,
      status: "PARTIAL",
      paymentNotes: `${today}: Rp 10,000,000 (Initial deposit)`,
    })
    .onConflictDoNothing({ target: invoices.invoiceNumber });
  const [{ ex }] = await db.select({ ex: count() }).from(expenses);
  const [inv] = await db
    .select({ total: invoices.total, paid: invoices.paidAmount, status: invoices.status })
    .from(invoices)
    .where(eq(invoices.invoiceNumber, "INV-PO-2024-001"));
  console.log(`finance: ${ex} expenses, INV-PO-2024-001 total ${inv.total} paid ${inv.paid} (${inv.status})`);

  // Clears this process's cache only; a running server keeps its own cache until restart.
  invalidatePermissionCache();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
