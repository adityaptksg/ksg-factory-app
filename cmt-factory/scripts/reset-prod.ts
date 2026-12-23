/**
 * Clean production reset: deletes every row from every table, then creates a single OWNER
 * account and the permission catalogue. Run from the cmt-factory folder:
 *
 *   npm run db:reset-prod               -> asks you to type RESET PRODUCTION DATA
 *   npm run db:reset-prod -- --confirm  -> no prompt
 *
 * Owner details come from OWNER_NAME / OWNER_EMAIL / OWNER_PASSWORD in .env.local.
 * The schema is kept: tables are emptied, never dropped. On a new PC with no database yet,
 * the migrations create the tables first.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { getTableName } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db, sqlite } from "../lib/db";
import {
  account, assets, attendance, auditLogs, buyers, expenses, fabricReceipts, factorySettings, invoices,
  leaveRequests, lineBalanceOperations, lineBalanceSheets, loginThrottle, machines, orderSizes, orderStatusLogs, orders,
  payrollItems, payrollPeriods, permissions, productionEntries, rolePermissions, session,
  timePunches, user, verification, workers,
} from "../lib/db/schema";
import { PERMISSION_GROUPS, PERMISSIONS, SUPERVISOR_DEFAULTS } from "../lib/permission-catalog";
import { backupDir } from "../lib/paths";
import { MIN_PASSWORD_LENGTH } from "../lib/password-policy";

const CONFIRM_PHRASE = "RESET PRODUCTION DATA";

/** Children before parents, so foreign keys never block a delete. */
const TABLES_IN_DELETE_ORDER = [
  productionEntries, timePunches, leaveRequests, factorySettings, attendance, payrollItems, payrollPeriods, expenses, invoices,
  orderStatusLogs, fabricReceipts, orderSizes, orders, lineBalanceOperations,
  lineBalanceSheets, machines, assets, workers, buyers, auditLogs, rolePermissions,
  permissions, loginThrottle, verification, session, account, user,
];

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function confirm() {
  if (process.argv.includes("--confirm")) return;
  const rl = readline.createInterface({ input, output });
  const answer = (await rl.question(
    `WARNING: This deletes ALL data in the database. Type ${CONFIRM_PHRASE} to proceed: `,
  )).trim();
  rl.close();
  if (answer !== CONFIRM_PHRASE) fail("Confirmation text did not match. Nothing was changed.");
}

async function main() {
  // 1. Owner details are checked before anything is deleted.
  const name = process.env.OWNER_NAME?.trim();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  const missing = [
    !name && "OWNER_NAME",
    !email && "OWNER_EMAIL",
    !password && "OWNER_PASSWORD",
  ].filter(Boolean);
  if (missing.length > 0) {
    fail(`Missing ${missing.join(", ")}. Add ${missing.length === 1 ? "it" : "them"} to cmt-factory/.env.local and run this again. Nothing was changed.`);
  }
  if (password!.length < MIN_PASSWORD_LENGTH) {
    fail(`OWNER_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters. Nothing was changed.`);
  }

  await confirm();

  // 2. Make sure every table exists (no-op on an existing, up-to-date database).
  migrate(db, { migrationsFolder: path.resolve("drizzle") });

  // Refuse to run if the schema gained a table this script does not know about:
  // it would survive the reset with old data in it.
  const known = new Set<string>(TABLES_IN_DELETE_ORDER.map((t) => getTableName(t)));
  const actual = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'")
    .all() as { name: string }[];
  const unknown = actual.map((r) => r.name).filter((n) => !known.has(n));
  if (unknown.length > 0) {
    fail(`Unknown table(s) ${unknown.join(", ")}: add them to TABLES_IN_DELETE_ORDER in scripts/reset-prod.ts. Nothing was changed.`);
  }

  // Safety net: a copy of the data as it was, outside the daily-backup rotation.
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const preReset = path.join(backupDir(), `pre-reset-${stamp}.db`);
  fs.mkdirSync(path.dirname(preReset), { recursive: true });
  sqlite.prepare("VACUUM INTO ?").run(preReset);
  console.log(`Copy of the old data saved to ${preReset}`);

  // 3. Wipe every row, all or nothing.
  db.transaction((tx) => {
    for (const table of TABLES_IN_DELETE_ORDER) tx.delete(table).run();
  });
  console.log(`Deleted all rows from ${TABLES_IN_DELETE_ORDER.length} tables.`);

  // 4. Permission catalogue and SUPERVISOR defaults. Configuration, not business data:
  //    without it, supervisors added later from Settings would have no access at all.
  await db.insert(permissions).values(
    (Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]).map((key) => ({
      key,
      label: PERMISSIONS[key],
      group: PERMISSION_GROUPS[key.split(".")[0]],
    })),
  );
  await db
    .insert(rolePermissions)
    .values(SUPERVISOR_DEFAULTS.map((permissionKey) => ({ role: "SUPERVISOR" as const, permissionKey })));

  // 5. The one and only account: the Owner. Imported here so Better Auth starts after the wipe.
  const { auth } = await import("../lib/auth");
  // Public sign-up is disabled; a server-side admin call (no request headers) is trusted.
  await auth.api.createUser({ body: { email: email!, password: password!, name: name!, role: "OWNER" } });
  await db.delete(session); // belt and braces: no session should outlive this script

  console.log("");
  console.log("Production database is ready.");
  console.log(`Owner account: ${email}`);
}

main().catch((err) => {
  console.error("Reset failed:", err);
  process.exit(1);
});
