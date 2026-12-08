/**
 * Database jobs that run outside a request: the daily backup and the startup setup
 * (migrations, permission catalogue, first Owner account). Used by instrumentation-node.ts
 * at server start and by scripts/backup-db.ts.
 *
 * Opens its own short-lived connection and never imports lib/db (which is server-only),
 * so it works from plain Node scripts as well as inside Next.js.
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { hashPassword } from "better-auth/crypto";
import * as schema from "./db/schema";
import { PERMISSION_GROUPS, PERMISSIONS, SUPERVISOR_DEFAULTS, type PermissionKey } from "./permission-catalog";
import { MIN_PASSWORD_LENGTH } from "./password-policy";

const KEEP_BACKUPS = 30;
const DAILY_NAME = /^cmt-\d{4}-\d{2}-\d{2}\.db$/;

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Daily backup: <backupDir>/cmt-YYYY-MM-DD.db, at most one per day, the 30 most recent kept.
 * VACUUM INTO writes a consistent, compacted copy and is safe while the app is running.
 * Returns false (and does nothing) when there is no database yet.
 */
export function dailyBackup(dbPath: string, backupDir: string): boolean {
  if (!fs.existsSync(dbPath)) {
    console.log(`Backup skipped: no database yet at ${dbPath}.`);
    return false;
  }
  fs.mkdirSync(backupDir, { recursive: true });

  const target = path.join(backupDir, `cmt-${today()}.db`);
  if (fs.existsSync(target)) {
    console.log(`Backup for today already exists: ${target}`);
    return true;
  }

  // Write to a temp name first so a crash never leaves a half-written cmt-*.db behind.
  const tmp = `${target}.tmp`;
  fs.rmSync(tmp, { force: true }); // VACUUM INTO refuses to overwrite an existing file
  const conn = new Database(dbPath, { fileMustExist: true });
  try {
    conn.pragma("busy_timeout = 5000");
    conn.prepare("VACUUM INTO ?").run(tmp);
  } finally {
    conn.close();
  }
  fs.renameSync(tmp, target);
  console.log(`Backup written: ${target} (${(fs.statSync(target).size / 1024).toFixed(1)} KB)`);

  // Retention: names sort by date, so everything before the last KEEP names goes.
  const backups = fs.readdirSync(backupDir).filter((f) => DAILY_NAME.test(f)).sort();
  for (const file of backups.slice(0, Math.max(0, backups.length - KEEP_BACKUPS))) {
    fs.rmSync(path.join(backupDir, file));
    console.log(`Deleted old backup: ${file}`);
  }
  return true;
}

/**
 * Brings the database up to date. Safe to run on every start:
 *  1. Creates the database file (and its folder) if missing.
 *  2. Applies any migrations in drizzle/ that have not run yet.
 *  3. Adds missing permission rows; on a brand-new database also the Supervisor defaults.
 *  4. If there are no accounts at all, creates the Owner from OWNER_NAME / OWNER_EMAIL /
 *     OWNER_PASSWORD. Never touches an existing account.
 */
export async function prepareDatabase(dbPath: string, migrationsFolder = path.resolve("drizzle")) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  try {
    conn.pragma("journal_mode = WAL");
    conn.pragma("foreign_keys = ON");
    conn.pragma("busy_timeout = 5000");
    const db = drizzle(conn, { schema });

    migrate(db, { migrationsFolder });
    console.log(`Database ready: ${dbPath}`);

    // Permission catalogue: configuration, not business data. Supervisors have no access
    // without it. Existing rows (and any role changes the Owner made) are left alone.
    const [{ n: existing }] = db.select({ n: count() }).from(schema.permissions).all();
    const keys = Object.keys(PERMISSIONS) as PermissionKey[];
    db.insert(schema.permissions)
      .values(keys.map((key) => ({ key, label: PERMISSIONS[key], group: PERMISSION_GROUPS[key.split(".")[0]] })))
      .onConflictDoNothing()
      .run();
    if (existing === 0) {
      db.insert(schema.rolePermissions)
        .values(SUPERVISOR_DEFAULTS.map((permissionKey) => ({ role: "SUPERVISOR" as const, permissionKey })))
        .onConflictDoNothing()
        .run();
      console.log("Permission catalogue and Supervisor defaults created.");
    }

    const [{ n: users }] = db.select({ n: count() }).from(schema.user).all();
    if (users === 0) await createFirstOwner(db);
  } finally {
    conn.close();
  }
}

type Db = ReturnType<typeof drizzle<typeof schema>>;

/** Same rows Better Auth writes on email sign-up, with the role set to OWNER. */
async function createFirstOwner(db: Db) {
  const name = process.env.OWNER_NAME?.trim();
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD ?? "";
  if (!name || !email || !password) {
    console.warn(
      "No user accounts exist yet. Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD, then restart the app to create the Owner account.",
    );
    return;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.warn(`OWNER_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters. The Owner account was not created.`);
    return;
  }

  const userId = randomUUID();
  const now = new Date();
  const hash = await hashPassword(password);
  db.transaction((tx) => {
    tx.insert(schema.user)
      .values({ id: userId, name, email, emailVerified: false, role: "OWNER", createdAt: now, updatedAt: now })
      .run();
    tx.insert(schema.account)
      .values({
        id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash,
        createdAt: now, updatedAt: now,
      })
      .run();
  });
  console.log(`Owner account created: ${email}`);
}
