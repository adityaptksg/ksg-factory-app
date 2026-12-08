/**
 * Daily SQLite backup: <BACKUP_DIR>/cmt-YYYY-MM-DD.db. Runs automatically when the server
 * starts (instrumentation.ts); run by hand with `npm run db:backup`.
 *
 * - VACUUM INTO writes a consistent, compacted copy and is safe while the app is running.
 * - Once a day: if today's file already exists, nothing is done.
 * - Only the 30 most recent cmt-YYYY-MM-DD.db files are kept. Other files are never touched.
 * - Database and backup locations: DATABASE_PATH / BACKUP_DIR (see lib/paths.ts).
 */
import fs from "node:fs";

// .env.local wins over .env; values already set in the shell win over both.
for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

async function main() {
  // Imported after the .env files are loaded, so the paths see their values.
  const { dailyBackup } = await import("../lib/db-maintenance");
  const { backupDir, dbPath } = await import("../lib/paths");
  if (!dailyBackup(dbPath(), backupDir())) {
    console.error('Run "npm run db:reset-prod" first to create the database.');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Backup failed:", err);
  process.exit(1);
});
