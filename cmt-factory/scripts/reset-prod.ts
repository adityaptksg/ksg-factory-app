/**
 * Clean production reset: wipes the SQLite database, re-runs every migration and creates
 * a single OWNER account. Run with `npm run db:reset-prod` from the cmt-factory folder.
 *
 * Owner details come from PROD_OWNER_NAME / PROD_OWNER_EMAIL / PROD_OWNER_PASSWORD
 * (.env.local, then .env, then the shell). Anything missing is asked for on the console.
 *
 * Stop the app before running this: Windows cannot delete a database file that is open.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

// .env.local wins over .env; values already set in the shell win over both.
for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

const DB_PATH = path.resolve(process.env.DATABASE_URL || "./data/cmt.db");
const MIGRATIONS = path.resolve("drizzle");

const rl = readline.createInterface({ input, output });

async function ask(question: string): Promise<string> {
  return (await rl.question(question)).trim();
}

async function main() {
  const answer = await ask("WARNING: This will delete ALL production data. Type 'RESET' to confirm: ");
  if (answer !== "RESET") {
    console.log("Reset cancelled. Nothing was changed.");
    rl.close();
    process.exit(0);
  }

  const name = process.env.PROD_OWNER_NAME?.trim() || (await ask("Owner name: "));
  const email = process.env.PROD_OWNER_EMAIL?.trim() || (await ask("Owner email: "));
  const password = process.env.PROD_OWNER_PASSWORD || (await ask("Owner password (min. 8 characters): "));
  rl.close();

  if (!name || !email || password.length < 8) {
    console.error("Owner name and email are required, and the password must be at least 8 characters. Nothing was changed.");
    process.exit(1);
  }

  // 1. Delete the database and its WAL/SHM sidecars.
  for (const file of [DB_PATH, `${DB_PATH}-shm`, `${DB_PATH}-wal`]) {
    try {
      fs.rmSync(file, { force: true });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EBUSY" || code === "EPERM") {
        console.error(`Cannot delete ${file}: it is in use. Stop the factory app and try again.`);
        process.exit(1);
      }
      throw err;
    }
  }
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  console.log(`Deleted database: ${DB_PATH}`);

  // 2. Imported only now: lib/db opens (and creates) the database file on import.
  const { db } = await import("../lib/db");
  const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
  migrate(db, { migrationsFolder: MIGRATIONS });
  console.log("Migrations applied.");

  // 3. Permission catalogue and SUPERVISOR defaults. This is configuration, not business
  //    data: without it, supervisors added later from Settings would have no access at all.
  const { permissions, rolePermissions, session, user } = await import("../lib/db/schema");
  const { PERMISSIONS, SUPERVISOR_DEFAULTS } = await import("../lib/permissions");
  const GROUPS: Record<string, string> = {
    dashboard: "Dashboard",
    orders: "Orders",
    line_balance: "Line Balance",
    production: "Production",
    resources: "Resources",
    finance: "Finance",
    settings: "Settings",
  };
  await db.insert(permissions).values(
    (Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]).map((key) => ({
      key,
      label: PERMISSIONS[key],
      group: GROUPS[key.split(".")[0]],
    })),
  );
  await db
    .insert(rolePermissions)
    .values(SUPERVISOR_DEFAULTS.map((permissionKey) => ({ role: "SUPERVISOR" as const, permissionKey })));

  // 4. The one and only account: the Owner.
  const { auth } = await import("../lib/auth");
  const { eq } = await import("drizzle-orm");
  await auth.api.signUpEmail({ body: { email, password, name } });
  await db.update(user).set({ role: "OWNER" }).where(eq(user.email, email.toLowerCase()));
  await db.delete(session); // signUpEmail signs the new user in; no session should outlive this script

  const accounts = await db.select({ email: user.email, name: user.name, role: user.role }).from(user);
  console.log("");
  console.log("Production database is ready.");
  console.table(accounts);
  console.log(`Sign in as ${email} to start using the app.`);
}

main().catch((err) => {
  console.error("Reset failed:", err);
  process.exit(1);
});
