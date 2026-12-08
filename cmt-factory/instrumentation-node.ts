/**
 * Server startup jobs (Node.js runtime only; imported by instrumentation.ts). They finish
 * before the app answers its first request.
 *
 *  1. Today's backup of the existing database (a failed backup is logged, never fatal).
 *  2. Database setup: migrations, permission catalogue and, on an empty database, the first
 *     Owner account (lib/db-maintenance.ts). If this fails in production the server exits,
 *     so it never serves pages against a half-migrated database; Railway restarts it and
 *     shows the error in the deploy logs.
 *
 * Runs in-process (no tsx or other dev tools needed at runtime).
 */
import { dailyBackup, prepareDatabase } from "./lib/db-maintenance";
import { backupDir, dbPath } from "./lib/paths";

export async function runStartupJobs() {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const db = dbPath();

  try {
    dailyBackup(db, backupDir());
  } catch (e) {
    console.error("Backup failed on startup:", e);
  }

  try {
    await prepareDatabase(db);
  } catch (e) {
    console.error("Database setup failed on startup:", e);
    if (process.env.NODE_ENV === "production") process.exit(1);
  }
}
